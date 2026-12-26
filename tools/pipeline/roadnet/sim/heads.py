import json,sys
for f in sys.argv[2:]:
    r=json.loads(open(f).read())["P"]; print(f); [print("  ",*h) for h in r["heads"][:int(sys.argv[1])]]
