from lib import *
VX0,VY0,VW,VH=330,-618,1424,1899
a(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{VX0} {VY0} {VW} {VH}" width="3000" height="4000">')
font=base64.b64encode(open('/home/claude/p/fontsource-fira-sans-condensed-6.0.1/package/files/fira-sans-condensed-latin-800-normal.woff2','rb').read()).decode()
a(f'<style>@font-face{{font-family:T;src:url(data:font/woff2;base64,{font})}} text{{font-family:T;font-weight:800}}</style>')
a('<defs><linearGradient id="sky" gradientUnits="userSpaceOnUse" x1="0" y1="-618" x2="0" y2="820"><stop offset="0" stop-color="#8298ae"/><stop offset=".45" stop-color="#a9b8c0"/><stop offset=".75" stop-color="#d8d2bf"/><stop offset="1" stop-color="#eeddbd"/></linearGradient>'
 '<filter id="gr" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency=".55" numOctaves="3" seed="5" result="n"/><feColorMatrix values="0 0 0 0 .3  0 0 0 0 .23  0 0 0 0 .18  0 0 0 1.1 -.42"/></filter></defs>')
a(f'<rect x="{VX0}" y="{VY0}" width="{VW}" height="{VH}" fill="url(#sky)"/>')
# ---- clouds: layered, scalloped, with soft under-shadow
def cloud(cx,cy,w,h,col='#f1e7cd',sh='#b9b8b4',op=1):
    top=[]; n=int(w/55)+3
    for i in range(n+1):
        t=i/n; env=math.sin(math.pi*t)**.55
        top.append((cx-w/2+w*t,cy-h*env*rnd.uniform(.55,1.1)))
    d='M%.1f %.1f'%(cx-w/2,cy)
    for (x1,y1),(x2,y2) in zip(top,top[1:]):
        d+=' Q%.1f %.1f %.1f %.1f'%((x1+x2)/2,min(y1,y2)-h*.35,x2,y2)
    for i in range(1,5):
        x=cx+w/2-w*i/5; d+=' Q%.1f %.1f %.1f %.1f'%(x+w/10,cy+rnd.uniform(2,h*.4),x,cy+rnd.uniform(-4,6))
    d+=' Q%.1f %.1f %.1f %.1fZ'%(cx-w/2+w*.08,cy+8,cx-w/2,cy)
    a(f'<path d="{d}" transform="translate(5,9)" fill="{sh}" opacity="{.55*op}"/><path d="{d}" fill="{col}" opacity="{op}"/>')
for c in [(520,-420,420,42),(1400,-470,500,48),(1560,-90,380,50),(360,-110,330,40),(1210,250,420,120),(1330,170,230,60),(600,120,300,34),(760,420,200,26),(1300,450,330,55)]:
    cloud(*c)
cloud(640,560,620,170,'#dcd6c4','#b4b6b6',.85)
cloud(1420,600,640,230,'#e6dcc3','#bdbcb6',.95)
cloud(930,700,760,150,'#efe2c4','#cfc6b4',.95)
cloud(520,330,380,90)
cloud(1010,-20,260,30)
def bird(x,y,s,an=0):
    a(f'<path transform="translate({x},{y}) rotate({an}) scale({s})" d="M-24,-4 C-14,-13 -5,-8 0,0 C6,-9 16,-13 26,-6 C15,-7 8,-2 3,7 L-2,7 C-6,-1 -13,-5 -24,-4Z" fill="#2a2422"/>')
for b in [(690,-95,1.3,-10),(752,-48,.85,8),(712,-20,.6,-6),(822,18,1.05,12),(1215,-70,.7,-8),(1285,-110,1.1,6),(1240,5,.5,4),(880,95,.55,-12)]: bird(*b)

exec(open('church.py').read())
exec(open('ground.py').read())
exec(open('houses.py').read())
exec(open('life.py').read())
# title
def title(y,t,size,ls):
    for dx,dy,c,op in ((5,7,'#4c5670',.55),(0,0,'#f3e8c8',1)):
        a(f'<text x="{1042+dx}" y="{y+dy}" font-size="{size}" text-anchor="middle" letter-spacing="{ls}" fill="{c}" opacity="{op}">{t}</text>')
title(-235,'PLOUESCAT',215,4)
a(f'<rect x="{VX0}" y="{VY0}" width="{VW}" height="{VH}" filter="url(#gr)" opacity=".55" style="mix-blend-mode:multiply"/>')
a('</svg>')
open('rue2.svg','w').write('\n'.join(o))
