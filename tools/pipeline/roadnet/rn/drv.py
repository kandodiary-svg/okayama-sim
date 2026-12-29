"""画面で車が乗る高さ（走行格子）。D=Drv(REPO/data, ND); D.at(x,z,y)"""
import json,zlib,base64,numpy as np
class Drv:
    def __init__(s,RD,ND):
        J=json.load(open(RD+"/scene.json")); sg=J["ground"]; q=J["drive"]; s.q=q; nx,nz=q["nx"],q["nz"]; n=nx*nz; rd=lambda f: np.frombuffer(zlib.decompress(base64.b64decode(open(RD+"/"+f).read().strip())),np.uint8)
        gg=rd("geo_ground.txt"); N=sg["nx"]*sg["nz"]; e=(gg[:N].astype(np.uint16)|(gg[N:2*N].astype(np.uint16)<<8)).view(np.int16).reshape(sg["nz"],sg["nx"]); gH=np.cumsum(np.cumsum(e.astype(np.int64),0),1).astype(np.int16).astype(np.int64)
        raw=rd("geo_drive.txt"); de=(raw[:n].astype(np.uint16)|(raw[n:2*n].astype(np.uint16)<<8)).view(np.int16).reshape(nz,nx).astype(np.int64); f=2*np.arange(nx)+1; i0=np.minimum(f>>2,sg["nx"]-2); a=np.minimum(f-4*i0,4); f=2*np.arange(nz)+1; j0=np.minimum(f>>2,sg["nz"]-2); b=np.minimum(f-4*j0,4)[:,None]
        G=(gH[j0][:,i0]*(4-a)+gH[j0][:,i0+1]*a)*(4-b)+(gH[j0+1][:,i0]*(4-a)+gH[j0+1][:,i0+1]*a)*b; H=((de+np.floor_divide(G+8,16)-12)/100.).reshape(-1).copy(); s.K=raw[2*n:3*n].reshape(nz,nx)
        o=n*3+q["brow"]*q["bnz"]; UI=np.frombuffer(raw[o:o+q["up"]*4].tobytes(),"<i4"); UH=np.frombuffer(raw[o+4*q["up"]:o+6*q["up"]].tobytes(),"<i2")/100.; UP=dict(zip(UI.tolist(),UH.tolist())); LC=json.load(open(ND+"/lanecut.json")); dec=lambda l: zip(np.cumsum(l[0::2]).tolist(),l[1::2])
        for k,h in dec(LC["lo"]): H[k]=h/100
        for k,h in dec(LC["up"]): UP[k]=h/100
        for k,h in dec(LC.get("dh",[])): H[k]+=h/100
        for k,h in dec(LC.get("uh",[])):
            if k in UP: UP[k]+=h/100
        s.H=H.reshape(nz,nx); U=np.full(n,np.nan); U[list(UP)]=list(UP.values()); s.U=U.reshape(nz,nx); s.UP=UP
    def at(s,x,z,y):
        q=s.q; fx=(x-q["x0"])/q["step"]-.5; fz=(z-q["z0"])/q["step"]-.5; i=np.clip(np.floor(fx).astype(int),0,q["nx"]-2); j=np.clip(np.floor(fz).astype(int),0,q["nz"]-2); tx=np.clip(fx-i,0,1); tz=np.clip(fz-j,0,1)
        def h(jj,ii): b=s.H[jj,ii]; u=s.U[jj,ii]; return np.where(np.isfinite(u)&(np.abs(y-np.nan_to_num(u))<np.abs(y-b)),u,b)
        return (h(j,i)*(1-tx)+h(j,i+1)*tx)*(1-tz)+(h(j+1,i)*(1-tx)+h(j+1,i+1)*tx)*tz
