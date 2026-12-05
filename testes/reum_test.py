import json
from playwright.sync_api import sync_playwright
LIB='/home/claude/test/libs/node_modules/'
RESP={"documentos":[
 {"modelo":"receita","arquivo":"receita.pdf","paciente":"JOAO TESTE","grupos":[{"via":"USO ORAL","itens":[{"nome":"PREDNISONA 20MG","duracao":"CONTÍNUO","orientacao":"TOMAR 01 COMPRIMIDO PELA MANHÃ."}]}],"inicio":1},
 {"modelo":"exames","arquivo":"exames.pdf","paciente":"JOAO TESTE","exames":["HEMOGRAMA COMPLETO","FATOR REUMATOIDE","PCR","ANTI-CCP","PLETISMOGRAFIA","ECOCARDIOGRAMA TRANSTORÁCICO  -  SUS 02.05.01.003-2"],"inicio":1},
 {"modelo":"especial","arquivo":"especial.pdf","paciente":"JOAO TESTE","endereco":"Rua Teste 10","itens":[{"nome":"TRAMADOL 50MG","duracao":"30CPS","orientacao":"TOMAR 01 COMPRIMIDO DE 8/8H."}],"inicio":1}],"pendencias":[]}
INIT="""window.__saved=[];
window.claude={use:async n=>n==='sample'?Object.assign(async()=>({}),{json:async(p)=>(%s)}):{save:async r=>{window.__saved.push({f:r.filename,d:Array.from(r.data)})}}};""" % json.dumps(RESP)
def route(r):
    u=r.request.url
    if 'jspdf' in u: r.fulfill(path=LIB+'jspdf/dist/jspdf.umd.min.js',content_type='application/javascript')
    elif 'pdf-lib' in u: r.fulfill(path=LIB+'pdf-lib/dist/pdf-lib.min.js',content_type='application/javascript')
    elif 'pdf.js' in u or 'pdf.worker' in u: r.fulfill(body='',content_type='application/javascript')
    else: r.continue_()
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox'])
    for modo,idx in [('reum',2),('hc',0)]:
        pg=b.new_page(viewport={'width':1100,'height':900}); pg.route('**/*',route); pg.add_init_script(INIT)
        errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)))
        pg.goto('http://localhost:8765/index.html'); pg.click('text=Clique aqui e veja!'); pg.click('#t-porque >> text=Entrar')
        pg.fill('#ac-email','a@b.co'); pg.fill('#ac-senha','x'); pg.click('#f-acesso button[type=submit]'); pg.click('#li-concordo')
        pg.click(f'#t-hub .barra >> nth={idx}')
        print(modo,'serv:',pg.get_attribute('#t-app .win','data-serv'),'| título:',pg.inner_text('#t-app .tb .t'))
        pg.fill('#consulta','Paciente AR.\n#CONDUTA\nPrednisona 20mg, FR e anti-CCP'); pg.click('#realizar'); pg.wait_for_function("document.querySelectorAll('#docs button').length>0",timeout=30000)
        pg.screenshot(path=f'/tmp/rt_{modo}.png',full_page=True)
        # baixar cada documento
        btns=pg.locator('#docs button'); n=btns.count(); print(modo,'botões:',n,[btns.nth(i).inner_text()[:25] for i in range(n)])
        for i in range(n):
            t=btns.nth(i).inner_text()
            if 'Baixar' in t or '.pdf' in t.lower() or True: btns.nth(i).click(); pg.wait_for_timeout(700)
        s=pg.evaluate('window.__saved'); print(modo,'salvos:',[(x['f'],len(x['d'])) for x in s],'erros:',errs)
        for x in s: open(f"/tmp/rt_{modo}_{x['f']}",'wb').write(bytes(x['d']))
        pg.close()
    b.close()
