# レールの形から、架線の無い線路（渡り線・東山の引上線と車庫）の中心線を取り出す → miss.json
import json,base64,zlib,numpy as np
D='/home/claude/okayama-sim/data/'
rd=lambda n: zlib.decompress(base64.b64decode(open(D+'geo_%s.txt'%n,'rb').read().strip()))
s=json.load(open(D+'scene.json'));b=rd('track')
WW=[]
for w in s['wires']:
    w=np.array(w)
    for k in np.linspace(0,1,5)[:-1]: WW.append(w[:-1]*(1-k)+w[1:]*k)
W=np.concatenate(WW)
chains=[]
for c in s['chunks']:
    if not(c['layer']=='track' and c['mat']=='rail'): continue
    P=(np.frombuffer(b,np.int16,c['count']*3,c['pos']).reshape(-1,3)*c['scale']+np.array(c['origin'])).reshape(-1,3,3)
    cur=[]
    i=0
    while i+1<len(P):
        a0,b0,a1=P[i];q=P[i+1]
        # quad: (a0,b0,a1),(a1,b0,b1)
        ok=np.abs(q[0]-a1).max()<.03 and np.abs(q[1]-b0).max()<.03
        if not ok or np.hypot(*(a0-b0)[[0,2]])>.2:
            i+=1; continue
        b1=q[2];m0=(a0+b0)/2;m1=(a1+b1)/2
        if cur and np.abs(cur[-1]-m0).max()<.05: cur.append(m1)
        else:
            if len(cur)>1: chains.append(np.array(cur))
            cur=[m0,m1]
        i+=2
    if len(cur)>1: chains.append(np.array(cur))
print('chains',len(chains),sum(map(len,chains)))
# 中心: 点ごとに、進む向きの横 ±(1.067+0.07)/2 の両方を試し、反対側のレールがある方
A=np.concatenate(chains);
from collections import defaultdict
H=defaultdict(list)
for p in A: H[(int(p[0]//2),int(p[2]//2))].append(p)
def nd(x,z):
    r=9
    for i in(-1,0,1):
        for j in(-1,0,1):
            for p in H.get((int(x//2)+i,int(z//2)+j),()): r=min(r,np.hypot(p[0]-x,p[2]-z))
    return r
G=1.067+.07;out=[]
def dW(p): return np.hypot(W[:,0]-p[0],W[:,2]-p[2]).min()
for ch in chains:
    if min(dW(ch[0]),dW(ch[len(ch)//2]),dW(ch[-1]))<.4 and False: continue
    t=np.gradient(ch,axis=0);l=np.hypot(t[:,0],t[:,2]);t/=l[:,None]
    n=np.stack([-t[:,2],0*t[:,0],t[:,0]],1)
    sc=[]
    for sg in(1,-1):
        o=ch+n*sg*G
        # 点の間隔 1m なので、相手の線までの距離は 0.6m 以内の点で
        idx=range(0,len(ch),max(1,len(ch)//12))
        sc.append(np.mean([nd(o[i][0],o[i][2])<.62 for i in idx]))
    if sc[0]<=.5 or sc[0]<sc[1]: continue    # 左のレールだけ使う（1 本の線路に 1 回）
    out.append(ch+n*G/2)
miss=[]
for c in out:
    d=np.array([dW(p) for p in c]);m=d>.25
    if not m.any() or d.max()<1: continue
    i=0
    while i<len(m):
        if m[i]:
            j=i
            while j+1<len(m) and m[j+1]: j+=1
            a,bb=max(0,i-1),min(len(c)-1,j+1)
            if d[i:j+1].max()>1 or 1: miss.append(c[a:bb+1])
            i=j+1
        else: i+=1
# つなぐ
ch=True
while ch:
    ch=False
    for i in range(len(miss)):
        for j in range(len(miss)):
            if i!=j and np.hypot(*(miss[i][-1]-miss[j][0])[[0,2]])<.6:
                miss[i]=np.vstack([miss[i],miss[j][1:]]);miss.pop(j);ch=True;break
        if ch:break
L=lambda c:np.hypot(*np.diff(c[:,[0,2]],axis=0).T).sum()
miss=[c for c in miss if L(c)>4 and max(dW(p) for p in c)>.8]
# 重なりを除く
res=[]
for c in sorted(miss,key=L,reverse=True):
    if res:
        Q=np.concatenate(res);d=[np.hypot(Q[:,0]-p[0],Q[:,2]-p[2]).min() for p in c]
        if np.mean(np.array(d)<.35)>.8: continue
    res.append(c)
for c in res: print(len(c),round(L(c),1),c[0].round(1).tolist(),c[-1].round(1).tolist())
json.dump([c.round(3).tolist() for c in res],open('/home/claude/w/miss.json','w'))
