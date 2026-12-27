from net6 import *
G=pickle.load(open("/home/claude/tl/g6.pkl","rb")); log("load"); uncross(G); uncross(G); heights(G,False); pickle.dump(as_T(G),open("/tmp/t5u.pkl","wb")); log("ok")
