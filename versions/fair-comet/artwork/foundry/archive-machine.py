"""An original dovetail elevator for the Found42 operator-note archive."""
from math import cos, sin, pi

def build(kit):
    iron = kit.material("Blue-black sand-cast transmission iron","#263744",roughness=.43,metallic=.55)
    brass = kit.material("Turned phospor bronze","#A37B4D",roughness=.37,metallic=.62)
    steel = kit.material("Satin oil-darkened spindles","#4B646F",roughness=.42,metallic=.71)
    red = kit.material("Oxblood ceramic enamel","#A72D26",roughness=.34,coat=.36)
    ivory = kit.material("Pale reading indicator glass","#EABC79",roughness=.35,emission="#FFCB87",emission_strength=.45)

    def cube(name, size, at, finish, chamfer=.042, parent=None):
        node=kit.box(name,size,at,finish,bevel=chamfer)
        if parent is not None:
            kit.parent(node,parent)
        return node

    def wheel(name, center, radius, teeth, finish, turn):
        x,y,z=center
        root=kit.empty(name,center)
        root["wheel"]=name
        rim=kit.cylinder(name+" drum",radius,.18,center,finish,rotation=(90,0,0),segments=48)
        kit.parent(rim,root)
        for i in range(teeth):
            angle=i*2*pi/teeth
            tab=cube(name+" machined gear tooth",
                (.119,.22,.215),
                (x+radius*sin(angle),y,z+radius*cos(angle)),finish,.017)
            tab.rotation_euler[1]=angle
            kit.parent(tab,root)
        for i in range(6):
            angle=i*pi/3
            plug=kit.cylinder(name+" seated pin",.063,.142,
                (x+radius*.66*sin(angle),y-.15,z+radius*.66*cos(angle)),
                steel,rotation=(90,0,0),segments=14)
            kit.parent(plug,root)
        axle=kit.cylinder(name+" front spindle",radius*.34,.34,(x,y-.24,z),iron,
            rotation=(90,0,0),segments=28)
        kit.parent(axle,root)
        kit.animate(root,"rotation_euler",lambda t:(0,turn*t,0))

    cube("Archive assembly mounting spine",(2.58,.56,8.6),(0,.58,0),iron,.109)
    for edge in (-1,1):
        cube("Dovetail steel slide",(0.31,.38,9.35),(edge*1.0,.14,0),steel,.062)
        cube("Brass capture strip",(0.093,.25,9.11),(edge*0.83,-.01,0),brass,.021)
        for n in range(9):
            z=-4.06+n*1.02
            cube("Fixed rail bolt",(0.16,.09,.17),(edge*.97,-.09,z),brass,.02)
    wheel("Primary archive gearbox",(-.17,-.10,2.38),.72,18,brass,pi*2)
    wheel("Return archive gearbox",(.51,-.04,1.42),.49,14,steel,-pi*2.8)
    for z in (-3.69,-1.98,-.27):
        cube("Carrier service box",(1.48,.41,.45),(0,-.10,z),iron,.062)
        cube("Frosted signal window",(.46,.063,.11),(0,-.35,z+.02),ivory,.039)
    carrier=kit.empty("Animated docket carriage",(0,-.17,-2.94))
    carrier["archiveCarrier"]=True
    cube("Carriage bracket",(1.56,.67,.64),(0,-.17,-2.94),red,.091,carrier)
    cube("Carriage pull",(.51,.18,.16),(0,-.52,-2.94),brass,.051,carrier)
    kit.animate(carrier,"location",lambda t:(0,-.17,-3.7+3.85*t))
    kit.world("#233A56",.42)
    kit.area("Warm soft light",(-2,-5,5),(0,0,0),760,"#FFDEC0",5)
    kit.area("Glancing edge",(4,2,2.4),(0,0,0),760,"#A5C9FF",3)
    kit.camera((.87,-16,1.87),(0,0,0),lens=42)
    kit.scene.frame_set(1)
    kit.render(engine="EEVEE",look="AgX - Medium High Contrast",exposure=.34,motion_blur=False)
