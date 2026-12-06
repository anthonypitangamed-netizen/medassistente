import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const SITE = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..', 'site');
const html = fs.readFileSync(path.join(SITE, 'index.html'), 'utf8');
const app = fs.readFileSync(path.join(SITE, 'app.js'), 'utf8');

test('campos do médico sem valor fixo no HTML', () => {
  for (const id of ['med-nome', 'med-cns', 'med-crm']) {
    const tag = html.match(new RegExp('<input[^>]*id="' + id + '"[^>]*>'))[0];
    assert.ok(!/\svalue=/.test(tag), id);
  }
});

test('app.js não preenche o médico com valor fixo', () => {
  assert.ok(!/\$\('med-(nome|cns|crm)'\)\.value\s*=\s*'[^']+'/.test(app));
});

test('médico incompleto não chama a IA', () => {
  assert.ok(app.includes("'Preencha nome, CNS e CRM do médico solicitante.'"));
});

test('nenhum dado real do médico no site (PDFs e prompt)', () => {
  for (const f of ['index.html', 'app.js', 'adaptador.js']) {
    const t = fs.readFileSync(path.join(SITE, f), 'utf8');
    // o crédito "Desenvolvido por Anthony Pitanga" (index.html) é autoria e fica; o proibido é o médico solicitante fixo
    for (const p of ['PITANGA', 'Viana Pitanga', 'VIANA PITANGA', '33394', '703508087573530']) assert.ok(!t.includes(p), f + ': ' + p);
  }
});
