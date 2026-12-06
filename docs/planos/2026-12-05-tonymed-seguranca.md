# Plano de implementação: TonyMED 1.1 — Plano A (segurança antes de publicar)

> Para quem for executar: seguir tarefa por tarefa, na ordem. Os passos usam checkbox (`- [ ]`) para acompanhamento.

**Objetivo:** tirar os dados reais do médico do site e dos PDFs, servir as bibliotecas de dentro do site, ligar os cabeçalhos de segurança e criar os limites de tentativas de login e de aparelhos (1 computador + 1 celular).

**Arquitetura:** o site estático continua em `site/` e as Pages Functions em `functions/`. Dois módulos novos de servidor (`_lib/tentativas.js`, `_lib/aparelhos.js`) guardam contadores e vagas num KV da Cloudflare (`TONYMED_KV`); sem KV, os limites ficam desligados e o resto funciona. O navegador ganha uma conferência periódica da sessão que limpa a tela quando a sessão cai.

**Stack:** Cloudflare Pages + Pages Functions (Workers runtime), KV, Node.js 26 (`~/.local/node`), `node:test`, Playwright, pdf-lib 1.17.1, jsPDF 2.5.1, pdfjs-dist 3.11.174, wrangler 4.

**Spec:** `docs/specs/2026-12-05-tonymed-visual-e-seguranca-design.md` (seções 4, 5 e 6). O visual (seções 2 e 3 do spec) fica para o Plano B.

## Restrições globais

- Pasta: `/Users/anthonypitanga/Downloads/tonymed`. macOS, zsh. Antes de qualquer comando: `export PATH=~/.local/node/bin:$PATH`.
- Branch de trabalho: `visual-e-seguranca` (criada a partir de `peca1-site-proprio`). Nunca commitar na `main`. Commit só com o sim do Dr. Anthony; sem git funcionando, pular o passo de commit e anotar.
- Só dados fictícios. Médico fictício dos testes: nome `MEDICO FICTICIO DE TESTE`, CNS `000000000000000`, CRM `CRM-GO 00000`.
- Nada de localStorage/sessionStorage/IndexedDB. Functions não registram conteúdo; logs só `deepseek: status N`, `deepseek: falha de rede`, `kv: falha`.
- Não publicar, não rodar `wrangler deploy`/`pages deploy`, não criar KV na Cloudflare (isso é a Tarefa 9 do plano da Peça 1, com o sim do Dr. Anthony).
- Não mudar coordenadas, fontes ou tamanhos dos PDFs; não mudar SIGTAP nem regras clínicas. Única mudança no motor: a troca de marcadores da Tarefa 3.
- Mensagens exatas (copiar como estão):
  - `Preencha nome, CNS e CRM do médico solicitante.`
  - `Muitas tentativas. Aguarde 15 minutos e tente de novo.`
  - `Detectamos outro computador conectado com esta conta. Por segurança, as duas sessões foram encerradas. Entre de novo apenas no aparelho que vai usar.` (com `celular` no lugar de `computador` quando for celular)
  - `Sua sessão foi encerrada porque esta conta entrou em outro aparelho do mesmo tipo.`
  - `Sua sessão expirou, entre de novo.` (já existe)
- Limites: 5 erros de senha → bloqueio de 15 min (TTL 900 s); sessão 12 h (43200 s); conferência da sessão a cada 60000 ms (`window.TONYMED_INTERVALO_SESSAO` sobrescreve só em teste); cookie `tm_aparelho` 1 ano (31536000 s).
- Binding do KV: `TONYMED_KV`. Local: `wrangler pages dev --kv TONYMED_KV`.

---

## Mapa de arquivos

| Arquivo | Ação | Responsabilidade |
|---|---|---|
| `ferramentas/vendor.mjs` | Criar | Copiar bibliotecas de `node_modules` para `site/vendor/` e conferir SHA-256 contra o cdnjs |
| `site/vendor/*.js` | Criar (gerado) | pdf-lib, jsPDF, pdf.js e worker servidos pelo próprio site |
| `site/index.html` | Modificar | Scripts locais; campos do médico sem valor; textos de limite de aparelhos |
| `site/app.js` | Modificar | Worker local + `isEvalSupported:false`; médico obrigatório; Sair sem dados fixos; marcadores no motor/OPS; frase do prompt; aparelho no login; mensagens do servidor; vigia da sessão |
| `site/adaptador.js` | Modificar | Repassar a mensagem do 401 para `tonymedSessaoExpirou` |
| `site/_headers` | Criar | Cabeçalhos de segurança |
| `pipeline/engine.js`, `pipeline/specs.json` | Modificar | Mesma troca de marcadores do `app.js` (continuam idênticos ao site) |
| `functions/_lib/sessao.js` | Modificar | `lerCookie`, `lerSessao`, `assinar` com dados extras, cookie de aparelho |
| `functions/_lib/tentativas.js` | Criar | Contador de senhas erradas por IP (hash) |
| `functions/_lib/aparelhos.js` | Criar | Vagas computador/celular por conta |
| `functions/_lib/acesso.js` | Criar | Conferência única de sessão + vaga (usada por `/api/ia` e `/api/sessao`) |
| `functions/api/login.js`, `logout.js`, `ia.js` | Modificar | Ligar limites e vagas |
| `functions/api/sessao.js` | Criar | `GET /api/sessao` |
| `testes/unit/*.test.mjs` | Criar/Modificar | Testes novos (privacidade, motor igual, tentativas, aparelhos, fluxo) |
| `testes/unit/kv-falso.mjs` | Criar | KV de mentira para os testes |
| `testes/medico_test.js` | Criar | Lê o texto dos PDFs e confere o médico |
| `testes/docs6.json` | Criar | Receita com 2 vias, pedido de exames e um rascunho (jsPDF) |
| `testes/run.js` | Modificar | Médico fictício |
| `testes/e2e.mjs` | Modificar | KV local isolado, médico preenchido, PDFs validados, cabeçalhos, aparelhos, tentativas |
| `package.json` | Modificar | devDependencies novas, scripts `dev`, `vendor`, `test:motor` |
| `LEIA-ME.md`, `CLAUDE.md`, `CHANGELOG.md`, `docs/planos/2026-12-05-tonymed-site-proprio.md` | Modificar/Criar | Documentação e passo do KV na publicação |

---

### Tarefa 0: preparar o branch

**Arquivos:** nenhum.

**Interfaces:**
- Consome: branch `peca1-site-proprio`.
- Entrega: branch `visual-e-seguranca` com o estado atual e os testes passando.

- [ ] **Passo 1: conferir o git**

Rodar: `git --version && git -C /Users/anthonypitanga/Downloads/tonymed status --short`
Esperado: `git version 2.x` e só `?? docs/relatorio-analise-2026-12-05.md`, `?? docs/specs/2026-12-05-tonymed-visual-e-seguranca-design.md`, `?? docs/planos/2026-12-05-tonymed-seguranca.md`. Se o git não funcionar (ferramentas da Apple não instaladas), avisar o Dr. Anthony e seguir sem os passos de commit.

- [ ] **Passo 2: criar o branch e commitar os documentos**

```bash
cd /Users/anthonypitanga/Downloads/tonymed
git checkout peca1-site-proprio
git checkout -b visual-e-seguranca
git add docs/relatorio-analise-2026-12-05.md docs/specs/2026-12-05-tonymed-visual-e-seguranca-design.md docs/planos/2026-12-05-tonymed-seguranca.md
git commit -m "docs: relatório de análise, design 1.1 e plano A de segurança"
```

- [ ] **Passo 3: linha de base dos testes**

Rodar: `export PATH=~/.local/node/bin:$PATH; npm test 2>&1 | grep -E '^# (pass|fail)'; npm run test:motor; npm run test:e2e 2>&1 | grep -E '^(ok:|E2E)'`
Esperado: `# pass 42`, `# fail 0`; motor sem `ERRO`; `E2E: TUDO OK`.

---

### Tarefa 1: bibliotecas dentro do site

**Arquivos:**
- Criar: `ferramentas/vendor.mjs`, `testes/unit/vendor.test.mjs`, `site/vendor/` (gerado)
- Modificar: `package.json`, `site/index.html:7-10`, `site/app.js:902-903`

**Interfaces:**
- Consome: nada.
- Entrega: `site/vendor/pdf-lib.min.js`, `jspdf.umd.min.js`, `pdf.min.js`, `pdf.worker.min.js`; `npm run vendor`; `pdfjs-dist` em `node_modules` (usado pela Tarefa 3).

- [ ] **Passo 1: escrever o teste que falha**

`testes/unit/vendor.test.mjs`:

```js
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const SITE = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..', 'site');
const ler = f => fs.readFileSync(path.join(SITE, f), 'utf8');

test('bibliotecas existem em site/vendor', () => {
  for (const f of ['pdf-lib.min.js', 'jspdf.umd.min.js', 'pdf.min.js', 'pdf.worker.min.js']) {
    assert.ok(fs.statSync(path.join(SITE, 'vendor', f)).size > 10000, f);
  }
});

test('nenhum script vem de fora do site', () => {
  assert.ok(!/<script[^>]+src="https?:/i.test(ler('index.html')));
  assert.ok(!ler('app.js').includes('cdnjs'));
});

test('pdf.js sem eval (CVE-2024-4367)', () => {
  assert.ok(ler('app.js').includes('isEvalSupported: false'));
});
```

- [ ] **Passo 2: rodar e confirmar que falha**

Rodar: `npm test 2>&1 | grep -E '^not ok|^# (pass|fail)'`
Esperado: 3 `not ok` do `vendor.test.mjs`, `# fail 3`.

- [ ] **Passo 3: instalar as mesmas versões e criar a ferramenta**

```bash
npm install -D --save-exact --omit=optional jspdf@2.5.1 pdfjs-dist@3.11.174
```

`ferramentas/vendor.mjs`:

```js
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
```

Em `package.json`, dentro de `"scripts"`, acrescentar a linha:

```json
    "vendor": "node ferramentas/vendor.mjs",
```

Rodar: `npm run vendor`
Esperado: 4 linhas terminando em `igual ao cdnjs`. **Se alguma disser `DIFERENTE do cdnjs`, parar e perguntar ao Dr. Anthony** (não seguir com arquivo diferente).

- [ ] **Passo 4: trocar os scripts do `index.html`**

Em `site/index.html`, trocar as linhas 7 a 10:

```html
<script defer src="https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js"></script>
<script defer src="https://cdnjs.cloudflare.com/ajax/libs/pdf-lib/1.17.1/pdf-lib.min.js"></script>

<script defer src="https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js"></script>
```

por:

```html
<script defer src="vendor/jspdf.umd.min.js"></script>
<script defer src="vendor/pdf-lib.min.js"></script>
<script defer src="vendor/pdf.min.js"></script>
```

- [ ] **Passo 5: worker local e pdf.js sem eval no `app.js`**

Em `site/app.js`, trocar:

```js
    pdfjsLib.GlobalWorkerOptions.workerSrc = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';
    const pdf = await pdfjsLib.getDocument({ data: await file.arrayBuffer() }).promise;
```

por:

```js
    pdfjsLib.GlobalWorkerOptions.workerSrc = 'vendor/pdf.worker.min.js';
    const pdf = await pdfjsLib.getDocument({ data: await file.arrayBuffer(), isEvalSupported: false }).promise;
```

- [ ] **Passo 6: rodar e confirmar que passa**

Rodar: `npm test 2>&1 | grep -E '^# (pass|fail)'; npm run test:e2e 2>&1 | grep -E '^(ok:|E2E)'`
Esperado: `# pass 45`, `# fail 0`; `E2E: TUDO OK`.

- [ ] **Passo 7: commitar**

```bash
git add ferramentas/vendor.mjs site/vendor site/index.html site/app.js package.json package-lock.json testes/unit/vendor.test.mjs
git commit -m "fix: bibliotecas de PDF servidas pelo próprio site e pdf.js sem eval"
```

---

### Tarefa 2: médico fora do código da página

**Arquivos:**
- Criar: `testes/unit/privacidade.test.mjs`
- Modificar: `site/index.html:396-398`, `site/app.js` (bloco `agente`, bloco `sair`), `testes/run.js:7`, `testes/e2e.mjs` (função nova `preencherMedico` e passos 4 e 8)

**Interfaces:**
- Consome: nada.
- Entrega: campos `med-nome`, `med-cns`, `med-crm` começam e terminam vazios; `agente()` recusa médico incompleto; `preencherMedico(pg)` no e2e.

- [ ] **Passo 1: escrever o teste que falha**

`testes/unit/privacidade.test.mjs`:

```js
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
```

- [ ] **Passo 2: rodar e confirmar que falha**

Rodar: `npm test 2>&1 | grep -E '^not ok|^# (pass|fail)'`
Esperado: 3 `not ok` do `privacidade.test.mjs`.

- [ ] **Passo 3: tirar os valores do `index.html`**

Em `site/index.html`, trocar:

```html
          <div><label class="rot" for="med-nome">Nome</label><input class="campo" id="med-nome" type="text" value="Anthony Yuri Viana Pitanga" autocomplete="off" spellcheck="false"></div>
          <div><label class="rot" for="med-cns">CNS</label><input class="campo" id="med-cns" type="text" inputmode="numeric" value="703508087573530" autocomplete="off"></div>
          <div><label class="rot" for="med-crm">CRM</label><input class="campo" id="med-crm" type="text" value="CRM-GO 33394" autocomplete="off"></div>
```

por:

```html
          <div><label class="rot" for="med-nome">Nome</label><input class="campo" id="med-nome" type="text" autocomplete="off" spellcheck="false"></div>
          <div><label class="rot" for="med-cns">CNS</label><input class="campo" id="med-cns" type="text" inputmode="numeric" autocomplete="off"></div>
          <div><label class="rot" for="med-crm">CRM</label><input class="campo" id="med-crm" type="text" placeholder="CRM-GO 00000" autocomplete="off"></div>
```

- [ ] **Passo 4: Sair deixa os campos vazios**

Em `site/app.js`, trocar:

```js
    $('med-nome').value = 'Anthony Yuri Viana Pitanga'; $('med-cns').value = '703508087573530'; $('med-crm').value = 'CRM-GO 33394'; ir('inicio');
```

por:

```js
    $('med-nome').value = ''; $('med-cns').value = ''; $('med-crm').value = ''; ir('inicio');
```

- [ ] **Passo 5: médico obrigatório antes de chamar a IA**

Em `site/app.js`, trocar:

```js
  async function agente(s) {
    pedido = gerarConduta(s.evolucao, s.conduta);
```

por:

```js
  async function agente(s) {
    { const m = medDados(); if (!m.nome || !m.cns || !m.crm) { $('med-nome').focus(); return msg('Preencha nome, CNS e CRM do médico solicitante.', true); } }
    pedido = gerarConduta(s.evolucao, s.conduta);
```

- [ ] **Passo 6: médico fictício no `testes/run.js`**

Em `testes/run.js`, trocar:

```js
med: () => ({ nome: 'ANTHONY YURI VIANA PITANGA', cns: '703508087573530', crm: 'CRM-GO 33394' }) };
```

por:

```js
med: () => ({ nome: 'MEDICO FICTICIO DE TESTE', cns: '000000000000000', crm: 'CRM-GO 00000' }) };
```

- [ ] **Passo 7: preencher o médico no e2e**

Em `testes/e2e.mjs`, logo depois da função `entrar` (antes de `let navegador;`), acrescentar:

```js
async function preencherMedico(pg) {
  await pg.fill('#med-nome', 'Medico Ficticio de Teste');
  await pg.fill('#med-cns', '000000000000000');
  await pg.fill('#med-crm', 'CRM-GO 00000');
}
```

Trocar (passo 4 do e2e):

```js
  await pg.click('#t-hub .barra >> nth=0');
  await pg.fill('#consulta', 'Paciente fictício, 50 anos.\n#CONDUTA\nSolicitar US de abdome total, atestado de 2 dias e TRM.');
```

por:

```js
  await pg.click('#t-hub .barra >> nth=0');
  await preencherMedico(pg);
  await pg.fill('#consulta', 'Paciente fictício, 50 anos.\n#CONDUTA\nSolicitar US de abdome total, atestado de 2 dias e TRM.');
```

Trocar (passo 8 do e2e):

```js
  await ctx.clearCookies();
  await pg.fill('#consulta', 'Paciente fictício.\n#CONDUTA\nAtestado de 1 dia.');
```

por:

```js
  await ctx.clearCookies();
  await preencherMedico(pg);
  await pg.fill('#consulta', 'Paciente fictício.\n#CONDUTA\nAtestado de 1 dia.');
```

- [ ] **Passo 8: rodar e confirmar que passa**

Rodar: `npm test 2>&1 | grep -E '^# (pass|fail)'; npm run test:motor | grep -c ' ok '; npm run test:e2e 2>&1 | grep -E '^(ok:|E2E)'`
Esperado: `# pass 48`, `# fail 0`; `9`; `E2E: TUDO OK`.

- [ ] **Passo 9: commitar**

```bash
git add site/index.html site/app.js testes/run.js testes/e2e.mjs testes/unit/privacidade.test.mjs
git commit -m "fix: dados do médico não ficam mais fixos na página"
```

---

### Tarefa 3: médico do painel dentro dos PDFs e do prompt

**Arquivos:**
- Criar: `testes/medico_test.js`, `testes/unit/motor-igual.test.mjs`
- Modificar: `pipeline/engine.js:173`, `pipeline/specs.json`, `site/app.js` (cópia do motor, `OPS` na linha 342, `PROMPT_MESTRE` na linha 695), `testes/unit/privacidade.test.mjs`, `package.json` (`test:motor`)

**Interfaces:**
- Consome: `pdfjs-dist` da Tarefa 1; `C.med() -> {nome, cns, crm}` que o motor já recebe.
- Entrega: op `fix` aceita os marcadores `{MED_NOME}`, `{MED_CRM}`, `{MED_CRM_NUM}`, `{MED_CNS}`.

- [ ] **Passo 1: escrever os testes que falham**

`testes/medico_test.js`:

```js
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
```

`testes/unit/motor-igual.test.mjs`:

```js
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const RAIZ = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const ler = f => fs.readFileSync(path.join(RAIZ, f), 'utf8');

test('motor do site é igual ao pipeline (engine.js + specs.json)', () => {
  const app = ler('site/app.js');
  const ini = app.indexOf('function criarMotor(C) {');
  const doSite = app.slice(ini, app.indexOf('\n}\n', ini) + 2);
  const doPipeline = ler('pipeline/engine.js').replace(/\nif \(typeof module[^\n]*\n?/, '\n').replace('/*OPS*/{}', ler('pipeline/specs.json'));
  const sem = s => s.replace(/\s+/g, '');
  assert.ok(ini > 0);
  assert.equal(sem(doSite), sem(doPipeline));
});
```

Em `testes/unit/privacidade.test.mjs`, acrescentar no fim:

```js
test('nenhum dado real do médico no site (PDFs e prompt)', () => {
  for (const f of ['index.html', 'app.js', 'adaptador.js']) {
    const t = fs.readFileSync(path.join(SITE, f), 'utf8');
    // o crédito "Desenvolvido por Anthony Pitanga" (index.html) é autoria e fica; o proibido é o médico solicitante fixo
    for (const p of ['PITANGA', 'Viana Pitanga', 'VIANA PITANGA', '33394', '703508087573530']) assert.ok(!t.includes(p), f + ': ' + p);
  }
});
```

Em `package.json`, trocar a linha do `test:motor` por:

```json
    "test:motor": "node testes/run.js && node testes/run.js testes/docs2.json && node testes/run.js testes/docs3.json && node testes/tema_test.js && node testes/medico_test.js",
```

- [ ] **Passo 2: rodar e confirmar que falha**

Rodar: `npm test 2>&1 | grep -E '^not ok|^# (pass|fail)'; npm run test:motor | grep medico`
Esperado: 1 `not ok` (`nenhum dado real do médico...`); o `motor-igual` passa (ainda está igual); 4 linhas `medico <modelo> ERRO PITANGA,...`.

- [ ] **Passo 3: o motor troca os marcadores**

Em `pipeline/engine.js` **e** em `site/app.js` (cópia do motor), trocar a linha:

```js
      if (op.t === 'fix') { const f = F[op.f] || F.H; const w = f.widthOfTextAtSize(op.text, op.s); pg.drawText(op.text, { x: op.al === 'c' ? op.x - w / 2 : op.x, y: H - op.y, size: op.s, font: f }); continue; }
```

por:

```js
      if (op.t === 'fix') { const f = F[op.f] || F.H; const tx = limpar(comMedico(op.text)); if (!tx.trim()) continue; const w = f.widthOfTextAtSize(tx, op.s); pg.drawText(tx, { x: op.al === 'c' ? op.x - w / 2 : op.x, y: H - op.y, size: op.s, font: f }); continue; }
```

E, nos dois arquivos, logo depois da linha `  const med = () => C.med();`, acrescentar:

```js
  // textos fixos dos modelos podem citar o médico do painel: {MED_NOME}, {MED_CRM}, {MED_CRM_NUM}, {MED_CNS}
  const comMedico = t => { const m = med(), crm = up(m.crm || ''); return String(t).replace(/\{MED_NOME\}/g, up(m.nome || '')).replace(/\{MED_CRM\}/g, crm).replace(/\{MED_CRM_NUM\}/g, crm.replace(/\D/g, '')).replace(/\{MED_CNS\}/g, String(m.cns || '').replace(/\D/g, '')); };
```

- [ ] **Passo 4: trocar os 14 textos fixos por marcadores**

Criar `/private/tmp/trocar-medico.mjs` (fora do projeto, uso único):

```js
import fs from 'node:fs';
const TROCAS = [
  ['"ANTHONY YURI VIANA PITANGA - CRM-GO 33394"', '"{MED_NOME} - {MED_CRM}"', 2],
  ['"ANTHONY YURI VIANA PITANGA"', '"{MED_NOME}"', 6],
  ['"CRM-GO 33394"', '"{MED_CRM}"', 3],
  ['"703508087573530"', '"{MED_CNS}"', 1],
  ['"33394"', '"{MED_CRM_NUM}"', 2]
];
for (const f of process.argv.slice(2)) {
  let t = fs.readFileSync(f, 'utf8');
  for (const [de, para, n] of TROCAS) {
    const achados = t.split(de).length - 1;
    if (achados !== n) throw new Error(`${f}: esperava ${n}x ${de}, achei ${achados}`);
    t = t.split(de).join(para);
  }
  fs.writeFileSync(f, t);
  console.log(f, 'ok');
}
```

Rodar: `node /private/tmp/trocar-medico.mjs site/app.js pipeline/specs.json && rm /private/tmp/trocar-medico.mjs`
Esperado: `site/app.js ok` e `pipeline/specs.json ok`. Se der `esperava ... achei ...`, parar e perguntar.

- [ ] **Passo 5: frase do prompt mestre**

Em `site/app.js` (linha do `PROMPT_MESTRE`), trocar o trecho:

```
Em LME, APAC e AIH, use os dados fixos do solicitante Anthony Yuri Viana Pitanga, CRM-GO 33394 e CNS 703508087573530.
```

por:

```
Em LME, APAC e AIH, use os dados do MÉDICO SOLICITANTE informados no início do pedido.
```

- [ ] **Passo 6: rodar e confirmar que passa**

Rodar: `npm test 2>&1 | grep -E '^# (pass|fail)'; npm run test:motor | grep -E 'ERRO|medico'; npm run test:e2e 2>&1 | grep -E '^(ok:|E2E)'`
Esperado: `# pass 50`, `# fail 0`; 4 linhas `medico <modelo> ok` e nenhuma `ERRO`; `E2E: TUDO OK`.

- [ ] **Passo 7: commitar**

```bash
git add pipeline/engine.js pipeline/specs.json site/app.js testes/medico_test.js testes/unit/motor-igual.test.mjs testes/unit/privacidade.test.mjs package.json
git commit -m "fix: LME, atestado, CCIH e receita especial usam o médico do painel"
```

---

### Tarefa 4: cabeçalhos de segurança

**Arquivos:**
- Criar: `site/_headers`
- Modificar: `testes/e2e.mjs` (coleta de erros de CSP e de pedidos externos; passo novo 9)

**Interfaces:**
- Consome: bibliotecas locais (Tarefa 1).
- Entrega: cabeçalhos em todas as respostas do site. O Plano B troca `style-src 'self' 'unsafe-inline'` por `style-src 'self'`.

- [ ] **Passo 1: escrever o teste que falha**

Em `testes/e2e.mjs`, trocar:

```js
  const erros = [];
  pg.on('pageerror', e => erros.push(String(e)));
```

por:

```js
  const erros = [], externos = [];
  pg.on('pageerror', e => erros.push(String(e)));
  pg.on('console', m => { if (m.type() === 'error' && /Content Security Policy|Refused to/i.test(m.text())) erros.push(m.text()); });
  pg.on('request', r => { if (!/^(http:\/\/127\.0\.0\.1:8788\/|data:|blob:)/.test(r.url())) externos.push(r.url()); });
```

Trocar o passo 5 inteiro (de `// 5. Transcrição com uma imagem` até `console.log('ok: transcrição com imagem');`) por:

```js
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
```

Antes de `assert.deepEqual(erros, []);`, acrescentar:

```js
  // 9. Cabeçalhos de segurança e nada carregado de fora
  const cab = (await ctx.request.get(SITE + '/')).headers();
  assert.match(cab['content-security-policy'] || '', /default-src 'self'/);
  assert.equal(cab['x-frame-options'], 'DENY');
  assert.equal(cab['x-content-type-options'], 'nosniff');
  assert.equal(cab['referrer-policy'], 'no-referrer');
  assert.deepEqual(externos, []);
  console.log('ok: cabeçalhos de segurança');
```

- [ ] **Passo 2: rodar e confirmar que falha**

Rodar: `npm run test:e2e 2>&1 | grep -E '^(ok:|E2E)'`
Esperado: `E2E FALHOU` no passo 9 (`content-security-policy` ausente).

- [ ] **Passo 3: criar `site/_headers`**

```
/*
  Content-Security-Policy: default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; worker-src 'self' blob:; connect-src 'self'; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'
  X-Content-Type-Options: nosniff
  X-Frame-Options: DENY
  Referrer-Policy: no-referrer
  Permissions-Policy: camera=(), microphone=(), geolocation=()
```

- [ ] **Passo 4: rodar e confirmar que passa**

Rodar: `npm run test:e2e 2>&1 | grep -E '^(ok:|E2E)'`
Esperado: `ok: transcrição com imagem e PDF`, `ok: cabeçalhos de segurança`, `E2E: TUDO OK`. Se aparecer erro de CSP vindo do pdf.js ou do jsPDF, **parar e perguntar** antes de afrouxar a regra.

- [ ] **Passo 5: commitar**

```bash
git add site/_headers testes/e2e.mjs
git commit -m "feat: cabeçalhos de segurança (CSP, sem iframe, sem referrer)"
```

---

### Tarefa 5: limite de tentativas de login

**Arquivos:**
- Criar: `functions/_lib/tentativas.js`, `testes/unit/kv-falso.mjs`, `testes/unit/tentativas.test.mjs`
- Modificar: `functions/api/login.js` (arquivo inteiro)

**Interfaces:**
- Consome: `assinar`, `cookieSessao`, `iguais` de `_lib/sessao.js`.
- Entrega:
  - `chaveIp(ip: string, segredo: string) -> Promise<string>` (`'tent:' + sha256 hex`)
  - `bloqueado(kv, chave) -> Promise<boolean>`; `registrarErro(kv, chave) -> Promise<void>`; `limparErros(kv, chave) -> Promise<void>`
  - `MSG_TENTATIVAS: string`
  - `kvFalso() -> {get, put, delete, dados: Map, ultimaOpcao}` e `kvQuebrado()` para testes
  - `POST /api/login` responde 429 `{erro: MSG_TENTATIVAS}` com 5 erros no IP

- [ ] **Passo 1: escrever o teste que falha**

`testes/unit/kv-falso.mjs`:

```js
// KV de mentira para os testes: mesma interface usada do KV da Cloudflare (get/put/delete).
export function kvFalso() {
  const dados = new Map();
  return {
    dados,
    ultimaOpcao: null,
    async get(k) { return dados.has(k) ? dados.get(k) : null; },
    async put(k, v, opcao) { dados.set(k, String(v)); this.ultimaOpcao = opcao || null; },
    async delete(k) { dados.delete(k); }
  };
}

export function kvQuebrado() {
  const falha = async () => { throw new Error('kv fora do ar'); };
  return { get: falha, put: falha, delete: falha };
}
```

`testes/unit/tentativas.test.mjs`:

```js
import test from 'node:test';
import assert from 'node:assert/strict';
import { chaveIp, bloqueado, registrarErro, limparErros, MSG_TENTATIVAS } from '../../functions/_lib/tentativas.js';
import { onRequestPost as login } from '../../functions/api/login.js';
import { kvFalso, kvQuebrado } from './kv-falso.mjs';

test('chave não guarda o IP em claro e muda por IP', async () => {
  const a = await chaveIp('1.2.3.4', 's'), b = await chaveIp('5.6.7.8', 's');
  assert.ok(a.startsWith('tent:'));
  assert.ok(!a.includes('1.2.3.4'));
  assert.notEqual(a, b);
  assert.equal(a, await chaveIp('1.2.3.4', 's'));
});

test('5 erros bloqueiam por 15 min; limpar libera', async () => {
  const kv = kvFalso(), k = await chaveIp('1.1.1.1', 's');
  for (let i = 0; i < 4; i++) await registrarErro(kv, k);
  assert.equal(await bloqueado(kv, k), false);
  await registrarErro(kv, k);
  assert.equal(await bloqueado(kv, k), true);
  assert.equal(kv.ultimaOpcao.expirationTtl, 900);
  await limparErros(kv, k);
  assert.equal(await bloqueado(kv, k), false);
});

test('sem KV ou KV com falha: nunca bloqueia', async () => {
  assert.equal(await bloqueado(null, 'x'), false);
  await registrarErro(null, 'x');
  assert.equal(await bloqueado(kvQuebrado(), 'x'), false);
  await registrarErro(kvQuebrado(), 'x');
  await limparErros(kvQuebrado(), 'x');
});

test('mensagem exata', () => {
  assert.equal(MSG_TENTATIVAS, 'Muitas tentativas. Aguarde 15 minutos e tente de novo.');
});

const env = kv => ({ EMAIL_ACESSO: 'dr@teste.local', SENHA_ACESSO: 'certa', SEGREDO_COOKIE: 'seg', ESPERA_ERRO_MS: '0', TONYMED_KV: kv });
const pedir = (senha, ip = '9.9.9.9') => new Request('http://x/api/login', {
  method: 'POST', headers: { 'Content-Type': 'application/json', 'CF-Connecting-IP': ip },
  body: JSON.stringify({ email: 'dr@teste.local', senha })
});

test('login: 6ª tentativa recebe 429 mesmo com a senha certa; outro IP entra', async () => {
  const kv = kvFalso();
  for (let i = 0; i < 5; i++) assert.equal((await login({ request: pedir('errada'), env: env(kv) })).status, 401);
  const r = await login({ request: pedir('certa'), env: env(kv) });
  assert.equal(r.status, 429);
  assert.equal((await r.json()).erro, MSG_TENTATIVAS);
  assert.equal((await login({ request: pedir('certa', '8.8.8.8'), env: env(kv) })).status, 200);
});

test('login: acerto zera a contagem', async () => {
  // a senha certa nunca recebe 429 nem 401 aqui (a partir da Tarefa 7 o 2º login pode dar 409 pelo limite de aparelhos, e isso é esperado)
  const kv = kvFalso();
  for (let i = 0; i < 4; i++) await login({ request: pedir('errada'), env: env(kv) });
  const r1 = await login({ request: pedir('certa'), env: env(kv) });
  assert.equal(r1.status, 200);
  for (let i = 0; i < 4; i++) await login({ request: pedir('errada'), env: env(kv) });
  const r2 = await login({ request: pedir('certa'), env: env(kv) });
  assert.notEqual(r2.status, 429);
  assert.notEqual(r2.status, 401);
});
```

- [ ] **Passo 2: rodar e confirmar que falha**

Rodar: `npm test 2>&1 | grep -E '^not ok|^# (pass|fail)|ERR_MODULE'`
Esperado: FALHA com `ERR_MODULE_NOT_FOUND` para `functions/_lib/tentativas.js`.

- [ ] **Passo 3: implementação**

`functions/_lib/tentativas.js`:

```js
// Limite de senhas erradas por endereço de internet (guardado só como hash). Sem KV, nunca bloqueia.
const LIMITE = 5;
const JANELA_S = 15 * 60;
export const MSG_TENTATIVAS = 'Muitas tentativas. Aguarde 15 minutos e tente de novo.';

export async function chaveIp(ip, segredo) {
  const dig = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(String(ip) + '|' + String(segredo || '')));
  return 'tent:' + Array.from(new Uint8Array(dig), b => b.toString(16).padStart(2, '0')).join('');
}

export async function bloqueado(kv, chave) {
  if (!kv) return false;
  try { return Number((await kv.get(chave)) || 0) >= LIMITE; } catch { console.log('kv: falha'); return false; }
}

export async function registrarErro(kv, chave) {
  if (!kv) return;
  try {
    const n = Number((await kv.get(chave)) || 0) + 1;
    await kv.put(chave, String(n), { expirationTtl: JANELA_S });
  } catch { console.log('kv: falha'); }
}

export async function limparErros(kv, chave) {
  if (!kv) return;
  try { await kv.delete(chave); } catch { console.log('kv: falha'); }
}
```

`functions/api/login.js` (arquivo inteiro):

```js
import { assinar, cookieSessao, iguais } from '../_lib/sessao.js';
import { chaveIp, bloqueado, registrarErro, limparErros, MSG_TENTATIVAS } from '../_lib/tentativas.js';

const esperar = ms => new Promise(ok => setTimeout(ok, ms));

export async function onRequestPost({ request, env }) {
  const kv = env.TONYMED_KV || null;
  const chave = await chaveIp(request.headers.get('CF-Connecting-IP') || 'local', env.SEGREDO_COOKIE);
  if (await bloqueado(kv, chave)) return Response.json({ erro: MSG_TENTATIVAS }, { status: 429 });

  let dados = null;
  try { dados = await request.json(); } catch { dados = null; }
  dados = dados || {};
  const email = String(dados.email || '').trim().toLowerCase();
  const senha = String(dados.senha || '');
  const configurado = Boolean(env.EMAIL_ACESSO && env.SENHA_ACESSO && env.SEGREDO_COOKIE);
  const emailOk = configurado && iguais(email, String(env.EMAIL_ACESSO).trim().toLowerCase());
  const senhaOk = configurado && iguais(senha, String(env.SENHA_ACESSO));
  if (!emailOk || !senhaOk) {
    await registrarErro(kv, chave);
    await esperar(Number(env.ESPERA_ERRO_MS ?? 1000));
    return Response.json({ erro: 'E-mail ou senha incorretos.' }, { status: 401 });
  }
  await limparErros(kv, chave);
  const valor = await assinar(email, env.SEGREDO_COOKIE);
  return Response.json({ ok: true }, { headers: { 'Set-Cookie': cookieSessao(valor) } });
}
```

- [ ] **Passo 4: rodar e confirmar que passa**

Rodar: `npm test 2>&1 | grep -E '^# (pass|fail)'`
Esperado: `# pass 56`, `# fail 0`.

- [ ] **Passo 5: commitar**

```bash
git add functions/_lib/tentativas.js functions/api/login.js testes/unit/kv-falso.mjs testes/unit/tentativas.test.mjs
git commit -m "feat: login bloqueia 15 min após 5 senhas erradas"
```

---

### Tarefa 6: sessão com identificador e vagas de aparelho

**Arquivos:**
- Criar: `functions/_lib/aparelhos.js`, `testes/unit/aparelhos.test.mjs`
- Modificar: `functions/_lib/sessao.js` (arquivo inteiro), `testes/unit/sessao.test.mjs` (testes novos no fim)

**Interfaces:**
- Consome: nada novo.
- Entrega:
  - `sessao.js`: `lerCookie(cabecalho: string|null, nome: string) -> string|null`; `lerSessao(cabecalhoCookie, segredo, agora?) -> Promise<{e: string, x: number, sid?: string, t?: string}|null>`; `assinar(email, segredo, agora?, extra?: object) -> Promise<string>`; `NOME_APARELHO = 'tm_aparelho'`; `cookieAparelho(id: string) -> string`; `idAparelhoValido(id) -> boolean`. `verificar`, `cookieSessao`, `cookieApagado`, `iguais`, `NOME_COOKIE` continuam iguais.
  - `aparelhos.js`: `normalizarTipo(v) -> 'computador'|'celular'`; `registrar(kv, email, tipo, aparelhoId, sid, agora?) -> Promise<{ok: true}|{conflito: true}>`; `conferir(kv, email, tipo, sid, agora?) -> Promise<boolean>`; `liberar(kv, email, tipo, sid) -> Promise<void>`; `msgConflito(tipo) -> string`; `MSG_ENCERRADA: string`.

- [ ] **Passo 1: escrever os testes que falham**

No fim de `testes/unit/sessao.test.mjs`, acrescentar:

```js
import { lerCookie, lerSessao, cookieAparelho, NOME_APARELHO, idAparelhoValido } from '../../functions/_lib/sessao.js';

test('assinar com dados extras e lerSessao', async () => {
  const v = await assinar('dr@teste.local', S, Date.now(), { sid: 'abc', t: 'celular', e: 'invasor' });
  const s = await lerSessao(`${NOME_COOKIE}=${v}`, S);
  assert.equal(s.e, 'dr@teste.local');
  assert.equal(s.sid, 'abc');
  assert.equal(s.t, 'celular');
  assert.equal(await verificar(`${NOME_COOKIE}=${v}`, S), 'dr@teste.local');
});

test('lerCookie e cookie de aparelho', () => {
  assert.equal(lerCookie('a=1; tm_aparelho=xyz; b=2', NOME_APARELHO), 'xyz');
  assert.equal(lerCookie('', NOME_APARELHO), null);
  const c = cookieAparelho('id-123');
  for (const p of ['tm_aparelho=id-123', 'HttpOnly', 'Secure', 'SameSite=Strict', 'Max-Age=31536000', 'Path=/']) assert.ok(c.includes(p), p);
  assert.equal(idAparelhoValido('0f8fad5b-d9cb-469f-a165-70867728950e'), true);
  assert.equal(idAparelhoValido('x'), false);
  assert.equal(idAparelhoValido('a"b'.repeat(10)), false);
});
```

`testes/unit/aparelhos.test.mjs`:

```js
import test from 'node:test';
import assert from 'node:assert/strict';
import { registrar, conferir, liberar, normalizarTipo, msgConflito, MSG_ENCERRADA } from '../../functions/_lib/aparelhos.js';
import { kvFalso, kvQuebrado } from './kv-falso.mjs';

const E = 'dr@teste.local', T0 = 1_000_000, H12 = 12 * 3600 * 1000;

test('normaliza o tipo', () => {
  assert.equal(normalizarTipo('celular'), 'celular');
  for (const v of ['computador', 'tablet', undefined, 'x']) assert.equal(normalizarTipo(v), 'computador');
});

test('vaga livre: entra e confere', async () => {
  const kv = kvFalso();
  assert.deepEqual(await registrar(kv, E, 'computador', 'A', 's1', T0), { ok: true });
  assert.equal(await conferir(kv, E, 'computador', 's1', T0 + 1), true);
  assert.equal(await conferir(kv, E, 'computador', 'outro', T0 + 1), false);
  assert.equal(kv.ultimaOpcao.expirationTtl, 43200);
});

test('segundo computador derruba os dois; o próximo login entra', async () => {
  const kv = kvFalso();
  await registrar(kv, E, 'computador', 'A', 's1', T0);
  assert.deepEqual(await registrar(kv, E, 'computador', 'B', 's2', T0 + 1), { conflito: true });
  assert.equal(await conferir(kv, E, 'computador', 's1', T0 + 2), false);
  assert.equal(await conferir(kv, E, 'computador', 's2', T0 + 2), false);
  assert.deepEqual(await registrar(kv, E, 'computador', 'B', 's3', T0 + 3), { ok: true });
  assert.equal(await conferir(kv, E, 'computador', 's3', T0 + 4), true);
});

test('celular não é afetado pelo conflito de computadores', async () => {
  const kv = kvFalso();
  await registrar(kv, E, 'celular', 'C', 'c1', T0);
  await registrar(kv, E, 'computador', 'A', 's1', T0);
  await registrar(kv, E, 'computador', 'B', 's2', T0);
  assert.equal(await conferir(kv, E, 'celular', 'c1', T0 + 1), true);
});

test('mesmo navegador entra de novo sem conflito', async () => {
  const kv = kvFalso();
  await registrar(kv, E, 'computador', 'A', 's1', T0);
  assert.deepEqual(await registrar(kv, E, 'computador', 'A', 's2', T0 + 1), { ok: true });
  assert.equal(await conferir(kv, E, 'computador', 's2', T0 + 2), true);
});

test('vaga vencida conta como livre', async () => {
  const kv = kvFalso();
  await registrar(kv, E, 'computador', 'A', 's1', T0);
  assert.deepEqual(await registrar(kv, E, 'computador', 'B', 's2', T0 + H12 + 1), { ok: true });
  assert.equal(await conferir(kv, E, 'computador', 's1', T0 + H12 + 1), false);
});

test('liberar só apaga a própria sessão', async () => {
  const kv = kvFalso();
  await registrar(kv, E, 'computador', 'A', 's1', T0);
  await liberar(kv, E, 'computador', 'outra');
  assert.equal(await conferir(kv, E, 'computador', 's1', T0 + 1), true);
  await liberar(kv, E, 'computador', 's1');
  assert.deepEqual(await registrar(kv, E, 'computador', 'B', 's2', T0 + 2), { ok: true });
});

test('sem KV ou KV com falha: não bloqueia', async () => {
  assert.deepEqual(await registrar(null, E, 'computador', 'A', 's', T0), { ok: true });
  assert.equal(await conferir(null, E, 'computador', undefined, T0), true);
  assert.deepEqual(await registrar(kvQuebrado(), E, 'computador', 'A', 's', T0), { ok: true });
  assert.equal(await conferir(kvQuebrado(), E, 'computador', 's', T0), true);
  await liberar(kvQuebrado(), E, 'computador', 's');
});

test('com KV, sessão sem identificador não vale', async () => {
  assert.equal(await conferir(kvFalso(), E, 'computador', undefined, T0), false);
});

test('mensagens exatas', () => {
  assert.equal(msgConflito('computador'), 'Detectamos outro computador conectado com esta conta. Por segurança, as duas sessões foram encerradas. Entre de novo apenas no aparelho que vai usar.');
  assert.match(msgConflito('celular'), /^Detectamos outro celular conectado/);
  assert.equal(MSG_ENCERRADA, 'Sua sessão foi encerrada porque esta conta entrou em outro aparelho do mesmo tipo.');
});
```

- [ ] **Passo 2: rodar e confirmar que falha**

Rodar: `npm test 2>&1 | grep -E 'ERR_MODULE|SyntaxError|^# (pass|fail)'`
Esperado: FALHA (`lerCookie` não exportado / `aparelhos.js` não encontrado).

- [ ] **Passo 3: implementação**

`functions/_lib/sessao.js` (arquivo inteiro):

```js
const enc = new TextEncoder();
const VALIDADE_MS = 12 * 60 * 60 * 1000;
export const NOME_COOKIE = 'tm_sessao';
export const NOME_APARELHO = 'tm_aparelho';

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

export function lerCookie(cabecalho, nome) {
  const m = String(cabecalho || '').match(new RegExp('(?:^|;\\s*)' + nome + '=([^;]+)'));
  return m ? m[1] : null;
}

export async function assinar(email, segredo, agora = Date.now(), extra = {}) {
  const corpo = b64url(enc.encode(JSON.stringify({ ...extra, e: email, x: agora + VALIDADE_MS })));
  return corpo + '.' + await hmac(corpo, segredo);
}

export async function lerSessao(cabecalhoCookie, segredo, agora = Date.now()) {
  if (!segredo) return null;
  const valor = lerCookie(cabecalhoCookie, NOME_COOKIE);
  if (!valor) return null;
  const [corpo, assinatura] = valor.split('.');
  if (!corpo || !assinatura || !iguais(assinatura, await hmac(corpo, segredo))) return null;
  try {
    const dados = JSON.parse(atob(corpo.replace(/-/g, '+').replace(/_/g, '/')));
    return dados && dados.x > agora && dados.e ? dados : null;
  } catch {
    return null;
  }
}

export async function verificar(cabecalhoCookie, segredo, agora = Date.now()) {
  const dados = await lerSessao(cabecalhoCookie, segredo, agora);
  return dados ? dados.e : null;
}

export function cookieSessao(valor) {
  return `${NOME_COOKIE}=${valor}; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=${VALIDADE_MS / 1000}`;
}

export function cookieApagado() {
  return `${NOME_COOKIE}=; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=0`;
}

export const idAparelhoValido = id => /^[A-Za-z0-9-]{16,64}$/.test(String(id || ''));

export function cookieAparelho(id) {
  return `${NOME_APARELHO}=${id}; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=31536000`;
}
```

`functions/_lib/aparelhos.js`:

```js
// Vagas por conta: 1 computador + 1 celular. Um aparelho a mais do mesmo tipo encerra as duas sessões.
// Guarda só identificadores e horários, nunca conteúdo. Sem KV (ou com falha), não bloqueia.
const VALIDADE_MS = 12 * 60 * 60 * 1000;
export const MSG_ENCERRADA = 'Sua sessão foi encerrada porque esta conta entrou em outro aparelho do mesmo tipo.';
export const msgConflito = tipo => `Detectamos outro ${tipo} conectado com esta conta. Por segurança, as duas sessões foram encerradas. Entre de novo apenas no aparelho que vai usar.`;
export const normalizarTipo = v => (v === 'celular' ? 'celular' : 'computador');

const chave = email => 'sess:' + String(email).trim().toLowerCase();
async function ler(kv, email) {
  const bruto = await kv.get(chave(email));
  try { return JSON.parse(bruto) || {}; } catch { return {}; }
}
const gravar = (kv, email, reg) => kv.put(chave(email), JSON.stringify(reg), { expirationTtl: VALIDADE_MS / 1000 });

export async function registrar(kv, email, tipo, aparelhoId, sid, agora = Date.now()) {
  if (!kv) return { ok: true };
  try {
    const reg = await ler(kv, email);
    const vaga = reg[tipo];
    if (vaga && vaga.expira > agora && vaga.aparelhoId !== aparelhoId) {
      reg[tipo] = null;
      await gravar(kv, email, reg);
      return { conflito: true };
    }
    reg[tipo] = { sid, aparelhoId, expira: agora + VALIDADE_MS };
    await gravar(kv, email, reg);
    return { ok: true };
  } catch {
    console.log('kv: falha');
    return { ok: true };
  }
}

export async function conferir(kv, email, tipo, sid, agora = Date.now()) {
  if (!kv) return true;
  if (!sid) return false;
  try {
    const vaga = (await ler(kv, email))[tipo];
    return Boolean(vaga && vaga.sid === sid && vaga.expira > agora);
  } catch {
    console.log('kv: falha');
    return true;
  }
}

export async function liberar(kv, email, tipo, sid) {
  if (!kv) return;
  try {
    const reg = await ler(kv, email);
    if (reg[tipo] && reg[tipo].sid === sid) {
      reg[tipo] = null;
      await gravar(kv, email, reg);
    }
  } catch {
    console.log('kv: falha');
  }
}
```

- [ ] **Passo 4: rodar e confirmar que passa**

Rodar: `npm test 2>&1 | grep -E '^# (pass|fail)'`
Esperado: `# pass 68`, `# fail 0`.

- [ ] **Passo 5: commitar**

```bash
git add functions/_lib/sessao.js functions/_lib/aparelhos.js testes/unit/sessao.test.mjs testes/unit/aparelhos.test.mjs
git commit -m "feat: sessão com identificador e vagas de computador e celular"
```

---

### Tarefa 7: servidor usa as vagas (login, logout, IA e `/api/sessao`)

**Arquivos:**
- Criar: `functions/_lib/acesso.js`, `functions/api/sessao.js`, `testes/unit/fluxo-aparelhos.test.mjs`
- Modificar: `functions/api/login.js` (arquivo inteiro), `functions/api/logout.js` (arquivo inteiro), `functions/api/ia.js:1-2` e `:11`

**Interfaces:**
- Consome: Tarefas 5 e 6.
- Entrega:
  - `conferirAcesso(request, env) -> Promise<{sessao: object} | {status: 401, erro: string}>`
  - `POST /api/login` corpo `{email, senha, aparelho?: 'computador'|'celular'}` → 200 + cookies `tm_sessao` e `tm_aparelho`; 409 `{erro: msgConflito(tipo)}` + `tm_sessao` apagado; 401; 429
  - `GET /api/sessao` → 200 `{ok: true}` ou 401 `{erro}`
  - `POST /api/logout` libera a vaga da própria sessão

- [ ] **Passo 1: escrever o teste que falha**

`testes/unit/fluxo-aparelhos.test.mjs`:

```js
import test from 'node:test';
import assert from 'node:assert/strict';
import { onRequestPost as login } from '../../functions/api/login.js';
import { onRequestPost as logout } from '../../functions/api/logout.js';
import { onRequestPost as ia } from '../../functions/api/ia.js';
import { onRequestGet as sessao } from '../../functions/api/sessao.js';
import { msgConflito, MSG_ENCERRADA } from '../../functions/_lib/aparelhos.js';
import { kvFalso } from './kv-falso.mjs';

const novoEnv = () => ({ EMAIL_ACESSO: 'dr@teste.local', SENHA_ACESSO: 'certa', SEGREDO_COOKIE: 'seg', ESPERA_ERRO_MS: '0', DEEPSEEK_API_KEY: 'k', DEEPSEEK_URL: 'http://falso', TONYMED_KV: kvFalso() });
const fetchFn = async () => new Response('data: [DONE]\n\n', { status: 200 });
const cookiesDe = r => r.headers.getSetCookie().map(c => c.split(';')[0]).filter(c => !c.endsWith('=')).join('; ');

async function entrar(env, { aparelho = 'computador', cookie } = {}) {
  const headers = { 'Content-Type': 'application/json', 'CF-Connecting-IP': '9.9.9.9' };
  if (cookie) headers.Cookie = cookie;
  const r = await login({ request: new Request('http://x/api/login', { method: 'POST', headers, body: JSON.stringify({ email: 'dr@teste.local', senha: 'certa', aparelho }) }), env });
  return { r, cookie: cookiesDe(r) };
}
const status = async (env, cookie) => (await sessao({ request: new Request('http://x/api/sessao', { headers: { Cookie: cookie } }), env })).status;
const chamarIa = (env, cookie) => ia({ request: new Request('http://x/api/ia', { method: 'POST', headers: { 'Content-Type': 'application/json', Cookie: cookie }, body: JSON.stringify({ modo: 'texto', prompt: 'x' }) }), env, fetchFn, pausaMs: 0 });

test('login entrega cookie de sessão e de aparelho; sessão vale', async () => {
  const env = novoEnv();
  const { r, cookie } = await entrar(env);
  assert.equal(r.status, 200);
  assert.ok(cookie.includes('tm_sessao=') && cookie.includes('tm_aparelho='));
  assert.equal(await status(env, cookie), 200);
  assert.equal((await chamarIa(env, cookie)).status, 200);
});

test('segundo computador: 409 e o primeiro cai em /api/sessao e /api/ia', async () => {
  const env = novoEnv();
  const a = await entrar(env);
  const b = await entrar(env);
  assert.equal(b.r.status, 409);
  assert.equal((await b.r.json()).erro, msgConflito('computador'));
  const s = await sessao({ request: new Request('http://x/api/sessao', { headers: { Cookie: a.cookie } }), env });
  assert.equal(s.status, 401);
  assert.equal((await s.json()).erro, MSG_ENCERRADA);
  const i = await chamarIa(env, a.cookie);
  assert.equal(i.status, 401);
  assert.equal((await i.json()).erro, MSG_ENCERRADA);
  const b2 = await entrar(env, { cookie: b.cookie });
  assert.equal(b2.r.status, 200);
});

test('mesmo navegador entra de novo sem derrubar', async () => {
  const env = novoEnv();
  const a = await entrar(env);
  const a2 = await entrar(env, { cookie: a.cookie });
  assert.equal(a2.r.status, 200);
  assert.equal(await status(env, a2.cookie), 200);
});

test('celular e computador ao mesmo tempo', async () => {
  const env = novoEnv();
  const pc = await entrar(env);
  const cel = await entrar(env, { aparelho: 'celular' });
  assert.equal(cel.r.status, 200);
  assert.equal(await status(env, pc.cookie), 200);
  assert.equal(await status(env, cel.cookie), 200);
});

test('sair libera a vaga', async () => {
  const env = novoEnv();
  const a = await entrar(env);
  await logout({ request: new Request('http://x/api/logout', { method: 'POST', headers: { Cookie: a.cookie } }), env });
  assert.equal((await entrar(env)).r.status, 200);
});

test('sem cookie: /api/sessao 401 com sessão expirada', async () => {
  const r = await sessao({ request: new Request('http://x/api/sessao'), env: novoEnv() });
  assert.equal(r.status, 401);
  assert.equal((await r.json()).erro, 'Sua sessão expirou, entre de novo.');
});
```

- [ ] **Passo 2: rodar e confirmar que falha**

Rodar: `npm test 2>&1 | grep -E 'ERR_MODULE|^# (pass|fail)'`
Esperado: FALHA com `ERR_MODULE_NOT_FOUND` para `functions/api/sessao.js`.

- [ ] **Passo 3: implementação**

`functions/_lib/acesso.js`:

```js
import { lerSessao } from './sessao.js';
import { conferir, MSG_ENCERRADA } from './aparelhos.js';

// Sessão assinada e ainda dona da vaga do seu tipo de aparelho.
export async function conferirAcesso(request, env) {
  const s = await lerSessao(request.headers.get('Cookie'), env.SEGREDO_COOKIE);
  if (!s) return { status: 401, erro: 'Sua sessão expirou, entre de novo.' };
  if (!await conferir(env.TONYMED_KV || null, s.e, s.t, s.sid)) return { status: 401, erro: MSG_ENCERRADA };
  return { sessao: s };
}
```

`functions/api/sessao.js`:

```js
import { conferirAcesso } from '../_lib/acesso.js';

export async function onRequestGet({ request, env }) {
  const a = await conferirAcesso(request, env);
  const headers = { 'Cache-Control': 'no-store' };
  if (a.erro) return Response.json({ erro: a.erro }, { status: a.status, headers });
  return Response.json({ ok: true }, { headers });
}
```

`functions/api/login.js` (arquivo inteiro):

```js
import { assinar, cookieSessao, cookieApagado, cookieAparelho, iguais, lerCookie, NOME_APARELHO, idAparelhoValido } from '../_lib/sessao.js';
import { chaveIp, bloqueado, registrarErro, limparErros, MSG_TENTATIVAS } from '../_lib/tentativas.js';
import { registrar, normalizarTipo, msgConflito } from '../_lib/aparelhos.js';

const esperar = ms => new Promise(ok => setTimeout(ok, ms));
function responder(corpo, status, cookies = []) {
  const headers = new Headers({ 'Content-Type': 'application/json' });
  for (const c of cookies) headers.append('Set-Cookie', c);
  return new Response(JSON.stringify(corpo), { status, headers });
}

export async function onRequestPost({ request, env }) {
  const kv = env.TONYMED_KV || null;
  const chave = await chaveIp(request.headers.get('CF-Connecting-IP') || 'local', env.SEGREDO_COOKIE);
  if (await bloqueado(kv, chave)) return responder({ erro: MSG_TENTATIVAS }, 429);

  let dados = null;
  try { dados = await request.json(); } catch { dados = null; }
  dados = dados || {};
  const email = String(dados.email || '').trim().toLowerCase();
  const senha = String(dados.senha || '');
  const configurado = Boolean(env.EMAIL_ACESSO && env.SENHA_ACESSO && env.SEGREDO_COOKIE);
  const emailOk = configurado && iguais(email, String(env.EMAIL_ACESSO).trim().toLowerCase());
  const senhaOk = configurado && iguais(senha, String(env.SENHA_ACESSO));
  if (!emailOk || !senhaOk) {
    await registrarErro(kv, chave);
    await esperar(Number(env.ESPERA_ERRO_MS ?? 1000));
    return responder({ erro: 'E-mail ou senha incorretos.' }, 401);
  }
  await limparErros(kv, chave);

  const tipo = normalizarTipo(dados.aparelho);
  const doCookie = lerCookie(request.headers.get('Cookie'), NOME_APARELHO);
  const aparelhoId = idAparelhoValido(doCookie) ? doCookie : crypto.randomUUID();
  const sid = crypto.randomUUID();
  const vaga = await registrar(kv, email, tipo, aparelhoId, sid);
  if (vaga.conflito) return responder({ erro: msgConflito(tipo) }, 409, [cookieApagado(), cookieAparelho(aparelhoId)]);

  const valor = await assinar(email, env.SEGREDO_COOKIE, Date.now(), { sid, t: tipo });
  return responder({ ok: true }, 200, [cookieSessao(valor), cookieAparelho(aparelhoId)]);
}
```

`functions/api/logout.js` (arquivo inteiro):

```js
import { cookieApagado, lerSessao } from '../_lib/sessao.js';
import { liberar } from '../_lib/aparelhos.js';

export async function onRequestPost({ request, env } = {}) {
  if (request && env) {
    const s = await lerSessao(request.headers.get('Cookie'), env.SEGREDO_COOKIE);
    if (s) await liberar(env.TONYMED_KV || null, s.e, s.t, s.sid);
  }
  return Response.json({ ok: true }, { headers: { 'Set-Cookie': cookieApagado() } });
}
```

Em `functions/api/ia.js`, trocar:

```js
import { verificar } from '../_lib/sessao.js';
```

por:

```js
import { conferirAcesso } from '../_lib/acesso.js';
```

e trocar:

```js
  if (!await verificar(request.headers.get('Cookie'), env.SEGREDO_COOKIE)) return erro(401, 'Sua sessão expirou, entre de novo.');
```

por:

```js
  const acesso = await conferirAcesso(request, env);
  if (acesso.erro) return erro(acesso.status, acesso.erro);
```

- [ ] **Passo 4: rodar e confirmar que passa**

Rodar: `npm test 2>&1 | grep -E '^# (pass|fail)'`
Esperado: `# pass 74`, `# fail 0` (os testes antigos de `login`, `logout` e `ia` continuam passando).

- [ ] **Passo 5: commitar**

```bash
git add functions/_lib/acesso.js functions/api/sessao.js functions/api/login.js functions/api/logout.js functions/api/ia.js testes/unit/fluxo-aparelhos.test.mjs
git commit -m "feat: login, IA e /api/sessao respeitam 1 computador + 1 celular"
```

---

### Tarefa 8: navegador — aparelho no login, mensagens, vigia da sessão e regras

**Arquivos:**
- Modificar: `site/app.js` (bloco do login linhas 778-799, bloco `sair` linhas 844-850), `site/adaptador.js:74`, `site/index.html` (aviso da tela de acesso e regra "Atenção"), `package.json` (`dev`), `testes/e2e.mjs` (KV isolado, passo 7b e passo 10)

**Interfaces:**
- Consome: `POST /api/login` com `aparelho`, `GET /api/sessao`, mensagens da Tarefa 7.
- Entrega: `window.tonymedSessaoExpirou(mensagem?: string)` limpa a tela e volta ao acesso; `window.TONYMED_INTERVALO_SESSAO` (ms, só teste).

- [ ] **Passo 1: escrever o teste que falha (e2e)**

Em `testes/e2e.mjs`:

Trocar o import:

```js
import fs from 'node:fs';
```

por:

```js
import fs from 'node:fs';
import os from 'node:os';
```

Trocar:

```js
const args = ['wrangler', 'pages', 'dev', '--ip', '127.0.0.1', '--port', String(PORTA_SITE), ...Object.entries(vars).flatMap(([k, v]) => ['--binding', `${k}=${v}`])];
```

por:

```js
const PERSISTIR = fs.mkdtempSync(path.join(os.tmpdir(), 'tonymed-e2e-'));
const args = ['wrangler', 'pages', 'dev', '--ip', '127.0.0.1', '--port', String(PORTA_SITE), '--kv', 'TONYMED_KV', '--persist-to', PERSISTIR, ...Object.entries(vars).flatMap(([k, v]) => ['--binding', `${k}=${v}`])];
```

Logo depois de `console.log('ok: cadastro grátis bloqueado');`, acrescentar:

```js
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
```

Logo antes de `assert.deepEqual(erros, []);` (depois do passo 9 da Tarefa 4), acrescentar:

```js
  // 10. Limite de tentativas: 5 senhas erradas bloqueiam o login (fica por último: bloqueia este IP por 15 min)
  for (let i = 0; i < 5; i++) {
    const r = await ctx.request.post(`${SITE}/api/login`, { data: { email: EMAIL, senha: 'errada-' + i } });
    assert.equal(r.status(), 401);
  }
  await pg.goto(SITE + '/');
  await entrar(pg, SENHA);
  await pg.waitForFunction(() => document.getElementById('ac-erro').textContent === 'Muitas tentativas. Aguarde 15 minutos e tente de novo.');
  console.log('ok: login bloqueado após 5 senhas erradas');
```

- [ ] **Passo 2: rodar e confirmar que falha**

Rodar: `npm run test:e2e 2>&1 | grep -E '^(ok:|E2E)'`
Esperado: `E2E FALHOU` no passo 7b (o texto da regra ainda não existe).

- [ ] **Passo 3: textos de limite no `index.html`**

Em `site/index.html`, trocar:

```html
<p>Acessos simultâneos além desses dispositivos serão deslogados automaticamente e você <span class="mark">perderá todos os dados inseridos.</span></p>
```

por:

```html
<p>Até 1 computador e 1 celular por conta ao mesmo tempo. Um acesso a mais encerra as sessões do mesmo tipo. Saia sempre ao terminar, principalmente em computadores do hospital. <span class="mark">O que não foi baixado some da tela.</span></p>
```

Trocar:

```html
<p class="nota" style="text-align:center"><b>Protótipo:</b> o login ainda não confere conta, plano nem limite de dispositivos.</p>
```

por:

```html
<p class="nota" style="text-align:center">Use no máximo 1 computador e 1 celular. Um terceiro acesso encerra as sessões.</p>
```

- [ ] **Passo 4: adaptador repassa a mensagem**

Em `site/adaptador.js`, trocar:

```js
        if (r.status === 401 && typeof g.tonymedSessaoExpirou === 'function') g.tonymedSessaoExpirou();
```

por:

```js
        if (r.status === 401 && typeof g.tonymedSessaoExpirou === 'function') g.tonymedSessaoExpirou(mensagem);
```

- [ ] **Passo 5: login com aparelho, mensagens do servidor e vigia (`app.js`)**

Em `site/app.js`, trocar o bloco inteiro:

```js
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

por:

```js
    if (window.TONYMED_SERVIDOR) {
      out.textContent = 'Entrando...';
      let r = null, j = {};
      try { r = await fetch('/api/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email: em, senha: se, aparelho: tipoAparelho() }) }); } catch (er) { r = null; }
      if (r) { try { j = await r.json(); } catch (er) { j = {}; } }
      if (!r || !r.ok) { out.textContent = r ? (j.erro || 'E-mail ou senha incorretos.') : 'Sem conexão com o servidor.'; return; }
      iniciarVigia();
    }
    out.textContent = ''; $('ac-senha').value = ''; logado = true;
    ir(regrasOk ? 'hub' : 'regras');
  });

  // celular/tablet ou computador (o servidor aceita 1 de cada por conta)
  function tipoAparelho() {
    const ua = navigator.userAgent || '';
    const soToque = window.matchMedia && matchMedia('(pointer: coarse)').matches && !matchMedia('(any-pointer: fine)').matches;
    const movel = (navigator.userAgentData && navigator.userAgentData.mobile) || /Android|iPhone|iPad|iPod|Mobile/i.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1) || soToque;
    return movel ? 'celular' : 'computador';
  }

  // confere a sessão a cada 60 s e ao voltar para a aba; se outro aparelho a encerrou, limpa a tela
  let vigia = null;
  async function conferirSessao() {
    if (!window.TONYMED_SERVIDOR || !logado) return;
    let r = null;
    try { r = await fetch('/api/sessao', { credentials: 'same-origin', cache: 'no-store' }); } catch (e) { return; }
    if (r.status !== 401) return;
    let j = {};
    try { j = await r.json(); } catch (e) { j = {}; }
    window.tonymedSessaoExpirou(j.erro);
  }
  function iniciarVigia() { pararVigia(); vigia = setInterval(conferirSessao, window.TONYMED_INTERVALO_SESSAO || 60000); }
  function pararVigia() { clearInterval(vigia); vigia = null; }
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') conferirSessao(); });

  // apaga da memória e da tela tudo o que foi digitado, gerado ou anexado
  function limparTudo() {
    descartar(); consulta.value = ''; anterior = ''; limparPedido(); limparDocs(); $('cond-box').hidden = true; msg('Pronto.');
    $('ac-email').value = ''; $('ac-senha').value = ''; logado = false; trLimpar();
    $('med-nome').value = ''; $('med-cns').value = ''; $('med-crm').value = '';
  }

  // chamada pelo adaptador (401 na IA) e pela vigia (401 em /api/sessao)
  window.tonymedSessaoExpirou = mensagem => {
    pararVigia();
    limparTudo();
    $('ac-erro').textContent = mensagem || 'Sua sessão expirou, entre de novo.';
    ir('acesso');
  };
```

Trocar o bloco do Sair:

```js
  $('sair').addEventListener('click', () => {
    if (window.TONYMED_SERVIDOR) fetch('/api/logout', { method: 'POST' }).catch(() => {});
    descartar(); consulta.value = ''; anterior = ''; limparPedido(); limparDocs(); $('cond-box').hidden = true; msg('Pronto.');
    $('ac-email').value = ''; $('ac-senha').value = ''; logado = false; trLimpar();
    $('med-nome').value = ''; $('med-cns').value = ''; $('med-crm').value = ''; ir('inicio');
  });
```

por:

```js
  $('sair').addEventListener('click', () => {
    if (window.TONYMED_SERVIDOR) fetch('/api/logout', { method: 'POST' }).catch(() => {});
    pararVigia();
    limparTudo();
    ir('inicio');
  });
```

- [ ] **Passo 6: `npm run dev` com KV local**

Em `package.json`, trocar:

```json
    "dev": "wrangler pages dev",
```

por:

```json
    "dev": "wrangler pages dev --kv TONYMED_KV",
```

- [ ] **Passo 7: rodar e confirmar que passa**

Rodar: `npm test 2>&1 | grep -E '^# (pass|fail)'; npm run test:e2e 2>&1 | grep -E '^(ok:|E2E)'`
Esperado: `# pass 74`, `# fail 0`; as linhas `ok: segundo computador encerra as sessões e limpa a tela`, `ok: login bloqueado após 5 senhas erradas` e `E2E: TUDO OK`.

- [ ] **Passo 8: commitar**

```bash
git add site/app.js site/adaptador.js site/index.html package.json testes/e2e.mjs
git commit -m "feat: tela respeita o limite de aparelhos e limpa sozinha quando a sessão cai"
```

---

### Tarefa 9: teste dos PDFs de receita, exames e rascunho

**Arquivos:**
- Criar: `testes/docs6.json`
- Modificar: `testes/e2e.mjs` (IA falsa devolve `docs3` + `docs6`; passo 4 baixa e abre todos)

**Interfaces:**
- Consome: `preencherMedico` (Tarefa 2), `pdf-lib` em `node_modules`.
- Entrega: e2e cobre receita simples com 2 vias, pedido de exames e rascunho (jsPDF).

- [ ] **Passo 1: escrever o teste que falha**

`testes/docs6.json`:

```json
[
  {"modelo":"receita","arquivo":"receita-simples.pdf","paciente":"PACIENTE FICTICIO","vias":1,"indicacao":"","grupos":[
    {"via":"USO ORAL","itens":[{"nome":"LOSARTANA 50MG","duracao":"CONTÍNUO","orientacao":"TOMAR 01 COMPRIMIDO DE 12/12 HORAS."}]},
    {"via":"USO INTRAMUSCULAR","itens":[{"nome":"PENICILINA BENZATINA 1.200.000UI","duracao":"01 AMPOLA","orientacao":"APLICAR 01 AMPOLA POR VIA INTRAMUSCULAR EM DOSE ÚNICA."}]}
  ]},
  {"modelo":"exames","arquivo":"exames-sangue.pdf","paciente":"PACIENTE FICTICIO","nascimento":"01/01/1970","sexo":"M","mae":"MAE FICTICIA","prontuario":"0000","setor":"CLINICA MEDICA","leito":"1","aghux":"","inicio":1,"exames":["HEMOGRAMA COMPLETO","CREATININA"],"indicacao":"Investigação (R53)"},
  {"modelo":"declaracao","titulo":"Declaração fictícia","arquivo":"declaracao.pdf","linhas":["Declaração de teste com dados fictícios."]}
]
```

Em `testes/e2e.mjs`, trocar:

```js
const docs = JSON.parse(fs.readFileSync(path.join(RAIZ, 'testes', 'docs3.json'), 'utf8'));
```

por:

```js
const { PDFDocument } = PDFLib;
const lerDocs = f => JSON.parse(fs.readFileSync(path.join(RAIZ, 'testes', f), 'utf8'));
const docs = [...lerDocs('docs3.json'), ...lerDocs('docs6.json')];
const PAGINAS = { receita: 2 };
```

E no topo do arquivo, logo depois de `import { chromium } from 'playwright';`, acrescentar (o pdf-lib é CommonJS, por isso o import padrão):

```js
import PDFLib from 'pdf-lib';
```

Trocar:

```js
  const [download] = await Promise.all([pg.waitForEvent('download'), pg.locator('#docs .doc button').first().click()]);
  assert.match(download.suggestedFilename(), /\.pdf$/);
  console.log('ok: documentos gerados e PDF baixado');
```

por:

```js
  for (let i = 0; i < docs.length; i++) {
    const [download] = await Promise.all([pg.waitForEvent('download'), pg.locator('#docs .doc button').nth(i).click()]);
    assert.match(download.suggestedFilename(), /\.pdf$/);
    const pdf = await PDFDocument.load(fs.readFileSync(await download.path()));
    assert.equal(pdf.getPageCount(), PAGINAS[docs[i].modelo] || 1, docs[i].modelo);
  }
  console.log('ok: documentos gerados e os ' + docs.length + ' PDFs abrem (receita com 2 vias = 2 páginas)');
```

- [ ] **Passo 2: rodar e confirmar o resultado**

Rodar: `npm run test:e2e 2>&1 | grep -E '^(ok:|E2E)'`
Esperado: `ok: documentos gerados e os 6 PDFs abrem (receita com 2 vias = 2 páginas)` e `E2E: TUDO OK`. Este teste cobre código que já existe; se falhar, é bug real: **parar e mostrar ao Dr. Anthony** (não ajustar o número esperado para passar).

- [ ] **Passo 3: commitar**

```bash
git add testes/docs6.json testes/e2e.mjs
git commit -m "test: receita com 2 vias, pedido de exames e rascunho no e2e"
```

---

### Tarefa 10: documentação e passo do KV na publicação

**Arquivos:**
- Criar: `CHANGELOG.md`
- Modificar: `LEIA-ME.md`, `CLAUDE.md` (seção A item de login, seção B), `docs/planos/2026-12-05-tonymed-site-proprio.md` (Tarefa 9)

**Interfaces:**
- Consome: tudo acima.
- Entrega: documentação que bate com o código.

- [ ] **Passo 1: `CHANGELOG.md`**

```markdown
# Mudanças

## 1.1 (desenvolvimento) — Plano A: segurança
- Nome, CNS e CRM do médico saíram do código: o painel começa vazio e é obrigatório para gerar documentos.
- LME, atestado, CCIH e receita especial passam a usar o médico do painel (antes saíam com um médico fixo).
- Prompt mestre não cita mais um médico fixo.
- pdf-lib, jsPDF e pdf.js servidos pelo próprio site (`site/vendor/`); pdf.js com `isEvalSupported: false` (CVE-2024-4367).
- Cabeçalhos de segurança em `site/_headers` (CSP, sem iframe, sem referrer).
- Login bloqueia 15 minutos após 5 senhas erradas.
- Até 1 computador e 1 celular por conta; um aparelho a mais encerra as sessões do mesmo tipo; a tela derrubada se limpa sozinha.
- Testes novos: privacidade, motor igual ao pipeline, médico nos PDFs, tentativas, aparelhos, receita/exames/rascunho no e2e.
```

- [ ] **Passo 2: `LEIA-ME.md`**

Trocar a linha:

```markdown
- O `app.js` publicado contém o CRM e o CNS do médico, dentro do prompt e do botão Sair. Avaliar antes de publicar.
```

por:

```markdown
- Nome, CNS e CRM do médico não ficam no código: são digitados no painel "Médico solicitante" e somem ao sair.
- Até 1 computador e 1 celular por conta ao mesmo tempo; um aparelho a mais encerra as sessões do mesmo tipo.
```

Depois da seção "Como rodar no PC (Windows, ...)", acrescentar:

````markdown
## Como rodar no Mac

Node.js fica em `~/.local/node` (sem administrador). Em cada terminal novo:

```bash
export PATH=~/.local/node/bin:$PATH
```

Depois, os mesmos comandos: `npm install`, `npx playwright install chromium`, `node testes/ia-falsa.mjs` e, em outro terminal, `npx wrangler pages dev --kv TONYMED_KV --ip 127.0.0.1 --port 8788`.
````

Na seção "Testes", trocar `Testes unitários (esperado: 42 aprovados).` por `Testes unitários (esperado: 74 aprovados).` e `Motor de PDF (esperado: os 12 modelos com \`ok\`).` por `Motor de PDF (esperado: nenhuma linha \`ERRO\`; 4 linhas \`medico ... ok\`).`; trocar `(esperado: \`E2E: TUDO OK\`; precisa de internet para baixar pdf-lib/pdf.js do cdnjs)` por `(esperado: \`E2E: TUDO OK\`; não precisa mais de internet)`.

- [ ] **Passo 3: `CLAUDE.md`**

Na seção B, trocar a linha que começa com `` - `testes/`: `` por:

```markdown
- `testes/`: `npm test` (unitários), `npm run test:motor` (motor de PDF, tema e médico nos PDFs), `npm run test:e2e` (site local com DeepSeek falsa, KV local isolado e Playwright; sem internet). Os testes Python antigos ficam como referência.
- `site/vendor/`: pdf-lib, jsPDF e pdf.js locais (`npm run vendor` recopia e confere com o cdnjs). `site/_headers`: cabeçalhos de segurança.
- KV `TONYMED_KV`: limite de tentativas de login e vagas de aparelho (1 computador + 1 celular). Local: `--kv TONYMED_KV`. Guarda só hash do IP com contador e ids de sessão/aparelho com horário; nunca conteúdo clínico.
- `functions/_lib/tentativas.js`, `_lib/aparelhos.js`, `_lib/acesso.js` e `functions/api/sessao.js` (`GET /api/sessao`, usado pela conferência de 60 s da tela).
```

Na seção A, no item "Painel Médico solicitante", acrescentar no fim: ` Começa vazio; nenhum dado do médico fica no código (nem nos modelos de PDF, que usam {MED_NOME}, {MED_CRM}, {MED_CRM_NUM}, {MED_CNS}).`

- [ ] **Passo 4: passo do KV na Tarefa 9 da Peça 1**

Em `docs/planos/2026-12-05-tonymed-site-proprio.md`, logo antes de `- [ ] **Passo 3: gerar o segredo do cookie (Dr. Anthony)**`, acrescentar:

````markdown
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
````

- [ ] **Passo 5: rodar tudo**

Rodar: `npm test 2>&1 | grep -E '^# (pass|fail)'; npm run test:motor | grep -cE 'ERRO'; npm run test:e2e 2>&1 | grep -E '^(ok:|E2E)'`
Esperado: `# pass 74`, `# fail 0`; `0`; todas as linhas `ok:` e `E2E: TUDO OK`.

- [ ] **Passo 6: commitar**

```bash
git add CHANGELOG.md LEIA-ME.md CLAUDE.md docs/planos/2026-12-05-tonymed-site-proprio.md
git commit -m "docs: segurança 1.1, Mac, KV e changelog"
```

---

## Fechamento

Mostrar ao Dr. Anthony a saída dos três testes e `git log --oneline peca1-site-proprio..visual-e-seguranca`. Oferecer: seguir para o Plano B (visual) neste branch, ou parar aqui. Não juntar na `main` nem publicar sem o sim dele.

## Cobertura do spec

| Requisito (spec) | Tarefa |
|---|---|
| 4.1 CNS/CRM fora do código, médico obrigatório, testes com médico fictício | 2 |
| 4.1b Médico fixo nos PDFs e no prompt | 3 |
| 4.2 Bibliotecas locais, SHA-256 contra cdnjs, CVE-2024-4367 | 1 |
| 4.3 `_headers` (CSP com `unsafe-inline` em estilos até o Plano B) | 4 |
| 4.4 Limite de tentativas (KV, hash do IP, 5 erros, 15 min, sem KV desligado) | 5 |
| 4.5 Limite de aparelhos (tipo, cookie de aparelho, vagas, 409, 401, vaga vencida livre, logout, vigia 60 s, limpeza, regra, sem KV desligado) | 6, 7, 8 |
| 5 Erros novos (429, 409, 401 encerrada, KV fora, médico vazio) | 2, 5, 6, 7 |
| 6.1 Unitários novos | 1, 2, 3, 5, 6, 7 |
| 6.2 Motor com receita/exames/pedido | 3 (pedido via `docs3`), 9 (receita/exames no e2e, pois ficam fora do motor) |
| 6.3 e2e (KV isolado, aparelhos, tentativas, cabeçalhos, sem scripts de fora, sem CSP no console) | 4, 8, 9 |
| 7 Branch, docs, passo do KV na Tarefa 9 | 0, 10 |
| Seções 2 e 3 (visual), CSP de estilos rígida, regra 7 na grade 2×3, capturas 3 larguras | **Plano B** |
