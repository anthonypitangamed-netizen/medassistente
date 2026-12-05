// DeepSeek SIMULADA para demonstração local (porta 8790). Não usa internet nem chave.
// Documentos: sempre os de testes/docs3.json (pedido, atestado, TRM). Transcrição: texto fixo de exemplo.
// Uso: node testes/ia-falsa.mjs   (e no .dev.vars: DEEPSEEK_URL=http://127.0.0.1:8790)
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const RAIZ = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const docs = JSON.parse(fs.readFileSync(path.join(RAIZ, 'testes', 'docs3.json'), 'utf8'));
const TRANSCRICAO = '# EXAMES DESTA INTERNAÇÃO:\n\n1 - EXAMES LABORATORIAIS:\n01/12/26: HB 12,3 / HT 38,0 / LEUCO 8.500 / PLAQ 250.000 / CR 1,0\n\n2 - EXAMES DE IMAGEM/OUTROS:\n[SIMULAÇÃO: nenhuma IA real leu o arquivo]\n';

http.createServer((req, res) => {
  let corpo = '';
  req.on('data', c => { corpo += c; });
  req.on('end', () => {
    let j = {};
    try { j = JSON.parse(corpo); } catch { /* ignora */ }
    const texto = j.response_format ? JSON.stringify({ documentos: docs, pendencias: ['SIMULAÇÃO: documentos fixos de exemplo, não gerados a partir do texto digitado.'] }) : TRANSCRICAO;
    res.writeHead(200, { 'Content-Type': 'text/event-stream' });
    for (let i = 0; i < texto.length; i += 40) {
      res.write('data: ' + JSON.stringify({ choices: [{ delta: { content: texto.slice(i, i + 40) }, finish_reason: i + 40 >= texto.length ? 'stop' : null }] }) + '\n\n');
    }
    res.end('data: [DONE]\n\n');
  });
}).listen(8790, '127.0.0.1', () => console.log('IA simulada em http://127.0.0.1:8790'));
