from ld import *
import collections, json
d=traffic()
# index all road-layer + tunnel + bridge surfaces by 2m cell (bbox) -> list of tri ids
TR=[]
for c in S['chunks']:
    if c['layer'] in ('road','tunnel','stop','track','bridge') :
        T=chunk_tris(c).reshape(-1,3,3)
        if c['layer']=='bridge':
            nn=np.cross(T[:,1]-T[:,0],T[:,2]-T[:,0]); T=T[np.abs(nn[:,1])>0.8*np.linalg.norm(nn,axis=1)]
        a,b,cc=T[:,0],T[:,1],T[:,2]
        dd=(b[:,2]-cc[:,2])*(a[:,0]-cc[:,0])+(cc[:,0]-b[:,0])*(a[:,2]-cc[:,2])
        TR.append(T[np.abs(dd)>1e-4])
TR=np.concatenate(TR); print('tris',len(TR))
B=2.0
mn=np.floor(TR[:,:,[0,2]].min(1)/B).astype(np.int64); mx=np.floor(TR[:,:,[0,2]].max(1)/B).astype(np.int64)
bk=collections.defaultdict(list)
for i in range(len(TR)):
    if (mx[i]-mn[i]).max()>60: continue
    for gx in range(mn[i,0],mx[i,0]+1):
        for gz in range(mn[i,1],mx[i,1]+1): bk[(gx,gz)].append(i)
def surf(x,z,y):
    for i in bk.get((int(np.floor(x/B)),int(np.floor(z/B))),()):
        a,b,cc=TR[i]; dd=(b[2]-cc[2])*(a[0]-cc[0])+(cc[0]-b[0])*(a[2]-cc[2])
        l1=((b[2]-cc[2])*(x-cc[0])+(cc[0]-b[0])*(z-cc[2]))/dd; l2=((cc[2]-a[2])*(x-cc[0])+(a[0]-cc[0])*(z-cc[2]))/dd; l3=1-l1-l2
        if min(l1,l2,l3)<-1e-3: continue
        h=l1*a[1]+l2*b[1]+l3*cc[1]
        if abs(h-y)<1.2: return h
    return None
skipnm={d['names'].index('山陽道')} if '山陽道' in d['names'] else set()
out=[]; nmiss=0; ntot=0
for kind,L in (('l',d['lanes']),('c',d['conns'])):
    for li,e in enumerate(L):
        if e.get('nm') in skipnm: continue
        p=d['PTS'][e['o']:e['o']+e['m']]
        for a,b in zip(p[:-1],p[1:]):
            n=max(1,int(np.hypot(*(b-a)[[0,2]])))
            for t in (np.arange(n)+0.5)/n:
                q=a+(b-a)*t; ntot+=1
                h=surf(q[0],q[2],q[1])
                if h is None: nmiss+=1; out.append([kind,li,float(q[0]),float(q[1]),float(q[2]),1])
                else: out.append([kind,li,float(q[0]),float(q[1]),float(q[2]),0,float(h)])
print('samples',ntot,'missing',nmiss)
json.dump(out,open('gaps2.json','w'))
