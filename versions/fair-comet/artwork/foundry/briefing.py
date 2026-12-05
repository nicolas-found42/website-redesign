"""The opening's copy and participant record, cast into the press floor."""
from math import sin, pi


def build(kit):
    portrait = kit.orientation == "vertical"
    cast = kit.material("Worn marine steel", "#2F434E", roughness=.49, metallic=.41)
    iron = kit.material("Dark tool iron", "#192825", roughness=.58, metallic=.34)
    stock = kit.material("Ivory copy board", "#EEDBC0", roughness=.85, bump=(144,.024))
    oxide = kit.material("Brass trim", "#A28053", roughness=.47, metallic=.61)
    stone = kit.material("Dark quarried floor", "#4E494F", roughness=.84, bump=(75,.07))
    red = kit.material("Oxblood moving proof block", "#9A342A", roughness=.53, coat=.25)
    glow = kit.material("Frosted guide light", "#F7E2AC", emission="#FFD791", emission_strength=.37)

    def plate(name,size,place,material,bevel=.06,parent=None):
        node=kit.box(name,size,place,material,bevel=bevel)
        if parent is not None:
            kit.parent(node,parent)
        return node

    def label(key,parent,x,y,z,w,h,size):
        node=kit.empty("Type bed " + key,(x,y,z))
        node["lettering"]=key
        node["lineWidth"]=w
        node["columnHeight"]=h
        node["typeSize"]=size
        kit.parent(node,parent)

    def register(name,x,z,w,h):
        case=kit.empty(name,(x,0,z))
        plate(name+" cast recess",(w+.38,1.01,h+.48),(x,.48,z),cast,.123,case)
        plate(name+" brass bevel",(w+.16,.26,h+.15),(x,-.037,z),oxide,.076,case)
        plate(name+" ivory insert",(w,.15,h),(x,-.18,z),stock,.058,case)
        for edge in (-1,1):
            plate(name+" clamp",(.20,.17,.53),(x+edge*(w/2-.02),-.27,z-.45),iron,.037,case)
            foot_y = .83 if portrait and name == "Opening brief" else .32
            plate(name+" foot",(.38,1.15,.70),(x+edge*w*.35,foot_y,z-h/2-.41),cast,.053,case)
        return case, x-w/2+.34, z+h/2, w-.63

    plate("Limestone under the opening press",(34,29,.55),(0,2,-.36),stone,.145)
    plate("Workshop wall behind both proof presses",(27,.65,13),(0,4,5.97),iron,.14)
    for x in range(-12,13,3):
        plate("Standing seam",(.17,.50,12),(x,3.61,5.58),cast,.032)
        plate("Pavement joint",(.035,25,.018),(x,.22,-.078),iron,.006)
    for z in [1.08,4.81,9.97]:
        plate("Conduit behind the proof cases",(27,.19,.12),(0,3.68,z),oxide,.025)
    for y in [-2.55,-1.91]:
        plate("Rail through the proof room",(27,.105,.13),(0,y,.13),oxide,.03)
    for i in range(40):
        plate("Rail sleeper",(.13,1.09,.075),(-9.34+i*.47,-2.23,.065),iron,.022)

    if portrait:
        intro, x, z, width=register("Opening brief",-.13,6.30,6.01,3.50)
        quote, qx, qz, qw=register("Participant record",.24,2.92,5.73,2.68)
    else:
        intro, x, z, width=register("Opening brief",-3.68,4.40,7.35,4.18)
        quote, qx, qz, qw=register("Participant record",3.96,3.87,6.54,3.52)
    label("label",intro,x,-.37,z-.62,width,.45,.27 if portrait else .30)
    label("lead",intro,x,-.37,z-(1.06 if portrait else 1.20),width,1.43 if portrait else 1.80,.32 if portrait else .36)
    label("gloss",intro,x,-.37,z-(2.76 if portrait else 3.18),width,.46,.222 if portrait else .253)
    label("participant-heading",quote,qx,-.37,qz-.58,qw,.42,.268 if portrait else .313)
    label("quotation",quote,qx,-.37,qz-(.98 if portrait else 1.17),qw,.94,.37 if portrait else .435)
    label("attribution",quote,qx,-.37,qz-(1.99 if portrait else 2.46),qw,.61,.221 if portrait else .265)

    for x in (-5.9,5.7):
        plate("Bracket around the proofreading lamp",(.19,.42,2.5),(x,2.45,7.25),oxide,.046)
        plate("Working lamp shade",(1.75,.72,.43),(x,2.2,6.14),cast,.082)
        plate("Frosted light beneath the shade",(1.47,.43,.17),(x,2.08,5.94),glow,.056)

    block=kit.empty("Roving proof package",(-2.36,-2.21,.39))
    plate("Moving proof base",(1.21,.83,.29),(-2.36,-2.21,.39),red,.091,block)
    plate("Sealed typescript",(.70,.47,.043),(-2.36,-2.21,.55),stock,.033,block)
    kit.animate(block,"location",lambda t:(-2.36+4.46*t,-2.21,.39))
    kit.area("Warm proofreading key",(-4.3,-5.9,8.7),(0,0,4.12),1320,"#FFF1DE",6.4)
    kit.area("Cool machine fill",(5.6,1.85,8.28),(0,-.5,3.8),1150,"#94BCFF",4.27)
    kit.world("#284A69",.34)
    origin = (1.13,-14.92,4.85) if portrait else (1.60,-19.05,6.20)
    target = (0,-.25,4.48) if portrait else (0,-.37,3.92)
    camera=kit.camera(origin,target,lens=37)
    kit.animate(camera,"location",lambda t:(origin[0]+.47*sin(pi*t/2),origin[1]+.47*t,origin[2]+.13*t))
    kit.scene.frame_set(1)
    kit.render(engine="EEVEE",look="AgX - Medium High Contrast",exposure=.2,motion_blur=False)
