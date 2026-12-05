"""An original bronze belt for the Found42 company marks."""
from math import pi

def build(kit):
    iron=kit.material("Glazed blue-black iron","#253A41",roughness=.44,metallic=.47)
    brass=kit.material("Foundry bronze","#AB8556",roughness=.37,metallic=.54)
    dark=kit.material("Black toothed belt","#19272B",roughness=.60,metallic=.13)
    milk=kit.material("Opal in the task-light cove","#FFE0AE",roughness=.42,emission="#FFD498",emission_strength=.59)
    red=kit.material("Lacquer safety stop","#AF4437",roughness=.32,coat=.36)

    def block(name, size, pos, finish, bevel=.05):
        return kit.box(name,size,pos,finish,bevel=bevel)

    block("Back of the company register",(11.0,.90,3.34),(0,.57,0),iron,.18)
    block("Cove over the company nametags",(11.0,1.32,.66),(0,-.30,1.41),iron,.16)
    block("Task light under cove",(9.78,.23,.08),(0,-.87,1.10),milk,.035)
    block("Lip of the iron carrying bed",(11.0,1.44,.62),(0,-.34,-1.42),dark,.13)
    block("Brass lip at the edge of the register",(10.62,.13,.16),(0,-1.07,-1.07),brass,.038)
    block("Place where the badges travel",(10.52,.23,.48),(0,-.42,-.78),brass,.073)
    for side in (-1,1):
        x=side*4.99
        block("Iron cast bearing assembly",(.45,1.53,2.51),(x,-.28,-.037),iron,.15)
        drum=kit.empty("Belt roller "+str(side),(x,-.65,-.78))
        kit.parent(kit.cylinder("Steel guide roller",.44,.38,(x,-.65,-.78),brass,rotation=(90,0,0),segments=32),drum)
        kit.parent(block("Amber driving slot",(.058,.07,.33),(x,-.876,-.78),dark,.023),drum)
        kit.animate(drum,"rotation_euler",lambda t,side=side:(0,side*2*pi*t,0))
        block("Red casing end stop",(.25,.14,.34),(x,-.83,.85),red,.055)
    for i in range(18):
        x=-4.96+.58*i
        block("Seated drive screw",(.18,.092,.103),(x,-1.159,-1.07),brass,.027)
    kit.camera((2.47,-15.6,4.18),(0,-.08,-.06),lens=41)
    kit.area("Warm key along the bed",(-3.23,-4.8,5.92),(0,0,0),1290,"#FFE1B7",4.9)
    kit.area("Winter edge across iron",(4.26,2.28,4.49),(0,0,0),960,"#B9D6FF",4.2)
    kit.world("#243D54",.47)
    kit.render(engine="EEVEE",look="AgX - Medium High Contrast",exposure=.27)
