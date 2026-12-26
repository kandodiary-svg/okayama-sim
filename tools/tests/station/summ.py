import re,sys
t=open(sys.argv[1]).read() if len(sys.argv)>1 else ''.join(open('/tmp/station/au_%d.txt'%i).read() for i in range(3))
st=re.split(r'(?m)^== ',t)[1:]
OK=re.compile(r'×\s*(outer_|G/ground|G/road\||roadunder|farTerrain|G/mark|westTerrain|G/skirt|G/cutface)')
bad=0; agg={}
for s in st:
    L=s.split('\n'); h=L[0]; n=h.split()[0]; sec='';out=[]
    pct=float(re.search(r'裏 ([\d.]+)%',h).group(1))
    for l in L[1:]:
        if l.strip() in('A','B','C'): sec=l.strip(); continue
        if not l.strip(): continue
        if sec=='A' and (OK.search(l) or re.search(r'^\s*(floor|conc|wall|curb|frame|rail|step|nose) × (jr/stakitLazy|jr/jrstn|jx/)',l) and float(re.search(r'枚 ([\d.]+)㎡',l).group(1))<0): continue
        if sec=='C' and int(re.search(r' (\d+) @',l).group(1))<200: continue
        out.append(sec+l)
        k=sec+' '+re.sub(r' \d+ (枚 [\d.]+㎡ )?@.*','',l).strip(); agg[k]=agg.get(k,0)+1
    if out: bad+=1; print(n,'%.2f%%'%pct); print('\n'.join('   '+o for o in out))
print('駅',len(st),'要確認',bad)
for k,v in sorted(agg.items(),key=lambda q:-q[1])[:40]: print(v,k)
