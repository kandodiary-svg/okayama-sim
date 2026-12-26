"""仕上げ 5: 区間のつなぎ目で、車線が横へガクッとずれる所（まっすぐ進む短い線が S の字に折れる）を、前後の車線を長い距離で少しずつ寄せて消す   g6.pkl → g6.pkl・t5.pkl"""
from fin4 import *
from clean import *
def jogs(G,amin=9.0):
    D={}; O={}; MA,MB={},{}
    for j,c in enumerate(G.Cn):
        if c["k"]!="s": continue
        A,B=G.L[c["a"]]["p"],G.L[c["b"]]["p"]; e,s=A[-1],B[0]; v=s-e
        if np.hypot(*v)>16: continue
        ta=dir_(A[::-1],5.0)*-1; tb=dir_(B,5.0); cs=float(ta@tb)
        if cs<.8: continue
        m=ta+tb; m/=np.hypot(*m); n=np.array([m[1],-m[0]]); o=float(v@n); L=float(v@m)
        O[j]=abs(o); MA[c['a']]=min(MA.get(c['a'],99),abs(o)); MB[c['b']]=min(MB.get(c['b'],99),abs(o))
        # ふつうに曲がっていく分（両端の向きの差）は除く
        if abs(o)>.3 and np.degrees(np.arctan2(abs(o),max(L,.1)))>amin: D[j]=(o,L,n)
    # 車線が増える・減る所で、となりの車線へ移る線は、ずれではない
    return {j:v for j,v in D.items() if O[j]<=MA[G.Cn[j]['a']]+.01 and O[j]<=MB[G.Cn[j]['b']]+.01 and not (O[j]>2.0 and G.L[G.Cn[j]['a']]['n']!=G.L[G.Cn[j]['b']]['n'])}
def dir_(p,r):
    s=arc(p); q=np.array([np.interp(min(r,s[-1]),s,p[:,0]),np.interp(min(r,s[-1]),s,p[:,1])]); v=q-p[0]; return v/max(1e-9,np.hypot(*v))
def off_(p): q=resample(p,.5)[0]; return float((~road_(q[:,0],q[:,1])).sum())*.5
def bendto(p,v,T):   # 終わりの点を v だけ動かす。T m で消える
    q=resample(p,1.0)[0]; s=arc(q); x=np.clip(1-(s[-1]-s)/T,0,1); return q+v*(x*x*x*(10-15*x+6*x*x))[:,None]
def run(G):
    tot=0
    for it in range(4):
        D=jogs(G); big=sum(G.E[G.L[G.Cn[j]["a"]]["d"]>>1]["rank"]>=2 for j in D); log("横へずれるつなぎ目",it,len(D),"大通り",big)
        if not D: break
        EA,EB={},{}
        for j,(o,L,n) in D.items(): c=G.Cn[j]; EA.setdefault(c["a"],[]).append(o*n); EB.setdefault(c["b"],[]).append(-o*n)
        ch=set()
        for j,(o,L,n) in sorted(D.items(),key=lambda x:-abs(x[1][0])):
            c=G.Cn[j]; a,b=c["a"],c["b"]
            if ("e",a) in ch or ("s",b) in ch: continue
            A,B=G.L[a]["p"],G.L[b]["p"]; la,lb=arc(A)[-1],arc(B)[-1]; T=np.clip(abs(o)*16,14,50); best=None; o1=off_(A)+off_(B)
            for w in (.5,.75,.25,1.0,0.0):
                Ta,Tb=min(T,la*.95),min(T,lb*.95); A2=bendto(A,w*o*n,Ta) if w>0 else A; B2=bendto(B[::-1],-(1-w)*o*n,Tb)[::-1] if w<1 else B
                sc=max(0,off_(A2)+off_(B2)-o1)*.6+ (w*abs(o)/max(Ta,3))*60+((1-w)*abs(o)/max(Tb,3))*60+abs(w-.5)*.5
                # ほかの車線とくっつかない
                if best is None or sc<best[0]: best=(sc,w,A2,B2)
            G.L[a]["p"],G.L[b]["p"]=best[2],best[3]; ch|={("e",a),("s",b)}; tot+=1
        rs=0
        for j in D:
            c=G.Cn[j]; A,B=G.L[c["a"]]["p"],G.L[c["b"]]["p"]; L=np.hypot(*(B[0]-A[-1])); ta=-dir_(A[::-1],2.0); tb=dir_(B,2.0); m=max(4,int(L/.5)+2); t=np.linspace(0,1,m)[:,None]; c["p"]=(2*t**3-3*t**2+1)*A[-1]+(t**3-2*t**2+t)*ta*L+(-2*t**3+3*t**2)*B[0]+(t**3-t**2)*tb*L; rs+=1
        endfix(G)
    log("寄せたつなぎ目",tot)
def spread(G,want=2.8):
    """片側 1 車線の大きい道で、上りと下りの車線が寄りすぎた所を、want m まで離す（路面のある側へ多く動かす）"""
    n=0; rest=[]
    for d in range(0,2*len(G.E),2):
        if G.E[d>>1]["rank"]<2: continue
        I,J=G.outL.get(d,[]),G.outL.get(d+1,[])
        if len(I)!=1 or len(J)!=1: continue
        a=resample(G.L[I[0]]["p"],1.0)[0]; b=resample(G.L[J[0]]["p"],1.0)[0][::-1]
        if len(a)<4 or len(b)<4: continue
        t=left(tang(a)); t=np.stack([gauss(t[:,0],4),gauss(t[:,1],4)],1); t/=np.hypot(*t.T)[:,None]; D=np.hypot(a[:,None,0]-b[None,:,0],a[:,None,1]-b[None,:,1]); j=D.argmin(1); of=((b[j]-a)*t).sum(1); al=((b[j]-a)*np.c_[t[:,1],-t[:,0]]).sum(1); ok=np.abs(al)<1.5
        if ok.sum()<3: continue
        k=np.arange(len(a)); of=np.interp(k,k[ok],of[ok]); nd=np.maximum(0,want+of)
        if nd.max()<.15 or np.abs(of).max()>12: continue
        w=np.lib.stride_tricks.sliding_window_view(np.pad(nd,12,mode="edge"),25).max(1); w=gauss(w,6); w=np.maximum(w,nd)
        f=lambda p:road_(p[:,0],p[:,1]).astype(float)
        ra=sum(f(a+t*(w+o)[:,None]) for o in(.3,.9)); b_=a+t*of[:,None]; rb=sum(f(b_-t*(w+o)[:,None]) for o in(.3,.9)); ra0=sum(f(a+t*(w/2+o)[:,None]) for o in(.3,.9)); rb0=sum(f(b_-t*(w/2+o)[:,None]) for o in(.3,.9))
        sh=.5+np.where(ra0<2,-.5,0)+np.where(rb0<2,.5,0); sh=np.where((ra0<2)&(rb0<2),.5+(ra-rb)*.25,sh); sh=np.clip(gauss(sh,8),0,1)
        G.L[I[0]]["p"]=resample(a+t*(w*sh)[:,None],1.0)[0]; i2=np.hypot(b[:,None,0]-a[None,:,0],b[:,None,1]-a[None,:,1]).argmin(1); G.L[J[0]]["p"]=resample((b-t[i2]*(w*(1-sh))[i2][:,None])[::-1],1.0)[0]; n+=1; rest.append((round(float(nd.max()),1),[round(float(x)) for x in a[nd.argmax()]]))
    endfix(G); rest.sort(reverse=True); log("上りと下りを離した区間",n,rest[:14])
if __name__=="__main__":
    G=pickle.load(open("/home/claude/tl/g6s4.pkl","rb")); spread(G); run(G); spread(G); run(G); syncLY(G); uncross(G); keepin(G); joints(G,"e"); D=jogs(G); log("残り",len(D),[(round(o,1),round(L,1),[round(float(x)) for x in G.Cn[j]["p"][0]],G.E[G.L[G.Cn[j]["a"]]["d"]>>1]["rank"]) for j,(o,L,n) in sorted(D.items(),key=lambda x:-abs(x[1][0]))[:14]])
    heights(G); chk_(G,"おわり"); pickle.dump(as_T(G),open("/home/claude/tl/t5.pkl","wb")); pickle.dump(G,open("/home/claude/tl/g6.pkl","wb"),4); log("saved5")
