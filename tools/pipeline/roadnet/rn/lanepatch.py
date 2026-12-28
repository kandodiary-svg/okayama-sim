"""車線の下に路面が無い所（上下 0.35m の中に面が無い）へ、車線の高さの板（roadfix.json の kq）を敷く: python3 lanepatch.py ND LANEFACE.npz [fix]"""
import sys,json,collections,numpy as np; ND,LF=sys.argv[1:3]; q=np.load(LF); P,B,I,K=q["P"],q["B"],q["I"],q["K"]
TH=float(sys.argv[sys.argv.index('th')+1]) if 'th' in sys.argv else .35; bad=np.abs(B[:,0])>TH; S=json.load(open(ND+"/scene.json")); tiles={f[5:] for f in S["files"] if f.startswith("road@")}
# P は、線ごとに 3 列（-0.75, 0, +0.75）が続けて並ぶ
st=np.r_[0,np.nonzero(np.diff(I))[0]+1,len(I)]; R=json.load(open(ND+"/roadfix.json")); d_=np.where(I[3:]==I[:-3],np.abs(P[3:,1]-P[:-3,1]),0)*(np.hypot(P[3:,0]-P[:-3,0],P[3:,2]-P[:-3,2])<4); NG_=set(np.unique(I[3:][d_>1.2]).tolist()); n=0; ln_=0; skip=0; done=set(); L=[]; KP=[]
for a,b in zip(st[:-1],st[1:]):
    m=(b-a)//3
    if m<2: continue
    p=P[a:b].reshape(3,m,3); f=bad[a:b].reshape(3,m); f=f.any(0) if K[a] else f[1]
    if not f.any() or int(I[a]) in NG_: continue
    c=p[1]; e=np.nonzero(f)[0]
    for r in np.split(e,np.nonzero(np.diff(e)>1)[0]+1):
        if len(r)>16 and bad[a:b].reshape(3,m)[1][r].mean()>.5: ln_+=len(r); continue   # 長い所は、自動車道やトンネルなど別に描く物
        i0,i1=max(r[0]-1,0),min(r[-1]+1,m-1); i=i0
        while i<i1:
            j=min(i+2,i1); u,v=c[i],c[j]; k=(int(u[0]//1.5),int(u[2]//1.5),int(u[1]//.5)); t="%d_%d"%(u[0]//800,u[2]//800)
            if t not in tiles: skip+=1; i=j; continue
            if k in done: i=j; continue
            done.add(k); d0=(p[2][i]-p[0][i])/1.5*1.65; d1=(p[2][j]-p[0][j])/1.5*1.65; d0[1]=d1[1]=0; L.append((t,[u-d0,v-d1,v+d1,u+d0])); KP.append(bool(K[a])); i=j
# 板のすぐ下（0.35〜3m）を別の車線が通る所には敷かない（道の上のこぶになる）
_c=np.array([sum(w)/4 for _,w in L]); _g=lambda x,y:np.floor(x/3).astype(np.int64)*200003+np.floor(y/3).astype(np.int64); _K=np.array(KP); _k=np.unique(np.concatenate([_g(_c[:,0]+a*3,_c[:,2]+b*3) for a in(-1,0,1) for b in(-1,0,1)])); _w=np.isin(_g(P[:,0],P[:,2]),_k); _q=P[_w]; _qk=K[_w]; _o=np.argsort(_g(_q[:,0],_q[:,2]),kind="stable"); _q=_q[_o]; _qk=_qk[_o]; _s=_g(_q[:,0],_q[:,2]); _hit=np.zeros(len(L),bool)
for a in(-1,0,1):
    for b in(-1,0,1):
        k=_g(_c[:,0]+a*3,_c[:,2]+b*3); lo=np.searchsorted(_s,k); hi=np.searchsorted(_s,k,"right")
        for j in range(int((hi-lo).max())): m=np.nonzero(lo+j<hi)[0]; r=_q[lo[m]+j]; d=_c[m,1]-r[:,1]; _hit[m]|=(_qk[lo[m]+j]|~_K[m])&(d>.35)&(d<3.2)&(np.hypot(_c[m,0]-r[:,0],_c[m,2]-r[:,2])<2)
_f=[tuple(map(float,v.split(','))) for v in sys.argv if v.count(',')==2]     # x,z,r: その円の中だけに、下に車線があっても敷く（橋の床の小さな穴）
if _f: _hit=~np.array([any(np.hypot(c[0]-f[0],c[2]-f[1])<f[2] for f in _f) for c in _c])
print("下に車線があるので敷かない",int(_hit.sum())); L=[q for q,h in zip(L,_hit) if not h]
for t,w in L:
    ox,oz=int(t.split("_")[0])*800+400,int(t.split("_")[1])*800+400; e=[(int(round((x-ox)*100)),int(round((y-.02)*1000)),int(round((z-oz)*100))) for x,y,z in w]
    R["kq"].setdefault("road@"+t,[]).extend(list(e[0])+[v-u for s in e[1:] for v,u in zip(s,e[0])]); n+=1
print("敷く板",n,"データの外",skip,"長い所 m",ln_)
if "fix" in sys.argv: json.dump(R,open(ND+"/roadfix.json","w"),ensure_ascii=False,separators=(",",":"))
