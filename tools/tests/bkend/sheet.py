import sys,glob,os
from PIL import Image,ImageDraw
d=sys.argv[1]; names=sys.argv[2].split(',') if len(sys.argv)>2 and sys.argv[2] else sorted(glob.glob(d+'/*.png'),key=lambda f:(int(os.path.basename(f)[1:].split('_')[0]),f))
names=[n if n.startswith('/') else d+'/'+n+'.png' for n in names]
W,H=550,350; cols=2; rows=(len(names)+1)//2
im=Image.new('RGB',(W*cols,H*rows),'white'); dr=ImageDraw.Draw(im)
for i,f in enumerate(names):
  if not os.path.exists(f): continue
  t=Image.open(f).convert('RGB').resize((W,H)); im.paste(t,((i%cols)*W,(i//cols)*H)); dr.text(((i%cols)*W+5,(i//cols)*H+5),os.path.basename(f),fill=(255,0,0))
im.save(sys.argv[3] if len(sys.argv)>3 else '/tmp/w/sheet.jpg',quality=85)
