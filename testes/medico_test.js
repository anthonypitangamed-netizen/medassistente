// LME, atestado, CCIH e receita especial devem sair com o médico do painel (fictício) e sem nenhum dado real.
const fs = require('fs'), path = require('path'), PDFLib = require('pdf-lib');
const pdfjs = require('pdfjs-dist/legacy/build/pdf.js');
const RAIZ = path.join(__dirname, '..');
const code = fs.readFileSync(path.join(RAIZ, 'pipeline', 'engine.js'), 'utf8')
  .replace('/*OPS*/{}', fs.readFileSync(path.join(RAIZ, 'pipeline', 'specs.json'), 'utf8'));
const mod = { exports: {} }; new Function('module', code)(mod);
const MED = { nome: 'MEDICO FICTICIO DE TESTE', cns: '000000000000000', crm: 'CRM-GO 00000' };
const limpar = s => String(s == null ? '' : s).replace(/[^\n -~ -ÿ]/g, '?');
const M = mod.exports({ up: s => String(s == null ? '' : s).toUpperCase(), limpar, hoje: () => '04/12/2026', med: () => MED });
const ler = f => JSON.parse(fs.readFileSync(path.join(__dirname, f), 'utf8'));
const docs = [...ler('docs.json'), ...ler('docs2.json')].filter(d => ['lme', 'atestado', 'ccih', 'especial'].includes(d.modelo));
const PROIBIDOS = ['PITANGA', '33394', '703508087573530'];

async function texto(bytes) {
  const pdf = await pdfjs.getDocument({ data: new Uint8Array(bytes), isEvalSupported: false }).promise;
  let t = '';
  for (let p = 1; p <= pdf.numPages; p++) t += (await (await pdf.getPage(p)).getTextContent()).items.map(i => i.str).join(' ') + '\n';
  return t;
}

(async () => {
  if (docs.length !== 4) throw new Error('esperava 4 documentos, achei ' + docs.length);
  for (const d of docs) {
    const out = await M.montar(PDFLib, d, fs.readFileSync(path.join(RAIZ, 'site', 'templates', d.modelo + '.pdf')));
    const t = await texto(out);
    const ruins = PROIBIDOS.filter(p => t.includes(p));
    const ok = t.includes('MEDICO FICTICIO DE TESTE') && ruins.length === 0;
    console.log('medico', d.modelo, ok ? 'ok' : 'ERRO ' + ruins.join(','));
    if (!ok) process.exitCode = 1;
  }
})().catch(e => { console.error(e); process.exitCode = 1; });
