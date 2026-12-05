const fs=require('fs'),PDFLib=require('/home/claude/test/libs/node_modules/pdf-lib'); global.atob=s=>Buffer.from(s,'base64').toString('binary');
const {criarTema}=require('/home/claude/site/tema.js'); const logo=fs.readFileSync('/home/claude/site/reum_pdf.b64','utf8').trim();
(async()=>{for(const [m,f] of [['receita','/home/claude/site/templates/receita.pdf'],['exames','/home/claude/site/templates/exames.pdf'],['especial','/tmp/out_especial.pdf']]){
 const out=await criarTema().aplicar(PDFLib,fs.readFileSync(f),m,logo); fs.writeFileSync('/tmp/tema_'+m+'.pdf',out); console.log(m,out.length)}})();
