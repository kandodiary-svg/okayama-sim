import sys,json,os,numpy as np,zlib,base64; sys.path[:0]=['/home/claude/tl']
import ln
G=json.load(open('/home/claude/okayama-sim/data/scene.json'))['drive']; b=zlib.decompress(base64.b64decode(open('/home/claude/okayama-sim/data/geo_drive.txt').read())); n=G['nx']*G['nz']; bits=np.frombuffer(b[3*n:3*n+G['brow']*G['bnz']],np.uint8).reshape(G['bnz'],G['brow'])
def B(x,z):
    i=np.floor(x-G['x0']).astype(int);j=np.floor(z-G['z0']).astype(int); ok=(i>=0)&(j>=0)&(i<G['bnx'])&(j<G['bnz']); r=np.zeros(len(x),bool); r[ok]=(bits[j[ok],i[ok]>>3]>>(7-(i[ok]&7)))&1; return r
def samp(p,st=0.5):
    l=np.r_[0,np.cumsum(np.hypot(*np.diff(p[:,[0,2]],axis=0).T))]; s=np.arange(0,l[-1]+.01,st); return np.c_[np.interp(s,l,p[:,0]),np.interp(s,l,p[:,2])]
if __name__=="__main__":
    for D in sys.argv[1:]:
        T=ln.load(D); 
        for nm in('lanes','conns'):
            E=T[nm]; q=[samp(e['p']) for e in E]; id=np.repeat(np.arange(len(q)),[len(a) for a in q]); q=np.concatenate(q); m=B(q[:,0],q[:,1]); c=np.bincount(id[m],minlength=len(E))*.5
            print(D[-12:],nm,'>=2m',(c>=2).sum(),'>=4m',(c>=4).sum(),'na内',sum(1 for i in np.nonzero(c>=2)[0] if E[i].get('na')))
            if nm=='lanes': print(np.bincount([['t','p','s','u','r'].index(E[i]['c']) if E[i]['c'] in 'tpsur' else 5 for i in np.nonzero(c>=2)[0]]))
            np.save('/tmp/bl_%s_%s.npy'%(D.strip('/').replace('/','_'),nm),c)
