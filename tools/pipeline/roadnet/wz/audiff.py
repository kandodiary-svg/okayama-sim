import json,sys
a,b=[json.load(open(f"/home/claude/tl/audit_{n}.json"))["P"] for n in sys.argv[1:3]]; O={}
for k in b:
    A={tuple(x[2:]) for x in a.get(k,[])}; N=[x for x in b[k] if tuple(x[2:]) not in A]; B={tuple(x[2:]) for x in b[k]}
    if N: print(k,"新",len(N),"消",sum(tuple(x[2:]) not in B for x in a.get(k,[])),N[:8]); O[k]=N
json.dump(O,open("/tmp/w/audnew.json","w"),ensure_ascii=False)
