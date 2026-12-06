# Design — TonyMED 1.1 Visual: nova identidade visual e segurança antes de publicar

Data: 2026-12-05 · Status: aguardando revisão do Dr. Anthony
Base: site próprio (Peça 1), branch `peca1-site-proprio`. Trabalho no branch novo `visual-e-seguranca`.
Origem: `TONYMED_PROMPT_VISUAL_CLAUDE.md` + 6 mockups (kit visual) e o relatório `docs/relatorio-analise-2026-12-05.md`.

## 1. Objetivo e escopo

Aplicar ao site próprio a identidade visual dos mockups (Windows 1994/95 com pixel art) e fechar os riscos de segurança achados na análise, antes da Tarefa 9 (publicação).

**Dentro:** moldura compartilhada e restyle das 12 telas; ilustrações SVG autorais; CNS/CRM fora do código; bibliotecas locais; cabeçalhos de segurança; limite de tentativas de login; limite de 1 computador + 1 celular por conta; testes novos.

**Fora:** versão 2.1 integrado (Python/OpenAI) — só serve de referência visual e de textos de aviso; logotipos oficiais no banner; mudanças no motor de PDF, coordenadas, prompts clínicos, códigos SIGTAP (exceção única: seção 4.1b); publicação (continua sendo a Tarefa 9); DeepSeek real; contas de vários médicos (Peça 2).

**Decisões do Dr. Anthony nesta conversa:**

| Tema | Decisão |
|---|---|
| Base | Site próprio (Peça 1) |
| Proteção da página | Só tirar CNS/CRM (o prompt mestre continua legível no código da página) |
| Banner | Sem logotipos oficiais; hospital genérico |
| Correções | As 4: bibliotecas locais, cabeçalhos, limite de tentativas, teste de receita/exames |
| Abordagem | A: moldura compartilhada |
| Aparelhos | Máx. 1 computador + 1 celular; acesso a mais encerra as duas sessões do mesmo tipo; explicar nas regras |

## 2. Moldura e telas

### 2.1 Moldura única (`index.html`)

```
┌ barra de título azul-marinho: ícone + "TonyMED — Seu agente de tarefas médicas" + controles decorativos ┐
│ banner: hospital pixel art (esq.) | marca TonyMED + estetoscópio (centro)                               │
├───────────────┬────────────────────────────────────────────────────────────────────────────────────────┤
│ menu lateral  │ faixa azul-marinho com o título da tela                                               │
│ (ícones)      │ conteúdo: uma das <section class="tela"> existentes                                    │
│ ─────         │                                                                                        │
│ Sair          │                                                                                        │
│ CRT com ECG   │                                                                                        │
├───────────────┴────────────────────────────────────────────────────────────────────────────────────────┤
│ rodapé: versão | assistente | "Demonstração — somente dados fictícios" | data do dia | sessão          │
└────────────────────────────────────────────────────────────────────────────────────────────────────────┘
```

- Controles da barra de título: só decoração, `aria-hidden="true"`, sem foco.
- Menu lateral antes do login: Início, Entrar, Planos, Suporte, Recuperar acesso. Depois do login: Menu de assistentes, Regras de uso, Dados do médico, Planos, Suporte, separador, Sair. Item ativo em azul-marinho com `aria-current="page"`.
- Rodapé: versão "1.1 Visual — desenvolvimento"; assistente atual (HC-UFG, Reumatologia, Transcrição, ou vazio); data de hoje (America/Sao_Paulo); sessão "Conectado" / "Não autenticado". Nunca nome do médico, nunca "ambiente seguro".
- Até 768 px: o menu lateral vira um botão "Menu" que abre a lista (botão com `aria-expanded`); o CRT some; cartões e botões empilham; alvos de toque de 44 px. Sem rolagem horizontal em 390 px.
- Tipografia Tahoma/Verdana/Arial; tokens de cor do briefing (`--tm-navy #080878`, `--tm-green #087a39`, etc.); relevo com bordas claras/escuras; espaçamento em múltiplos de 4 px.

### 2.2 Telas

Os IDs atuais continuam iguais (`t-inicio`, `t-porque`, `t-acesso`, `f-acesso`, `ac-email`, `ac-senha`, `ac-erro`, `t-recuperar`, `f-recuperar`, `rc-email`, `rc-msg`, `t-planos`, `form[data-plano]`, `t-regras`, `li-concordo`, `t-hub`, `t-hdt`, `t-reum`, `t-transc` e todos os `tr-*`, `t-suporte`, `sup-*`, `t-app`, `consulta`, `realizar`, `status`, `docs`, `med-*`, `sair`, `data-ir`, `data-sair`, `data-modo`). Se algum seletor do `testes/e2e.mjs` precisar mudar, a mudança é explícita no teste.

| Tela | Conteúdo |
|---|---|
| Acesso | Painel com CRT + cadeado, campos, olho da senha, Entrar (verde), Limpar, atalhos Recuperar/Planos/Suporte; aviso "Use no máximo 1 computador e 1 celular. Um terceiro acesso encerra as sessões." Sem "Lembrar acesso". |
| Menu de assistentes | 4 cartões 2×2: HC (verde, logo atual), HDT (amarelo, logo atual, botão "Em preparação" desabilitado), Reumatologia (azul, selo atual; "Processos JB aguardam formulários"), Transcrição (branco, ícone novo). Faixa inferior: médico solicitante, privacidade, comandos. |
| Planos | 3 colunas com os valores atuais do código (Free 7 dias R$ 0,00; Mensal R$ 34,99; Anual R$ 350,00 = R$ 29,17/mês); aviso "Cadastro e pagamento ainda não ativos". |
| Recuperar acesso | Envelope + cadeado, campo e-mail, mensagem verdadeira de protótipo, botão Voltar; painel amarelo de dicas. |
| Suporte | Grade: atendimento, FAQ (accordion local com respostas fiéis ao comportamento atual), contato `assistentetonymed@gmail.com`, boas práticas; aviso "não coloque dados de paciente no chamado". |
| Regras de uso | Grade 2×3 + regra 7 (seção 4.5), faixa de aviso de processamento externo pela IA, botão Li e concordo. |
| HC / Reumatologia (`t-app`) | Moldura + cores do tema; painel médico solicitante começa vazio; mesmos campos, chips e fluxo. |
| HDT, Transcrição, Início, Por que | Moldura + cores; conteúdo e fluxo atuais. |

### 2.3 Textos do mockup que mudam por não serem verdade

| Mockup | No site |
|---|---|
| "Seus dados são mantidos localmente, sem envio a servidores externos" | "Nada é salvo no site. O texto é enviado à IA quando você clica em Realizar tarefas." |
| "Ambiente seguro (dados locais)" | Removido |
| "Usuário: Dr. Anthony Yuri Viana Pitanga" no rodapé | "Conectado" / "Não autenticado" |
| "Lembrar acesso neste navegador" | Omitido |
| "HC-UFG" na fachada e logos HC-UFG/UFG no banner | Hospital genérico, sem logos |

### 2.4 Mudanças no `app.js`

Só navegação e estado visual: marcar item ativo, trocar o menu antes/depois do login, atualizar rodapé, botão "Menu" do celular, checagem de médico solicitante vazio, chamadas da seção 4. Motor, prompts, modelos e transcrição não mudam, salvo a opção do pdf.js da seção 4.2.

## 3. Ilustrações

SVG autorais em `site/assets/visual/`, grade 16/24/32 px, `shape-rendering="crispEdges"`, contorno escuro, paleta do briefing.

| Arquivo | Uso |
|---|---|
| `banner-hospital.svg` | Banner, à esquerda |
| `estetoscopio.svg` | Ao lado da marca (a marca é texto: "Tony" azul-marinho, "MED" verde) |
| `crt-ecg.svg`, `crt-cadeado.svg`, `crt-envelope.svg` | Menu lateral, Acesso, Recuperar |
| `ic-*.svg` (≈20: casa, livro, medico, moedas, boia, chave, sair, hospital, articulacao, documentos, cadeado, envelope, headset, telefone, lampada, alerta, prancheta, lupa, frasco, certo) | Menu, cartões, regras, suporte |

Os logos existentes (`assets/img1..img4.png`) ficam nos cartões, como hoje. Limitação registrada: o resultado é mais simples que os mockups; cada arquivo pode ser trocado depois por PNG feito em ferramenta de imagem sem mexer no resto. O documento de entrega traz o inventário (arquivo, uso, autoria).

## 4. Segurança

### 4.1 CNS/CRM fora do código
- `index.html`: campos `med-nome`, `med-cns`, `med-crm` sem `value`.
- `app.js` (Sair): volta os três campos para vazio.
- Realizar tarefas com algum dos três vazio: mensagem "Preencha nome, CNS e CRM do médico solicitante." e não chama a IA.
- `testes/run.js` e demais testes: médico fictício no lugar dos dados reais.

### 4.1b Médico fixo dentro dos modelos de PDF e do prompt (achado durante o plano, aprovado em 05/12)
- Hoje LME, atestado, CCIH e receita especial desenham texto fixo (`"t": "fix"`) com nome, CRM e CNS do Dr. Anthony, ignorando o painel. Os mesmos dados estão no prompt mestre.
- Os 14 textos fixos viram marcadores: `{MED_NOME}`, `{MED_CRM}` (ex.: "CRM-GO 00000"), `{MED_CRM_NUM}` (só os dígitos do CRM), `{MED_CNS}` (só dígitos). Coordenadas, fontes e tamanhos não mudam.
- O motor (op `fix`) troca os marcadores pelo `med()` do painel antes de desenhar. Mesma mudança em `site/app.js` (cópia do motor e `OPS`) e em `pipeline/engine.js` + `pipeline/specs.json`, que continuam idênticos (teste novo garante).
- Prompt mestre: "use os dados fixos do solicitante Anthony Yuri Viana Pitanga, CRM-GO 33394 e CNS 703508087573530" vira "use os dados do MÉDICO SOLICITANTE informados no início do pedido". O pedido já começa com essa linha.
- Teste: gerar LME, atestado, CCIH e especial com médico fictício e ler o texto do PDF (pdf.js no Node): aparece o médico fictício e não aparece nenhum dado real.

### 4.2 Bibliotecas locais
- `site/vendor/pdf-lib.min.js` (1.17.1), `jspdf.umd.min.js` (2.5.1), `pdf.min.js` e `pdf.worker.min.js` (3.11.174), copiados dos pacotes npm (`pdf-lib`, `jspdf`, `pdfjs-dist` como devDependencies nas mesmas versões).
- Conferência: SHA-256 de cada arquivo igual ao do cdnjs; se não for igual, parar e perguntar.
- `index.html` carrega de `vendor/`; `app.js` usa `workerSrc = 'vendor/pdf.worker.min.js'`.
- CVE-2024-4367 (pdf.js < 4.2.67): `getDocument({ data, isEvalSupported: false })`. Mais a CSP sem `unsafe-eval`.

### 4.3 Cabeçalhos (`site/_headers`)
```
/*
  Content-Security-Policy: default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data: blob:; worker-src 'self' blob:; connect-src 'self'; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'
  X-Content-Type-Options: nosniff
  X-Frame-Options: DENY
  Referrer-Policy: no-referrer
  Permissions-Policy: camera=(), microphone=(), geolocation=()
```
- Os 62 atributos `style="..."` do `index.html` passam para classes do `style.css`. Ordem de execução: o Plano A (segurança) publica a CSP com `style-src 'self' 'unsafe-inline'`; o Plano B (visual), ao reescrever o `index.html`, tira os `style=` e troca para `style-src 'self'`. Scripts já ficam restritos a `'self'` desde o Plano A.
- Se alguma biblioteca precisar de algo além disso (ex.: `blob:` em `script-src` para o worker), o ajuste é o mínimo e fica registrado aqui.

### 4.4 Limite de tentativas de login
- KV `TONYMED_KV` (binding em `wrangler.toml`). Chave `tent:<sha256(IP + SEGREDO_COOKIE)>`, valor = número de erros, TTL 15 min.
- 5 erros dentro do prazo → `/api/login` responde 429 `{erro: 'Muitas tentativas. Aguarde 15 minutos e tente de novo.'}` sem conferir a senha. Login certo apaga a chave.
- Sem binding de KV (testes unitários antigos): o limite fica desligado, o resto funciona.
- Consistência eventual do KV: limite aproximado (aceito).

### 4.5 Limite de aparelhos (1 computador + 1 celular)
- **Tipo:** o navegador envia `aparelho: 'celular' | 'computador'` no login (`matchMedia('(pointer: coarse)')` + `navigator.userAgentData?.mobile` / user agent). Tablet conta como celular. Valor inválido → `computador`.
- **Identidade do navegador:** cookie `tm_aparelho` (HttpOnly, Secure, SameSite=Strict, 1 ano) com um id aleatório. Mesmo navegador = mesmo aparelho (abas, recarregar e novo login não contam como outro aparelho).
- **Registro no KV:** chave `sess:<email>`, valor `{ computador: {sid, aparelhoId, expira} | null, celular: {...} | null }`. Sem dado clínico. Vaga com `expira` no passado (sessão de 12 h vencida) conta como **livre**: uma sessão que venceu sozinha não derruba o próximo login.
- **Cookie de sessão:** passa a levar `sid` e `tipo` dentro do corpo assinado.
- **Login:**
  - vaga do tipo livre, ou ocupada pelo mesmo `aparelhoId` → grava o novo `sid`, entra.
  - vaga ocupada por outro `aparelhoId` → apaga a vaga (a sessão antiga cai), **não** entra, responde 409 `{erro: MSG_CONFLITO}`. O próximo login entra normalmente.
  - `MSG_CONFLITO` = "Detectamos outro computador conectado com esta conta. Por segurança, as duas sessões foram encerradas. Entre de novo apenas no aparelho que vai usar." (com "celular" no lugar de "computador" quando for o caso).
- **`/api/ia` e nova `GET /api/sessao`:** cookie válido **e** `sid` igual ao da vaga do tipo; senão 401 com `MSG_ENCERRADA` = "Sua sessão foi encerrada porque esta conta entrou em outro aparelho do mesmo tipo." (vaga vazia ou com outro `sid`) ou a mensagem atual de sessão expirada (cookie vencido).
- **Logout:** apaga a vaga se o `sid` for o dela.
- **Tela:** com login ativo, o `app.js` chama `/api/sessao` a cada 60 s (`window.TONYMED_INTERVALO_SESSAO` sobrescreve, só para testes) e quando a aba volta a ficar visível. Se 401: executa a mesma limpeza do Sair (evolução, documentos, anexos, campos do médico), mostra a mensagem em `#ac-erro` e vai para a tela de acesso.
- **Sem KV:** limite desligado (como 4.4).
- **Custo:** leitura de KV a cada chamada da IA e a cada 60 s por aba aberta; gravação só no login/logout. Cabe no plano grátis para um usuário.
- **Regra 7 (Regras de uso):** "Até 1 computador e 1 celular por conta ao mesmo tempo. Um acesso a mais encerra as sessões do mesmo tipo. Saia sempre ao terminar, principalmente em computadores do hospital."
- **No artefato do Claude** (sem servidor): nada disso roda; login continua simulado.

### 4.6 O que não muda
Chave da DeepSeek só no servidor; nada gravado no navegador (sem localStorage/sessionStorage/IndexedDB); Functions sem log de conteúdo.

## 5. Erros (novos)

| Situação | Onde | O que o usuário vê |
|---|---|---|
| 5 senhas erradas | `login.js` → 429 | "Muitas tentativas. Aguarde 15 minutos e tente de novo." |
| Aparelho a mais do mesmo tipo | `login.js` → 409 | `MSG_CONFLITO` |
| Sessão derrubada por outro aparelho | `ia.js`/`sessao.js` → 401 | `MSG_ENCERRADA`, tela limpa, volta ao acesso |
| KV fora do ar | `login.js`/`ia.js` | Login e IA seguem sem os limites; log só "kv: falha" |
| Médico solicitante vazio | `app.js` | "Preencha nome, CNS e CRM do médico solicitante." |

## 6. Testes

1. `npm test`: os 42 atuais + novos: tentativas (bloqueio, zera ao acertar, IPs separados), aparelhos (2º computador derruba os dois, celular independente, mesmo navegador não derruba, vaga vencida conta como livre, logout libera, 401 com sessão derrubada em `/api/ia` e `/api/sessao`), sem CNS/CRM em `site/`.
2. `npm run test:motor`: os 9 atuais + receita simples com 2 vias, pedido de exames e pedido simples (PDF abre, número de páginas esperado).
3. `npm run test:e2e` (sem internet): fluxo atual na moldura nova + 6º login errado bloqueado, segundo contexto do navegador derruba o primeiro e a tela do primeiro fica limpa, cabeçalhos presentes, nenhum erro de CSP no console, nenhum script de fora.
4. Visual: capturas das 10 telas em 1440, 1024 e 390 px; sem corte nem rolagem horizontal; página de comparação mockup × resultado para o Dr. Anthony aprovar.
5. Manual (Dr. Anthony): computador + celular na mesma rede Wi-Fi, só dados fictícios.

## 7. Entrega

- Branch `visual-e-seguranca` a partir de `peca1-site-proprio`; commits pequenos, só com o sim do Dr. Anthony (depende do git instalado).
- Atualizar `LEIA-ME.md`, `CLAUDE.md` (seções A, B, privacidade) e criar `CHANGELOG.md`; versão "1.1 Visual — desenvolvimento".
- Plano da Peça 1, Tarefa 9: acrescentar a criação do KV (`npx wrangler kv namespace create TONYMED_KV`, com o sim do Dr. Anthony) e o binding com o id no `wrangler.toml` (só nessa hora; até lá o local usa `--kv TONYMED_KV`).

## 8. Critério de pronto

- [ ] As 10 telas na moldura nova, aprovadas pelo Dr. Anthony na comparação com os mockups.
- [ ] Nenhum CNS/CRM real em `site/` (inclusive nos modelos de PDF e no prompt mestre); os 4 PDFs saem com o médico do painel.
- [ ] Nenhum script carregado de fora; `_headers` ativo; console sem erro de CSP.
- [ ] 6º login errado bloqueado; aparelho a mais derruba as sessões do tipo; tela derrubada limpa sozinha.
- [ ] `npm test`, `npm run test:motor`, `npm run test:e2e` passando.
- [ ] Regra 7 nas Regras de uso; LEIA-ME, CLAUDE.md e CHANGELOG atualizados.
