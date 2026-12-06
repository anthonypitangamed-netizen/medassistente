import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const SITE = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..', 'site');
const ler = f => fs.readFileSync(path.join(SITE, f), 'utf8');

test('bibliotecas existem em site/vendor', () => {
  for (const f of ['pdf-lib.min.js', 'jspdf.umd.min.js', 'pdf.min.js', 'pdf.worker.min.js']) {
    assert.ok(fs.statSync(path.join(SITE, 'vendor', f)).size > 10000, f);
  }
});

test('nenhum script vem de fora do site', () => {
  assert.ok(!/<script[^>]+src="https?:/i.test(ler('index.html')));
  assert.ok(!ler('app.js').includes('cdnjs'));
});

test('pdf.js sem eval (CVE-2024-4367)', () => {
  assert.ok(ler('app.js').includes('isEvalSupported: false'));
});
