import sys,pickle,view,numpy as np
from PIL import Image,ImageDraw
def go(T,Z,x,z,h,out,W=1400,lanes=True):
    v=Z[:,:,[0,2]]; k=(v[:,:,0].max(1)>x-h)&(v[:,:,0].min(1)<x+h)&(v[:,:,1].max(1)>z-h)&(v[:,:,1].min(1)<z+h); s=W/2/h
    def ex(d,f,sc):
        for t in v[k]: d.polygon([((q[0]-x+h)*s,(q[1]-z+h)*s) for q in t],fill=(255,255,255))
    view.view(T,x,z,h,out,W=W,old_marks=False,extra=ex,lanes=lanes)
if __name__=="__main__":
    T=pickle.load(open("t5.pkl","rb")); Z=pickle.load(open("m8.pkl","rb"))[0]; nl="nolanes" in sys.argv
    for a in sys.argv[1:]:
        if "," in a: n,x,z,h=a.split(","); go(T,Z,float(x),float(z),float(h),f"out/{n}.png",lanes=not nl)
