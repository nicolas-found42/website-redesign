"""Carousel of rotating testimonial leaves, with a locked reading position."""
from math import cos, pi, sin

STOPS = 5
STEP = 2 * pi / STOPS
RADIUS = 1.45

def build(kit):
    iron = kit.material("Foundry green black iron", "#293D42", roughness=.45, metallic=.34, coat=.23)
    black = kit.material("Blackened steel chains", "#19242B", roughness=.49, metallic=.48)
    brass = kit.material("Lathe-cut bronze", "#B68D51", roughness=.37, metallic=.52)
    red = kit.material("Red glazed detent", "#9F3D32", roughness=.34, coat=.41)
    ivory = kit.material("Warm white letter stock", "#EFDFC3", roughness=.75, bump=(87,.035))
    lamp = kit.material("Milky glass task light", "#FCDFB3", roughness=.42, emission="#FFD79E", emission_strength=.62)
    wood = kit.material("Oiled walnut", "#553423", roughness=.61, bump=(81,.055))

    def casting(name, size, pose, finish, radius=.055, parent=None):
        item = kit.box(name, size, pose, finish, bevel=radius)
        if parent is not None:
            kit.parent(item, parent)
        return item

    casting("Back of testimony cabinet", (8.8,.65,4.9), (0,1.13,0), iron,.2)
    casting("Carved walnut bottom tray", (8.76,2.48,.44), (0,.33,-2.43), wood,.14)
    casting("Black enamel crown", (8.58,1.30,.31), (0,0,2.28), black,.13)
    casting("Milk-glass letter wash", (6.45,.17,.11), (0,-.56,2.13), lamp,.045)
    casting("Curved upper hood", (7.03,1.20,.85), (0,-.95,1.65), iron,.29)
    casting("Lower inspection worktop", (7.52,1.46,.68), (0,-1.26,-1.69), wood,.19)
    casting("Lower bronze throat", (6.73,.075,.108), (0,-1.88,-1.31), brass,.03)
    casting("Submerged inspection lamp", (6.33,.13,.089), (0,-1.49,1.254), lamp,.035)
    casting("Bronze lip along tray", (8.38,.15,.10), (0,-.85,-2.22), brass,.04)
    for side in (-1,1):
        x=side*3.88
        casting("Raked cast yoke", (.48,2.04,4.27), (x,.22,-.025), iron,.14)
        casting("Inner polished guide", (.08,1.73,3.89), (side*3.53,.23,-.03), brass,.035)
        kit.cylinder("Shouldered roller bearing", .65,.35,(x,-.01,0), black, rotation=(0,90,0), segments=36)
        kit.cylinder("Turned bearing cap", .35,.40,(x+side*.22,-.01,0), brass, rotation=(0,90,0), segments=36)
        for z in (-1.58,-.93,1.07,1.72):
            kit.cylinder("Slotted mounting bolt", .082,.065,(x,-.82,z), brass, rotation=(90,0,0), segments=16)

    rotor=kit.empty("Five-position carrier")
    kit.parent(kit.cylinder("Square-key roller shaft", .28,7.55,(0,0,0), brass, rotation=(0,90,0), segments=32),rotor)
    for side in (-1,1):
        x=side*3.27
        for i in range(STOPS):
            angle=i*STEP
            spoke=kit.box("Link to hinged leaf", (.16,.19,1.2), (x,-.82*cos(angle),.82*sin(angle)), black, rotation=(-pi/2-angle,0,0), bevel=.035)
            kit.parent(spoke,rotor)
    for i in range(STOPS):
        angle=i*STEP
        y=-RADIUS*cos(angle)
        z=RADIUS*sin(angle)
        seat=kit.empty("Testimonial leaf "+str(i+1), (0,y,z))
        kit.parent(seat,rotor)
        casting("Dimensional steel folio", (6.2,.24,1.82), (0,y,z-.13), black,.11,seat)
        casting("Border of cast bronze", (6.13,.17,1.74), (0,y-.145,z-.13), brass,.08,seat)
        casting("Letter face", (6.00,.12,1.63), (0,y-.232,z-.13), ivory,.063,seat)
        for side in (-1,1):
            pin=kit.cylinder("Exposed hinge", .103,.55,(side*3.21,y,z+.47), brass, rotation=(0,90,0), segments=24)
            kit.parent(pin,seat)
        kit.key(seat,"rotation_euler",[(0,(0,0,0)),(.27,(0,0,0)),(.59,(STEP*.96,0,0)),(.71,(STEP,0,0)),(1,(STEP,0,0))])

    kit.key(rotor,"rotation_euler",[(0,(0,0,0)),(.28,(0,0,0)),(.63,(-STEP*.98,0,0)),(.73,(-STEP,0,0)),(1,(-STEP,0,0))])
    lever=kit.empty("Lever release hinge",(3.28,-.85,-1.88))
    casting("Red glazed lever", (.62,.43,.28), (3.28,-1.21,-1.86), red,.075,lever)
    kit.key(lever,"rotation_euler",[(0,(0,0,0)),(.15,(0,0,0)),(.28,(-.30,0,0)),(.55,(-.30,0,0)),(.72,(0,0,0)),(1,(0,0,0))])
    kit.camera((4.43,-13.14,3.82),(0,-.27,0),lens=43)
    kit.area("Warm spill along the reading station",(-3.5,-4.9,5.5),(0,0,0),1250,"#FFE2BD",4.8)
    kit.area("Blue edge in the bronze", (3.63,2.5,3.8),(0,0,0),960,"#AAC7FF",3.2)
    kit.area("Soft front bounce",(1.5,-4,-.92),(0,0,0),410,"#D6E1FF",4)
    kit.world("#263D54",.48)
    kit.render(engine="EEVEE",look="AgX - Medium High Contrast",exposure=.29,motion_blur=False)
