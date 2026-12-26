from net6 import *
G=pickle.load(open("/home/claude/tl/g6.pkl","rb")); heights(G); pickle.dump(G,open("/tmp/gd.pkl","wb"),4)
