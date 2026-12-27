"""寄せの表（conform.bin）を直した升の白線と、まだ大きく沈む・浮く白線を、生の路面の高さへ置き直す（路面と同じ寄せを受けるようにする）: python3 rawsnap.py DATA LANES SHOWN.npz CELLS.npy [fix]"""
import sys,numpy as np; _a=sys.argv[:]; s=open("/home/claude/tl/rn/marksnap2.py").read(); h,t=s.split("n1=n2=n3=0;")
h=h.replace("B=marksio.load","act[:]=True; B=marksio.load",1); sys.argv=_a; exec(h); sys.path[:0]=["/home/claude/tl/rn"]; import rawroad
RL=rawroad.Lv(rawroad.load(_a[1])); CE=np.load(_a[4]); key2=lambda x,z:np.floor(z).astype(np.int64)*100000+np.floor(x).astype(np.int64)
cel={}; 
for x,z_,lv,y in CE: cel.setdefault((int(np.floor(x)),int(np.floor(z_))),[]).append((lv,y))
off=np.zeros(len(B),bool); u=best>=0; off[u]=(np.abs(d[best[u]])>.10)
n=m=k=0; B0=B.copy(); c=B.mean(1)
for i in range(len(B)):
    e=cel.get((int(np.floor(c[i,0])),int(np.floor(c[i,2])))); ys=SM[best[i],:,1].mean() if best[i]>=0 else c[i,1]
    if e: e=[q for q in e if abs(q[1]-ys)<2.4]
    if not e and not off[i]: continue
    ref=min(e,key=lambda q:abs(q[1]-ys))[0] if e else ys+d[best[i]]
    H=RL.at(c[i,0],c[i,2]); H=H[np.abs(H-ref)<2.6] if len(H) else H
    if not len(H): k+=1; continue
    r=H[np.argmin(np.abs(H-ref))]; v=[]
    for q in range(3):
        h_=RL.at(B[i,q,0],B[i,q,2]); h_=h_[np.abs(h_-r)<.35] if len(h_) else h_; v.append(h_[np.argmin(np.abs(h_-r))] if len(h_) else r)
    B[i,:,1]=np.array(v)+.026; n+=1; m+=abs(B[i,:,1].mean()-c[i,1])>.05
print("白線",len(B),"置き直す",n,"うち 5cm 以上動く",int(m),"生の路面が無い",k)
if len(_a)>5: marksio.save(_a[1],B)
