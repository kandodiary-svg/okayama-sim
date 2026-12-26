import json,math
p='/home/claude/okayama-sim/data/walknav.json';w=json.load(open(p));n=0;mv=[]
for i in (0,1):
    q=json.load(open(f'/home/claude/h/sh{i}.json'));print(len(q['bs']),q['no'][:30],len(q['no']))
    for k,v in q['bs'].items():
        o=w['bs'].get(k); mv.append(math.hypot(o[0]-v[0],o[2]-v[2]) if o else 99)
    w['bs'].update(q['bs']);w['sp'].update(q['sp'])
mv.sort();print(len(mv),'ずらした距離 中央',mv[len(mv)//2],'最大',mv[-1],sum(m<0.1 for m in mv),'は同じ所')
json.dump(w,open(p,'w'),ensure_ascii=False,separators=(',',':'))
