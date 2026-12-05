import json
S=json.load(open('/home/claude/site/specs.json',encoding='utf-8'))
out={}
for k,v in S.items():
    if not isinstance(v,dict): continue
    for o in v['ops']:
        if o['t']=='txt' and o['k']=='paciente' and k=='atestado': o['next']='paciente2'
        if o['t']=='txt' and o['k'] in ('diagnostico','duracao','microorganismo') and k=='ccih': o['next']=o['k']+'2'
    out[k]=v
json.dump(out,open('/home/claude/site/specs.json','w',encoding='utf-8'),ensure_ascii=False)
