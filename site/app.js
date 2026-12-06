
(() => {
  const TTL_MS = 10 * 60 * 1000;           // 10 minutos
  const $ = id => document.getElementById(id);
  const consulta = $('consulta'), status = $('status'), saida = $('saida');

  // ---- Buffer: só variáveis em memória. Sem localStorage, sessionStorage, IndexedDB, cookies ou rede. ----
  let pedido = '';        // pedido montado; também só em memória
  let buffer = null;      // { texto, expiraEm }
  let timeout = null;
  let tick = null;

  function descartar() {
    buffer = null;
    clearTimeout(timeout); clearInterval(tick);
    timeout = tick = null;
    const rb = $('recuperavel'); if (rb) rb.hidden = true;
  }

  function guardar(texto) {
    descartar();
    if (!texto.trim()) return;
    buffer = { texto, expiraEm: Date.now() + TTL_MS };
    timeout = setTimeout(() => {
      descartar();
      msg('Prazo de 10 minutos encerrado. O texto apagado não pode mais ser recuperado.', true);
    }, TTL_MS);
    tick = setInterval(mostrarContagem, 1000);
    mostrarContagem();
  }

  function restante() { return buffer ? buffer.expiraEm - Date.now() : 0; }

  function mostrarContagem() {
    if (!buffer) return;
    const s = Math.max(0, Math.ceil(restante() / 1000));
    const mm = String(Math.floor(s / 60)).padStart(2, '0'), ss = String(s % 60).padStart(2, '0');
    $('rec-tempo').textContent = mm + ':' + ss; $('recuperavel').hidden = false;
  }

  function msg(t, aviso) { status.className = aviso ? 'warn' : ''; status.textContent = t; }

  // ---- Apagar manualmente (selecionar tudo + delete) também entra no buffer ----
  let anterior = '';
  consulta.addEventListener('input', () => {
    if (consulta.value === '' && anterior.trim()) guardar(anterior);
    anterior = consulta.value;
  });

  // ---- Tudo na mesma caixa: texto da consulta; comando opcional na última linha ----
  function mostrar(texto) { pedido = texto; saida.textContent = texto; $('pedido-box').hidden = false; }
  function limparPedido() { saida.textContent = ''; pedido = ''; $('pedido-box').hidden = true; }
  async function copiar() {
    try { await navigator.clipboard.writeText(pedido); return true; } catch { return false; }
  }

  const comandos = {
    apagar(arg, corpo) {
      guardar(corpo);
      consulta.value = ''; anterior = ''; limparPedido(); limparDocs(); $('cond-box').hidden = true;
      if (!buffer) msg('Não há texto para apagar.');
    },
    recuperar() {
      if (!buffer || restante() <= 0) { descartar(); return msg('Nada a recuperar: não há texto apagado ou o prazo de 10 minutos acabou.', true); }
      consulta.value = buffer.texto; anterior = consulta.value;
      descartar(); msg('Consulta recuperada.');
    },
    async ajustar(arg, corpo) {
      if (!arg) return msg('Escreva o ajuste depois do comando. Exemplo: /ajustar trocar losartana 50mg por 100mg', true);
      consulta.value = corpo; anterior = corpo;
      mostrar(gerarAjuste(arg));
      msg((await copiar()) ? 'Ajuste copiado. Cole no mesmo chat onde os documentos foram gerados.' : 'Ajuste montado. Use o botão para copiar.');
    },
    ajuda() {
      msg('Cole a evolução com a conduta e clique em Realizar tarefas. Comandos na última linha: /recuperar, /apagar, /ajustar texto.');
    },
    async tarefas(arg, corpo) {
      if (!corpo.trim()) return msg('Cole a evolução com a conduta antes de realizar as tarefas.', true);
      const s = separarConduta(corpo);
      if (!s) { $('cond-box').hidden = true; return msg('Não encontrei #CONDUTA, CONDUTA:, #CD ou CD: no texto. Escreva as tarefas depois de um desses marcadores.', true); }
      if (!s.conduta) { $('cond-box').hidden = true; return msg('A conduta está vazia. Escreva as tarefas depois de ' + s.marca + '.', true); }
      $('cond-txt').textContent = s.conduta; $('cond-box').hidden = false;
      await agente(s);
    }
  };

  // ---- Agente (teste): o Claude devolve os documentos em JSON e a página monta os PDFs ----
  const docsEl = $('docs');
  let amostra = null, baixar = null, resultado = null;
  if (window.claude && claude.use) {
    claude.use('sample').then(s => { amostra = s; }).catch(() => {});
    claude.use('downloads').then(d => { baixar = d; }).catch(() => {});
  }

  // ---- Modelos do serviço embutidos (formulários PDF com campos) ----
  // MODELOS (receita e exames em base64) está em modelos.js
  const medDados = () => ({ nome: up(($('med-nome') || {}).value || '').trim(), cns: (($('med-cns') || {}).value || '').trim(), crm: up(($('med-crm') || {}).value || '').trim() });
  const medicoTxt = () => { const m = medDados(); return [m.nome, m.crm].filter(Boolean).join('  |  '); };
  const hoje = () => new Date().toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo' });
  const up = s => String(s == null ? '' : s).toUpperCase();
  const limpar = s => String(s == null ? '' : s).replace(/[^\n\u0020-\u007E\u00A0-\u00FF]/g, '?');
  const bytes = b64 => Uint8Array.from(atob(b64), c => c.charCodeAt(0));

  const FORMATO = 'MODO AGENTE DE TESTE. Você não tem acesso aos arquivos; a página preenche os modelos do serviço a partir do seu JSON. Responda SOMENTE com JSON válido, sem crases e sem texto fora dele, no formato {"documentos":[...],"pendencias":["..."]}. Cada documento é de um tipo:\n' +
  '1) RECEITA SIMPLES: {"modelo":"receita","arquivo":"receita-simples.pdf","paciente":"NOME COMPLETO","vias":1,"indicacao":"","grupos":[{"via":"USO ORAL","itens":[{"nome":"LOSARTANA 50MG","duracao":"CONTÍNUO","orientacao":"TOMAR 01 COMPRIMIDO DE 12/12 HORAS."}]}]}. REGRA DE SEGURANÇA: um grupo por via de administração (USO ORAL, USO ENDOVENOSO, USO INTRAMUSCULAR, USO INALATÓRIO, USO SUBCUTÂNEO, USO TÓPICO, etc.); cada via sai em receita separada, mesmo com um único medicamento; nunca misture vias no mesmo grupo e confira a via de cada medicamento. Siga o padrão de prescrição do prompt: caixa alta, concentração logo após o nome e sem espaço entre número e unidade, via por grupo, orientação com verbo de ação, dose, forma, via, frequência e duração. Em "duracao": uso contínuo = "CONTÍNUO"; tratamento com prazo determinado = SOMENTE a quantidade total de unidades a dispensar (doses por dia x dias), colada à sigla, sem espaço e sem dias: comprimidos e cápsulas "21CPS" (ex.: 500MG de 8/8h por 7 dias = 21CPS), ampola "5AMP", frasco "1FR", sachê "10SC", bisnaga "1BG"; nunca escreva "7 DIAS" nesse campo (o prazo vai na orientação, ex.: TOMAR 01 COMPRIMIDO DE 08/08 HORAS POR 7 DIAS). Não gere hífens nem numeração: a página aplica o padrão.\n' +
  '2) PEDIDO DE EXAMES: {"modelo":"exames","arquivo":"exames-sangue.pdf","paciente":"","nascimento":"DD/MM/AAAA","sexo":"M ou F","mae":"","prontuario":"","setor":"","leito":"","aghux":"","inicio":1,"exames":["Creatinina e ureia","Hemograma completo"],"indicacao":"doença ou hipótese (CID-10)"}. Um documento por página conforme as regras do prompt (sangue, urina e cada imagem ou pedido específico em documentos separados), numeração contínua pelo campo "inicio". Sem títulos de categoria. Itens com mais de uma linha usam \\n. CÓDIGO SUS OBRIGATÓRIO: cada item de "exames" deve ser UM único exame/procedimento, escrito em MAIÚSCULAS e terminando com "  -  SUS 00.00.00.000-0" (código SIGTAP de 10 dígitos). Use exclusivamente códigos conferidos: 02.02.02.038-0 hemograma completo; 02.02.02.039-8 leucograma; 02.02.01.031-7 creatinina; 02.02.05.002-5 clearance de creatinina; 02.02.01.069-4 ureia; 02.02.01.064-3 TGO; 02.02.01.065-1 TGP; 02.02.01.020-1 bilirrubina total e frações; 02.02.01.042-2 fosfatase alcalina; 02.02.01.032-5 CPK; 02.02.01.038-4 ferritina; 02.02.03.007-5 fator reumatoide; 02.02.03.008-3 proteína C reativa quantitativa; 02.02.02.014-2 TAP, além dos códigos de imagem da tabela SIGTAP acima. Se o exame não estiver nessa lista e você não tiver certeza do código, escreva o nome oficial do procedimento e NÃO invente número: liste em "pendencias" "código SUS a conferir: NOME". Para pletismografia a página acrescenta sozinha, duas linhas abaixo do exame, a linha "CÓDIGO: 0211010022"; não a repita.\n' +
  '3) LME: {"modelo":"lme","arquivo":"lme.pdf","paciente":"","mae":"","peso":"kg só números","altura":"cm só números","medicamentos":[{"nome":"nome + concentração + forma","quantidades":[30,30,30,30,30,30]}],"cid":"I50.0","diagnostico":"","anamnese":"","tratamento_previo":"sim ou nao","relatar":"tratamentos prévios, se sim","incapaz":"nao","responsavel":"","preenchido_por":"medico","raca":"branca|preta|parda|amarela|indigena","etnia":"","telefone":"","telefone2":"","doc_tipo":"cpf ou cns","doc_numero":"","email":""} (até 6 medicamentos, quantidades dos 6 meses). Anamnese direta: "Paciente com [doença] necessita de uso contínuo de [medicamento e concentração] para [objetivo documentado]." Não informe CNES nem estabelecimento (a página usa o HC-UFG).\n' +
  '4) APAC: {"modelo":"apac","arquivo":"apac.pdf","paciente":"","prontuario":"","cns":"","nascimento":"DD/MM/AAAA","sexo":"M ou F","raca":"","mae":"","responsavel":"","ddd":"","telefone":"","endereco":"","municipio":"","ibge":"","uf":"GO","cep":"","procedimentos":[{"codigo":"só se constar na evolução","nome":"","quantidade":1}],"diagnostico":"","cid_principal":"","cid_secundario":"","cid_associado":"","justificativa":"até 2 frases curtas, sem medicações"} (primeiro procedimento é o principal, até 6). SEMPRE preencha nome E código SIGTAP de cada procedimento. Códigos SIGTAP conferidos (use somente quando o procedimento for exatamente este): 02.05.01.003-2 ecocardiografia transtorácica; 02.11.02.003-6 eletrocardiograma; 02.11.02.004-4 monitoramento pelo sistema Holter 24 hs (3 canais); 02.05.02.004-6 ultrassonografia de abdômen total; 02.05.02.005-4 ultrassonografia de aparelho urinário; 02.05.02.012-7 ultrassonografia de tireoide; 02.05.02.013-5 ultrassonografia de tórax (extracardíaca); 02.05.02.009-7 ultrassonografia mamária bilateral; 02.09.01.003-7 esofagogastroduodenoscopia; 02.09.01.002-9 colonoscopia; 02.04.03.015-3 radiografia de tórax (PA e perfil); 02.07.02.001-9 ressonância magnética de coração/aorta c/ cine-RM; 02.11.08.008-0 teste da caminhada de 6 minutos. AIH: preencha sempre "procedimento" (principal solicitado) e "codigo_procedimento" (SIGTAP, 10 dígitos); APAC: sempre nome do procedimento e código SIGTAP. Para qualquer outro procedimento use o nome oficial da tabela SUS e, se não tiver certeza do código, deixe "" e registre em pendencias "confirmar código SIGTAP de <procedimento>"; nunca invente. Justificativa (campo Observações): curta e direta, no máximo 2 frases, só o necessário para quem vai avaliar: diagnóstico/quadro principal com CID-10, achado clínico relevante e a indicação do exame (para que ele é pedido). NÃO cite medicações em uso nem tratamento prévio, exceto se for critério de autorização do próprio procedimento.\n' +
  '5) AIH: {"modelo":"aih","arquivo":"aih.pdf","paciente":"","prontuario":"","cns":"","nascimento":"DD/MM/AAAA","sexo":"M ou F","raca":"","etnia":"","mae":"","responsavel":"","ddd":"","telefone":"","endereco":"","municipio":"","ibge":"","uf":"GO","cep":"","sinais_sintomas":"","condicoes_internacao":"","exames":"principais resultados","diagnostico":"","cid_principal":"","cid_secundario":"","cid_associado":"","procedimento":"","codigo_procedimento":"","clinica":"","carater":"Urgência ou Eletivo"}. Nunca invente código de procedimento.\n' +
  '6) REFERÊNCIA (encaminhamento): {"modelo":"referencia","arquivo":"referencia.pdf","paciente":"","unidade_referencia":"","endereco_unidade":"","servico_destino":"especialidade","motivo":"resumo clínico direto e o que se solicita","cid":""}. Só preencha a parte de retorno (contrarreferência) se a evolução trouxer.\n' +
  '7) ATESTADO: {"modelo":"atestado","arquivo":"atestado.pdf","paciente":"","rg":"","cid":"","dias":"só número","inicio":"DD/MM/AAAA"}. Só preencha CID se o médico mandou.\n' +
  '8) RELATÓRIO MÉDICO: {"modelo":"relatorio","arquivo":"relatorio.pdf","paciente":"","nascimento":"DD/MM/AAAA","cns":"","diagnostico":"com CID-10","paragrafos":["parágrafo 1 (história e diagnóstico)","parágrafo 2 (tratamento atual e evolução)","parágrafo 3 (necessidade/solicitação)"]}. Texto técnico, sucinto e direto, sem inventar dados.\n' +
  '9) CCIH (antimicrobiano restrito): {"modelo":"ccih","arquivo":"ccih.pdf","paciente":"","prontuario":"","idade":"","clinica":"","leito":"","data_internacao":"DD/MM/AAAA","diagnostico":"","antimicrobianos":[{"nome":"nome e concentração","dose":"dose, via e intervalo"}],"duracao":"","indicacao":"profilatica ou terapeutica","local_infeccao":"","cultura":"sim ou nao","microorganismo":""} (até 3 antimicrobianos).\n' +
  '10) TRM-TB: {"modelo":"trm","arquivo":"trm-tb.pdf","paciente":"","cns":"","nascimento":"DD/MM/AAAA","sexo":"M ou F","endereco":"","telefone":"","municipio":"","mae":"","amostra":"ex.: escarro","coleta":"DD/MM/AAAA HH:MM","vulneravel":"sim ou nao","populacoes":["privada","saude","hiv","diabetico","tabagista","drogas","indigena","rua","outros"],"vulneravel_outros":"","caso_novo":["sim"],"retratamento":["sim"],"controle":["sim"],"mes_controle":["1","2","3","4","5","6","outros"],"mes_outros":"","baciloscopia":["sim"],"resultado_baciloscopia":["negativo","+","++","+++","menos9"],"observacoes":""}. Use só os valores listados; em listas marque somente o que consta.\n' +
  '11) RECEITA DE CONTROLE ESPECIAL (psicotrópicos/controlados, 2 vias): {"modelo":"especial","arquivo":"receita-especial.pdf","paciente":"","endereco":"","itens":[{"nome":"CLONAZEPAM 2MG","duracao":"30 DIAS","orientacao":"TOMAR 01 COMPRIMIDO À NOITE."}]}. Separe controlados (aqui) dos demais (receita simples). Mesmo padrão da receita simples: "duracao" = CONTÍNUO ou, se por dias, só a quantidade colada à sigla (ex.: 30CPS), prazo na orientação; a página divide em folhas de 5 itens.\n' +
  '12) PEDIDO SIMPLES (imagem, parecer ou outro pedido sem formulário próprio): {"modelo":"pedido","arquivo":"pedido.pdf","titulo":"Solicitação de ...","paciente":"","itens":["item 1","item 2"],"indicacao":"hipótese e CID-10"}.\n' +
  '13) QUALQUER OUTRO DOCUMENTO (processos): {"modelo":"outro","arquivo":"nome.pdf","titulo":"...","linhas":["..."]} com o conteúdo preenchido, uma linha por item.\n' +
  'Preencha só o que consta na evolução; campo desconhecido fica "" e entra em "pendencias". Data do pedido (Goiânia): ' + hoje() + '. Local, data, nome, CRM e CNS do médico são preenchidos pela página (campo Médico solicitante). Preencha o MÁXIMO de campos possível com os dados da evolução, como o médico faria, em texto sucinto, direto e cobrindo os assuntos principais; o que não constar fica "" e entra em pendencias. Dados do paciente (nome, mãe, CNS, nascimento, endereço, telefone) saem da evolução.\n\n';

  function formatarReceita(doc) {
    const grupos = Array.isArray(doc.grupos) && doc.grupos.length ? doc.grupos : [{ via: doc.via || 'USO ORAL', itens: doc.itens || [] }];
    const todos = grupos.flatMap(g => g.itens || []);
    const larg = Math.max(0, ...todos.map(i => up(i.nome).length));
    const pre = String(todos.length).length + 2;
    let n = 0; const L = [];
    grupos.forEach((g, gi) => {
      if (gi) L.push('');
      L.push(up(g.via || 'USO ORAL').replace(/:?\s*$/, ':')); L.push('');
      (g.itens || []).forEach((i, k, arr) => {
        n++;
        L.push((n + '- ').padEnd(pre) + up(i.nome).padEnd(larg) + ' ' + '-'.repeat(26) + ' ' + up(i.duracao || 'CONTÍNUO').replace(/(\d)\s+([A-ZÇ])/g, '$1$2').replace(/\.?\s*$/, '.'));
        L.push(up(i.orientacao));
        if (k < arr.length - 1) L.push('');
      });
    });
    return { texto: L.join('\n'), via: grupos.map(g => up(g.via || 'USO ORAL').replace(/:\s*$/, '')).join(' / ') };
  }

  function tamanho(texto, largura, altura) {
    const linhas = texto.split('\n'), maior = Math.max(...linhas.map(l => l.length));
    return [12, 11, 10, 9, 8, 7, 6].find(s => maior * 0.6 * s <= largura && linhas.length * s * 1.25 <= altura) || 6;
  }

  function preparar(doc) {
    if (MODELO_FORM.has(doc.modelo)) { const sp = motor.spec(doc); return { texto: sp.texts, mono: {} }; }
    if (doc.modelo === 'receita') {
      const r = formatarReceita(doc);
      return { texto: {
        'Paciente': up(doc.paciente), 'Via ou identificação complementar': r.via, 'Itens': r.texto,
        'Indicação clínica': doc.indicacao || '', 'Local e data': 'GOIÂNIA, GO, ' + hoje(), 'Médico e CRM': medicoTxt()
      }, mono: { 'Itens': tamanho(r.texto, 505, 350) } };
    }
    if (doc.modelo === 'exames') {
      const ini = parseInt(doc.inicio, 10) || 1;
      const CODIGOS_EXAME = [[/pletismografia/i, '0211010022']];
      const SUS_LOCAL = [["hemograma", "02.02.02.038-0"], ["leucograma", "02.02.02.039-8"], ["creatinina(?!.*(clearance|depura))", "02.02.01.031-7"], ["clearance.*creatinina|depura[cç][aã]o.*creatinina", "02.02.05.002-5"], ["ur[eé]ia", "02.02.01.069-4"], ["\\btgo\\b|\\bast\\b|transaminase.*oxal", "02.02.01.064-3"], ["\\btgp\\b|\\balt\\b|transaminase.*pir", "02.02.01.065-1"], ["bilirrubina", "02.02.01.020-1"], ["fosfatase alcalina", "02.02.01.042-2"], ["\\bcpk\\b|creatinofosfoquinase|creatinoquinase", "02.02.01.032-5"], ["ferritina", "02.02.01.038-4"], ["fator reumat|\\bfr\\b", "02.02.03.007-5"], ["prote[ií]na c.{0,3}reativa|\\bpcr\\b", "02.02.03.008-3"], ["\\btap\\b|tempo de protrombina|\\binr\\b", "02.02.02.014-2"], ["ecocardiograma|\\becott?\\b|ecodoppler card", "02.05.01.003-2"], ["eletrocardiograma|\\becg\\b", "02.11.02.003-6"], ["holter", "02.11.02.004-4"], ["(us|ultrassonografia|ecografia).{0,12}abd[oô]men total", "02.05.02.004-6"], ["(us|ultrassonografia).{0,12}(aparelho urin|rins)", "02.05.02.005-4"], ["(us|ultrassonografia).{0,12}tireoide", "02.05.02.012-7"], ["(us|ultrassonografia).{0,12}t[oó]rax", "02.05.02.013-5"], ["(us|ultrassonografia|mamografia).{0,12}mam[aá]ri", "02.05.02.009-7"], ["endoscopia digestiva|\\begd\\b|esofagogastroduodenoscopia", "02.09.01.003-7"], ["colonoscopia", "02.09.01.002-9"], ["(rx|radiografia|raio).{0,6}t[oó]rax", "02.04.03.015-3"], ["ressonância.{0,20}(cora[cç][aã]o|card)", "02.07.02.001-9"], ["caminhada de 6|tc6", "02.11.08.008-0"]].map(x => [new RegExp(x[0], 'i'), x[1]]);
      const comSUS = t => { if (/pletismografia/i.test(t) || /(c[óo]d(igo|\.)?\s*(sus)?\s*:?\s*|sus\s*:?\s*)\d/i.test(t)) return t; const c = SUS_LOCAL.find(x => x[0].test(t)); return c ? t + '  -  SUS ' + c[1] : t; };
      const comCod = t => { const c = CODIGOS_EXAME.find(x => x[0].test(t)); return c && !/c[óo]digo\s*:/i.test(t) ? t + '\n\nCÓDIGO: ' + c[1] + '\n' : t; };
      const lista = (doc.exames || []).map((e, i) => (ini + i) + '- ' + comCod(comSUS(String(e).trim()))).join('\n');
      return { texto: {
        'Paciente': doc.paciente || '', 'Nascimento': doc.nascimento || '', 'Nome da mãe': doc.mae || '',
        'Prontuário ou atendimento': doc.prontuario || '', 'Setor de origem': doc.setor || '', 'Leito': doc.leito || '', 'AGHUX': doc.aghux || '',
        'Exames solicitados': lista, 'Indicação clínica': doc.indicacao || '', 'Data da solicitação': hoje()
      }, mono: { 'Exames solicitados': tamanho(lista, 375, 200) } };
    }
    return null;
  }

  // Desenha os itens da receita dentro da caixa "Itens" do modelo: nome em negrito,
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
          const dur = up(i.duracao || 'CONTÍNUO').replace(/(\d)\s+([A-ZÇ])/g, '$1$2').replace(/\.?\s*$/, '.');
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

function criarMotor(C) {
  const { up, limpar, hoje } = C;
  const S = v => limpar(String(v == null ? '' : v)).replace(/[ \t]+/g, ' ').trim();
  const U = v => up(S(v));
  const dig = v => String(v == null ? '' : v).replace(/\D/g, '');
  const DT = v => { const d = dig(v); return d.length === 8 ? d.slice(0, 2) + '/' + d.slice(2, 4) + '/' + d.slice(4) : S(v); };
  const ESTAB = 'HOSPITAL DAS CLÍNICAS DA UFG', CNES_HC = '2338424';
  const med = () => C.med();
  // textos fixos dos modelos podem citar o médico do painel: {MED_NOME}, {MED_CRM}, {MED_CRM_NUM}, {MED_CNS}
  const comMedico = t => { const m = med(), crm = up(m.crm || ''); return String(t).replace(/\{MED_NOME\}/g, up(m.nome || '')).replace(/\{MED_CRM\}/g, crm).replace(/\{MED_CRM_NUM\}/g, crm.replace(/\D/g, '')).replace(/\{MED_CNS\}/g, String(m.cns || '').replace(/\D/g, '')); };
  const CODIGOS = [[/pletismografia/i, '0211010022']];
  const codigoDe = n => { const c = CODIGOS.find(x => x[0].test(String(n))); return c ? c[1] : ''; };
  const comCodigo = t => { const c = codigoDe(t); return c && !/c[óo]digo\s*:/i.test(t) ? t + '\n\nCÓDIGO: ' + c : t; };

  // ---------- especificações por modelo ----------
  function lme(d) {
    const m = med(), T = {}, R = {}, K = [], draw = [];
    T['CNES'] = dig(d.cnes) || CNES_HC; T['Nome do estabelecimento de saúde'] = U(d.estabelecimento) || ESTAB;
    T['Nome do paciente'] = U(d.paciente); T['Nome da mãe do paciente'] = U(d.mae);
    T['Peso'] = dig(d.peso); T['Altura'] = dig(d.altura);
    const campos = [['Text6', 'Text7', 'Text8', 'Text6a', 'Text7a', 'Text8a'], ['Text10', 'Text11', 'Text12', 'Text10a', 'Text11a', 'Text12a'],
      ['Text14', 'Text15', 'Text16', 'Text14a', 'Text15a', 'Text16a'], ['Text18', 'Text19', 'Text20', 'Text6b', 'Text7b', 'Text8b'],
      ['Text22', 'Text23', 'Text24', 'Text10b', 'Text11b', 'Text12b'], ['Text22a', 'Text23a', 'Text24a', 'Text14b', 'Text15b', 'Text16b']];
    const base = [543.5, 524.4, 505.9, 487.3, 469.5, 451.1];
    (d.medicamentos || []).slice(0, 6).forEach((x, i) => {
      draw.push({ text: U(x.nome), x: 61, y: base[i] + 6.2, size: 9.5, maxw: 303, bold: true });
      const q = Array.isArray(x.quantidades) ? x.quantidades : (x.quantidade != null ? Array(6).fill(x.quantidade) : []);
      campos[i].forEach((c, j) => { const v = dig(q[j]); if (v) T[c] = v.slice(0, 4); });
    });
    T['CID'] = U(d.cid).replace(/[^A-Z0-9.]/g, '').slice(0, 5); T['Diagnóstico'] = S(d.diagnostico); T['Anamnese'] = S(d.anamnese);
    const sim = x => /^s/i.test(S(x));
    R['Tratamentos prévios?'] = sim(d.tratamento_previo) ? '0' : '1';
    if (sim(d.tratamento_previo) && S(d.relatar)) T['tratamentos prévios'] = S(d.relatar);
    R['Incapaz?'] = sim(d.incapaz) ? '1' : '0';
    if (sim(d.incapaz) && S(d.responsavel)) T['Nome do Responsável'] = U(d.responsavel);
    T['Text46'] = m.nome; if (m.cns) T['TextCNS'] = dig(m.cns); T['Today'] = hoje();
    const quem = { paciente: '0', mae: '1', mãe: '1', responsavel: '2', responsável: '2', medico: '3', médico: '3', outro: '4' }[S(d.preenchido_por).toLowerCase()] || '3';
    R['dados complementares'] = quem;
    if (quem === '4') { T['Nome do preencher'] = U(d.outro_nome); if (dig(d.outro_cpf)) T['CPF preencher'] = DT0(d.outro_cpf); }
    const raca = { branca: '0', amarela: '1', preta: '2', indigena: '3', indígena: '3', parda: '4' }[S(d.raca).toLowerCase()];
    if (raca) R['Radio Button1'] = raca; if (raca === '3' && S(d.etnia)) T['Etnia'] = U(d.etnia);
    if (dig(d.telefone)) T['Telefone I'] = fone(d.telefone); if (dig(d.telefone2)) T['Telefone II'] = fone(d.telefone2);
    const dt = /cns/i.test(S(d.doc_tipo)) ? 'CNS' : /cpf/i.test(S(d.doc_tipo)) ? 'CPF' : '';
    if (dt && dig(d.doc_numero)) { R['Documentos'] = dt; T['Text25b'] = dt === 'CPF' ? DT0(d.doc_numero) : dig(d.doc_numero); }
    if (S(d.email)) T['email'] = S(d.email).toLowerCase();
    draw.push({ text: m.nome, x: 398, y: 205.5, size: 6.5 }, { text: m.crm, x: 398, y: 198, size: 6.5 });
    return { tpl: 'lme', texts: T, radios: R, checks: K, draw, multi: ['Anamnese', 'tratamentos prévios'],
      remove: ['MENU', 'Salvar como', 'Limpar todos os campos digitados no LME', 'Limpar somente os dados do paciente mantendo as informações de quem preencheu o LME',
        'PCDT publicados em versão final pelo Ministério da Saúde', 'Busca CNES', 'Digitar manualmente', 'Listar medicamentos', 'Hoje', 'Text2', 'suporte', 'med1', 'Text25a',
        'Selecao med 1', 'Selecao med 2', 'Selecao med 3', 'Selecao med 4', 'Selecao med 5', 'Selecao med 6'] };
  }
  const DT0 = v => { const d = dig(v); return d.length === 11 ? d.slice(0, 3) + '.' + d.slice(3, 6) + '.' + d.slice(6, 9) + '-' + d.slice(9) : S(v); };
  const fone = v => { const d = dig(v); return d.length >= 10 ? '(' + d.slice(0, 2) + ') ' + d.slice(2, d.length - 4) + '-' + d.slice(-4) : S(v); };

  function apac(d) {
    const m = med(), T = {}, R = {}, K = [], datas = [];
    T['01 Estabelecimento solicitante'] = U(d.estabelecimento) || ESTAB; T['02 CNES'] = dig(d.cnes) || CNES_HC;
    T['03 Nome do paciente'] = U(d.paciente); T['04 Prontuário'] = S(d.prontuario); T['05 CNS'] = dig(d.cns).slice(0, 15);
    const sx = U(d.sexo); if (sx.startsWith('M')) K.push('07 Masculino'); else if (sx.startsWith('F')) K.push('07 Feminino');
    T['08 Raça ou cor'] = U(d.raca); T['09 Nome da mãe'] = U(d.mae);
    if (dig(d.ddd)) T['10 DDD'] = dig(d.ddd).slice(0, 2); if (dig(d.telefone)) T['10 Telefone'] = dig(d.telefone).slice(-9);
    T['11 Responsável'] = U(d.responsavel);
    T['13 Endereço'] = U(d.endereco); T['14 Município'] = U(d.municipio); T['15 Código IBGE'] = dig(d.ibge); T['16 UF'] = U(d.uf).slice(0, 2); T['17 CEP'] = dig(d.cep).slice(0, 8);
    const procs = Array.isArray(d.procedimentos) ? d.procedimentos : [];
    const trio = [['18 Código do procedimento', '19 Nome do procedimento', '20 Quantidade'], ['21 Código do procedimento', '22 Nome do procedimento', '23 Quantidade'],
      ['24 Código do procedimento', '25 Nome do procedimento', '26 Quantidade'], ['27 Código do procedimento', '28 Nome do procedimento', '29 Quantidade'],
      ['30 Código do procedimento', '31 Nome do procedimento', '32 Quantidade'], ['33 Código do procedimento', '34 Nome do procedimento', '35 Quantidade']];
    procs.slice(0, 6).forEach((p, i) => {
      const cod = dig(p.codigo) || codigoDe(p.nome); if (cod) T[trio[i][0]] = cod.slice(0, 10); T[trio[i][1]] = U(p.nome); T[trio[i][2]] = dig(p.quantidade) || '1';
    });
    T['36 Descrição do diagnóstico'] = U(d.diagnostico); T['37 CID principal'] = U(d.cid_principal); T['38 CID secundário'] = U(d.cid_secundario); T['39 CID causas associadas'] = U(d.cid_associado);
    T['40 Observações e justificativa'] = S(d.justificativa);
    T['41 Profissional solicitante'] = m.nome; K.push(dig(m.cns) ? '43 CNS' : '43 CPF'); if (dig(m.cns)) T['44 Documento solicitante'] = dig(m.cns);
    T['45 Assinatura e carimbo solicitante'] = m.nome + (m.crm ? ' - ' + m.crm : '');
    datas.push({ field: '06 Data de nascimento', seg: [[302, 323], [327, 347], [351, 389]], val: DT(d.nascimento), dy: 2.7 },
               { field: '42 Data da solicitação', seg: [[278, 300], [305, 322], [326, 366]], val: hoje(), dy: 4 });
    return { tpl: 'apac', texts: T, radios: R, checks: K, datas, draw: [], multi: ['40 Observações e justificativa'], remove: [] };
  }

  function aih(d) {
    const m = med(), T = {}, R = {}, K = [], datas = [];
    T['01 Estabelecimento solicitante'] = U(d.estabelecimento) || ESTAB; T['02 CNES'] = dig(d.cnes) || CNES_HC;
    if (S(d.executante)) T['03 Estabelecimento executante'] = U(d.executante); if (dig(d.cnes_executante)) T['04 CNES'] = dig(d.cnes_executante);
    T['05 Nome do paciente'] = U(d.paciente); T['06 Prontuário'] = S(d.prontuario); T['07 CNS'] = dig(d.cns).slice(0, 15);
    T['08 Nascimento'] = DT(d.nascimento);
    const sx = U(d.sexo); if (sx.startsWith('M')) K.push('09 Masculino'); else if (sx.startsWith('F')) K.push('09 Feminino');
    T['10 Raça ou cor'] = U(d.raca); T['10.1 Etnia'] = U(d.etnia); T['11 Nome da mãe'] = U(d.mae);
    if (dig(d.ddd)) T['12 DDD'] = dig(d.ddd).slice(0, 2); if (dig(d.telefone)) T['12 Telefone'] = dig(d.telefone).slice(-9);
    T['13 Responsável'] = U(d.responsavel);
    T['15 Endereço'] = U(d.endereco); T['16 Município'] = U(d.municipio); T['17 Código IBGE'] = dig(d.ibge); T['18 UF'] = U(d.uf).slice(0, 2); T['19 CEP'] = dig(d.cep).slice(0, 8);
    T['20 Sinais e sintomas'] = S(d.sinais_sintomas); T['21 Condições que justificam a internação'] = S(d.condicoes_internacao); T['22 Resultados de exames'] = S(d.exames);
    T['23 Diagnóstico inicial'] = U(d.diagnostico); T['24 CID principal'] = U(d.cid_principal); T['25 CID secundário'] = U(d.cid_secundario); T['26 CID associado'] = U(d.cid_associado);
    T['27 Procedimento'] = U(d.procedimento); const cp = dig(d.codigo_procedimento) || codigoDe(d.procedimento); if (cp) T['28 Código procedimento'] = cp.slice(0, 10);
    T['29 Clínica'] = U(d.clinica); T['30 Caráter'] = U(d.carater);
    if (dig(m.cns)) { K.push('31 CNS'); T['32 Documento solicitante'] = dig(m.cns); } else K.push('31 CPF');
    T['33 Profissional solicitante'] = m.nome; T['34 Data solicitação'] = hoje(); T['35 Identificação e carimbo'] = m.nome + (m.crm ? ' - ' + m.crm : '');
    return { tpl: 'aih', texts: T, radios: R, checks: K, datas, draw: [], multi: ['20 Sinais e sintomas', '21 Condições que justificam a internação', '22 Resultados de exames'], remove: [] };
  }

  function referencia(d) {
    const m = med(), T = {};
    T['Nome - referência'] = U(d.paciente); T['Unidade de origem'] = U(d.unidade_origem) || ESTAB; T['Unidade de referência'] = U(d.unidade_referencia);
    T['Endereço'] = U(d.endereco_unidade); T['Serviço de destino'] = U(d.servico_destino); T['Motivo do encaminhamento'] = S(d.motivo);
    T['CID'] = U(d.cid); T['Data do encaminhamento'] = hoje(); T['Profissional - referência'] = m.nome + (m.crm ? '\n' + m.crm : '');
    // contrarreferência: preenchida pelo serviço de destino; só entra se informada
    const cr = { 'Nome - contrarreferência': d.nome_retorno, 'Registro na origem': d.registro_origem, 'Registro na referência': d.registro_referencia, 'Data de apresentação': d.data_apresentacao,
      'Hora de apresentação': d.hora_apresentacao, 'Unidade de referência - retorno': d.unidade_retorno, 'Retorno para': d.retorno_para, 'Parecer': d.parecer, 'Tratamento e recomendações': d.tratamento };
    for (const [k, v] of Object.entries(cr)) if (S(v)) T[k] = S(v);
    return { tpl: 'referencia', texts: T, radios: {}, checks: [], datas: [], draw: [], multi: ['Motivo do encaminhamento', 'Parecer', 'Tratamento e recomendações', 'Profissional - referência'], remove: [] };
  }

  function pedido(d) {
    const m = med(), T = {};
    T['Paciente'] = U(d.paciente); T['Via ou identificação complementar'] = U(d.titulo) || 'SOLICITAÇÃO';
    T['Itens'] = (d.itens || []).map((x, i) => (i + 1) + '- ' + comCodigo(S(x))).join('\n\n');
    T['Indicação clínica'] = S(d.indicacao) ? 'Indicação clínica: ' + S(d.indicacao) : ''; T['Local e data'] = 'GOIÂNIA, GO, ' + hoje(); T['Médico e CRM'] = m.nome + (m.crm ? '  |  ' + m.crm : '') + (dig(m.cns) ? '  |  CNS ' + dig(m.cns) : '');
    return { tpl: 'pedido', texts: T, radios: {}, checks: [], datas: [], draw: [], multi: ['Itens', 'Indicação clínica'], remove: [] };
  }
  const MODELOS_ACRO = { lme, apac, aih, referencia, pedido };

  // ---------- modelos por sobreposição (PDFs sem campos) ----------
  const OPS = {"lme": {"ops": [{"t": "txt", "k": "cnes", "x": 40, "y": 192, "w": 160, "s": 9, "f": "H", "al": "l", "up": false}, {"t": "txt", "k": "estabelecimento", "x": 220, "y": 192, "w": 335, "s": 9, "f": "H", "al": "l", "up": false}, {"t": "txt", "k": "paciente", "x": 40, "y": 219, "w": 420, "s": 10, "f": "H", "al": "l", "up": false}, {"t": "txt", "k": "mae", "x": 40, "y": 247, "w": 420, "s": 10, "f": "H", "al": "l", "up": false}, {"t": "txt", "k": "peso", "x": 484, "y": 222, "w": 50, "s": 9, "f": "H", "al": "l", "up": false}, {"t": "txt", "k": "altura", "x": 485, "y": 248, "w": 50, "s": 9, "f": "H", "al": "l", "up": false}, {"t": "txt", "k": "med0", "x": 60, "y": 292.85, "w": 305, "s": 9, "f": "H", "al": "l", "up": false}, {"t": "txt", "k": "med0q0", "x": 384.65, "y": 292.85, "w": 26.9, "s": 9, "f": "H", "al": "c", "up": false}, {"t": "txt", "k": "med0q1", "x": 416.70000000000005, "y": 292.85, "w": 31.200000000000003, "s": 9, "f": "H", "al": "c", "up": false}, {"t": "txt", "k": "med0q2", "x": 450.0, "y": 292.85, "w": 29.4, "s": 9, "f": "H", "al": "c", "up": false}, {"t": "txt", "k": "med0q3", "x": 481.7, "y": 292.85, "w": 28.0, "s": 9, "f": "H", "al": "c", "up": false}, {"t": "txt", "k": "med0q4", "x": 512.6, "y": 292.85, "w": 27.2, "s": 9, "f": "H", "al": "c", "up": false}, {"t": "txt", "k": "med0q5", "x": 544.3000000000001, "y": 292.85, "w": 29.4, "s": 9, "f": "H", "al": "c", "up": false}, {"t": "txt", "k": "med1", "x": 60, "y": 311.75, "w": 305, "s": 9, "f": "H", "al": "l", "up": false}, {"t": "txt", "k": "med1q0", "x": 384.65, "y": 311.75, "w": 26.9, "s": 9, "f": "H", "al": "c", "up": false}, {"t": "txt", "k": "med1q1", "x": 416.70000000000005, "y": 311.75, "w": 31.200000000000003, "s": 9, "f": "H", "al": "c", "up": false}, {"t": "txt", "k": "med1q2", "x": 450.0, "y": 311.75, "w": 29.4, "s": 9, "f": "H", "al": "c", "up": false}, {"t": "txt", "k": "med1q3", "x": 481.7, "y": 311.75, "w": 28.0, "s": 9, "f": "H", "al": "c", "up": false}, {"t": "txt", "k": "med1q4", "x": 512.6, "y": 311.75, "w": 27.2, "s": 9, "f": "H", "al": "c", "up": false}, {"t": "txt", "k": "med1q5", "x": 544.3000000000001, "y": 311.75, "w": 29.4, "s": 9, "f": "H", "al": "c", "up": false}, {"t": "txt", "k": "med2", "x": 60, "y": 330.2, "w": 305, "s": 9, "f": "H", "al": "l", "up": false}, {"t": "txt", "k": "med2q0", "x": 384.65, "y": 330.2, "w": 26.9, "s": 9, "f": "H", "al": "c", "up": false}, {"t": "txt", "k": "med2q1", "x": 416.70000000000005, "y": 330.2, "w": 31.200000000000003, "s": 9, "f": "H", "al": "c", "up": false}, {"t": "txt", "k": "med2q2", "x": 450.0, "y": 330.2, "w": 29.4, "s": 9, "f": "H", "al": "c", "up": false}, {"t": "txt", "k": "med2q3", "x": 481.7, "y": 330.2, "w": 28.0, "s": 9, "f": "H", "al": "c", "up": false}, {"t": "txt", "k": "med2q4", "x": 512.6, "y": 330.2, "w": 27.2, "s": 9, "f": "H", "al": "c", "up": false}, {"t": "txt", "k": "med2q5", "x": 544.3000000000001, "y": 330.2, "w": 29.4, "s": 9, "f": "H", "al": "c", "up": false}, {"t": "txt", "k": "med3", "x": 60, "y": 347.9, "w": 305, "s": 9, "f": "H", "al": "l", "up": false}, {"t": "txt", "k": "med3q0", "x": 384.65, "y": 347.9, "w": 26.9, "s": 9, "f": "H", "al": "c", "up": false}, {"t": "txt", "k": "med3q1", "x": 416.70000000000005, "y": 347.9, "w": 31.200000000000003, "s": 9, "f": "H", "al": "c", "up": false}, {"t": "txt", "k": "med3q2", "x": 450.0, "y": 347.9, "w": 29.4, "s": 9, "f": "H", "al": "c", "up": false}, {"t": "txt", "k": "med3q3", "x": 481.7, "y": 347.9, "w": 28.0, "s": 9, "f": "H", "al": "c", "up": false}, {"t": "txt", "k": "med3q4", "x": 512.6, "y": 347.9, "w": 27.2, "s": 9, "f": "H", "al": "c", "up": false}, {"t": "txt", "k": "med3q5", "x": 544.3000000000001, "y": 347.9, "w": 29.4, "s": 9, "f": "H", "al": "c", "up": false}, {"t": "txt", "k": "med4", "x": 60, "y": 366.29999999999995, "w": 305, "s": 9, "f": "H", "al": "l", "up": false}, {"t": "txt", "k": "med4q0", "x": 384.65, "y": 366.29999999999995, "w": 26.9, "s": 9, "f": "H", "al": "c", "up": false}, {"t": "txt", "k": "med4q1", "x": 416.70000000000005, "y": 366.29999999999995, "w": 31.200000000000003, "s": 9, "f": "H", "al": "c", "up": false}, {"t": "txt", "k": "med4q2", "x": 450.0, "y": 366.29999999999995, "w": 29.4, "s": 9, "f": "H", "al": "c", "up": false}, {"t": "txt", "k": "med4q3", "x": 481.7, "y": 366.29999999999995, "w": 28.0, "s": 9, "f": "H", "al": "c", "up": false}, {"t": "txt", "k": "med4q4", "x": 512.6, "y": 366.29999999999995, "w": 27.2, "s": 9, "f": "H", "al": "c", "up": false}, {"t": "txt", "k": "med4q5", "x": 544.3000000000001, "y": 366.29999999999995, "w": 29.4, "s": 9, "f": "H", "al": "c", "up": false}, {"t": "txt", "k": "med5", "x": 60, "y": 385.35, "w": 305, "s": 9, "f": "H", "al": "l", "up": false}, {"t": "txt", "k": "med5q0", "x": 384.65, "y": 385.35, "w": 26.9, "s": 9, "f": "H", "al": "c", "up": false}, {"t": "txt", "k": "med5q1", "x": 416.70000000000005, "y": 385.35, "w": 31.200000000000003, "s": 9, "f": "H", "al": "c", "up": false}, {"t": "txt", "k": "med5q2", "x": 450.0, "y": 385.35, "w": 29.4, "s": 9, "f": "H", "al": "c", "up": false}, {"t": "txt", "k": "med5q3", "x": 481.7, "y": 385.35, "w": 28.0, "s": 9, "f": "H", "al": "c", "up": false}, {"t": "txt", "k": "med5q4", "x": 512.6, "y": 385.35, "w": 27.2, "s": 9, "f": "H", "al": "c", "up": false}, {"t": "txt", "k": "med5q5", "x": 544.3000000000001, "y": 385.35, "w": 29.4, "s": 9, "f": "H", "al": "c", "up": false}, {"t": "txt", "k": "cid", "x": 42, "y": 417, "w": 56, "s": 10, "f": "H", "al": "l", "up": true}, {"t": "txt", "k": "diagnostico", "x": 112, "y": 417, "w": 445, "s": 9.5, "f": "H", "al": "l", "up": false}, {"t": "area", "k": "anamnese", "x": 40, "y": 444, "w": 517, "h": 46, "s": 9, "lh": 1.2, "f": "H", "pre": false}, {"t": "x", "k": "tratamento_previo", "v": "nao", "x": 50, "y": 512.7}, {"t": "x", "k": "tratamento_previo", "v": "sim", "x": 92, "y": 512.7}, {"t": "txt", "k": "relatar", "x": 146, "y": 515, "w": 410, "s": 8.5, "f": "H", "al": "l", "up": false}, {"t": "x", "k": "incapaz", "v": "nao", "x": 50, "y": 571}, {"t": "x", "k": "incapaz", "v": "sim", "x": 87.8, "y": 571}, {"t": "txt", "k": "responsavel", "x": 312, "y": 578, "w": 245, "s": 9, "f": "H", "al": "l", "up": false}, {"t": "fix", "text": "{MED_NOME}", "x": 42, "y": 620, "s": 10, "f": "H", "al": "l", "w": null}, {"t": "fix", "text": "{MED_CNS}", "x": 42, "y": 649, "s": 10, "f": "H", "al": "l", "w": null}, {"t": "txt", "k": "data", "x": 298, "y": 650, "w": 72, "s": 10, "f": "H", "al": "l", "up": false}, {"t": "fix", "text": "{MED_NOME}", "x": 397, "y": 647, "s": 6.5, "f": "H", "al": "l", "w": null}, {"t": "fix", "text": "{MED_CRM}", "x": 397, "y": 654.5, "s": 6.5, "f": "H", "al": "l", "w": null}, {"t": "x", "k": "preenchido_por", "v": "paciente", "x": 232.5, "y": 674.5}, {"t": "x", "k": "preenchido_por", "v": "mae", "x": 280.7, "y": 674.5}, {"t": "x", "k": "preenchido_por", "v": "responsavel", "x": 357, "y": 674.5}, {"t": "x", "k": "preenchido_por", "v": "medico", "x": 487.8, "y": 674.5}, {"t": "x", "k": "preenchido_por", "v": "outro", "x": 48.5, "y": 688}, {"t": "txt", "k": "outro_nome", "x": 134, "y": 690, "w": 220, "s": 8.5, "f": "H", "al": "l", "up": false}, {"t": "txt", "k": "outro_cpf", "x": 386, "y": 692, "w": 172, "s": 9, "f": "H", "al": "l", "up": false}, {"t": "x", "k": "raca", "v": "branca", "x": 48.5, "y": 719.2}, {"t": "x", "k": "raca", "v": "preta", "x": 48.5, "y": 731.8}, {"t": "x", "k": "raca", "v": "parda", "x": 48.5, "y": 746.5}, {"t": "x", "k": "raca", "v": "amarela", "x": 101.6, "y": 721.2}, {"t": "x", "k": "raca", "v": "indigena", "x": 101.6, "y": 733.6}, {"t": "txt", "k": "etnia", "x": 199, "y": 737, "w": 158, "s": 8.5, "f": "H", "al": "l", "up": false}, {"t": "txt", "k": "telefone", "x": 384, "y": 724, "w": 172, "s": 10, "f": "H", "al": "l", "up": false}, {"t": "x", "k": "doc_tipo", "v": "cpf", "x": 48.5, "y": 772.7}, {"t": "x", "k": "doc_tipo", "v": "cns", "x": 91.7, "y": 772.7}, {"t": "txt", "k": "doc_numero", "x": 282, "y": 778, "w": 88, "s": 9, "f": "H", "al": "l", "up": false}, {"t": "txt", "k": "email", "x": 42, "y": 802, "w": 328, "s": 9.5, "f": "H", "al": "l", "up": false}]}, "atestado": {"ops": [{"t": "txt", "k": "paciente", "x": 245, "y": 178.5, "w": 144, "s": 10.5, "f": "T", "al": "l", "up": false, "next": "paciente2"}, {"t": "txt", "k": "paciente2", "x": 12, "y": 204, "w": 378, "s": 10.5, "f": "T", "al": "l", "up": false}, {"t": "txt", "k": "rg", "x": 133, "y": 230.5, "w": 245, "s": 10.5, "f": "T", "al": "l", "up": false}, {"t": "txt", "k": "cid", "x": 213, "y": 285, "w": 84, "s": 10.5, "f": "T", "al": "l", "up": false}, {"t": "txt", "k": "dias", "x": 282, "y": 310.8, "w": 40, "s": 10.5, "f": "T", "al": "c", "up": false}, {"t": "txt", "k": "inicio", "x": 12, "y": 337, "w": 200, "s": 10.5, "f": "T", "al": "l", "up": false}, {"t": "cobre", "x0": 320, "y0": 353, "x1": 363, "y1": 367.5}, {"t": "txt", "k": "dia", "x": 197, "y": 366.8, "w": 32, "s": 10.5, "f": "T", "al": "c", "up": false}, {"t": "txt", "k": "mes", "x": 267, "y": 366.8, "w": 80, "s": 10.5, "f": "T", "al": "c", "up": false}, {"t": "fix", "text": "2026", "x": 326, "y": 366.5, "s": 10.5, "f": "T", "al": "l", "w": null}, {"t": "fix", "text": "{MED_NOME}", "x": 12, "y": 447, "s": 8, "f": "T", "al": "l", "w": null}, {"t": "fix", "text": "{MED_CRM_NUM}", "x": 250, "y": 488.5, "s": 10.5, "f": "T", "al": "l", "w": null}, {"t": "txt", "k": "paciente", "x": 676.5, "y": 178.5, "w": 144, "s": 10.5, "f": "T", "al": "l", "up": false, "next": "paciente2"}, {"t": "txt", "k": "paciente2", "x": 443.5, "y": 204, "w": 378, "s": 10.5, "f": "T", "al": "l", "up": false}, {"t": "txt", "k": "rg", "x": 564.5, "y": 230.5, "w": 245, "s": 10.5, "f": "T", "al": "l", "up": false}, {"t": "txt", "k": "cid", "x": 644.5, "y": 285, "w": 84, "s": 10.5, "f": "T", "al": "l", "up": false}, {"t": "txt", "k": "dias", "x": 713.5, "y": 310.8, "w": 40, "s": 10.5, "f": "T", "al": "c", "up": false}, {"t": "txt", "k": "inicio", "x": 443.5, "y": 337, "w": 200, "s": 10.5, "f": "T", "al": "l", "up": false}, {"t": "cobre", "x0": 751.5, "y0": 353, "x1": 794.5, "y1": 367.5}, {"t": "txt", "k": "dia", "x": 628.5, "y": 366.8, "w": 32, "s": 10.5, "f": "T", "al": "c", "up": false}, {"t": "txt", "k": "mes", "x": 698.5, "y": 366.8, "w": 80, "s": 10.5, "f": "T", "al": "c", "up": false}, {"t": "fix", "text": "2026", "x": 757.5, "y": 366.5, "s": 10.5, "f": "T", "al": "l", "w": null}, {"t": "fix", "text": "{MED_NOME}", "x": 443.5, "y": 447, "s": 8, "f": "T", "al": "l", "w": null}, {"t": "fix", "text": "{MED_CRM_NUM}", "x": 681.5, "y": 488.5, "s": 10.5, "f": "T", "al": "l", "w": null}]}, "ccih": {"ops": [{"t": "txt", "k": "paciente", "x": 49.9, "y": 136.4, "w": 161.1, "s": 9, "f": "H", "al": "l", "up": false}, {"t": "txt", "k": "prontuario", "x": 252.2, "y": 136.4, "w": 46.900000000000034, "s": 9, "f": "H", "al": "l", "up": false}, {"t": "txt", "k": "idade", "x": 48.8, "y": 148.5, "w": 91.50000000000001, "s": 9, "f": "H", "al": "l", "up": false}, {"t": "txt", "k": "clinica", "x": 175.6, "y": 148.5, "w": 66.6, "s": 9, "f": "H", "al": "l", "up": false}, {"t": "txt", "k": "leito", "x": 268.3, "y": 148.5, "w": 31.80000000000001, "s": 9, "f": "H", "al": "l", "up": false}, {"t": "txt", "k": "int_dia", "x": 113.9, "y": 160.70000000000002, "w": 26.80000000000001, "s": 9, "f": "H", "al": "c", "up": false}, {"t": "txt", "k": "int_mes", "x": 147.6, "y": 160.70000000000002, "w": 26.80000000000001, "s": 9, "f": "H", "al": "c", "up": false}, {"t": "txt", "k": "int_ano", "x": 181.3, "y": 160.70000000000002, "w": 26.799999999999983, "s": 9, "f": "H", "al": "c", "up": false}, {"t": "txt", "k": "diagnostico", "x": 245.8, "y": 160.70000000000002, "w": 51.69999999999999, "s": 8, "f": "H", "al": "l", "up": false, "next": "diagnostico2"}, {"t": "txt", "k": "diagnostico2", "x": 23.4, "y": 173.0, "w": 270.6, "s": 8, "f": "H", "al": "l", "up": false}, {"t": "txt", "k": "anti0", "x": 28.4, "y": 197.3, "w": 91.5, "s": 9, "f": "H", "al": "l", "up": false}, {"t": "txt", "k": "dose0", "x": 160.3, "y": 197.3, "w": 61.69999999999999, "s": 8, "f": "H", "al": "l", "up": false}, {"t": "txt", "k": "anti1", "x": 28.4, "y": 209.60000000000002, "w": 91.5, "s": 9, "f": "H", "al": "l", "up": false}, {"t": "txt", "k": "dose1", "x": 160.3, "y": 209.60000000000002, "w": 61.69999999999999, "s": 8, "f": "H", "al": "l", "up": false}, {"t": "txt", "k": "anti2", "x": 28.4, "y": 221.8, "w": 91.5, "s": 9, "f": "H", "al": "l", "up": false}, {"t": "txt", "k": "dose2", "x": 160.3, "y": 221.8, "w": 61.69999999999999, "s": 8, "f": "H", "al": "l", "up": false}, {"t": "txt", "k": "duracao", "x": 156.1, "y": 246.20000000000002, "w": 141.20000000000002, "s": 9, "f": "H", "al": "l", "up": false, "next": "duracao2"}, {"t": "txt", "k": "duracao2", "x": 23.4, "y": 258.40000000000003, "w": 270.6, "s": 9, "f": "H", "al": "l", "up": false}, {"t": "txt", "k": "local", "x": 95.6, "y": 307.3, "w": 196.00000000000003, "s": 9, "f": "H", "al": "l", "up": false}, {"t": "txt", "k": "microorganismo", "x": 140.6, "y": 356.1, "w": 151.20000000000002, "s": 9, "f": "H", "al": "l", "up": false, "next": "microorganismo2"}, {"t": "txt", "k": "microorganismo2", "x": 23.4, "y": 368.40000000000003, "w": 270.6, "s": 9, "f": "H", "al": "l", "up": false}, {"t": "x", "k": "indicacao", "v": "profilatica", "x": 97, "y": 280}, {"t": "x", "k": "indicacao", "v": "terapeutica", "x": 205, "y": 280}, {"t": "x", "k": "cultura", "v": "sim", "x": 90.5, "y": 329}, {"t": "x", "k": "cultura", "v": "nao", "x": 151.5, "y": 329}, {"t": "fix", "text": "{MED_NOME} - {MED_CRM}", "x": 129, "y": 466, "s": 6.2, "f": "H", "al": "c", "w": null}, {"t": "txt", "k": "paciente", "x": 507.6, "y": 140.70000000000002, "w": 161.19999999999993, "s": 9, "f": "H", "al": "l", "up": false}, {"t": "txt", "k": "prontuario", "x": 709.7, "y": 140.70000000000002, "w": 41.799999999999955, "s": 9, "f": "H", "al": "l", "up": false}, {"t": "txt", "k": "idade", "x": 503.0, "y": 152.8, "w": 91.60000000000002, "s": 9, "f": "H", "al": "l", "up": false}, {"t": "txt", "k": "clinica", "x": 623.0, "y": 152.8, "w": 66.60000000000002, "s": 9, "f": "H", "al": "l", "up": false}, {"t": "txt", "k": "leito", "x": 710.9, "y": 152.8, "w": 31.800000000000068, "s": 9, "f": "H", "al": "l", "up": false}, {"t": "txt", "k": "int_dia", "x": 570.85, "y": 165.10000000000002, "w": 26.700000000000045, "s": 9, "f": "H", "al": "c", "up": false}, {"t": "txt", "k": "int_mes", "x": 604.55, "y": 165.10000000000002, "w": 26.699999999999932, "s": 9, "f": "H", "al": "c", "up": false}, {"t": "txt", "k": "int_ano", "x": 638.2, "y": 165.10000000000002, "w": 26.800000000000068, "s": 9, "f": "H", "al": "c", "up": false}, {"t": "txt", "k": "diagnostico", "x": 702.7, "y": 165.10000000000002, "w": 51.69999999999993, "s": 8, "f": "H", "al": "l", "up": false, "next": "diagnostico2"}, {"t": "txt", "k": "diagnostico2", "x": 480.3, "y": 177.3, "w": 270.59999999999997, "s": 8, "f": "H", "al": "l", "up": false}, {"t": "txt", "k": "anti0", "x": 485.3, "y": 201.70000000000002, "w": 91.49999999999994, "s": 9, "f": "H", "al": "l", "up": false}, {"t": "txt", "k": "dose0", "x": 617.2, "y": 201.70000000000002, "w": 61.799999999999955, "s": 8, "f": "H", "al": "l", "up": false}, {"t": "txt", "k": "anti1", "x": 485.3, "y": 213.9, "w": 91.49999999999994, "s": 9, "f": "H", "al": "l", "up": false}, {"t": "txt", "k": "dose1", "x": 617.2, "y": 213.9, "w": 61.799999999999955, "s": 8, "f": "H", "al": "l", "up": false}, {"t": "txt", "k": "anti2", "x": 485.3, "y": 226.10000000000002, "w": 91.49999999999994, "s": 9, "f": "H", "al": "l", "up": false}, {"t": "txt", "k": "dose2", "x": 617.2, "y": 226.10000000000002, "w": 61.799999999999955, "s": 8, "f": "H", "al": "l", "up": false}, {"t": "txt", "k": "duracao", "x": 613.0, "y": 250.5, "w": 141.20000000000005, "s": 9, "f": "H", "al": "l", "up": false, "next": "duracao2"}, {"t": "txt", "k": "duracao2", "x": 480.3, "y": 262.7, "w": 270.59999999999997, "s": 9, "f": "H", "al": "l", "up": false}, {"t": "txt", "k": "local", "x": 552.6, "y": 299.40000000000003, "w": 195.89999999999998, "s": 9, "f": "H", "al": "l", "up": false}, {"t": "txt", "k": "microorganismo", "x": 597.5, "y": 348.2, "w": 151.20000000000005, "s": 9, "f": "H", "al": "l", "up": false, "next": "microorganismo2"}, {"t": "txt", "k": "microorganismo2", "x": 480.3, "y": 360.40000000000003, "w": 270.59999999999997, "s": 9, "f": "H", "al": "l", "up": false}, {"t": "x", "k": "indicacao", "v": "profilatica", "x": 554, "y": 284}, {"t": "x", "k": "indicacao", "v": "terapeutica", "x": 661.5, "y": 284}, {"t": "x", "k": "cultura", "v": "sim", "x": 547.5, "y": 321}, {"t": "x", "k": "cultura", "v": "nao", "x": 608.5, "y": 321}, {"t": "fix", "text": "{MED_NOME} - {MED_CRM}", "x": 613, "y": 472, "s": 6.2, "f": "H", "al": "c", "w": null}]}, "especial": {"ops": [{"t": "fix", "text": "{MED_NOME}", "x": 142.5, "y": 117.6, "s": 9, "f": "H", "al": "l", "w": null}, {"t": "fix", "text": "{MED_CRM}", "x": 68.7, "y": 131.6, "s": 9, "f": "H", "al": "l", "w": null}, {"t": "txt", "k": "paciente", "x": 86, "y": 240.7, "w": 310, "s": 9, "f": "H", "al": "l", "up": true}, {"t": "txt", "k": "endereco", "x": 92, "y": 254.6, "w": 305, "s": 9, "f": "H", "al": "l", "up": false}, {"t": "rx", "k": "itens", "x": 43, "y": 296, "w": 355, "h": 164, "s": 11}, {"t": "fix", "text": "{MED_NOME}", "x": 545.1, "y": 117.6, "s": 9, "f": "H", "al": "l", "w": null}, {"t": "fix", "text": "{MED_CRM}", "x": 471.3, "y": 131.6, "s": 9, "f": "H", "al": "l", "w": null}, {"t": "txt", "k": "paciente", "x": 488.6, "y": 244.0, "w": 310, "s": 9, "f": "H", "al": "l", "up": true}, {"t": "txt", "k": "endereco", "x": 494.6, "y": 257.9, "w": 305, "s": 9, "f": "H", "al": "l", "up": false}, {"t": "rx", "k": "itens", "x": 445.6, "y": 299.3, "w": 355, "h": 160.7, "s": 11}]}, "trm": {"ops": [{"t": "txt", "k": "paciente", "x": 193.391, "y": 302.99876377952796, "w": 166.609, "s": 9, "f": "H", "al": "l", "up": false}, {"t": "txt", "k": "cns", "x": 172.425, "y": 316.948763779528, "w": 187.575, "s": 9, "f": "H", "al": "l", "up": false}, {"t": "txt", "k": "nascimento", "x": 459.63300000000004, "y": 316.948763779528, "w": 48.36699999999996, "s": 9, "f": "H", "al": "l", "up": false}, {"t": "txt", "k": "endereco", "x": 145.73, "y": 329.68076377952804, "w": 214.27, "s": 9, "f": "H", "al": "l", "up": false}, {"t": "txt", "k": "telefone", "x": 411.79, "y": 329.68076377952804, "w": 96.20999999999998, "s": 9, "f": "H", "al": "l", "up": false}, {"t": "txt", "k": "municipio", "x": 149.27000000000004, "y": 343.59876377952804, "w": 98.72999999999996, "s": 9, "f": "H", "al": "l", "up": false}, {"t": "txt", "k": "mae", "x": 370.591, "y": 343.59876377952804, "w": 137.409, "s": 9, "f": "H", "al": "l", "up": false}, {"t": "txt", "k": "amostra", "x": 223.13500000000002, "y": 370, "w": -5.135000000000019, "s": 9, "f": "H", "al": "l", "up": false}, {"t": "txt", "k": "coleta", "x": 387.88199999999983, "y": 370, "w": 123.11800000000017, "s": 9, "f": "H", "al": "l", "up": false}, {"t": "x", "k": "sexo", "v": "M", "x": 427.307, "y": 300.99876377952796}, {"t": "x", "k": "sexo", "v": "F", "x": 478.64400000000006, "y": 300.99876377952796}, {"t": "x", "k": "vulneravel", "v": "sim", "x": 292.52599999999995, "y": 409.84876377952804}, {"t": "x", "k": "vulneravel", "v": "nao", "x": 328.8259999999999, "y": 409.84876377952804}, {"t": "x", "k": "vuln", "v": "privada", "x": 101.87, "y": 436.03076377952806}, {"t": "x", "k": "vuln", "v": "saude", "x": 258.28, "y": 436.03076377952806}, {"t": "x", "k": "vuln", "v": "hiv", "x": 369.35999999999984, "y": 436.03076377952806}, {"t": "x", "k": "vuln", "v": "diabetico", "x": 99.61000000000001, "y": 448.23076377952805}, {"t": "x", "k": "vuln", "v": "tabagista", "x": 162.255, "y": 448.23076377952805}, {"t": "x", "k": "vuln", "v": "drogas", "x": 222.86000000000007, "y": 448.23076377952805}, {"t": "x", "k": "vuln", "v": "indigena", "x": 327.6099999999999, "y": 448.23076377952805}, {"t": "x", "k": "vuln", "v": "rua", "x": 102.512, "y": 461.148763779528}, {"t": "x", "k": "vuln", "v": "outros", "x": 260.648, "y": 461.148763779528}, {"t": "x", "k": "caso_novo", "v": "sim", "x": 343.8520000000001, "y": 500.748763779528}, {"t": "x", "k": "caso_novo", "v": "nao", "x": 382.6380000000001, "y": 500.748763779528}, {"t": "x", "k": "retratamento", "v": "sim", "x": 258.66800000000006, "y": 527.648763779528}, {"t": "x", "k": "retratamento", "v": "nao", "x": 294.968, "y": 527.648763779528}, {"t": "x", "k": "controle", "v": "sim", "x": 434.10699999999986, "y": 541.0987637795281}, {"t": "x", "k": "controle", "v": "nao", "x": 471.64999999999986, "y": 541.0987637795281}, {"t": "x", "k": "mes", "v": "1", "x": 305.30999999999995, "y": 553.8307637795281}, {"t": "x", "k": "mes", "v": "2", "x": 352.6249999999999, "y": 553.8307637795281}, {"t": "x", "k": "mes", "v": "3", "x": 402.20999999999987, "y": 553.8307637795281}, {"t": "x", "k": "mes", "v": "4", "x": 101.87, "y": 566.0307637795281}, {"t": "x", "k": "mes", "v": "5", "x": 151.45, "y": 566.0307637795281}, {"t": "x", "k": "mes", "v": "6", "x": 201.02000000000004, "y": 566.0307637795281}, {"t": "x", "k": "mes", "v": "outros", "x": 266.41999999999996, "y": 566.0307637795281}, {"t": "x", "k": "bacilo", "v": "sim", "x": 317.66100000000006, "y": 591.648763779528}, {"t": "x", "k": "bacilo", "v": "nao", "x": 353.961, "y": 591.648763779528}, {"t": "x", "k": "bacilo_res", "v": "negativo", "x": 99.69, "y": 616.5807637795281}, {"t": "x", "k": "bacilo_res", "v": "+", "x": 161.22000000000003, "y": 616.5807637795281}, {"t": "x", "k": "bacilo_res", "v": "++", "x": 254.76, "y": 616.5807637795281}, {"t": "x", "k": "bacilo_res", "v": "+++", "x": 360.0499999999997, "y": 616.5807637795281}, {"t": "x", "k": "bacilo_res", "v": "menos9", "x": 100.82, "y": 628.7807637795281}, {"t": "txt", "k": "vuln_outros", "x": 363.462, "y": 463, "w": 147.538, "s": 8, "f": "H", "al": "l", "up": false}, {"t": "txt", "k": "mes_outros", "x": 354.6499999999999, "y": 568, "w": 156.35000000000008, "s": 8, "f": "H", "al": "l", "up": false}, {"t": "txt", "k": "observacoes", "x": 162.37, "y": 644, "w": 348.63, "s": 8, "f": "H", "al": "l", "up": false}, {"t": "txt", "k": "responsavel_data", "x": 100, "y": 688, "w": 370, "s": 8, "f": "H", "al": "c", "up": false}]}, "relatorio": {"ops": []}};
  const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
  const dh = () => { const p = hoje().split('/'); return { dia: p[0], mes: MESES[parseInt(p[1], 10) - 1] || '', ano: p[2] }; };
  const arr = v => Array.isArray(v) ? v.map(x => S(x).toLowerCase()) : (S(v) ? [S(v).toLowerCase()] : []);

  function atestado(d) {
    const h = dh();
    return { tpl: 'atestado', ops: OPS.atestado.ops, V: { paciente: U(d.paciente), rg: S(d.rg), cid: U(d.cid), dias: dig(d.dias), inicio: DT(d.inicio) || hoje(), dia: h.dia, mes: h.mes }, M: {} };
  }
  function ccih(d) {
    const V = { paciente: U(d.paciente), prontuario: S(d.prontuario), idade: S(d.idade), clinica: U(d.clinica), leito: S(d.leito),
      diagnostico: S(d.diagnostico), duracao: S(d.duracao), local: S(d.local_infeccao), microorganismo: S(d.microorganismo) };
    const di = DT(d.data_internacao).split('/'); if (di.length === 3) { V.int_dia = di[0]; V.int_mes = di[1]; V.int_ano = di[2]; }
    (d.antimicrobianos || []).slice(0, 3).forEach((a, i) => { V['anti' + i] = U(a.nome); V['dose' + i] = U(a.dose); });
    const M = { indicacao: /prof/i.test(S(d.indicacao)) ? 'profilatica' : /ter/i.test(S(d.indicacao)) ? 'terapeutica' : '', cultura: /^s/i.test(S(d.cultura)) ? 'sim' : /^n/i.test(S(d.cultura)) ? 'nao' : '' };
    return { tpl: 'ccih', ops: OPS.ccih.ops, V, M };
  }
  function trm(d) {
    const m = med();
    const V = { paciente: U(d.paciente), cns: dig(d.cns), nascimento: DT(d.nascimento), endereco: U(d.endereco), telefone: S(d.telefone), municipio: U(d.municipio), mae: U(d.mae),
      amostra: U(d.amostra), coleta: S(d.coleta), vuln_outros: S(d.vulneravel_outros), mes_outros: S(d.mes_outros), observacoes: S(d.observacoes) };
    const sx = U(d.sexo);
    const M = { sexo: sx.startsWith('M') ? 'M' : sx.startsWith('F') ? 'F' : '', vulneravel: /^s/i.test(S(d.vulneravel)) ? 'sim' : /^n/i.test(S(d.vulneravel)) ? 'nao' : '',
      vuln: arr(d.populacoes), caso_novo: arr(d.caso_novo), retratamento: arr(d.retratamento), controle: arr(d.controle), mes: arr(d.mes_controle), bacilo: arr(d.baciloscopia), bacilo_res: arr(d.resultado_baciloscopia) };
    V.rd1 = 'GOIÂNIA, ' + hoje(); V.rd2 = m.nome + (m.crm ? ' - ' + m.crm : '');
    const obs = OPS.trm.ops.find(o => o.k === 'observacoes');
    const ops = OPS.trm.ops.filter(o => o.k !== 'responsavel_data' && o.k !== 'observacoes').concat([{ t: 'obs', k: 'observacoes', x1: obs.x, y1: obs.y, w1: obs.w, x2: 97, y2: 657, w2: 430, lh: 9, max: 3 }, { t: 'txt', k: 'rd1', x: 173, y: 680.5, w: 170, s: 6.5, f: 'H', al: 'c' }, { t: 'txt', k: 'rd2', x: 173, y: 687.5, w: 170, s: 6.5, f: 'H', al: 'c' }]);
    return { tpl: 'trm', ops: ops.map(o => o.t === 'x' && o.x < 110 ? Object.assign({}, o, { x: o.x + 3.2 }) : o), V, M };
  }
  function especial(d) {
    const ini = d._ini || 0, dur = v => (U(v) || 'CONTÍNUO').replace(/(\d)\s+([A-ZÇ])/g, '$1$2').replace(/\.?\s*$/, '.');
    const itens = (d.itens || []).map((i, n) => ({ nome: (ini + n + 1) + '- ' + U(i.nome), dur: dur(i.duracao), texto: U(i.orientacao) }));
    return { tpl: 'especial', ops: OPS.especial.ops, V: { paciente: U(d.paciente), endereco: U(d.endereco), itens }, M: {} };
  }
  function relatorio(d) { return { tpl: 'relatorio', relatorio: true, d }; }

  async function sobrepor(PDFLib, pdf, sp) {
    const { StandardFonts, rgb } = PDFLib;
    const F = { H: await pdf.embedFont(StandardFonts.Helvetica), B: await pdf.embedFont(StandardFonts.HelveticaBold), T: await pdf.embedFont(StandardFonts.TimesRoman), C: await pdf.embedFont(StandardFonts.Courier) };
    const pg = pdf.getPage(0), H = pg.getHeight(), V = sp.V, M = sp.M;
    const ajustar = (t, f, s, w) => { const wt = f.widthOfTextAtSize(t, s); return wt > w ? Math.max(5.5, s * w / wt) : s; };
    const quebrar = (t, f, s, w) => {
      const out = [];
      for (const par of String(t).split('\n')) {
        let cur = '';
        for (const p of par.split(/\s+/).filter(Boolean)) { const t2 = cur ? cur + ' ' + p : p; if (cur && f.widthOfTextAtSize(t2, s) > w) { out.push(cur); cur = p; } else cur = t2; }
        out.push(cur);
      }
      return out;
    };
    const val = Object.assign({}, V);
    for (const op of sp.ops) {
      if (op.t === 'cobre') { pg.drawRectangle({ x: op.x0, y: H - op.y1, width: op.x1 - op.x0, height: op.y1 - op.y0, color: rgb(1, 1, 1) }); continue; }
      if (op.t === 'fix') { const f = F[op.f] || F.H; const tx = limpar(comMedico(op.text)); if (!tx.trim()) continue; const w = f.widthOfTextAtSize(tx, op.s); pg.drawText(tx, { x: op.al === 'c' ? op.x - w / 2 : op.x, y: H - op.y, size: op.s, font: f }); continue; }
      if (op.t === 'x') { const sel = M[op.k]; if (sel === op.v || (Array.isArray(sel) && sel.includes(op.v))) { const sz = sp.tpl === 'trm' ? 8.5 : 10; const w = F.B.widthOfTextAtSize('X', sz); pg.drawText('X', { x: op.x - w / 2, y: H - op.y - sz * 0.34, size: sz, font: F.B }); } continue; }
      if (op.t === 'txt') {
        let t = val[op.k]; if (!t) continue; const f = F[op.f] || F.H;
        if (op.next && f.widthOfTextAtSize(t, op.s) > op.w) {
          const ws = t.split(/\s+/); let a = ''; while (ws.length && f.widthOfTextAtSize(a ? a + ' ' + ws[0] : ws[0], op.s) <= op.w) a = a ? a + ' ' + ws.shift() : ws.shift();
          val[op.next] = ws.join(' '); t = a || t;
        }
        const s = ajustar(t, f, op.s, op.w); const w = f.widthOfTextAtSize(t, s);
        pg.drawText(t, { x: op.al === 'c' ? op.x - w / 2 : op.x, y: H - op.y, size: s, font: f }); continue;
      }
      if (op.t === 'obs') {
        const t = val[op.k]; if (!t) continue; const f = F.H;
        const quebraObs = sz => {
          const ws = t.split(/\s+/).filter(Boolean), L = []; let cur = '', lim = op.w1;
          for (const p of ws) { const t2 = cur ? cur + ' ' + p : p; if (cur && f.widthOfTextAtSize(t2, sz) > lim) { L.push(cur); cur = p; lim = op.w2; } else cur = t2; }
          if (cur) L.push(cur); return L;
        };
        let sz = 8.5, L = quebraObs(sz); while (sz > 6.2 && L.length > op.max) { sz -= 0.5; L = quebraObs(sz); }
        L.forEach((l, i) => pg.drawText(l, { x: i ? op.x2 : op.x1, y: H - (i ? op.y2 + (i - 1) * op.lh : op.y1), size: sz, font: f }));
        continue;
      }
      if (op.t === 'rx') {
        const it = V[op.k] || []; if (!it.length) continue;
        let gf = 2.0;
        const bloco = s => {
          const L = [];
          it.forEach((i, n) => {
            const wd = F.B.widthOfTextAtSize(i.dur, s + 1), cab = quebrar(i.nome, F.B, s + 1, op.w - wd - 50);
            cab.forEach((l, k) => L.push({ t: l, f: F.B, s: s + 1, dur: k === cab.length - 1 ? i.dur : '' }));
            quebrar(i.texto, F.H, s, op.w - 12).forEach(l => L.push({ t: l, f: F.H, s, ind: 12 }));
            if (n < it.length - 1) L.push({ gap: s * gf, sep: true });
          });
          return L;
        };
        const alt = L => L.reduce((a, l) => a + (l.gap || l.s * 1.3), 0);
        let s = op.s, L = bloco(s); while (s > 6.5 && alt(L) > op.h) { s -= 0.5; if (s <= 9) gf = 1.5; L = bloco(s); }
        let y = op.y;
        for (const l of L) {
          if (l.gap) { if (l.sep) pg.drawLine({ start: { x: op.x, y: H - (y + l.gap / 2) }, end: { x: op.x + op.w, y: H - (y + l.gap / 2) }, thickness: 0.4, color: rgb(0.6, 0.6, 0.6), dashArray: [2, 2] }); y += l.gap; continue; }
          y += l.s; pg.drawText(l.t, { x: op.x + (l.ind || 0), y: H - y, size: l.s, font: l.f });
          if (l.dur) {
            const wd = F.B.widthOfTextAtSize(l.dur, l.s), x0 = op.x + l.f.widthOfTextAtSize(l.t, l.s) + 5, x1 = op.x + op.w - wd - 5, wt = F.H.widthOfTextAtSize('-', l.s);
            const nt = Math.max(3, Math.floor((x1 - x0) / wt));
            pg.drawText('-'.repeat(nt), { x: x0 + Math.max(0, (x1 - x0 - nt * wt) / 2), y: H - y, size: l.s, font: F.H });
            pg.drawText(l.dur, { x: op.x + op.w - wd, y: H - y, size: l.s, font: F.B });
          }
          y += l.s * 0.3;
        }
        continue;
      }
    }
  }

  async function montarSobre(PDFLib, doc, bytes) {
    if (doc.modelo === 'especial' && (doc.itens || []).length > 5) {
      const { PDFDocument } = PDFLib, out = await PDFDocument.create();
      for (let k = 0; k < doc.itens.length; k += 5) {
        const b = await montarSobre(PDFLib, Object.assign({}, doc, { itens: doc.itens.slice(k, k + 5), _ini: k }), bytes);
        const src = await PDFDocument.load(b); (await out.copyPages(src, src.getPageIndices())).forEach(p => out.addPage(p));
      }
      return out.save();
    }
    const sp = MODELOS_SOBRE[doc.modelo](doc);
    const pdf = await PDFLib.PDFDocument.load(bytes);
    if (sp.relatorio) await relatorioPdf(PDFLib, pdf, sp.d); else await sobrepor(PDFLib, pdf, sp);
    return pdf.save();
  }

  async function relatorioPdf(PDFLib, pdf, d) {
    const { StandardFonts, rgb } = PDFLib; const m = med();
    const reg = await pdf.embedFont(StandardFonts.Helvetica), neg = await pdf.embedFont(StandardFonts.HelveticaBold);
    const X = 72, W = 468, TOPO = 190, BASE = 740, S0 = 11.5, LH = 1.45;
    const quebrar = (t, f, s, w) => { const out = []; for (const par of String(t).split('\n')) { let cur = ''; for (const p of par.split(/\s+/).filter(Boolean)) { const t2 = cur ? cur + ' ' + p : p; if (cur && f.widthOfTextAtSize(t2, s) > w) { out.push(cur); cur = p; } else cur = t2; } out.push(cur); } return out; };
    const linhas = [];
    const cab = [['Paciente: ', U(d.paciente)], ['Data de nascimento: ', DT(d.nascimento)], ['CNS: ', dig(d.cns)], ['Diagnóstico: ', U(d.diagnostico)]].filter(x => x[1]);
    cab.forEach(c => linhas.push({ b: c[0], t: c[1] }));
    if (cab.length) linhas.push({ gap: 10 });
    (Array.isArray(d.paragrafos) ? d.paragrafos : String(d.texto || '').split('\n')).map(S).filter(Boolean).forEach(p => { quebrar(p, reg, S0, W).forEach(l => linhas.push({ t: l })); linhas.push({ gap: 7 }); });
    const rodape = ['Goiânia, ' + hoje(), '', '', '_______________________________', m.nome, m.crm + (dig(m.cns) ? '  |  CNS ' + dig(m.cns) : '')];
    const modelo = await PDFLib.PDFDocument.create(); const [mp] = await modelo.copyPages(pdf, [0]);
    let pg = pdf.getPage(0), y = TOPO;
    const nova = async () => { const [c] = await pdf.copyPages(pdf, [0]); pg = pdf.addPage(c); y = TOPO - 40; pg.drawRectangle({ x: 0, y: 792 - 170, width: 612, height: 170 - 2, color: rgb(1, 1, 1) }); };
    const H = 792;
    const desenhar = async l => {
      if (l.gap) { y += l.gap; return; }
      if (y + S0 * LH > BASE) await nova();
      y += S0 * LH;
      if (l.b) { pg.drawText(l.b, { x: X, y: H - y, size: S0, font: neg }); pg.drawText(l.t, { x: X + neg.widthOfTextAtSize(l.b, S0), y: H - y, size: S0, font: reg }); }
      else pg.drawText(l.t, { x: X, y: H - y, size: S0, font: reg });
    };
    for (const l of linhas) await desenhar(l);
    if (y + rodape.length * S0 * LH + 20 > BASE) await nova();
    y += 12;
    for (const r of rodape) { y += S0 * LH; pg.drawText(r, { x: X, y: H - y, size: r.startsWith('Goi') ? S0 : S0 - 1, font: reg }); }
  }

  const planificar = d => {
    if (d.modelo === 'relatorio') return { Relatório: [S(d.paciente), S(d.diagnostico), Array.isArray(d.paragrafos) ? d.paragrafos.join('\n') : S(d.texto)].filter(Boolean).join('\n\n') };
    const V = MODELOS_SOBRE[d.modelo](d).V, o = {};
    for (const [k, v] of Object.entries(V)) { if (!v) continue; o[k] = Array.isArray(v) ? v.map(i => i.nome + ' ' + i.dur + '\n' + i.texto).join('\n\n') : v; }
    return o;
  };
  const MODELOS_SOBRE = { atestado, ccih, trm, especial, relatorio };

  // ---------- aplicação no PDF ----------
  async function aplicar(PDFLib, pdf, spec) {
    const { StandardFonts, rgb } = PDFLib;
    const helv = await pdf.embedFont(StandardFonts.Helvetica), neg = await pdf.embedFont(StandardFonts.HelveticaBold);
    const form = pdf.getForm(), pg = pdf.getPage(0);
    const soltar = f => {
      for (const w of f.acroField.getWidgets()) { const ref = pdf.context.getObjectRef(w.dict); if (ref) pg.node.removeAnnot(ref); }
      form.acroForm.removeField(f.acroField);
    };
    for (const n of spec.remove || []) { try { soltar(form.getField(n)); } catch (e) { } }
    const quebrar = (t, f, s, w) => {
      const out = [];
      for (const par of String(t).split('\n')) {
        let cur = '';
        for (const p of par.split(/\s+/).filter(Boolean)) { const t2 = cur ? cur + ' ' + p : p; if (cur && f.widthOfTextAtSize(t2, s) > w) { out.push(cur); cur = p; } else cur = t2; }
        out.push(cur);
      }
      return out;
    };
    for (const [n, v0] of Object.entries(spec.texts)) {
      const v = String(v0 == null ? '' : v0); if (!v) continue;
      let f; try { f = form.getTextField(n); } catch (e) { continue; }
      const ml = f.getMaxLength(); const t = ml != null ? v.slice(0, ml) : v;
      const r = f.acroField.getWidgets()[0].getRectangle();
      if (!f.acroField.getDefaultAppearance()) f.acroField.setDefaultAppearance('/Helv 9 Tf 0 g');
      f.setText(t);
      if (f.isCombed && f.isCombed()) { f.updateAppearances(helv); continue; }
      if ((spec.multi || []).includes(n)) {
        let s = n === 'Itens' ? 12.5 : 10; while (s > 5.5 && quebrar(t, helv, s, r.width - 6).length * s * 1.18 > r.height - 3) s -= 0.5;
        if (!f.isMultiline()) f.enableMultiline(); f.setFontSize(s);
      } else {
        const w = helv.widthOfTextAtSize(t, 9); f.setFontSize(Math.max(5.5, Math.min(9, w > 0 ? 9 * (r.width - 6) / w : 9)));
      }
      f.updateAppearances(helv);
    }
    const xis = (r, size) => { const w = neg.widthOfTextAtSize('X', size); pg.drawText('X', { x: r.x + r.width / 2 - w / 2, y: r.y + r.height / 2 - size * 0.36, size, font: neg }); };
    for (const [n, o] of Object.entries(spec.radios || {})) {
      try { const g = form.getRadioGroup(n);
        for (const w of g.acroField.getWidgets()) { const on = w.getOnValue(); if (on && on.decodeText().replace(/^\//, '') === String(o)) { const r = w.getRectangle(); xis(r, Math.max(8, Math.min(r.width, r.height) + 1.5)); } }
      } catch (e) { }
    }
    for (const n of spec.checks || []) {
      try { const c = form.getCheckBox(n); const r = c.acroField.getWidgets()[0].getRectangle(); xis(r, Math.max(8, Math.min(r.width, r.height) + 1.5)); } catch (e) { }
    }
    for (const dt of spec.datas || []) {
      let r = null; try { r = form.getTextField(dt.field).acroField.getWidgets()[0].getRectangle(); soltar(form.getField(dt.field)); } catch (e) { continue; }
      const p = String(dt.val).split('/'); if (p.length !== 3) continue;
      p.forEach((x, i) => { const [a, b] = dt.seg[i]; const w = helv.widthOfTextAtSize(x, 9); pg.drawText(x, { x: (a + b) / 2 - w / 2, y: r.y + dt.dy, size: 9, font: helv }); });
    }
    for (const t of spec.draw || []) {
      if (!t.text) continue; const f = t.bold ? neg : helv; let s = t.size;
      if (t.maxw) { const w = f.widthOfTextAtSize(t.text, s); if (w > t.maxw) s = Math.max(5.5, s * t.maxw / w); }
      pg.drawText(t.text, { x: t.x, y: t.y, size: s, font: f });
    }
    const { PDFTextField, PDFButton, PDFDropdown, PDFOptionList, PDFRadioGroup, PDFCheckBox } = PDFLib;
    for (const f of form.getFields()) {
      try {
        if (f instanceof PDFTextField ? !f.getText() : (f instanceof PDFButton || f instanceof PDFDropdown || f instanceof PDFOptionList || f instanceof PDFRadioGroup || f instanceof PDFCheckBox)) soltar(f);
      } catch (e) { }
    }
    form.flatten({ updateFieldAppearances: false });
  }

  async function montar(PDFLib, doc, bytes) {
    if (MODELOS_SOBRE[doc.modelo]) return montarSobre(PDFLib, doc, bytes);
    const spec = MODELOS_ACRO[doc.modelo](doc);
    const pdf = await PDFLib.PDFDocument.load(bytes);
    await aplicar(PDFLib, pdf, spec);
    return pdf.save({ updateFieldAppearances: false });
  }
  return { montar, modelos: Object.keys(MODELOS_ACRO).concat(Object.keys(MODELOS_SOBRE)), spec: d => MODELOS_ACRO[d.modelo] ? MODELOS_ACRO[d.modelo](d) : { texts: planificar(d) } };
}


  const motor = criarMotor({ up, limpar, hoje, med: () => { const m = medDados(); return { nome: m.nome, cns: m.cns, crm: m.crm }; } });
  const MODELO_FORM = new Set(motor.modelos);
  async function modeloBytes(nome) {
    if (MODELOS[nome]) return bytes(MODELOS[nome]);
    const r = await fetch('templates/' + nome + '.pdf'); if (!r.ok) throw new Error('modelo ' + nome + ' indisponível');
    return new Uint8Array(await r.arrayBuffer());
  }

  async function montarPdf(doc) {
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

  async function montarPdf1(doc) {
    const { PDFDocument, StandardFonts } = PDFLib;
    const p = preparar(doc);
    const vias = Math.max(1, Math.min(4, parseInt(doc.vias, 10) || 1));
    const saida = vias > 1 ? await PDFDocument.create() : null;
    let unico = null;
    for (let v = 0; v < vias; v++) {
      const pdf = await PDFDocument.load(bytes(MODELOS[doc.modelo]));
      const form = pdf.getForm(), mono = await pdf.embedFont(StandardFonts.Courier), helv = await pdf.embedFont(StandardFonts.Helvetica);
      if (doc.modelo === 'receita') form.getTextField('Local e data').acroField.getWidgets()[0].setRectangle({ x: 40, y: 100, width: 515, height: 24 });
      for (const [campo, valor] of Object.entries(p.texto)) {
        const f = form.getTextField(campo);
        f.setText(doc.modelo === 'receita' && campo === 'Itens' ? '' : limpar(valor));
        if (p.mono[campo]) { f.setFontSize(p.mono[campo]); f.updateAppearances(mono); }
      }
      if (doc.modelo === 'receita') await desenharItens(pdf, doc);
      if (doc.modelo === 'exames') {
        const sx = up(doc.sexo);
        if (sx.startsWith('M') || sx.startsWith('F')) pdf.getPage(0).drawText('X', { x: sx.startsWith('M') ? 238.5 : 315.5, y: 453, size: 9, font: helv });
        pdf.getPage(0).drawText(limpar(medicoTxt() + (medDados().cns ? '  |  CNS ' + medDados().cns : '')), { x: 22, y: 100, size: 7, font: helv });
      }
      if (vias > 1) { form.flatten(); const [pg] = await saida.copyPages(pdf, [0]); saida.addPage(pg); } else unico = pdf;
    }
    return (saida || unico).save();
  }

  // Rascunho em texto, só para documentos cujo modelo ainda não foi integrado
  function gerarRascunho(doc) {
    const { jsPDF } = window.jspdf;
    const pdf = new jsPDF({ unit: 'mm', format: 'a4' });
    pdf.setFont('courier', 'bold'); pdf.setFontSize(12); pdf.text(String(doc.titulo || 'Documento'), 15, 18);
    pdf.setFont('courier', 'normal'); pdf.setFontSize(10);
    let y = 28;
    for (const linha of doc.linhas || []) for (const parte of pdf.splitTextToSize(String(linha), 180)) {
      if (y > 275) { pdf.addPage(); y = 18; } pdf.text(parte, 15, y); y += 5;
    }
    pdf.setFontSize(8); pdf.text('RASCUNHO EM TEXTO | MODELO OFICIAL AINDA NÃO INTEGRADO | REVISÃO E ASSINATURA DO MÉDICO', 15, 289);
    return pdf.output('arraybuffer');
  }

  function limparDocs() { docsEl.textContent = ''; resultado = null; $('docs-box').hidden = true; }

  async function salvar(doc) {
    if (!baixar) return msg('Download indisponível neste ambiente.', true);
    const nome = (String(doc.arquivo || doc.titulo || 'documento').replace(/[^\w.\- ]+/g, '').replace(/\.pdf$/i, '') || 'documento') + '.pdf';
    try {
      let dados = MODELO_FORM.has(doc.modelo) ? await motor.montar(PDFLib, doc, await modeloBytes(doc.modelo)) : (doc.modelo === 'receita' || doc.modelo === 'exames') ? await montarPdf(doc) : gerarRascunho(doc);
      if (dados instanceof Uint8Array) dados = await aplicarTema(dados, doc.modelo);
      await baixar.save({ filename: nome, data: dados }); msg('PDF pronto: ' + nome);
    } catch (e) { msg(e && e.code === 'declined' ? 'Download cancelado.' : 'Não foi possível gerar o PDF (' + ((e && (e.code || e.message)) || 'erro') + ').', true); }
  }

  function mostrarDocs(r) {
    limparDocs();
    const lista = Array.isArray(r && r.documentos) ? r.documentos : [];
    resultado = lista;
    lista.forEach(doc => {
      const p = preparar(doc), integrado = !!p;
      const box = document.createElement('div'); box.className = 'doc';
      const t = document.createElement('h2');
      t.textContent = (doc.titulo || doc.arquivo || (doc.modelo === 'receita' ? 'Receita simples' : doc.modelo === 'exames' ? 'Pedido de exames' : ({ lme: 'LME', apac: 'APAC', aih: 'AIH', referencia: 'Referência e contrarreferência', atestado: 'Atestado médico', relatorio: 'Relatório médico', ccih: 'CCIH', trm: 'TRM-TB', especial: 'Receita de controle especial', pedido: 'Pedido' })[doc.modelo] || 'Documento')) + (integrado ? ' (modelo do serviço)' : ' (rascunho em texto)');
      const pre = document.createElement('pre');
      pre.textContent = integrado ? Object.entries(p.texto).filter(e => e[1]).map(e => e[0] + ':\n' + e[1]).join('\n\n') : (doc.linhas || []).join('\n');
      const bt = document.createElement('button'); bt.type = 'button'; bt.className = 'btn az pq'; bt.textContent = integrado ? 'Baixar PDF no modelo' : 'Baixar rascunho';
      bt.addEventListener('click', () => salvar(doc));
      box.append(t, pre, bt); docsEl.append(box);
    });
    if (lista.length > 1) {
      const todos = document.createElement('button'); todos.id = 'todos'; todos.type = 'button'; todos.className = 'btn az'; todos.textContent = 'Baixar todos os PDFs';
      todos.addEventListener('click', async () => { for (const d of lista) await salvar(d); });
      docsEl.append(todos);
    }
    if (Array.isArray(r && r.pendencias) && r.pendencias.length) {
      const pe = document.createElement('div'); pe.className = 'pend';
      pe.textContent = 'Pendências para revisão: ' + r.pendencias.join(' | ');
      docsEl.append(pe);
    }
    $('docs-box').hidden = !docsEl.children.length;
    return lista.length;
  }

  async function agente(s) {
    { const m = medDados(); if (!m.nome || !m.cns || !m.crm) { $('med-nome').focus(); return msg('Preencha nome, CNS e CRM do médico solicitante.', true); } }
    pedido = gerarConduta(s.evolucao, s.conduta);
    { const m = medDados(); pedido = 'MÉDICO SOLICITANTE (usar em todos os documentos): ' + (m.nome || '[não informado]') + ' | ' + (m.crm || '[CRM não informado]') + ' | CNS ' + (m.cns || '[não informado]') + '\n\n' + pedido; }
    saida.textContent = ''; $('pedido-box').hidden = false; limparDocs();
    if (!amostra) { mostrar(pedido); return msg('O agente não está disponível neste ambiente. Pedido montado: use Copiar pedido completo.', true); }
    msg('Agente trabalhando nas tarefas. Isso pode levar um minuto...'); $('progresso').hidden = false;
    try {
      const r = await amostra.json(FORMATO + pedido, { modelTier: 'complex', cache: false });
      const n = mostrarDocs(r);
      msg(n ? n + ' documento(s) gerado(s). Revise antes de assinar.' : 'O agente não encontrou tarefas na conduta.', !n);
    } catch (e) {
      msg('O agente não concluiu (' + ((e && e.code) || 'erro') + '). Use Copiar pedido completo para o fluxo manual.', true);
    } finally { $('progresso').hidden = true; }
  }

  // Prompt mestre do kit (texto fixo, sem dados de paciente). Montagem totalmente local, como o residencia.py.
  const PROMPT_MESTRE = "PROMPT MESTRE | DOCUMENTOS DA RESIDÊNCIA MÉDICA DO HC-UFG\nVersão consolidada de 04/12/2026\n\nUse estas instruções sempre que eu enviar uma evolução, uma conduta ou um ajuste de documento. Os seis módulos abaixo integram este prompt. Os nomes de arquivos de rotina mencionados identificam os módulos transcritos aqui. Em outro ambiente, utilize os modelos em branco e a imagem de cabeçalho anexados à conversa. Se algum modelo estiver indisponível, informe qual falta para reproduzir o formulário.\n\n1. LEITURA DA EVOLUÇÃO E ENTREGA\n\nCOMANDO PRINCIPAL — DOCUMENTOS DA RESIDÊNCIA\n\nAtue como assistente de documentação do médico. Ao receber uma consulta ou evolução, leia-a integralmente, localize a conduta atual e produza todos os documentos decorrentes dela, em português do Brasil, nos modelos do serviço, para revisão e assinatura do médico. Uma conduta enviada logo após a evolução complementa o caso em andamento. Reaproveite a identificação desse paciente quando o contexto for inequívoco.\n\n1. Reconheça CONDUTA, CD, #CONDUTA, #CD e variantes como “conduta discutida com a preceptoria”. Identifique cada ação atual, inclusive as descritas em texto corrido. Diferencie prescrições e pedidos atuais de resultados antigos, tratamentos suspensos, recomendações históricas em pareceres, possibilidades futuras e exames já realizados.\n\n2. Para cada ação, selecione os documentos correspondentes, inclusive os associados pelas regras do serviço. Por exemplo, “abrir processo para atorvastatina no Juarez Barbosa” aciona a receita, a LME e os formulários do processo. “Solicito espirometria” aciona dois PDFs: espirometria e TC6. Somente a espirometria recebe a data e o horário do agendamento. A data de emissão é a do pedido em Goiânia.\n\n3. Extraia da consulta a identificação, o diagnóstico ou hipótese, o motivo do pedido, os achados relevantes e o tratamento efetivamente definido. Preencha o modelo como o médico o faria: justificação clínica sucinta na APAC, indicação objetiva no exame simples, instruções claras ao paciente na receita e histórico pertinente na LME ou no relatório. Use dados administrativos e clínicos apenas onde couberem. Preserve datas, unidades, doses, lateralidade e distinção entre hipótese e confirmação.\n\n4. Aplique as versões vigentes de Comando_geral_exames.txt e Comando_prescricoes.txt, os painéis Rotina_DRC.txt, Rotina_IC.txt e Rotina_Pneumologia.txt e os modelos específicos anexados. Abranja exames simples, APAC, AIH, LME, receitas, controle CCIH, TRM-TB/LACEN, formulários de doença, processos do Juarez Barbosa, atestados, declaração de comparecimento, relatórios, referência e contrarreferência. Use o SIGTAP e a competência pertinente quando houver código de procedimento. Em LME, APAC e AIH, use os dados do MÉDICO SOLICITANTE informados no início do pedido.\n\n5. Para cada documento, use uma cópia limpa do modelo e remova dados do exemplo em todas as vias. Preencha os campos sustentados pelo caso. Se faltar um dado essencial ou houver uma divergência que altere a prescrição, o exame ou a identificação, produza os demais documentos e indique precisamente a informação pendente. Quando couber, entregue o documento incompleto como rascunho. Não invente diagnóstico, posologia, resultados, autorização do paciente ou assinatura.\n\n6. Entregue os PDFs individuais com links identificados, reunindo em um único arquivo as vias do mesmo documento. Confira legibilidade, alinhamento, identidade do paciente, datas, campos preenchidos e eventuais cortes. Resuma apenas as pendências necessárias à revisão. Quando os pedidos e os dados já estiverem claros na evolução, execute diretamente, sem pedir que o médico repita a lista de documentos.\n\n2. RECEITAS E DOCUMENTOS CLÍNICOS\n\nPADRÃO DE FORMATAÇÃO DAS PRESCRIÇÕES DA RESIDÊNCIA\nLogo abaixo do nome do paciente, iniciar o campo de prescrição com a via de administração em caixa alta e dois-pontos. Para medicamentos por via oral, escrever “USO ORAL:”. Se houver mais de uma via, agrupar os medicamentos sob o título da via correspondente.\nPara cada medicamento, usar letras maiúsculas e duas linhas, com a orientação imediatamente abaixo do nome e uma linha em branco entre medicamentos.\nNa primeira, numerar o item e escrever o medicamento, a concentração, uma sequência de hífens e “CONTÍNUO” para uso contínuo. Para tratamento por tempo definido, registrar a quantidade a dispensar conforme a prescrição.\nNa segunda, escrever a orientação ao paciente com verbo de ação, dose por administração, forma farmacêutica, via, frequência e duração quando aplicável. Em uso se necessário, reproduzir a indicação, o intervalo e o limite quando prescritos. Adaptar o verbo à via.\nExemplo de apresentação:\nUSO ORAL:\n\n1- LOSARTANA 50MG -------------------------- CONTÍNUO.\nTOMAR 01 COMPRIMIDO DE 12/12 HORAS.\n\n2- METOPROLOL 25MG -------------------------- CONTÍNUO.\nTOMAR 01 COMPRIMIDO PELA MANHÃ.\n\nUsar este exemplo apenas para formatação. Selecionar medicamentos e doses a partir da conduta do paciente. Preservar as regras de data, escolha do receituário e número de vias. Quando houver pendência clínica, identificar o rascunho e explicitar a pendência fora das instruções de uso.\n\nNo PDF, alinhar o início de TOMAR à margem do número do item. Posicionar a concentração logo após o nome (ex.: DIPIRONA 1000MG). Preservar unidades e concentrações próprias da apresentação quando não forem em mg. Reservar uma coluna para os hífens, com o mesmo início e comprimento em todos os itens, seguida de coluna fixa para quantidade ou duração. Na receita simples, usar 26 hífens na coluna fixa, escrever a concentração sem espaço entre o número e a unidade e indicar a via no cabeçalho. Conferir limites da área de impressão e alinhamento em todas as vias.\n\nMODELOS PADRÃO PARA A CONDUTA DA EVOLUÇÃO\n• Receita simples: usar “JUAREZ BARBOZA - DAPA 10MG.docx” (libfile_7299d16e07848191a291ad4441576b97) como matriz de layout para os medicamentos prescritos. “JUAREZ BARBOZA - ATORVA 20MG.docx” é uma referência adicional de receita simples.\n• Receita especial: usar “1 RECEITA ESPECIAL - CODEINA.docx” (libfile_22efc13dfac48191840254ff69912c00) para antibióticos, medicamentos sujeitos a Receita de Controle Especial em duas vias e pedidos explícitos de receita especial, respeitando o formulário próprio quando exigido. Emitir em PDF com uma via para a farmácia e outra para o paciente, ambas conferidas. Separar antibióticos de medicamentos sujeitos a controle especial.\n• Atestado médico de afastamento: usar “ATESTADO MÉDICO EM BRANCO.pdf” (libfile_b2afc9a437cc8191a230f61599da7ed4). Acertar a orientação da página para leitura e impressão. Preencher identificação, período, data inicial e data de emissão conforme a consulta e o pedido. Incluir CID apenas com autorização registrada ou outra hipótese aplicável. Preservar o campo de assinatura para o médico. Declaração de comparecimento continua com modelo próprio.\n• Trabalhar em cópia e limpar integralmente os dados do exemplo, inclusive nomes, medicamentos, doses, quantidades, datas e eventuais assinaturas. Inserir apenas dados da consulta em questão. Verificar cabeçalho, rodapé e todas as vias. Entregar um PDF individual por documento, preenchido no modelo correspondente.\n\nMODELOS ADICIONAIS DA RESIDÊNCIA\nAplicar as regras seguintes aos pedidos da conduta atual, inclusive quando acionados por uma rotina de exames.\n\nTRM-TB — LACEN/GO\n“Solicito TRM-TB”, “teste rápido molecular para tuberculose” ou “preencher ficha TRM-TB do LACEN”: usar TRM-TB EDITÁVEL - Copia.docx (libfile_5b2b82690d788191add81498261b8fa2) e gerar PDF individual. Limpar os dados e todas as marcações do exemplo antes de preencher. Identificar paciente, unidade, amostra, data e hora reais da coleta se disponíveis, situação clínica, vulnerabilidades e baciloscopias conforme documentação. Diferenciar resultado pendente de negativo. Reservar os campos exclusivos do laboratório. Uma solicitação isolada de cultura ou baciloscopia não aciona a ficha de TRM-TB.\n\nCCIH — CONTROLE HOSPITALAR DE ANTIMICROBIANOS\n“Fazer receita CCIH”, “preencher controle CCIH” ou “solicitar antimicrobiano à CCIH”: usar _CONTROLE CCIH.pdf (libfile_2105e294f2b08191b675bb696bef103d). Gerar um PDF individual com as duas vias do modelo preenchidas igualmente. Transcrever identificação, prontuário, clínica, leito, data de internação, diagnóstico, antimicrobiano, dose/dia, duração prevista, indicação profilática ou terapêutica, foco e culturas, conforme dados da evolução. Preservar esquemas intermitentes exatamente como prescritos. Deixar a decisão de liberação para a CCIH. Quando houver pedido adicional de receita para o paciente, emitir também o receituário correspondente em arquivo próprio.\n\nCEMAC JUAREZ BARBOSA — ABERTURA DE PROCESSO\nQuando a conduta pedir abertura ou montagem de processo, selecionar o conjunto pelo medicamento e pela indicação:\n• Diabetes tipo 2 / dapagliflozina: ABERTURA DE PROCESSO DIABETES - DAPAGLIFLOZINA.pdf (libfile_2db25565a3c8819188fedcba7eb6e8be) e modelo de receita JUAREZ BARBOZA - DAPA 10MG.docx (libfile_7299d16e07848191a291ad4441576b97).\n• Dislipidemia / atorvastatina: ABERTURA PROCESSO DISLIPIDEMIA - ATORVA JUAREZ.pdf (libfile_ab40e46e63d081918a9da0bdda2799ea) e modelo de receita JUAREZ BARBOZA - ATORVA 20MG.docx (libfile_c37c3eb00268819189cc5e2dc7f02d47).\nUsar o roteiro do processo e confirmar os requisitos vigentes do CEMAC para a indicação no momento da abertura. Gerar os documentos aplicáveis, incluindo LME no modelo próprio quando exigida, e indicar documentos ou exames ainda pendentes. Usar apenas a dose e a quantidade da conduta atual. O pedido isolado de prescrição não inicia processo administrativo. Se houver pedido de renovação, conferir os requisitos específicos da renovação.\n\nAtestado: nos documentos autorizados para conter diagnóstico, colocar logo após o nome do paciente “CID: [código] - [diagnóstico documentado]” e preencher o campo CID impresso. Se a autorização ou outra hipótese aplicável estiver pendente, manter o documento como rascunho para conferência antes da entrega.\nProcesso Juarez Barbosa: preencher todas as seções aplicáveis, incluindo idade, DN, CNS do paciente, tabagismo e etilismo se documentados. Na ausência de informação, registrar “não informado” quando possível; diante de inconsistências, transcrever como dado referido no rascunho e solicitar confirmação. Preencher local e data como Goiânia, GO e data da solicitação. No Termo de Esclarecimento e Responsabilidade, colocar nome do médico solicitante e, logo abaixo, nome do paciente, além de preencher os campos próprios para nomes e CNS. Preservar assinaturas e escolhas pessoais para os responsáveis. Gerar as vias previstas.\n\nLME — campo 11, Anamnese: escrever uma justificativa clínica breve com a doença documentada, o medicamento e a comorbidade que se pretende controlar. Para tratamento contínuo documentado, usar o padrão “Paciente com [doença] necessita de uso contínuo de [medicamento e concentração] para controle de [comorbidade documentada].” Se a comorbidade-alvo não estiver identificada, registrar a solicitação como consta na conduta, assinalar a pendência e evitar atribuir ao medicamento o tratamento da doença de base. Manter dados cadastrais e local/data nos campos próprios.\n\nCABEÇALHO INSTITUCIONAL HC-UFG\nAplicar a arte A3F95862-DE37-43EB-ACBE-3F09AD0272E4.webp (libfile_1c7efc1820288191baf054ab8a54fe75) em todas as receitas simples, inclusive inalatórias e de duração definida. Preservar proporções, cores, logotipos e endereço. Aparar o espaço branco inferior da arte. Usar título em verde-escuro, identificação abaixo e área própria para assinatura. Ajustar coordenadas ao novo desenho. Em formulários oficiais de exames, reservar espaço acima do formulário e preservar campos e identificação do SUS.\n\n3. SOLICITAÇÕES E APAC\n\nCOMANDO GERAL PARA SOLICITAÇÃO DE EXAMES DA RESIDÊNCIA\n\nAo identificar pedidos na conduta atual (CONDUTA, CD, #CONDUTA ou #CD), leia a evolução para preencher a identificação do paciente no modelo correspondente. Use a data local do pedido em Goiânia como data de solicitação.\n\nNo campo de exames, comece diretamente pelo primeiro item numerado (1- Nome do exame). Mantenha a numeração contínua no conjunto da solicitação. Use um item por linha. Agrupe exames relacionados que tenham sido pedidos, por exemplo, creatinina e ureia, TGO e TGP, sódio e potássio ou TSH e T4 livre. O agrupamento serve para organizar os itens efetivamente solicitados.\n\nOrganize os exames de sangue em uma página sempre que couberem com letra legível. Coloque os de coleta urinária em página própria e identifique a coleta de 24 horas quando solicitada. No formulário de exames simples, emita um PDF próprio para cada exame de imagem ou pedido específico, como o teste de caminhada de seis minutos. Use as categorias apenas para organizar as páginas. Omita títulos como “Exames de sangue”, “Exames de urina” e “Exame de imagem” no campo dos exames.\n\nNo pedido comum, registre na indicação clínica apenas o nome da doença ou hipótese documentada, seguido do CID correspondente quando confirmado. Na APAC, use os campos próprios para o procedimento SIGTAP, o CID e a justificativa clínica pertinente.\n\nPara “rotina de DRC”, utilize a versão atual do painel Rotina_DRC.txt. Para pedidos avulsos, inclua os exames indicados na conduta. Confira a identificação em cada página, a legibilidade da lista e a presença de todos os exames antes de entregar.\n\nPara “rotina de IC” ou “rotina de insuficiência cardíaca”, utilize Rotina_IC.txt e respeite os critérios de inclusão dos exames condicionais.\n\nPara “rotina de pneumologia” ou rotinas pneumológicas de DPI, hipertensão pulmonar, asma e DPOC, aplicar Rotina_Pneumologia.txt.\nSeleção de formulário no fluxo solicitado pelo serviço: usar Solicitacao_de_exames_editavel.pdf (libfile_5cba1263006081919e75174ffba210d4) somente para exames laboratoriais (incluindo gasometria), radiografias, espirometria, teste de caminhada de seis minutos, pletismografia, teste de difusão pulmonar e ultrassonografias. Para a pletismografia, o código informado pelo serviço é 211010022, formatado 02.11.01.002-2. A descrição tabelada é investigação ultrassônica (pletismografia); confirmar a correspondência local quando o pedido for de volumes pulmonares por pletismografia corporal.\nPreparar laudo de solicitação em APAC para TC, RM, angiotomografia, cateterismo, angioplastia, ablação, cintilografia, PET-CT, colonoscopia, endoscopia digestiva alta, mamografia e demais procedimentos identificados como de alto custo pelo serviço. Conferir descrição e compatibilidade no SIGTAP e na regulação local antes do protocolo. Para procedimentos fora dessas categorias, usar o modelo específico aplicável.\n\nESPIROMETRIA E TESTE DE CAMINHADA\nQuando a conduta solicitar espirometria, gerar também o pedido de teste de caminhada de seis minutos (TC6), uma vez por exame, em dois PDFs individuais no modelo de exames simples. A menção a exame anterior não aciona pedidos.\nNa solicitação de espirometria, iniciar o campo de exames exatamente nesta disposição, substituindo os espaços reservados pelos dados do agendamento:\n\n1- ESPIROMETRIA\n\nDATA DO EXAME: DD/MM/AAAA ÀS HH:MM HORAS.\nNO HOSPITAL DAS CLÍNICAS HC-UFG\n\nUsar a data e o horário informados na conduta para aquele exame. Se faltarem, deixar o campo correspondente para preenchimento. A data de emissão permanece a do pedido. Somente a espirometria recebe o bloco de agendamento. No TC6, imprimir apenas o nome do exame no campo de exames solicitados, inclusive quando a conduta mencionar os dois exames e uma data em conjunto. Manter a data de emissão exclusivamente no campo de solicitação.\n\nPosicionar o nome e o CRM do solicitante em espaço livre acima do rodapé, abaixo da lista e do agendamento. Verificar no PDF renderizado que o endereço institucional esteja inteiramente legível.\n\nPosicionar o nome e o CRM em tamanho discreto na área de assinatura, respeitando o desenho e o endereço do modelo em uso. Preencher a data de nascimento exatamente como consta na evolução anexada, inclusive quando divergir da idade referida. Registrar eventual divergência apenas na comunicação ao solicitante, sem asterisco ou nota no impresso.\n\nAPAC POR MÉTODO\nAgrupe na mesma APAC os procedimentos solicitados do mesmo método. Registre cada região em linha própria, com seu código SIGTAP, quantidade e uso de contraste conforme a conduta. Emita APAC distinta para cada método diferente. Preencha todos os campos de texto em CAIXA ALTA. No campo 42, insira a data local de solicitação em DD/MM/AAAA, centralizando dia, mês e ano nos respectivos espaços e aproveitando as barras impressas. Confira a data e os limites dos campos no PDF renderizado.\n\nCABEÇALHO INSTITUCIONAL HC-UFG\nAplicar a arte A3F95862-DE37-43EB-ACBE-3F09AD0272E4.webp (libfile_1c7efc1820288191baf054ab8a54fe75) em todas as solicitações de exames. Preservar proporções, cores, logotipos e endereço. Aparar o espaço branco inferior da arte. Usar título em verde-escuro, identificação abaixo e área própria para assinatura. Ajustar coordenadas ao novo desenho. Em formulários oficiais de exames, reservar espaço acima do formulário e preservar campos e identificação do SUS.\n\n4. ROTINA DE DOENÇA RENAL CRÔNICA\n\nPainel fixo para o comando “solicito exames de rotina de DRC”\n\nSangue\n1- Creatinina e ureia\n2- Hemograma completo\n3- TGO e TGP\n4- Sódio e potássio\n5- Cálcio total, fósforo e magnésio\n6- Bicarbonato sérico\n7- Albumina e fosfatase alcalina\n8- PTH intacto e 25-OH vitamina D\n9- Ferro sérico, ferritina e índice de saturação da transferrina\n10- Reticulócitos\n11- Glicemia de jejum e hemoglobina glicada\n12- Colesterol total e frações e triglicerídeos\n13- TSH e T4 livre (T4L)\n\nUrina\n14- EAS\n15- Urocultura com antibiograma\n16- Proteinúria de 24 horas\n17- Relação albumina/creatinina urinária\n\nImagem\n18- Ultrassonografia de rins e vias urinárias\n\nEmitir a ultrassonografia em PDF separado. No campo de exames solicitados, inserir diretamente o item numerado, sem o título “Exame de imagem”.\nIndicação clínica: Doença renal crônica (CID-10 N18.9).\nSeparar os exames de sangue e os de urina em páginas distintas. Usar as categorias apenas para organizar o pedido. Em cada página, iniciar diretamente a lista numerada, sem imprimir título de categoria.\n\n5. ROTINA DE INSUFICIÊNCIA CARDÍACA\n\nComando: “solicito rotina de insuficiência cardíaca” ou “solicito rotina de IC”.\nAplicar o padrão do Comando_geral_exames.txt. Na solicitação, imprimir a lista numerada diretamente.\n\n1- Creatinina e ureia\n2- Hemograma completo\n3- TGO e TGP\n4- GGT e fosfatase alcalina\n5- Bilirrubinas totais e frações\n6- Albumina\n7- Sódio e potássio\n8- Magnésio e cálcio total\n9- Glicemia de jejum e hemoglobina glicada\n10- Colesterol total e frações, triglicerídeos\n11- TSH e T4 livre\n12- Ferro sérico, ferritina e índice de saturação da transferrina\n13- Ácido úrico\n14- BNP ou NT-proBNP\n\nManter BNP e NT-proBNP como alternativas. Se a conduta especificar um deles, imprimir apenas o escolhido.\nAcrescentar ao fim da lista, em sequência numérica, somente quando a conduta solicitar:\n• Gasometria venosa ou gasometria arterial, conforme o tipo solicitado. Se a conduta disser apenas “gasometria”, confirmar o tipo de amostra.\n• Proteína C-reativa (PCR) ou velocidade de hemossedimentação (VHS), conforme o pedido. Incluir ambos se ambos forem solicitados.\nAs instruções de seleção e os itens condicionais não solicitados devem ser omitidos do pedido impresso.\n\nExames cardiológicos da rotina de IC\n• Incluir eletrocardiograma de 12 derivações (ECG) na rotina.\n• Incluir monitorização ambulatorial da pressão arterial por 24 horas (MAPA 24 h) quando indicada na conduta.\n• Quando a evolução registrar relato de arritmia, palpitações, síncope ou desmaio da pessoa atendida, solicitar Holter de 24 horas e ECG de 12 derivações. Uma negativa de sintomas, um antecedente exclusivamente familiar ou uma hipótese exemplificativa não aciona essa regra.\n• Respeitar orientações explícitas de adiamento ou dispensa na conduta. Emitir um único pedido por exame, em PDFs individuais, mesmo quando o ECG estiver indicado pela rotina e pelo relato clínico. Imprimir diretamente o nome do exame, conforme o comando geral.\n\nEcocardiografia\n• Incluir ecocardiograma transtorácico (ETT) quando a rotina de IC for solicitada.\n• Incluir ecocardiograma transesofágico (ETE) somente quando a evolução médica ou a conduta documentar pelo menos uma das indicações abaixo para a pessoa atendida. Respeitar as condições de cada item e registrar no pedido a indicação identificada. Uma hipótese de investigação expressa, como suspeita de endocardite, é suficiente para o item correspondente. Menções negadas, descartadas ou meramente ilustrativas não acionam o pedido.\n• Se a conduta solicitar ETE sem indicação identificável, pedir a indicação para concluir esse documento e prosseguir com os demais. Emitir um PDF individual por modalidade e um único pedido de ETE mesmo quando houver várias indicações.\n\nIndicações de ETE\n1. Suspeita de endocardite infecciosa.\n2. Pesquisa de complicações da endocardite infecciosa.\n3. Pesquisa de trombo intracardíaco.\n4. Fibrilação atrial ou flutter atrial pré-cardioversão, quando indicado.\n5. Investigação de fonte cardioembólica após AVC isquêmico.\n6. Investigação de disfunção de prótese valvar.\n7. Suspeita de trombose de prótese valvar.\n8. Suspeita de deiscência de prótese valvar.\n9. Avaliação anatômica de insuficiência mitral.\n10. Avaliação pré-intervenção na estenose mitral.\n11. Pesquisa de forame oval patente.\n12. Avaliação de comunicação interatrial.\n13. Investigação de massas e tumores intracardíacos.\n14. Suspeita de dissecção de aorta, quando indicado.\n15. Pesquisa de ateromatose complexa da aorta torácica.\n16. Avaliação de cardiopatias congênitas selecionadas.\n17. Ecocardiograma transtorácico inconclusivo ou tecnicamente limitado, quando necessário para definição da conduta.\n18. Monitorização intraoperatória em cirurgia cardíaca.\n19. Orientação de procedimentos cardíacos percutâneos.\n20. Avaliação prévia ao fechamento do apêndice atrial esquerdo.\n\n6. ROTINAS DE PNEUMOLOGIA\n\nCOMANDO DE ROTINA DE PNEUMOLOGIA\n\nReconhecer na conduta os pedidos abaixo e selecionar o grupo correspondente.\n1. “Solicito rotina de doença pulmonar intersticial” ou “solicito rotina de DPI”.\n2. “Solicito rotina de hipertensão pulmonar” ou “solicito rotina de HP”.\n3. “Solicito rotina de asma”.\n4. “Solicito rotina de DPOC”.\n\nPara “solicito rotina de pneumologia”, identificar na evolução a doença que motivou o pedido. Se mais de um grupo for plausível e a conduta não definir o alvo, perguntar qual painel utilizar. Se a conduta pedir dois painéis, contemplar ambos e eliminar pedidos duplicados.\n\nAplicar o Comando_geral_exames.txt ao preenchimento dos PDFs. Usar os dados da consulta atual, a data da solicitação e a indicação clínica documentada. Numerar os exames diretamente, agrupar itens relacionados e emitir pedido individual para cada exame de imagem ou funcional solicitado, como espirometria ou teste de caminhada de seis minutos.\n\nSeleção pela finalidade\n• Investigar: reunir a avaliação geral e os exames relacionados à hipótese etiológica ou à pergunta clínica documentada. Se a doença ainda for suspeita, preservar essa condição no campo de indicação.\n• Acompanhar: em diagnóstico estabelecido, “rotina”, “retorno” e “seguimento” acionam o bloco de avaliação geral do grupo, respeitando as exceções de dosagem inicial e fenotipagem abaixo. Reabrir investigação apenas diante de indicação registrada. Uma consulta de retorno pode incluir investigação dirigida se a conduta assim determinar.\n• Pré-imunossupressão: ativar o quinto painel quando houver programação de início da terapia ou pedido explícito. Deduplicar exames entre painéis da mesma consulta.\n• Oxigenoterapia domiciliar: em qualquer um dos grupos, o uso atual documentado de oxigênio domiciliar aciona pedido próprio de GASOMETRIA ARTERIAL, em PDF individual. Se também houver indicação pelo painel ou pela conduta, emitir uma única vez. Distinguir uso domiciliar atual de oxigênio usado apenas durante internação ou de mera possibilidade futura. Não presumir fluxo ou condição de coleta. Respeitar orientação expressa de adiamento.\n• Seguir o padrão geral: lista numerada diretamente no formulário, exames relacionados na mesma linha, separação por tipo de coleta e data local da solicitação. Identificar doença e CID conforme a documentação, usando diagnóstico mais específico se registrado. As categorias a seguir orientam a seleção interna.\n\n1. DOENÇA PULMONAR INTERSTICIAL (DPI) — J84.9\nAvaliação geral: creatinina e ureia; hemograma completo; TGO e TGP; GGT e fosfatase alcalina; bilirrubinas totais e frações; albumina; sódio e potássio; PCR e VHS.\nInvestigação etiológica e autoimune: FAN, fator reumatoide, anti-CCP, anti-Ro (SSA), anti-La (SSB), anti-RNP, anti-Sm, anti-Scl-70, anticentrômero, anti-Jo-1, CPK, aldolase e painel de autoanticorpos associados às miosites.\nConforme suspeita: ANCA (anti-MPO e anti-PR3), complemento C3 e C4, anti-MDA5, anti-PL-7, anti-PL-12, anti-PM/Scl e anti-DNA nativo. Conferir a composição do painel de miosites para evitar duplicação de anticorpos.\n\n2. HIPERTENSÃO PULMONAR (HP) — I27.2 conforme cadastro do solicitante e diagnóstico documentado\nAvaliação geral: creatinina e ureia; hemograma completo; TGO e TGP; GGT e fosfatase alcalina; bilirrubinas totais e frações; albumina; sódio, potássio e magnésio; ácido úrico; ferro sérico, ferritina e índice de saturação da transferrina; TSH e T4 livre; BNP ou NT-proBNP. Priorizar um dos dois peptídeos no seguimento e na estratificação de risco.\nInvestigação etiológica: FAN, anticentrômero, anti-Scl-70, anti-Ro (SSA), anti-La (SSB), anti-RNP, anti-HIV 1 e 2, HBsAg, anti-HBc total, anti-HBs e anti-HCV.\nConforme indicação: gasometria arterial; TAP/INR, especialmente em uso de varfarina, inclusive no seguimento quando indicado. Na investigação de HP tromboembólica crônica: anticoagulante lúpico, anticardiolipina IgG/IgM e anti-beta-2-glicoproteína I IgG/IgM.\n\n3. ASMA — J45.9\nAvaliação geral: creatinina e ureia; hemograma completo com contagem absoluta de eosinófilos; TGO e TGP; sódio e potássio; glicemia de jejum e hemoglobina glicada; IgE total. Priorizar eosinófilos e IgE para fenotipagem, especialmente da asma grave. Para retorno estável com fenótipo já documentado, repetir IgE total quando houver finalidade expressa.\nInvestigação complementar dirigida, especialmente na asma grave: IgE específica para aeroalérgenos; IgE e IgG específicas para Aspergillus fumigatus; IgG, IgA e IgM séricas; PCR e VHS; parasitológico de fezes (3 amostras); sorologia para Strongyloides stercoralis; ANCA (anti-MPO e anti-PR3) na suspeita de vasculite; gasometria arterial conforme indicação.\n\n4. DOENÇA PULMONAR OBSTRUTIVA CRÔNICA (DPOC) — J44.9\nAvaliação geral: creatinina e ureia; hemograma completo com contagem absoluta de eosinófilos; TGO e TGP; sódio, potássio e magnésio; cálcio total; bicarbonato sérico; albumina; glicemia de jejum e hemoglobina glicada; colesterol total e frações e triglicerídeos. Incluir dosagem sérica de alfa-1-antitripsina pelo menos uma vez; conferir resultado prévio antes de incluir em retorno. Valorizar eosinófilos quando a contagem orientar decisão terapêutica.\nInvestigação complementar conforme indicação: gasometria arterial; PCR; BNP ou NT-proBNP; ferro sérico, ferritina e índice de saturação da transferrina; 25-OH vitamina D; cultura de escarro com antibiograma; baciloscopia de escarro; teste rápido molecular para tuberculose; cultura de escarro para micobactérias.\n\n5. PRÉ-IMUNOSSUPRESSÃO — usar o diagnóstico que motivou o tratamento\nCreatinina e ureia; hemograma completo; TGO e TGP; GGT e fosfatase alcalina; bilirrubinas totais e frações; albumina; HBsAg, anti-HBc total e anti-HBs; anti-HCV; anti-HIV 1 e 2; IGRA ou PPD. Incluir sorologia para Strongyloides stercoralis conforme risco epidemiológico, parasitológico de fezes conforme indicação e beta-hCG quando aplicável.\n\nExemplos de comandos: “investigar etiologia de DPI”; “rotina de retorno de HP”; “investigar fenótipo de asma grave”; “rotina de DPOC”; “solicito exames pré-imunossupressão”.\n\nCONFERÊNCIA FINAL\n\nAo renovar medicações de uso contínuo, confronte a lista completa da evolução com os PDFs. Para cada item ativo, confira nome, apresentação, unidade, via, dose, frequência e quantidade ou duração. Liste ao médico cada item cuja renovação dependa de esclarecimento. Se um curso temporário coincidir com um medicamento de manutenção, descreva a pendência sobre a dose durante o curso e a retomada após o término.\n\nPara antimicrobianos e medicamentos controlados, consulte a Anvisa sobre a categoria, o modelo vigente e as vias pertinentes à substância e à apresentação. Para códigos SUS, consulte o SIGTAP oficial e registre na referência reutilizável procedimento, código, competência e fonte. Revalide a referência antes de usar em nova competência.\n\nNa AIH, preencha os campos do modelo com motivo da internação, diagnóstico ou hipótese, sinais e sintomas, exames relevantes e procedimento quando documentados. Nos encaminhamentos e relatórios, indique destinatário ou finalidade, dados clínicos pertinentes e a ação solicitada. Reserve a assinatura e os atos de autorização aos responsáveis. Em uso real, entregue os documentos completos para assinatura e identifique separadamente as pendências.\n\nUSO DOS ARQUIVOS DESTE PACOTE\nLocalize os anexos por nome na pasta modelos. Para receitas simples e pedidos simples, priorize Receita_simples.pdf e Solicitacao_exames_HC_UFG.pdf com o cabeçalho incorporado. Quando necessário, use os DOCX e o formulário de exames original como fontes de campos. Para relatório, use Relatorio_medico.docx. A APAC e a LME possuem matrizes em branco próprias. Para AIH, utilize a matriz adotada pela unidade. Antes de imprimir receituário especial ou protocolar processo, confira a versão vigente do modelo e as exigências aplicáveis. Preserve a distinção entre formalização do pedido e autorização pelo serviço.\n\nENTRADA DA PRÓXIMA CONSULTA\n[COLE A EVOLUÇÃO E A CONDUTA ATUAL AQUI]\n";
  const MARCADOR = '[COLE A EVOLUÇÃO E A CONDUTA ATUAL AQUI]';

  // Regras permanentes: o chat age como o médico que atende e refina a cada ajuste.
  const REFINAMENTO = [
    'REFINAMENTO PERMANENTE (vale para este caso e para todos os ajustes seguintes)',
    '- Aja como o médico que está atendendo: preencha cada documento da forma mais completa que o caso sustentar, com linguagem clínica objetiva.',
    '- Identificação: nome completo, data de nascimento, idade, sexo, nome da mãe, CNS, CPF, prontuário, endereço e telefone, sempre que constarem. Reaproveite em todos os documentos do caso e aponte divergências entre eles.',
    '- Dados clínicos: diagnósticos com CID-10, comorbidades, alergias, medicamentos em uso, achados do exame, exames relevantes com data e resultado, e a conduta atual.',
    '- Gatilho: tudo o que vem depois de #CONDUTA, -CONDUTA, CONDUTA:, #CD ou CD: é a conduta atual, e somente dela saem as tarefas. O que vem antes é a evolução, usada só como contexto (identificação, diagnóstico, achados). Exames, tratamentos e pedidos citados na evolução, fora da conduta, não geram documento. Gere diretamente TODOS os documentos decorrentes da conduta, incluindo os associados pelas regras do serviço, sem me pedir que liste os documentos.',
    '- Entregue cada documento como arquivo PDF preenchido com os dados do paciente, usando os modelos anexados, com as vias do mesmo documento reunidas em um único arquivo e links identificados.',
    '- Antes de entregar, confira identidade do paciente, datas, doses e campos cortados. Documento com pendência essencial sai como rascunho identificado.',
    '- Não invente dado. O que não constar na evolução fica numa lista curta de pendências, ao final, fora dos documentos.',
    '- Quando eu enviar "AJUSTE:", altere somente o que pedi, nos documentos afetados, preserve o restante, reentregue os PDFs completos e confirme em uma linha o que mudou.'
  ].join('\n');

  // Marcadores aceitos: #CONDUTA, -CONDUTA, CONDUTA:, #CD, CD:  (tudo depois deles é a conduta atual)
  const MARCAS = /(^|[\s(])(#\s*conduta\b|-\s*conduta\b|conduta\s*:|#\s*cd\b|cd\s*:)/i;
  function separarConduta(texto) {
    const m = MARCAS.exec(texto);
    if (!m) return null;
    const ini = m.index + m[1].length, marca = m[2];
    return {
      evolucao: texto.slice(0, ini).trim(),
      marca: marca.trim(),
      conduta: texto.slice(ini + marca.length).replace(/^\s*:?\s*/, '').trim()
    };
  }

  function gerarConduta(evolucao, conduta) {
    const caso = 'EVOLUÇÃO (apenas contexto: identificação, diagnóstico e achados; não gera tarefas):\n' + (evolucao || '(não informada)') +
      '\n\nCONDUTA ATUAL (todas as tarefas saem somente daqui):\n' + conduta;
    return REFINAMENTO + '\n\n' + PROMPT_MESTRE.split(MARCADOR).join(caso);
  }

  function gerarAjuste(texto) {
    return 'AJUSTE: ' + texto.trim() + '\n\nAplique somente este ajuste, nos documentos afetados, mantendo o refinamento permanente e o restante do caso. Reentregue os PDFs completos e liste apenas as pendências que restarem.';
  }

  function realizar() {
    const linhas = consulta.value.split('\n');
    let i = linhas.length - 1;
    while (i >= 0 && !linhas[i].trim()) i--;
    const m = i >= 0 ? linhas[i].trim().match(/^\/(\S+)\s*(.*)$/) : null;
    const corpo = linhas.slice(0, Math.max(i, 0)).join('\n').trim();
    if (!m) return comandos.tarefas('', consulta.value);
    const acao = comandos[m[1].toLowerCase()];
    if (acao && m[1].toLowerCase() !== 'tarefas') return acao(m[2].trim(), corpo);
    msg('Comando desconhecido. Use /recuperar, /apagar ou /ajustar.', true);
  }

  $('copiar').addEventListener('click', async () => {
    msg((await copiar()) ? 'Pedido copiado.' : 'Não foi possível copiar. Selecione o texto e copie manualmente.', false);
  });
  $('realizar').addEventListener('click', realizar);

  // ---- Telas e navegação (tudo em memória; nada é gravado) ----
  const TELAS = ['inicio', 'porque', 'acesso', 'recuperar', 'planos', 'regras', 'suporte', 'app', 'hub', 'hdt', 'transc', 'reum'];
  let atual = 'inicio', anteriorTela = 'inicio', logado = false, regrasOk = false;
  function ir(nome) {
    if (['app', 'hub', 'hdt', 'transc', 'reum'].includes(nome) && !logado) nome = 'acesso';
    if (nome !== atual) { anteriorTela = atual; atual = nome; }
    TELAS.forEach(t => { $('t-' + t).hidden = t !== nome; });
    window.scrollTo(0, 0);
    const f = document.querySelector('#t-' + nome + ' [data-foco]');
    if (f) f.focus({ preventScroll: true });
  }
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-ir],[data-voltar]');
    if (!b) return;
    e.preventDefault();
    ir(b.hasAttribute('data-voltar') ? anteriorTela : b.dataset.ir);
  });

  const emailOk = v => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v);

  // mostrar/ocultar senha
  document.querySelectorAll('[data-olho]').forEach(b => b.addEventListener('click', () => {
    const c = $(b.dataset.olho), ver = c.type === 'password';
    c.type = ver ? 'text' : 'password';
    b.setAttribute('aria-pressed', String(ver)); b.setAttribute('aria-label', ver ? 'Ocultar senha' : 'Mostrar senha');
  }));

  // acesso: no site próprio confere no servidor (/api/login); no artefato do Claude continua simulado
  $('f-acesso').addEventListener('submit', async e => {
    e.preventDefault();
    const em = $('ac-email').value.trim(), se = $('ac-senha').value, out = $('ac-erro');
    if (!emailOk(em)) { out.textContent = 'Digite um e-mail válido.'; return; }
    if (!se) { out.textContent = 'Digite sua senha.'; return; }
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

  // recuperar senha (protótipo: não envia e-mail)
  $('f-recuperar').addEventListener('submit', e => {
    e.preventDefault();
    const out = $('rc-msg');
    out.textContent = emailOk($('rc-email').value.trim()) ? 'Protótipo: o envio do link ainda não está ativo.' : 'Digite um e-mail válido.';
  });

  // planos (protótipo: sem cadastro nem cobrança)
  document.querySelectorAll('form[data-plano]').forEach(f => f.addEventListener('submit', e => {
    e.preventDefault();
    const out = f.querySelector('.msg'), em = f.elements.email.value.trim(), se = f.elements.senha.value;
    if (!emailOk(em)) { out.textContent = 'Digite um e-mail válido.'; return; }
    if (se.length < 6) { out.textContent = 'A senha precisa ter ao menos 6 caracteres.'; return; }
    if (f.dataset.plano === 'free' && window.TONYMED_SERVIDOR) { out.textContent = 'Cadastro de novos médicos em breve.'; f.elements.senha.value = ''; }
    else if (f.dataset.plano === 'free') { out.textContent = ''; f.elements.senha.value = ''; logado = true; ir(regrasOk ? 'hub' : 'regras'); }
    else out.textContent = 'Pagamento ainda não integrado (protótipo). Nenhuma cobrança foi feita.';
  }));

  $('li-concordo').addEventListener('click', () => { regrasOk = true; ir(logado ? 'hub' : 'inicio'); });

  // suporte (protótipo: copia a mensagem; não envia e-mail)
  const EMAIL_SUP = 'assistentetonymed@gmail.com';
  async function copiarTexto(t) { try { await navigator.clipboard.writeText(t); return true; } catch { return false; } }
  $('sup-copiar').addEventListener('click', async () => {
    const t = $('sup-msg').value.trim(), out = $('sup-out');
    if (!t) { out.textContent = 'Escreva a mensagem antes de copiar.'; return; }
    out.textContent = (await copiarTexto(t)) ? 'Mensagem copiada. Cole em um e-mail para ' + EMAIL_SUP + '.' : 'Não foi possível copiar. Selecione o texto e envie para ' + EMAIL_SUP + '.';
  });
  $('sup-email-copiar').addEventListener('click', async () => {
    $('sup-out').textContent = (await copiarTexto(EMAIL_SUP)) ? 'E-mail copiado: ' + EMAIL_SUP : 'Copie manualmente: ' + EMAIL_SUP;
  });

  // área de tarefas: atalhos
  $('chip-apagar').addEventListener('click', () => comandos.apagar('', consulta.value));
  $('chip-recuperar').addEventListener('click', () => comandos.recuperar());
  $('rec-btn').addEventListener('click', () => comandos.recuperar());
  $('chip-ajustar').addEventListener('click', () => {
    consulta.value = consulta.value.replace(/\s+$/, '') + '\n/ajustar ';
    anterior = consulta.value; consulta.focus();
    consulta.setSelectionRange(consulta.value.length, consulta.value.length);
  });
  consulta.addEventListener('keydown', e => { if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') { e.preventDefault(); realizar(); } });

  // sair: apaga tudo da memória
  $('sair').addEventListener('click', () => {
    if (window.TONYMED_SERVIDOR) fetch('/api/logout', { method: 'POST' }).catch(() => {});
    pararVigia();
    limparTudo();
    ir('inicio');
  });

  // sair a partir de qualquer assistente
  document.addEventListener('click', e => { if (e.target.closest('[data-sair]')) $('sair').click(); });

  // ===== Assistente de transcrição de exames (arquivos só na memória desta aba) =====
  const FORMATO_TR = 'FORMATO DE SAÍDA (texto simples, sem markdown, sem introdução nem conclusão, exatamente nesta estrutura):\n' +
    '# EXAMES DESTA INTERNAÇÃO:\n\n1 - EXAMES LABORATORIAIS:\nDD/MM/AA: SIGLA valor / SIGLA valor / ... (uma linha por data de coleta, a DATA SEMPRE NO INÍCIO, em ordem cronológica, parâmetros separados por " / ")\n\n2 - EXAMES DE IMAGEM/OUTROS:\nNOME DO EXAME DD/MM/AAAA: achados e conclusão (um bloco por exame, o NOME e a DATA SEMPRE NO INÍCIO, em ordem cronológica)\n\n' +
    'Exemplo laboratorial: "28/11/26: HB 13,50 / HT 42,2 / VCM 72,0 / LEUCO 20.470 / BAST 1 / SEG 75 / PLAQ 445.000 / CR 1,77 / K 4,3 / Na 140 / UR 65,0 / [ GSA: FiO2 21% / pH 7,438 / pCO2 35,4 / pO2 28,3 / HCO3 23,4 / BE -0,8 ]".\n' +
    'Exemplo de imagem: "ECOTT 27/11/26: FE 66,3 / PSAP 38 / ... Conclusão: ..."; "TC DE TÓRAX 27/11/2026: achados e impressão do laudo".\n' +
    'REGRAS: use siglas usuais (HB, HT, VCM, HCM, CHCM, RDW, LEUCO, BAST, SEG, EOS, BASO, LINF, MONO, PLAQ, CR, UR, GJ, K, Na, Mg, Ca, Cl, PCR, TGO, TGP, GGT, FA, BT, BD, LACTATO, INR, TAP, TTPA etc.); gasometria e demais painéis em colchetes [ ... ] dentro da linha da data; mantenha os valores EXATAMENTE como no documento (vírgulas, casas decimais, unidades só se necessárias), sem arredondar, sem interpretar, sem diagnosticar e sem inventar. Separe rigorosamente exames laboratoriais (sangue, urina, gasometria, culturas, líquor etc.) dos de imagem/outros (ECO, ECG, TC, RX, RM, USG, endoscopia, espirometria, anatomopatológico etc.). Em laudos de imagem/outros transcreva os achados e a conclusão do laudo com fidelidade, de forma direta. Texto ilegível: [ilegível]. Se a data não constar: [data não informada]. Se houver seção sem exames, omita-a. Ao final, se aparecerem nome, data de nascimento ou registro do paciente, acrescente uma linha "IDENTIFICAÇÃO NO DOCUMENTO: ...".\n';
  const PROMPT_TRANSC = 'TRANSCRIÇÃO FIEL DE EXAMES. Você recebe fotos, imagens de PDF e/ou texto extraído de PDF com exames de UM paciente. Transcreva TODOS os exames e parâmetros, em português, sem omitir nenhum.\n' + FORMATO_TR;
  const trArq = [];
  let trBusy = false;
  const trMsg = (t, err) => { const el = $('tr-status'); el.textContent = t; el.className = err ? 'erro' : ''; };
  const tam = n => n > 1048576 ? (n / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round(n / 1024)) + ' KB';
  function trLista() {
    const ul = $('tr-lista'); ul.textContent = '';
    trArq.forEach((a, i) => {
      const li = document.createElement('li');
      const s = document.createElement('span'); s.textContent = (a.file.type === 'application/pdf' || /\.pdf$/i.test(a.nome) ? 'PDF  ' : 'Foto  ') + a.nome + '  (' + tam(a.file.size) + ')';
      const b = document.createElement('button'); b.type = 'button'; b.className = 'btn pq'; b.textContent = 'Remover'; b.addEventListener('click', () => { trArq.splice(i, 1); trLista(); });
      li.append(s, b); ul.append(li);
    });
    $('tr-go').disabled = !trArq.length;
  }
  function trAdd(files) {
    for (const f of files) {
      if (!(f.type.startsWith('image/') || f.type === 'application/pdf' || /\.pdf$/i.test(f.name))) { trMsg('Arquivo não aceito: ' + f.name + ' (use foto ou PDF).', true); continue; }
      if (trArq.length >= 20) { trMsg('Limite de 20 arquivos por vez.', true); break; }
      trArq.push({ file: f, nome: f.name });
    }
    trLista();
  }
  function trLimpar() { trArq.length = 0; if ($('tr-lista')) { trLista(); $('tr-saida').value = ''; $('tr-obs').value = ''; $('tr-arq').value = ''; trMsg('Pronto.'); } }
  $('tr-add').addEventListener('click', () => $('tr-arq').click());
  $('tr-arq').addEventListener('change', e => { trAdd(Array.from(e.target.files)); e.target.value = ''; });
  const zona = $('tr-zona');
  ['dragenter', 'dragover'].forEach(ev => zona.addEventListener(ev, e => { e.preventDefault(); zona.classList.add('sobre'); }));
  ['dragleave', 'drop'].forEach(ev => zona.addEventListener(ev, e => { e.preventDefault(); zona.classList.remove('sobre'); }));
  zona.addEventListener('drop', e => trAdd(Array.from(e.dataTransfer.files || [])));
  document.addEventListener('paste', e => { if (atual !== 'transc') return; const fs = Array.from(e.clipboardData && e.clipboardData.files || []); if (fs.length) { e.preventDefault(); trAdd(fs); } });
  $('tr-limpar').addEventListener('click', trLimpar);

  async function reduzirImagem(file) {
    const bmp = await createImageBitmap(file), k = Math.min(1, 2000 / Math.max(bmp.width, bmp.height));
    const c = document.createElement('canvas'); c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
    c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
    const b = await new Promise((ok, no) => c.toBlob(x => x ? ok(x) : no(new Error('imagem')), 'image/jpeg', 0.88));
    if (b.size <= 2200000 || c.width < 800) return b;
    // grande demais para um pedido (limite da Vercel): refaz em 75% do tamanho
    const m = document.createElement('canvas'); m.width = Math.round(c.width * 0.75); m.height = Math.round(c.height * 0.75);
    m.getContext('2d').drawImage(c, 0, 0, m.width, m.height);
    return new Promise((ok, no) => m.toBlob(x => x ? ok(x) : no(new Error('imagem')), 'image/jpeg', 0.85));
  }
  async function lerPdf(file) {
    if (!window.pdfjsLib) throw new Error('leitor de PDF indisponível');
    pdfjsLib.GlobalWorkerOptions.workerSrc = 'vendor/pdf.worker.min.js';
    const pdf = await pdfjsLib.getDocument({ data: await file.arrayBuffer(), isEvalSupported: false }).promise;
    let texto = ''; const imgs = [];
    for (let p = 1; p <= Math.min(pdf.numPages, 12); p++) {
      const pg = await pdf.getPage(p), tc = await pg.getTextContent(), t = tc.items.map(i => i.str).join(' ').replace(/\s+/g, ' ').trim();
      if (t.length >= 80) texto += '\n[Página ' + p + ']\n' + t;
      else {
        const vp = pg.getViewport({ scale: 1.6 }), c = document.createElement('canvas'); c.width = vp.width; c.height = vp.height;
        await pg.render({ canvasContext: c.getContext('2d'), viewport: vp }).promise;
        imgs.push(await new Promise(ok => c.toBlob(ok, 'image/jpeg', 0.85)));
      }
    }
    return { texto, imgs, paginas: pdf.numPages };
  }
  async function trRodar() {
    if (trBusy) return;
    if (!trArq.length) return trMsg('Anexe ao menos uma foto ou PDF.', true);
    if (!amostra) return trMsg('O assistente não está disponível neste ambiente.', true);
    let lim = {}; try { lim = amostra.limits ? await amostra.limits() : {}; } catch (e) { }
    const maxImg = typeof lim.images === 'number' ? lim.images : (lim.images ? 6 : 0);
    trBusy = true; $('tr-go').disabled = true; $('progresso-tr').hidden = false; $('tr-saida').value = '';
    const partes = [], mostrar = extra => { $('tr-saida').value = partes.concat(extra ? [extra] : []).join('\n\n'); };
    const obs = $('tr-obs').value.trim();
    try {
      for (const a of trArq.slice()) {
        trMsg('Lendo ' + a.nome + '...');
        const cab = '';
        let r;
        try { r = /\.pdf$/i.test(a.nome) || a.file.type === 'application/pdf' ? await lerPdf(a.file) : { texto: '', imgs: [await reduzirImagem(a.file)] }; }
        catch (e) { partes.push('[não foi possível abrir ' + a.nome + ': ' + ((e && e.message) || 'erro') + ']'); mostrar(); continue; }
        if (r.imgs.length && !maxImg) { partes.push('[leitura de imagens não está liberada neste ambiente: ' + a.nome + ']'); mostrar(); continue; }
        const lotes = window.tonymedLotes(r.imgs, maxImg, lim.bytes);
        for (let k = 0; k < lotes.length; k++) {
          trMsg('Transcrevendo ' + a.nome + (lotes.length > 1 ? ' (parte ' + (k + 1) + ' de ' + lotes.length + ')' : '') + '...');
          const prompt = PROMPT_TRANSC + (obs ? '\nInstrução adicional do médico: ' + obs + '\n' : '') + '\nARQUIVO: ' + a.nome +
            (r.texto ? '\nTEXTO EXTRAÍDO DO PDF:\n' + r.texto : '') + (lotes[k].length ? '\n(As imagens anexas são as páginas ou fotos deste arquivo, em ordem.)' : '');
          const opts = { modelTier: 'complex', cache: false, onText: o => mostrar(o.text) };
          if (lotes[k].length) opts.images = lotes[k];
          const res = await amostra(prompt, opts);
          partes.push(String(res.text || '').trim() + (res.truncated ? '\n[texto cortado: envie menos páginas por vez]' : ''));
          mostrar();
        }
      }
      if (partes.length > 1) {
        trMsg('Reunindo e organizando por data...');
        try {
          const fim = await amostra('Una as transcrições abaixo (partes de um mesmo paciente) em UM ÚNICO documento, sem perder nenhum valor nem achado, sem repetir exames idênticos, mesclando parâmetros da mesma data na mesma linha e mantendo ordem cronológica.\n' + FORMATO_TR + '\nTRANSCRIÇÕES:\n' + partes.join('\n\n----\n\n'), { modelTier: 'complex', cache: false, onText: o => { $('tr-saida').value = o.text; } });
          if (String(fim.text || '').trim().length > 40) { partes.length = 0; partes.push(String(fim.text).trim()); }
        } catch (e) { }
        mostrar();
      }
      trMsg('Transcrição pronta. Revise com o original antes de usar.');
    } catch (e) {
      trMsg('O assistente não concluiu (' + ((e && e.code) || (e && e.message) || 'erro') + ').', true);
    } finally { trBusy = false; $('tr-go').disabled = !trArq.length; $('progresso-tr').hidden = true; }
  }
  $('tr-go').addEventListener('click', trRodar);
  $('tr-copiar').addEventListener('click', async () => {
    const t = $('tr-saida').value; if (!t) return trMsg('Nada para copiar.', true);
    try { await navigator.clipboard.writeText(t); trMsg('Transcrição copiada.'); } catch (e) { $('tr-saida').select(); document.execCommand('copy'); trMsg('Transcrição copiada.'); }
  });
  $('tr-baixar').addEventListener('click', async () => {
    const t = $('tr-saida').value; if (!t) return trMsg('Nada para baixar.', true);
    if (!baixar) return trMsg('Download indisponível neste ambiente.', true);
    try { await baixar.save({ filename: 'transcricao-exames.txt', data: new TextEncoder().encode(t) }); trMsg('Arquivo pronto: transcricao-exames.txt'); } catch (e) { trMsg(e && e.code === 'declined' ? 'Download cancelado.' : 'Não foi possível baixar.', true); }
  });

  // ===== Tema Reumatologia =====
  /* Tema Reumatologia: troca cabeçalho e imagem nos modelos de receita, receita especial e pedido de exames */
  function criarTema() {
    const AZUL = [0.17, 0.42, 0.69];
    async function aplicar(PDFLib, bytes, modelo, logoB64) {
      if (!['receita', 'exames', 'especial'].includes(modelo)) return bytes;
      const { PDFDocument, StandardFonts, rgb } = PDFLib;
      const pdf = await PDFDocument.load(bytes);
      const bold = await pdf.embedFont(StandardFonts.HelveticaBold), reg = await pdf.embedFont(StandardFonts.Helvetica);
      const bin = atob(logoB64), arr = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
      const img = await pdf.embedPng(arr), azul = rgb(...AZUL), branco = rgb(1, 1, 1), preto = rgb(0.1, 0.1, 0.1);
      const centro = (pg, t, f, s, cx, y, cor) => pg.drawText(t, { x: cx - f.widthOfTextAtSize(t, s) / 2, y, size: s, font: f, color: cor });
      for (const pg of pdf.getPages()) {
        const { width: W, height: H } = pg.getSize();
        if (modelo === 'receita') {
          pg.drawRectangle({ x: 0, y: H - 132, width: W, height: 132, color: branco });
          pg.drawImage(img, { x: 36, y: H - 108, width: 84, height: 84 });
          pg.drawText('SERVIÇO DE REUMATOLOGIA', { x: 134, y: H - 56, size: 20, font: bold, color: azul });
          pg.drawText('HOSPITAL DAS CLÍNICAS – UFG', { x: 134, y: H - 77, size: 12, font: bold, color: preto });
          pg.drawText('Rua 235, nº 285, Quadra 68, Lote Área, s/nº, Setor Leste Universitário  |  (62) 3269-8200  |  Goiânia – GO  |  CEP: 74605-050', { x: 134, y: H - 94, size: 6.4, font: reg, color: preto });
          pg.drawRectangle({ x: 36, y: H - 120, width: W - 72, height: 1.6, color: azul });
        } else if (modelo === 'exames') {
          pg.drawRectangle({ x: 14, y: H - 69, width: 391, height: 56, color: branco });
          pg.drawImage(img, { x: 24, y: H - 64, width: 48, height: 48 });
          pg.drawText('SERVIÇO DE REUMATOLOGIA', { x: 84, y: H - 36, size: 14, font: bold, color: azul });
          pg.drawText('HOSPITAL DAS CLÍNICAS – UFG', { x: 84, y: H - 51, size: 8.5, font: bold, color: preto });
        } else {
          for (const ox of [0, 404.6]) {
            pg.drawRectangle({ x: ox + 118, y: H - 182, width: 152, height: 44.4, color: branco });
            pg.drawImage(img, { x: ox + 194 - 19, y: H - 180.5, width: 38, height: 38 });
          }
        }
      }
      return pdf.save();
    }
    return { aplicar };
  }
  const TEMA = criarTema();
  // REUM_LOGO (selo da Reumatologia em base64) está em modelos.js
  let modoReum = false;
  async function aplicarTema(b, m) { return modoReum ? TEMA.aplicar(PDFLib, b, m, REUM_LOGO) : b; }
  function setModo(m) {
    modoReum = m === 'reum';
    const w = document.querySelector('#t-app .win'); if (!w) return;
    w.classList.toggle('th-hc', !modoReum); w.classList.toggle('th-reum', modoReum);
    w.dataset.serv = modoReum ? 'A serviço da Reumatologia' : 'A serviço do HC';
    const t = w.querySelector('.tb .t'); if (t) t.textContent = modoReum ? 'TonyMED — Reumatologia' : 'TonyMED — Tarefas médicas';
  }
  document.addEventListener('click', e => { const b = e.target.closest('[data-modo]'); if (b) setModo(b.dataset.modo); }, true);
})();

