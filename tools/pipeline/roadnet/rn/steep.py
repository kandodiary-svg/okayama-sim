import sys,json,collections,numpy as np; sys.path[:0]=['/home/claude/tl']; import ln
D='/home/claude/tl/nd_130'; T=ln.load(D); J=json.load(open(D+'/traffic.json')); B=json.load(open(D+'/bridges.json'))['b']
ends=[]; 
for b in B:
    p=np.array(b['p'],float).reshape(-1,3); ends+= [(p[0],b['n'],0),(p[-1],b['n'],1)]
E=np.array([e[0] for e in ends]); R=[]
for kind in('lanes','conns'):
    for i,l in enumerate(T[kind]):
        p=l['p']; s=np.r_[0,np.cumsum(np.hypot(*np.diff(p[:,[0,2]],axis=0).T))]
        if s[-1]<4: continue
        t=np.arange(0,s[-1],1.); y=np.interp(t,s,p[:,1])
        if len(y)<5: continue
        g=np.abs(y[4:]-y[:-4])/4; k=g.argmax(); c=J[kind][i].get('c') or J['lanes'][J[kind][i]['a']]['c']
        if g[k]>.15: x=np.interp(t[k+2],s,p[:,0]); z=np.interp(t[k+2],s,p[:,2]); d=np.hypot(E[:,0]-x,E[:,2]-z); R.append((float(g[k]),x,z,c,float(d.min()),ends[d.argmin()][1],kind,i,float(np.ptp(y))))
print(collections.Counter(r[3] for r in R),'25% 超',collections.Counter(r[3] for r in R if r[0]>.25)); big=[r for r in R if r[3] in 'tps']
print('大通り 15% 超',len(big),'橋の端 25m 以内',sum(r[4]<25 for r in big)); G={}
for r in sorted(big,reverse=True):
    k=next((q for q in G if np.hypot(q[0]-r[1],q[1]-r[2])<40),None) or (r[1],r[2]); G.setdefault(k,[]).append(r)
print('大通りの場所',len(G)); 
for k,v in list(G.items())[:40]: print([round(x) for x in k],'最大',round(v[0][0],2),'本',len(v),v[0][3],'高さの差',round(v[0][8],1),'橋の端まで',round(v[0][4]),v[0][5])
