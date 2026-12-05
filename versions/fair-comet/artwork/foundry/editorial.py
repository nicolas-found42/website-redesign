"""Connected Found42 operator standards and editorial proof rooms."""
from math import cos, pi, sin


def build(kit):
    portrait = kit.orientation == "vertical"
    concrete = kit.material("Oyster enamel concrete", "#C5B294", roughness=.83)
    steel = kit.material("Indigo cast steel", "#213442", roughness=.38, metallic=.38, coat=.21)
    iron = kit.material("Cast iron", "#1A2228", roughness=.48, metallic=.38)
    brass = kit.material("Machine brass", "#B89052", roughness=.32, metallic=.65)
    signal = kit.material("Signal lacquer", "#AD292B", roughness=.31, coat=.42)
    paper = kit.material("Uncoated proof", "#FFF0C8", roughness=.67)
    maple = kit.material("Warm oxide joinery", "#664038", roughness=.67)
    seam = kit.material("Grouted foundation", "#3A2B2A", roughness=.91)
    porcelain = kit.material("Porcelain lamps", "#F8ECCA", roughness=.23,
                             emission="#FFE1AB", emission_strength=.75)

    def box(name, dims, pos, material, bevel=.045, parent=None):
        mesh = kit.box(name, dims, pos, material, bevel=bevel)
        if parent is not None:
            kit.parent(mesh, parent)
        return mesh

    def text(value, pos, size, material, parent=None):
        mesh = kit.text(value, size, pos, rotation=(90,0,0), material=material,
                        extrude=.031 if size>.4 else .012,
                        bevel=.009 if size>.4 else .003, align="LEFT")
        mesh.data.resolution_u = 7
        mesh.data.bevel_resolution = 1
        if parent is not None:
            kit.parent(mesh, parent)
        return mesh

    def button(name, action_id, target, x, y, z, width, height=.58, angle=0,
               material=brass, ink=iron):
        root = kit.empty(name, (x, y, z))
        root["actionId"] = action_id
        root["nativeTarget"] = target
        face = box(name+" face", (width, .30, height), (x,y,z), material, .067, root)
        face["hitSurface"] = True
        text(name, (x-width/2+.21, y-.18, z-.065), .254, ink, root)
        root.rotation_euler.z = angle
        return root

    box("Two-room foundation", (18.4,10,.7),(4.5,0,-.37),seam,.22)
    for x, colour in ((0,steel),(9,maple)):
        box("Oyster cast paving",(8.94,9.55,.25),(x,0,.07),concrete,.08)
        rear_height = 8.80 if portrait and x==9 else 5.66
        box("Rear cast wall",(8.94,.31,rear_height),(x,3.72,rear_height/2+.08),colour,.05)
        box("Back kickplate",(8.93,.12,.26),(x,3.53,.35),brass,.021)
        for i in range(4):
            box("Floor tile separator",(.024,9.4,.004),(x-3.4+2.26*i,-.04,.198),seam,.004)
        for i in range(6):
            box("Wall panel seam",(.021,.015,rear_height-.11),(x-4.1+1.65*i,3.557,rear_height/2+.07),iron,.003)
    box("Cantilever cast footing",(1.28,1.12,.48),(4.5,2.99,.28),iron,.079)
    box("Bridge load column",(.77,.82,5.34),(4.5,2.99,2.95),steel,.11)
    box("Cantilever bridge header",(.92,6.43,.53),(4.5,-.11,5.41),steel,.087)
    box("Bridge lower brass channel",(.74,6.14,.077),(4.5,-.13,5.12),brass,.024)
    for y in (-2.45,-.31,1.83):
        box("Bridge porcelain downlight",(.65,.83,.10),(4.5,y,5.05),porcelain,.052)
    for y in (-2.80,-1.48,-.16,1.16,2.48):
        box("Bridge weld plate",(.016,.052,.35),(4.033,y,5.39),iron,.008)
    brace=box("Cantilever backing gusset",(.43,.31,2.12),(4.5,2.32,4.72),steel,.066)
    brace.rotation_euler.x=pi/4
    box("Track room threshold",(.14,4.70,.05),(4.5,-2.29,.227),brass,.013)
    for i,y in enumerate((-3.9,-3.62,-1.73,-1.45)):
        box("Threshold flush marker",(.24,.09,.025),(4.5,y,.265),signal if i%2==0 else paper,.011)
    for y in (-2.99,-2.15):
        box("Unbroken transfer rail",(16.30,.14,.19),(4.5,y,.37),iron,.043)
        box("Rail crown brass",(16.30,.071,.023),(4.5,y,.478),brass,.012)
    for i in range(23):
        box("Rail tie",(.156,1.18,.077),(-3.42+i*.718,-2.57,.29),steel,.031)

    def pack_room(name, origin, before):
        if not portrait:
            return
        station = kit.empty(name, origin)
        for obj in kit.scene.objects:
            if obj.name not in before and obj != station and obj.parent is None:
                kit.parent(obj, station)
        station.scale = (.82, 1, 1.14)

    about_before=set(kit.scene.objects.keys())
    # About. An operator's station, with real native destinations on its hardware.
    x = -.22
    box("Proof console bed",(6.87,1.83,.40),(x,.42,.57),iron,.14)
    box("Proof console sheet-metal face",(6.76,.64,2.52),(x,1.38,1.73),steel,.117)
    for side in (-1,1):
        px=x+side*3.23
        box("Console stepped side cheek",(.49,1.30,3.64),(px,1.40,2.14),steel,.092)
        for z in (1.,2.11,3.42):
            kit.cylinder("Console fastener",.108,.083,(px,.724,z),brass,
                         rotation=(90,0,0),segments=14)
    if portrait:
        box("Operator standard header",(6.96,.41,1.58),(x,1.19,4.28),iron,.113)
        box("Header crown line",(6.56,.096,.09),(x,.948,5.05),brass,.017)
        text("WHO WE ARE",(-3.25,.948,4.81),.211,brass)
        text("Built for",(-3.25,.932,4.32),.62,paper)
        text("operators.",(-3.25,.932,3.76),.58,paper)
    else:
        box("Operator standard header",(6.96,.41,1.12),(x,1.19,4.25),iron,.113)
        box("Header crown line",(6.56,.096,.09),(x,.948,4.79),brass,.017)
        text("WHO WE ARE",(-3.25,.948,4.57),.211,brass)
        text("Built for operators.",(-3.25,.930,4.01),.69,paper)
    text("Useful. Testable. Owned.",(-2.91,1.038,2.61),.377,paper)
    operator_cards = (
        ("Start narrow","One meaningful workflow"),
        ("Design for failure","Know where it can break"),
        ("Leave capability","Teams own and improve")
    )
    for i,(title, subline) in enumerate(operator_cards):
        cx=-2.30+i*2.14
        box("Recessed principle cell",(1.96,.25,1.10),(cx,.989,1.80),iron,.062)
        box("Principle enamel face",(1.82,.09,.90),(cx,.843,1.80),steel,.039)
        box("Indicator slit",(.27,.06,.075),(cx+.59,.778,2.11),signal if i==1 else brass,.018)
        text(title,(cx-.79,.763,1.81),.185,paper)
        text(subline,(cx-.79,.760,1.56),.124,brass)
    founder=button("Meet Richard Achée","about-founder","/about/#founder",
                   -1.59,.50,.94,2.99,material=signal,ink=paper)
    button("Operator notes","about-blog","/blog/",1.56,.50,.94,2.34)

    pack_room("Operator portrait layout",(x,1.5,.36),about_before)
    editorial_before=set(kit.scene.objects.keys())
    # Blog. The line feeds a large proof roller beside three stacked reading plates.
    sx = 9.0
    box("Editorial steel lower frame",(6.94,1.66,.38),(sx,1.58,.50),iron,.13)
    if portrait:
        box("Editorial oxide top case",(6.92,.92,6.99),(sx,2.18,4.02),maple,.185)
        box("Tabulated print casing",(6.79,.32,1.39),(sx,1.56,6.72),iron,.122)
        text("OPERATOR NOTES",(5.94,1.357,7.13),.215,brass)
        text("Useful thinking,",(5.94,1.333,6.69),.595,paper)
        text("plainly written.",(5.94,1.328,6.16),.58,paper)
        box("Editorial right track",(.395,.31,4.54),(11.83,1.56,3.45),iron,.076)
        for stop in (1.71,3.47,5.23):
            box("Editorial rail brass stop",(.53,.10,.112),(11.83,1.354,stop),brass,.024)
        paper_edge_z=5.88
    else:
        box("Editorial oxide top case",(6.92,.92,4.08),(sx,2.18,2.85),maple,.185)
        box("Tabulated print casing",(6.79,.32,1.25),(sx,1.56,4.52),iron,.122)
        text("OPERATOR NOTES",(5.94,1.357,4.91),.192,brass)
        text("Useful thinking,",(5.94,1.333,4.52),.574,paper)
        text("plainly written.",(5.94,1.328,4.01),.564,paper)
        paper_edge_z=3.71
    for i in range(4):
        box("Paper edge line",(6.65,.111,.019),(sx,1.34,paper_edge_z+i*.034),brass,.008)
    roller_z=3.66 if portrait else 2.51
    roller=kit.empty("Editorial proof roller",(11.84,1.15,roller_z))
    roll=kit.cylinder("Driven proof roller",.57,.56,(11.84,1.15,roller_z),steel,
                      rotation=(90,0,0),segments=32)
    kit.parent(roll,roller)
    for i in range(7):
        a = i*2*pi/7
        tooth=box("Roller brass rib",(.105,.11,.48),
                  (11.84+.28*cos(a),.836,roller_z+.28*sin(a)),brass,.024,roller)
        tooth.rotation_euler.y = -a+pi/2
    kit.parent(kit.cylinder("Editorial axle cap",.182,.18,(11.84,.755,roller_z),
                            signal,rotation=(90,0,0),segments=20),roller)
    stories = (
        ("Guardrail to Greenlight","Reduce Shadow AI Risk"),
        ("Verifiable AI Delegation","Preventing the Moral Crumple Zone"),
        ("Partner Architecture","Make contributors more powerful"),
    )
    trays = []
    for i,(method, description) in enumerate(stories):
        px = 8.62
        pz = (5.45, 3.63, 2.06)[i] if portrait else 3.29-i*.753
        tray = kit.empty("Editorial plate "+str(i+1),(px,1.14,pz))
        tray["actionId"] = "blog-essay-"+str(i+1)
        tray["nativeTarget"] = "/blog/#essays"
        tray["articleIndex"] = i
        box("Editorial plate drawer",(4.94,.40,1.02 if portrait else .66),(px,1.14,pz),steel,.070,tray)
        face = box("Editorial plate face",(4.64,.10,.86 if portrait else .53),(px-.055,.845,pz),paper,.052,tray)
        face["hitSurface"] = True
        text(method,(px-2.11,.765,pz+.073 if portrait else pz+.032),.29 if portrait else .247,iron,tray)
        text(description,(px-2.11,.759,pz-.187 if portrait else pz-.157),.146 if portrait else .119,iron,tray)
        box("Editorial plate latch",(.32,.18,.17),(px+2.08,.732,pz),signal,.043,tray)
        trays.append(tray)
    button_z=.62 if portrait else .78
    button("Read the notes","blog-essays","/blog/#essays",7.84,.45,button_z,2.69,
           material=signal,ink=paper)
    button("Meet the founder","blog-about","/about/#founder",10.74,.45,button_z,2.79)

    pack_room("Editorial portrait layout",(sx,1.5,.36),editorial_before)
    # Match the same dimensions, stripe, resting pitch and centerline as the three entrance rooms.
    carrier=kit.empty("Red transfer case",(-.10,-2.58,.598))
    box("Red transfer case", (1.85,.78,.24),(-.10,-2.58,.598),signal,.061,carrier)
    stripe=box("Broken-white registration stripe",(.75,.066,.015),
               (-.10,-2.58,.732),paper,.004,carrier)
    stripe.rotation_euler.z=pi/5
    text("42",(.49,-2.985,.547),.166,paper,carrier)

    def phase(t,start,end):
        n=max(0,min(1,(t-start)/(end-start)))
        return n*n*(3-2*n)

    def travel(points,t):
        f=phase(t,.28,.75)
        a,b=points
        return tuple(start+(end-start)*f for start,end in zip(a,b))

    def dolly(t):
        x,y,z=travel(port,t)
        lean=sin(pi*phase(t,.24,.77))**2
        return x+.25*phase(t,0,.19),y-1.82*lean,z-.85*lean

    def look(t):
        x,y,z=travel(aim,t)
        lean=sin(pi*phase(t,.27,.76))**2
        return x,y-.85*lean,z-.78*lean

    port = ((-2.19,-13.56,5.89),(9.92,-12.14,5.37))
    aim = ((-.14,-.48,2.31),(9.12,-.54,2.64))
    if portrait:
        port=((-1.26,-13.6,5.49),(9.70,-13.23,5.90))
        aim=((-.16,-.39,2.80),(9.06,-.39,4.05))
    camera = kit.camera(port[0],aim[0],lens=37 if not portrait else 35)
    kit.animate(camera,"location",dolly)
    kit.animate(kit.target_of(camera),"location",look)
    start_case=-.1
    kit.animate(carrier,"location",
        lambda t:(start_case+8.94*phase(t,.26,.65)+.51*phase(t,.78,.89),-2.58,.598))
    founder_base=founder.location.copy()
    kit.animate(founder,"location",lambda t:(founder_base.x,founder_base.y+.12*(phase(t,.10,.18)-phase(t,.20,.27)),founder_base.z))
    kit.animate(roller,"rotation_euler",lambda t:(0,5.1*phase(t,.63,.88),0))
    proof_base=trays[1].location.copy()
    kit.animate(trays[1],"location",lambda t:(proof_base.x,proof_base.y-.56*phase(t,.79,.92),proof_base.z))
    kit.world("#332E33",.34)
    kit.area("Warm light on operator standards",(-2.7,-5.9,8.43),(-.12,.6,1.9),2650,"#FFE7C3",6.3)
    kit.area("Editorial copper wash",(9.3,-5.37,8.45),(9.02,1.62,2.45),2400,"#FFCC98",5.7)
    kit.area("Cool edge run",(5.5,5.6,7.8),(4.5,.2,2.2),1850,"#B5D1FF",7.1)
    kit.scene.frame_set(1)
    kit.render(engine="EEVEE",exposure=.35,look="AgX - Medium High Contrast",motion_blur=True)
