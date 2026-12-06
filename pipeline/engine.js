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
  const OPS = /*OPS*/{};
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
if (typeof module !== 'undefined') module.exports = criarMotor;
