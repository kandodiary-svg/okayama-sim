"""県庁通りのスクランブル交差点 (916,350) の西側: 停止位置と停止線を横断歩道の手前へ下げ、縞に重なる車線の線を消す。縞（data/markadd.json）は 1m ごとに分け、画面の路面の上の高さを持たせる: python3 scramble.py DATA SHOWN.npz MARKADD.json"""
import sys,json,numpy as np; sys.path[:0]=["/home/claude/tl/rn"]; import marksio,rawroad
D,SH,MA=sys.argv[1:4]; J=json.load(open(D+"/traffic.json")); d=4.3
if J["lanes"][34166]["sig"]["s"]>30:
    for i in(34166,34167): J["lanes"][i]["sig"]["s"]=round(J["lanes"][i]["sig"]["s"]-d,2)
    json.dump(J,open(D+"/traffic.json","w"),ensure_ascii=False,separators=(",",":"))
    A=marksio.load(D).astype(np.float64); lo=A.min(1); hi=A.max(1); z=(lo[:,2]>343)&(hi[:,2]<353); st=z&(lo[:,0]>912.3)&(hi[:,0]<913.4)&(np.ptp(A[...,2],axis=1)>4); ln=z&(lo[:,0]>908.3)&(hi[:,0]<912.8)&(np.ptp(A[...,0],axis=1)>3); A[st]+=[-d,0,-d*.036]; print("停止線",int(st.sum()),"消す線",int(ln.sum())); marksio.save(D,A[~ln])
z=np.load(SH); V=z["v"]; R=rawroad.Lv(V[(z["m"]<=3)]); K=json.load(open(MA)); n=0
for j in K["j"]:
    h0=R.at(*j["c"]); y0=float(h0[np.argmin(np.abs(h0-4.0))]) if len(h0) else 4.; o=[]
    for s in j["s"]:
        q=np.array([p[:2] for p in s]); e=[np.hypot(*(q[1]-q[0])),np.hypot(*(q[2]-q[1]))]; a=0 if e[0]>e[1] else 1; q=np.roll(q,-a,0); L=max(e); m=max(1,round(L)); H=[]
        for t in np.linspace(0,1,m+1):
            for p in(q[0]+(q[1]-q[0])*t,q[3]+(q[2]-q[3])*t):
                y=[h for w in((0,0),(.25,0),(-.25,0),(0,.25),(0,-.25)) for h in R.at(p[0]+w[0],p[1]+w[1]) if abs(h-y0)<.6]; H.append([round(float(p[0]),3),round(float(p[1]),3),round(max(y)+.03 if y else y0+.035,3)])
        for k in range(m): o.append([H[2*k],H[2*k+2],H[2*k+3],H[2*k+1]]); n+=1
    j["s"]=o
K["note"]="v139b: スクランブル交差点の横断歩道の縞（tools/pipeline/scramble_marks.py → roadnet/rn/scramble.py）。[x,z,y] の多角形。y は画面の路面の上の高さ（無い時はアプリで路面へ）"
json.dump(K,open(MA,"w"),ensure_ascii=False,separators=(",",":")); print("縞",n)
