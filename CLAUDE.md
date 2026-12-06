# CLAUDE.md — TonyMED (Versão 1.0 - 12/2026)
Arquivo mestre para o Claude Code. Leia inteiro antes de mexer no projeto. Responda ao usuário em português.

## A. Acessos e identificadores
- Artefato publicado (Claude): https://claude.ai/artifact/9RknTAiUzcA2Hq3FUxmwQi — slug `443df140-4a36-403d-bc69-bafd1f32f8a7`, título "TonyMED — Seu agente de tarefas médicas", privado do dono (só ele abre; compartilhar é pelo botão Compartilhar da página do artefato).
- Capacidades declaradas no artefato: `downloads` e `sample` com `images: true`. Para republicar: ler a versão viva (get_artifact), publicar `index.html` com publish_files usando base_version = versão viva.
- Login do site: no artefato do Claude continua SIMULADO. No site próprio (Cloudflare Pages) é real: `/api/login` confere `EMAIL_ACESSO`/`SENHA_ACESSO` e entrega cookie assinado (`tm_sessao`, 12 h). A chave da DeepSeek (`DEEPSEEK_API_KEY`) fica só no servidor. NUNCA gravar dados de paciente (sem localStorage; as Functions não registram conteúdo).
- Quem usa: Dr. Anthony Yuri Viana Pitanga, residente do HC-UFG. Hospital padrão nos documentos: CNES 2338424 / HOSPITAL DAS CLÍNICAS DA UFG (confirmar com o usuário).
- Painel "Médico solicitante" (nome, CNS, CRM) é digitado na tela e preenche APAC, LME, AIH, referência etc. Começa vazio; nenhum dado do médico fica no código (nem nos modelos de PDF, que usam {MED_NOME}, {MED_CRM}, {MED_CRM_NUM}, {MED_CNS}).
- Rede: o ambiente de trabalho do Claude NÃO alcança goias.gov.br (CEMAC); os PDFs dos processos Juarez Barbosa devem ser anexados pelo usuário.

## B. Estrutura desta pasta
- `site/`: o site publicado (`index.html`, `style.css`, `app.js`, `modelos.js`, `adaptador.js`, `assets/`, `templates/` com os 12 PDFs-modelo). Só esta pasta vai para a internet.
- `site/adaptador.js`: fora do Claude, cria `window.claude.use('sample'|'downloads')` ligado a `/api/ia` e ao download do navegador. Dentro do Claude não faz nada.
- `functions/`: Cloudflare Pages Functions. `api/login.js`, `api/logout.js`, `api/ia.js` (repassa à DeepSeek em streaming), `_lib/sessao.js` (cookie HMAC), `_lib/deepseek.js` (corpo da chamada, imagens como `image_url`, 1 nova tentativa).
- `wrangler.toml`: projeto `tonymed`, publica `site/`, `MODELO_IA = "deepseek-flash"`.
- `pipeline/`: fontes que geram o index.html único do artefato (caminhos /home/claude/... a ajustar).
- `testes/`: `npm test` (unitários), `npm run test:motor` (motor de PDF, tema e médico nos PDFs), `npm run test:e2e` (site local com DeepSeek falsa, KV local isolado e Playwright; sem internet). Os testes Python antigos ficam como referência.
- `site/vendor/`: pdf-lib, jsPDF e pdf.js locais (`npm run vendor` recopia e confere com o cdnjs). `site/_headers`: cabeçalhos de segurança.
- Vercel: `vercel.json` (publica só `site/`, cabeçalhos iguais ao `site/_headers`), rotas finas `api/*.mjs` → `functions/` via `functions/_lib/vercel.js`; KV = Upstash Redis (`functions/_lib/kv-upstash.js`, variáveis `KV_REST_API_URL`/`KV_REST_API_TOKEN`). `npm run test:e2e:vercel` usa `testes/servidor-vercel.mjs`. Limite de 4,5 MB por pedido: lotes de imagens em `site/lotes.js`.
- KV `TONYMED_KV`: limite de tentativas de login e vagas de aparelho (1 computador + 1 celular). Local: `--kv TONYMED_KV`. Guarda só hash do IP com contador e ids de sessão/aparelho com horário; nunca conteúdo clínico.
- `functions/_lib/tentativas.js`, `_lib/aparelhos.js`, `_lib/acesso.js` e `functions/api/sessao.js` (`GET /api/sessao`, usado pela conferência de 60 s da tela).
- `referencias/`: prompts, exemplos fictícios, prompt mestre e `historico/`.
- `docs/specs/` e `docs/planos/`: design e plano da Peça 1 (site próprio).
- Rodar local: `npm run dev` (variáveis via `--binding` ou arquivo `.dev.vars`, que não vai para o Git). Publicar: `npm run deploy`.
- Segredos no Cloudflare (cadastrados pelo Dr. Anthony): `DEEPSEEK_API_KEY`, `EMAIL_ACESSO`, `SENHA_ACESSO`, `SEGREDO_COOKIE`.

## C. Comandos
- Realizar tarefas: só o texto após `#CONDUTA`, `-CONDUTA`, `CONDUTA:`, `#CD`, `CD:` gera tarefas.
- /apagar (recuperável 10 min), /recuperar, /ajustar [instrução]; também chips.

---
# ESPECIFICAÇÃO COMPLETA (prompt mestre)


Agente de tarefas médicas para o residente Dr. Anthony Yuri Viana Pitanga (HC-UFG).
Use este arquivo como PROMPT para reconstruir ou evoluir o sistema em qualquer sessão do Claude, junto com o conteúdo desta pasta.

## 1. Objetivo
Site em estilo "Windows 1994" (janelas quadradas, botões em relevo), com comportamento moderno e rápido, em português.
O médico cola evolução + conduta em UMA caixa, clica em **Realizar tarefas** e o agente (Claude) devolve JSON; a página preenche os PDFs-modelo padrão do serviço.

## 2. Fluxo do site (Versão 1.0 - 12/2026)
Início → Por que → Acesso (login) → Regras de uso → **Menu com 4 assistentes** (barras com logo):
1. **Assistente HC-UFG** (logo HC-UFG/EBSERH) — tema VERDE, barra lateral esquerda "A SERVIÇO DO HC".
2. **Assistente HDT** (logo HDT) — tema AMARELO, barra "A SERVIÇO DO HDT"; EM PREPARAÇÃO (faltam modelos e comandos; ajustes virão depois).
3. **Assistente Reumatologia** (selo da Reumatologia; Processo JB, LME, receitas, pedidos de exames) — tema AZUL claro, barra "A SERVIÇO DA REUMATOLOGIA". Usa o mesmo gerador do HC em modo próprio: LME e processos mantêm a estética; receita simples, receita especial e pedido de exames trocam cabeçalho e imagem (arquivo tema.js).
4. **Assistente para transcrição de exames** — fundo BRANCO; anexar fotos ou PDF.
Menu de aplicativo: Menu de assistentes, Regras de uso, Suporte, Sair. Recuperar acesso, Planos, Suporte.

## 3. Privacidade (regra permanente)
- Nunca salvar dado de paciente: tudo só na memória do navegador (sem localStorage/servidor).
- Texto apagado por /apagar fica recuperável por 10 minutos (/recuperar).
- Sair limpa tudo (inclusive anexos da transcrição).
- Usar somente dados fictícios em testes/demonstração. Avisar que os dados são enviados à IA.

## 4. Comandos
- Digitados ou por chips: **/apagar**, **/recuperar**, **/ajustar**.
- Só o texto após `#CONDUTA`, `-CONDUTA`, `CONDUTA:`, `#CD`, `CD:` gera tarefas (a evolução antes disso é só contexto).

## 5. Painel "Médico solicitante"
Campos: nome, CNS, CRM. SEMPRE usados para preencher documentos que pedem identificação do médico (APAC, LME, AIH, referência/contrarreferência, etc.).

## 6. Regra geral dos documentos
Todos preenchidos DENTRO do PDF padrão de cada tipo (pasta site/templates), respeitando cada campo e a estrutura do modelo, o mais completos possível com os dados fornecidos, "como médico", linguagem sucinta e direta. Nunca em papel branco.
Documentos integrados: receita simples, exames, pedido simples, APAC, LME, AIH, referência/contrarreferência, atestado, relatório, CCIH, TRM-TB, receita especial. PENDENTE: processos Juarez Barbosa (DM/DL).

## 7. Refinamentos do usuário (todos implementados)
**Receita**
- Fonte maior, nome inicial da medicação em negrito, mais espaço entre itens, textos enquadrados.
- Linha com tracejado: `1- LOSARTANA 50MG ------------------- CONTÍNUO.`
- Uso contínuo → "CONTÍNUO". Prazo determinado → apenas a quantidade (ex.: `AMOXICILINA 500MG ------ 21CPS. TOMAR 01 COMPRIMIDO DE 08/08 HORAS POR 7 DIAS.`).
- Máximo 10 medicações por receita (excedente vira 2ª receita); data, cidade e estado mais abaixo para não encostar na última medicação.
- Uma receita por via de administração (oral, endovenosa, intramuscular, inalatória, subcutânea), mesmo com uma só medicação.
- Receita especial: mesmo padrão da simples (5 por folha), mesmo por dias e não contínuo.
**APAC**
- Preencher dentro do PDF anexo, cada dado no seu campo.
- Justificativa/observações: sucinta (até 2 frases), sem medicações de uso, com pontos principais e indicação do exame, só o necessário.
- Sempre nome do procedimento + código SIGTAP.
- Pletismografia: código 0211010022 sempre junto, 2 linhas abaixo do exame, escrito "CÓDIGO: 0211010022".
**TRM-TB**: observações quebradas abaixo da linha, para leitura completa.
**Transcrição de exames**: ver seção 8.

## 8. Assistente de transcrição de exames
- Anexar fotos ou PDF (arrastar, colar Ctrl+V ou botão; até 20 arquivos; PDFs até 12 páginas), instrução opcional.
- Extrair com a maior fidelidade; separar laboratoriais de imagem/outros; DATA SEMPRE NO INÍCIO; ordem cronológica; sem interpretar nem inventar; [ilegível]; [data não informada].
- Formato de saída obrigatório:
```
# EXAMES DESTA INTERNAÇÃO:

1 - EXAMES LABORATORIAIS:
28/11/26: HB 13,50 / HT 42,2 / VCM 72,0 / HCM 23,0 / CHCM 32,0 / RDW 18,2 / LEUCO 20.470 / BAST 1 / SEG 75 / EOS 1 / LINF 15 / MONO 8 / PLAQ 445.000 / CR 1,77 / GJ 141 / K 4,3 / Na 140 / Mg 1,92 / PCR 1,89 / TGO 43 / TGP 60 / UR 65,0 / [ GSA: FiO2 21% / pH 7,438 / pCO2 35,4 / ... ]

2 - EXAMES DE IMAGEM/OUTROS:
ECOTT 27/11/26: FE 66,3 / PSAP 38 / ... Conclusão: ...
TC DE TÓRAX 27/11/2026: achados e impressão do laudo
```
(os valores acima são o exemplo fornecido pelo usuário, dados fictícios).
- Vários anexos: lê cada um e depois reúne em um único documento. Saída editável, copiar e baixar .txt.

## 8b. Código SUS (SIGTAP) obrigatório
Em todo exame solicitado (pedido de exames), APAC e AIH: sempre nome do procedimento + código SIGTAP de 10 dígitos (`NOME - SUS 00.00.00.000-0`). Não inventar: se não houver certeza, escrever o nome oficial e listar em "pendências: código SUS a conferir". Códigos laboratoriais conferidos na pesquisa: 02.02.02.038-0 hemograma completo; 02.02.02.039-8 leucograma; 02.02.01.031-7 creatinina; 02.02.05.002-5 clearance de creatinina; 02.02.01.069-4 ureia; 02.02.01.064-3 TGO; 02.02.01.065-1 TGP; 02.02.01.020-1 bilirrubina total e frações; 02.02.01.042-2 fosfatase alcalina; 02.02.01.032-5 CPK; 02.02.01.038-4 ferritina; 02.02.03.007-5 fator reumatoide; 02.02.03.008-3 PCR quantitativa; 02.02.02.014-2 TAP. (Atenção: dígitos verificadores de memória estavam errados; sempre conferir na tabela.)

## 9. Dados e códigos coletados
- Hospital padrão: CNES 2338424 / "HOSPITAL DAS CLÍNICAS DA UFG" (vem do modelo TRM-TB; confirmar).
- Códigos SIGTAP verificados: 02.05.01.003-2 ecocardiografia transtorácica; 02.11.02.003-6 eletrocardiograma; 02.11.02.004-4 Holter 24h; 02.05.02.004-6 US abdômen total; 02.05.02.005-4 US aparelho urinário; 02.05.02.012-7 US tireoide; 02.05.02.013-5 US tórax extracardíaca; 02.05.02.009-7 US mamária bilateral; 02.09.01.003-7 EGD; 02.09.01.002-9 colonoscopia; 02.04.03.015-3 RX tórax PA e perfil; 02.07.02.001-9 RM coração/aorta c/ cine; 02.11.08.008-0 teste da caminhada 6 min; pletismografia 0211010022. (Teste ergométrico: código NÃO verificado.)

## 10. Arquitetura técnica
- Artefato multiarquivo: index.html + templates/*.pdf. Capacidades: `downloads` e `sample` (com `images: true`).
- `claude.use('sample')` → `amostra(prompt,{images,modelTier:'complex',cache:false,onText})`, `.json`, `.limits()`; `claude.use('downloads').save({filename,data})`.
- pdf-lib 1.17.1 (usar `instanceof`, nunca `constructor.name`; salvar/achatar com `updateFieldAppearances:false`; remover campos vazios; widgets sem /AP exigem remoção manual); jsPDF 2.5.1 só como rascunho; pdf.js 3.11.174 para ler PDFs de exames.
- Modelos normalizados com `qpdf --object-streams=disable`. AcroForm: lme, apac, aih, referencia, pedido, receita, exames. Sobreposição: atestado, ccih, trm, especial, relatorio.
- Checkbox/radio desenhados como "X". Datas segmentadas da APAC desenhadas manualmente.
- Pasta `codigo-fonte`: engine.js (motor), specs.json (coordenadas), tema.js (cabeçalho/imagem da Reumatologia), build.py + edits2.py + hub.py (menu, assistentes, temas, transcrição, SUS) + template.html (geração do index.html), specs.py/patch_specs.py, *.b64 (logos). Pasta `imagens`: logos HC, HDT e selo da Reumatologia. `testes`: Playwright e harness Node.
- Reconstruir: `python3 build.py` → tonymed.html (ajustar caminhos /home/claude/... para sua máquina).

## 11. Limites conhecidos
- Link de demonstração só abre com conta Claude; compartilhamento é feito pelo botão Compartilhar da página do artefato.
- O código-fonte da página expõe CRM/CNS digitados, modelos e prompt: usar apenas dados fictícios em demonstração.
- Receita especial não separa por via; a página confia na via escrita pelo agente; quantidades (CPS) calculadas pelo agente devem ser revisadas.
- Para uso real: hospedagem própria com proxy da API, LGPD, contrato e revisão jurídica.

## 11b. Site CEMAC (processos Juarez Barbosa)
https://goias.gov.br/saude/cemac-doencas-agravos/ lista 95 doenças/agravos com cerca de 150 PDFs (orientações/PCDT, escalas ASDAS, MDA, PASI, DLQI, questionários e termos de consentimento). O ambiente de trabalho NÃO consegue baixar esses PDFs (rede bloqueada): o usuário precisa anexá-los. Prioridade reumatologia: AR/AIJ, artrite psoriásica (+ASDAS, MDA), espondilite anquilosante, artrite reativa, artropatia enteropática, LES, esclerose sistêmica, dermatomiosite/polimiosite, vasculite ANCA, osteoporose, doença de Paget e os dois termos de consentimento.

## 12. Pendências
HDT (modelos e comandos); processos Juarez Barbosa (DM/DL) — aguardam os PDFs anexados; modelos oficiais da Reumatologia (receita, receita especial, pedido de exames) se existirem (hoje o cabeçalho é desenhado por cima do modelo do HC); confirmar CNES; validar demais códigos SIGTAP.
