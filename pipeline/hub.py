# ===== HUB: 3 assistentes após o login =====
HC_IMG = "data:image/png;base64," + open('/home/claude/build/hc_sq.b64').read().strip()

REUM_IMG = "data:image/png;base64," + open('/home/claude/build/reum.b64').read().strip()
def rr(a, b):
    global router
    assert router.count(a) >= 1, a[:60]
    router = router.replace(a, b)

rr("const TELAS = ['inicio', 'porque', 'acesso', 'recuperar', 'planos', 'regras', 'suporte', 'app'];", "const TELAS = ['inicio', 'porque', 'acesso', 'recuperar', 'planos', 'regras', 'suporte', 'app', 'hub', 'hdt', 'transc', 'reum'];")
rr("if (nome === 'app' && !logado) nome = 'acesso';", "if (['app', 'hub', 'hdt', 'transc', 'reum'].includes(nome) && !logado) nome = 'acesso';")
rr("ir(regrasOk ? 'app' : 'regras')", "ir(regrasOk ? 'hub' : 'regras')")
rr("ir(logado ? 'app' : 'inicio')", "ir(logado ? 'hub' : 'inicio')")
rr("$('ac-email').value = ''; $('ac-senha').value = ''; logado = false;", "$('ac-email').value = ''; $('ac-senha').value = ''; logado = false; trLimpar();")

router += r"""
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
    return new Promise((ok, no) => c.toBlob(b => b ? ok(b) : no(new Error('imagem')), 'image/jpeg', 0.88));
  }
  async function lerPdf(file) {
    if (!window.pdfjsLib) throw new Error('leitor de PDF indisponível');
    pdfjsLib.GlobalWorkerOptions.workerSrc = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';
    const pdf = await pdfjsLib.getDocument({ data: await file.arrayBuffer() }).promise;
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
        const lotes = []; for (let i = 0; i < r.imgs.length; i += maxImg || 1) lotes.push(r.imgs.slice(i, i + maxImg));
        if (!lotes.length) lotes.push([]);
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
"""

def HEAD(titulo, faixa, menu_hub=True):
    mh = '<button class="mi" type="button" data-ir="hub">Menu de assistentes</button>\n      ' if menu_hub else ''
    return ('<div class="tb"><span class="lg" role="img" aria-label="TonyMED"></span><span class="t">' + titulo + '</span><span class="wbs" aria-hidden="true"><i>_</i><i>□</i><i>✕</i></span></div>\n'
      '    <div class="menu" role="toolbar" aria-label="Menu">\n      ' + mh + '<button class="mi" type="button" data-ir="suporte">Suporte</button>\n      <button class="mi" type="button" data-sair>Sair</button>\n    </div>\n'
      '    <div class="body">\n      <div class="head">\n        <div class="brand sm"><span class="lg" role="img" aria-label="TonyMED"></span><div class="txt"><p class="nome">Tony<i>MED</i></p><p class="tag">Seu agente de tarefas médicas.</p></div></div>\n'
      '        <p class="ribbon" style="margin:0"><span>' + faixa + '</span></p>\n      </div>\n      <div class="rule"></div>')

HDT_SVG = '<img src="data:image/png;base64,' + open('/home/claude/build/hdt_logo.b64').read().strip() + '" alt="Hospital de Doenças Tropicais Dr. Anuar Auad" style="width:100%;height:100%;object-fit:contain">'

TELAS_HTML = """
<!-- HUB -->
<section class="tela" id="t-hub" aria-labelledby="h-hub" hidden>
  <div class="win w-md">
    """ + HEAD('TonyMED — Escolha o assistente', 'Escolha o assistente', False) + """
      <h1 class="t1" id="h-hub" style="position:absolute;left:-9999px">Escolha o assistente</h1>
      <button class="barra" type="button" data-ir="app" data-foco>
        <img class="bq" src="@@HCIMG@@" alt="Hospital das Clínicas UFG">
        <span class="bt"><b>Assistente HC-UFG</b><i>Cole a evolução e a conduta e gere receitas, exames, APAC, LME, AIH e demais documentos nos modelos do HC-UFG.</i></span>
        <span class="seta" aria-hidden="true">&#9658;</span>
      </button>
      <button class="barra" type="button" data-ir="hdt">
        <span class="bq hdt" aria-hidden="true">@@HDT@@</span>
        <span class="bt"><b>Assistente HDT</b><i>Condutas e documentos do Hospital de Doenças Tropicais (em preparação).</i></span>
        <span class="seta" aria-hidden="true">&#9658;</span>
      </button>
      <button class="barra" type="button" data-ir="reum">
        <img class="bq sq" src="@@REUM@@" alt="Reumatologia">
        <span class="bt"><b>Assistente Reumatologia</b><i>Processo JB, LME e receitas.</i></span>
        <span class="seta" aria-hidden="true">&#9658;</span>
      </button>
      <button class="barra" type="button" data-ir="transc">
        <span class="bq ex" aria-hidden="true"><svg class="ic"><use href="#i-note"/></svg></span>
        <span class="bt"><b>Assistente para transcrição de exames</b><i>Anexe fotos ou PDF dos exames e receba todos os resultados transcritos em texto.</i></span>
        <span class="seta" aria-hidden="true">&#9658;</span>
      </button>
      <p style="margin:14px 0 0;font-size:.85rem">Nada é gravado pelo site. O que você digita ou anexa fica só na memória desta aba e some ao sair.</p>
      <p style="margin:8px 0 0;font-size:.85rem;text-align:center">Versão 1.0 - 12/2026</p>
    </div>
  </div>
</section>

<!-- HDT -->
<section class="tela" id="t-hdt" aria-labelledby="h-hdt" hidden>
  <div class="win w-md">
    """ + HEAD('TonyMED — Assistente HDT', 'Assistente HDT') + """
      <h1 class="t1" id="h-hdt" style="position:absolute;left:-9999px">Assistente HDT</h1>
      <div style="display:flex;flex-wrap:wrap;gap:14px;align-items:center;padding:12px;background:rgba(255,255,255,.65);border:2px solid;border-color:#7a7a7a #fff #fff #7a7a7a"><span class="bq hdt" aria-hidden="true">@@HDT@@</span><div style="flex:1 1 220px;min-width:0"><h2>Em preparação</h2><p>Este assistente seguirá o mesmo padrão do assistente do HC, com os documentos do Hospital de Doenças Tropicais. Para ativá-lo, envie os modelos em PDF e os comandos usados no HDT.</p></div></div>
      <p style="margin:16px 0 0"><button class="btn az" type="button" data-ir="hub" data-foco><svg class="ic" style="width:18px;height:18px"><use href="#i-back"/></svg><span>Voltar ao menu</span></button></p>
    </div>
  </div>
</section>

<!-- REUMATOLOGIA -->
<section class="tela" id="t-reum" aria-labelledby="h-reum" hidden>
  <div class="win w-md">
    """ + HEAD('TonyMED — Assistente Reumatologia', 'Assistente Reumatologia') + """
      <h1 class="t1" id="h-reum" style="position:absolute;left:-9999px">Assistente Reumatologia</h1>
      <div style="display:flex;flex-wrap:wrap;gap:14px;align-items:center;padding:12px;background:rgba(255,255,255,.65);border:2px solid;border-color:#7a7a7a #fff #fff #7a7a7a"><img class="bq sq" src="@@REUM@@" alt="Reumatologia"><div style="flex:1 1 220px;min-width:0"><h2>Processo JB, LME e receitas</h2><p><b>LME e receitas</b> já funcionam: use o gerador do HC-UFG (cole evolução e conduta). <b>Processo JB</b> (DM/DL) ainda está em preparação: falta enviar os modelos em PDF.</p></div></div>
      <p style="margin:16px 0 0"><button class="btn az" type="button" data-ir="app" data-foco><span>Abrir gerador de LME e receitas</span></button> <button class="btn" type="button" data-ir="hub">Voltar ao menu</button></p>
    </div>
  </div>
</section>

<!-- TRANSCRIÇÃO -->
<section class="tela" id="t-transc" aria-labelledby="h-transc" hidden>
  <div class="win w-xl">
    """ + HEAD('TonyMED — Transcrição de exames', 'Transcrição de exames') + """
      <h1 class="t1" id="h-transc" style="position:absolute;left:-9999px">Transcrição de exames</h1>
      <fieldset>
        <legend>Anexar exames</legend>
        <div id="tr-zona" class="zona">
          <button class="btn az" type="button" id="tr-add" data-foco><svg class="ic"><use href="#i-note"/></svg><span class="sep"></span><span>Anexar fotos ou PDF</span></button>
          <p style="margin:8px 0 0">Arraste os arquivos para cá, cole uma imagem (Ctrl+V) ou use o botão. Até 20 arquivos; PDFs até 12 páginas cada.</p>
        </div>
        <input type="file" id="tr-arq" multiple accept="image/*,application/pdf" hidden>
        <ul id="tr-lista" class="lista-arq"></ul>
        <label class="rot" for="tr-obs" style="margin-top:10px">Instrução opcional</label>
        <input class="campo" id="tr-obs" type="text" autocomplete="off" placeholder="Ex.: transcrever só hemograma e função renal" spellcheck="false">
        <div class="acoes">
          <button class="btn az gd" type="button" id="tr-go" disabled><svg class="ic"><use href="#i-play"/></svg><span class="sep"></span><span>Transcrever exames</span></button>
          <button class="btn" type="button" id="tr-limpar">Limpar</button>
        </div>
        <div class="prog" id="progresso-tr" role="progressbar" aria-label="Transcrevendo" hidden><i></i></div>
      </fieldset>
      <fieldset>
        <legend>Transcrição</legend>
        <textarea class="campo" id="tr-saida" rows="16" spellcheck="false" placeholder="A transcrição aparece aqui. Você pode editar antes de copiar."></textarea>
        <div class="acoes"><button class="btn" type="button" id="tr-copiar">Copiar texto</button><button class="btn" type="button" id="tr-baixar">Baixar .txt</button></div>
      </fieldset>
      <p style="margin:10px 0 0;font-size:.85rem">Nada é gravado pelo site. Os anexos ficam só na memória desta aba; para transcrever, as imagens e o texto são enviados ao assistente de IA. <b>Use somente dados fictícios neste teste</b> e confira tudo com o original antes de usar.</p>
      <div class="estado" role="status"><span id="tr-status">Pronto.</span></div>
    </div>
  </div>
</section>

"""

CSS = """
  .barra{display:grid;grid-template-columns:150px 1fr 28px;gap:14px;align-items:center;width:100%;text-align:left;font:inherit;color:#000;cursor:pointer;padding:12px 14px;margin-top:12px;background:#dcdcdc;border:2px solid;border-color:#fff #4a4a4a #4a4a4a #fff;box-shadow:inset -1px -1px #8a8a8a,inset 1px 1px #f2f2f2}
  .barra:hover{background:#e8e8e8}.barra:active{border-color:#4a4a4a #fff #fff #4a4a4a}
  .barra:focus-visible{outline:2px dotted #000;outline-offset:-6px}
  .barra .bt{display:flex;flex-direction:column;gap:4px}.barra .bt b{font-size:1.12rem;line-height:1.2}.barra .bt i{font-style:normal;font-size:.9rem;color:#222}
  .barra .seta{font-size:1.4rem;color:var(--navy);text-align:center}
  .bq{flex:none;width:140px;height:98px;display:flex;align-items:center;justify-content:center;background:#fff;border:2px solid;border-color:#8a8a8a #fff #fff #8a8a8a;object-fit:contain}
  img.bq{padding:0}.bq.sq{width:140px;height:112px;object-fit:contain}img.bq.sq{image-rendering:auto}.bq.hdt svg{width:100%;height:100%}.bq.ex .ic{width:58px;height:58px}.bq.hdt{padding:0}
  .zona{padding:14px;border:2px dashed #7a7a7a;background:#e4e4e4}.zona.sobre{background:#cfe0ff;border-color:var(--navy)}
  .lista-arq{list-style:none;margin:10px 0 0;padding:0;display:flex;flex-direction:column;gap:6px}
  .lista-arq li{display:flex;gap:10px;align-items:center;justify-content:space-between;padding:6px 10px;background:#fff;border:2px solid;border-color:#7a7a7a #fff #fff #7a7a7a}
  .lista-arq li span{overflow-wrap:anywhere}
  @media (max-width:640px){.bq.sq{width:90px;height:76px}.barra{grid-template-columns:92px 1fr 18px;gap:10px}.bq{width:90px;height:64px}}
"""
tpl = tpl.replace('<!-- SUPORTE -->', TELAS_HTML.replace('@@HCIMG@@', HC_IMG).replace('@@HDT@@', HDT_SVG).replace('@@REUM@@', REUM_IMG) + '<!-- SUPORTE -->', 1)
assert 'id="t-hub"' in tpl
tpl = tpl.replace('</style>', CSS + '</style>', 1)
_a = '<button class="mi" type="button" data-ir="regras">Regras de uso</button>\n      <button class="mi" type="button" data-ir="suporte">Suporte</button>\n      <button class="mi" type="button" id="sair">'
assert _a in tpl
tpl = tpl.replace(_a, '<button class="mi" type="button" data-ir="hub">Menu de assistentes</button>\n      ' + _a, 1)
tpl = tpl.replace('</head>', '<script defer src="https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js"></script>\n</head>', 1)

# ===== Temas por assistente + barra lateral =====
TEMA_CSS = """
  .win.tema{display:grid;grid-template-columns:48px 1fr}
  .win.tema>.tb,.win.tema>.menu{grid-column:1/-1}
  .win.tema>.body{grid-column:2;min-width:0}
  .win.tema::before{content:attr(data-serv);grid-column:1;grid-row:3;writing-mode:vertical-rl;transform:rotate(180deg);text-align:center;font-weight:800;letter-spacing:.14em;text-transform:uppercase;font-size:.95rem;padding:14px 0;display:flex;align-items:center;justify-content:center;border-right:2px solid rgba(0,0,0,.35);box-shadow:inset -1px 0 rgba(255,255,255,.35)}
  .th-hc>.body,.th-hc>.menu{background:#cdebd3}.th-hc::before{background:#0b8a45;color:#fff}
  .th-hdt>.body,.th-hdt>.menu{background:#fff0a3}.th-hdt::before{background:#f2b705;color:#2a2200}
  .th-reum>.body,.th-reum>.menu{background:#bcd8f6}.th-reum::before{background:#2b6cb0;color:#fff}
  .win.tema.th-tr{display:block}.win.tema.th-tr::before{display:none}
  .th-tr>.body,.th-tr>.menu{background:#fff}
  .th-hc .barra,.th-hdt .barra,.th-reum .barra{background:rgba(255,255,255,.55)}
  @media (max-width:640px){.win.tema{grid-template-columns:34px 1fr}.win.tema::before{font-size:.78rem;letter-spacing:.08em}}
"""
tpl = tpl.replace('</style>', TEMA_CSS + '</style>', 1)
for sid, cls, serv in [('t-app','th-hc','A serviço do HC'),('t-hdt','th-hdt','A serviço do HDT'),('t-reum','th-reum','A serviço da Reumatologia'),('t-transc','th-tr','')]:
    a = tpl.index('id="%s"' % sid); b = tpl.index('<div class="win ', a)
    attr = ' data-serv="%s"' % serv if serv else ''
    k = tpl.index('">', b)
    tpl = tpl[:k] + ' tema ' + cls + '"' + attr + tpl[k+1:]

# ===== Modo Reumatologia: gerador próprio, cabeçalho/imagem próprios em receita, receita especial e pedido de exames =====
_tema = open('/home/claude/site/tema.js', encoding='utf-8').read().split("if (typeof module")[0]
_logo = open('/home/claude/site/reum_pdf.b64').read().strip()
router += "\n  // ===== Tema Reumatologia =====\n" + "\n".join("  " + l for l in _tema.splitlines()) + r"""
  const TEMA = criarTema();
  const REUM_LOGO = '""" + _logo + r"""';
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
"""
sub("? await montarPdf(doc) : gerarRascunho(doc);", "? await montarPdf(doc) : gerarRascunho(doc);\n      if (dados instanceof Uint8Array) dados = await aplicarTema(dados, doc.modelo);")
sub("const dados = MODELO_FORM.has(doc.modelo)", "let dados = MODELO_FORM.has(doc.modelo)")
tpl = tpl.replace('<button class="barra" type="button" data-ir="reum">', '<button class="barra" type="button" data-ir="app" data-modo="reum">', 1)
tpl = tpl.replace('<button class="barra" type="button" data-ir="app" data-foco>', '<button class="barra" type="button" data-ir="app" data-modo="hc" data-foco>', 1)
tpl = tpl.replace('<span class="bt"><b>Assistente Reumatologia</b><i>Processo JB, LME e receitas.</i></span>', '<span class="bt"><b>Assistente Reumatologia</b><i>Processo JB, LME, receitas e pedidos de exames, com cabeçalho e imagem próprios da Reumatologia.</i></span>', 1)

# ===== Código SUS (SIGTAP) sempre nos exames solicitados, APAC e AIH =====
SUS_LOCAL = [
 (r"hemograma", "02.02.02.038-0", "HEMOGRAMA COMPLETO"), (r"leucograma", "02.02.02.039-8", "LEUCOGRAMA"),
 (r"creatinina(?!.*(clearance|depura))", "02.02.01.031-7", "DOSAGEM DE CREATININA"), (r"clearance.*creatinina|depura[cç][aã]o.*creatinina", "02.02.05.002-5", "CLEARANCE DE CREATININA"),
 (r"ur[eé]ia", "02.02.01.069-4", "DOSAGEM DE UREIA"), (r"\btgo\b|\bast\b|transaminase.*oxal", "02.02.01.064-3", "DOSAGEM DE TGO"), (r"\btgp\b|\balt\b|transaminase.*pir", "02.02.01.065-1", "DOSAGEM DE TGP"),
 (r"bilirrubina", "02.02.01.020-1", "DOSAGEM DE BILIRRUBINA TOTAL E FRAÇÕES"), (r"fosfatase alcalina", "02.02.01.042-2", "DOSAGEM DE FOSFATASE ALCALINA"),
 (r"\bcpk\b|creatinofosfoquinase|creatinoquinase", "02.02.01.032-5", "DOSAGEM DE CPK"), (r"ferritina", "02.02.01.038-4", "DOSAGEM DE FERRITINA"),
 (r"fator reumat|\bfr\b", "02.02.03.007-5", "DETERMINAÇÃO DE FATOR REUMATOIDE"), (r"prote[ií]na c.{0,3}reativa|\bpcr\b", "02.02.03.008-3", "DETERMINAÇÃO QUANTITATIVA DE PROTEÍNA C REATIVA"),
 (r"\btap\b|tempo de protrombina|\binr\b", "02.02.02.014-2", "TEMPO DE PROTROMBINA (TAP)"),
 (r"ecocardiograma|\becott?\b|ecodoppler card", "02.05.01.003-2", "ECOCARDIOGRAFIA TRANSTORÁCICA"), (r"eletrocardiograma|\becg\b", "02.11.02.003-6", "ELETROCARDIOGRAMA"), (r"holter", "02.11.02.004-4", "HOLTER 24 HS"),
 (r"(us|ultrassonografia|ecografia).{0,12}abd[oô]men total", "02.05.02.004-6", "ULTRASSONOGRAFIA DE ABDÔMEN TOTAL"), (r"(us|ultrassonografia).{0,12}(aparelho urin|rins)", "02.05.02.005-4", "ULTRASSONOGRAFIA DE APARELHO URINÁRIO"),
 (r"(us|ultrassonografia).{0,12}tireoide", "02.05.02.012-7", "ULTRASSONOGRAFIA DE TIREOIDE"), (r"(us|ultrassonografia).{0,12}t[oó]rax", "02.05.02.013-5", "ULTRASSONOGRAFIA DE TÓRAX"),
 (r"(us|ultrassonografia|mamografia).{0,12}mam[aá]ri", "02.05.02.009-7", "ULTRASSONOGRAFIA MAMÁRIA BILATERAL"),
 (r"endoscopia digestiva|\begd\b|esofagogastroduodenoscopia", "02.09.01.003-7", "ESOFAGOGASTRODUODENOSCOPIA"), (r"colonoscopia", "02.09.01.002-9", "COLONOSCOPIA"),
 (r"(rx|radiografia|raio).{0,6}t[oó]rax", "02.04.03.015-3", "RADIOGRAFIA DE TÓRAX (PA E PERFIL)"), (r"ressonância.{0,20}(cora[cç][aã]o|card)", "02.07.02.001-9", "RESSONÂNCIA MAGNÉTICA DE CORAÇÃO/AORTA"),
 (r"caminhada de 6|tc6", "02.11.08.008-0", "TESTE DA CAMINHADA DE 6 MINUTOS"),
]
import json as _json
_susjs = _json.dumps([[a, b] for a, b, c in SUS_LOCAL], ensure_ascii=False)
sub("      const comCod = t => {", "      const SUS_LOCAL = " + _susjs + ".map(x => [new RegExp(x[0], 'i'), x[1]]);\n      const comSUS = t => { if (/pletismografia/i.test(t) || /(c[óo]d(igo|\\.)?\\s*(sus)?\\s*:?\\s*|sus\\s*:?\\s*)\\d/i.test(t)) return t; const c = SUS_LOCAL.find(x => x[0].test(t)); return c ? t + '  -  SUS ' + c[1] : t; };\n      const comCod = t => {")
sub("(ini + i) + '- ' + comCod(String(e).trim())", "(ini + i) + '- ' + comCod(comSUS(String(e).trim()))")
sub("Para pletismografia a página acrescenta sozinha",
    "CÓDIGO SUS OBRIGATÓRIO: cada item de \"exames\" deve ser UM único exame/procedimento, escrito em MAIÚSCULAS e terminando com \"  -  SUS 00.00.00.000-0\" (código SIGTAP de 10 dígitos). Use exclusivamente códigos conferidos: 02.02.02.038-0 hemograma completo; 02.02.02.039-8 leucograma; 02.02.01.031-7 creatinina; 02.02.05.002-5 clearance de creatinina; 02.02.01.069-4 ureia; 02.02.01.064-3 TGO; 02.02.01.065-1 TGP; 02.02.01.020-1 bilirrubina total e frações; 02.02.01.042-2 fosfatase alcalina; 02.02.01.032-5 CPK; 02.02.01.038-4 ferritina; 02.02.03.007-5 fator reumatoide; 02.02.03.008-3 proteína C reativa quantitativa; 02.02.02.014-2 TAP, além dos códigos de imagem da tabela SIGTAP acima. Se o exame não estiver nessa lista e você não tiver certeza do código, escreva o nome oficial do procedimento e NÃO invente número: liste em \"pendencias\" \"código SUS a conferir: NOME\". Para pletismografia a página acrescenta sozinha")
sub("Para qualquer outro procedimento use o nome oficial da tabela SUS", "AIH: preencha sempre \"procedimento\" (principal solicitado) e \"codigo_procedimento\" (SIGTAP, 10 dígitos); APAC: sempre nome do procedimento e código SIGTAP. Para qualquer outro procedimento use o nome oficial da tabela SUS")
