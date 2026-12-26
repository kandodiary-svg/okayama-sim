from clean import *
G=pickle.load(open("/home/claude/tl/g6.pkl","rb")); last(G)
pickle.dump(G,open("/home/claude/tl/g6.pkl","wb"),4); pickle.dump(as_T(G),open("/home/claude/tl/t5.pkl","wb")); log("saved3")
