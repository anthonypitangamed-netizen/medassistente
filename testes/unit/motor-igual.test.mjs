import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const RAIZ = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const ler = f => fs.readFileSync(path.join(RAIZ, f), 'utf8');

test('motor do site é igual ao pipeline (engine.js + specs.json)', () => {
  const app = ler('site/app.js');
  const ini = app.indexOf('function criarMotor(C) {');
  const doSite = app.slice(ini, app.indexOf('\n}\n', ini) + 2);
  const doPipeline = ler('pipeline/engine.js').replace(/\nif \(typeof module[^\n]*\n?/, '\n').replace('/*OPS*/{}', ler('pipeline/specs.json'));
  const sem = s => s.replace(/\s+/g, '');
  assert.ok(ini > 0);
  assert.equal(sem(doSite), sem(doPipeline));
});
