import json,sys
sys.path.insert(0,"/home/claude/tl"); import ln
T=ln.load(sys.argv[1]); n=len(T["lanes"]); U=n+len(T["conns"])
def d(i): return f"L{i}{T['lanes'][i]['c']}" if i<n else ("C(%s %d>%d)"%(T["conns"][i-n]["k"],T["conns"][i-n]["a"],T["conns"][i-n]["b"]) if i<U else "U")
for f in sys.argv[2:]:
    try: J=json.loads(open(f).read())
    except Exception: print(f,"…"); continue
    r=J["R"]; P=J["P"]; print(f[4:-5],"台",r["cars"],"速",r["avgKmh"],"通過",r["pass"],"重なり",r["overlapPairs"],"動けない",r["stuck90"],"交差点内停止",r["junStop"],"赤",r["redRun"],"消",r["dead"],"逆",r["headon"])
    for o in P["ov"][:5]: print("     重",o[:3],d(o[3]),d(o[4]),o[5:])
    if r["stuck90"]>1:
        for h in P["heads"][:3]: print("     ",*[str(x)[:150] for x in h][:22])
