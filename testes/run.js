const fs = require('fs'), L = '/home/claude/test/libs/node_modules/', PDFLib = require(L + 'pdf-lib');
const code = fs.readFileSync('/home/claude/site/engine.js', 'utf8').replace('/*OPS*/{}', fs.readFileSync('/home/claude/site/specs.json', 'utf8'));
const mod = { exports: {} }; new Function('module', code)(mod); const criar = mod.exports;
const limpar = s => String(s == null ? '' : s).replace(/[^\n -~ -ÿ]/g, '?');
const C = { up: s => String(s == null ? '' : s).toUpperCase(), limpar, hoje: () => '04/12/2026', med: () => ({ nome: 'ANTHONY YURI VIANA PITANGA', cns: '703508087573530', crm: 'CRM-GO 33394' }) };
const M = criar(C);
const docs = JSON.parse(fs.readFileSync(process.argv[2] || '/home/claude/test/motor/docs.json', 'utf8'));
(async () => { for (const d of docs) {
  const b = fs.readFileSync('/home/claude/site/templates/' + d.modelo + '.pdf');
  try { const out = await M.montar(PDFLib, d, b); fs.writeFileSync('/tmp/out_' + d.modelo + '.pdf', out); console.log(d.modelo, 'ok', out.length); } catch (e) { console.log(d.modelo, 'ERRO', e.stack.split('\n').slice(0,6).join(' | ')); }
} })();
