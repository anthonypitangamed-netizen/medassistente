# Plano de implementação: TonyMED na Vercel

> Para quem for executar: seguir tarefa por tarefa, na ordem. Os passos usam checkbox (`- [ ]`) para acompanhamento.

**Objetivo:** o mesmo site (branch `visual-e-seguranca`) roda na Vercel: a página abre no endereço principal, só a pasta `site/` fica pública, login/IA/sessão funcionam e os limites de senha e de aparelhos usam o Upstash Redis.

**Arquitetura:** a Vercel publica `site/` como estático (`vercel.json` → `outputDirectory`). A pasta `api/` tem 4 rotas finas (`.mjs`, formato Web `Request → Response`) que montam o `env` a partir de `process.env` e repassam para o código já testado em `functions/api/`. O KV vira uma ponte de ~30 linhas para a API REST do Upstash (`get`/`put` com `expirationTtl`/`delete`). Sem Upstash, os limites ficam desligados (comportamento já existente). A versão Cloudflare continua funcionando.

**Stack:** Vercel Functions (Node, Web handlers), Upstash Redis REST, Node 26, `node:test`, Playwright.

**Spec:** desenho aprovado no chat em 05/12/2026 (seções 1 a 6: publicar só `site/`, rotas finas, Upstash, lotes por tamanho por causa do limite de 4,5 MB da Vercel, painel com o Dr. Anthony, testes).

## Restrições globais

- Pasta `/Users/anthonypitanga/Downloads/tonymed`, branch `visual-e-seguranca`. `export PATH=~/.local/node/bin:$PATH`.
- Só dados fictícios. Nada de localStorage. Funções não registram conteúdo (logs só `deepseek: status N`, `deepseek: falha de rede`, `kv: falha`).
- Não mexer na lógica de `functions/` além da leitura do IP (`x-real-ip` quando não houver `CF-Connecting-IP`).
- Limite de corpo da Vercel: 4,5 MB. Lote de imagens: no máximo 6 imagens e 3.000.000 caracteres em base64 por pedido.
- Envio ao GitHub e qualquer coisa no painel da Vercel só com o sim do Dr. Anthony. Variáveis e senhas são cadastradas por ele.
- Variáveis na Vercel: `EMAIL_ACESSO`, `SENHA_ACESSO`, `SEGREDO_COOKIE`, `DEEPSEEK_API_KEY`; opcionais `MODELO_IA` (padrão `deepseek-flash`) e as do Upstash (`KV_REST_API_URL` + `KV_REST_API_TOKEN` ou `UPSTASH_REDIS_REST_URL` + `UPSTASH_REDIS_REST_TOKEN`).

## Mapa de arquivos

| Arquivo | Ação | Responsabilidade |
|---|---|---|
| `vercel.json` | Criar | Publicar só `site/`, sem instalação/build, cabeçalhos de segurança (mesmos do `site/_headers`) |
| `functions/_lib/kv-upstash.js` | Criar | `kvUpstash(env, fetchFn?) -> {get, put, delete} \| null` |
| `functions/_lib/vercel.js` | Criar | `envVercel(fonte?) -> env` (process.env + `TONYMED_KV` do Upstash) |
| `api/login.mjs`, `api/logout.mjs`, `api/ia.mjs`, `api/sessao.mjs` | Criar | Rotas finas da Vercel |
| `functions/api/login.js` | Modificar | IP: `CF-Connecting-IP` → `x-real-ip` → `local` |
| `site/lotes.js` | Criar | `montarLotes(imgs, maxImg, maxChars) -> Blob[][]` (navegador e Node) |
| `site/app.js`, `site/adaptador.js`, `site/index.html` | Modificar | Lotes por tamanho; `limits()` informa `bytes`; script `lotes.js` |
| `testes/unit/vercel.test.mjs`, `testes/unit/lotes.test.mjs` | Criar | Testes da ponte, das rotas, do `vercel.json` e dos lotes |
| `testes/servidor-vercel.mjs` | Criar | Servidor local que imita a Vercel (estático de `site/`, rotas `api/`, cabeçalhos do `vercel.json`, limite de 4,5 MB, Upstash falso em memória) |
| `testes/e2e.mjs`, `package.json` | Modificar | `E2E_ALVO=vercel` usa o servidor local estilo Vercel; script `test:e2e:vercel` |
| `LEIA-ME.md`, `CLAUDE.md`, `CHANGELOG.md` | Modificar | Passo a passo do painel da Vercel |

---

### Tarefa 1: `vercel.json` e ponte do Upstash

- [ ] Teste `testes/unit/vercel.test.mjs`: `vercel.json` publica `site`, não instala nada, e tem CSP, `X-Frame-Options: DENY`, `nosniff`, `no-referrer` iguais ao `site/_headers`; `kvUpstash` com `fetch` falso manda `["GET",k]`, `["SET",k,v,"EX",ttl]`, `["DEL",k]` com `Authorization: Bearer`; sem variáveis devolve `null`; resposta com erro lança (as funções já tratam como `kv: falha`).
- [ ] Rodar `npm test` e ver falhar.
- [ ] Criar `vercel.json`, `functions/_lib/kv-upstash.js`, `functions/_lib/vercel.js`.
- [ ] Rodar `npm test` e ver passar. Commit `feat: vercel.json e ponte do Upstash`.

### Tarefa 2: rotas `api/` da Vercel

- [ ] Teste: as 4 rotas exportam `POST`/`GET`; login pela rota da Vercel com env falso devolve 200 + 2 cookies; segundo computador dá 409; `x-real-ip` conta as tentativas (5 erros → 429).
- [ ] Ver falhar; criar as 4 rotas e a leitura de `x-real-ip`; ver passar. Commit `feat: rotas da Vercel reaproveitam as funções testadas`.

### Tarefa 3: lotes de imagens por tamanho

- [ ] Teste `testes/unit/lotes.test.mjs`: 6 imagens pequenas = 1 lote; 3 imagens de 1,2 MB (base64 ~1,6 M) com limite 3.000.000 = 3 lotes; nunca passa de `maxImg`; lista vazia = `[[]]`.
- [ ] Ver falhar; criar `site/lotes.js`, ligar no `index.html` (antes do `app.js`), `adaptador.js` `limits()` → `{ images: 6, bytes: 3000000 }`, `app.js` usa `montarLotes`; `reduzirImagem` refaz em tamanho menor se passar de 2,2 MB. Ver passar. Commit `fix: transcrição envia lotes de até 3 MB (limite da Vercel)`.

### Tarefa 4: servidor local estilo Vercel e e2e

- [ ] `testes/servidor-vercel.mjs` (porta 8788) + `E2E_ALVO=vercel` no e2e; script `test:e2e:vercel`.
- [ ] Rodar `npm run test:e2e` (Cloudflare) e `npm run test:e2e:vercel`: os dois `E2E: TUDO OK`, incluindo `arquivos internos não publicados`, cabeçalhos, aparelhos e tentativas (Upstash falso). Commit `test: e2e também no formato da Vercel`.

### Tarefa 5: documentação e envio

- [ ] LEIA-ME (passo a passo do painel), CLAUDE.md, CHANGELOG. Rodar as 4 suítes. Commit `docs: publicar na Vercel`.
- [ ] Pedir o sim para `git push`. Depois do Dr. Anthony configurar o painel, conferir o endereço publicado: `/` 200, `/CLAUDE.md` 404, `/api/sessao` 401.
