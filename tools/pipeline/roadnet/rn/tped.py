from net9 import *
import tempfile
G=pickle.load(open("/home/claude/tl/g9.pkl","rb")); o=tempfile.mkdtemp(); peds(G,o)
