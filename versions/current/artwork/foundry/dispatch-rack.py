"""A four-compartment dispatch rack, machined from bronze and glazed iron."""
from math import cos, pi, sin

def build(kit):
    iron=kit.material("Blue black pressed iron","#28454E",roughness=.42,metallic=.46)
    bronze=kit.material("Oxidized bronze guides","#A9834F",roughness=.53,metallic=.64)
    red=kit.material("Oxblood wax enamel","#9A312B",roughness=.33,coat=.37)
    paper=kit.material("Laminated drafting stock","#F0D6AD",roughness=.76)
    deep=kit.material("Blackened cavity","#17272C",roughness=.56,metallic=.31)
    lamp=kit.material("Inspection glass","#FFE2B1",roughness=.36,emission="#FFD9A0",emission_strength=.62)
    wood=kit.material("Drawer bottom oak","#775038",roughness=.69,bump=(68,.073))

    def box(name,size,pos,m,edge=.06,root=None):
        part=kit.box(name,size,pos,m,bevel=edge)
        if root is not None:
            kit.parent(part,root)
        return part

    box("Reinforced back of the dispatch rack",(10.9,.92,2.8),(0,.48,0),iron,.18)
    box("Walnut lower traverse",(11.15,1.52,.33),(0,-.02,-1.63),wood,.12)
    box("Binding frame iron crown",(11.02,1.02,.44),(0,-.05,1.52),deep,.11)
    box("Ribbon of inspection glass",(8.72,.25,.099),(0,-.52,1.22),lamp,.035)
    for index, x in enumerate((-3.84,-1.28,1.28,3.84)):
        for side in (-1,1):
            box("Deep shelf separator",(.21,1.68,2.38),(x+side*1.13,-.15,0),iron,.07)
        box("Recess in the receiver",(2.05,.43,1.83),(x,.04,.07),deep,.09)
        box("Polished drawer runner",(1.95,1.09,.10),(x,-.56,-.81),bronze,.027)
        drawer=kit.empty("Archive carriage "+str(index+1),(x,-.49,-.55))
        box("Beveled archive drawer front",(1.93,.28,.47),(x,-.77,-.52),wood,.091,drawer)
        box("Ivory specimen bundle",(1.55,.53,.87),(x,-.59,.08),paper,.12,drawer)
        box("Red wax latch tab",(.54,.10,.25),(x,-.92,.35),red,.061,drawer)
        for k in range(3):
            box("Gathered paper edge",(1.41,.042,.04),(x,-.88,-.04+k*.155),bronze,.015,drawer)
        kit.animate(drawer,"location",lambda t,i=index,x=x:(x,-.49-.56*sin(pi*max(0,min(1,(t-i*.16)/.56)))**2,-.55))
        shaft=kit.cylinder("Release bearing",.244,.196,(x,-.995,-.55),bronze,rotation=(90,0,0),segments=32)
        kit.parent(shaft,drawer)
    box("Horizontal release linkage",(9.8,.17,.18),(0,-1.0,-1.27),bronze,.045)
    for i in range(17):
        x=-4.87+i*.61
        box("Fitted stud on linkage",(.14,.091,.09),(x,-1.14,-1.28),iron,.024)
    kit.camera((2.8,-13.4,4.2),(0,-.1,0),lens=44)
    kit.area("Warm ceiling key",(-3.7,-4.4,5.8),(0,0,0),1250,"#FFE4B9",4.8)
    kit.area("Cold edge out of the window",(4.05,2.0,4.1),(0,0,0),970,"#B2CCFF",3.9)
    kit.world("#273D54",.46)
    kit.render(engine="EEVEE",look="AgX - Medium High Contrast",exposure=.29)
