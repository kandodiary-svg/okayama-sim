"""Repackage the already-published Shinkansen alignment for station-start walking."""
import json, sys
from pathlib import Path
import numpy as np
root,out=map(Path,sys.argv[1:3])
A=next(l for l in json.loads((root/'jr.json').read_text())['lines'] if l['key']=='shinkansen' and l['ti']==0)
B={l['key']:l for l in json.loads((root/'jr_shinkansen_extension.json').read_text())['branches']}
c=np.asarray(A['p']).reshape((-1,3))
def dec(b,k):return np.cumsum(b[k])/10
def lane(b,d):
 o=b['lanes'][d]
 return np.column_stack([dec(o,p) for p in 'xyz']),dec(o,'s'),o['stations']
w,ws,wst=lane(B['hw'],1);e,es,est=lane(B['he'],0)
def at(co,a,s):return np.array([np.interp(s,a,co[:,j]) for j in range(3)])
def near(co,p):return int(np.argmin(np.linalg.norm(co[:,[0,2]]-p[[0,2]],axis=1)))
j=B['he']['join']; s0=near(c,w[0]); s1=near(c,at(e,es,j))
if not s0<s1 or any(np.linalg.norm(c[i]-q)>25 for i,q in [(s0,w[0]),(s1,at(e,es,j))]):raise ValueError('unexpected legacy seam')
ew=at(e,es,j); slack=np.maximum(0,1-(es-j)/300); slack[es<j]=0
e=e+(c[s1]-ew)*(slack**2)[:,None]
w=w+(c[s0]-w[0])*(np.maximum(0,1-ws/300)**2)[:,None]
raw=np.concatenate([w[:0:-1],c[s0:s1+1],e[es>j]])
def arc(a):return np.r_[0,np.cumsum(np.linalg.norm(np.diff(a[:,[0,2]],axis=0),axis=1))]
a=arc(raw); g=np.unique(np.r_[np.arange(0,a[-1],10),a[-1]])
st={}
for nm,co,ar,stations in [('hw',w,ws,wst),('he',e,es,est)]:
 for q in stations:
  if nm=='he' and q['s']<j:continue
  p=at(co,ar,q['s']); st[q['name']]=round(float(a[near(raw,p)]),1)
for q in A['stops']:
 p=c[round(q['s']/2)];st[q['name']]=round(float(a[near(raw,p)]),1)
assert list(sorted(st,key=st.get))==['広島','東広島','三原','新尾道','福山','新倉敷','岡山','相生','姫路','西明石','新神戸']
p=np.column_stack([np.interp(g,a,raw[:,j]) for j in range(3)])
enc=lambda v:np.diff(np.r_[0,np.rint(v*10).astype(int)]).tolist()
assert np.max(np.linalg.norm(np.diff(p[:,[0,2]],axis=0),axis=1))<=10.001
out.write_text(json.dumps({'s':enc(g),'x':enc(p[:,0]),'y':enc(p[:,1]),'z':enc(p[:,2]),'stations':sorted(st.items(),key=lambda q:q[1])},ensure_ascii=False,separators=(',',':'))+'\n')
