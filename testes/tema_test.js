const fs = require('fs'), path = require('path'), os = require('os'), PDFLib = require('pdf-lib');
global.atob = s => Buffer.from(s, 'base64').toString('binary');
const RAIZ = path.join(__dirname, '..');
const { criarTema } = require(path.join(RAIZ, 'pipeline', 'tema.js'));
const logo = fs.readFileSync(path.join(RAIZ, 'pipeline', 'reum_pdf.b64'), 'utf8').trim();
(async () => {
  const entradas = [
    ['receita', path.join(RAIZ, 'site', 'templates', 'receita.pdf')],
    ['exames', path.join(RAIZ, 'site', 'templates', 'exames.pdf')],
    ['especial', path.join(os.tmpdir(), 'out_especial.pdf')]
  ];
  for (const [m, f] of entradas) {
    const out = await criarTema().aplicar(PDFLib, fs.readFileSync(f), m, logo);
    fs.writeFileSync(path.join(os.tmpdir(), 'tema_' + m + '.pdf'), out);
    console.log(m, out.length);
  }
})().catch(e => { console.error(e); process.exitCode = 1; });
