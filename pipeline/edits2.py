# Conduta: tarefas só depois de #CONDUTA / CONDUTA: / #CD / CD:
sub("""  function gerarConduta(texto) {
    return REFINAMENTO + '\\n\\n' + PROMPT_MESTRE.split(MARCADOR).join(texto.trim());
  }""", """  // Marcadores aceitos: #CONDUTA, -CONDUTA, CONDUTA:, #CD, CD:  (tudo depois deles é a conduta atual)
  const MARCAS = /(^|[\\s(])(#\\s*conduta\\b|-\\s*conduta\\b|conduta\\s*:|#\\s*cd\\b|cd\\s*:)/i;
  function separarConduta(texto) {
    const m = MARCAS.exec(texto);
    if (!m) return null;
    const ini = m.index + m[1].length, marca = m[2];
    return {
      evolucao: texto.slice(0, ini).trim(),
      marca: marca.trim(),
      conduta: texto.slice(ini + marca.length).replace(/^\\s*:?\\s*/, '').trim()
    };
  }

  function gerarConduta(evolucao, conduta) {
    const caso = 'EVOLUÇÃO (apenas contexto: identificação, diagnóstico e achados; não gera tarefas):\\n' + (evolucao || '(não informada)') +
      '\\n\\nCONDUTA ATUAL (todas as tarefas saem somente daqui):\\n' + conduta;
    return REFINAMENTO + '\\n\\n' + PROMPT_MESTRE.split(MARCADOR).join(caso);
  }""")

# regra de gatilho no refinamento
import re as _re
linhas = js.split('\n')
idx = [i for i, l in enumerate(linhas) if l.lstrip().startswith("'- Gatilho:")]
assert len(idx) == 1
linhas[idx[0]] = "    '- Gatilho: tudo o que vem depois de #CONDUTA, -CONDUTA, CONDUTA:, #CD ou CD: é a conduta atual, e somente dela saem as tarefas. O que vem antes é a evolução, usada só como contexto (identificação, diagnóstico, achados). Exames, tratamentos e pedidos citados na evolução, fora da conduta, não geram documento. Gere diretamente TODOS os documentos decorrentes da conduta, incluindo os associados pelas regras do serviço, sem me pedir que liste os documentos.',"
js = '\n'.join(linhas)

sub("""    async tarefas(arg, corpo) {
      if (!corpo.trim()) return msg('Cole a evolução com a conduta antes de realizar as tarefas.', true);
      await agente(corpo);
    }""", """    async tarefas(arg, corpo) {
      if (!corpo.trim()) return msg('Cole a evolução com a conduta antes de realizar as tarefas.', true);
      const s = separarConduta(corpo);
      if (!s) { $('cond-box').hidden = true; return msg('Não encontrei #CONDUTA, CONDUTA:, #CD ou CD: no texto. Escreva as tarefas depois de um desses marcadores.', true); }
      if (!s.conduta) { $('cond-box').hidden = true; return msg('A conduta está vazia. Escreva as tarefas depois de ' + s.marca + '.', true); }
      $('cond-txt').textContent = s.conduta; $('cond-box').hidden = false;
      await agente(s);
    }""")
sub("async function agente(corpo) {\n    pedido = gerarConduta(corpo);", "async function agente(s) {\n    pedido = gerarConduta(s.evolucao, s.conduta);")
sub("limparPedido(); limparDocs();\n      if (!buffer)", "limparPedido(); limparDocs(); $('cond-box').hidden = true;\n      if (!buffer)")

# ---- Receita: layout próprio (negrito, fonte maior, espaço entre itens) ----
sub("""      for (const [campo, valor] of Object.entries(p.texto)) {
        const f = form.getTextField(campo);
        f.setText(limpar(valor));""", """      for (const [campo, valor] of Object.entries(p.texto)) {
        const f = form.getTextField(campo);
        f.setText(doc.modelo === 'receita' && campo === 'Itens' ? '' : limpar(valor));""")
sub("""      if (doc.modelo === 'exames') {
        const sx = up(doc.sexo);""", """      if (doc.modelo === 'receita') await desenharItens(pdf, doc);
      if (doc.modelo === 'exames') {
        const sx = up(doc.sexo);""")
sub("  async function montarPdf(doc) {", r"""  // Desenha os itens da receita dentro da caixa "Itens" do modelo: nome em negrito,
  // fonte a maior possível e linha em branco entre medicações para evitar confusão.
  async function desenharItens(pdf, doc) {
    const { StandardFonts, rgb } = PDFLib;
    const reg = await pdf.embedFont(StandardFonts.Helvetica), neg = await pdf.embedFont(StandardFonts.HelveticaBold);
    const X = 46, W = 503, TOPO = 588, BASE = 243;
    const grupos = Array.isArray(doc.grupos) && doc.grupos.length ? doc.grupos : [{ via: doc.via || 'USO ORAL', itens: doc.itens || [] }];
    const quebrar = (t, f, s, w) => {
      const out = []; let cur = '';
      for (const p of limpar(t).split(/\s+/).filter(Boolean)) {
        const t2 = cur ? cur + ' ' + p : p;
        if (cur && f.widthOfTextAtSize(t2, s) > w) { out.push(cur); cur = p; } else cur = t2;
      }
      if (cur) out.push(cur); return out;
    };
    let gf = 2.0;
    const montar = s => {
      const L = []; let n = doc._ini || 0;
      grupos.forEach((g, gi) => {
        if (gi) L.push({ gap: s * 1.4 });
        L.push({ t: up(g.via || 'USO ORAL').replace(/:?\s*$/, ':'), f: neg, s: s + 1, u: true }); L.push({ gap: s * 0.7 });
        (g.itens || []).forEach((i, k, arr) => {
          n++;
          const dur = up(i.duracao || 'CONTÍNUO').replace(/\.?\s*$/, '.');
          const cab = quebrar(n + '- ' + up(i.nome), neg, s + 1, W - neg.widthOfTextAtSize(dur, s + 1) - 60);
          cab.forEach((c, ci) => L.push({ t: c, f: neg, s: s + 1, dur: ci === cab.length - 1 ? dur : '' }));
          quebrar(up(i.orientacao), reg, s, W - 14).forEach(o => L.push({ t: o, f: reg, s, ind: 14 }));
          if (k < arr.length - 1) L.push({ gap: s * gf, sep: true });
        });
      });
      return L;
    };
    const alt = L => L.reduce((a, l) => a + (l.gap || l.s * 1.3), 0);
    let s = 13, L = montar(s);
    while (s > 7 && alt(L) > TOPO - BASE) { s -= 0.5; if (s <= 10) gf = 1.5; L = montar(s); }
    let y = TOPO; const pg = pdf.getPage(0);
    for (const l of L) {
      if (l.gap) {
        if (l.sep) pg.drawLine({ start: { x: X, y: y - l.gap / 2 + 2 }, end: { x: X + W, y: y - l.gap / 2 + 2 }, thickness: 0.4, color: rgb(0.6, 0.6, 0.6), dashArray: [2, 2] });
        y -= l.gap; continue;
      }
      y -= l.s * 1.0;
      pg.drawText(l.t, { x: X + (l.ind || 0), y, size: l.s, font: l.f });
      if (l.u) pg.drawLine({ start: { x: X, y: y - 2 }, end: { x: X + l.f.widthOfTextAtSize(l.t, l.s), y: y - 2 }, thickness: 0.7 });
      if (l.dur) {
        const wd = neg.widthOfTextAtSize(l.dur, l.s), x0 = X + l.f.widthOfTextAtSize(l.t, l.s) + 5, x1 = X + W - wd - 5, wt = reg.widthOfTextAtSize('-', l.s);
        const nt = Math.max(3, Math.floor((x1 - x0) / wt));
        pg.drawText('-'.repeat(nt), { x: x0 + Math.max(0, (x1 - x0 - nt * wt) / 2), y, size: l.s, font: reg });
        pg.drawText(l.dur, { x: X + W - wd, y, size: l.s, font: neg });
      }
      y -= l.s * 0.3;
    }
  }

  async function montarPdf(doc) {""")

# ---- Médico solicitante editável (somente memória) ----
sub("const MEDICO = 'ANTHONY YURI VIANA PITANGA  |  CRM-GO 33394';",
"""const medDados = () => ({ nome: up(($('med-nome') || {}).value || '').trim(), cns: (($('med-cns') || {}).value || '').trim(), crm: up(($('med-crm') || {}).value || '').trim() });
  const medicoTxt = () => { const m = medDados(); return [m.nome, m.crm].filter(Boolean).join('  |  '); };""")
sub("'Médico e CRM': MEDICO", "'Médico e CRM': medicoTxt()")
sub("drawText(MEDICO, {", "drawText(limpar(medicoTxt() + (medDados().cns ? '  |  CNS ' + medDados().cns : '')), {")
sub("pedido = gerarConduta(s.evolucao, s.conduta);",
    "pedido = gerarConduta(s.evolucao, s.conduta);\n    { const m = medDados(); pedido = 'MÉDICO SOLICITANTE (usar em todos os documentos): ' + (m.nome || '[não informado]') + ' | ' + (m.crm || '[CRM não informado]') + ' | CNS ' + (m.cns || '[não informado]') + '\\n\\n' + pedido; }")


# ---- Modelos AcroForm: LME, APAC, AIH, Referência (motor) ----
ENGINE = open('/home/claude/site/engine.js', encoding='utf-8').read().replace('/*OPS*/{}', open('/home/claude/site/specs.json', encoding='utf-8').read()).replace("if (typeof module !== 'undefined') module.exports = criarMotor;", "")
sub("  async function montarPdf(doc) {", ENGINE + """
  const motor = criarMotor({ up, limpar, hoje, med: () => { const m = medDados(); return { nome: m.nome, cns: m.cns, crm: m.crm }; } });
  const MODELO_FORM = new Set(motor.modelos);
  async function modeloBytes(nome) {
    if (MODELOS[nome]) return bytes(MODELOS[nome]);
    const r = await fetch('templates/' + nome + '.pdf'); if (!r.ok) throw new Error('modelo ' + nome + ' indisponível');
    return new Uint8Array(await r.arrayBuffer());
  }

  async function montarPdf(doc) {""")
sub("  function preparar(doc) {\n", """  function preparar(doc) {
    if (MODELO_FORM.has(doc.modelo)) { const sp = motor.spec(doc); return { texto: sp.texts, mono: {} }; }
""".replace("\\n","\n"))
sub("const dados = (doc.modelo === 'receita' || doc.modelo === 'exames') ? await montarPdf(doc) : gerarRascunho(doc);",
    "const dados = MODELO_FORM.has(doc.modelo) ? await motor.montar(PDFLib, doc, await modeloBytes(doc.modelo)) : (doc.modelo === 'receita' || doc.modelo === 'exames') ? await montarPdf(doc) : gerarRascunho(doc);")
sub("doc.modelo === 'exames' ? 'Pedido de exames' : 'Documento'", "doc.modelo === 'exames' ? 'Pedido de exames' : ({ lme: 'LME', apac: 'APAC', aih: 'AIH', referencia: 'Referência e contrarreferência', atestado: 'Atestado médico', relatorio: 'Relatório médico', ccih: 'CCIH', trm: 'TRM-TB', especial: 'Receita de controle especial', pedido: 'Pedido' })[doc.modelo] || 'Documento'")
NOVO = """  '3) LME: {"modelo":"lme","arquivo":"lme.pdf","paciente":"","mae":"","peso":"kg só números","altura":"cm só números","medicamentos":[{"nome":"nome + concentração + forma","quantidades":[30,30,30,30,30,30]}],"cid":"I50.0","diagnostico":"","anamnese":"","tratamento_previo":"sim ou nao","relatar":"tratamentos prévios, se sim","incapaz":"nao","responsavel":"","preenchido_por":"medico","raca":"branca|preta|parda|amarela|indigena","etnia":"","telefone":"","telefone2":"","doc_tipo":"cpf ou cns","doc_numero":"","email":""} (até 6 medicamentos, quantidades dos 6 meses). Anamnese direta: "Paciente com [doença] necessita de uso contínuo de [medicamento e concentração] para [objetivo documentado]." Não informe CNES nem estabelecimento (a página usa o HC-UFG).\\n' +
  '4) APAC: {"modelo":"apac","arquivo":"apac.pdf","paciente":"","prontuario":"","cns":"","nascimento":"DD/MM/AAAA","sexo":"M ou F","raca":"","mae":"","responsavel":"","ddd":"","telefone":"","endereco":"","municipio":"","ibge":"","uf":"GO","cep":"","procedimentos":[{"codigo":"só se constar na evolução","nome":"","quantidade":1}],"diagnostico":"","cid_principal":"","cid_secundario":"","cid_associado":"","justificativa":"até 2 frases curtas, sem medicações"} (primeiro procedimento é o principal, até 6). SEMPRE preencha nome E código SIGTAP de cada procedimento. Códigos SIGTAP conferidos (use somente quando o procedimento for exatamente este): 02.05.01.003-2 ecocardiografia transtorácica; 02.11.02.003-6 eletrocardiograma; 02.11.02.004-4 monitoramento pelo sistema Holter 24 hs (3 canais); 02.05.02.004-6 ultrassonografia de abdômen total; 02.05.02.005-4 ultrassonografia de aparelho urinário; 02.05.02.012-7 ultrassonografia de tireoide; 02.05.02.013-5 ultrassonografia de tórax (extracardíaca); 02.05.02.009-7 ultrassonografia mamária bilateral; 02.09.01.003-7 esofagogastroduodenoscopia; 02.09.01.002-9 colonoscopia; 02.04.03.015-3 radiografia de tórax (PA e perfil); 02.07.02.001-9 ressonância magnética de coração/aorta c/ cine-RM; 02.11.08.008-0 teste da caminhada de 6 minutos. Para qualquer outro procedimento use o nome oficial da tabela SUS e, se não tiver certeza do código, deixe "" e registre em pendencias "confirmar código SIGTAP de <procedimento>"; nunca invente. Justificativa (campo Observações): curta e direta, no máximo 2 frases, só o necessário para quem vai avaliar: diagnóstico/quadro principal com CID-10, achado clínico relevante e a indicação do exame (para que ele é pedido). NÃO cite medicações em uso nem tratamento prévio, exceto se for critério de autorização do próprio procedimento.\\n' +
  '5) AIH: {"modelo":"aih","arquivo":"aih.pdf","paciente":"","prontuario":"","cns":"","nascimento":"DD/MM/AAAA","sexo":"M ou F","raca":"","etnia":"","mae":"","responsavel":"","ddd":"","telefone":"","endereco":"","municipio":"","ibge":"","uf":"GO","cep":"","sinais_sintomas":"","condicoes_internacao":"","exames":"principais resultados","diagnostico":"","cid_principal":"","cid_secundario":"","cid_associado":"","procedimento":"","codigo_procedimento":"","clinica":"","carater":"Urgência ou Eletivo"}. Nunca invente código de procedimento.\\n' +
  '6) REFERÊNCIA (encaminhamento): {"modelo":"referencia","arquivo":"referencia.pdf","paciente":"","unidade_referencia":"","endereco_unidade":"","servico_destino":"especialidade","motivo":"resumo clínico direto e o que se solicita","cid":""}. Só preencha a parte de retorno (contrarreferência) se a evolução trouxer.\\n' +
  '7) ATESTADO: {"modelo":"atestado","arquivo":"atestado.pdf","paciente":"","rg":"","cid":"","dias":"só número","inicio":"DD/MM/AAAA"}. Só preencha CID se o médico mandou.\\n' +
  '8) RELATÓRIO MÉDICO: {"modelo":"relatorio","arquivo":"relatorio.pdf","paciente":"","nascimento":"DD/MM/AAAA","cns":"","diagnostico":"com CID-10","paragrafos":["parágrafo 1 (história e diagnóstico)","parágrafo 2 (tratamento atual e evolução)","parágrafo 3 (necessidade/solicitação)"]}. Texto técnico, sucinto e direto, sem inventar dados.\\n' +
  '9) CCIH (antimicrobiano restrito): {"modelo":"ccih","arquivo":"ccih.pdf","paciente":"","prontuario":"","idade":"","clinica":"","leito":"","data_internacao":"DD/MM/AAAA","diagnostico":"","antimicrobianos":[{"nome":"nome e concentração","dose":"dose, via e intervalo"}],"duracao":"","indicacao":"profilatica ou terapeutica","local_infeccao":"","cultura":"sim ou nao","microorganismo":""} (até 3 antimicrobianos).\\n' +
  '10) TRM-TB: {"modelo":"trm","arquivo":"trm-tb.pdf","paciente":"","cns":"","nascimento":"DD/MM/AAAA","sexo":"M ou F","endereco":"","telefone":"","municipio":"","mae":"","amostra":"ex.: escarro","coleta":"DD/MM/AAAA HH:MM","vulneravel":"sim ou nao","populacoes":["privada","saude","hiv","diabetico","tabagista","drogas","indigena","rua","outros"],"vulneravel_outros":"","caso_novo":["sim"],"retratamento":["sim"],"controle":["sim"],"mes_controle":["1","2","3","4","5","6","outros"],"mes_outros":"","baciloscopia":["sim"],"resultado_baciloscopia":["negativo","+","++","+++","menos9"],"observacoes":""}. Use só os valores listados; em listas marque somente o que consta.\\n' +
  '11) RECEITA DE CONTROLE ESPECIAL (psicotrópicos/controlados, 2 vias): {"modelo":"especial","arquivo":"receita-especial.pdf","paciente":"","endereco":"","itens":[{"nome":"CLONAZEPAM 2MG","duracao":"30 DIAS","orientacao":"TOMAR 01 COMPRIMIDO À NOITE."}]}. Separe controlados (aqui) dos demais (receita simples). Mesmo padrão da receita simples: "duracao" = CONTÍNUO ou, se por dias, só a quantidade colada à sigla (ex.: 30CPS), prazo na orientação; a página divide em folhas de 5 itens.\\n' +
  '12) PEDIDO SIMPLES (imagem, parecer ou outro pedido sem formulário próprio): {"modelo":"pedido","arquivo":"pedido.pdf","titulo":"Solicitação de ...","paciente":"","itens":["item 1","item 2"],"indicacao":"hipótese e CID-10"}.\\n' +
  '13) QUALQUER OUTRO DOCUMENTO (processos): """
sub("  '3) QUALQUER OUTRO DOCUMENTO (APAC, LME, atestado, relatório, CCIH, TRM-TB, processos): ", NOVO)
sub("Local, data e assinatura do médico são preenchidos pela página.\\n\\n';", "Local, data, nome, CRM e CNS do médico são preenchidos pela página (campo Médico solicitante). Preencha o MÁXIMO de campos possível com os dados da evolução, como o médico faria, em texto sucinto, direto e cobrindo os assuntos principais; o que não constar fica \"\" e entra em pendencias. Dados do paciente (nome, mãe, CNS, nascimento, endereço, telefone) saem da evolução.\\n\\n';")


# ---- Duração: CONTÍNUO ou quantidade de unidades (ex.: 21CPS) ----
sub('Em "duracao" use CONTÍNUO ou a quantidade/duração definida.', 'Em "duracao": uso contínuo = "CONTÍNUO"; tratamento com prazo determinado = SOMENTE a quantidade total de unidades a dispensar (doses por dia x dias), colada à sigla, sem espaço e sem dias: comprimidos e cápsulas "21CPS" (ex.: 500MG de 8/8h por 7 dias = 21CPS), ampola "5AMP", frasco "1FR", sachê "10SC", bisnaga "1BG"; nunca escreva "7 DIAS" nesse campo (o prazo vai na orientação, ex.: TOMAR 01 COMPRIMIDO DE 08/08 HORAS POR 7 DIAS).')
sub("const dur = up(i.duracao || 'CONTÍNUO').replace(/\\.?\\s*$/, '.');", "const dur = up(i.duracao || 'CONTÍNUO').replace(/(\\d)\\s+([A-ZÇ])/g, '$1$2').replace(/\\.?\\s*$/, '.');")
sub("L.push((n + '- ').padEnd(pre) + up(i.nome).padEnd(larg) + ' ' + '-'.repeat(26) + ' ' + up(i.duracao || 'CONTÍNUO').replace(/\\.?\\s*$/, '.'));", "L.push((n + '- ').padEnd(pre) + up(i.nome).padEnd(larg) + ' ' + '-'.repeat(26) + ' ' + up(i.duracao || 'CONTÍNUO').replace(/(\\d)\\s+([A-ZÇ])/g, '$1$2').replace(/\\.?\\s*$/, '.'));")


# ---- Receita: máx. 10 medicamentos por receita (divide em várias) e data mais abaixo ----
sub("  async function montarPdf(doc) {", """  async function montarPdf(doc) {
    if (doc.modelo !== 'receita') return montarPdf1(doc);
    const grupos = Array.isArray(doc.grupos) && doc.grupos.length ? doc.grupos : [{ via: doc.via || 'USO ORAL', itens: doc.itens || [] }];
    // cada via de administração em receita própria (evita erro); máx. 10 itens por folha
    const partes = [];
    for (const g of grupos) { const it = (g.itens || []).slice(); for (let k = 0; k < it.length; k += 10) partes.push({ grupos: [{ via: g.via, itens: it.slice(k, k + 10) }], ini: k }); }
    if (partes.length <= 1) return montarPdf1(doc);
    const { PDFDocument } = PDFLib, saida = await PDFDocument.create();
    for (const p of partes) {
      const b = await montarPdf1(Object.assign({}, doc, { grupos: p.grupos, itens: undefined, _ini: p.ini }));
      const src = await PDFDocument.load(b);
      const pgs = await saida.copyPages(src, src.getPageIndices()); pgs.forEach(x => saida.addPage(x));
    }
    return saida.save();
  }

  async function montarPdf1(doc) {""")
sub("      for (const [campo, valor] of Object.entries(p.texto)) {\n        const f = form.getTextField(campo);",
    "      if (doc.modelo === 'receita') form.getTextField('Local e data').acroField.getWidgets()[0].setRectangle({ x: 40, y: 100, width: 515, height: 24 });\n      for (const [campo, valor] of Object.entries(p.texto)) {\n        const f = form.getTextField(campo);")

sub("Siga o padrão de prescrição do prompt:", "REGRA DE SEGURANÇA: um grupo por via de administração (USO ORAL, USO ENDOVENOSO, USO INTRAMUSCULAR, USO INALATÓRIO, USO SUBCUTÂNEO, USO TÓPICO, etc.); cada via sai em receita separada, mesmo com um único medicamento; nunca misture vias no mesmo grupo e confira a via de cada medicamento. Siga o padrão de prescrição do prompt:")

# ---- Código fixo por exame (ex.: pletismografia) ----
sub("      const lista = (doc.exames || []).map((e, i) => (ini + i) + '- ' + String(e).trim()).join('\\n');",
    "      const CODIGOS_EXAME = [[/pletismografia/i, '0211010022']];\n      const comCod = t => { const c = CODIGOS_EXAME.find(x => x[0].test(t)); return c && !/c[óo]digo\\s*:/i.test(t) ? t + '\\n\\nCÓDIGO: ' + c[1] + '\\n' : t; };\n      const lista = (doc.exames || []).map((e, i) => (ini + i) + '- ' + comCod(String(e).trim())).join('\\n');")
sub("Itens com mais de uma linha usam \\\\n.", "Itens com mais de uma linha usam \\\\n. Para pletismografia a página acrescenta sozinha, duas linhas abaixo do exame, a linha \"CÓDIGO: 0211010022\"; não a repita.")
