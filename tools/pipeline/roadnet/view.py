import sys,numpy as np; from PIL import Image,ImageDraw,ImageFont
import tl,json
COL={"road/asphalt":(96,96,100),"road/paving":(170,160,150),"road/island":(120,150,110),"road/color":(150,120,110),"mark/paint":(255,255,255)}
def view(T,cx,cz,half,out,W=1400,lanes=True,ids=False,old_marks=True,extra=None,sig=None):
    v,m,c,nm=tl.tris(); s=W/(2*half); im=Image.new("RGB",(W,W),(60,80,60)); d=ImageDraw.Draw(im)
    x=v[:,:,0]; z=v[:,:,2]; sel=np.nonzero((x.max(1)>cx-half)&(x.min(1)<cx+half)&(z.max(1)>cz-half)&(z.min(1)<cz+half))[0]
    f=lambda p:((p[0]-cx+half)*s,(p[-1]-cz+half)*s)
    for layer in range(2):
        for i in sel:
            n=nm[m[i]]; ismark=n.startswith("mark")
            if ismark!=(layer==1): continue
            if ismark and not old_marks: continue
            col=COL[n]
            if ismark: col=(255,255,255) if int(c[i][2])>int(c[i][0])*0.75 else (255,200,40)
            d.polygon([f(p) for p in v[i]],fill=col)
    if extra: extra(d,f,s)
    if lanes:
        for kind,L in (("c",T["conns"]),("l",T["lanes"])):
            for i,e in enumerate(L):
                p=e["p"]
                if p[:,0].max()<cx-half or p[:,0].min()>cx+half or p[:,2].max()<cz-half or p[:,2].min()>cz+half: continue
                col={"s":(80,200,255),"l":(120,255,120),"r":(255,120,120)}.get(e["k"],(255,255,0)) if kind=="c" else (30,60,255)
                pts=[f(q) for q in p]; d.line(pts,fill=col,width=2 if kind=="l" else 1)
                if kind=="l":
                    a,b=pts[len(pts)//2-1 if len(pts)>1 else 0],pts[len(pts)//2]
                    dx,dy=b[0]-a[0],b[1]-a[1]; L_=(dx*dx+dy*dy)**.5 or 1; dx/=L_; dy/=L_
                    d.polygon([(b[0]+dx*7,b[1]+dy*7),(b[0]-dy*4,b[1]+dx*4),(b[0]+dy*4,b[1]-dx*4)],fill=(255,0,255))
                    if ids: d.text((b[0]+4,b[1]+4),f"{i}k{e['k']}/{e['n']}",fill=(255,255,0))
                    if e.get("sig"):
                        S=np.r_[0,np.cumsum(np.hypot(*np.diff(p[:,[0,2]],axis=0).T))]; q=[np.interp(e["sig"]["s"],S,p[:,0]),np.interp(e["sig"]["s"],S,p[:,2])]; X=f(q); r=4; d.ellipse([X[0]-r,X[1]-r,X[0]+r,X[1]+r],fill=[(255,0,0),(0,255,255),(255,160,0),(255,0,255)][e["sig"]["ph"]%4])
    im.save(out)
if __name__=="__main__":
    T=tl.load()
    for a in sys.argv[1:]:
        n,x,z,h=a.split(","); view(T,float(x),float(z),float(h),f"/home/claude/tl/out/{n}.png",ids=float(h)<45)
