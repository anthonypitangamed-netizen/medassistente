import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { kvUpstash } from '../../functions/_lib/kv-upstash.js';
import { envVercel } from '../../functions/_lib/vercel.js';

const RAIZ = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const ler = f => fs.readFileSync(path.join(RAIZ, f), 'utf8');

test('vercel.json publica só site/ e não instala nada', () => {
  const v = JSON.parse(ler('vercel.json'));
  assert.equal(v.outputDirectory, 'site');
  assert.equal(v.framework, null);
  assert.ok(typeof v.installCommand === 'string' && !/npm|yarn|pnpm/.test(v.installCommand));
  assert.ok(typeof v.buildCommand === 'string' && !/npm|yarn|pnpm/.test(v.buildCommand));
});

test('vercel.json tem os mesmos cabeçalhos do site/_headers', () => {
  const v = JSON.parse(ler('vercel.json'));
  const todos = v.headers.find(h => h.source === '/(.*)').headers;
  const deVercel = Object.fromEntries(todos.map(h => [h.key, h.value]));
  const deCloudflare = Object.fromEntries(ler('site/_headers').split('\n').filter(l => /^\s+\S+:/.test(l)).map(l => {
    const i = l.indexOf(':'); return [l.slice(0, i).trim(), l.slice(i + 1).trim()];
  }));
  assert.deepEqual(deVercel, deCloudflare);
  assert.match(deVercel['Content-Security-Policy'], /default-src 'self'/);
});

function fetchFalso(respostas = {}) {
  const chamadas = [];
  const f = async (url, opcoes) => {
    const cmd = JSON.parse(opcoes.body);
    chamadas.push({ url, auth: opcoes.headers.Authorization, cmd });
    if (respostas.erro) return new Response(JSON.stringify({ error: 'ERR' }), { status: 400 });
    return Response.json({ result: cmd[0] === 'GET' ? (respostas.valor ?? null) : 'OK' });
  };
  f.chamadas = chamadas;
  return f;
}

test('kvUpstash fala a API REST do Upstash', async () => {
  const f = fetchFalso({ valor: '3' });
  const kv = kvUpstash({ KV_REST_API_URL: 'https://falso.upstash.io/', KV_REST_API_TOKEN: 'tok' }, f);
  assert.equal(await kv.get('a'), '3');
  await kv.put('a', 4, { expirationTtl: 900 });
  await kv.put('b', 'x');
  await kv.delete('a');
  assert.deepEqual(f.chamadas.map(c => c.cmd), [['GET', 'a'], ['SET', 'a', '4', 'EX', '900'], ['SET', 'b', 'x'], ['DEL', 'a']]);
  assert.ok(f.chamadas.every(c => c.url === 'https://falso.upstash.io' && c.auth === 'Bearer tok'));
});

test('kvUpstash aceita os nomes UPSTASH_REDIS_REST_*', async () => {
  const f = fetchFalso();
  const kv = kvUpstash({ UPSTASH_REDIS_REST_URL: 'https://u.io', UPSTASH_REDIS_REST_TOKEN: 't2' }, f);
  assert.equal(await kv.get('z'), null);
  assert.equal(f.chamadas[0].auth, 'Bearer t2');
});

test('kvUpstash sem variáveis = null; erro do Upstash lança', async () => {
  assert.equal(kvUpstash({}), null);
  const kv = kvUpstash({ KV_REST_API_URL: 'https://u.io', KV_REST_API_TOKEN: 't' }, fetchFalso({ erro: true }));
  await assert.rejects(kv.get('a'));
});

test('envVercel copia as variáveis e liga o KV só com Upstash', () => {
  const sem = envVercel({ EMAIL_ACESSO: 'a@b', SEGREDO_COOKIE: 's' });
  assert.equal(sem.EMAIL_ACESSO, 'a@b');
  assert.equal(sem.TONYMED_KV, null);
  const com = envVercel({ KV_REST_API_URL: 'https://u.io', KV_REST_API_TOKEN: 't' });
  assert.equal(typeof com.TONYMED_KV.get, 'function');
});
