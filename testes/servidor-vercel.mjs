// Servidor local que imita a Vercel para o e2e: publica só site/ (outputDirectory do vercel.json), roda as rotas de api/*.mjs,
// aplica os cabeçalhos do vercel.json, recusa pedidos acima de 4,5 MB e oferece um Upstash falso em memória (porta 8791).
// Uso: PORTA=8788 EMAIL_ACESSO=... node testes/servidor-vercel.mjs
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const RAIZ = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const CONFIG = JSON.parse(fs.readFileSync(path.join(RAIZ, 'vercel.json'), 'utf8'));
const PUBLICO = path.join(RAIZ, CONFIG.outputDirectory);
const CABECALHOS = CONFIG.headers.find(h => h.source === '/(.*)').headers;
const PORTA = Number(process.env.PORTA || 8788), PORTA_KV = Number(process.env.PORTA_KV || 8791);
const LIMITE_CORPO = 4.5 * 1024 * 1024;
const TIPOS = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.pdf': 'application/pdf', '.json': 'application/json' };

// Upstash falso: POST com ["GET",k] | ["SET",k,v,"EX",s] | ["DEL",k]
const dados = new Map();
const kv = http.createServer((req, res) => {
  let corpo = '';
  req.on('data', c => { corpo += c; });
  req.on('end', () => {
    if (req.headers.authorization !== 'Bearer token-local') { res.writeHead(401); return res.end('{"error":"auth"}'); }
    const [cmd, k, v, ex, s] = JSON.parse(corpo);
    const vivo = dados.has(k) && (!dados.get(k).ate || dados.get(k).ate > Date.now());
    let result = 'OK';
    if (cmd === 'GET') result = vivo ? dados.get(k).v : null;
    else if (cmd === 'SET') dados.set(k, { v, ate: ex === 'EX' ? Date.now() + Number(s) * 1000 : 0 });
    else if (cmd === 'DEL') { result = dados.delete(k) ? 1 : 0; }
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ result }));
  });
});
await new Promise(ok => kv.listen(PORTA_KV, '127.0.0.1', ok));
process.env.KV_REST_API_URL = `http://127.0.0.1:${PORTA_KV}`;
process.env.KV_REST_API_TOKEN = 'token-local';

const comCabecalhos = (extra = {}) => Object.assign(Object.fromEntries(CABECALHOS.map(h => [h.key, h.value])), extra);

async function rotaApi(req, res, nome, corpo) {
  const arquivo = path.join(RAIZ, 'api', nome + '.mjs');
  if (!/^[a-z]+$/.test(nome) || !fs.existsSync(arquivo)) { res.writeHead(404, comCabecalhos()); return res.end('NOT_FOUND'); }
  const mod = await import(pathToFileURL(arquivo).href);
  const funcao = mod[req.method];
  if (typeof funcao !== 'function') { res.writeHead(405, comCabecalhos()); return res.end(); }
  const headers = new Headers();
  for (const [k, v] of Object.entries(req.headers)) headers.set(k, Array.isArray(v) ? v.join(', ') : v);
  headers.set('x-real-ip', req.socket.remoteAddress || '127.0.0.1');
  const request = new Request(`http://127.0.0.1:${PORTA}${req.url}`, { method: req.method, headers, body: ['GET', 'HEAD'].includes(req.method) ? undefined : corpo });
  const resposta = await funcao(request);
  const saida = comCabecalhos();
  resposta.headers.forEach((v, k) => { if (k !== 'set-cookie') saida[k] = v; });
  const cookies = resposta.headers.getSetCookie();
  if (cookies.length) saida['set-cookie'] = cookies;
  res.writeHead(resposta.status, saida);
  if (!resposta.body) return res.end();
  for await (const pedaco of resposta.body) res.write(pedaco);
  res.end();
}

function estatico(req, res) {
  const caminho = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  let arquivo = path.normalize(path.join(PUBLICO, caminho));
  if (!arquivo.startsWith(PUBLICO)) { res.writeHead(404, comCabecalhos()); return res.end('NOT_FOUND'); }
  if (fs.existsSync(arquivo) && fs.statSync(arquivo).isDirectory()) arquivo = path.join(arquivo, 'index.html');
  if (!fs.existsSync(arquivo) || path.basename(arquivo).startsWith('_')) { res.writeHead(404, comCabecalhos()); return res.end('NOT_FOUND'); }
  res.writeHead(200, comCabecalhos({ 'Content-Type': TIPOS[path.extname(arquivo)] || 'application/octet-stream' }));
  fs.createReadStream(arquivo).pipe(res);
}

const servidor = http.createServer((req, res) => {
  const pedacos = []; let tamanho = 0, grande = false;
  req.on('data', c => { tamanho += c.length; if (tamanho > LIMITE_CORPO) grande = true; else pedacos.push(c); });
  req.on('end', async () => {
    try {
      if (grande) { res.writeHead(413, comCabecalhos()); return res.end('FUNCTION_PAYLOAD_TOO_LARGE'); }
      const m = new URL(req.url, 'http://x').pathname.match(/^\/api\/([^/]+)\/?$/);
      if (m) return await rotaApi(req, res, m[1], Buffer.concat(pedacos));
      estatico(req, res);
    } catch (e) {
      console.log('servidor-vercel: erro ' + (e && e.name));
      if (!res.headersSent) res.writeHead(500);
      res.end();
    }
  });
});
await new Promise(ok => servidor.listen(PORTA, '127.0.0.1', ok));
console.log(`servidor estilo Vercel em http://127.0.0.1:${PORTA}`);
const parar = () => { servidor.close(); kv.close(); process.exit(0); };
process.on('SIGTERM', parar);
process.on('SIGINT', parar);
