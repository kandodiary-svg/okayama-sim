"""曲がる向きと逆へ大きくふくらむ線を、ふくらまずに曲がる線へ引き直す: python3 unsw.py DATA OUT part n"""
import sys; A__=sys.argv[:]; exec(open("/home/claude/tl/rn/dub.py").read().split('if __name__=="__main__":')[0].split('"""',2)[2])
def swq(q):
    a=q[1]-q[0]; b=q[-1]-q[-2]; a=a/(np.hypot(*a)+1e-9); b=b/(np.hypot(*b)+1e-9); x=np.arctan2(a[0]*b[1]-a[1]*b[0],a@b); s=np.sign(x)
    return x,float((((q-q[0])@np.array([-a[1],a[0]]))*-s).max()),float((((q-q[-1])@np.array([-b[1],b[0]]))*-s).max())
LIMS=float(os.environ.get("SWL",.9)); J_=[]
for i,c in enumerate(C):
    if NA(c) or c["k"] not in "lr" or not(c.get("big_") or True): continue
    x,u,w=swq(c["p"][:,[0,2]])
    if .6<abs(x)<2.9 and max(u,w)>LIMS: J_.append((i,x,u,w))
print("ふくらむ線",len(J_)); J_=J_[PT::NP]; out={}; t_=time.time(); SB=float(os.environ.get("SB",0)); st=Counter(); rest=[]
RM=json.loads(os.environ.get('RM','[6,5.4,4.9,4.6,4.3,4.0,3.75]')); RN=RM+[3.4,3.1]; SX=float(os.environ.get('SX',.45)); ONLYS=os.environ.get('ONLYS')
if ONLYS: J_=[q for q in J_ if big(C[q[0]])]
for i,x,u0,w0_ in J_:
    if time.time()-t_>float(os.environ.get("TL",400)): st["時間切れ"]+=1; continue
    c=C[i]; a,b=c["a"],c["b"]; pa,pb=L[a]["p"],L[b]["p"]; W=np.vstack([pa,c["p"][1:],pb[1:]]); Dw=al(W); s0=LD[a][-1]; s1=s0+al(c["p"])[-1]; ma=ends(a,1)+(SB if L[a].get("sig") else 0); mb=ends(b,0); ma=max(0,min(ma,s0-2)); sg=np.sign(x)
    ha=hside(W,Dw,s0,-1); hb=hside(W,Dw,s1,1); P0=at(W,Dw,s0); P1=at(W,Dw,s1); ex=(a,b); o0=offs(c["p"],.9); k0=clash(c["p"],ex); r0=crv(c["p"]); bst=None
    As=[(-m,None) for m in np.arange(0,ma+.01,1.2)]+[(m,None) for m in np.arange(1.2,11,1.2)]; Bs=[(-m) for m in np.arange(0,mb+.01,1.2)]+list(np.arange(1.2,11,1.2))
    for R in(RM if big(c) else RN):
        for e,_ in As:
            if e<=0: A=at(W,Dw,s0+e); h=hside(W,Dw,s0+e,-1)
            else: A=P0+np.array([ha[0]*e,0,ha[1]*e]); h=ha
            for g in Bs:
                base=max(0,-e)+max(0,-g)+max(0,4.6-R)*3
                if bst and base>=bst[0]: continue
                if g<=0: B=at(W,Dw,s1-g); k=hside(W,Dw,s1-g,1)
                else: B=P1-np.array([hb[0]*g,0,hb[1]*g]); k=hb
                for ln_,q in csc(A[[0,2]],np.arctan2(h[1],h[0]),B[[0,2]],np.arctan2(k[1],k[0]),R)[:3]:
                    xx,u,w=swq(q); 
                    if xx*sg<=0 or abs(abs(xx)-abs(x))>.7: continue
                    if max(u,w)>SX: continue
                    pre=[P0[[0,2]]] if e>0 else []; suf=[P1[[0,2]]] if g>0 else []; Q=np.vstack(pre+[q]+suf); cost=base+max(u,w)*2+.1*ln_
                    if bst and cost>=bst[0]: continue
                    d=np.r_[0,np.cumsum(np.hypot(*np.diff(Q,axis=0).T))]; ya,yb=(P0[1] if e>0 else A[1]),(P1[1] if g>0 else B[1]); q3=np.stack([Q[:,0],ya+(yb-ya)*d/d[-1],Q[:,1]],1); q3=q3[np.r_[True,np.diff(d)>.03]]
                    if offs(q3,.9)>o0+float(os.environ.get('OT',.5)) or clash(q3,ex)>k0: continue
                    bst=(cost,R,max(0,-e),max(0,-g),q3,u,w)
    if bst is None: st["見つからない"]+=1; rest.append((i,big(c),round(u0,1),round(w0_,1),round(r0,1),c["p"][len(c["p"])//2][[0,2]].round().tolist())); continue
    st["直せる"]+=1; st["R%.1f"%bst[1]]+=1; out[i]=(0,0,bst[2],bst[3],bst[4],99,0)
pickle.dump(out,open(O_,"wb")); print(dict(st)); print([r for r in rest if r[1]][:40])
