import test from 'node:test';
import assert from 'node:assert/strict';
import { montarCorpo, chamarDeepSeek } from '../../functions/_lib/deepseek.js';

test('sem imagens: content é texto, stream ligado, modelo padrão', () => {
  const c = montarCorpo({ prompt: 'oi' });
  assert.equal(c.model, 'deepseek-flash');
  assert.equal(c.stream, true);
  assert.equal(c.max_tokens, 16000);
  assert.deepEqual(c.thinking, { type: 'disabled' });
  assert.equal(c.messages.length, 1);
  assert.equal(c.messages[0].content, 'oi');
  assert.equal(c.response_format, undefined);
});

test('com imagens: vira image_url', () => {
  const c = montarCorpo({ prompt: 'leia', imagens: ['data:image/jpeg;base64,AAA'], modelo: 'outro-modelo' });
  assert.equal(c.model, 'outro-modelo');
  assert.deepEqual(c.messages.at(-1).content, [
    { type: 'text', text: 'leia' },
    { type: 'image_url', image_url: { url: 'data:image/jpeg;base64,AAA' } }
  ]);
});

test('modo json: response_format e instrução de sistema', () => {
  const c = montarCorpo({ prompt: 'x', json: true });
  assert.deepEqual(c.response_format, { type: 'json_object' });
  assert.equal(c.messages[0].role, 'system');
  assert.match(c.messages[0].content, /JSON/);
  assert.equal(c.messages.at(-1).content, 'x');
});

test('usa chave, URL e modelo do env; tenta de novo em 503', async () => {
  const chamadas = [];
  const fetchFn = async (url, init) => {
    chamadas.push({ url, init });
    return new Response('x', { status: chamadas.length === 1 ? 503 : 200 });
  };
  const env = { DEEPSEEK_API_KEY: 'k1', DEEPSEEK_URL: 'http://falso', MODELO_IA: 'm1' };
  const r = await chamarDeepSeek({ prompt: 'p', env, fetchFn, pausaMs: 0 });
  assert.equal(r.status, 200);
  assert.equal(chamadas.length, 2);
  assert.equal(chamadas[0].url, 'http://falso/chat/completions');
  assert.equal(chamadas[0].init.headers.Authorization, 'Bearer k1');
  assert.equal(JSON.parse(chamadas[0].init.body).model, 'm1');
});

test('URL padrão é a da DeepSeek', async () => {
  let url = '';
  await chamarDeepSeek({ prompt: 'p', env: { DEEPSEEK_API_KEY: 'k' }, fetchFn: async u => { url = u; return new Response('x'); }, pausaMs: 0 });
  assert.equal(url, 'https://api.deepseek.com/chat/completions');
});

test('não tenta de novo em 402', async () => {
  let n = 0;
  const r = await chamarDeepSeek({ prompt: 'p', env: { DEEPSEEK_API_KEY: 'k' }, fetchFn: async () => { n++; return new Response('x', { status: 402 }); }, pausaMs: 0 });
  assert.equal(r.status, 402);
  assert.equal(n, 1);
});
