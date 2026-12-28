import json,numpy as np
G='/tmp/w/pf'; g=json.load(open(G+"/g.json")); nx,nz=g["nx"],g["nz"]; h=np.fromfile(G+"/g.f32","f4").reshape(nz,nx); sel=np.load(G+"/sel.npy"); L=[np.array(l).reshape(-1,6)/100 for l in json.load(open(G+"/quayl.json"))["l"]]
def gat(x,z,A):
    fx=(x-g["x0"])/4;fz=(z-g["z0"])/4;i=np.floor(fx).astype(int);j=np.floor(fz).astype(int);tx=fx-i;tz=fz-j;a,b,c,d=A[j,i],A[j,i+1],A[j+1,i],A[j+1,i+1]; return np.where(tx+tz<=1,a+(b-a)*tx+(c-a)*tz,d+(c-d)*(1-tx)+(b-d)*(1-tz))
A=np.vstack(L); C=A[:,[0,2]]
# 線から 9m 以内の点だけ
K={(int(x//8),int(z//8)) for x,z in C}; s2=[(j,i) for j,i in sel if any((int((i*4+g["x0"])//8)+a,int((j*4+g["z0"])//8)+b) in K for a in(-1,0,1) for b in(-1,0,1))]; s2=np.array(s2)
d=np.array([np.hypot(C[:,0]-(i*4+g["x0"]),C[:,1]-(j*4+g["z0"])).min() for j,i in s2]); s2=s2[d<7]; print('nodes',len(s2)); np.save(G+'/sel2.npy',s2)
D=json.load(open(G+'/quay.json'))["d"]; val=dict(zip(D[::2],D[1::2])); RD=np.fromfile(G+"/gRD.u8","u1").reshape(nz,nx); WW=np.fromfile(G+"/gW.u8","u1").reshape(nz,nx); h2=h.copy()
for j,i in s2: h2[j,i]=val[j*nx+i]/100-(.35 if RD[j,i] else .12)-(.25 if WW[j,i] else 0)
for W in(4.,5.2,6.):
    for nm,H in(('before',h),('after',h2)):
        e=[]
        for o in np.arange(.5,W,.5): y=A[:,1]-.03+(A[:,5]-.6-A[:,1])*o/W; e.append(gat(A[:,0]+A[:,3]*o,A[:,2]+A[:,4]*o,H)-np.maximum(y,A[:,5]))
        e=np.array(e); print(W,nm,'poke>5cm frac',(e.max(0)>.05).mean().round(3),'>.3',(e.max(0)>.3).mean().round(3),'>1',(e.max(0)>1).mean().round(3))
# 外側の高い点も下げる
wl=np.fromfile(G+"/gwl.i16","<i2").reshape(nz,nx); low=(wl>-32768)&(h<wl/100-.1); cov=np.fromfile(G+"/cov.u8","u1").reshape(nz*4,nx*4); ex={}
for a in L:
    for x,y,zz,ux,uz,w in a:
        for j in range(int((zz-7-g["z0"])//4),int((zz+7-g["z0"])//4)+1):
            for i in range(int((x-7-g["x0"])//4),int((x+7-g["x0"])//4)+1):
                if h[j,i]<w+.5 or (j,i) in ex: continue
                dx=i*4+g["x0"]-x; dz=j*4+g["z0"]-zz; o=dx*ux+dz*uz; t=dx*uz-dz*ux
                if abs(t)>1.2 or not(-.4<o<6.5): continue
                s=cov[j*4-1:j*4+2,i*4-1:i*4+2]
                if o>1.0 and s.any(): continue
                b=[h[j+u,i+v] for u in(-1,0,1) for v in(-1,0,1) if low[j+u,i+v]]
                ex[(j,i)]=min(b) if b else w-.6
print('外側で下げる点',len(ex)); 
for (j,i),v in ex.items(): h2[j,i]=min(h2[j,i],v)
W=5.2; e=[]
for o in np.arange(.5,W,.5): y=A[:,1]-.03+(A[:,5]-.6-A[:,1])*o/W; e.append(gat(A[:,0]+A[:,3]*o,A[:,2]+A[:,4]*o,h2)-np.maximum(y,A[:,5]))
e=np.array(e); print('最後 poke>5cm',(e.max(0)>.05).mean().round(3),'>.3',(e.max(0)>.3).mean().round(3),'>1',(e.max(0)>1).mean().round(3)); q=e.max(0); k=np.argsort(-q)[:15]; print([(A[i,[0,2]].round().tolist(),round(q[i],1),(e[:,i].argmax()+1)*.5) for i in k])
P=[(int(j*nx+i),int(round((h2[j,i]+(.35 if RD[j,i] else .12)+(.25 if WW[j,i] else 0))*100))) for j,i in sorted(set(map(tuple,s2.tolist()))|set(ex))]
json.dump({"note":"護岸の斜面（quay_line.json）の所で、下から突き出る 4m 升の地面の点を川底まで下げる（rn/quay.py・quayline.py。gen_ground_clamp.cjs が ground_clamp_v1.json へ入れる）。[升の番号, 高さ cm] の並び","d":[v for p in P for v in p]},open(G+"/quay_ground.json","w"),ensure_ascii=False,separators=(",",":")); print(len(P))
