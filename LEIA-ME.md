# TonyMED: pacote completo (05/12/2026)

Agente de tarefas médicas: o médico cola a evolução com a conduta, a IA devolve JSON e o site preenche os PDFs-modelo do serviço (HC-UFG, Reumatologia, transcrição de exames). Funciona de dois jeitos:

1. **Artefato do Claude** (original): https://claude.ai/artifact/9RknTAiUzcA2Hq3FUxmwQi. Usa a IA do Claude e o login é simulado.
2. **Site próprio** (Peça 1, nova): Cloudflare Pages com IA da DeepSeek e login real. Está pronto e testado no PC, mas **ainda não foi publicado**.

## O que tem neste pacote

| Pasta/arquivo | Conteúdo |
|---|---|
| `site/` | O site: `index.html`, `style.css`, `app.js` (lógica e prompts), `modelos.js`, `adaptador.js` (liga o site ao servidor fora do Claude), `assets/` (logos), `templates/` (os 12 PDFs-modelo em branco) |
| `functions/` | Servidor (Cloudflare Pages Functions): `api/login.js`, `api/logout.js`, `api/ia.js`, `_lib/sessao.js`, `_lib/deepseek.js` |
| `testes/` | `unit/` (42 testes), `e2e.mjs` (site completo no navegador), `ia-falsa.mjs` (IA simulada), `run.js` e `tema_test.js` (motor de PDF), `docs*.json` (documentos de teste), testes Python antigos |
| `referencias/` | `PROMPT_MESTRE.md`, `comandos_e_prompts/` (prompts do agente de condutas e da transcrição, comandos e regras), `exemplos_preenchidos_ficticios/` (PDFs de exemplo HC e Reumatologia), `historico/` (histórico do projeto e imagens originais enviadas) |
| `pipeline/` | Fontes que geram o `index.html` único do artefato do Claude (motor `engine.js`, coordenadas `specs.json`, tema da Reumatologia `tema.js`, logos `.b64`) |
| `docs/specs/` | Design aprovado da Peça 1 |
| `docs/planos/` | Plano de implementação da Peça 1 (tarefas 0 a 9) |
| `CLAUDE.md` | Especificação completa do sistema (regras dos documentos, códigos SIGTAP, privacidade, pendências) |
| `.dev.vars` | Variáveis **só para rodar no PC**: login de teste e IA simulada. Não vai para a nuvem |
| `wrangler.toml`, `package.json`, `package-lock.json` | Configuração do projeto |
| `.git/` | Histórico de versões (branch `main` = estado original; branch `peca1-site-proprio` = site próprio) |

A pasta `node_modules/` (programas baixados, cerca de 300 MB) **não** vai no pacote. Ela se recria com `npm install`.

## Acesso e login

- **Site local (teste no PC):** http://127.0.0.1:8788. O e-mail e a senha de teste estão em `.dev.vars` (`EMAIL_ACESSO` e `SENHA_ACESSO`).
- **Site publicado (futuro):** o e-mail, a senha, a chave da DeepSeek e o segredo do cookie ficam como segredos no painel da Cloudflare. Nunca vão para arquivo.
- **Artefato do Claude:** qualquer e-mail e senha entram (login simulado).
- **Médico solicitante padrão:** preenchido na tela (nome, CNS, CRM). Usado em APAC, LME, AIH, referência etc.

## Como rodar no PC (Windows, PowerShell, dentro desta pasta)

Pré-requisitos: Node.js LTS e Git (`winget install OpenJS.NodeJS.LTS` e `winget install Git.Git`).

```powershell
npm install
npx playwright install chromium
```

Rodar com IA simulada (dois terminais):

```powershell
node testes/ia-falsa.mjs
```

```powershell
npx wrangler pages dev --ip 127.0.0.1 --port 8788
```

Abrir http://127.0.0.1:8788.

Para usar a **DeepSeek real** no PC: em `.dev.vars`, apagar a linha `DEEPSEEK_URL` e trocar `DEEPSEEK_API_KEY` pela sua chave. Usar só dados fictícios.

## Como rodar no Mac

Node.js fica em `~/.local/node` (sem administrador). Em cada terminal novo:

```bash
export PATH=~/.local/node/bin:$PATH
```

Depois, os mesmos comandos: `npm install`, `npx playwright install chromium`, `node testes/ia-falsa.mjs` e, em outro terminal, `npx wrangler pages dev --kv TONYMED_KV --ip 127.0.0.1 --port 8788`.

## Testes

```powershell
npm test
```
Testes unitários (esperado: 74 aprovados).

```powershell
npm run test:motor
```
Motor de PDF (esperado: nenhuma linha `ERRO`; 4 linhas `medico ... ok`).

```powershell
npm run test:e2e
```
Site completo no navegador (esperado: `E2E: TUDO OK`; não precisa mais de internet).

## Publicar na Vercel

O `vercel.json` publica só a pasta `site/`; as rotas `api/*.mjs` repassam para o mesmo código de `functions/`.

No painel da Vercel (projeto ligado ao repositório no GitHub):

1. **Settings → Build and Deployment**: Framework Preset **Other**; Root Directory **vazio**; deixar Install/Build/Output como estão (o `vercel.json` manda).
2. **Settings → Environments → Production → Branch Tracking**: `visual-e-seguranca` (ou juntar esse branch na `main`). Nunca publicar a `main` antiga.
3. **Settings → Environment Variables** (Production): `EMAIL_ACESSO`, `SENHA_ACESSO`, `SEGREDO_COOKIE` (texto longo e aleatório), `DEEPSEEK_API_KEY`. Opcional: `MODELO_IA` (padrão `deepseek-flash`).
4. **Storage → Upstash (Redis) → Create** e ligar ao projeto: cria `KV_REST_API_URL` e `KV_REST_API_TOKEN`. Sem isso o site funciona, mas sem limite de senhas e de aparelhos.
5. **Deployments → Redeploy**. Conferir: a página abre no endereço principal, `/CLAUDE.md` dá 404 e `/api/sessao` responde 401 sem login.

Teste local no formato da Vercel: `npm run test:e2e:vercel`.

## Publicar na Cloudflare (Tarefa 9 do plano, ainda pendente)

Ver `docs/planos/2026-12-05-tonymed-site-proprio.md`, Tarefa 9. Em resumo: conta Cloudflare → `npx wrangler login` → `npx wrangler pages project create tonymed --production-branch main` → cadastrar os segredos no painel → `npx wrangler pages deploy --branch previa` → testar → `npx wrangler pages deploy --branch main`.

## Comandos do agente (dentro do site)

- Só o texto depois de `#CONDUTA`, `-CONDUTA`, `CONDUTA:`, `#CD` ou `CD:` gera tarefas. O que vem antes é só contexto.
- `/apagar` apaga o texto (recuperável por 10 min), `/recuperar` traz de volta, `/ajustar [instrução]` corrige os documentos.
- `Ctrl+Enter` = Realizar tarefas.
- Transcrição: anexar fotos ou PDFs (até 20 arquivos; PDFs até 12 páginas). Saída no formato "EXAMES DESTA INTERNAÇÃO".

## Documentos integrados (PDF no modelo do serviço)

Receita simples, receita especial, pedido de exames, pedido simples, APAC, LME, AIH, referência/contrarreferência, atestado, relatório, CCIH, TRM-TB. Pendente: processos Juarez Barbosa (DM/DL) e HDT.

## Privacidade

- Nenhum dado de paciente é gravado (sem localStorage, sem banco; o servidor não registra conteúdo).
- Sair limpa tudo.
- Em teste e demonstração, usar só dados fictícios.
- A DeepSeek é uma empresa chinesa. Pela LGPD, mandar dados de saúde reais para fora do país exige cuidado e revisão jurídica antes do uso real (Peça 4).
- Nome, CNS e CRM do médico não ficam no código: são digitados no painel "Médico solicitante" e somem ao sair.
- Até 1 computador e 1 celular por conta ao mesmo tempo; um aparelho a mais encerra as sessões do mesmo tipo.

## Próximas peças

1. ~~Site no ar com IA própria~~: pronta no PC, falta publicar.
2. Contas de médicos (cadastro, recuperação de senha, limite de uso).
3. Cobrança dos planos (Pix/cartão).
4. Jurídico/LGPD.
