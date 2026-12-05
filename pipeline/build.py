import re
js = open('old.js', encoding='utf-8').read()
tpl = open('template.html', encoding='utf-8').read()
logo = open('logo.b64').read()

def sub(old, new, count=1):
    global js
    assert js.count(old) == count, (old[:60], js.count(old))
    js = js.replace(old, new)

sub("    timeout = tick = null;\n  }", "    timeout = tick = null;\n    const rb = $('recuperavel'); if (rb) rb.hidden = true;\n  }")
sub("    status.className = '';\n    status.innerHTML = 'Texto apagado disponível por <span id=\"timer\">' + mm + ':' + ss + '</span>. Digite /recuperar para restaurar.';",
    "    $('rec-tempo').textContent = mm + ':' + ss; $('recuperavel').hidden = false;")
sub("  function mostrar(texto) { pedido = texto; saida.textContent = texto; $('copiar').hidden = false; }",
    "  function mostrar(texto) { pedido = texto; saida.textContent = texto; $('pedido-box').hidden = false; }\n  function limparPedido() { saida.textContent = ''; pedido = ''; $('pedido-box').hidden = true; }")
sub("saida.textContent = ''; pedido = ''; $('copiar').hidden = true; limparDocs();", "limparPedido(); limparDocs();")
sub("function limparDocs() { docsEl.textContent = ''; resultado = null; }", "function limparDocs() { docsEl.textContent = ''; resultado = null; $('docs-box').hidden = true; }")
sub("const bt = document.createElement('button'); bt.type = 'button'; bt.textContent", "const bt = document.createElement('button'); bt.type = 'button'; bt.className = 'btn az pq'; bt.textContent")
sub("todos.id = 'todos'; todos.type = 'button';", "todos.id = 'todos'; todos.type = 'button'; todos.className = 'btn az';")
sub("    return lista.length;", "    $('docs-box').hidden = !docsEl.children.length;\n    return lista.length;")
sub("$('copiar').hidden = false; saida.textContent = ''; limparDocs();", "saida.textContent = ''; $('pedido-box').hidden = false; limparDocs();")
sub("    msg('Agente trabalhando nas tarefas. Isso pode levar um minuto...');", "    msg('Agente trabalhando nas tarefas. Isso pode levar um minuto...'); $('progresso').hidden = false;")
sub("Use Copiar pedido completo para o fluxo manual.', true);\n    }\n  }", "Use Copiar pedido completo para o fluxo manual.', true);\n    } finally { $('progresso').hidden = true; }\n  }")

exec(open('edits2.py', encoding='utf-8').read())
router = r'''
  // ---- Telas e navegação (tudo em memória; nada é gravado) ----
  const TELAS = ['inicio', 'porque', 'acesso', 'recuperar', 'planos', 'regras', 'suporte', 'app'];
  let atual = 'inicio', anteriorTela = 'inicio', logado = false, regrasOk = false;
  function ir(nome) {
    if (nome === 'app' && !logado) nome = 'acesso';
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

  // acesso (protótipo: não confere conta; e-mail e senha não são guardados)
  $('f-acesso').addEventListener('submit', e => {
    e.preventDefault();
    const em = $('ac-email').value.trim(), se = $('ac-senha').value, out = $('ac-erro');
    if (!emailOk(em)) { out.textContent = 'Digite um e-mail válido.'; return; }
    if (!se) { out.textContent = 'Digite sua senha.'; return; }
    out.textContent = ''; $('ac-senha').value = ''; logado = true;
    ir(regrasOk ? 'app' : 'regras');
  });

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
    if (f.dataset.plano === 'free') { out.textContent = ''; f.elements.senha.value = ''; logado = true; ir(regrasOk ? 'app' : 'regras'); }
    else out.textContent = 'Pagamento ainda não integrado (protótipo). Nenhuma cobrança foi feita.';
  }));

  $('li-concordo').addEventListener('click', () => { regrasOk = true; ir(logado ? 'app' : 'inicio'); });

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
    descartar(); consulta.value = ''; anterior = ''; limparPedido(); limparDocs(); $('cond-box').hidden = true; msg('Pronto.');
    $('ac-email').value = ''; $('ac-senha').value = ''; logado = false;
    $('med-nome').value = 'Anthony Yuri Viana Pitanga'; $('med-cns').value = '703508087573530'; $('med-crm').value = 'CRM-GO 33394'; ir('inicio');
  });
'''
exec(open('hub.py', encoding='utf-8').read())
sub("  $('realizar').addEventListener('click', realizar);\n})();", "  $('realizar').addEventListener('click', realizar);\n" + router + "})();")

tpl = tpl.replace('      <fieldset>\n        <legend>Evolução e conduta</legend>', '''      <fieldset id="med-box">
        <legend>Médico solicitante</legend>
        <div style="display:grid;grid-template-columns:2fr 1.2fr 1fr;gap:10px" class="med-grid">
          <div><label class="rot" for="med-nome">Nome</label><input class="campo" id="med-nome" type="text" value="Anthony Yuri Viana Pitanga" autocomplete="off" spellcheck="false"></div>
          <div><label class="rot" for="med-cns">CNS</label><input class="campo" id="med-cns" type="text" inputmode="numeric" value="703508087573530" autocomplete="off"></div>
          <div><label class="rot" for="med-crm">CRM</label><input class="campo" id="med-crm" type="text" value="CRM-GO 33394" autocomplete="off"></div>
        </div>
        <p style="margin:6px 0 0;font-size:.8rem">Usado nos documentos. Fica só na memória da página e some ao sair.</p>
      </fieldset>

      <fieldset>
        <legend>Evolução e conduta</legend>''',1)
tpl = tpl.replace('</style>', '  @media (max-width:640px){.med-grid{grid-template-columns:1fr!important}}\n</style>',1)

# template: defer nos scripts de PDF, barra de progresso
tpl = tpl.replace('<script src="https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js">', '<script defer src="https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js">')
tpl = tpl.replace('<script src="https://cdnjs.cloudflare.com/ajax/libs/pdf-lib/1.17.1/pdf-lib.min.js">', '<script defer src="https://cdnjs.cloudflare.com/ajax/libs/pdf-lib/1.17.1/pdf-lib.min.js">')
tpl = tpl.replace('<div class="estado" role="status">', '<div class="prog" id="progresso" role="progressbar" aria-label="Agente trabalhando" hidden><i></i></div>\n\n      <div class="estado" role="status">')
tpl = tpl.replace("  @media (max-width:760px){", """  .prog{height:20px;margin-top:14px;padding:2px;border:2px solid;border-color:#8a8a8a #fff #fff #8a8a8a;overflow:hidden;position:relative}
  .prog i{position:absolute;top:2px;bottom:2px;left:2px;width:30%;background:repeating-linear-gradient(90deg,var(--navy) 0 12px,transparent 12px 15px);animation:corre 1.4s steps(14) infinite}
  @keyframes corre{from{left:-30%}to{left:100%}}
  @media (max-width:760px){""", 1)
assert '@@JS@@' in tpl and '@@LOGO@@' in tpl
html = tpl.replace('@@LOGO@@', logo).replace('@@JS@@', js)
open('tonymed.html', 'w', encoding='utf-8').write(html)
print('ok', len(html)//1024, 'KB')
