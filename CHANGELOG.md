# Mudanças

## 1.1 (desenvolvimento) — Vercel
- `vercel.json` publica só `site/` (antes a Vercel publicava o repositório inteiro e a página só abria em `/site/`).
- Rotas `api/` da Vercel reaproveitam o código de `functions/`; Upstash Redis no lugar do KV da Cloudflare.
- Transcrição monta os lotes de imagens por tamanho (até 3 MB por pedido), por causa do limite de 4,5 MB da Vercel.
- e2e também no formato da Vercel (`npm run test:e2e:vercel`).

## 1.1 (desenvolvimento) — Plano A: segurança
- Nome, CNS e CRM do médico saíram do código: o painel começa vazio e é obrigatório para gerar documentos.
- LME, atestado, CCIH e receita especial passam a usar o médico do painel (antes saíam com um médico fixo).
- Prompt mestre não cita mais um médico fixo.
- pdf-lib, jsPDF e pdf.js servidos pelo próprio site (`site/vendor/`); pdf.js com `isEvalSupported: false` (CVE-2024-4367).
- Cabeçalhos de segurança em `site/_headers` (CSP, sem iframe, sem referrer).
- Login bloqueia 15 minutos após 5 senhas erradas.
- Até 1 computador e 1 celular por conta; um aparelho a mais encerra as sessões do mesmo tipo; a tela derrubada se limpa sozinha.
- Testes novos: privacidade, motor igual ao pipeline, médico nos PDFs, tentativas, aparelhos, receita/exames/rascunho no e2e.
