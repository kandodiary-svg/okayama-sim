from net5 import *; import wave
def L_(f): G=pickle.load(open(f,"rb")); lanes_of(G); R,_=wave.run_(G); m=defaultdict(float); P={}
def get(f):
    G=pickle.load(open(f,"rb")); lanes_of(G); R,_=wave.run_(G); m=defaultdict(float); P={}
    for r in R: m[r[1]]+=r[0]; P.setdefault(r[1],r[3])
    return m,P
a,pa=get("/home/claude/tl/g4.pkl"); b,pb=get("/home/claude/tl/g4n.pkl")
D=sorted(((b[d]-a[d],d) for d in set(a)|set(b)),reverse=True); print("sum",sum(a.values()),sum(b.values()),"worse>1",sum(x>1 for x,_ in D),"better>1",sum(x<-1 for x,_ in D))
S=[(pb.get(d) or pa[d]) for x,d in D if x>1]; json.dump(S,open("/tmp/worse.json","w")); [print(round(x,1),d,round(a[d],1),(pb.get(d) or pa[d])) for x,d in D[:20]]
