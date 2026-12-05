import json, re, pdfplumber
T='/home/claude/site/templates/'
S={}
def txt(k,x,y,w,s=9,f='H',al='l',up=False): return {'t':'txt','k':k,'x':x,'y':y,'w':w,'s':s,'f':f,'al':al,'up':up}
def area(k,x,y,w,h,s=9,lh=1.2,f='H',pre=False): return {'t':'area','k':k,'x':x,'y':y,'w':w,'h':h,'s':s,'lh':lh,'f':f,'pre':pre}
def mk(k,v,x,y): return {'t':'x','k':k,'v':v,'x':x,'y':y}
def fix(text,x,y,s=8,f='H',al='l',w=None): return {'t':'fix','text':text,'x':x,'y':y,'s':s,'f':f,'al':al,'w':w}

# ---------------- LME ----------------
L=[]
L+= [txt('cnes',40,192,160,9), txt('estabelecimento',220,192,335,9), txt('paciente',40,219,420,10), txt('mae',40,247,420,10),
     txt('peso',484,222,50,9), txt('altura',485,248,50,9)]
rows=[(280.1,19.1),(299.2,18.7),(318.2,17.6),(335.9,17.6),(353.9,18.4),(372.6,19.1)]
cols=[(369.7,29.9),(399.6,34.2),(433.8,32.4),(466.2,31.0),(497.5,30.2),(528.1,32.4)]
for i,(top,h) in enumerate(rows):
    base=top+h/2+3.2
    L.append(txt(f'med{i}',60,base,305,9))
    for j,(cx,cw) in enumerate(cols): L.append(txt(f'med{i}q{j}',cx+cw/2,base,cw-3,9,al='c'))
L+= [txt('cid',42,417,56,10,up=True), txt('diagnostico',112,417,445,9.5), area('anamnese',40,444,517,46,9,1.2),
     mk('tratamento_previo','nao',50,512.7), mk('tratamento_previo','sim',92,512.7), txt('relatar',146,515,410,8.5),
     mk('incapaz','nao',50,571), mk('incapaz','sim',87.8,571), txt('responsavel',312,578,245,9),
     fix('ANTHONY YURI VIANA PITANGA',42,620,10), fix('703508087573530',42,649,10), txt('data',298,650,72,10),
     fix('ANTHONY YURI VIANA PITANGA',397,647,6.5), fix('CRM-GO 33394',397,654.5,6.5),
     mk('preenchido_por','paciente',232.5,674.5), mk('preenchido_por','mae',280.7,674.5), mk('preenchido_por','responsavel',357,674.5),
     mk('preenchido_por','medico',487.8,674.5), mk('preenchido_por','outro',48.5,688),
     txt('outro_nome',134,690,220,8.5), txt('outro_cpf',386,692,172,9),
     mk('raca','branca',48.5,719.2), mk('raca','preta',48.5,731.8), mk('raca','parda',48.5,746.5), mk('raca','amarela',101.6,721.2), mk('raca','indigena',101.6,733.6),
     txt('etnia',199,737,158,8.5), txt('telefone',384,724,172,10),
     mk('doc_tipo','cpf',48.5,772.7), mk('doc_tipo','cns',91.7,772.7), txt('doc_numero',282,778,88,9), txt('email',42,802,328,9.5)]
S['lme']={'ops':L}

# ---------------- ATESTADO (duas vias) ----------------
A=[]
for off in (0,431.5):
    A+= [txt('paciente',245+off,178.5,144,10.5,'T'), txt('paciente2',12+off,204,378,10.5,'T'), txt('rg',133+off,230.5,245,10.5,'T'),
         txt('cid',213+off,285,84,10.5,'T'), txt('dias',282+off,310.8,40,10.5,'T',al='c'), txt('inicio',12+off,337,200,10.5,'T'),
         {'t':'cobre','x0':320+off,'y0':353,'x1':363+off,'y1':367.5},
         txt('dia',197+off,366.8,32,10.5,'T',al='c'), txt('mes',267+off,366.8,80,10.5,'T',al='c'), fix('2026',326+off,366.5,10.5,'T'),
         fix('ANTHONY YURI VIANA PITANGA',12+off,447,8,'T'), fix('33394',250+off,488.5,10.5,'T')]
S['atestado']={'ops':A}
S['_atestado_ano']=True

# ---------------- CCIH (duas vias) ----------------
C=[]
cop={
 'L':dict(nome=(47.9,212.0,139.6),pront=(250.2,300.1,139.6),idade=(46.8,141.3,151.7),clinica=(173.6,243.2,151.7),leito=(266.3,301.1,151.7),
          d1=(99.0,128.8,163.9),d2=(132.7,162.5,163.9),d3=(166.4,196.2,163.9),diag=(243.8,298.5,163.9),diag2=(21.4,295.0,176.2),
          a=[(26.4,120.9,200.5),(26.4,120.9,212.8),(26.4,120.9,225.0)],dose=[(158.3,223.0,200.5),(158.3,223.0,212.8),(158.3,223.0,225.0)],
          dur=(154.1,298.3,249.4),dur2=(21.4,295.0,261.6),prof=(97,280),terap=(205,280),local=(93.6,292.6,310.5),
          csim=(90.5,329),cnao=(151.5,329),mic=(138.6,292.8,359.3),mic2=(21.4,295.0,371.6),carimbo=(129,466)),
 'R':dict(nome=(505.6,669.8,143.9),pront=(707.7,752.5,143.9),idade=(501.0,595.6,156.0),clinica=(621.0,690.6,156.0),leito=(708.9,743.7,156.0),
          d1=(556.0,585.7,168.3),d2=(589.7,619.4,168.3),d3=(623.3,653.1,168.3),diag=(700.7,755.4,168.3),diag2=(478.3,751.9,180.5),
          a=[(483.3,577.8,204.9),(483.3,577.8,217.1),(483.3,577.8,229.3)],dose=[(615.2,680.0,204.9),(615.2,680.0,217.1),(615.2,680.0,229.3)],
          dur=(611.0,755.2,253.7),dur2=(478.3,751.9,265.9),prof=(554,284),terap=(661.5,284),local=(550.6,749.5,302.6),
          csim=(547.5,321),cnao=(608.5,321),mic=(595.5,749.7,351.4),mic2=(478.3,751.9,363.6),carimbo=(613,472))}
for c in cop.values():
    def r(k,key,s=9): x0,x1,b=c[key]; C.append(txt(k,x0+2,b-3.2,x1-x0-3,s))
    r('paciente','nome'); r('prontuario','pront'); r('idade','idade'); r('clinica','clinica'); r('leito','leito')
    for k,key in (('int_dia','d1'),('int_mes','d2'),('int_ano','d3')):
        x0,x1,b=c[key]; C.append(txt(k,(x0+x1)/2,b-3.2,x1-x0-3,9,al='c'))
    r('diagnostico','diag',8); r('diagnostico2','diag2',8)
    for i in range(3):
        x0,x1,b=c['a'][i]; C.append(txt(f'anti{i}',x0+2,b-3.2,x1-x0-3,9))
        x0,x1,b=c['dose'][i]; C.append(txt(f'dose{i}',x0+2,b-3.2,x1-x0-3,8))
    r('duracao','dur'); r('duracao2','dur2'); r('local','local'); r('microorganismo','mic'); r('microorganismo2','mic2')
    C+= [mk('indicacao','profilatica',*c['prof']), mk('indicacao','terapeutica',*c['terap']), mk('cultura','sim',*c['csim']), mk('cultura','nao',*c['cnao']),
         fix('ANTHONY YURI VIANA PITANGA - CRM-GO 33394',c['carimbo'][0],c['carimbo'][1],6.2,al='c')]
S['ccih']={'ops':C}

# ---------------- RECEITA ESPECIAL (duas vias) ----------------
E=[]
for off,dy in ((0,0),(402.6,3.3)):
    E+= [fix('ANTHONY YURI VIANA PITANGA',142.5+off,117.6,9), fix('CRM-GO 33394',68.7+off,131.6,9),
         txt('paciente',86+off,240.7+dy,310,9,up=True), txt('endereco',92+off,254.6+dy,305,9),
         {'t':'rx','k':'itens','x':43+off,'y':296+dy,'w':355,'h':178-dy,'s':10}]
S['especial']={'ops':E}

# ---------------- TRM-TB (calculado do PDF) ----------------
with pdfplumber.open(T+'trm.pdf') as p:
    pg=p.pages[0]; lines={}
    for c in pg.chars: lines.setdefault(round(c['top']),[]).append(c)
    def ln(t):
        k=min(lines,key=lambda a:abs(a-t)); return sorted(lines[k],key=lambda c:c['x0'])
    def sline(cs): return ''.join(c['text'] for c in cs)
    def label_end(t,lab,nth=0):
        cs=ln(t); s=sline(cs); i=-1
        for _ in range(nth+1): i=s.index(lab,i+1)
        return cs[i+len(lab)-1]['x1']
    def box_before(t,word,nth=0):
        cs=ln(t); s=sline(cs); i=-1
        for _ in range(nth+1): i=s.index(word,i+1)
        j=i-1
        while j>=0 and cs[j]['text']!=')': j-=1
        k=j
        while k>=0 and cs[k]['text']!='(': k-=1
        top=min(c['top'] for c in cs); bot=max(c['bottom'] for c in cs)
        return ((cs[k]['x0']+cs[j]['x1'])/2,(top+bot)/2+0.5)
    def box_after(t,word):
        cs=ln(t); s=sline(cs); i=s.index(word)+len(word)
        k=i
        while cs[k]['text']!='(': k+=1
        j=k
        while cs[j]['text']!=')': j+=1
        top=min(c['top'] for c in cs); bot=max(c['bottom'] for c in cs)
        return ((cs[k]['x0']+cs[j]['x1'])/2,(top+bot)/2+0.5)
    R=[]
    def line_txt(k,t,lab,xmax,s=9,nth=0,lab2=None):
        cs=ln(t); bot=max(c['bottom'] for c in cs); x=label_end(t,lab,nth)+3
        R.append(txt(k,x,bot-3,xmax-x,s))
    line_txt('paciente',295.0,'NOME DO PACIENTE:',360)
    line_txt('cns',308.9,'Nº CARTÃO SUS:',360)
    line_txt('nascimento',308.9,'DATA NASCIMENTO:',508)
    line_txt('endereco',322.7,'ENDEREÇO:',360)
    line_txt('telefone',322.7,'TELEFONE:',508)
    line_txt('municipio',335.6,'MUNICÍPO:',248)
    line_txt('mae',335.6,'NOME DA MÃE:',508)
    ta=label_end(363.0,'CLÍNICA:'); R.append(txt('amostra',ta+3,370,215-ta,9))
    tc=label_end(363.0,'COLETA:'); R.append(txt('coleta',tc+3,370,508-tc,9))
    R+= [mk('sexo','M',*box_after(295.0,'MASC')), mk('sexo','F',*box_after(295.0,'FEM')),
         mk('vulneravel','sim',*box_before(403.8,'SIM')), mk('vulneravel','nao',*box_before(403.8,'NÃO')),
         mk('vuln','privada',*box_before(430.5,'População Privada')), mk('vuln','saude',*box_before(430.5,'Profissional')), mk('vuln','hiv',*box_before(430.5,'Pessoas vivendo')),
         mk('vuln','diabetico',*box_before(442.7,'Diabético')), mk('vuln','tabagista',*box_before(442.7,'Tabagista')), mk('vuln','drogas',*box_before(442.7,'Usuários de')), mk('vuln','indigena',*box_before(442.7,'Indígena')),
         mk('vuln','rua',*box_before(455.1,'População em')), mk('vuln','outros',*box_before(455.1,'Outros')),
         mk('caso_novo','sim',*box_before(494.7,'SIM',0)), mk('caso_novo','nao',*box_before(494.7,'NÃO',0)),
         mk('retratamento','sim',*box_before(521.6,'SIM')), mk('retratamento','nao',*box_before(521.6,'NÃO')),
         mk('controle','sim',*box_before(535.1,'SIM')), mk('controle','nao',*box_before(535.1,'NÃO')),
         mk('mes','1',*box_before(548.3,'1º MÊS')), mk('mes','2',*box_before(548.3,'2º MÊS')), mk('mes','3',*box_before(548.3,'3º MÊS')),
         mk('mes','4',*box_before(560.5,'4º MÊS')), mk('mes','5',*box_before(560.5,'5º MÊS')), mk('mes','6',*box_before(560.5,'6º MÊS')), mk('mes','outros',*box_before(560.5,'OUTROS')),
         mk('bacilo','sim',*box_before(585.6,'SIM')), mk('bacilo','nao',*box_before(585.6,'NÃO')),
         mk('bacilo_res','negativo',*box_before(611.1,'Negativo')), mk('bacilo_res','+',*box_before(611.1,'POS +',0)), mk('bacilo_res','++',*box_before(611.1,'POS ++')), mk('bacilo_res','+++',*box_before(611.1,'POS +++')),
         mk('bacilo_res','menos9',*box_before(623.3,'Observados'))]
    # textos livres
    o=label_end(455.1,'descrever :'); R.append(txt('vuln_outros',o+3,463,508-o,8))
    o=label_end(560.5,'descrever'); R.append(txt('mes_outros',o+3,568,508-o,8))
    o=label_end(636.0,'OBSERVAÇÕES:'); R.append(txt('observacoes',o+3,644,508-o,8))
    R+= [txt('responsavel_data',100,688,370,8,al='c')]
S['trm']={'ops':R}

# ---------------- RELATÓRIO ----------------
S['relatorio']={'ops':[]}
json.dump(S,open('/home/claude/site/specs.json','w',encoding='utf-8'),ensure_ascii=False)
print({k:(len(v['ops']) if isinstance(v,dict) else v) for k,v in S.items()})
for o in R:
    if o['t']=='x': print(o['k'],o['v'],round(o['x'],1),round(o['y'],1))
