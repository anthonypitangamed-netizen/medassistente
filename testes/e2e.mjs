// Sobe uma DeepSeek falsa (porta 8790) e o site com wrangler (porta 8788) e percorre o fluxo no Chromium.
import http from 'node:http';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import PDFLib from 'pdf-lib';

const RAIZ = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const PORTA_SITE = 8788, PORTA_IA = 8790;
const SITE = `http://127.0.0.1:${PORTA_SITE}`;
const EMAIL = 'teste@tonymed.local', SENHA = 'senha-de-teste-e2e';
const { PDFDocument } = PDFLib;
const lerDocs = f => JSON.parse(fs.readFileSync(path.join(RAIZ, 'testes', f), 'utf8'));
const docs = [...lerDocs('docs3.json'), ...lerDocs('docs6.json')];
const PAGINAS = { receita: 2 };
const TRANSCRICAO = '# EXAMES DESTA INTERNAÇÃO:\n\n1 - EXAMES LABORATORIAIS:\n01/12/26: HB 12,3\n';

// DeepSeek falsa: responde em 2 pedaços SSE
const recebidos = [];
const ia = http.createServer((req, res) => {
  let corpo = '';
  req.on('data', c => { corpo += c; });
  req.on('end', () => {
    const j = JSON.parse(corpo);
    recebidos.push(j);
    const texto = j.response_format ? JSON.stringify({ documentos: docs, pendencias: [] }) : TRANSCRICAO;
    const meio = Math.floor(texto.length / 2);
    res.writeHead(200, { 'Content-Type': 'text/event-stream' });
    for (const [t, fim] of [[texto.slice(0, meio), null], [texto.slice(meio), 'stop']]) {
      res.write('data: ' + JSON.stringify({ choices: [{ delta: { content: t }, finish_reason: fim }] }) + '\n\n');
    }
    res.end('data: [DONE]\n\n');
  });
});
await new Promise(ok => ia.listen(PORTA_IA, '127.0.0.1', ok));

const vars = {
  EMAIL_ACESSO: EMAIL, SENHA_ACESSO: SENHA, SEGREDO_COOKIE: 'segredo-local-e2e',
  DEEPSEEK_API_KEY: 'chave-falsa', DEEPSEEK_URL: `http://127.0.0.1:${PORTA_IA}`, ESPERA_ERRO_MS: '0'
};
// E2E_ALVO=vercel: servidor local estilo Vercel (testes/servidor-vercel.mjs); sem isso, Cloudflare Pages (wrangler)
const ALVO = process.env.E2E_ALVO === 'vercel' ? 'vercel' : 'cloudflare';
let wr;
if (ALVO === 'vercel') {
  wr = spawn(process.execPath, [path.join(RAIZ, 'testes', 'servidor-vercel.mjs')], { cwd: RAIZ, stdio: 'inherit', env: { ...process.env, ...vars, PORTA: String(PORTA_SITE) } });
} else {
  const PERSISTIR = fs.mkdtempSync(path.join(os.tmpdir(), 'tonymed-e2e-'));
  const args = ['wrangler', 'pages', 'dev', '--ip', '127.0.0.1', '--port', String(PORTA_SITE), '--kv', 'TONYMED_KV', '--persist-to', PERSISTIR, ...Object.entries(vars).flatMap(([k, v]) => ['--binding', `${k}=${v}`])];
  wr = spawn('npx', args, { cwd: RAIZ, shell: true, stdio: 'inherit' });
}
console.log('alvo do e2e: ' + ALVO);
const pararWrangler = () => (process.platform === 'win32' ? spawn('taskkill', ['/pid', String(wr.pid), '/T', '/F']) : wr.kill());

async function esperarSite() {
  for (let i = 0; i < 120; i++) {
    try { if ((await fetch(SITE + '/')).ok) return; } catch { /* ainda subindo */ }
    await new Promise(ok => setTimeout(ok, 500));
  }
  throw new Error('wrangler não subiu em 60 s');
}

async function entrar(pg, senha) {
  await pg.click('text=Clique aqui e veja!');
  await pg.click('#t-porque >> text=Entrar');
  await pg.fill('#ac-email', EMAIL);
  await pg.fill('#ac-senha', senha);
  await pg.click('#f-acesso button[type=submit]');
}

async function preencherMedico(pg) {
  await pg.fill('#med-nome', 'Medico Ficticio de Teste');
  await pg.fill('#med-cns', '000000000000000');
  await pg.fill('#med-crm', 'CRM-GO 00000');
}

let navegador;
try {
  await esperarSite();
  navegador = await chromium.launch();
  const ctx = await navegador.newContext({ acceptDownloads: true });
  const pg = await ctx.newPage();
  const erros = [], externos = [];
  pg.on('pageerror', e => erros.push(String(e)));
  pg.on('console', m => { if (m.type() === 'error' && /Content Security Policy|Refused to/i.test(m.text())) erros.push(m.text()); });
  pg.on('request', r => { if (!/^(http:\/\/127\.0\.0\.1:8788\/|data:|blob:)/.test(r.url())) externos.push(r.url()); });

  // 1. Nada interno publicado (Pages pode devolver index.html no lugar: o conteúdo não pode ser o arquivo real)
  for (const p of ['CLAUDE.md', 'pipeline/engine.js', 'functions/api/login.js', 'api/login.mjs', 'vercel.json', 'site/_headers', 'referencias/PROMPT_MESTRE.md', 'docs/specs/2026-12-05-tonymed-site-proprio-design.md']) {
    const t = await (await ctx.request.get(`${SITE}/${p}`)).text();
    assert.notEqual(t, fs.readFileSync(path.join(RAIZ, p), 'utf8'), 'publicado: ' + p);
  }
  console.log('ok: arquivos internos não publicados');

  // 2. API sem login
  assert.equal((await ctx.request.post(`${SITE}/api/ia`, { data: { modo: 'texto', prompt: 'x' } })).status(), 401);
  console.log('ok: /api/ia sem login = 401');

  // 3. Login: senha errada e depois certa
  await pg.goto(SITE + '/');
  await entrar(pg, 'senha-errada');
  await pg.waitForFunction(() => document.getElementById('ac-erro').textContent === 'E-mail ou senha incorretos.');
  await pg.fill('#ac-senha', SENHA);
  await pg.click('#f-acesso button[type=submit]');
  await pg.click('#li-concordo');
  await pg.waitForSelector('#t-hub', { state: 'visible' });
  console.log('ok: login');

  // 4. Gerar documentos no HC
  await pg.click('#t-hub .barra >> nth=0');
  await preencherMedico(pg);
  await pg.fill('#consulta', 'Paciente fictício, 50 anos.\n#CONDUTA\nSolicitar US de abdome total, atestado de 2 dias e TRM.');
  await pg.click('#realizar');
  await pg.waitForFunction(() => /documento\(s\) gerado\(s\)/.test(document.getElementById('status').textContent), null, { timeout: 30000 });
  assert.equal(await pg.locator('#docs .doc').count(), docs.length);
  assert.deepEqual(recebidos.at(-1).response_format, { type: 'json_object' });
  for (let i = 0; i < docs.length; i++) {
    const [download] = await Promise.all([pg.waitForEvent('download'), pg.locator('#docs .doc button').nth(i).click()]);
    assert.match(download.suggestedFilename(), /\.pdf$/);
    const pdf = await PDFDocument.load(fs.readFileSync(await download.path()));
    assert.equal(pdf.getPageCount(), PAGINAS[docs[i].modelo] || 1, docs[i].modelo);
  }
  console.log('ok: documentos gerados e os ' + docs.length + ' PDFs abrem (receita com 2 vias = 2 páginas)');

  // 5. Transcrição com uma imagem e um PDF fictício (exercita o pdf.js local sob a CSP)
  await pg.click('#t-app >> text=Menu de assistentes');
  await pg.click('#t-hub .barra >> nth=3');
  await pg.setInputFiles('#tr-arq', [
    path.join(RAIZ, 'site', 'assets', 'img1.png'),
    path.join(RAIZ, 'referencias', 'exemplos_preenchidos_ficticios', 'hc', 'exames-exemplo-HC.pdf')
  ]);
  await pg.click('#tr-go');
  await pg.waitForFunction(() => document.getElementById('tr-status').textContent.startsWith('Transcrição pronta'), null, { timeout: 60000 });
  assert.ok((await pg.inputValue('#tr-saida')).includes('EXAMES DESTA INTERNAÇÃO'));
  const conteudos = recebidos.map(j => j.messages.at(-1).content);
  assert.ok(conteudos.some(c => Array.isArray(c) && c.some(x => x.type === 'image_url')), 'imagem enviada');
  assert.ok(conteudos.some(c => JSON.stringify(c).includes('ARQUIVO: exames-exemplo-HC.pdf')), 'PDF lido');
  console.log('ok: transcrição com imagem e PDF');

  // 6. Sair limpa a tela e o cookie (antes, provar que o cookie da sessão funciona: chamada logada = 200)
  assert.equal((await ctx.request.post(`${SITE}/api/ia`, { data: { modo: 'texto', prompt: 'x' } })).status(), 200);
  await pg.click('#t-transc >> text=Sair');
  await pg.waitForSelector('#t-inicio', { state: 'visible' });
  assert.equal(await pg.inputValue('#tr-saida'), '');
  await pg.waitForTimeout(500);
  assert.equal((await ctx.request.post(`${SITE}/api/ia`, { data: { modo: 'texto', prompt: 'x' } })).status(), 401);
  console.log('ok: sair limpa tela e sessão');

  // 7. Cadastro grátis não libera acesso
  // (a tela de planos é aberta pelo link "Planos"; o formulário grátis é form[data-plano=free])
  await pg.goto(SITE + '/');
  await pg.evaluate(() => { const f = document.querySelector('form[data-plano=free]'); f.closest('section').hidden = false; });
  await pg.fill('form[data-plano=free] [name=email]', EMAIL);
  await pg.fill('form[data-plano=free] [name=senha]', 'qualquer123');
  await pg.click('form[data-plano=free] button[type=submit]');
  assert.equal(await pg.textContent('form[data-plano=free] .msg'), 'Cadastro de novos médicos em breve.');
  console.log('ok: cadastro grátis bloqueado');

  // 7b. Limite de aparelhos: um segundo computador derruba os dois; a tela do primeiro se limpa sozinha
  const regras = await pg.textContent('#t-regras');
  assert.ok(regras.includes('Até 1 computador e 1 celular por conta ao mesmo tempo.'));
  const ctxA = await navegador.newContext();
  await ctxA.addInitScript(() => { window.TONYMED_INTERVALO_SESSAO = 1000; });
  const pgA = await ctxA.newPage();
  await pgA.goto(SITE + '/');
  await entrar(pgA, SENHA);
  await pgA.click('#li-concordo');
  await pgA.waitForSelector('#t-hub', { state: 'visible' });
  await pgA.click('#t-hub .barra >> nth=0');
  await pgA.fill('#consulta', 'Paciente fictício.\n#CONDUTA\nAtestado de 1 dia.');
  const ctxB = await navegador.newContext();
  const pgB = await ctxB.newPage();
  await pgB.goto(SITE + '/');
  await entrar(pgB, SENHA);
  await pgB.waitForFunction(() => /^Detectamos outro computador conectado/.test(document.getElementById('ac-erro').textContent));
  await pgA.waitForSelector('#t-acesso', { state: 'visible', timeout: 15000 });
  assert.equal(await pgA.textContent('#ac-erro'), 'Sua sessão foi encerrada porque esta conta entrou em outro aparelho do mesmo tipo.');
  assert.equal(await pgA.inputValue('#consulta'), '');
  await pgB.fill('#ac-senha', SENHA);
  await pgB.click('#f-acesso button[type=submit]');
  await pgB.click('#li-concordo');
  await pgB.waitForSelector('#t-hub', { state: 'visible' });
  await Promise.all([pgB.waitForResponse(r => r.url().endsWith('/api/logout')), pgB.click('#t-hub [data-sair]')]);
  await pgB.waitForSelector('#t-inicio', { state: 'visible' });
  await ctxA.close();
  await ctxB.close();
  console.log('ok: segundo computador encerra as sessões e limpa a tela');

  // 8. Sessão expirada volta para o acesso (recarregar a página zera a memória, então as regras aparecem de novo)
  await pg.goto(SITE + '/');
  await entrar(pg, SENHA);
  await pg.click('#li-concordo');
  await pg.waitForSelector('#t-hub', { state: 'visible' });
  await pg.click('#t-hub .barra >> nth=0');
  await ctx.clearCookies();
  await preencherMedico(pg);
  await pg.fill('#consulta', 'Paciente fictício.\n#CONDUTA\nAtestado de 1 dia.');
  await pg.click('#realizar');
  await pg.waitForSelector('#t-acesso', { state: 'visible', timeout: 15000 });
  assert.equal(await pg.textContent('#ac-erro'), 'Sua sessão expirou, entre de novo.');
  console.log('ok: sessão expirada volta ao acesso');

  // 9. Cabeçalhos de segurança e nada carregado de fora
  const cab = (await ctx.request.get(SITE + '/')).headers();
  assert.match(cab['content-security-policy'] || '', /default-src 'self'/);
  assert.equal(cab['x-frame-options'], 'DENY');
  assert.equal(cab['x-content-type-options'], 'nosniff');
  assert.equal(cab['referrer-policy'], 'no-referrer');
  assert.deepEqual(externos, []);
  console.log('ok: cabeçalhos de segurança');

  // 10. Limite de tentativas: 5 senhas erradas bloqueiam o login (fica por último: bloqueia este IP por 15 min)
  for (let i = 0; i < 5; i++) {
    const r = await ctx.request.post(`${SITE}/api/login`, { data: { email: EMAIL, senha: 'errada-' + i } });
    assert.equal(r.status(), 401);
  }
  await pg.goto(SITE + '/');
  await entrar(pg, SENHA);
  await pg.waitForFunction(() => document.getElementById('ac-erro').textContent === 'Muitas tentativas. Aguarde 15 minutos e tente de novo.');
  console.log('ok: login bloqueado após 5 senhas erradas');

  assert.deepEqual(erros, []);
  console.log('E2E: TUDO OK');
} catch (e) {
  console.error('E2E FALHOU:', e);
  process.exitCode = 1;
} finally {
  if (navegador) await navegador.close();
  ia.close();
  pararWrangler();
}
