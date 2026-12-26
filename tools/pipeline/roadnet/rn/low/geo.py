import sys,numpy as np,pickle; sys.path[:0]=['/home/claude/tl']; import ln
from grid import pairs
def seglen(p): return np.r_[0,np.cumsum(np.hypot(*np.diff(p[:,[0,2]],axis=0).T))]
for w,D in(('old','/tmp/live/data'),('new','/home/claude/tl/nd_40')):
    T=ln.load(D);L=T['lanes'];C=T['conns'];n=len(L);print('==',w,n,len(C),'na lanes',sum('na' in l for l in L),'na conns',sum('na' in c for c in C))
    # trunk wiggle: lateral dev from chord over 40m windows with sign change; heading reversal
    for cls in 'tps':
        tot=0;wig=0;kinks=0;ex=[]
        for i,l in enumerate(L):
            if l['c']!=cls: continue
            p=l['p'][:,[0,2]];s=seglen(l['p']);tot+=s[-1]
            if s[-1]<15: continue
            q=np.arange(0,s[-1],2.);x=np.c_[np.interp(q,s,p[:,0]),np.interp(q,s,p[:,1])]
            h=np.unwrap(np.arctan2(*np.diff(x,axis=0).T[::-1]))
            # s-wiggle: within 30 m heading goes +3deg then -3deg
            k=15; m=0
            for j in range(0,max(1,len(h)-k),5):
                y=h[j:j+k]-h[j]; d=np.degrees(y); 
                if min(d.max()-d[0],d.max()-d[-1])>3 or min(d[0]-d.min(),d[-1]-d.min())>3: m+=1
            if m: wig+=1; ex.append((m,i,l['p'][len(p)//2][[0,2]].round().tolist()))
            dd=np.degrees(np.abs(np.diff(h))); kinks+=(dd>8).sum()
        ex.sort(key=lambda t:-t[0]);print(cls,'km',round(tot/1000,1),'wiggle lanes',wig,'kinks>8deg/2m',kinks,ex[:6])
    # conn straight: lateral offset & heading
    H=lambda p,e:(p[-1]-p[-min(4,len(p))] if e else p[min(3,len(p)-1)]-p[0])[[0,2]]
    lat=[];hj=[];gap=[];sh=[];bad=[]
    for ci,c in enumerate(C):
        a,b=L[c['a']],L[c['b']]
        g=max(np.hypot(*(c['p'][0]-a['p'][-1])[[0,2]]),np.hypot(*(c['p'][-1]-b['p'][0])[[0,2]]));gap.append(g)
        u=H(a['p'],1);v=H(c['p'],0);u2=H(c['p'],1);v2=H(b['p'],0)
        f=lambda u,v:abs(np.degrees(np.arctan2(u[0]*v[1]-u[1]*v[0],u@v)))
        k=max(f(u,v),f(u2,v2));hj.append(k)
        if a['c'] in'tp' and b['c'] in 'tp' and c['k']=='s':
            u=u/(np.hypot(*u)or 1);d=(b['p'][0]-a['p'][-1])[[0,2]];lt=abs(u[0]*d[1]-u[1]*d[0]);fw=u@d;ang=f(u,v2);lat.append((lt,fw,ang,ci))
            if lt>1.5 and ang<8 and lt/max(fw,1)>.08 and 'na' not in c: bad.append((round(lt,1),round(fw,1),ci,c['a'],c['b'],c['p'][0][[0,2]].round().tolist()))
    gap=np.array(gap);hj=np.array(hj);print('gap>.5',(gap>.5).sum(),'headjump>10',(hj>10).sum(),'>20',(hj>20).sum(),'straight tp conns',len(lat),'shifted',len(bad)); bad.sort(key=lambda t:-t[0]);print(bad[:10])
    # opposing overlap: sample lanes 3 m, find other lane points within 1.6m lateral, opposite dir, dy<2.5
    P=[];Dv=[];I=[]
    for i,l in enumerate(L):
        s=seglen(l['p']);q=np.arange(1,max(s[-1]-1,1.01),3.);X=np.c_[[np.interp(q,s,l['p'][:,j]) for j in range(3)]].T;t=np.c_[np.interp(q+1,s,l['p'][:,0])-np.interp(q-1,s,l['p'][:,0]),np.interp(q+1,s,l['p'][:,2])-np.interp(q-1,s,l['p'][:,2])];t/=np.maximum(np.hypot(*t.T),1e-9)[:,None]
        P.append(X);Dv.append(t);I.append(np.full(len(q),i))
    P=np.vstack(P);Dv=np.vstack(Dv);I=np.concatenate(I);cl=np.array([l['c'] for l in L]);na=np.array(['na' in l for l in L])
    pr=pairs(P[:,[0,2]],2.6);a,b=pr.T;ok=(np.abs(P[a,1]-P[b,1])<2.)&(I[a]!=I[b]);a,b=a[ok],b[ok]
    dot=(Dv[a]*Dv[b]).sum(1);dx=P[b][:,[0,2]]-P[a][:,[0,2]];lt=np.abs(Dv[a,0]*dx[:,1]-Dv[a,1]*dx[:,0]);lon=np.abs((Dv[a]*dx).sum(1))
    for nm,g in(('opp<2.0',(dot<-.9)&(lt<2.0)&(lon<1.6)),('same<2.0',(dot>.95)&(lt<2.0)&(lon<1.6)),('opp<2.0 tps',(dot<-.9)&(lt<2.0)&(lon<1.6)&np.isin(cl[I[a]],list('tps'))&np.isin(cl[I[b]],list('tps')))):
        g2=g&~na[I[a]]&~na[I[b]];print(nm,g.sum(),'AI only',g2.sum(),[ (I[a[j]],I[b[j]],P[a[j]][[0,2]].round().tolist()) for j in np.nonzero(g2)[0][::max(1,g2.sum()//5)][:6]])
