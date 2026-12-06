import test from 'node:test';
import assert from 'node:assert/strict';
import { registrar, conferir, liberar, normalizarTipo, msgConflito, MSG_ENCERRADA } from '../../functions/_lib/aparelhos.js';
import { kvFalso, kvQuebrado } from './kv-falso.mjs';

const E = 'dr@teste.local', T0 = 1_000_000, H12 = 12 * 3600 * 1000;

test('normaliza o tipo', () => {
  assert.equal(normalizarTipo('celular'), 'celular');
  for (const v of ['computador', 'tablet', undefined, 'x']) assert.equal(normalizarTipo(v), 'computador');
});

test('vaga livre: entra e confere', async () => {
  const kv = kvFalso();
  assert.deepEqual(await registrar(kv, E, 'computador', 'A', 's1', T0), { ok: true });
  assert.equal(await conferir(kv, E, 'computador', 's1', T0 + 1), true);
  assert.equal(await conferir(kv, E, 'computador', 'outro', T0 + 1), false);
  assert.equal(kv.ultimaOpcao.expirationTtl, 43200);
});

test('segundo computador derruba os dois; o próximo login entra', async () => {
  const kv = kvFalso();
  await registrar(kv, E, 'computador', 'A', 's1', T0);
  assert.deepEqual(await registrar(kv, E, 'computador', 'B', 's2', T0 + 1), { conflito: true });
  assert.equal(await conferir(kv, E, 'computador', 's1', T0 + 2), false);
  assert.equal(await conferir(kv, E, 'computador', 's2', T0 + 2), false);
  assert.deepEqual(await registrar(kv, E, 'computador', 'B', 's3', T0 + 3), { ok: true });
  assert.equal(await conferir(kv, E, 'computador', 's3', T0 + 4), true);
});

test('celular não é afetado pelo conflito de computadores', async () => {
  const kv = kvFalso();
  await registrar(kv, E, 'celular', 'C', 'c1', T0);
  await registrar(kv, E, 'computador', 'A', 's1', T0);
  await registrar(kv, E, 'computador', 'B', 's2', T0);
  assert.equal(await conferir(kv, E, 'celular', 'c1', T0 + 1), true);
});

test('mesmo navegador entra de novo sem conflito', async () => {
  const kv = kvFalso();
  await registrar(kv, E, 'computador', 'A', 's1', T0);
  assert.deepEqual(await registrar(kv, E, 'computador', 'A', 's2', T0 + 1), { ok: true });
  assert.equal(await conferir(kv, E, 'computador', 's2', T0 + 2), true);
});

test('vaga vencida conta como livre', async () => {
  const kv = kvFalso();
  await registrar(kv, E, 'computador', 'A', 's1', T0);
  assert.deepEqual(await registrar(kv, E, 'computador', 'B', 's2', T0 + H12 + 1), { ok: true });
  assert.equal(await conferir(kv, E, 'computador', 's1', T0 + H12 + 1), false);
});

test('liberar só apaga a própria sessão', async () => {
  const kv = kvFalso();
  await registrar(kv, E, 'computador', 'A', 's1', T0);
  await liberar(kv, E, 'computador', 'outra');
  assert.equal(await conferir(kv, E, 'computador', 's1', T0 + 1), true);
  await liberar(kv, E, 'computador', 's1');
  assert.deepEqual(await registrar(kv, E, 'computador', 'B', 's2', T0 + 2), { ok: true });
});

test('sem KV ou KV com falha: não bloqueia', async () => {
  assert.deepEqual(await registrar(null, E, 'computador', 'A', 's', T0), { ok: true });
  assert.equal(await conferir(null, E, 'computador', undefined, T0), true);
  assert.deepEqual(await registrar(kvQuebrado(), E, 'computador', 'A', 's', T0), { ok: true });
  assert.equal(await conferir(kvQuebrado(), E, 'computador', 's', T0), true);
  await liberar(kvQuebrado(), E, 'computador', 's');
});

test('com KV, sessão sem identificador não vale', async () => {
  assert.equal(await conferir(kvFalso(), E, 'computador', undefined, T0), false);
});

test('mensagens exatas', () => {
  assert.equal(msgConflito('computador'), 'Detectamos outro computador conectado com esta conta. Por segurança, as duas sessões foram encerradas. Entre de novo apenas no aparelho que vai usar.');
  assert.match(msgConflito('celular'), /^Detectamos outro celular conectado/);
  assert.equal(MSG_ENCERRADA, 'Sua sessão foi encerrada porque esta conta entrou em outro aparelho do mesmo tipo.');
});
