"""Three original inspection cradles on one continuous workbench."""
from math import pi, sin

def build(kit):
    enamel=kit.material("Green-grey glazed press iron","#344F56",roughness=.42,metallic=.27,coat=.23)
    black=kit.material("Blackened steel dovetails","#18262C",roughness=.45,metallic=.66)
    brass=kit.material("Turned bronze shaft","#B18C55",roughness=.47,metallic=.59)
    wood=kit.material("Carved walnut insertion plate","#694A36",roughness=.59,bump=(84,.055))
    red=kit.material("Red working blocks","#AF3B32",roughness=.4,coat=.34)
    warm=kit.material("Milk glass inspection light","#F4D39F",roughness=.62,emission="#FFD391",emission_strength=.67)

    def block(name,size,pos,finish,chamfer=.05,parent=None):
        node=kit.box(name,size,pos,finish,bevel=chamfer)
        if parent is not None:
            kit.parent(node,parent)
        return node

    block("Long split face of the inspection bench",(10.1,1.55,.40),(0,0,-.91),wood,.12)
    block("Tapered iron bench rail",(10.37,.39,.49),(0,-.61,-.81),black,.08)
    block("Brass operating line",(10.66,.116,.136),(0,-.86,-.59),brass,.025)
    for i in range(16):
        x=-4.69+i*.63
        block("Exposed bolt along the operating line",(.16,.10,.11),(x,-.945,-.59),brass,.023)
    for index,x in enumerate((-3.28,0,3.28)):
        frame=kit.empty("Inspection cradle "+str(index+1),(x,0,-.47))
        for side in (-1,1):
            block("Tempered spindle support",(.24,.69,1.78),(x+side*1.13,0,-.01),enamel,.076,frame)
            block("Crosswise bench bearing",(.43,.91,.34),(x+side*1.13,-.03,-.60),black,.047,frame)
        block("Lacquered cantilever arm",(2.64,.58,.34),(x,-.09,.94),enamel,.095,frame)
        block("Flush light in the bottom of the arm",(1.89,.37,.086),(x,-.145,.728),warm,.036,frame)
        block("Dovetail receiver on the bench",(1.91,.99,.28),(x,-.11,-.57),black,.082)
        if index == 0:
            sample=kit.empty("Decision spindle",(x,-.37,-.33))
            kit.parent(kit.cylinder("Decision wheel",.51,.29,(x,-.57,.04),red,rotation=(90,0,0),segments=32),sample)
            for y,z in ((-.72,.24),(-.72,-.19)):
                block("Pale notch",(.35,.043,.079),(x,y,z),warm,.031,sample)
            kit.animate(sample,"rotation_euler",lambda t:(0,-pi*t,0))
        elif index == 1:
            for n in range(3):
                seat=kit.empty("Shared specimen block "+str(n+1),(x,-.44,-.40))
                block("Hand working specimen",(1.47-n*.21,.46,.20),(x,-.48,-.41+n*.218),brass if n==1 else red,.059,seat)
                kit.animate(seat,"location",lambda t,n=n,x=x:(x+.124*sin((t+n*.1)*pi),-.44,-.40))
        else:
            assembly=kit.empty("Builder's turning fixture",(x,-.51,-.26))
            kit.parent(kit.cylinder("Raised ferrule in builder station",.44,.81,(x,-.51,-.26),red,rotation=(90,0,0),segments=26),assembly)
            block("Pale running mark",(.104,.049,.62),(x,-.94,-.263),warm,.035,assembly)
            kit.animate(assembly,"rotation_euler",lambda t:(0,pi*1.52*t,0))
        kit.animate(frame,"location",lambda t,i=index:((-3.28,0,3.28)[i],0,-.47+.04*sin(pi*t)))
    kit.area("Warm room key",(-3,-4,5.8),(0,0,0),1100,"#FFE1B9",5)
    kit.area("Cool side spill",(4.4,2.1,3.2),(0,0,0),870,"#A9CAFF",4.2)
    kit.world("#1C4256",.46)
    kit.camera((1.22,-13.38,4.07),(0,0,-.16),lens=43)
    kit.scene.frame_set(1)
    kit.render(engine="EEVEE",look="AgX - Medium High Contrast",exposure=.31,motion_blur=False)
