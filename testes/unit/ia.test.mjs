import test from 'node:test';
import assert from 'node:assert/strict';
import { onRequestPost as ia } from '../../functions/api/ia.js';
import { assinar, NOME_COOKIE } from '../../functions/_lib/sessao.js';

const env = { SEGREDO_COOKIE: 's', DEEPSEEK_API_KEY: 'CHAVE-SECRETA-123', DEEPSEEK_URL: 'http://falso' };
const SSE = 'data: {"choices":[{"delta":{"content":"oi"}}]}\n\ndata: [DONE]\n\n';
const IMG = 'data:image/jpeg;base64,AAA';

async function pedir(corpo, { cookie = true } = {}) {
  const headers = { 'Content-Type': 'application/json' };
  if (cookie) headers.Cookie = `${NOME_COOKIE}=${await assinar('dr@teste.local', 's')}`;
  return new Request('http://x/api/ia', { method: 'POST', headers, body: typeof corpo === 'string' ? corpo : JSON.stringify(corpo) });
}

function respondeCom(...status) {
  const chamadas = [];
  const fetchFn = async (url, init) => {
    chamadas.push(JSON.parse(init.body));
    const s = status[Math.min(chamadas.length - 1, status.length - 1)];
    return new Response(s === 200 ? SSE : '{"error":"x"}', { status: s });
  };
  return { fetchFn, chamadas };
}

const rodar = async (corpo, deps, opcoes) => ia({ request: await pedir(corpo, opcoes), env, pausaMs: 0, ...deps });

test('sem cookie: 401 e nem chama a IA', async () => {
  const d = respondeCom(200);
  const r = await rodar({ modo: 'texto', prompt: 'x' }, d, { cookie: false });
  assert.equal(r.status, 401);
  assert.equal(d.chamadas.length, 0);
  assert.equal((await r.json()).erro, 'Sua sessão expirou, entre de novo.');
});

test('repassa o streaming sem vazar a chave', async () => {
  const d = respondeCom(200);
  const r = await rodar({ modo: 'json', prompt: 'gere' }, d);
  assert.equal(r.status, 200);
  assert.equal(r.headers.get('Content-Type'), 'text/event-stream');
  const corpo = await r.text();
  assert.equal(corpo, SSE);
  assert.ok(!corpo.includes('CHAVE-SECRETA-123'));
  assert.deepEqual(d.chamadas[0].response_format, { type: 'json_object' });
});

test('imagens vão como image_url', async () => {
  const d = respondeCom(200);
  await rodar({ modo: 'texto', prompt: 'leia', imagens: [IMG, IMG] }, d);
  const content = d.chamadas[0].messages.at(-1).content;
  assert.equal(content.length, 3);
  assert.equal(content[1].type, 'image_url');
});

test('pedido inválido: 400', async () => {
  const d = respondeCom(200);
  for (const c of [
    { modo: 'outro', prompt: 'a' },
    { modo: 'texto', prompt: '' },
    { modo: 'texto' },
    { modo: 'texto', prompt: 'a', imagens: ['http://site/img.png'] },
    { modo: 'texto', prompt: 'a', imagens: 'nao-lista' },
    'nao-e-json'
  ]) {
    const r = await rodar(c, d);
    assert.equal(r.status, 400, JSON.stringify(c));
  }
  assert.equal(d.chamadas.length, 0);
});

test('mais de 6 imagens: 413', async () => {
  const d = respondeCom(200);
  const r = await rodar({ modo: 'texto', prompt: 'a', imagens: Array(7).fill(IMG) }, d);
  assert.equal(r.status, 413);
  assert.equal((await r.json()).erro, 'Pedido grande demais, envie menos imagens.');
});

test('DeepSeek 402: créditos esgotados', async () => {
  const r = await rodar({ modo: 'texto', prompt: 'a' }, respondeCom(402));
  assert.equal(r.status, 402);
  assert.equal((await r.json()).erro, 'Créditos da IA esgotados.');
});

test('DeepSeek 401: erro de configuração sem detalhes', async () => {
  const r = await rodar({ modo: 'texto', prompt: 'a' }, respondeCom(401));
  assert.equal(r.status, 500);
  const corpo = await r.text();
  assert.equal(JSON.parse(corpo).erro, 'Erro de configuração do servidor.');
  assert.ok(!corpo.includes('CHAVE-SECRETA-123'));
});

test('DeepSeek 503 duas vezes: 503 após nova tentativa', async () => {
  const d = respondeCom(503, 503);
  const r = await rodar({ modo: 'texto', prompt: 'a' }, d);
  assert.equal(r.status, 503);
  assert.equal(d.chamadas.length, 2);
  assert.equal((await r.json()).erro, 'IA indisponível no momento, tente em instantes.');
});

test('DeepSeek 400: 502', async () => {
  const r = await rodar({ modo: 'texto', prompt: 'a' }, respondeCom(400));
  assert.equal(r.status, 502);
});

test('falha de rede: 503', async () => {
  const r = await rodar({ modo: 'texto', prompt: 'a' }, { fetchFn: async () => { throw new Error('rede'); } });
  assert.equal(r.status, 503);
});
