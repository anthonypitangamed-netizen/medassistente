import test from 'node:test';
import assert from 'node:assert/strict';
import { onRequestPost as login } from '../../functions/api/login.js';
import { onRequestPost as logout } from '../../functions/api/logout.js';
import { verificar } from '../../functions/_lib/sessao.js';

const env = { EMAIL_ACESSO: 'Dr@Teste.local', SENHA_ACESSO: 'senha-certa', SEGREDO_COOKIE: 'segredo', ESPERA_ERRO_MS: '0' };
const pedir = corpo => new Request('http://x/api/login', {
  method: 'POST', headers: { 'Content-Type': 'application/json' },
  body: typeof corpo === 'string' ? corpo : JSON.stringify(corpo)
});

test('credenciais certas: 200 e cookie válido', async () => {
  const r = await login({ request: pedir({ email: ' dr@teste.local ', senha: 'senha-certa' }), env });
  assert.equal(r.status, 200);
  const sc = r.headers.get('Set-Cookie');
  assert.equal(await verificar(sc.split(';')[0], 'segredo'), 'dr@teste.local');
});

test('senha errada: 401 sem cookie', async () => {
  const r = await login({ request: pedir({ email: 'dr@teste.local', senha: 'errada' }), env });
  assert.equal(r.status, 401);
  assert.equal(r.headers.get('Set-Cookie'), null);
  assert.equal((await r.json()).erro, 'E-mail ou senha incorretos.');
});

test('e-mail errado: 401', async () => {
  const r = await login({ request: pedir({ email: 'outro@teste.local', senha: 'senha-certa' }), env });
  assert.equal(r.status, 401);
});

test('corpo inválido ou nulo: 401', async () => {
  assert.equal((await login({ request: pedir('nao-e-json'), env })).status, 401);
  assert.equal((await login({ request: pedir('null'), env })).status, 401);
});

test('servidor sem variáveis: 401 mesmo com campos vazios', async () => {
  const r = await login({ request: pedir({ email: '', senha: '' }), env: { ESPERA_ERRO_MS: '0' } });
  assert.equal(r.status, 401);
});

test('senha errada espera antes de responder', async () => {
  const t = Date.now();
  await login({ request: pedir({ email: 'dr@teste.local', senha: 'x' }), env: { ...env, ESPERA_ERRO_MS: '300' } });
  assert.ok(Date.now() - t >= 290);
});

test('logout apaga o cookie', async () => {
  const r = await logout();
  assert.equal(r.status, 200);
  assert.ok(r.headers.get('Set-Cookie').includes('Max-Age=0'));
});
