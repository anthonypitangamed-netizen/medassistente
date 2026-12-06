import test from 'node:test';
import assert from 'node:assert/strict';
import { chaveIp, bloqueado, registrarErro, limparErros, MSG_TENTATIVAS } from '../../functions/_lib/tentativas.js';
import { onRequestPost as login } from '../../functions/api/login.js';
import { kvFalso, kvQuebrado } from './kv-falso.mjs';

test('chave não guarda o IP em claro e muda por IP', async () => {
  const a = await chaveIp('1.2.3.4', 's'), b = await chaveIp('5.6.7.8', 's');
  assert.ok(a.startsWith('tent:'));
  assert.ok(!a.includes('1.2.3.4'));
  assert.notEqual(a, b);
  assert.equal(a, await chaveIp('1.2.3.4', 's'));
});

test('5 erros bloqueiam por 15 min; limpar libera', async () => {
  const kv = kvFalso(), k = await chaveIp('1.1.1.1', 's');
  for (let i = 0; i < 4; i++) await registrarErro(kv, k);
  assert.equal(await bloqueado(kv, k), false);
  await registrarErro(kv, k);
  assert.equal(await bloqueado(kv, k), true);
  assert.equal(kv.ultimaOpcao.expirationTtl, 900);
  await limparErros(kv, k);
  assert.equal(await bloqueado(kv, k), false);
});

test('sem KV ou KV com falha: nunca bloqueia', async () => {
  assert.equal(await bloqueado(null, 'x'), false);
  await registrarErro(null, 'x');
  assert.equal(await bloqueado(kvQuebrado(), 'x'), false);
  await registrarErro(kvQuebrado(), 'x');
  await limparErros(kvQuebrado(), 'x');
});

test('mensagem exata', () => {
  assert.equal(MSG_TENTATIVAS, 'Muitas tentativas. Aguarde 15 minutos e tente de novo.');
});

const env = kv => ({ EMAIL_ACESSO: 'dr@teste.local', SENHA_ACESSO: 'certa', SEGREDO_COOKIE: 'seg', ESPERA_ERRO_MS: '0', TONYMED_KV: kv });
const pedir = (senha, ip = '9.9.9.9') => new Request('http://x/api/login', {
  method: 'POST', headers: { 'Content-Type': 'application/json', 'CF-Connecting-IP': ip },
  body: JSON.stringify({ email: 'dr@teste.local', senha })
});

test('login: 6ª tentativa recebe 429 mesmo com a senha certa; outro IP entra', async () => {
  const kv = kvFalso();
  for (let i = 0; i < 5; i++) assert.equal((await login({ request: pedir('errada'), env: env(kv) })).status, 401);
  const r = await login({ request: pedir('certa'), env: env(kv) });
  assert.equal(r.status, 429);
  assert.equal((await r.json()).erro, MSG_TENTATIVAS);
  assert.equal((await login({ request: pedir('certa', '8.8.8.8'), env: env(kv) })).status, 200);
});

test('login: acerto zera a contagem', async () => {
  // a senha certa nunca recebe 429 nem 401 aqui (a partir da Tarefa 7 o 2º login pode dar 409 pelo limite de aparelhos, e isso é esperado)
  const kv = kvFalso();
  for (let i = 0; i < 4; i++) await login({ request: pedir('errada'), env: env(kv) });
  const r1 = await login({ request: pedir('certa'), env: env(kv) });
  assert.equal(r1.status, 200);
  for (let i = 0; i < 4; i++) await login({ request: pedir('errada'), env: env(kv) });
  const r2 = await login({ request: pedir('certa'), env: env(kv) });
  assert.notEqual(r2.status, 429);
  assert.notEqual(r2.status, 401);
});
