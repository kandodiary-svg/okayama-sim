"""まとめ図: python3 cs.py out.png h x,z[,名前] ..."""
import sys,pickle,v8
from PIL import Image,ImageDraw
T=pickle.load(open("t5.pkl","rb")); Z=pickle.load(open("m8.pkl","rb"))[0]; out,h=sys.argv[1],float(sys.argv[2]); A=[a.split(",") for a in sys.argv[3:]]; import math
n=len(A); W=480; c=min(4,n); r=math.ceil(n/c); S=Image.new("RGB",(W*c,W*r))
for i,a in enumerate(A):
    f=f"/tmp/cs_{i}.png"; v8.go(T,Z,float(a[0]),float(a[1]),h,f,W=W); m=Image.open(f); ImageDraw.Draw(m).text((6,6),",".join(a),fill=(255,255,0)); S.paste(m,(i%c*W,i//c*W))
S.save(out)
