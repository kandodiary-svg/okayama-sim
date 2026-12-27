from clean import *
G=pickle.load(open("/home/claude/tl/g6s.pkl","rb")); uncrossL(G); R=crossLL(G); from collections import Counter
print(Counter((G.E[G.L[i]["d"]>>1]["rank"],G.E[G.L[j]["d"]>>1]["rank"]) for i,j in R)); print([(q.round().tolist(),G.L[i]["d"],G.L[j]["d"]) for (i,j),q in list(R.items())[::6]][:30])
