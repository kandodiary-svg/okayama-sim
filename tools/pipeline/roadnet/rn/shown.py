"""rn/dump.js の出力（画面に出る形の路面・白線）を、nosurf.py などが読む npz にする: python3 shown.py IN.f32 OUT.npz（m: 0-3 路面 5 穴埋め→0 10 白線→4）"""
import sys,numpy as np
a=np.fromfile(sys.argv[1],np.float32).reshape(-1,10); m=a[:,9].astype(np.uint8); m=np.where(m==5,0,np.where(m==10,4,np.where(m==4,3,m))).astype(np.uint8); v=a[:,:9].reshape(-1,3,3); f=v[...,[0,2]]; ar=np.abs((f[:,1,0]-f[:,0,0])*(f[:,2,1]-f[:,0,1])-(f[:,1,1]-f[:,0,1])*(f[:,2,0]-f[:,0,0]))/2; k=ar>1e-5; np.savez(sys.argv[2],v=v[k],m=m[k],c=np.zeros((int(k.sum()),3),np.uint8),k=a[:,9].astype(np.uint8)[k]); print(np.bincount(m[k]))
