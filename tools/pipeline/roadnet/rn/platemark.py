"""歩道・護岸の板（quay.json の p）が白線の上にかぶる所で、板の道側の端を白線の手前まで引っこめる: python3 platemark.py ND SHOWN.npz [fix]"""
import sys,json,numpy as np
ND,S=sys.argv[1:3]; Q=json.load(open(ND+"/quay.json")); z=np.load(S); V=z["v"].reshape(-1,3,3)[z["m"]==4].astype(float); W=np.array([[1,0,0],[0,1,0],[0,0,1],[.5,.5,0],[0,.5,.5],[.5,0,.5],[1/3]*3]); P=np.einsum("ij,njk->nik",W,V).reshape(-1,3); g=lambda x,y:np.floor(x/4).astype(np.int64)*100003+np.floor(y/4).astype(np.int64); k=g(P[:,0],P[:,2]); o=np.argsort(k,kind="stable"); k=k[o]; P=P[o]; n=0; ex=[]
for l in Q["p"]:
    a=np.array(l,float).reshape(-1,5)/100; ch=False
    for i in range(len(a)):
        A,B=a[i,:2].copy(),a[i,2:4].copy(); d=B-A; L=np.hypot(*d)
        if L<.05: continue
        d/=L; c=(A+B)/2; q=[P[np.searchsorted(k,u):np.searchsorted(k,u,"right")] for u in {int(g(np.array(c[0]+s*4),np.array(c[1]+t*4))) for s in(-1,0,1) for t in(-1,0,1)}]; q=np.concatenate(q)
        if not len(q): continue
        w=max(.4,min(np.hypot(*(a[min(i+1,len(a)-1),:2]-A)),2.)+.1); r=q[:,[0,2]]-A; f=r@d; e=np.abs(r@np.array([-d[1],d[0]])); m=(e<w)&(f>-.05)&(f<L+.05)&(q[:,1]<a[i,4]+.03)&(q[:,1]>a[i,4]-.6)
        if not m.any(): continue
        f=f[m]; n+=1; ex.append((round(c[0]),round(c[1])))
        if f.min()+.0<L-f.max(): A=A+d*min(f.max()+.12,L-.02)     # 白線は A 側
        else: B=A+d*max(f.min()-.12,.02)
        a[i,:2]=A; a[i,2:4]=B; ch=True
    if ch: l[:]=[int(round(v*100)) for v in a.ravel()]
print("引っこめた断面",n,ex[::max(1,len(ex)//12)])
if "fix" in sys.argv: json.dump(Q,open(ND+"/quay.json","w"),ensure_ascii=False,separators=(",",":"))
