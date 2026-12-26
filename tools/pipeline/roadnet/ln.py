import json,sys,numpy as np,base64,zlib
def load(D):
    T=json.load(open(D+"/traffic.json")); N=T["pts"]["n"]; r=np.frombuffer(zlib.decompress(base64.b64decode(open(D+"/traffic_pts.txt").read())),np.uint8).reshape(3,4,N); v=np.zeros((3,N),np.uint32)
    for c in range(3):
        for s in range(4): v[c]|=r[c,s].astype(np.uint32)<<(8*s)
    d=v.view(np.int32).T.astype(np.int64)
    for l in T["lanes"]+T["conns"]: l["p"]=np.cumsum(d[l["o"]:l["o"]+l["m"]],0)/100
    return T
if __name__=="__main__":
    T=load(sys.argv[1]); L=T["lanes"]; C=T["conns"]; n=len(L); out={}
    for i,c in enumerate(C): out.setdefault(c["a"],[]).append(i)
    for a in sys.argv[2:]:
        a=int(a)
        if a<n: l=L[a]; print("L",a,{k:v for k,v in l.items() if k not in("p","o")},"start",l["p"][0].round(1),"end",l["p"][-1].round(1)); [print("     →",n+i,C[i]["k"],C[i]["b"],C[i].get("w"),C[i].get("mg"),L[C[i]["b"]].get("na")) for i in out.get(a,[])]
        else: c=C[a-n]; print("C",a,{k:v for k,v in c.items() if k not in("p","o")},c["p"][0].round(1),c["p"][-1].round(1))
