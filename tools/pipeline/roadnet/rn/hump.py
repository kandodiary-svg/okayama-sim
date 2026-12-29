import sys,subprocess,numpy as np; sys.path[:0]=['/home/claude/tl']; import ln
A=ln.load(sys.argv[1]);B=ln.load(sys.argv[2]); P=[]
def rs(p):
    d=np.r_[0,np.cumsum(np.hypot(np.diff(p[:,0]),np.diff(p[:,2])))]; t=np.arange(0,d[-1],2.); return t,d
Q=[];R=[];cl=[]; nl=len(A['lanes'])
for i,(a,b) in enumerate(zip(A['lanes']+A['conns'],B['lanes']+B['conns'])):
    if len(a['p'])<2: continue
    t,d=rs(a['p']); f=lambda p:np.stack([np.interp(t,d,p[:,k]) for k in range(3)],1); Q.append(f(a['p'])); R.append(f(b['p'])); cl.append(np.full(len(t),0 if i<nl and a['c'] in 'tps' else 1))
Q=np.vstack(Q);R=np.vstack(R);cl=np.concatenate(cl); Q.tofile('/tmp/w/r39/qa.f64'); R.tofile('/tmp/w/r39/qb.f64'); 
ps=[subprocess.Popen(['node','/tmp/w/r39/h2.cjs',root,'/tmp/w/r39/q%s.f64'%n,'/tmp/w/r39/h%s'%n],stdout=subprocess.DEVNULL) for n,root in(('a','/home/claude/old_wt'),('b','/home/claude/rl10'))]; [p.wait() for p in ps]
ha,hb=[np.fromfile('/tmp/w/r39/h%s'%n,'<f4').reshape(-1,4)[:,0] for n in 'ab']; ea=ha-Q[:,1]; eb=hb-R[:,1]
for T in(.15,.25,.4,.7): print('車線より高い >',T,'前',int((ea>T).sum()),'後',int((eb>T).sum()),'| 低い 前',int((ea<-T).sum()),'後',int((eb<-T).sum()))
w=(np.abs(eb)>.25)&(np.abs(eb)>np.abs(ea)+.15); k=np.unique((R[w][:,[0,2]]//8).astype(int),axis=0); print('悪くなった点',int(w.sum()),'大通り',int((w&(cl==0)).sum()),'8m 升',len(k)); o=np.nonzero(w)[0]; o=o[np.argsort(-np.abs(eb[o]))][:12]; print([(round(float(R[i,0])),round(float(R[i,2])),round(float(ea[i]),2),round(float(eb[i]),2)) for i in o])
