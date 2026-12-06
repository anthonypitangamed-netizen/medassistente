import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const { montarLotes } = createRequire(import.meta.url)('../../site/lotes.js');
const img = bytes => ({ size: bytes });
const MB = 1024 * 1024;

test('6 imagens pequenas = 1 lote', () => {
  const imgs = Array.from({ length: 6 }, () => img(100 * 1024));
  assert.deepEqual(montarLotes(imgs, 6, 3000000).map(l => l.length), [6]);
});

test('imagens grandes vão em lotes que cabem no limite da Vercel', () => {
  const imgs = [img(1.2 * MB), img(1.2 * MB), img(1.2 * MB)];
  const lotes = montarLotes(imgs, 6, 3000000);
  assert.deepEqual(lotes.map(l => l.length), [1, 1, 1]);
  const misto = montarLotes([img(MB), img(200 * 1024), img(200 * 1024), img(MB)], 6, 3000000);
  for (const l of misto) assert.ok(l.reduce((s, i) => s + Math.ceil(i.size / 3) * 4, 0) <= 3000000 || l.length === 1);
  assert.equal(misto.flat().length, 4);
});

test('nunca passa de maxImg e mantém a ordem', () => {
  const imgs = Array.from({ length: 13 }, (_, i) => ({ size: 1000, i }));
  const lotes = montarLotes(imgs, 6, 3000000);
  assert.deepEqual(lotes.map(l => l.length), [6, 6, 1]);
  assert.deepEqual(lotes.flat().map(x => x.i), imgs.map(x => x.i));
});

test('sem imagens = um lote vazio (só texto)', () => {
  assert.deepEqual(montarLotes([], 6, 3000000), [[]]);
});

test('sem limite de bytes conta só imagens', () => {
  assert.deepEqual(montarLotes([img(5 * MB), img(5 * MB)], 6).map(l => l.length), [2]);
});
