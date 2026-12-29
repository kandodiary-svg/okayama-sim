"""張り直した面どうしが、となりの升で高さの違うまま向き合う所（向かい合う車線の間の低い崖）に、たての板を立ててすき間をふさぐ: python3 riser.py ND REPAVE.npz [fix]"""
import sys,numpy as np; sys.path[:0]=["/home/claude/tl","/home/claude/tl/rn","/home/claude/rl10/tools/pipeline"]; import rfpack
ND,RP=sys.argv[1:3]; r=np.load(RP); C=r["cells"].astype(int); F=r["F"]; D={}; J=rfpack.load(ND); n=0
for i,(a,b) in enumerate(C.tolist()): D.setdefault((a,b),[]).append(i)
def put(c):
    tx,tz=int(c[0][0]//800),int(c[0][2]//800); e=[(int(round((x-tx*800-400)*100)),int(round(y*1000)),int(round((z-tz*800-400)*100))) for x,y,z in c]; J["kq"].setdefault("road@%d_%d"%(tx,tz),[]).extend(list(e[0])+[v-w for s in e[1:] for v,w in zip(s,e[0])])
for i,(a,b) in enumerate(C.tolist()):
    for dx,dz,(p,q),(u,v) in((1,0,(1,2),(0,3)),(0,1,(3,2),(0,1))):
        for j in D.get((a+dx,b+dz),()):
            y0,y1,w0,w1=float(F[i][p]),float(F[i][q]),float(F[j][u]),float(F[j][v]); m=max(abs(y0-w0),abs(y1-w1))
            if not .06<m<1.7: continue
            P=[(a+1.,b+0.),(a+1.,b+1.)] if dx else [(a+0.,b+1.),(a+1.,b+1.)]; c=[(P[0][0],y0,P[0][1]),(P[1][0],y1,P[1][1]),(P[1][0],w1,P[1][1]),(P[0][0],w0,P[0][1])]; put(c); put(c[::-1]); n+=1
print("たての板",n)
if "fix" in sys.argv: rfpack.save(ND,J)
