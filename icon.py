import random, math
from PIL import Image, ImageDraw, ImageFilter, ImageChops
def make(sz):
  S=1024; random.seed(7)
  bg=Image.new('RGB',(S,S))
  d=ImageDraw.Draw(bg)
  for y in range(S):  # خلفية غامقة دافية بنفس لون الزجاج
    k=y/S; d.line([(0,y),(S,y)],fill=(int(62-14*k),int(54-12*k),int(60-12*k)))
  cx=cy=S/2; R=S*0.33
  # الهالة الدافية من ورا القرص
  glow=Image.new('L',(S,S),0); g=ImageDraw.Draw(glow)
  g.ellipse([cx-R*1.08,cy-R*1.08,cx+R*1.08,cy+R*1.08],fill=255)
  glow=glow.filter(ImageFilter.GaussianBlur(S*0.06))
  halo=Image.new('RGB',(S,S),(251,230,189))
  bg=Image.composite(halo,bg,glow.point(lambda v:int(v*0.95)))
  # القرص
  disc=Image.new('RGB',(S,S))
  dd=ImageDraw.Draw(disc)
  for y in range(S):
    k=y/S; dd.line([(0,y),(S,y)],fill=(int(66-16*k),int(60-14*k),int(68-14*k)))
  # خدوش خفيفة زي الصورة
  sc=Image.new('L',(S,S),0); sd=ImageDraw.Draw(sc)
  for _ in range(380):
    x=random.uniform(cx-R,cx+R); y=random.uniform(cy-R,cy+R)
    a=random.choice([random.uniform(-1.4,-0.9),random.uniform(0.9,1.4),random.uniform(-0.3,0.3)])
    L=random.uniform(20,170); x2=x+L*math.cos(a); y2=y+L*math.sin(a)
    sd.line([(x,y),(x2,y2)],fill=random.randint(12,42),width=random.choice([1,1,2]))
  sc=sc.filter(ImageFilter.GaussianBlur(0.6))
  light=Image.new('RGB',(S,S),(150,138,140))
  disc=Image.composite(light,disc,sc)
  dark=Image.new('L',(S,S),0); dk=ImageDraw.Draw(dark)
  for _ in range(260):
    x=random.uniform(cx-R,cx+R); y=random.uniform(cy-R,cy+R); a=random.uniform(-1.4,1.4); L=random.uniform(15,120)
    dk.line([(x,y),(x+L*math.cos(a),y+L*math.sin(a))],fill=random.randint(20,55),width=1)
  disc=Image.composite(Image.new('RGB',(S,S),(22,18,22)),disc,dark)
  # لمعة الحافة
  rim=Image.new('L',(S,S),0); rd=ImageDraw.Draw(rim)
  rd.ellipse([cx-R,cy-R,cx+R,cy+R],outline=70,width=5); rim=rim.filter(ImageFilter.GaussianBlur(1.5))
  disc=Image.composite(Image.new('RGB',(S,S),(255,240,220)),disc,rim)
  mask=Image.new('L',(S,S),0); ImageDraw.Draw(mask).ellipse([cx-R,cy-R,cx+R,cy+R],fill=255)
  bg.paste(disc,(0,0),mask)
  # المايك بخط أبيض (مرسوم بدقة عالية ثم مصغّر)
  U=4; L=Image.new('L',(S*U,S*U),0); m=ImageDraw.Draw(L); W=int(S*0.019*U)
  X=lambda v:v*U; c=cx*U; cyU=cy*U
  cw=S*0.077*U; top=cyU-S*0.225*U; bot=cyU+S*0.075*U
  m.rounded_rectangle([c-cw,top,c+cw,bot],radius=cw,outline=255,width=W)
  ar=S*0.14*U; ac=cyU-S*0.01*U; armTop=cyU-S*0.045*U
  m.arc([c-ar,ac-ar,c+ar,ac+ar],0,180,fill=255,width=W)
  for sx in (-1,1):
    x=c+sx*(ar-W/2); m.line([(x,armTop),(x,ac)],fill=255,width=W); m.ellipse([x-W/2,armTop-W/2,x+W/2,armTop+W/2],fill=255)
  sb=cyU+S*0.215*U; m.line([(c,ac+ar-W/2),(c,sb)],fill=255,width=W)
  bw=S*0.065*U; m.line([(c-bw,sb),(c+bw,sb)],fill=255,width=W)
  for x in (c-bw,c+bw): m.ellipse([x-W/2,sb-W/2,x+W/2,sb+W/2],fill=255)
  L=L.resize((S,S),Image.LANCZOS)
  bg=Image.composite(Image.new('RGB',(S,S),(255,252,246)),bg,L)
  return bg.resize((sz,sz),Image.LANCZOS)
for s in (180,192,512): make(s).save(f'dist/icon-{s}.png')
make(1024).save('/tmp/icon_preview.png')
