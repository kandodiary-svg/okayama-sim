import json,re
o={}
for p in (7001,7002): o.update(json.load(open(f'/home/claude/h/rf{p}.json')))
P='/home/claude/okayama-sim/data/walknav.json';d=json.load(open(P));n=0
for k,v in o.items():
    t,r=k.split(' ',1)
    if t=='east': d['oka']['east'][r]=v
    elif t=='pair': d['oka']['pair'][r]=v
    elif t=='st': d['st'][int(re.match(r'\d+',r)[0])]['p']=v
    elif t=='xst': d['xst'][int(r)][2]=v
    elif t=='gate': a,b=r.rsplit('.',1); d['gate'][a][int(b)]=v
    n+=1
json.dump(d,open(P,'w'),ensure_ascii=False,separators=(',',':'));print(n)
