// Copia as bibliotecas do navegador de node_modules para site/vendor e confere com o cdnjs (SHA-256).
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const RAIZ = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const ARQUIVOS = [
  ['pdf-lib/dist/pdf-lib.min.js', 'pdf-lib.min.js', 'https://cdnjs.cloudflare.com/ajax/libs/pdf-lib/1.17.1/pdf-lib.min.js'],
  ['jspdf/dist/jspdf.umd.min.js', 'jspdf.umd.min.js', 'https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js'],
  ['pdfjs-dist/build/pdf.min.js', 'pdf.min.js', 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js'],
  ['pdfjs-dist/build/pdf.worker.min.js', 'pdf.worker.min.js', 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js']
];
const sha = b => crypto.createHash('sha256').update(b).digest('hex');
const destino = path.join(RAIZ, 'site', 'vendor');
fs.mkdirSync(destino, { recursive: true });
let tudoIgual = true;
for (const [origem, nome, cdn] of ARQUIVOS) {
  const local = fs.readFileSync(path.join(RAIZ, 'node_modules', origem));
  const remoto = Buffer.from(await (await fetch(cdn)).arrayBuffer());
  const igual = sha(local) === sha(remoto);
  if (!igual) tudoIgual = false;
  fs.writeFileSync(path.join(destino, nome), local);
  console.log(nome, sha(local), igual ? 'igual ao cdnjs' : 'DIFERENTE do cdnjs');
}
if (!tudoIgual) process.exitCode = 1;
