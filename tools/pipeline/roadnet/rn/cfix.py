"""conform.bin（路面・白線を車線の高さへ寄せる表）は、昔の車線の高さで作られている。今の車線の高さ（画面に出る路面に合わせてある）と食い違い、
白線だけが古い高さへ引っ張られて沈む所を、今の車線の高さへ合わせる: python3 cfix.py DATA SHOWN.npz OUT(conform.bin)"""
import sys,zlib,numpy as np; sys.path[:0]=["/home/claude/tl","/home/claude/tl/rn"]; import ln,rawroad
D,SH,OUT=sys.argv[1:4]; C=rawroad.Cf(sys.argv[4] if len(sys.argv)>4 else "/home/claude/okayama-sim/data/conform.bin"); T=ln.load(D); P=[]
for q in T["lanes"]+T["conns"]:
    p=q["p"]; s=np.r_[0,np.cumsum(np.hypot(*np.diff(p[:,[0,2]],axis=0).T))]; t=np.linspace(0,s[-1],max(2,int(s[-1]/.7)+1)); P.append(np.stack([np.interp(t,s,p[:,k]) for k in range(3)],1))
P=np.vstack(P); G=2; pk=(np.floor(P[:,2]/G).astype(np.int64)+8192)*32768+np.floor(P[:,0]/G).astype(np.int64)+8192; o=np.argsort(pk); pk=pk[o]; P=P[o]
E_=np.repeat(np.arange(len(C.K)),np.diff(C.O)); kx=C.K%32768-16384+.5; kz=C.K//32768-16384+.5; X=kx[E_]; Z=kz[E_]; cur=C.LV+C.DL; bd=np.full(len(X),1e9); by=np.zeros(len(X)); bd2=np.full(len(X),1e9)
for a in(-1,0,1):
    for b in(-1,0,1):
        k=(np.floor(Z/G).astype(np.int64)+a+8192)*32768+np.floor(X/G).astype(np.int64)+b+8192; i,j=np.searchsorted(pk,k),np.searchsorted(pk,k,"right")
        for m in range(int((j-i).max())):
            q=np.nonzero(i+m<j)[0]; p=P[i[q]+m]; h=np.hypot(p[:,0]-X[q],p[:,2]-Z[q]); y=p[:,1]
            e=np.minimum(np.abs(y-cur[q]),np.abs(y-C.LV[q]))      # この段の道の車線だけ
            u=(e<.45)&(h<3); v=h+4*e; r=u&(v<bd[q]); bd[q[r]]=v[r]; by[q[r]]=y[r]
ok=bd<1e8; df=by-cur; print("段",len(X),"車線あり",int(ok.sum()),"今の車線とのずれ 5cm/15cm/35cm以上",[int((ok&(np.abs(df)>t)).sum()) for t in(.05,.15,.35)])
# 画面の路面の高さで確かめる: 車線の高さに路面があり、古い高さには無い所だけ
z=np.load(SH); V=z["v"]; M=z["m"]; K=z["k"]; R=rawroad.Lv(V[(M<=3)&(K!=2)&(K!=3)]); c=np.nonzero(ok&(np.abs(df)>.08))[0]; ch=[]
for i in c:
    h=R.at(X[i],Z[i])
    if len(h) and np.abs(h-by[i]).min()+.05<np.abs(h-cur[i]).min() and np.abs(h-by[i]).min()<.15: ch.append(i)
ch=np.array(ch); nd=C.DL.copy(); nd[ch]=np.round(by[ch]-C.LV[ch],2); print("直す段",len(ch),"うち 35cm 以上",int((np.abs(df[ch])>.35).sum()),"新しいずれの大きさ 中央",round(float(np.median(np.abs(nd[ch]))),2),"前",round(float(np.median(np.abs(C.DL[ch]))),2))
raw=open("/home/claude/okayama-sim/data/conform.bin","rb").read(); b=bytearray(zlib.decompress(raw)); n,m=np.frombuffer(bytes(b[:8]),"<i4"); o=8+4*n+2*m; b[o:o+2*m]=np.round(nd*100).astype("<i2").tobytes(); open(OUT,"wb").write(zlib.compress(bytes(b),9)); np.save("/tmp/w/cfix_cells.npy",np.stack([X[ch],Z[ch],C.LV[ch],by[ch]],1))
