from net5 import *
G=pickle.load(open("/home/claude/tl/g4n.pkl","rb"))
for d in map(int,sys.argv[1:]):
    ci=next(i for i,c in enumerate(G.ch) if d in c or d^1 in c); X=G.X[ci]; e=G.E[d>>1]; t=X["t"]
    r=[q for q in X["rng"] if q[0]==d]
    if not r: print(d,"rev"); continue
    _,s0,s1=r[0]; k=(t>=s0-30)&(t<=s1+30); Y=G.LY[ci]
    print("d",d,"ci",ci,"big",X["big"],"rank",e["rank"],"nf",e["nf"],e["nb"],"one",e["one"],"L",round(e["L"]),"trim",G.trimS[d],G.trimE[d],"tags",{q:e["tags"].get(q) for q in("lanes","name","highway","bridge")},"chain",[(x,round(a),round(b)) for x,a,b in X["rng"] if b>s0-60 and a<s1+60])
    cur=[q for q in Y["ids"] if q[0]==d][0][5]; ii=np.nonzero(k)[0][::max(1,int(k.sum()/40))]
    for i in ii:
        o=[]
        for c in cur:
            l=Y["lanes"][c]
            if l["i0"]<=i<=l["i1"]: o.append(round(float((l["p"][i-l["i0"]]-X["base"][i])@X["nr"][i]),2))
            else: o.append(None)
        print(round(t[i]-s0,1),"ok",int(X["ok"][i]),"a",round(X["a"][i],1),"b",round(X["b"][i],1),"lane",o,X["base"][i].round(1).tolist())
