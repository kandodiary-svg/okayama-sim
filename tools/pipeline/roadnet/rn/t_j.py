from clean import *
G=pickle.load(open("/home/claude/tl/g6.pkl","rb")); chk_(G,"g6"); uncross(G); chk_(G,"uncross"); joints(G); chk_(G,"joints"); u=uncross(G); joints(G); chk_(G,"2"); pickle.dump(G,open("/tmp/g6j.pkl","wb"),4)
