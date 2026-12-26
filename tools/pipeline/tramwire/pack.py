"""gen.json（支えの位置）を tools/app/tramwire.js の D に入れる。使い方: python3 pack.py [gen.json]
並びを数だけにして小さくする: sup = [種類と色, 柱の平らな列, 線の平らな列, (はりの高さ)]"""
import json, sys, re, os
A = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "app", "tramwire.js")
g = json.load(open(sys.argv[1] if len(sys.argv) > 1 else "/home/claude/w/gen.json"))
fl = lambda L: [v for q in L for v in q]
sup = [[s["k"] + str(s["c"]), fl(s["p"]), fl(s["w"])] + ([s["y"]] if "y" in s else []) for s in g["sup"]]
def thin(l):   # 足した線: まっすぐな所の点を間引く（1cm 以内）
    o = [l[0]]; i = 0
    while i < len(l) - 1:
        j = i + 1
        while j + 1 < len(l) and j - i < 12:
            a, b = l[i], l[j + 1]; L2 = sum((b[k] - a[k]) ** 2 for k in range(3))
            if max(sum((l[m][k] - a[k] - (b[k] - a[k]) * (sum((l[m][n] - a[n]) * (b[n] - a[n]) for n in range(3)) / L2)) ** 2 for k in range(3)) ** .5 for m in range(i + 1, j + 1)) > 0.02: break
            j += 1
        o.append(l[j]); i = j
    return o
d = json.dumps({"add": [fl(thin(l)) for l in g["add"]], "end": g["end"], "sup": sup}, separators=(",", ":"))
s = open(A).read(); s, n = re.subn(r"/\*GEN\*/.*?/\*END\*/", lambda m: "/*GEN*/" + d + "/*END*/", s, flags=re.S); assert n == 1
open(A, "w").write(s); print("支え", len(sup), "足した線", len(g["add"]), "KB", round(len(d) / 1024, 1))
