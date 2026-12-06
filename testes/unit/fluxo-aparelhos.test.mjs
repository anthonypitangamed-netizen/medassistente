import test from 'node:test';
import assert from 'node:assert/strict';
import { onRequestPost as login } from '../../functions/api/login.js';
import { onRequestPost as logout } from '../../functions/api/logout.js';
import { onRequestPost as ia } from '../../functions/api/ia.js';
import { onRequestGet as sessao } from '../../functions/api/sessao.js';
import { msgConflito, MSG_ENCERRADA } from '../../functions/_lib/aparelhos.js';
import { kvFalso } from './kv-falso.mjs';

const novoEnv = () => ({ EMAIL_ACESSO: 'dr@teste.local', SENHA_ACESSO: 'certa', SEGREDO_COOKIE: 'seg', ESPERA_ERRO_MS: '0', DEEPSEEK_API_KEY: 'k', DEEPSEEK_URL: 'http://falso', TONYMED_KV: kvFalso() });
const fetchFn = async () => new Response('data: [DONE]\n\n', { status: 200 });
const cookiesDe = r => r.headers.getSetCookie().map(c => c.split(';')[0]).filter(c => !c.endsWith('=')).join('; ');

async function entrar(env, { aparelho = 'computador', cookie } = {}) {
  const headers = { 'Content-Type': 'application/json', 'CF-Connecting-IP': '9.9.9.9' };
  if (cookie) headers.Cookie = cookie;
  const r = await login({ request: new Request('http://x/api/login', { method: 'POST', headers, body: JSON.stringify({ email: 'dr@teste.local', senha: 'certa', aparelho }) }), env });
  return { r, cookie: cookiesDe(r) };
}
const status = async (env, cookie) => (await sessao({ request: new Request('http://x/api/sessao', { headers: { Cookie: cookie } }), env })).status;
const chamarIa = (env, cookie) => ia({ request: new Request('http://x/api/ia', { method: 'POST', headers: { 'Content-Type': 'application/json', Cookie: cookie }, body: JSON.stringify({ modo: 'texto', prompt: 'x' }) }), env, fetchFn, pausaMs: 0 });

test('login entrega cookie de sessão e de aparelho; sessão vale', async () => {
  const env = novoEnv();
  const { r, cookie } = await entrar(env);
  assert.equal(r.status, 200);
  assert.ok(cookie.includes('tm_sessao=') && cookie.includes('tm_aparelho='));
  assert.equal(await status(env, cookie), 200);
  assert.equal((await chamarIa(env, cookie)).status, 200);
});

test('segundo computador: 409 e o primeiro cai em /api/sessao e /api/ia', async () => {
  const env = novoEnv();
  const a = await entrar(env);
  const b = await entrar(env);
  assert.equal(b.r.status, 409);
  assert.equal((await b.r.json()).erro, msgConflito('computador'));
  const s = await sessao({ request: new Request('http://x/api/sessao', { headers: { Cookie: a.cookie } }), env });
  assert.equal(s.status, 401);
  assert.equal((await s.json()).erro, MSG_ENCERRADA);
  const i = await chamarIa(env, a.cookie);
  assert.equal(i.status, 401);
  assert.equal((await i.json()).erro, MSG_ENCERRADA);
  const b2 = await entrar(env, { cookie: b.cookie });
  assert.equal(b2.r.status, 200);
});

test('mesmo navegador entra de novo sem derrubar', async () => {
  const env = novoEnv();
  const a = await entrar(env);
  const a2 = await entrar(env, { cookie: a.cookie });
  assert.equal(a2.r.status, 200);
  assert.equal(await status(env, a2.cookie), 200);
});

test('celular e computador ao mesmo tempo', async () => {
  const env = novoEnv();
  const pc = await entrar(env);
  const cel = await entrar(env, { aparelho: 'celular' });
  assert.equal(cel.r.status, 200);
  assert.equal(await status(env, pc.cookie), 200);
  assert.equal(await status(env, cel.cookie), 200);
});

test('sair libera a vaga', async () => {
  const env = novoEnv();
  const a = await entrar(env);
  await logout({ request: new Request('http://x/api/logout', { method: 'POST', headers: { Cookie: a.cookie } }), env });
  assert.equal((await entrar(env)).r.status, 200);
});

test('sem cookie: /api/sessao 401 com sessão expirada', async () => {
  const r = await sessao({ request: new Request('http://x/api/sessao'), env: novoEnv() });
  assert.equal(r.status, 401);
  assert.equal((await r.json()).erro, 'Sua sessão expirou, entre de novo.');
});
