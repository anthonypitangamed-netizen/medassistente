# Plano de implementação: TonyMED no site próprio (Peça 1)

> Para quem for executar: seguir tarefa por tarefa, na ordem. Os passos usam checkbox (`- [ ]`) para acompanhamento.

**Objetivo:** colocar o TonyMED no ar em `https://<nome>.pages.dev`, com login real de um usuário e a IA da DeepSeek no lugar do `window.claude`.

**Arquitetura:** o site estático vai para `site/` e é publicado pelo Cloudflare Pages. Três Pages Functions (`/api/login`, `/api/logout`, `/api/ia`) guardam a chave da DeepSeek e conferem um cookie assinado. Um `site/adaptador.js` imita `window.claude.use('sample'|'downloads')` quando o site roda fora do Claude, então o `app.js` quase não muda.

**Stack:** Cloudflare Pages + Pages Functions (Workers runtime, ES modules), Node.js LTS (≥ 22), `wrangler`, `node:test`, `playwright`, `pdf-lib` 1.17.1 (só para os testes antigos do motor), API DeepSeek (`/chat/completions`, formato OpenAI).

**Spec:** `docs/specs/2026-12-05-tonymed-site-proprio-design.md`

## Restrições globais

- Pasta do projeto: `C:\Users\User\Documents\ANTHONY\tonymed` (todos os comandos rodam nela, no PowerShell).
- Só `site/` é publicada. Nada de `pipeline/`, `referencias/`, `testes/`, `docs/`, `CLAUDE.md` pode ficar acessível no site.
- Nunca gravar dado de paciente: nada de localStorage/sessionStorage/IndexedDB; as Functions não registram prompt, imagens nem resposta em log (só código de status).
- Modelo padrão: `deepseek-flash`, configurável por `MODELO_IA`. URL padrão: `https://api.deepseek.com`, configurável por `DEEPSEEK_URL`.
- Variáveis do servidor: `DEEPSEEK_API_KEY`, `EMAIL_ACESSO`, `SENHA_ACESSO`, `SEGREDO_COOKIE` (segredos) e `MODELO_IA` (variável comum). Opcional só para testes: `ESPERA_ERRO_MS`.
- Cookie: nome `tm_sessao`, validade 12 h (43200 s), `HttpOnly; Secure; SameSite=Strict; Path=/`.
- Limites: no máximo 6 imagens por chamada (`limits().images = 6`); corpo até 40 MB; `max_tokens: 16000`; tempo máximo no navegador 3 min (180000 ms).
- Mensagens ao usuário (texto exato):
  - `Sua sessão expirou, entre de novo.`
  - `IA indisponível no momento, tente em instantes.`
  - `Créditos da IA esgotados.`
  - `Erro de configuração do servidor.`
  - `A IA demorou demais, tente com menos conteúdo.`
  - `Pedido grande demais, envie menos imagens.`
  - `E-mail ou senha incorretos.`
  - `Cadastro de novos médicos em breve.`
- O Claude **não** digita chave de API nem senha: `DEEPSEEK_API_KEY`, `SENHA_ACESSO` e `SEGREDO_COOKIE` são cadastrados pelo Dr. Anthony.
- Instalar programas (Node, Git) e criar conta na Cloudflare exigem aprovação do Dr. Anthony antes.
- Dentro do Claude (artefato), `window.claude` já existe: o adaptador não pode substituí-lo e o login continua simulado.

---

## Mapa de arquivos

| Arquivo | Ação | Responsabilidade |
|---|---|---|
| `.gitignore` | Criar | Ignorar `node_modules/`, `.wrangler/`, `.dev.vars` |
| `package.json` | Criar | Dependências de desenvolvimento e scripts `test`, `test:motor`, `test:e2e`, `dev`, `deploy` |
| `wrangler.toml` | Criar | Nome do projeto Pages, pasta publicada `site`, variável `MODELO_IA` |
| `functions/package.json` | Criar | Marca `functions/` como ES modules para o Node dos testes |
| `site/` (index.html, style.css, app.js, modelos.js, assets/, templates/) | Mover da raiz | O site publicado |
| `functions/_lib/sessao.js` | Criar | Assinar e verificar o cookie de sessão |
| `functions/_lib/deepseek.js` | Criar | Montar o corpo da DeepSeek e chamar com 1 nova tentativa |
| `functions/api/login.js` | Criar | `POST /api/login` |
| `functions/api/logout.js` | Criar | `POST /api/logout` |
| `functions/api/ia.js` | Criar | `POST /api/ia` |
| `site/adaptador.js` | Criar | `window.claude` falso ligado ao servidor |
| `site/index.html:451-452` | Modificar | Carregar `adaptador.js` antes de `app.js` |
| `site/app.js` (login, plano grátis, sair, sessão expirada) | Modificar | Login real quando há servidor |
| `testes/run.js`, `testes/tema_test.js` | Modificar | Trocar caminhos `/home/claude/...` por caminhos do projeto |
| `testes/unit/*.test.mjs` | Criar | Testes unitários (`node --test`) |
| `testes/e2e.mjs` | Criar | Site completo local com DeepSeek falsa + Playwright |
| `CLAUDE.md` seção B | Modificar | Nova estrutura e como publicar |

---

### Tarefa 0: ferramentas e repositório

**Arquivos:**
- Criar: `.gitignore`

**Interfaces:**
- Consome: nada
- Entrega: repositório Git em `tonymed/` com o estado atual commitado na `main` e a branch de trabalho `peca1-site-proprio`; `node`, `npm`, `npx` e `git` disponíveis no PowerShell.

- [ ] **Passo 1: pedir aprovação e instalar Node.js LTS e Git**

Perguntar ao Dr. Anthony se pode instalar. Com o sim, rodar:

```powershell
winget install --id OpenJS.NodeJS.LTS -e --accept-source-agreements --accept-package-agreements
winget install --id Git.Git -e --accept-source-agreements --accept-package-agreements
```

Fechar e reabrir o terminal (o PATH muda). Conferir:

```powershell
node --version; npm --version; git --version
```

Esperado: `v22.x` ou maior, um número de versão do npm e `git version 2.x`.

- [ ] **Passo 2: pedir nome e e-mail para os commits**

Perguntar ao Dr. Anthony qual nome e e-mail usar nos commits (fica só neste repositório local). Com a resposta:

```powershell
git init -b main
git config user.name "<nome informado>"
git config user.email "<e-mail informado>"
```

- [ ] **Passo 3: criar o `.gitignore`**

```gitignore
node_modules/
.wrangler/
.dev.vars
```

- [ ] **Passo 4: commit do estado atual e branch de trabalho**

```powershell
git add -A
git commit -m "chore: estado inicial do TonyMED (artefato) e design da Peça 1"
git checkout -b peca1-site-proprio
git log --oneline
```

Esperado: um commit listado e `Switched to a new branch 'peca1-site-proprio'`.

---

### Tarefa 1: site em `site/`, configuração do projeto e testes antigos rodando

**Arquivos:**
- Mover: `index.html`, `style.css`, `app.js`, `modelos.js`, `assets/`, `templates/` → `site/`
- Criar: `package.json`, `wrangler.toml`, `functions/package.json`
- Modificar: `testes/run.js` (arquivo inteiro), `testes/tema_test.js` (arquivo inteiro)

**Interfaces:**
- Consome: repositório da Tarefa 0
- Entrega: `npm test` (roda `testes/unit/*.test.mjs`), `npm run test:motor`, `npm run test:e2e`, `npm run dev`, `npm run deploy`; site servido de `site/`.

- [ ] **Passo 1: mover o site**

```powershell
New-Item -ItemType Directory site | Out-Null
git mv index.html style.css app.js modelos.js assets templates site/
git status --short
```

Esperado: linhas `R  index.html -> site/index.html` etc.

- [ ] **Passo 2: criar `package.json`**

```json
{
  "name": "tonymed",
  "private": true,
  "scripts": {
    "test": "node --test --test-reporter=tap testes/unit/*.test.mjs",
    "test:motor": "node testes/run.js && node testes/run.js testes/docs2.json && node testes/tema_test.js",
    "test:e2e": "node testes/e2e.mjs",
    "dev": "wrangler pages dev",
    "deploy": "wrangler pages deploy"
  }
}
```

- [ ] **Passo 3: instalar as dependências de desenvolvimento**

```powershell
npm install -D wrangler playwright pdf-lib@1.17.1
npx playwright install chromium
```

Esperado: `package.json` ganha `devDependencies` com as três; `package-lock.json` criado; Chromium baixado.

- [ ] **Passo 4: criar `wrangler.toml`**

```toml
name = "tonymed"
pages_build_output_dir = "site"
compatibility_date = "2026-11-01"

[vars]
MODELO_IA = "deepseek-flash"
```

- [ ] **Passo 5: criar `functions/package.json`**

```json
{ "type": "module" }
```

- [ ] **Passo 6: reescrever `testes/run.js` com caminhos do projeto**

```js
const fs = require('fs'), path = require('path'), os = require('os'), PDFLib = require('pdf-lib');
const RAIZ = path.join(__dirname, '..');
const code = fs.readFileSync(path.join(RAIZ, 'pipeline', 'engine.js'), 'utf8')
  .replace('/*OPS*/{}', fs.readFileSync(path.join(RAIZ, 'pipeline', 'specs.json'), 'utf8'));
const mod = { exports: {} }; new Function('module', code)(mod); const criar = mod.exports;
const limpar = s => String(s == null ? '' : s).replace(/[^\n -~ -ÿ]/g, '?');
const C = { up: s => String(s == null ? '' : s).toUpperCase(), limpar, hoje: () => '04/12/2026', med: () => ({ nome: 'ANTHONY YURI VIANA PITANGA', cns: '703508087573530', crm: 'CRM-GO 33394' }) };
const M = criar(C);
const docs = JSON.parse(fs.readFileSync(process.argv[2] || path.join(__dirname, 'docs.json'), 'utf8'));
(async () => {
  for (const d of docs) {
    const b = fs.readFileSync(path.join(RAIZ, 'site', 'templates', d.modelo + '.pdf'));
    try {
      const out = await M.montar(PDFLib, d, b);
      fs.writeFileSync(path.join(os.tmpdir(), 'out_' + d.modelo + '.pdf'), out);
      console.log(d.modelo, 'ok', out.length);
    } catch (e) {
      console.log(d.modelo, 'ERRO', e.stack.split('\n').slice(0, 6).join(' | '));
      process.exitCode = 1;
    }
  }
})();
```

- [ ] **Passo 7: reescrever `testes/tema_test.js` com caminhos do projeto**

```js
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
```

- [ ] **Passo 8: rodar os testes antigos**

```powershell
npm run test:motor
```

Esperado: cada modelo de `testes/docs.json` e de `testes/docs2.json` imprime `<modelo> ok <tamanho>` (o `docs2.json` gera o `out_especial.pdf` usado pelo tema), depois `receita <n>`, `exames <n>`, `especial <n>`; nenhuma linha `ERRO`. Se o `tema_test.js` falhar com ENOENT em `out_especial.pdf`, parar e perguntar.

- [ ] **Passo 9: conferir que o site abre localmente (sem IA)**

```powershell
npx wrangler pages dev --port 8788
```

Abrir `http://localhost:8788/` no navegador: a tela inicial do TonyMED aparece. Parar com Ctrl+C.

- [ ] **Passo 10: commitar**

```powershell
git add -A
git commit -m "chore: site em site/, wrangler e testes antigos com caminhos do projeto"
```

---

### Tarefa 2: sessão assinada (`functions/_lib/sessao.js`)

**Arquivos:**
- Criar: `functions/_lib/sessao.js`
- Teste: `testes/unit/sessao.test.mjs`

**Interfaces:**
- Consome: nada
- Entrega:
  - `NOME_COOKIE: string` = `'tm_sessao'`
  - `iguais(a: string, b: string) -> boolean` (comparação em tempo constante)
  - `assinar(email: string, segredo: string, agora?: number) -> Promise<string>` (valor do cookie `corpo.assinatura`)
  - `verificar(cabecalhoCookie: string|null, segredo: string, agora?: number) -> Promise<string|null>` (e-mail ou `null`)
  - `cookieSessao(valor: string) -> string` (cabeçalho `Set-Cookie`)
  - `cookieApagado() -> string`

- [ ] **Passo 1: escrever o teste que falha**

`testes/unit/sessao.test.mjs`:

```js
import test from 'node:test';
import assert from 'node:assert/strict';
import { assinar, verificar, iguais, NOME_COOKIE, cookieSessao, cookieApagado } from '../../functions/_lib/sessao.js';

const S = 'segredo-de-teste';

test('cookie assinado é aceito', async () => {
  const v = await assinar('dr@teste.local', S);
  assert.equal(await verificar(`outro=1; ${NOME_COOKIE}=${v}`, S), 'dr@teste.local');
});

test('cookie com outro segredo é recusado', async () => {
  const v = await assinar('dr@teste.local', S);
  assert.equal(await verificar(`${NOME_COOKIE}=${v}`, 'outro-segredo'), null);
});

test('cookie adulterado é recusado', async () => {
  const v = await assinar('dr@teste.local', S);
  const assinatura = v.split('.')[1];
  const falso = Buffer.from(JSON.stringify({ e: 'invasor', x: Date.now() + 1e9 })).toString('base64url');
  assert.equal(await verificar(`${NOME_COOKIE}=${falso}.${assinatura}`, S), null);
});

test('cookie vencido é recusado', async () => {
  const v = await assinar('dr@teste.local', S, Date.now() - 13 * 3600 * 1000);
  assert.equal(await verificar(`${NOME_COOKIE}=${v}`, S), null);
});

test('sem cookie ou sem segredo devolve null', async () => {
  assert.equal(await verificar('', S), null);
  assert.equal(await verificar(null, S), null);
  assert.equal(await verificar(`${NOME_COOKIE}=abc.def`, ''), null);
});

test('iguais compara texto', () => {
  assert.equal(iguais('abc', 'abc'), true);
  assert.equal(iguais('abc', 'abd'), false);
  assert.equal(iguais('abc', 'abcd'), false);
});

test('cookie de sessão tem as proteções', () => {
  const c = cookieSessao('x');
  for (const p of ['tm_sessao=x', 'HttpOnly', 'Secure', 'SameSite=Strict', 'Max-Age=43200', 'Path=/']) assert.ok(c.includes(p), p);
  assert.ok(cookieApagado().includes('Max-Age=0'));
});
```

- [ ] **Passo 2: rodar e confirmar que falha**

```powershell
npm test
```

Esperado: FALHA com `ERR_MODULE_NOT_FOUND` para `functions/_lib/sessao.js`.

- [ ] **Passo 3: implementação**

`functions/_lib/sessao.js`:

```js
const enc = new TextEncoder();
const VALIDADE_MS = 12 * 60 * 60 * 1000;
export const NOME_COOKIE = 'tm_sessao';

function b64url(bytes) {
  let s = '';
  for (const b of bytes) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

async function hmac(texto, segredo) {
  const chave = await crypto.subtle.importKey('raw', enc.encode(segredo), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return b64url(new Uint8Array(await crypto.subtle.sign('HMAC', chave, enc.encode(texto))));
}

export function iguais(a, b) {
  a = String(a); b = String(b);
  let dif = a.length ^ b.length;
  for (let i = 0; i < Math.max(a.length, b.length); i++) dif |= (a.charCodeAt(i) || 0) ^ (b.charCodeAt(i) || 0);
  return dif === 0;
}

export async function assinar(email, segredo, agora = Date.now()) {
  const corpo = b64url(enc.encode(JSON.stringify({ e: email, x: agora + VALIDADE_MS })));
  return corpo + '.' + await hmac(corpo, segredo);
}

export async function verificar(cabecalhoCookie, segredo, agora = Date.now()) {
  if (!segredo) return null;
  const m = String(cabecalhoCookie || '').match(new RegExp('(?:^|;\\s*)' + NOME_COOKIE + '=([^;]+)'));
  if (!m) return null;
  const [corpo, assinatura] = m[1].split('.');
  if (!corpo || !assinatura || !iguais(assinatura, await hmac(corpo, segredo))) return null;
  try {
    const dados = JSON.parse(atob(corpo.replace(/-/g, '+').replace(/_/g, '/')));
    return dados.x > agora ? dados.e : null;
  } catch {
    return null;
  }
}

export function cookieSessao(valor) {
  return `${NOME_COOKIE}=${valor}; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=${VALIDADE_MS / 1000}`;
}

export function cookieApagado() {
  return `${NOME_COOKIE}=; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=0`;
}
```

- [ ] **Passo 4: rodar e confirmar que passa**

```powershell
npm test
```

Esperado: `# pass 7`, `# fail 0`.

- [ ] **Passo 5: commitar**

```powershell
git add functions/_lib/sessao.js testes/unit/sessao.test.mjs
git commit -m "feat: cookie de sessão assinado com HMAC"
```

---

### Tarefa 3: login e logout (`/api/login`, `/api/logout`)

**Arquivos:**
- Criar: `functions/api/login.js`, `functions/api/logout.js`
- Teste: `testes/unit/login.test.mjs`

**Interfaces:**
- Consome: `assinar`, `iguais`, `cookieSessao`, `cookieApagado`, `verificar` da Tarefa 2
- Entrega:
  - `POST /api/login` corpo `{email: string, senha: string}` → 200 `{ok: true}` + `Set-Cookie`; ou 401 `{erro: 'E-mail ou senha incorretos.'}` após espera de `ESPERA_ERRO_MS` (padrão 1000)
  - `POST /api/logout` → 200 `{ok: true}` + cookie apagado
  - Exporta `onRequestPost(context)` em cada arquivo (padrão do Pages Functions)

- [ ] **Passo 1: escrever o teste que falha**

`testes/unit/login.test.mjs`:

```js
import test from 'node:test';
import assert from 'node:assert/strict';
import { onRequestPost as login } from '../../functions/api/login.js';
import { onRequestPost as logout } from '../../functions/api/logout.js';
import { verificar } from '../../functions/_lib/sessao.js';

const env = { EMAIL_ACESSO: 'Dr@Teste.local', SENHA_ACESSO: 'senha-certa', SEGREDO_COOKIE: 'segredo', ESPERA_ERRO_MS: '0' };
const pedir = corpo => new Request('http://x/api/login', {
  method: 'POST', headers: { 'Content-Type': 'application/json' },
  body: typeof corpo === 'string' ? corpo : JSON.stringify(corpo)
});

test('credenciais certas: 200 e cookie válido', async () => {
  const r = await login({ request: pedir({ email: ' dr@teste.local ', senha: 'senha-certa' }), env });
  assert.equal(r.status, 200);
  const sc = r.headers.get('Set-Cookie');
  assert.equal(await verificar(sc.split(';')[0], 'segredo'), 'dr@teste.local');
});

test('senha errada: 401 sem cookie', async () => {
  const r = await login({ request: pedir({ email: 'dr@teste.local', senha: 'errada' }), env });
  assert.equal(r.status, 401);
  assert.equal(r.headers.get('Set-Cookie'), null);
  assert.equal((await r.json()).erro, 'E-mail ou senha incorretos.');
});

test('e-mail errado: 401', async () => {
  const r = await login({ request: pedir({ email: 'outro@teste.local', senha: 'senha-certa' }), env });
  assert.equal(r.status, 401);
});

test('corpo inválido ou nulo: 401', async () => {
  assert.equal((await login({ request: pedir('nao-e-json'), env })).status, 401);
  assert.equal((await login({ request: pedir('null'), env })).status, 401);
});

test('servidor sem variáveis: 401 mesmo com campos vazios', async () => {
  const r = await login({ request: pedir({ email: '', senha: '' }), env: { ESPERA_ERRO_MS: '0' } });
  assert.equal(r.status, 401);
});

test('senha errada espera antes de responder', async () => {
  const t = Date.now();
  await login({ request: pedir({ email: 'dr@teste.local', senha: 'x' }), env: { ...env, ESPERA_ERRO_MS: '300' } });
  assert.ok(Date.now() - t >= 290);
});

test('logout apaga o cookie', async () => {
  const r = await logout();
  assert.equal(r.status, 200);
  assert.ok(r.headers.get('Set-Cookie').includes('Max-Age=0'));
});
```

- [ ] **Passo 2: rodar e confirmar que falha**

```powershell
npm test
```

Esperado: FALHA com `ERR_MODULE_NOT_FOUND` para `functions/api/login.js`.

- [ ] **Passo 3: implementação**

`functions/api/login.js`:

```js
import { assinar, cookieSessao, iguais } from '../_lib/sessao.js';

const esperar = ms => new Promise(ok => setTimeout(ok, ms));

export async function onRequestPost({ request, env }) {
  let dados = null;
  try { dados = await request.json(); } catch { dados = null; }
  dados = dados || {};
  const email = String(dados.email || '').trim().toLowerCase();
  const senha = String(dados.senha || '');
  const configurado = Boolean(env.EMAIL_ACESSO && env.SENHA_ACESSO && env.SEGREDO_COOKIE);
  const emailOk = configurado && iguais(email, String(env.EMAIL_ACESSO).trim().toLowerCase());
  const senhaOk = configurado && iguais(senha, String(env.SENHA_ACESSO));
  if (!emailOk || !senhaOk) {
    await esperar(Number(env.ESPERA_ERRO_MS ?? 1000));
    return Response.json({ erro: 'E-mail ou senha incorretos.' }, { status: 401 });
  }
  const valor = await assinar(email, env.SEGREDO_COOKIE);
  return Response.json({ ok: true }, { headers: { 'Set-Cookie': cookieSessao(valor) } });
}
```

`functions/api/logout.js`:

```js
import { cookieApagado } from '../_lib/sessao.js';

export async function onRequestPost() {
  return Response.json({ ok: true }, { headers: { 'Set-Cookie': cookieApagado() } });
}
```

- [ ] **Passo 4: rodar e confirmar que passa**

```powershell
npm test
```

Esperado: `# pass 14`, `# fail 0`.

- [ ] **Passo 5: commitar**

```powershell
git add functions/api/login.js functions/api/logout.js testes/unit/login.test.mjs
git commit -m "feat: login e logout com cookie de sessão"
```

---

### Tarefa 4: chamada à DeepSeek (`functions/_lib/deepseek.js`)

**Arquivos:**
- Criar: `functions/_lib/deepseek.js`
- Teste: `testes/unit/deepseek.test.mjs`

**Interfaces:**
- Consome: nada
- Entrega:
  - `montarCorpo({prompt: string, imagens?: string[], json?: boolean, modelo?: string}) -> object` (corpo do `/chat/completions`)
  - `chamarDeepSeek({prompt, imagens, json, env, fetchFn?, pausaMs?}) -> Promise<Response>` (resposta crua da DeepSeek; 1 nova tentativa em 429/5xx após `pausaMs`, padrão 2000)

- [ ] **Passo 1: escrever o teste que falha**

`testes/unit/deepseek.test.mjs`:

```js
import test from 'node:test';
import assert from 'node:assert/strict';
import { montarCorpo, chamarDeepSeek } from '../../functions/_lib/deepseek.js';

test('sem imagens: content é texto, stream ligado, modelo padrão', () => {
  const c = montarCorpo({ prompt: 'oi' });
  assert.equal(c.model, 'deepseek-flash');
  assert.equal(c.stream, true);
  assert.equal(c.max_tokens, 16000);
  assert.deepEqual(c.thinking, { type: 'disabled' });
  assert.equal(c.messages.length, 1);
  assert.equal(c.messages[0].content, 'oi');
  assert.equal(c.response_format, undefined);
});

test('com imagens: vira image_url', () => {
  const c = montarCorpo({ prompt: 'leia', imagens: ['data:image/jpeg;base64,AAA'], modelo: 'outro-modelo' });
  assert.equal(c.model, 'outro-modelo');
  assert.deepEqual(c.messages.at(-1).content, [
    { type: 'text', text: 'leia' },
    { type: 'image_url', image_url: { url: 'data:image/jpeg;base64,AAA' } }
  ]);
});

test('modo json: response_format e instrução de sistema', () => {
  const c = montarCorpo({ prompt: 'x', json: true });
  assert.deepEqual(c.response_format, { type: 'json_object' });
  assert.equal(c.messages[0].role, 'system');
  assert.match(c.messages[0].content, /JSON/);
  assert.equal(c.messages.at(-1).content, 'x');
});

test('usa chave, URL e modelo do env; tenta de novo em 503', async () => {
  const chamadas = [];
  const fetchFn = async (url, init) => {
    chamadas.push({ url, init });
    return new Response('x', { status: chamadas.length === 1 ? 503 : 200 });
  };
  const env = { DEEPSEEK_API_KEY: 'k1', DEEPSEEK_URL: 'http://falso', MODELO_IA: 'm1' };
  const r = await chamarDeepSeek({ prompt: 'p', env, fetchFn, pausaMs: 0 });
  assert.equal(r.status, 200);
  assert.equal(chamadas.length, 2);
  assert.equal(chamadas[0].url, 'http://falso/chat/completions');
  assert.equal(chamadas[0].init.headers.Authorization, 'Bearer k1');
  assert.equal(JSON.parse(chamadas[0].init.body).model, 'm1');
});

test('URL padrão é a da DeepSeek', async () => {
  let url = '';
  await chamarDeepSeek({ prompt: 'p', env: { DEEPSEEK_API_KEY: 'k' }, fetchFn: async u => { url = u; return new Response('x'); }, pausaMs: 0 });
  assert.equal(url, 'https://api.deepseek.com/chat/completions');
});

test('não tenta de novo em 402', async () => {
  let n = 0;
  const r = await chamarDeepSeek({ prompt: 'p', env: { DEEPSEEK_API_KEY: 'k' }, fetchFn: async () => { n++; return new Response('x', { status: 402 }); }, pausaMs: 0 });
  assert.equal(r.status, 402);
  assert.equal(n, 1);
});
```

- [ ] **Passo 2: rodar e confirmar que falha**

```powershell
npm test
```

Esperado: FALHA com `ERR_MODULE_NOT_FOUND` para `functions/_lib/deepseek.js`.

- [ ] **Passo 3: implementação**

`functions/_lib/deepseek.js`:

```js
const esperar = ms => new Promise(ok => setTimeout(ok, ms));

export function montarCorpo({ prompt, imagens = [], json = false, modelo }) {
  const content = imagens.length
    ? [{ type: 'text', text: prompt }, ...imagens.map(url => ({ type: 'image_url', image_url: { url } }))]
    : prompt;
  const messages = [{ role: 'user', content }];
  if (json) messages.unshift({ role: 'system', content: 'Responda somente com um objeto JSON válido.' });
  const corpo = {
    model: modelo || 'deepseek-flash',
    messages,
    stream: true,
    max_tokens: 16000,
    thinking: { type: 'disabled' }
  };
  if (json) corpo.response_format = { type: 'json_object' };
  return corpo;
}

export async function chamarDeepSeek({ prompt, imagens, json, env, fetchFn = fetch, pausaMs = 2000 }) {
  const url = (env.DEEPSEEK_URL || 'https://api.deepseek.com') + '/chat/completions';
  const init = {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + env.DEEPSEEK_API_KEY },
    body: JSON.stringify(montarCorpo({ prompt, imagens, json, modelo: env.MODELO_IA }))
  };
  let r = await fetchFn(url, init);
  if (r.status === 429 || r.status >= 500) {
    await esperar(pausaMs);
    r = await fetchFn(url, init);
  }
  return r;
}
```

- [ ] **Passo 4: rodar e confirmar que passa**

```powershell
npm test
```

Esperado: `# pass 20`, `# fail 0`.

- [ ] **Passo 5: commitar**

```powershell
git add functions/_lib/deepseek.js testes/unit/deepseek.test.mjs
git commit -m "feat: chamada à DeepSeek com imagens, JSON e nova tentativa"
```

---

### Tarefa 5: rota da IA (`/api/ia`)

**Arquivos:**
- Criar: `functions/api/ia.js`
- Teste: `testes/unit/ia.test.mjs`

**Interfaces:**
- Consome: `verificar` (Tarefa 2), `chamarDeepSeek` (Tarefa 4)
- Entrega: `POST /api/ia` corpo `{modo: 'texto'|'json', prompt: string, imagens?: string[] (data:image/...)}` → 200 `text/event-stream` (SSE da DeepSeek repassado) ou erro JSON `{erro: string}` com status 400/401/402/413/500/502/503. Exporta `onRequestPost(context)`; aceita `context.fetchFn` e `context.pausaMs` só para testes.

- [ ] **Passo 1: escrever o teste que falha**

`testes/unit/ia.test.mjs`:

```js
import test from 'node:test';
import assert from 'node:assert/strict';
import { onRequestPost as ia } from '../../functions/api/ia.js';
import { assinar, NOME_COOKIE } from '../../functions/_lib/sessao.js';

const env = { SEGREDO_COOKIE: 's', DEEPSEEK_API_KEY: 'CHAVE-SECRETA-123', DEEPSEEK_URL: 'http://falso' };
const SSE = 'data: {"choices":[{"delta":{"content":"oi"}}]}\n\ndata: [DONE]\n\n';
const IMG = 'data:image/jpeg;base64,AAA';

async function pedir(corpo, { cookie = true } = {}) {
  const headers = { 'Content-Type': 'application/json' };
  if (cookie) headers.Cookie = `${NOME_COOKIE}=${await assinar('dr@teste.local', 's')}`;
  return new Request('http://x/api/ia', { method: 'POST', headers, body: typeof corpo === 'string' ? corpo : JSON.stringify(corpo) });
}

function respondeCom(...status) {
  const chamadas = [];
  const fetchFn = async (url, init) => {
    chamadas.push(JSON.parse(init.body));
    const s = status[Math.min(chamadas.length - 1, status.length - 1)];
    return new Response(s === 200 ? SSE : '{"error":"x"}', { status: s });
  };
  return { fetchFn, chamadas };
}

const rodar = async (corpo, deps, opcoes) => ia({ request: await pedir(corpo, opcoes), env, pausaMs: 0, ...deps });

test('sem cookie: 401 e nem chama a IA', async () => {
  const d = respondeCom(200);
  const r = await rodar({ modo: 'texto', prompt: 'x' }, d, { cookie: false });
  assert.equal(r.status, 401);
  assert.equal(d.chamadas.length, 0);
  assert.equal((await r.json()).erro, 'Sua sessão expirou, entre de novo.');
});

test('repassa o streaming sem vazar a chave', async () => {
  const d = respondeCom(200);
  const r = await rodar({ modo: 'json', prompt: 'gere' }, d);
  assert.equal(r.status, 200);
  assert.equal(r.headers.get('Content-Type'), 'text/event-stream');
  const corpo = await r.text();
  assert.equal(corpo, SSE);
  assert.ok(!corpo.includes('CHAVE-SECRETA-123'));
  assert.deepEqual(d.chamadas[0].response_format, { type: 'json_object' });
});

test('imagens vão como image_url', async () => {
  const d = respondeCom(200);
  await rodar({ modo: 'texto', prompt: 'leia', imagens: [IMG, IMG] }, d);
  const content = d.chamadas[0].messages.at(-1).content;
  assert.equal(content.length, 3);
  assert.equal(content[1].type, 'image_url');
});

test('pedido inválido: 400', async () => {
  const d = respondeCom(200);
  for (const c of [
    { modo: 'outro', prompt: 'a' },
    { modo: 'texto', prompt: '' },
    { modo: 'texto' },
    { modo: 'texto', prompt: 'a', imagens: ['http://site/img.png'] },
    { modo: 'texto', prompt: 'a', imagens: 'nao-lista' },
    'nao-e-json'
  ]) {
    const r = await rodar(c, d);
    assert.equal(r.status, 400, JSON.stringify(c));
  }
  assert.equal(d.chamadas.length, 0);
});

test('mais de 6 imagens: 413', async () => {
  const d = respondeCom(200);
  const r = await rodar({ modo: 'texto', prompt: 'a', imagens: Array(7).fill(IMG) }, d);
  assert.equal(r.status, 413);
  assert.equal((await r.json()).erro, 'Pedido grande demais, envie menos imagens.');
});

test('DeepSeek 402: créditos esgotados', async () => {
  const r = await rodar({ modo: 'texto', prompt: 'a' }, respondeCom(402));
  assert.equal(r.status, 402);
  assert.equal((await r.json()).erro, 'Créditos da IA esgotados.');
});

test('DeepSeek 401: erro de configuração sem detalhes', async () => {
  const r = await rodar({ modo: 'texto', prompt: 'a' }, respondeCom(401));
  assert.equal(r.status, 500);
  const corpo = await r.text();
  assert.equal(JSON.parse(corpo).erro, 'Erro de configuração do servidor.');
  assert.ok(!corpo.includes('CHAVE-SECRETA-123'));
});

test('DeepSeek 503 duas vezes: 503 após nova tentativa', async () => {
  const d = respondeCom(503, 503);
  const r = await rodar({ modo: 'texto', prompt: 'a' }, d);
  assert.equal(r.status, 503);
  assert.equal(d.chamadas.length, 2);
  assert.equal((await r.json()).erro, 'IA indisponível no momento, tente em instantes.');
});

test('DeepSeek 400: 502', async () => {
  const r = await rodar({ modo: 'texto', prompt: 'a' }, respondeCom(400));
  assert.equal(r.status, 502);
});

test('falha de rede: 503', async () => {
  const r = await rodar({ modo: 'texto', prompt: 'a' }, { fetchFn: async () => { throw new Error('rede'); } });
  assert.equal(r.status, 503);
});
```

- [ ] **Passo 2: rodar e confirmar que falha**

```powershell
npm test
```

Esperado: FALHA com `ERR_MODULE_NOT_FOUND` para `functions/api/ia.js`.

- [ ] **Passo 3: implementação**

`functions/api/ia.js`:

```js
import { verificar } from '../_lib/sessao.js';
import { chamarDeepSeek } from '../_lib/deepseek.js';

const LIMITE_BYTES = 40 * 1024 * 1024;
const MAX_IMAGENS = 6;
const INDISPONIVEL = 'IA indisponível no momento, tente em instantes.';
const GRANDE = 'Pedido grande demais, envie menos imagens.';
const erro = (status, mensagem) => Response.json({ erro: mensagem }, { status });

export async function onRequestPost({ request, env, fetchFn, pausaMs }) {
  if (!await verificar(request.headers.get('Cookie'), env.SEGREDO_COOKIE)) return erro(401, 'Sua sessão expirou, entre de novo.');
  if (Number(request.headers.get('Content-Length') || 0) > LIMITE_BYTES) return erro(413, GRANDE);

  let dados;
  try { dados = await request.json(); } catch { return erro(400, 'Pedido inválido.'); }
  const imagens = dados && dados.imagens === undefined ? [] : dados && dados.imagens;
  const valido = dados && ['texto', 'json'].includes(dados.modo) && typeof dados.prompt === 'string' && dados.prompt &&
    Array.isArray(imagens) && imagens.every(i => typeof i === 'string' && i.startsWith('data:image/'));
  if (!valido) return erro(400, 'Pedido inválido.');
  if (imagens.length > MAX_IMAGENS) return erro(413, GRANDE);

  let r;
  try {
    r = await chamarDeepSeek({ prompt: dados.prompt, imagens, json: dados.modo === 'json', env, fetchFn, pausaMs });
  } catch {
    console.log('deepseek: falha de rede');
    return erro(503, INDISPONIVEL);
  }
  if (r.ok) return new Response(r.body, { headers: { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-store' } });

  console.log('deepseek: status ' + r.status);
  if (r.status === 402) return erro(402, 'Créditos da IA esgotados.');
  if (r.status === 401 || r.status === 403) return erro(500, 'Erro de configuração do servidor.');
  if (r.status === 429 || r.status >= 500) return erro(503, INDISPONIVEL);
  return erro(502, 'A IA recusou o pedido.');
}
```

- [ ] **Passo 4: rodar e confirmar que passa**

```powershell
npm test
```

Esperado: `# pass 30`, `# fail 0`.

- [ ] **Passo 5: commitar**

```powershell
git add functions/api/ia.js testes/unit/ia.test.mjs
git commit -m "feat: rota /api/ia protegida por sessão e repassando streaming"
```

---

### Tarefa 6: adaptador no navegador (`site/adaptador.js`)

**Arquivos:**
- Criar: `site/adaptador.js`
- Modificar: `site/index.html:451-452`
- Teste: `testes/unit/adaptador.test.mjs`

**Interfaces:**
- Consome: `POST /api/ia` (Tarefa 5)
- Entrega (no `window`, só quando `window.claude` não existia):
  - `window.claude.use('sample') -> Promise<amostra>` e `window.claude.use('downloads') -> Promise<baixar>`
  - `amostra(prompt: string, {images?: Blob[], onText?: ({text}) => void}) -> Promise<{text: string, truncated: boolean}>`
  - `amostra.json(prompt: string, opts?) -> Promise<object>`; `amostra.limits() -> Promise<{images: 6}>`
  - `baixar.save({filename: string, data: Uint8Array}) -> Promise<void>`
  - `window.TONYMED_SERVIDOR = true`
  - Chama `window.tonymedSessaoExpirou()` (definida na Tarefa 7) quando o servidor responde 401
  - Erros lançados têm `message` e `code` iguais ao texto em português (o `app.js` mostra `e.code`)
  - `window.TONYMED_TEMPO_MAX` (ms) sobrescreve os 180000 ms; existe só para testes

- [ ] **Passo 1: escrever o teste que falha**

`testes/unit/adaptador.test.mjs`:

```js
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const codigo = fs.readFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..', 'site', 'adaptador.js'), 'utf8');
// timers longos (revogar URL de download, 10 s) não podem prender o processo; os curtos precisam rodar
const semPrender = (f, ms) => { const t = setTimeout(f, ms); if (ms >= 10000) t.unref(); return t; };

function carregar(extra = {}) {
  const ctx = { TextDecoder, TextEncoder, AbortController, setTimeout: semPrender, clearTimeout, btoa, Blob, URL, Response, console, ...extra };
  vm.createContext(ctx);
  vm.runInContext(codigo, ctx);
  return ctx;
}
const sse = partes => partes.map(p => 'data: ' + JSON.stringify(p) + '\n\n').join('') + 'data: [DONE]\n\n';
const pedaco = (t, fim = null) => ({ choices: [{ delta: { content: t }, finish_reason: fim }] });
function fetchRespondendo(...respostas) {
  const pedidos = [];
  const f = async (url, init) => {
    pedidos.push({ url, corpo: JSON.parse(init.body) });
    const r = respostas.shift();
    return typeof r === 'function' ? r(init) : r;
  };
  f.pedidos = pedidos;
  return f;
}

test('não substitui window.claude existente', () => {
  const real = { real: true };
  const ctx = carregar({ claude: real });
  assert.equal(ctx.claude, real);
  assert.equal(ctx.TONYMED_SERVIDOR, undefined);
});

test('amostra lê o streaming e chama onText', async () => {
  const fetch = fetchRespondendo(new Response(sse([pedaco('Olá '), pedaco('mundo', 'stop')])));
  const ctx = carregar({ fetch });
  assert.equal(ctx.TONYMED_SERVIDOR, true);
  const amostra = await ctx.claude.use('sample');
  const vistos = [];
  const r = await amostra('p', { onText: o => vistos.push(o.text), modelTier: 'complex', cache: false });
  assert.deepEqual(vistos, ['Olá ', 'Olá mundo']);
  assert.equal(r.text, 'Olá mundo');
  assert.equal(r.truncated, false);
  assert.equal(fetch.pedidos[0].url, '/api/ia');
  assert.deepEqual(fetch.pedidos[0].corpo, { modo: 'texto', prompt: 'p', imagens: [] });
});

test('finish_reason length marca truncated', async () => {
  const ctx = carregar({ fetch: fetchRespondendo(new Response(sse([pedaco('a', 'length')]))) });
  const r = await (await ctx.claude.use('sample'))('p');
  assert.equal(r.truncated, true);
});

test('imagens viram data URL', async () => {
  const fetch = fetchRespondendo(new Response(sse([pedaco('ok', 'stop')])));
  const ctx = carregar({ fetch });
  const img = new Blob([new Uint8Array([1, 2, 3])], { type: 'image/jpeg' });
  await (await ctx.claude.use('sample'))('p', { images: [img] });
  assert.deepEqual(fetch.pedidos[0].corpo.imagens, ['data:image/jpeg;base64,AQID']);
});

test('json converte e tenta de novo uma vez', async () => {
  const fetch = fetchRespondendo(new Response(sse([pedaco('{quebrado', 'stop')])), new Response(sse([pedaco('{"documentos":[1]}', 'stop')])));
  const ctx = carregar({ fetch });
  const r = await (await ctx.claude.use('sample')).json('p', { modelTier: 'complex' });
  assert.equal(r.documentos.length, 1);
  assert.equal(fetch.pedidos.length, 2);
  assert.equal(fetch.pedidos[0].corpo.modo, 'json');
});

test('json inválido duas vezes lança erro', async () => {
  const ctx = carregar({ fetch: fetchRespondendo(new Response(sse([pedaco('x')])), new Response(sse([pedaco('y')]))) });
  await assert.rejects((await ctx.claude.use('sample')).json('p'), /resposta inválida/);
});

test('401 avisa sessão expirada e usa a mensagem do servidor', async () => {
  const ctx = carregar({ fetch: fetchRespondendo(Response.json({ erro: 'Sua sessão expirou, entre de novo.' }, { status: 401 })) });
  ctx.tonymedSessaoExpirou = () => { ctx.expirou = true; };
  const amostra = await ctx.claude.use('sample');
  await assert.rejects(amostra('p'), e => e.message === 'Sua sessão expirou, entre de novo.' && e.code === e.message);
  assert.equal(ctx.expirou, true);
});

test('erro sem corpo JSON vira mensagem padrão', async () => {
  const ctx = carregar({ fetch: fetchRespondendo(new Response('quebrado', { status: 503 })) });
  await assert.rejects((await ctx.claude.use('sample'))('p'), /IA indisponível no momento/);
});

test('sem conexão', async () => {
  const ctx = carregar({ fetch: async () => { throw new TypeError('rede'); } });
  await assert.rejects((await ctx.claude.use('sample'))('p'), /Sem conexão com o servidor/);
});

test('demora acima do limite cancela', async () => {
  const travado = init => new Promise((_, falha) => init.signal.addEventListener('abort', () => falha(new Error('abort'))));
  const ctx = carregar({ fetch: fetchRespondendo(travado), TONYMED_TEMPO_MAX: 50 });
  await assert.rejects((await ctx.claude.use('sample'))('p'), /A IA demorou demais/);
});

test('limits devolve 6 imagens', async () => {
  const ctx = carregar({ fetch: fetchRespondendo() });
  assert.equal((await (await ctx.claude.use('sample')).limits()).images, 6);
});

test('downloads cria link de download e clica', async () => {
  const el = { click() { this.clicado = true; }, remove() { this.removido = true; } };
  const document = { createElement: () => el, body: { appendChild: e => { e.anexado = true; } } };
  const ctx = carregar({ fetch: fetchRespondendo(), document });
  await (await ctx.claude.use('downloads')).save({ filename: 'a.pdf', data: new Uint8Array([1]) });
  assert.equal(el.download, 'a.pdf');
  assert.ok(el.href.startsWith('blob:'));
  assert.equal(el.clicado, true);
  assert.equal(el.removido, true);
});
```

- [ ] **Passo 2: rodar e confirmar que falha**

```powershell
npm test
```

Esperado: FALHA com `ENOENT` ao ler `site/adaptador.js`.

- [ ] **Passo 3: implementação**

`site/adaptador.js`:

```js
// TonyMED — adaptador para rodar fora do Claude.
// Se window.claude já existe (artefato do Claude), não faz nada.
// Fora do Claude, imita claude.use('sample') e claude.use('downloads') usando /api/ia e o download do navegador.
(function (g) {
  if (g.claude) return;

  const TEMPO_MAX = g.TONYMED_TEMPO_MAX || 180000;
  const DEMOROU = 'A IA demorou demais, tente com menos conteúdo.';
  const INDISPONIVEL = 'IA indisponível no momento, tente em instantes.';

  function falha(mensagem) {
    const e = new Error(mensagem);
    e.code = mensagem;
    return e;
  }

  async function paraDataUrl(blob) {
    const bytes = new Uint8Array(await blob.arrayBuffer());
    let s = '';
    for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
    return 'data:' + (blob.type || 'image/jpeg') + ';base64,' + btoa(s);
  }

  async function lerStream(resposta, onText) {
    const leitor = resposta.body.getReader();
    const dec = new TextDecoder();
    let resto = '', text = '', fim = null;
    for (;;) {
      const { value, done } = await leitor.read();
      if (done) break;
      resto += dec.decode(value, { stream: true });
      const linhas = resto.split('\n');
      resto = linhas.pop();
      for (const linha of linhas) {
        const s = linha.trim();
        if (!s.startsWith('data:')) continue;
        const dado = s.slice(5).trim();
        if (dado === '[DONE]') continue;
        let j;
        try { j = JSON.parse(dado); } catch { continue; }
        const c = j.choices && j.choices[0];
        if (!c) continue;
        if (c.delta && c.delta.content) {
          text += c.delta.content;
          if (onText) onText({ text });
        }
        if (c.finish_reason) fim = c.finish_reason;
      }
    }
    return { text, truncated: fim === 'length' };
  }

  async function chamar(modo, prompt, opts) {
    opts = opts || {};
    const imagens = opts.images ? await Promise.all(opts.images.map(paraDataUrl)) : [];
    const ctrl = new AbortController();
    const relogio = setTimeout(() => ctrl.abort(), TEMPO_MAX);
    try {
      let r;
      try {
        r = await g.fetch('/api/ia', {
          method: 'POST',
          credentials: 'same-origin',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ modo, prompt, imagens }),
          signal: ctrl.signal
        });
      } catch (e) {
        throw falha(ctrl.signal.aborted ? DEMOROU : 'Sem conexão com o servidor.');
      }
      if (!r.ok) {
        let mensagem = INDISPONIVEL;
        try { mensagem = (await r.json()).erro || mensagem; } catch (e) { /* corpo sem JSON */ }
        if (r.status === 401 && typeof g.tonymedSessaoExpirou === 'function') g.tonymedSessaoExpirou();
        throw falha(mensagem);
      }
      try {
        return await lerStream(r, opts.onText);
      } catch (e) {
        throw falha(ctrl.signal.aborted ? DEMOROU : INDISPONIVEL);
      }
    } finally {
      clearTimeout(relogio);
    }
  }

  const amostra = (prompt, opts) => chamar('texto', prompt, opts);
  amostra.json = async (prompt, opts) => {
    opts = opts || {};
    for (let tentativa = 1; ; tentativa++) {
      const r = await chamar('json', prompt, { onText: opts.onText });
      try {
        return JSON.parse(r.text);
      } catch (e) {
        if (tentativa >= 2) throw falha('A IA devolveu uma resposta inválida. Tente de novo.');
      }
    }
  };
  amostra.limits = async () => ({ images: 6 });

  const baixar = {
    save: async ({ filename, data }) => {
      const url = URL.createObjectURL(new Blob([data]));
      const a = g.document.createElement('a');
      a.href = url;
      a.download = filename;
      g.document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 10000);
    }
  };

  g.TONYMED_SERVIDOR = true;
  g.claude = {
    use: async capacidade => {
      if (capacidade === 'sample') return amostra;
      if (capacidade === 'downloads') return baixar;
      throw falha('Capacidade indisponível: ' + capacidade);
    }
  };
})(typeof window !== 'undefined' ? window : globalThis);
```

- [ ] **Passo 4: carregar o adaptador antes do `app.js`**

Em `site/index.html`, trocar:

```html
<script defer src="modelos.js"></script>
<script defer src="app.js"></script>
```

por:

```html
<script defer src="modelos.js"></script>
<script defer src="adaptador.js"></script>
<script defer src="app.js"></script>
```

- [ ] **Passo 5: rodar e confirmar que passa**

```powershell
npm test
```

Esperado: `# pass 42`, `# fail 0`.

- [ ] **Passo 6: commitar**

```powershell
git add site/adaptador.js site/index.html testes/unit/adaptador.test.mjs
git commit -m "feat: adaptador que liga o site ao servidor fora do Claude"
```

---

### Tarefa 7: login real no `app.js` e teste ponta a ponta

**Arquivos:**
- Modificar: `site/app.js` (bloco "acesso", bloco "planos", bloco "sair"; nova função `window.tonymedSessaoExpirou`)
- Teste: `testes/e2e.mjs`

**Interfaces:**
- Consome: `/api/login`, `/api/logout`, `/api/ia` (Tarefas 3 e 5); `window.TONYMED_SERVIDOR` e a chamada a `window.tonymedSessaoExpirou()` (Tarefa 6)
- Entrega: `window.tonymedSessaoExpirou(): void` (zera `logado`, escreve a mensagem em `#ac-erro`, vai para a tela `acesso`); `npm run test:e2e`.

- [ ] **Passo 1: escrever o teste ponta a ponta que falha**

`testes/e2e.mjs`:

```js
// Sobe uma DeepSeek falsa (porta 8790) e o site com wrangler (porta 8788) e percorre o fluxo no Chromium.
import http from 'node:http';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';
import { chromium } from 'playwright';

const RAIZ = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const PORTA_SITE = 8788, PORTA_IA = 8790;
const SITE = `http://127.0.0.1:${PORTA_SITE}`;
const EMAIL = 'teste@tonymed.local', SENHA = 'senha-de-teste-e2e';
const docs = JSON.parse(fs.readFileSync(path.join(RAIZ, 'testes', 'docs3.json'), 'utf8'));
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
const args = ['wrangler', 'pages', 'dev', '--ip', '127.0.0.1', '--port', String(PORTA_SITE), ...Object.entries(vars).flatMap(([k, v]) => ['--binding', `${k}=${v}`])];
const wr = spawn('npx', args, { cwd: RAIZ, shell: true, stdio: 'inherit' });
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

let navegador;
try {
  await esperarSite();
  navegador = await chromium.launch();
  const ctx = await navegador.newContext({ acceptDownloads: true });
  const pg = await ctx.newPage();
  const erros = [];
  pg.on('pageerror', e => erros.push(String(e)));

  // 1. Nada interno publicado (Pages pode devolver index.html no lugar: o conteúdo não pode ser o arquivo real)
  for (const p of ['CLAUDE.md', 'pipeline/engine.js', 'referencias/PROMPT_MESTRE.md', 'docs/specs/2026-12-05-tonymed-site-proprio-design.md']) {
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
  await pg.fill('#consulta', 'Paciente fictício, 50 anos.\n#CONDUTA\nSolicitar US de abdome total, atestado de 2 dias e TRM.');
  await pg.click('#realizar');
  await pg.waitForFunction(() => /documento\(s\) gerado\(s\)/.test(document.getElementById('status').textContent), null, { timeout: 30000 });
  assert.equal(await pg.locator('#docs .doc').count(), docs.length);
  assert.deepEqual(recebidos.at(-1).response_format, { type: 'json_object' });
  const [download] = await Promise.all([pg.waitForEvent('download'), pg.locator('#docs .doc button').first().click()]);
  assert.match(download.suggestedFilename(), /\.pdf$/);
  console.log('ok: documentos gerados e PDF baixado');

  // 5. Transcrição com uma imagem
  await pg.click('#t-app >> text=Menu de assistentes');
  await pg.click('#t-hub .barra >> nth=3');
  await pg.setInputFiles('#tr-arq', [path.join(RAIZ, 'site', 'assets', 'img1.png')]);
  await pg.click('#tr-go');
  await pg.waitForFunction(() => document.getElementById('tr-status').textContent.startsWith('Transcrição pronta'), null, { timeout: 30000 });
  assert.ok((await pg.inputValue('#tr-saida')).includes('EXAMES DESTA INTERNAÇÃO'));
  const conteudo = recebidos.at(-1).messages.at(-1).content;
  assert.ok(Array.isArray(conteudo) && conteudo.some(c => c.type === 'image_url'));
  console.log('ok: transcrição com imagem');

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

  // 8. Sessão expirada volta para o acesso (recarregar a página zera a memória, então as regras aparecem de novo)
  await pg.goto(SITE + '/');
  await entrar(pg, SENHA);
  await pg.click('#li-concordo');
  await pg.waitForSelector('#t-hub', { state: 'visible' });
  await pg.click('#t-hub .barra >> nth=0');
  await ctx.clearCookies();
  await pg.fill('#consulta', 'Paciente fictício.\n#CONDUTA\nAtestado de 1 dia.');
  await pg.click('#realizar');
  await pg.waitForSelector('#t-acesso', { state: 'visible', timeout: 15000 });
  assert.equal(await pg.textContent('#ac-erro'), 'Sua sessão expirou, entre de novo.');
  console.log('ok: sessão expirada volta ao acesso');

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
```

- [ ] **Passo 2: rodar e confirmar que falha**

```powershell
npm run test:e2e
```

Esperado: `ok: arquivos internos não publicados`, `ok: /api/ia sem login = 401` e depois `E2E FALHOU` no passo 3: o login simulado aceita a senha errada, então `#ac-erro` nunca recebe `E-mail ou senha incorretos.` (timeout).

- [ ] **Passo 3: login real no bloco "acesso" de `site/app.js`**

Trocar:

```js
  // acesso (protótipo: não confere conta; e-mail e senha não são guardados)
  $('f-acesso').addEventListener('submit', e => {
    e.preventDefault();
    const em = $('ac-email').value.trim(), se = $('ac-senha').value, out = $('ac-erro');
    if (!emailOk(em)) { out.textContent = 'Digite um e-mail válido.'; return; }
    if (!se) { out.textContent = 'Digite sua senha.'; return; }
    out.textContent = ''; $('ac-senha').value = ''; logado = true;
    ir(regrasOk ? 'hub' : 'regras');
  });
```

por:

```js
  // acesso: no site próprio confere no servidor (/api/login); no artefato do Claude continua simulado
  $('f-acesso').addEventListener('submit', async e => {
    e.preventDefault();
    const em = $('ac-email').value.trim(), se = $('ac-senha').value, out = $('ac-erro');
    if (!emailOk(em)) { out.textContent = 'Digite um e-mail válido.'; return; }
    if (!se) { out.textContent = 'Digite sua senha.'; return; }
    if (window.TONYMED_SERVIDOR) {
      out.textContent = 'Entrando...';
      let r = null;
      try { r = await fetch('/api/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email: em, senha: se }) }); } catch (er) { r = null; }
      if (!r || !r.ok) { out.textContent = r && r.status === 401 ? 'E-mail ou senha incorretos.' : 'Sem conexão com o servidor.'; return; }
    }
    out.textContent = ''; $('ac-senha').value = ''; logado = true;
    ir(regrasOk ? 'hub' : 'regras');
  });

  // chamada pelo adaptador quando o servidor responde 401
  window.tonymedSessaoExpirou = () => {
    logado = false;
    $('ac-erro').textContent = 'Sua sessão expirou, entre de novo.';
    ir('acesso');
  };
```

- [ ] **Passo 4: bloquear o cadastro grátis quando há servidor**

Trocar:

```js
    if (f.dataset.plano === 'free') { out.textContent = ''; f.elements.senha.value = ''; logado = true; ir(regrasOk ? 'hub' : 'regras'); }
```

por:

```js
    if (f.dataset.plano === 'free' && window.TONYMED_SERVIDOR) { out.textContent = 'Cadastro de novos médicos em breve.'; f.elements.senha.value = ''; }
    else if (f.dataset.plano === 'free') { out.textContent = ''; f.elements.senha.value = ''; logado = true; ir(regrasOk ? 'hub' : 'regras'); }
```

- [ ] **Passo 5: Sair também apaga o cookie**

Trocar:

```js
  $('sair').addEventListener('click', () => {
    descartar();
```

por:

```js
  $('sair').addEventListener('click', () => {
    if (window.TONYMED_SERVIDOR) fetch('/api/logout', { method: 'POST' }).catch(() => {});
    descartar();
```

- [ ] **Passo 6: rodar e confirmar que passa**

```powershell
npm run test:e2e
```

Esperado: as 8 linhas `ok: ...` e `E2E: TUDO OK`. O teste precisa de internet (pdf-lib e pdf.js vêm do cdnjs); sem rede, o passo 4 falha sem ser bug. Se o passo 7 do teste falhar porque o formulário grátis tem outro seletor (`[name=email]`, `.msg`, `button[type=submit]`), conferir os nomes reais em `site/index.html` (`form[data-plano]`) e ajustar **só o teste**; se o comportamento estiver errado, parar e perguntar.

- [ ] **Passo 7: rodar todos os testes**

```powershell
npm test; npm run test:motor
```

Esperado: `# pass 42`, `# fail 0` e o motor sem `ERRO`.

- [ ] **Passo 8: commitar**

```powershell
git add site/app.js testes/e2e.mjs
git commit -m "feat: login real, cadastro bloqueado e sessão expirada no site próprio"
```

---

### Tarefa 8: atualizar o `CLAUDE.md`

**Arquivos:**
- Modificar: `CLAUDE.md` (seção "B. Estrutura desta pasta" e item "Login do site" da seção A)

**Interfaces:**
- Consome: estrutura final das Tarefas 1 a 7
- Entrega: documentação correta para a próxima sessão

- [ ] **Passo 1: trocar o item de login da seção A**

Trocar:

```markdown
- Login do site: SIMULADO, só na memória da aba (qualquer e-mail/senha libera). Não existe servidor, banco, token nem chave de API neste projeto. NUNCA gravar dados de paciente (sem localStorage, sem servidor).
```

por:

```markdown
- Login do site: no artefato do Claude continua SIMULADO. No site próprio (Cloudflare Pages) é real: `/api/login` confere `EMAIL_ACESSO`/`SENHA_ACESSO` e entrega cookie assinado (`tm_sessao`, 12 h). A chave da DeepSeek (`DEEPSEEK_API_KEY`) fica só no servidor. NUNCA gravar dados de paciente (sem localStorage; as Functions não registram conteúdo).
```

- [ ] **Passo 2: trocar a seção B inteira**

Trocar o bloco que começa em `## B. Estrutura desta pasta` e termina antes de `## C. Comandos` por:

```markdown
## B. Estrutura desta pasta
- `site/`: o site publicado (`index.html`, `style.css`, `app.js`, `modelos.js`, `adaptador.js`, `assets/`, `templates/`). Só esta pasta vai para a internet.
- `site/adaptador.js`: fora do Claude, cria `window.claude.use('sample'|'downloads')` ligado a `/api/ia` e ao download do navegador. Dentro do Claude não faz nada.
- `functions/`: Cloudflare Pages Functions. `api/login.js`, `api/logout.js`, `api/ia.js` (repassa à DeepSeek em streaming), `_lib/sessao.js` (cookie HMAC), `_lib/deepseek.js` (corpo da chamada, imagens como `image_url`, 1 nova tentativa).
- `wrangler.toml`: projeto `tonymed`, publica `site/`, `MODELO_IA = "deepseek-flash"`.
- `pipeline/`: fontes que geram o index.html único do artefato (caminhos /home/claude/... a ajustar).
- `testes/`: `npm test` (unitários), `npm run test:motor` (motor de PDF e tema), `npm run test:e2e` (site local com DeepSeek falsa + Playwright). Os testes Python antigos ficam como referência.
- `referencias/`: prompts, exemplos fictícios, prompt mestre e `historico/`.
- `docs/specs/` e `docs/planos/`: design e plano da Peça 1 (site próprio).
- Rodar local: `npm run dev` (variáveis via `--binding` ou arquivo `.dev.vars`, que não vai para o Git). Publicar: `npm run deploy`.
- Segredos no Cloudflare (cadastrados pelo Dr. Anthony): `DEEPSEEK_API_KEY`, `EMAIL_ACESSO`, `SENHA_ACESSO`, `SEGREDO_COOKIE`.
```

- [ ] **Passo 3: commitar**

```powershell
git add CLAUDE.md
git commit -m "docs: CLAUDE.md com a estrutura do site próprio"
```

---

### Tarefa 9: publicar na Cloudflare e teste real com dados fictícios

**Arquivos:** nenhum (configuração e verificação)

**Interfaces:**
- Consome: tudo das Tarefas 1 a 8, com `npm test` e `npm run test:e2e` passando
- Entrega: site em produção em `https://<nome>.pages.dev`

- [ ] **Passo 1: conta Cloudflare e login do wrangler (Dr. Anthony)**

O Dr. Anthony cria a conta em `dash.cloudflare.com` (se ainda não tiver). Depois, no terminal:

```powershell
npx wrangler login
```

O navegador abre; o Dr. Anthony autoriza. Esperado no terminal: `Successfully logged in`.

- [ ] **Passo 2: criar o projeto Pages**

```powershell
npx wrangler pages project create tonymed --production-branch main
```

Esperado: URL `https://tonymed.pages.dev` (ou `tonymed-xxx.pages.dev` se o nome estiver ocupado). Anotar a URL.

- [ ] **Passo 2b: criar o KV (com o sim do Dr. Anthony)**

```bash
npx wrangler kv namespace create TONYMED_KV
```

Anotar o `id` mostrado. Como o projeto usa `wrangler.toml` (com `pages_build_output_dir`), os bindings vêm dele e não do painel. Acrescentar no fim do `wrangler.toml`:

```toml
[[kv_namespaces]]
binding = "TONYMED_KV"
id = "<id mostrado pelo comando acima>"
```

Rodar `npm test` e `npm run test:e2e`. Se o wrangler reclamar de binding `TONYMED_KV` repetido (o arquivo e a opção `--kv`), tirar `--kv TONYMED_KV` do script `dev` do `package.json` e dos `args` do `testes/e2e.mjs`, e rodar de novo. Commitar o `wrangler.toml`. Sem esse binding o site funciona, mas sem limite de tentativas e sem limite de aparelhos.

- [ ] **Passo 3: gerar o segredo do cookie (Dr. Anthony)**

O Dr. Anthony roda (o valor vai direto para a área de transferência, sem aparecer na tela):

```powershell
$b = New-Object byte[] 32; [Security.Cryptography.RandomNumberGenerator]::Create().GetBytes($b); [Convert]::ToBase64String($b) | Set-Clipboard
```

- [ ] **Passo 4: cadastrar os segredos (Dr. Anthony)**

No painel: Workers & Pages → tonymed → Settings → Variables and Secrets. Para **Production** e para **Preview**, adicionar como tipo **Secret**:
- `SEGREDO_COOKIE`: colar o valor do Passo 3
- `DEEPSEEK_API_KEY`: chave criada em `platform.deepseek.com` (com créditos)
- `EMAIL_ACESSO`: o e-mail de login
- `SENHA_ACESSO`: uma senha forte nova (não reutilizar senha de outro serviço)

O painel é o caminho principal, porque cadastra também em Preview. Se o painel não permitir, usar no terminal (cada comando pede o valor). Atenção: pelo terminal os segredos vão só para Production, então pular o Passo 5 (prévia) e testar direto após o Passo 7, ainda só com dados fictícios:

```powershell
npx wrangler pages secret put SEGREDO_COOKIE --project-name tonymed
npx wrangler pages secret put DEEPSEEK_API_KEY --project-name tonymed
npx wrangler pages secret put EMAIL_ACESSO --project-name tonymed
npx wrangler pages secret put SENHA_ACESSO --project-name tonymed
```

- [ ] **Passo 5: publicar a prévia**

```powershell
npx wrangler pages deploy --branch previa
```

Esperado: URL de prévia `https://previa.tonymed.pages.dev` (ou parecida). Conferir sem login:

```powershell
(Invoke-WebRequest -Method Post -Uri "https://<url-da-previa>/api/ia" -ContentType "application/json" -Body '{"modo":"texto","prompt":"x"}' -SkipHttpErrorCheck).StatusCode
```

Esperado: `401`. (No Windows PowerShell 5.1, que não tem `-SkipHttpErrorCheck`, o comando lança erro com `(401) Unauthorized`, o que também confirma.)

Conferir que arquivos internos não estão lá: abrir `https://<url-da-previa>/CLAUDE.md` no navegador. Esperado: a tela inicial do TonyMED (não o texto do CLAUDE.md).

- [ ] **Passo 6: teste real com dados fictícios (Dr. Anthony + Claude)**

Em um terminal separado, acompanhar o log (só status, sem conteúdo):

```powershell
npx wrangler pages deployment tail --project-name tonymed
```

Na prévia, com login real:
1. Assistente HC-UFG: colar uma evolução fictícia com `#CONDUTA` pedindo receita simples, pedido de exames, pedido simples, APAC, LME, AIH, referência, atestado, relatório, CCIH, TRM-TB e receita especial (pode ser em 2 ou 3 rodadas). Baixar cada PDF.
2. Assistente de transcrição: anexar `referencias/exemplos_preenchidos_ficticios/hc/exames-exemplo-HC.pdf` e uma foto fictícia de exame.
3. O Dr. Anthony compara com o que o artefato do Claude gera para o mesmo texto.

Esperado: PDFs gerados nos 12 modelos e transcrição no formato "EXAMES DESTA INTERNAÇÃO". No tail, nenhuma linha com `exceededCpu` ou `outcome: "exceededCpu"`.

- Se aparecer `exceededCpu` na transcrição: em `site/adaptador.js` trocar `amostra.limits = async () => ({ images: 6 });` por `({ images: 3 })` e, em `functions/api/ia.js`, `const MAX_IMAGENS = 6;` por `3`; ajustar o teste `limits devolve 6 imagens` para 3; rodar `npm test`, commitar, publicar a prévia de novo. Se ainda estourar, parar e perguntar sobre o plano Workers Paid (US$ 5/mês).
- Se a qualidade dos documentos cair em relação ao Claude: anotar os exemplos e parar. O ajuste de prompt é uma tarefa separada (fora deste plano).

- [ ] **Passo 7: publicar em produção (com o sim do Dr. Anthony)**

```powershell
npx wrangler pages deploy --branch main
```

Abrir `https://<nome>.pages.dev`, entrar com a senha real e gerar um documento fictício.

- [ ] **Passo 8: fechar**

```powershell
npm test; npm run test:motor; npm run test:e2e
git log --oneline
```

Mostrar o resultado ao Dr. Anthony e oferecer as opções: juntar `peca1-site-proprio` na `main` (`git checkout main; git merge peca1-site-proprio`), continuar na branch, ou começar a Peça 2. Não decidir sozinho.

---

## Cobertura do spec

| Requisito do spec | Tarefa |
|---|---|
| Só `site/` publicada (§3.1, critério de pronto) | 1 (estrutura), 7 (e2e passo 1), 9 (passo 5) |
| Cookie assinado 12 h, HttpOnly/Secure/SameSite (§3.2) | 2 |
| `/api/login` com espera de 1 s, `/api/logout` (§3.2, §5) | 3 |
| DeepSeek `deepseek-flash`, `MODELO_IA`, `DEEPSEEK_URL`, imagens `image_url`, JSON mode, stream, `max_tokens 16000`, thinking desligado (§2, §4) | 4 |
| 1 nova tentativa em 429/5xx; 402, 401, rede (§5) | 4, 5 |
| `/api/ia` com 401/400/413 e repasse do stream sem vazar a chave (§3.2, §5) | 5 |
| Adaptador com o contrato do Claude, `limits` = 6, `truncated`, `onText`, download (§4.1–4.3) | 6 |
| JSON inválido: 1 nova tentativa (§4.2, §5) | 6 |
| Tempo máximo 3 min (§5) | 6 |
| Adaptador inativo dentro do Claude; login simulado mantido (§3.3, critério) | 6 (teste), 7 (código) |
| Login real, plano grátis bloqueado, Sair chama logout (§3.3) | 7 |
| Sessão expirada volta ao acesso (§5) | 6, 7 |
| Testes antigos continuam passando (§6) | 1 |
| Camadas 1, 2 e 3 de testes (§6) | 2–6, 7, 9 |
| Segredos cadastrados pelo Dr. Anthony (§6) | 9 |
| Risco de CPU medido e mitigado (§7) | 9 |
| `CLAUDE.md` seção B atualizada (§3.3) | 8 |
| Sem log de conteúdo (§5) | 5 (só `console.log` de status) |
