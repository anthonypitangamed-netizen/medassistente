import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const codigo = fs.readFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..', 'site', 'adaptador.js'), 'utf8');
// timers longos (revogar URL de download, 10 s) não podem prender o processo; os curtos precisam rodar
const semPrender = (f, ms) => { const t = setTimeout(f, ms); if (ms >= 10000) t.unref(); return t; };

function carregar(extra = {}) {
  const ctx = { TextDecoder, TextEncoder, AbortController, setTimeout: semPrender, clearTimeout, btoa, Blob, URL, Response, console, ...extra };
  vm.createContext(ctx);
  vm.runInContext(codigo, ctx);
  return ctx;
}
const sse = partes => partes.map(p => 'data: ' + JSON.stringify(p) + '\n\n').join('') + 'data: [DONE]\n\n';
const pedaco = (t, fim = null) => ({ choices: [{ delta: { content: t }, finish_reason: fim }] });
function fetchRespondendo(...respostas) {
  const pedidos = [];
  const f = async (url, init) => {
    pedidos.push({ url, corpo: JSON.parse(init.body) });
    const r = respostas.shift();
    return typeof r === 'function' ? r(init) : r;
  };
  f.pedidos = pedidos;
  return f;
}

test('não substitui window.claude existente', () => {
  const real = { real: true };
  const ctx = carregar({ claude: real });
  assert.equal(ctx.claude, real);
  assert.equal(ctx.TONYMED_SERVIDOR, undefined);
});

test('amostra lê o streaming e chama onText', async () => {
  const fetch = fetchRespondendo(new Response(sse([pedaco('Olá '), pedaco('mundo', 'stop')])));
  const ctx = carregar({ fetch });
  assert.equal(ctx.TONYMED_SERVIDOR, true);
  const amostra = await ctx.claude.use('sample');
  const vistos = [];
  const r = await amostra('p', { onText: o => vistos.push(o.text), modelTier: 'complex', cache: false });
  assert.deepEqual(vistos, ['Olá ', 'Olá mundo']);
  assert.equal(r.text, 'Olá mundo');
  assert.equal(r.truncated, false);
  assert.equal(fetch.pedidos[0].url, '/api/ia');
  assert.deepEqual(fetch.pedidos[0].corpo, { modo: 'texto', prompt: 'p', imagens: [] });
});

test('finish_reason length marca truncated', async () => {
  const ctx = carregar({ fetch: fetchRespondendo(new Response(sse([pedaco('a', 'length')]))) });
  const r = await (await ctx.claude.use('sample'))('p');
  assert.equal(r.truncated, true);
});

test('imagens viram data URL', async () => {
  const fetch = fetchRespondendo(new Response(sse([pedaco('ok', 'stop')])));
  const ctx = carregar({ fetch });
  const img = new Blob([new Uint8Array([1, 2, 3])], { type: 'image/jpeg' });
  await (await ctx.claude.use('sample'))('p', { images: [img] });
  assert.deepEqual(fetch.pedidos[0].corpo.imagens, ['data:image/jpeg;base64,AQID']);
});

test('json converte e tenta de novo uma vez', async () => {
  const fetch = fetchRespondendo(new Response(sse([pedaco('{quebrado', 'stop')])), new Response(sse([pedaco('{"documentos":[1]}', 'stop')])));
  const ctx = carregar({ fetch });
  const r = await (await ctx.claude.use('sample')).json('p', { modelTier: 'complex' });
  assert.equal(r.documentos.length, 1);
  assert.equal(fetch.pedidos.length, 2);
  assert.equal(fetch.pedidos[0].corpo.modo, 'json');
});

test('json inválido duas vezes lança erro', async () => {
  const ctx = carregar({ fetch: fetchRespondendo(new Response(sse([pedaco('x')])), new Response(sse([pedaco('y')]))) });
  await assert.rejects((await ctx.claude.use('sample')).json('p'), /resposta inválida/);
});

test('401 avisa sessão expirada e usa a mensagem do servidor', async () => {
  const ctx = carregar({ fetch: fetchRespondendo(Response.json({ erro: 'Sua sessão expirou, entre de novo.' }, { status: 401 })) });
  ctx.tonymedSessaoExpirou = () => { ctx.expirou = true; };
  const amostra = await ctx.claude.use('sample');
  await assert.rejects(amostra('p'), e => e.message === 'Sua sessão expirou, entre de novo.' && e.code === e.message);
  assert.equal(ctx.expirou, true);
});

test('erro sem corpo JSON vira mensagem padrão', async () => {
  const ctx = carregar({ fetch: fetchRespondendo(new Response('quebrado', { status: 503 })) });
  await assert.rejects((await ctx.claude.use('sample'))('p'), /IA indisponível no momento/);
});

test('sem conexão', async () => {
  const ctx = carregar({ fetch: async () => { throw new TypeError('rede'); } });
  await assert.rejects((await ctx.claude.use('sample'))('p'), /Sem conexão com o servidor/);
});

test('demora acima do limite cancela', async () => {
  const travado = init => new Promise((_, falha) => init.signal.addEventListener('abort', () => falha(new Error('abort'))));
  const ctx = carregar({ fetch: fetchRespondendo(travado), TONYMED_TEMPO_MAX: 50 });
  await assert.rejects((await ctx.claude.use('sample'))('p'), /A IA demorou demais/);
});

test('limits devolve 6 imagens', async () => {
  const ctx = carregar({ fetch: fetchRespondendo() });
  assert.equal((await (await ctx.claude.use('sample')).limits()).images, 6);
});

test('downloads cria link de download e clica', async () => {
  const el = { click() { this.clicado = true; }, remove() { this.removido = true; } };
  const document = { createElement: () => el, body: { appendChild: e => { e.anexado = true; } } };
  const ctx = carregar({ fetch: fetchRespondendo(), document });
  await (await ctx.claude.use('downloads')).save({ filename: 'a.pdf', data: new Uint8Array([1]) });
  assert.equal(el.download, 'a.pdf');
  assert.ok(el.href.startsWith('blob:'));
  assert.equal(el.clicado, true);
  assert.equal(el.removido, true);
});
