import json
from playwright.sync_api import sync_playwright
LIB='/home/claude/test/libs/node_modules/'
init="""
window.__calls=[];window.__saved=[];
window.claude={use:async k=>{
 if(k==='sample'){const f=async(p,o)=>{window.__calls.push({p,imgs:(o&&o.images?o.images.length:0)}); if(o&&o.onText)o.onText({text:'EXAME TESTE'}); return {text:'HEMOGRAMA 01/12/2026\\nHemoglobina: 12,3 g/dL (ref.: 13-17) (alterado)',truncated:false}}; f.json=async()=>({documentos:[]}); f.limits=async()=>({images:3}); return f}
 return {save:async r=>{window.__saved.push({f:r.filename,n:r.data.byteLength})}}}};
"""
def route(r):
    u=r.request.url
    if 'jspdf' in u: r.fulfill(path=LIB+'jspdf/dist/jspdf.umd.min.js',content_type='application/javascript')
    elif 'pdf-lib' in u: r.fulfill(path=LIB+'pdf-lib/dist/pdf-lib.min.js',content_type='application/javascript')
    elif 'pdf.worker' in u: r.fulfill(path=LIB+'pdfjs-dist/build/pdf.worker.min.js',content_type='application/javascript')
    elif 'pdf.js' in u and 'pdf.min.js' in u: r.fulfill(path=LIB+'pdfjs-dist/build/pdf.min.js',content_type='application/javascript')
    else: r.continue_()
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox'])
    for nome,(w,h) in {'desk':(1280,900),'mob':(390,844)}.items():
        pg=b.new_page(viewport={'width':w,'height':h}); pg.add_init_script(init); pg.route('**/*',route)
        errs=[]; pg.on('pageerror',lambda e:errs.append(str(e))); pg.on('console',lambda m: errs.append(m.text) if m.type=='error' else None)
        pg.goto('http://localhost:8765/index.html'); pg.click('text=Clique aqui e veja!'); pg.click('#t-porque >> text=Entrar')
        pg.fill('#ac-email','a@b.co'); pg.fill('#ac-senha','x'); pg.click('#f-acesso button[type=submit]'); pg.click('#li-concordo'); pg.wait_for_timeout(200)
        print(nome,'hub visível:',pg.is_visible('#t-hub')); pg.screenshot(path=f'/tmp/hub_{nome}.png',full_page=True)
        pg.click('#t-hub .barra >> nth=0'); print(nome,'app:',pg.is_visible('#t-app'))
        pg.click('#t-app >> text=Menu de assistentes'); pg.click('#t-hub .barra >> nth=1'); print(nome,'hdt:',pg.is_visible('#t-hdt')); pg.screenshot(path=f'/tmp/hdt_{nome}.png')
        pg.click('#t-hdt >> text=Voltar ao menu'); pg.click('#t-hub .barra >> nth=3'); print(nome,'transc:',pg.is_visible('#t-transc'))
        pg.set_input_files('#tr-arq',['/tmp/exame_foto.jpg','/tmp/exame_scan.pdf','/tmp/exame_texto.pdf']); pg.wait_for_timeout(200)
        pg.screenshot(path=f'/tmp/tr1_{nome}.png',full_page=True)
        pg.click('#tr-go'); pg.wait_for_function("document.getElementById('tr-status').textContent.startsWith('Transcrição pronta')",timeout=30000)
        calls=pg.evaluate('window.__calls'); print(nome,'chamadas:',[(c['imgs'],len(c['p'])) for c in calls])
        print(nome,'pdf texto no prompt:', any('Creatinina 1,4' in c['p'] for c in calls),'| prompt tem regra:', 'TRANSCRIÇÃO FIEL' in calls[0]['p'])
        print(nome,'saida:',pg.input_value('#tr-saida')[:120].replace('\n',' | '))
        pg.screenshot(path=f'/tmp/tr2_{nome}.png',full_page=True)
        pg.click('#tr-baixar'); pg.wait_for_timeout(300); print(nome,'salvo:',pg.evaluate('window.__saved'))
        pg.click('#t-transc >> text=Sair'); print(nome,'após sair: inicio',pg.is_visible('#t-inicio'),'| lista vazia:',pg.locator('#tr-lista li').count()==0,'| saída vazia:',pg.input_value('#tr-saida')=='')
        print(nome,'erros:',errs); pg.close()
    b.close()
