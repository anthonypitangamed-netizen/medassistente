# Relatório de análise do TonyMED — 05/12/2026

Análise completa da pasta `tonymed` (branch `peca1-site-proprio`), feita no Mac. Só dados fictícios foram usados.

## 1. Como o sistema funciona

1. O médico entra no site (Início → Acesso → Regras → Menu com 4 assistentes).
2. No assistente HC ou Reumatologia, cola a evolução com `#CONDUTA` (ou `CD:` etc.). O `app.js` separa a conduta e monta um prompt grande (prompt mestre + formato JSON + médico solicitante).
3. Fora do Claude, o `adaptador.js` imita `window.claude` e manda o pedido para `/api/ia`.
4. `/api/ia` (Cloudflare Function) confere o cookie de sessão assinado, valida o pedido e repassa à DeepSeek em streaming. A chave fica só no servidor.
5. A IA devolve JSON com a lista de documentos. O navegador preenche os PDFs-modelo (`site/templates/`) com pdf-lib e baixa os arquivos. Nada é gravado: sem localStorage e sem banco.
6. Na transcrição, fotos e PDFs são reduzidos no navegador e enviados em lotes de até 6 imagens.

## 2. Resultado dos testes (Mac, Node 26.14.0)

| Teste | Resultado |
|---|---|
| `npm test` (unitários) | **42 aprovados, 0 falhas** |
| `npm run test:motor` | **sem erro**: lme, apac, aih, referencia, atestado, ccih, trm, especial, relatorio + tema (receita, exames, especial) |
| `npm run test:e2e` | **E2E: TUDO OK** (8 etapas) |
| Site local no navegador (IA simulada) | login de teste ok; 3 documentos gerados; nenhum erro no console; localStorage e sessionStorage vazios; cookie invisível ao JavaScript (HttpOnly); log do servidor só com status, sem conteúdo clínico |

## 3. O que está bom

- Arquitetura simples e bem separada: só `site/` é publicada; o resto (CLAUDE.md, pipeline, referências) não aparece no site (testado).
- Chave da DeepSeek nunca vai ao navegador (testado).
- Cookie de sessão assinado (HMAC), HttpOnly, Secure, SameSite=Strict, 12 h.
- Privacidade no navegador cumprida: nada gravado, Sair limpa tela e cookie.
- O motor de PDF do `app.js` é idêntico ao `pipeline/engine.js` testado (conferido).
- Plano e testes bem feitos; tarefas 0 a 8 concluídas e commitadas (11 commits na branch).

## 4. Problemas e riscos, por prioridade

### Alta (resolver antes de publicar)

1. **CNS e CRM do Dr. Anthony e o prompt mestre ficam públicos.** O `index.html` e o `app.js` são arquivos estáticos e abrem **sem login** (testado com o site local). Qualquer pessoa com o link vê `703508087573530` e `CRM-GO 33394` (em `index.html:397-398` e `app.js:849`) e o prompt inteiro. O CNS é dado pessoal. Correção simples: deixar os campos vazios (o médico digita) ou proteger o site inteiro com login (Cloudflare Access ou middleware).
2. **Bibliotecas vindas do cdnjs sem verificação (SRI).** pdf-lib, jsPDF e pdf.js são carregadas de outro site, sem `integrity`. Se o CDN for comprometido, o script teria acesso aos dados de paciente na tela. Correção: copiar as 3 bibliotecas para `site/vendor/` ou adicionar `integrity`.
3. **Sem cabeçalhos de segurança.** Não há `site/_headers`: falta Content-Security-Policy, X-Frame-Options (o site pode ser embutido em outro), etc. Correção: um arquivo `_headers` pequeno.
4. **DeepSeek: dados de saúde fora do país (LGPD).** Já registrado como Peça 4. Enquanto isso, o site só deve ser usado com dados fictícios. Ideia para reduzir o risco: trocar nome, CNS, CPF e mãe por códigos antes de enviar à IA e recolocar no navegador.

### Média

5. **Login sem limite de tentativas.** A espera de 1 s não impede tentativas em paralelo: 20 tentativas erradas responderam em 1 s no teste. Com senha forte o risco é baixo; dá para ativar uma regra de limite (rate limiting) grátis no painel da Cloudflare ou usar Cloudflare Access.
6. **Imagens na DeepSeek não confirmadas.** Fontes de terceiros divergem sobre `deepseek-flash` aceitar imagens; o nome do modelo parece certo. Se não aceitar, a transcrição de fotos falha. Isso só se confirma na Camada 3 (Tarefa 9, passo 6).
7. **Limite de CPU do plano grátis (10 ms)** com lotes de 6 imagens: risco já previsto no plano; medir na prévia.
8. **Receita simples e pedido de exames não têm teste automático do PDF.** O LEIA-ME diz "12 modelos ok", mas o `test:motor` cobre 9 modelos + tema; receita, exames e pedido seguem outro caminho do `app.js` e só passam pelo e2e (pedido) ou por nenhum teste (receita e exames).

### Baixa

9. `/ajustar` diz "cole no mesmo chat onde os documentos foram gerados", o que não existe no site próprio.
10. LEIA-ME e plano escritos para Windows/PowerShell; no Mac os comandos mudam um pouco (o Node foi instalado em `~/.local/node`).
11. `testes/e2e.mjs` usa `shell: true` com argumentos (aviso de depreciação do Node 26); funciona.
12. `npm` avisou que os scripts de instalação de esbuild/workerd/fsevents não foram aprovados; o wrangler funcionou mesmo assim.

## 5. Estado do git

- Este Mac não tem as Ferramentas de Linha de Comando da Apple, então o comando `git` não funciona. O histórico foi lido direto da pasta `.git`: `main` = estado inicial; `peca1-site-proprio` = 11 commits (Tarefas 1–8, IA simulada e LEIA-ME). Nenhum arquivo foi alterado depois do último commit (pela data dos arquivos), então não parece haver mudança sem commit.

## 6. Pendências

- Tarefa 9 (publicar na Cloudflare) — depende de conta, segredos e do sim do Dr. Anthony.
- Camada 3 de testes (DeepSeek real com dados fictícios).
- HDT, processos Juarez Barbosa, confirmar CNES e códigos SIGTAP (do CLAUDE.md).
- Peças 2 (contas), 3 (cobrança) e 4 (LGPD).

## Fontes consultadas sobre a DeepSeek

- https://api-docs.deepseek.com/
- https://therouter.ai/blog/deepseek-api-complete-guide/
- https://chat-deep.ai/research/deepseek-model-names/
