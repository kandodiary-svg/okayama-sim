"""路面・歩道に囲まれた小さな穴（下の地面が 12cm 以上低い、25m2 まで）を街全体で数え、板でふさぐ: python3 holes.py ND SHOWN.npz GROUND [fix]"""
import sys,os,json,subprocess,collections,numpy as np; H=os.path.dirname(os.path.abspath(__file__)); W="/tmp/w/holes"; os.makedirs(W,exist_ok=True); ND,SH,G=sys.argv[1:4]
z=np.load(SH); V=z["v"].reshape(-1,3,3); u=(z["m"]<=3)&(z["k"]!=3); T=[V[u]]; MT=(z["m"][u]==1).astype("u1")
if os.path.exists(ND+"/quay.json"):
    X=[]
    for p in json.load(open(ND+"/quay.json"))["p"]:
        b=np.array(p,float).reshape(-1,5)/100.
        for c,d in zip(b[:-1],b[1:]): q=[(c[0],c[4],c[1]),(c[2],c[4],c[3]),(d[2],d[4],d[3]),(d[0],d[4],d[1])]; X+=[[q[0],q[1],q[2]],[q[0],q[2],q[3]]]
    T.append(np.array(X,"f4"))
MT=np.r_[MT,np.ones(sum(len(t) for t in T[1:]),"u1")]; T=np.concatenate(T).astype("<f4"); T.tofile(W+"/t.bin"); MT.astype("u1").tofile(W+"/m.bin"); J=json.load(open(G+".json")); subprocess.run(["gcc","-O3","-w","-o",W+"/h",H+"/holes.c","-lm"],check=True)
ps=[subprocess.Popen([W+"/h",W+"/t.bin",str(len(T)),G+".i16",str(J["nx"]),str(J["nz"]),str(J["x0"]),str(J["z0"]),str(J["step"]),W+"/o%d.bin"%k,str(k),"4",W+"/m.bin"]) for k in range(4)]; [p.wait() for p in ps]; R=[]
for k in range(4):
    b=open(W+"/o%d.bin"%k,"rb").read(); o=0
    while o<len(b): r=np.frombuffer(b,"<f4",13,o); n=int(np.frombuffer(b,"<i4",1,o+52)[0]); c=np.frombuffer(b,"<f4",2*n,o+56).reshape(-1,2); o+=56+8*n; R.append((r,c))
print("囲まれた穴",len(R)); D=[(r,c) for r,c in R if r[5]-r[6]>.12 and r[4]-r[3]<.6]; A=np.array([r for r,_ in D]); print("下が低い穴",len(D),"面積 m2",round(float(A[:,2].sum())),"0.5m2 未満",int((A[:,2]<.5).sum()),"0.5-3",int(((A[:,2]>=.5)&(A[:,2]<3)).sum()),"3 以上",int((A[:,2]>=3).sum()),"深さ 0.4m 超",int((A[:,5]-A[:,6]>.4).sum()))
o=np.argsort(-A[:,2]); print([(round(float(A[i,0])),round(float(A[i,1])),round(float(A[i,2]),1),round(float(A[i,5]-A[i,6]),1)) for i in o[:16]])
np.save(W+"/list.npy",np.array([(r.tolist(),c.tolist()) for r,c in D],dtype=object),allow_pickle=True)

if "fix" in sys.argv:
    # LANE_: 板より 0.3〜7m 下か、0.3m 以上 上に車線がある所（上下の道の間）と、1.2m より深い所は触らない
    sys.path[:0]=["/home/claude/tl"]; import ln; T_=ln.load(ND); LP=[]
    for q in T_["lanes"]+T_["conns"]:
        a=q["p"]; s_=np.r_[0,np.cumsum(np.hypot(*np.diff(a[:,[0,2]],axis=0).T))]; t_=np.arange(0,s_[-1]+.5,1.5); LP.append(np.stack([np.interp(t_,s_,a[:,k]) for k in range(3)],1))
    LP=np.vstack(LP); lg=np.floor(LP[:,0]/6).astype(np.int64)*100003+np.floor(LP[:,2]/6).astype(np.int64); lo_=np.argsort(lg,kind="stable"); lg=lg[lo_]; LP=LP[lo_]
    def bad_(c,h):
        for u in np.unique(np.stack([np.floor((c[:,0]+a*3)/6).astype(np.int64)*100003+np.floor((c[:,1]+b*3)/6).astype(np.int64) for a in(-1,0,1) for b in(-1,0,1)])):
            i,j=np.searchsorted(lg,u),np.searchsorted(lg,u,"right")
            for w in LP[i:j]:
                if -7<w[1]-h<-.3 or .3<w[1]-h<7:
                    if (np.hypot(c[:,0]-w[0],c[:,1]-w[2])<2.2).any(): return True
        return False
    R=json.load(open(ND+"/roadfix.json")); Q=json.load(open(ND+"/quay.json")); nk=np_=0; sk=collections.Counter()
    for r,c in D:
        if r[2]>14: sk["広い"]+=1; continue
        if r[5]-r[6]>1.2: sk["深い"]+=1; continue
        if bad_(c,float(r[11])): sk["上下に車線"]+=1; continue
        i=np.round((c[:,0]-c[:,0].min())*4).astype(int); j=np.round((c[:,1]-c[:,1].min())*4).astype(int); x0,z0=c[:,0].min(),c[:,1].min(); rows={}
        for a in sorted(set(j.tolist())):
            s=np.sort(i[j==a]); b=np.nonzero(np.diff(s)>1)[0]; rows[a]=[(int(p),int(q)) for p,q in zip(s[np.r_[0,b+1]],s[np.r_[b,len(s)-1]])]
        rec=[]
        for a in sorted(rows):
            for p,q in rows[a]:
                for t in rec:
                    if t[3]==a-1 and p<=t[1] and q>=t[0] and max(p,t[0])-min(p,t[0])<=2 and max(q,t[1])-min(q,t[1])<=2: t[0]=min(p,t[0]);t[1]=max(q,t[1]);t[3]=a; break
                else: rec.append([p,q,a,a])
        y=lambda x,z:float(r[11]+r[9]*(x-r[0])+r[10]*(z-r[1]))
        if abs(r[9])+abs(r[10])>.3:
            if r[4]-r[3]<.35: r=r.copy(); r[9]=r[10]=0; r[11]=r[3]+.02
            else: sk["急"]+=1; continue
        for p,q,a,b in rec:
            xa,xb,za,zb=x0+p/4-.3,x0+q/4+.3,z0+a/4-.3,z0+b/4+.3; e=[(xa,za),(xa,zb),(xb,zb),(xb,za)]
            if r[7]>.5: Q["p"].append([int(round(v*100)) for v in(xa,za,xb,za,y((xa+xb)/2,za)-.02,xa,zb,xb,zb,y((xa+xb)/2,zb)-.02)]); np_+=1
            else:
                tx,tz=int(r[0]//800),int(r[1]//800); f="road@%d_%d"%(tx,tz); ox,oz=tx*800+400,tz*800+400; w=[(int(round((x-ox)*100)),int(round((y(x,zz)-.015)*1000)),int(round((zz-oz)*100))) for x,zz in e]; R["kq"].setdefault(f,[]).extend(list(w[0])+[v-u for t in w[1:] for v,u in zip(t,w[0])]); nk+=1
    json.dump(R,open(ND+"/roadfix.json","w"),ensure_ascii=False,separators=(",",":")); json.dump(Q,open(ND+"/quay.json","w"),ensure_ascii=False,separators=(",",":")); print("足した板 舗装",nk,"歩道",np_,"触らない",dict(sk))
