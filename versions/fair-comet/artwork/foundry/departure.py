"""An original departure room, modeled around the live Found42 footer links."""
from math import pi, sin

GROUPS = (
    ("Explore", (("Free resources","footer-resources"),("Services","footer-services"),
                 ("About","footer-about"),("Blog","footer-blog"))),
    ("Who we help", (("Private equity","footer-pe"),("Portfolio companies","footer-portfolio"),
                     ("Software companies","footer-software"))),
    ("Contact & legal", (("Contact Found42","footer-contact"),
                        ("Email richard@found42.com","footer-email"),
                        ("Call (646) 300-1247","footer-phone"),
                        ("Privacy Policy","footer-privacy"),("Terms of Use","footer-terms"))),
)


def build(kit):
    portrait = kit.orientation == "vertical"
    metal = kit.material("Oiled marine steel","#233741",roughness=.46,metallic=.39)
    floor = kit.material("Cut grey limestone","#555157",roughness=.75,bump=(83,.093))
    shadow = kit.material("Shade of the runway","#17282D",roughness=.84)
    warm = kit.material("Pale baked enamel","#EEDABB",roughness=.92,bump=(165,.013))
    ink = kit.material("Die-cast ink","#171B22",roughness=.78)
    brass = kit.material("Golden oxide on the drawer runners","#9B7540",roughness=.43,metallic=.58)
    lacquer = kit.material("Finding desk enamel","#683638",roughness=.53,coat=.23)
    light = kit.material("Milk glass globes","#EBDCB5",roughness=.66,emission="#FFD09D",emission_strength=.30)

    def block(name,size,where,material,bevel=.045,parent=None):
        item=kit.box(name,size,where,material,bevel=bevel)
        if parent is not None:
            kit.parent(item,parent)
        return item

    def cast(text,size,where,material=ink,parent=None):
        item=kit.text(text,size,where,rotation=(90,0,0),material=material,bevel=.003,extrude=.022,align="LEFT")
        item.data.resolution_u=6
        item.data.bevel_resolution=1
        if parent is not None:
            kit.parent(item,parent)
        return item

    block("Continuous stone floor",(42,34,.45),(0,2,-.34),floor,.18)
    block("Far workshop wall",(25,.44,11),(0,3.68,5.05),shadow)
    for x in [-7.1,-3.47,0,3.47,7.1]:
        block("Stone floor joint",(.042,23,.023),(x,.6,-.104),shadow,.008)
        block("Pipe joint",(.26,.57,8.95),(x,2.98,4.38),metal)
        block("Copper pipe flange",(.53,.70,.30),(x,2.87,2.8),brass,.07)
    for z in [1.1,4.25,6.69]:
        block("Continuous stand-off pipes",(25,.37,.17),(0,3.26,z),metal)
    for y in [-2.86,-2.13]:
        block("Track through the departure bay",(28,.11,.13),(0,y,.16),brass)
    for x in [-6.8+n*.43 for n in range(32)]:
        block("Rail sleeper",(.1,1.12,.12),(x,-2.5,.093),shadow,.025)

    for i,(heading,entries) in enumerate(GROUPS):
        if portrait:
            x, base, height = [(-1.59,6.18,4.0), (-1.59,2.58,3.12), (1.64,5.15,6.06)][i]
            w,rows = 3.0,.88
        else:
            x,base,w,rows = (i-1)*4.54,4.42,4.17,.50
            height = 4.83
        block("Framed "+heading,(w+.19,.41,height),(x,.39,base),brass,.095)
        block("Enamel-inlaid "+heading,(w,.37,height-.12),(x,.11,base),metal,.081)
        title_y = base + height/2 - (.48 if portrait else .57)
        cast(heading,.37 if portrait else .42,(x-w/2+.20,-.10,title_y),warm)
        for j,(label,key) in enumerate(entries):
            rise = (1.05 if portrait else .97) + j*rows
            y=base+height/2-rise
            item=kit.empty("Exit route "+label,(x,-.17,y))
            item["actionId"]=key
            width = w-.41
            height_key = .63 if portrait else .42
            block("Seated brass drawer edge",(width,.255,height_key+.052),(x,-.19,y),brass,.048,item)
            face=block("Contact drawer" if key=="footer-contact" else "Engraved drawer",(width-.051,.14,height_key),(x,-.33,y),lacquer if key=="footer-contact" else warm,.038,item)
            face["hitSurface"]=True
            if portrait and key == "footer-email":
                cast("Email",.26,(x-width/2+.13,-.405,y+.02),ink,item)
                cast("richard@found42.com",.190,(x-width/2+.13,-.405,y-.172),ink,item)
            else:
                cast(label,.26 if portrait else .242,(x-width/2+.13,-.405,y-.081),warm if key=="footer-contact" else ink,item)
            block("Drawer end pull",(.14,.075,.078),(x+width/2-.20,-.435,y),brass,.024,item)
        lamp_x = x + (-1 if i == 0 else 1) * (1.38 if portrait else 1.91)
        kit.cylinder("Lamp support",.08,1.28,(lamp_x,.14,base+height/2-.2),brass,segments=16)
        kit.sphere("Warm milk glass lamp",.198,(lamp_x,-.10,base+height/2-.34),light,segments=20,rings=14)

    plaque = 9.06 if portrait else 7.34
    block("Inscribed Found42 lintel",(6.12,.43,.61),(0,1.17,plaque),metal,.08)
    cast("FOUND42",.43,(-2.85,.934,plaque-.141),warm)
    cast("Practical AI. Built around the work.",.231,(-.43,.934,plaque-.078),warm)
    note_x, note_z = (0, .70) if portrait else (-.24, 1.11)
    note = kit.empty("Standing dispatch note", (note_x, -.98, note_z))
    block("Cast foot of the dispatch note",(4.92,.76,.16),(note_x,-.88,note_z-.66),brass,.067,note)
    block("Deep frame of the dispatch note",(4.8,.28,.95),(note_x,-.98,note_z),metal,.084,note)
    block("Inset cotton stock of the dispatch note",(4.54,.10,.76),(note_x,-1.16,note_z),warm,.037,note)
    credits = ("Diagrams and examples on this site are illustrative,",
               "not client results. Claude is Anthropic's AI assistant.",
               "© 2026 Found42 LLC")
    for i,line in enumerate(credits):
        cast(line,.159,(note_x-2.17,-1.22,note_z+.19-i*.205),ink,note)
    note.rotation_euler[2] = -.065

    case=kit.empty("Return parcel",(-2.49,-2.48,.42))
    block("Registered parcel",(1.58,.79,.27),(-2.49,-2.48,.42),lacquer,.078,case)
    block("Cream dispatch seal",(.18,.80,.04),(-2.72,-2.48,.571),warm,.012,case)
    kit.animate(case,"location",lambda t:(-2.49+3.43*min(1,t*1.8),-2.48,.42))
    kit.area("Reading light",(-3.6,-6.7,8.7),(0,0,4.22),1700,"#FFF2DB",6.3)
    kit.area("Pool at the return track",(4.6,.55,7.2),(0,-2.2,2.42),900,"#A1C3FD",4.5)
    kit.world("#24415A",.4)
    if portrait:
        origin,target,lens = (.8,-15.31,5.38),(0,-.35,4.62),37.5
    else:
        origin,target,lens = (1.44,-18.03,6.45),(.19,-.43,4.02),37
    camera=kit.camera(origin,target,lens=lens)
    kit.animate(camera,"location",lambda t:(origin[0]+.76*sin(pi*t/2),origin[1]+.68*t,origin[2]+.12*t))
    kit.scene.frame_set(1)
    kit.render(engine="EEVEE",look="AgX - Medium High Contrast",exposure=.19,motion_blur=False)
