import sys,numpy as np
z=np.load('/tmp/me/%s.npz'%sys.argv[1]); t=np.fromfile('/tmp/w/pf/tag_%s.bin'%sys.argv[1],np.uint8); K=z['k']; m=z['m'].copy(); a=np.isin(K,(2,3)); print(len(t),np.bincount(t),len(K),'tail',np.bincount(K[-len(t):]))
n=len(t); q=m[-n:]; q[t==0]=0; q[t==1]=1; np.savez('/tmp/w/tg_%s.npz'%sys.argv[1],v=z['v'],m=m)
