"""smooth.py と同じならしを、g7.pkl（fin4 の後）に: 場所は audit_t7.json"""
s=open("/home/claude/tl/rn/smooth.py").read().replace("audit_t5.json","audit_t7.json").replace("/home/claude/tl/g6.pkl","/home/claude/tl/g7.pkl").replace("/home/claude/tl/g6s.pkl","/home/claude/tl/g6.pkl")
s=s.replace("heights(G); pickle.dump(G","from clean import joints,syncLY,keepin; syncLY(G); joints(G,'s'); heights(G); pickle.dump(as_T(G),open('/home/claude/tl/t5.pkl','wb')); pickle.dump(G")
exec(s)
