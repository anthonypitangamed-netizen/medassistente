# Design — TonyMED no site próprio (Peça 1)

Data: 2026-12-05 · Status: aguardando revisão do Dr. Anthony

## 1. Contexto e objetivo

O TonyMED já existe como site estático (`index.html`, `app.js`, `modelos.js`, `style.css`, `assets/`, `templates/`) e hoje só funciona como artefato do Claude, porque depende de `window.claude.use('sample')` (IA) e `window.claude.use('downloads')` (download).

O objetivo final é um site aberto, com cadastro e planos pagos. Esse objetivo foi fatiado em 4 peças, cada uma com o próprio ciclo de design, plano e implementação:

1. **Site no ar com IA própria** (este documento)
2. Contas de médicos (cadastro, login, recuperação de senha, limite de uso por pessoa)
3. Cobrança dos planos (gateway brasileiro, Pix/cartão)
4. Jurídico/LGPD (termos, privacidade, consentimento; revisão por advogado)

**Objetivo da Peça 1:** o Dr. Anthony entra em `https://<nome>.pages.dev` com a própria senha, gera os documentos e transcreve exames usando a API da DeepSeek, e os PDFs saem iguais aos do artefato atual. O artefato do Claude continua funcionando.

**Fora do escopo da Peça 1:** contas de outros médicos, cobrança, domínio próprio (entra depois sem retrabalho), termos/LGPD, ajuste fino dos prompts para a DeepSeek (vira tarefa própria se a qualidade cair), HDT e processos Juarez Barbosa.

## 2. Decisões tomadas

| Tema | Decisão | Motivo |
|---|---|---|
| Hospedagem | Cloudflare Pages + Pages Functions | Grátis, permite uso comercial (necessário para a Peça 3), site e API no mesmo lugar |
| Endereço | `<nome>.pages.dev` gratuito | Sem domínio ainda; domínio próprio se liga depois no painel |
| IA | API DeepSeek, modelo `deepseek-flash` | Escolha do usuário; único modelo DeepSeek que aceita imagens; mais barato |
| Login | Um usuário só: e-mail + senha guardados como variáveis na Cloudflare | Peça 1 é só para o Dr. Anthony; contas reais são a Peça 2 |
| Ferramentas locais | Node.js LTS (traz `npm` e `wrangler`); Git para versionar | Máquina não tem Node nem Git hoje |

**Alerta registrado (decisão do usuário, a tratar na Peça 4):** a DeepSeek é empresa chinesa; dados de saúde são sensíveis pela LGPD e a transferência internacional tem regras próprias. Na Peça 1 só se usam dados fictícios.

## 3. Arquitetura e componentes

### 3.1 Nova estrutura da pasta `tonymed/`

O Cloudflare Pages publica uma pasta inteira. Hoje o site está misturado com `pipeline/`, `referencias/`, `testes/` e `CLAUDE.md` (que contém CNS/CRM e o link do artefato), que **não podem** ir para a internet. Por isso o site passa para uma subpasta:

```
tonymed/
  site/                 ← única pasta publicada
    index.html  style.css  app.js  modelos.js  adaptador.js (novo)
    assets/  templates/
  functions/
    api/
      ia.js             ← novo (POST /api/ia)
      login.js          ← novo (POST /api/login)
      logout.js         ← novo (POST /api/logout)
    _lib/
      sessao.js         ← novo (assinar/verificar cookie)
      deepseek.js       ← novo (montar chamada e repassar streaming)
  testes/               ← testes antigos + novos
  pipeline/  referencias/  docs/  CLAUDE.md
  package.json  wrangler.toml   ← novos
```

`wrangler.toml` define `pages_build_output_dir = "site"`. A pasta `functions/` fica na raiz do projeto, como a Cloudflare exige.

### 3.2 Unidades

| Unidade | O que faz | Como se usa | Depende de |
|---|---|---|---|
| `site/adaptador.js` | Se `window.claude` **não** existir, cria um com `use('sample')` e `use('downloads')` iguais aos do Claude, ligados ao servidor, e marca `window.TONYMED_SERVIDOR = true`. Se `window.claude` já existir (artefato), não faz nada | Carregado com `<script defer>` **antes** de `app.js` | `/api/ia` |
| `functions/_lib/sessao.js` | `assinar(email, segredo) → cookie`; `verificar(cookieHeader, segredo) → email \| null`. HMAC-SHA256 via WebCrypto, validade 12 h | Importado por `ia.js`, `login.js` | `SEGREDO_COOKIE` |
| `functions/_lib/deepseek.js` | `chamarDeepSeek({prompt, imagens, json, env}) → Response` (stream SSE da DeepSeek), com 1 nova tentativa em 429/5xx | Importado por `ia.js` | `DEEPSEEK_API_KEY`, `MODELO_IA`, `DEEPSEEK_URL` |
| `functions/api/login.js` | Compara e-mail/senha com `EMAIL_ACESSO`/`SENHA_ACESSO` (comparação em tempo constante). Certo: `Set-Cookie` (HttpOnly, Secure, SameSite=Strict, 12 h). Errado: espera 1 s e responde 401 | `POST /api/login` `{email, senha}` | `sessao.js` |
| `functions/api/logout.js` | Apaga o cookie | `POST /api/logout` | — |
| `functions/api/ia.js` | Confere o cookie (sem cookie: 401), valida o corpo, chama `deepseek.js` e repassa o streaming ao navegador | `POST /api/ia` `{modo: "texto"\|"json", prompt, imagens?: string[]}` | `sessao.js`, `deepseek.js` |

### 3.3 Alterações no código existente (mínimas)

- `site/index.html`: incluir `<script defer src="adaptador.js"></script>` antes de `app.js`.
- `site/app.js`, tela de acesso (hoje [app.js:779-786]): se `window.TONYMED_SERVIDOR`, chama `/api/login`; em erro mostra "E-mail ou senha incorretos". Sem servidor (artefato), mantém o comportamento simulado atual.
- `site/app.js`, plano grátis (hoje [app.js:801]): com servidor, mostra "Cadastro de novos médicos em breve." e não libera acesso (senão o cadastro furaria o login).
- `site/app.js`, botão Sair (hoje [app.js:831]): com servidor, chama também `/api/logout`.
- `CLAUDE.md`, seção B: atualizar caminhos para `site/` e descrever o deploy.

Nenhuma outra linha de `app.js`, `modelos.js` ou do motor de PDF muda.

## 4. Caminho dos dados

### 4.1 Contrato do adaptador (igual ao do Claude, que o `app.js` já usa)

- `amostra(prompt, {images?: Blob[], onText?: ({text}) => void}) → Promise<{text: string, truncated: boolean}>`
- `amostra.json(prompt, opts) → Promise<object>` (JSON já convertido)
- `amostra.limits() → Promise<{images: 6}>`
- `baixar.save({filename, data: Uint8Array}) → Promise<void>` (cria Blob + link `download` do navegador)
- Opções `modelTier` e `cache` são aceitas e ignoradas.

### 4.2 Gerar documentos

1. `app.js` chama `amostra.json(FORMATO + pedido)`.
2. Adaptador: `POST /api/ia {modo: "json", prompt}`.
3. `ia.js`: confere o cookie e chama a DeepSeek com `model = MODELO_IA`, `stream: true`, `response_format: {type: "json_object"}`, `max_tokens: 16000`, `thinking: {type: "disabled"}`.
4. O streaming SSE é repassado ao navegador sem ser guardado.
5. Adaptador junta o texto e faz `JSON.parse`. Se falhar, refaz a chamada uma vez; se falhar de novo, lança erro (o `app.js` já mostra a mensagem).

### 4.3 Transcrição de exames

1. `app.js` já reduz fotos/páginas para JPEG (Blob) e divide em lotes de `limits().images` = 6.
2. Adaptador converte cada Blob para `data:image/jpeg;base64,...` e envia `{modo: "texto", prompt, imagens}`.
3. `deepseek.js` monta `content: [{type:"text",...}, {type:"image_url", image_url:{url}}...]`, `max_tokens: 16000`.
4. A cada pedaço recebido, o adaptador chama `onText({text: acumulado})`, mostrando a transcrição enquanto chega.
5. `finish_reason: "length"` → `truncated: true` (o `app.js` já mostra "envie menos páginas por vez").

## 5. Tratamento de erros

| Situação | Onde é tratado | O que o usuário vê |
|---|---|---|
| Sem cookie / cookie vencido ou adulterado | `ia.js` → 401 | Volta à tela de acesso: "Sua sessão expirou, entre de novo." |
| DeepSeek 429 ou 5xx | `deepseek.js`: 1 nova tentativa após 2 s; depois 503 | "IA indisponível no momento, tente em instantes." (texto digitado preservado) |
| DeepSeek 402 (sem saldo) | `ia.js` → 402 | "Créditos da IA esgotados." |
| DeepSeek 401 (chave errada) | `ia.js` → 500 sem detalhes | "Erro de configuração do servidor." |
| JSON inválido | adaptador: 1 nova tentativa | Erro já existente do `app.js` |
| Mais de 3 min sem terminar | adaptador: `AbortController` | "A IA demorou demais, tente com menos conteúdo." |
| Corpo inválido / acima de 40 MB | `ia.js` → 400/413 | "Pedido grande demais, envie menos imagens." |
| Senha errada | `login.js`: espera 1 s → 401 | "E-mail ou senha incorretos." |

**Privacidade:** as funções não gravam nem registram em log prompt, imagens ou resposta; só código de erro técnico, sem conteúdo. Nada vai para localStorage. Sair continua limpando a tela e agora também apaga o cookie.

## 6. Testes

**Camada 1: unitários, sem rede** (`node --test`, `fetch` simulado)
- `sessao.js`: cookie assinado é aceito; adulterado ou vencido é recusado.
- `login.js`: credencial certa → 200 + `Set-Cookie`; errada → 401.
- `ia.js`/`deepseek.js`: sem cookie → 401; imagens viram `image_url`; streaming repassado; 5xx → nova tentativa; 402 → 402; `finish_reason: length` → marcado; a chave nunca aparece na resposta.
- `adaptador.js`: lê o SSE e chama `onText`; `json()` com nova tentativa; `limits()` = 6; com `window.claude` existente não substitui nada.
- Os testes existentes `testes/run.js` e `testes/tema_test.js` continuam passando.

**Camada 2: site completo local** (`wrangler pages dev`, `DEEPSEEK_URL` apontando para um servidor falso local que devolve respostas prontas a partir de `testes/docs*.json`)
- Playwright (Node): login → regras → menu → HC → conduta fictícia → Realizar tarefas → PDFs baixados; transcrição com imagem fictícia; Sair limpa a tela.

**Camada 3: DeepSeek real, só dados fictícios** (`referencias/exemplos_preenchidos_ficticios`)
- Uma conduta que gere os 12 tipos de documento ao menos uma vez e um PDF de exames transcrito. O Dr. Anthony compara com o resultado do Claude. Se a qualidade cair, abrir tarefa própria de ajuste de prompt.

**Publicação:** primeiro prévia, depois produção. As variáveis `DEEPSEEK_API_KEY`, `EMAIL_ACESSO`, `SENHA_ACESSO`, `SEGREDO_COOKIE` e `MODELO_IA` são cadastradas **pelo Dr. Anthony** no painel da Cloudflare (como segredos). O Claude não digita chave nem senha.

## 7. Riscos conhecidos

- **Limite de CPU do plano grátis da Cloudflare (10 ms por chamada).** Esperar a DeepSeek não conta, mas ler um corpo grande com 6 imagens em base64 pode passar do limite. Medir na Camada 3. Se estourar: primeiro reduzir o lote (`limits().images` de 6 para 3); se não bastar, plano Workers Paid (US$ 5/mês, decisão do usuário).
- **Qualidade da DeepSeek com prompts feitos para o Claude.** Tratado na Camada 3; ajuste de prompt é tarefa separada.

## 8. Critério de pronto

- [ ] `https://<nome>.pages.dev` abre; sem login, `/api/ia` responde 401.
- [ ] Login com a senha do Dr. Anthony funciona; senha errada é recusada.
- [ ] Gera documentos e transcreve exames (dados fictícios) via DeepSeek.
- [ ] PDFs saem iguais aos gerados pelo artefato atual para a mesma resposta JSON.
- [ ] Nenhum arquivo de `pipeline/`, `referencias/`, `testes/`, `docs/` ou `CLAUDE.md` está acessível no site publicado.
- [ ] Camadas 1 e 2 de testes passando.
- [ ] O artefato do Claude, se republicado com o novo `index.html`, continua funcionando (adaptador inativo, login simulado).
