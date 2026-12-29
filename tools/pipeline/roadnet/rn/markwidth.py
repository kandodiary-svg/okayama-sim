"""白線（幅 15cm の線）を 5cm おきに横に切り、細くなる・太くなる・2 本に割れる所を数える: python3 markwidth.py DATA [一覧.json]
線の三角形すべてについて、真ん中と両端の近くで横に切る（近くの三角形の重なりを合わせた幅）"""
import sys,json,numpy as np; sys.path[:0]=["/home/claude/tl","/home/claude/tl/rn"]; import marksio
def prep(B):
    E=B[:,(1,2,0)][:,:,[0,2]]-B[:,:,[0,2]]; L=np.hypot(E[...,0],E[...,1]); r=np.arange(len(B)); j=L.argmax(1); d=E[r,j]/np.maximum(L[r,j],1e-9)[:,None]; w=np.abs(E[:,0,0]*E[:,1,1]-E[:,0,1]*E[:,1,0])/np.maximum(L.max(1),1e-9); return L,j,d,w
def cut(B,X,U,H=.5):
    """点 X を通り U に直角な線分（±H）と三角形の交わり → 点ごとの (v0,v1) の並び"""
    G=1.5; lo=np.floor(B[:,:,[0,2]].min(1)/G).astype(int); hi=np.floor(B[:,:,[0,2]].max(1)/G).astype(int); n=(hi-lo+1); K=[];T=[]
    for a in range(n[:,0].max()):
        for b in range(n[:,1].max()):
            m=np.nonzero((n[:,0]>a)&(n[:,1]>b))[0]; K.append((lo[m,0]+a).astype(np.int64)*100003+lo[m,1]+b); T.append(m)
    K=np.concatenate(K); T=np.concatenate(T); o=np.argsort(K,kind="stable"); K=K[o]; T=T[o]; k=np.floor(X[:,0]/G).astype(np.int64)*100003+np.floor(X[:,1]/G).astype(np.int64); i=np.searchsorted(K,k); e=np.searchsorted(K,k,"right"); I=[];V0=[];V1=[];TT=[]; N=np.stack([-U[:,1],U[:,0]],1)
    for s in range(int((e-i).max())):
        x=np.nonzero(i+s<e)[0]; t=T[i[x]+s]; p=B[t][:,:,[0,2]]-X[x][:,None]; u=(p*U[x][:,None]).sum(2); v=(p*N[x][:,None]).sum(2); a=np.full(len(x),9e9); b=np.full(len(x),-9e9)
        for q in range(3):
            q2=(q+1)%3; c=(u[:,q]>0)!=(u[:,q2]>0); f=u[:,q]/np.where(c,u[:,q]-u[:,q2],1); y=v[:,q]+(v[:,q2]-v[:,q])*f; a[c]=np.minimum(a[c],y[c]); b[c]=np.maximum(b[c],y[c])
        g=(b>a+1e-4)&(a<H)&(b>-H); I.append(x[g]);V0.append(a[g]);V1.append(b[g]);TT.append(t[g])
    I,V0,V1,TT=map(np.concatenate,(I,V0,V1,TT)); o=np.lexsort((V0,I)); return I[o],V0[o],V1[o],TT[o]
def profile(B,X,U):
    """点ごとに、0 を含む（いちばん近い）ひと続きの幅と、すぐ横（10cm 以内）にある別の切れ端"""
    I,a,b,T_=cut(B,X,U); n=len(X); W=np.zeros(n); C=np.zeros(n); Sx=np.zeros(n,bool); tw=prep(B)[3][T_]; MX=np.zeros(n); st=np.searchsorted(I,np.arange(n+1))
    for x in range(n):
        s,e=st[x],st[x+1]
        if s==e: continue
        m=[]; 
        for q in range(s,e):
            if m and a[q]<=m[-1][1]+.008: m[-1][1]=max(m[-1][1],b[q]); m[-1][2]=max(m[-1][2],tw[q])
            else: m.append([a[q],b[q],tw[q]])
        k=min(range(len(m)),key=lambda q:max(m[q][0],-m[q][1],0)); W[x]=m[k][1]-m[k][0]; C[x]=(m[k][0]+m[k][1])/2; MX[x]=m[k][2]; Sx[x]=any(q!=k and max(m[q][0]-m[k][1],m[k][0]-m[q][1])<.1 and min(m[q][1]-m[q][0],W[x])<.11 for q in range(len(m)))
    return W,C,Sx,MX
def pts(B):
    L,j,d,w=prep(B); t=np.nonzero((w>.03)&(w<.2)&(L.max(1)>.5)&(np.sort(L,1)[:,0]<.25))[0]; r=B[t,j[t]][:,[0,2]]; l=L[t,j[t]]; c=B[t].mean(1)[:,[0,2]]; X=[];U=[]
    for f in(.12,.5,.88): 
        p=r+d[t]*(l*f)[:,None]; X.append(p+(c-p)*.12); U.append(d[t])
    return t,np.concatenate(X),np.concatenate(U)
if __name__=="__main__":
    D=sys.argv[1]; B=marksio.load(D); t,X,U=pts(B); W,C,S,MX=profile(B,X,U); print(D,"切った点",len(X),"幅",np.histogram(W,bins=[0,.03,.06,.09,.11,.13,.17,.19,.22,.3,.6])[0],"横に切れ端",int(S.sum())); bad=(W<.11)|((W>MX+.03)&(W<.34))|S; n=len(t); bt=bad[:n]|bad[n:2*n]|bad[2*n:]; k=np.round(B[t[bt]].mean(1)[:,[0,2]]/4).astype(int); print("おかしな所（4m の升）",len(np.unique(k,axis=0)),"線の三角形",n,"うち",int(bt.sum()))
    if len(sys.argv)>2: json.dump(X[bad].round(2).tolist(),open(sys.argv[2],"w"))
