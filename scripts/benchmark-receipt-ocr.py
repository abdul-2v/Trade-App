from PIL import Image, ImageFont, ImageDraw, ImageFilter
import random, numpy as np, json, os, sys
random.seed(1729); rng=np.random.default_rng(1729)
out=os.path.abspath(sys.argv[1] if len(sys.argv)>1 else '/tmp/tradar-receipt-bench');os.makedirs(out,exist_ok=True); fonts=['/usr/share/fonts/truetype/dejavu/DejaVuSansMono.ttf','/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf','/usr/share/fonts/truetype/liberation2/LiberationMono-Regular.ttf']; meta=[]
for i in range(48):
    w,h=(780,1200) if i%2==0 else (1080,1200); image=Image.new('L',(w,h),245);d=ImageDraw.Draw(image);f=ImageFont.truetype(fonts[i%len(fonts)],32 if i%2==0 else 28)
    net=1500+i*271; vat=round(net*.2);total=net+vat; n=net//2; m=net-n
    lines=['WILLOW TRADE SUPPLIES','TAX INVOICE' if i%2 else 'RECEIPT','Invoice no: INV-%03d'%i if i%2 else 'Receipt no: RC-%03d'%i,'Date: 12/12/2026','Copper pipe      %s'%(f'{n/100:.2f}'),'Fixings          %s'%(f'{m/100:.2f}'),'Subtotal         £%s'%(f'{net/100:.2f}'),'VAT              £%s'%(f'{vat/100:.2f}'),'TOTAL            £%s'%(f'{total/100:.2f}')]
    for j,line in enumerate(lines): d.text((50,75+j*90),line,font=f,fill=25)
    a=np.array(image,dtype=float);ys,xs=np.mgrid[0:h,0:w];group=i%6
    if group==1: # severe smooth shadow, diagonal
        light=.22+.76*np.clip((xs/w)*.55+(ys/h)*.7,0,1);a=a*light+5
    elif group==2: # uneven shadow across the footer
        shadow=np.exp(-((xs-w*.62)**2/(w*.45)**2+(ys-h*.68)**2/(h*.26)**2));a=a*(1-.74*shadow)+2
    elif group==3: # faded thermal text, strong background shift
        ink=(245-a)/220;a=205-ink*55;light=.35+.65*(ys/h);a=a*light+10
    elif group==4: # tilt and low res
        pass
    elif group==5: # crisp, but mixed moderate shadows with sensor noise
        light=.55+.40*np.cos((xs/w-.5)*np.pi/2)*(.5+.5*(ys/h));a=a*light
    a=np.clip(a+rng.normal(0,2+group*.7,a.shape),0,255).astype('uint8'); image=Image.fromarray(a).convert('RGB')
    if group in [2,3,5]: image=image.filter(ImageFilter.GaussianBlur(.45 if group!=3 else .72))
    if group==4: image=image.rotate(3.5,fillcolor=(235,235,235),resample=Image.Resampling.BICUBIC).resize((w//2,h//2),Image.Resampling.BILINEAR)
    p=f'{out}/r{i:02d}.jpg';image.save(p,quality=75);meta.append(dict(file=p,group=group,total=f'{total/100:.2f}',vat=f'{vat/100:.2f}',subtotal=f'{net/100:.2f}',date='2026-12-12'))
json.dump(meta,open(out+'/meta.json','w'))
