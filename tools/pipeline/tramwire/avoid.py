"""ray.json（tramwire_ray.js: 柱・線が当たった物）→ avoid.json（次の gen.js が避ける場所）。前の分に足していく"""
import json, os, sys
D = sys.argv[1] if len(sys.argv) > 1 else "/home/claude/w"
r = json.load(open(f"{D}/ray.json"))["hits"]; f = f"{D}/avoid.json"; A = json.load(open(f)) if os.path.exists(f) else []
for k, v in r.items():
    if not k.startswith("pole|"): continue
    for p in v[1:]:
        x, y, z = map(float, p.split(","))
        if not any(abs(a[0] - x) < 0.4 and abs(a[1] - z) < 0.4 for a in A): A.append([x, z])
json.dump(A, open(f, "w")); print(len(A))
