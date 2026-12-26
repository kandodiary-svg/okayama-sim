from lib import *
import zlib,base64
sc=json.load(open(DN+'/scene.json')); s=sc['drive'];sg=sc['ground']
rd=lambda f: np.frombuffer(zlib.decompress(base64.b64decode(open(DN+'/'+f).read().strip())),np.uint8)
g=rd('geo_ground.txt'); N=sg['nx']*sg['nz']; e=(g[:N].astype(np.uint16)|(g[N:2*N].astype(np.uint16)<<8)).view(np.int16).reshape(sg['nz'],sg['nx'])
gH=np.cumsum(np.cumsum(e.astype(np.int64),0),1).astype(np.int16).astype(np.int64)
raw=rd('geo_drive.txt'); n=s['nx']*s['nz']; dl=(raw[:n].astype(np.uint16)|(raw[n:2*n].astype(np.uint16)<<8)).view(np.int16).reshape(s['nz'],s['nx']).astype(np.int64)
f=2*np.arange(s['nx'])+1; i0=np.minimum(f>>2,sg['nx']-2); a=np.minimum(f-4*i0,4); f=2*np.arange(s['nz'])+1; j0=np.minimum(f>>2,sg['nz']-2); b=np.minimum(f-4*j0,4)[:,None]
P=(gH[j0][:,i0]*(4-a)+gH[j0][:,i0+1]*a)*(4-b)+(gH[j0+1][:,i0]*(4-a)+gH[j0+1][:,i0+1]*a)*b
H=(dl+np.floor_divide(P+8,16)-12)/100.; K=raw[2*n:3*n].reshape(s['nz'],s['nx']).copy(); lc=np.cumsum(json.load(open(DN+'/lanecut.json'))['d']); Kf=K.reshape(-1); Kf[lc[Kf[lc]==2]]=1
B=raw[n*3:n*3+s['brow']*s['bnz']]; o=n*3+s['brow']*s['bnz']; up=np.zeros(n,bool); U=np.frombuffer(raw[o:o+s['up']*4].tobytes(),'<i4'); up[U]=True
up=up.reshape(s['nz'],s['nx'])
def ix(x,z,st,nx,nz): return np.clip(((x-s['x0'])/st).astype(int),0,nx-1),np.clip(((z-s['z0'])/st).astype(int),0,nz-1)
def hk(x,z): i,j=ix(np.asarray(x),np.asarray(z),s['step'],s['nx'],s['nz']); return H[j,i],K[j,i],up[j,i]
def block(x,z): i,j=ix(np.asarray(x),np.asarray(z),s['bstep'],s['bnx'],s['bnz']); return (B[j*s['brow']+(i>>3)]>>(7-(i&7)))&1
