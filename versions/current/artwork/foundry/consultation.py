"""A contact register with cast areas for the page's actual inquiry copy."""
from math import sin, pi


def build(kit):
    portrait = kit.orientation == "vertical"
    slate = kit.material("Maygreen cast steel","#263D40",roughness=.53,metallic=.35)
    dark = kit.material("Dark finished mill iron","#17282D",roughness=.46,metallic=.44)
    floor = kit.material("Scoured charcoal stone","#554E50",roughness=.83,bump=(61,.06))
    wool = kit.material("Neutral cotton receipt stock","#EFDEBF",roughness=.93,bump=(160,.011))
    brass = kit.material("Bronze trim and cast edges","#987348",roughness=.52,metallic=.6)
    red = kit.material("Oxblood contact latch","#962123",roughness=.53,coat=.24)
    diffuser = kit.material("Porcelain fixture diffuser","#EDD8A4",roughness=.5,emission="#FFE0BA",emission_strength=.45)

    def box(name,size,place,material,radius=.044,parent=None):
        node=kit.box(name,size,place,material,bevel=radius)
        if parent is not None:
            kit.parent(node,parent)
        return node

    def marker(key,x,y,z,width,height,size):
        node=kit.empty("Cast text register " + key,(x,y,z))
        node["lettering"]=key
        node["lineWidth"]=width
        node["columnHeight"]=height
        node["typeSize"]=size
        return node

    box("Floor through the outreach room",(27,30,.48),(0,3,-.34),floor,.11)
    box("Wall behind the recorder",(22,.85,13),(0,3.38,5.62),dark,.16)
    for x in [-7.1,-3.63,0,3.65,7.09]:
        box("Tall service beam",(.30,.43,11.7),(x,2.72,5.4),slate,.055)
    for z in [1.2,5.38,9.88]:
        box("Edge of the working room",(22,.16,.075),(0,2.79,z),brass,.021)
    for y in [-2.65,-1.98]:
        box("Continuing guide rail",(22,.135,.14),(0,y,.22),brass,.045)
    for n in range(41):
        box("Track inset",(.14,1.11,.100),(-9.15+n*.46,-2.34,.144),dark,.016)

    if portrait:
        upper_x,upper_z,w,h = -.18,6.84,6.34,3.18
        ledger_x,ledger_z,lw,lh = .22,3.33,6.16,3.02
    else:
        upper_x,upper_z,w,h = -3.34,4.19,6.55,4.83
        ledger_x,ledger_z,lw,lh = 3.89,4.02,6.69,4.73

    for title,x,z,width,height in (("Bespoke work register",upper_x,upper_z,w,h),("Inquiry receipt sorter",ledger_x,ledger_z,lw,lh)):
        box(title+" deep cabinet",(width+.38,1.5,height+.33),(x,.99,z),slate,.131)
        box(title+" bronze rim",(width+.16,.24,height+.12),(x,.225,z),brass,.082)
        box(title+" cotton face",(width,.16,height),(x,.070,z),wool,.064)
        for edge in (-1,1):
            box(title+" bracket",(.21,.16,.48),(x+edge*(width*.5-.05),-.058,z+height*.28),dark,.036)
        box(title+" end legs",(width+.23,1.50,.34),(x,.56,z-height*.5-.30),dark,.087)
    intro=upper_x-w/2+.35
    top=upper_z+h/2
    marker("label",intro,-.031,top-.34,w-.67,.40,.245)
    marker("title",intro,-.032,top-(.96 if portrait else .87),w-.67,1.08,.54 if portrait else .68)
    marker("description",intro,-.032,top-(1.81 if portrait else 2.41),w-.67,.86 if portrait else .98,.267 if portrait else .321)
    marker("followup",intro,-.032,top-(2.51 if portrait else 3.22),w-.67,.65 if portrait else .97,.233 if portrait else .278)
    rhs=ledger_x-lw/2+.46
    ledger_top=ledger_z+lh/2
    marker("workflow",rhs,-.032,ledger_top-.47,lw-.82,.43,.35)
    placements=(.87,1.42,1.96) if portrait else (1.11,1.93,2.76)
    for i,offset in enumerate(placements):
        z=ledger_top-offset
        box("Brass receipt number sleeve",(.28,.093,.16),(rhs-.16,-.069,z+.04),brass,.028)
        marker(f"step-{i+1}",rhs+.20,-.032,z,lw-1.03,.65 if i==2 else .48,.228 if portrait else .293)

    x,z = (0,1.12) if portrait else (3.75,1.17)
    action=kit.empty("Consultation key",(x,-.59,z))
    action["actionId"]="inquiry-contact"
    box("Captured meeting key rim",(4.55,.83,.72),(x,-.59,z),brass,.102,action)
    tab=box("Red cast meeting key",(4.22,.22,.52),(x,-1.045,z+.010),red,.076,action)
    tab["hitSurface"]=True
    label=kit.text("Talk to us",.41,(x-1.53,-1.162,z-.127),rotation=(90,0,0),material=wool,bevel=.007,extrude=.028,align="LEFT")
    label.data.resolution_u=6
    kit.parent(label,action)
    paper=kit.empty("Consultation ticket",(x-2.16,-2.34,.478))
    box("Docket moves toward the next room",(1.29,.79,.27),(x-2.16,-2.34,.478),red,.09,paper)
    box("Folded ticket seal",(.24,.80,.032),(x-2.39,-2.34,.627),wool,.021,paper)
    kit.animate(paper,"location",lambda t:(x-3.01+3.63*t,-2.34,.49))

    for lamp_x in (-5.5,5.43):
        box("Upright of the cast workshop lamp",(.20,.24,2.64),(lamp_x,1.46,7.65),brass,.036)
        box("Porcelain reading practical",(1.15,.32,.48),(lamp_x,1.14,6.29),diffuser,.09)
    kit.area("Readable paper strip",(-4.2,-4.8,8.7),(0,0,4.87),1220,"#FFF1D8",6)
    kit.area("Cast rim highlights",(5.62,1.92,8.4),(0,-.4,4.09),1130,"#9EBCFF",3.91)
    kit.world("#2D5265",.37)
    origin = (1.62,-14.94,4.87) if portrait else (1.51,-19.82,5.92)
    target = (0,-.22,4.52) if portrait else (.30,-.41,3.90)
    camera=kit.camera(origin,target,lens=37 if portrait else 37)
    kit.animate(camera,"location",lambda t:(origin[0]+.47*sin(pi*t/2),origin[1]+.43*t,origin[2]+.12*t))
    kit.scene.frame_set(1)
    kit.render(engine="EEVEE",look="AgX - Medium High Contrast",exposure=.2,motion_blur=False)
