"""交差点の線の「左・右」の名前を、実際に曲がる向きに合わせる（矢印の絵、右折の待ち方、信号の組み合わせに使うため）: python3 lab.py → g6.pkl を書き直す
   名前は OSM の道の形から付けていたので、分かれた交差点や食い違いの交差点で、実際の線と逆になっている所がある"""
from net6 import *
G=pickle.load(open("/home/claude/tl/g6.pkl","rb"))
def hd(p,end):
    q=np.asarray(p,float)[:,:2]; q=q[::-1] if end else q; s=np.r_[0,np.cumsum(np.hypot(*np.diff(q,axis=0).T))]; t=min(6,s[-1]); b=np.array([np.interp(t,s,q[:,k]) for k in(0,1)]); v=b-q[0]; v=-v if end else v; return v/(np.hypot(*v)+1e-9)
st=Counter()
for j,c in enumerate(G.Cn):
    if c["k"] not in "lr": continue
    a,b=G.L[c["a"]]["p"],G.L[c["b"]]["p"]; u=hd(a,True); v=hd(b,False); an=np.degrees(np.arctan2(u[0]*v[1]-u[1]*v[0],u@v)); d=np.asarray(b,float)[0][:2]-np.asarray(a,float)[-1][:2]; la=u[0]*d[1]-u[1]*d[0]   # 右がプラス
    k=c["k"]
    if k=="l" and (an>35 and la>-3 or la>6 and an>-20): c["k"]="r"; st["左→右"]+=1
    elif k=="r" and (an<-35 and la<3 or la<-6 and an<20): c["k"]="l"; st["右→左"]+=1
pickle.dump(G,open("/home/claude/tl/g6.pkl","wb"),4); log("曲がる向きの名前を直した",dict(st))
