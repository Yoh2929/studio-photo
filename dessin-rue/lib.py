import random, math, base64
rnd=random.Random(11)
INK='#2a2422'
o=[]
def a(s): o.append(s)
def mk(s,ox,oy): return lambda *p: [(p[i]/s+ox,p[i+1]/s+oy) for i in range(0,len(p),2)]
A=mk(1400/860,0,0); B=mk(1.75,820,80); C=mk(1400/540,1110,460); D=mk(1400/1281,1400,0); E=mk(1500/900,200,760); F=mk(1500/720,780,800)

def resample(pts,step,closed):
    P=list(pts)+([pts[0]] if closed else [])
    out=[]
    for (x1,y1),(x2,y2) in zip(P,P[1:]):
        L=math.hypot(x2-x1,y2-y1); n=max(1,int(L/step))
        for k in range(n):
            t=k/n; out.append((x1+(x2-x1)*t,y1+(y2-y1)*t,k==0))
    if not closed: out.append((P[-1][0],P[-1][1],True))
    return out
def wob(pts,j=1.0,step=14,closed=True):
    return [(x+(0 if c else rnd.uniform(-j,j)),y+(0 if c else rnd.uniform(-j,j))) for x,y,c in resample(pts,step,closed)]
def dpath(P,closed=True,smooth=False):
    if smooth:
        n=len(P); d=''
        if closed:
            m=lambda i:((P[i][0]+P[(i+1)%n][0])/2,(P[i][1]+P[(i+1)%n][1])/2)
            d='M%.1f %.1f'%m(n-1)
            for i in range(n): d+=' Q%.1f %.1f %.1f %.1f'%(*P[i],*m(i))
            return d+'Z'
        d='M%.1f %.1f'%P[0]
        for i in range(1,n-1):
            mx,my=(P[i][0]+P[i+1][0])/2,(P[i][1]+P[i+1][1])/2
            d+=' Q%.1f %.1f %.1f %.1f'%(*P[i],mx,my)
        return d+' L%.1f %.1f'%P[-1]
    return 'M'+' L'.join('%.1f %.1f'%p for p in P)+('Z' if closed else '')
def S(pts,fill,w=2.0,smooth=False,j=.9,op=1,stroke=INK):
    """inked shape"""
    P=pts if smooth else wob(pts,j)
    st=f'stroke="{stroke}" stroke-width="{w}" stroke-linejoin="round"' if w else ''
    a(f'<path d="{dpath(P,True,smooth)}" fill="{fill}" opacity="{op}" {st}/>')
def T(pts,fill,op=1,smooth=False):  # flat tone without ink
    S(pts,fill,0,smooth,1.0,op)
def SH(pts,op=.3,smooth=False):
    a(f'<path d="{dpath(pts if smooth else wob(pts,1.2),True,smooth)}" fill="#4d3f5c" opacity="{op}" style="mix-blend-mode:multiply"/>')
def K(pts,w=1.4,col=INK,op=1,j=.8,smooth=True):  # hand line
    P=wob(pts,j,11,False)
    a(f'<path d="{dpath(P,False,smooth and len(P)>2)}" fill="none" stroke="{col}" stroke-width="{w}" stroke-linecap="round" stroke-linejoin="round" opacity="{op}"/>')
def blade(x,y,dx,dy,w,col):
    L=math.hypot(dx,dy) or 1; nx,ny=-dy/L*w/2,dx/L*w/2
    a('<path d="M%.1f %.1f Q%.1f %.1f %.1f %.1f Q%.1f %.1f %.1f %.1f Z" fill="%s"/>'%(x+nx,y+ny,x+dx*.5+nx,y+dy*.5+ny,x+dx,y+dy,x+dx*.5-nx,y+dy*.5-ny,x-nx,y-ny,col))
def circ(x,y,r,fill,w=0): a(f'<circle cx="{x:.1f}" cy="{y:.1f}" r="{r:.1f}" fill="{fill}"'+(f' stroke="{INK}" stroke-width="{w}"' if w else '')+'/>')
def bil(q,u,v):
    (ax,ay),(bx,by),(cx,cy),(dx,dy)=q
    tx,ty=ax+(bx-ax)*u,ay+(by-ay)*u; bx2,by2=dx+(cx-dx)*u,dy+(cy-dy)*u
    return (tx+(bx2-tx)*v, ty+(by2-ty)*v)
def Q(q,u0,v0,u1,v1): return [bil(q,u0,v0),bil(q,u1,v0),bil(q,u1,v1),bil(q,u0,v1)]
def rounded(P,r=.22):
    out=[]; n=len(P)
    for i in range(n):
        p=P[i]
        for o_ in (P[i-1],P[(i+1)%n]):
            out.append((p[0]+(o_[0]-p[0])*r+rnd.uniform(-.7,.7),p[1]+(o_[1]-p[1])*r+rnd.uniform(-.7,.7)))
        out.insert(len(out)-1,(p[0]*.95+sum(x for x,y in P)/n*.05,p[1]*.95+sum(y for x,y in P)/n*.05))
    return out
def stones(q,rows,cols,tints,density=.8,w=1.1):
    for r in range(rows):
        u=-rnd.random()/cols
        while u<1:
            du=rnd.uniform(.6,1.5)/cols
            u0,u1=max(0,u),min(1,u+du); u+=du
            if u1-u0<.35/cols or rnd.random()>density: continue
            P=rounded(Q(q,u0+.06/cols,(r+.1)/rows,u1-.06/cols,(r+.9)/rows))
            S(P,rnd.choice(tints),w,True)
def slates(q,rows,base_tints,n_per_row,w=1.0):
    for r in range(1,rows):
        u=0
        while u<1:
            du=rnd.uniform(.4,1.8)/n_per_row
            if rnd.random()<.72: K([bil(q,u,r/rows),bil(q,min(1,u+du*.8),r/rows)],w,op=.75,j=.5)
            if rnd.random()<.3: K([bil(q,u,r/rows),bil(q,u,(r-.8)/rows)],w,op=.7,j=.3)
            if rnd.random()<.16: T(Q(q,u,(r-1)/rows,min(1,u+du*.7),r/rows),rnd.choice(base_tints),.9)
            u+=du
def window(q,cols=2,rows=4,frame='#eee7d6',glass='#56637a',sur=None,shut=False):
    if sur: S(Q(q,-.22,-.1,1.22,1.1),sur,1.8)
    S(q,'#3e3b42',2)
    S(Q(q,.04,.02,.96,.98),frame,1.3)
    for half in ((.11,.47),(.53,.89)):
        for k in range(rows):
            S(Q(q,half[0],.07+k*.87/rows,half[1],.07+(k+.82)*.87/rows),glass,.9,j=.3)
    T(Q(q,.11,.07,.47,.45),'#a9bccb',.35)
    SH(Q(q,.04,0,.96,.09),.35)
    S(Q(q,-.12,1.0,1.12,1.1),'#d9ccb2',1.6)
def foliage(cx,cy,rx,ry,leaf_cols,n=120,size=13,flowers=None,nf=25):
    pts=[]
    for i in range(14):
        t=i/14*6.283; r=rnd.uniform(.75,1.05); pts.append((cx+rx*r*math.cos(t),cy+ry*r*math.sin(t)))
    S(pts,leaf_cols[0],1.6,True)
    for _ in range(n):
        t=rnd.random()*6.283; d=math.sqrt(rnd.random())*1.08
        x,y=cx+rx*d*math.cos(t),cy+ry*d*math.sin(t); an=rnd.uniform(0,6.283); l=rnd.uniform(.6,1.2)*size
        dx,dy=math.cos(an)*l,math.sin(an)*l; nx,ny=-dy*.38,dx*.38
        a('<path d="M%.1f %.1f Q%.1f %.1f %.1f %.1f Q%.1f %.1f %.1f %.1fZ" fill="%s" stroke="%s" stroke-width=".8"/>'%(x,y,x+dx/2+nx,y+dy/2+ny,x+dx,y+dy,x+dx/2-nx,y+dy/2-ny,x,y,rnd.choice(leaf_cols),INK))
    if flowers:
        for _ in range(nf):
            t=rnd.random()*6.283; d=math.sqrt(rnd.random())
            x,y=cx+rx*d*math.cos(t),cy+ry*d*math.sin(t); c=rnd.choice(flowers); r=size*.3
            for k in range(5): circ(x+r*math.cos(k*1.26),y+r*math.sin(k*1.26),r*.75,c,.7)
            circ(x,y,r*.45,'#e6c46a')
