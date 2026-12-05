"""Three connected working rooms, one traveling red case."""
from math import pi


def build_factory(kit):
    portrait = kit.orientation == "vertical"
    service_catalog = "Services landscape" in kit.brief["title"] or "Services portrait" in kit.brief["title"]
    concrete = kit.material("Oyster enamel concrete", "#C5B294", roughness=.83)
    cast = kit.material("Indigo cast steel", "#213442", roughness=.46, metallic=.36, coat=.20)
    ink = kit.material("Cast iron", "#1A2228", roughness=.50, metallic=.45)
    brass = kit.material("Machine brass", "#B89052", roughness=.31, metallic=.69)
    ox = kit.material("Signal lacquer", "#AD292B", roughness=.32, coat=.46)
    chalk = kit.material("Uncoated proof", "#FFF0C8", roughness=.64)
    amber = kit.material("Dispatch wood", "#664038", roughness=.67)
    seam = kit.material("Grouted foundation", "#3A2B2A", roughness=.91)
    glow = kit.material("Porcelain light", "#F8ECCA", roughness=.21, emission="#FFE1AB", emission_strength=.55)

    def cube(name, dims, pos, finish, bevel=.045, parent=None):
        obj = kit.box(name, dims, pos, finish, bevel=bevel)
        if parent is not None:
            kit.parent(obj, parent)
        return obj

    def label(words, pos, size, finish=chalk, rot=(90, 0, 0), parent=None):
        obj = kit.text(words, size, pos, rotation=rot, material=finish,
                       bevel=.012 if size>.45 else .004, extrude=.039 if size>.45 else .012, align="LEFT")
        obj.data.resolution_u = 7
        obj.data.bevel_resolution = 1
        if parent is not None:
            kit.parent(obj, parent)
        return obj

    cube("Long foundation", (28, 10, .7), (8.5, -.1, -.37), seam, .23)
    for i in range(3):
        x = i * 9
        cube("Ground with cast edge", (8.95, 9.6, .25), (x, 0, .07), concrete, .08)
        cube("Back wall", (8.95, .35, 5.6), (x, 3.7, 2.9), cast if i<2 else amber, .04)
        cube("Rear skirting", (8.94, .11, .35), (x, 3.46, .42), brass, .014)
        for j in range(4):
            cube("Tile grout", (.024, 9.3, .003), (x-4.08+j*2.09, -.05, .198), seam, .003)
        for j in range(5):
            cube("Wall expansion seam", (.02, .016, 5.5), (x-4.10+j*1.96, 3.512, 2.92), seam, .007)
    for x in [4.5, 13.5]:
        for y in [-3.85, 3.0]:
            cube("Cast portal foot", (1.22, 1, .41), (x, y, .3), ink, .076)
            cube("Portal column", (.82, .74, 5.2), (x, y, 2.92), cast, .115)
        cube("Low portal header", (1.18, 7.55, .83), (x, -.41, 5.43), cast, .13)
        for y in [1.9, -.3, -2.5]:
            cube("Portal downlight", (.75, .88, .10), (x, y, 4.99), glow, .08)
    for y in [-2.99, -2.15]:
        cube("Continuous running rail", (24.1, .14, .19), (8.55, y, .37), ink, .04)
        cube("Machined rail crown", (24.1, .075, .022), (8.55, y, .477), brass, .014)
    for i in range(33):
        cube("Rail tie", (.16, 1.20, .08), (-3.18+i*.72, -2.58, .29), cast, .034)

    # Strike bay. The offer is bolted to the feed staircase itself.
    for i, phrase in enumerate(("Automate the work.", "Build useful skills.", "Train teams.")):
        y = -.93+i*.63
        z = .58+i*.66
        cube("Beveled feed step", (6.27, 1.0, .57), (-.3, y, z), cast if i == 0 else ink, .094)
        label(phrase, (-3.14, y-.53, z-.11), .53, ox if i==0 else chalk)
    cube("Strike lintel", (6.20, 1.53, .88), (-.28, 1.82, 4.77), cast, .23)
    cube("Machined press label", (2.92, .12, .49), (-1.43, 1.02, 4.76), brass, .084)
    label("FOUND42", (-2.59, .924, 4.70), .40, ink)
    for x in [-3.03, 2.49]:
        cube("Arched press shoulder", (.81, 1.45, 4.22), (x, 1.89, 2.62), cast, .17)
        for z in [1.26, 2.69, 3.94]:
            kit.cylinder("Press head bolt", .14, .07, (x, 1.13, z), brass, rotation=(90,0,0), segments=16)
    camshaft = kit.empty("Strike flywheel pivot",(-3.08,1.03,3.33))
    kit.parent(kit.torus("Strike flywheel", .77, .121, (-3.08,1.03,3.33), brass,
                         rotation=(90,0,0)), camshaft)
    for i in range(3):
        spoke = cube("Spoke", (.105,.14,1.38),(-3.08,1.04,3.33),ink,.024,camshaft)
        spoke.rotation_euler.y = i*pi/3
    punch = kit.empty("Moving platen", (-.32, 1.33, 3.11))
    cube("Press platen", (4.62, 1.66, .45), (-.32, 1.33, 3.11), brass, .13, punch)
    for x in [-1.98, 1.33]:
        kit.parent(kit.cylinder("Press piston", .16, 1.14, (x, 1.18, 3.75), ink, segments=20), punch)
        for ring in range(6):
            kit.parent(kit.torus("Press spring", .20, .039, (x, 1.18, 3.36+ring*.105), brass), punch)
    stem = kit.empty("Workflows route lever", (3.30, -1.00, .93))
    stem["actionId"] = "workflows"
    cube("Route lever arm", (.30, .24, 2.00), (3.30, -1.00, 1.8), ink, .081, stem)
    cube("Vermilion grip", (.81, .45, .33), (3.3, -1.0, 2.71), ox, .12, stem)
    label("Workflows", (2.79,-1.28,2.54), .185, chalk, parent=stem)
    for i,(title,action_id) in enumerate((
        ("Talk to us","contact"), ("Free resources","resources"),
        ("Workshops","workshops"), ("Automations","automations"),
    )):
        x = -3.14+i*1.75
        pedestal = kit.empty("Route key "+action_id,(x,-4.00,.56))
        pedestal["actionId"] = action_id
        cube("Cast route key",(1.65,.56,.33),(x,-4.00,.56),
             ox if i==0 else brass,.073,pedestal)
        label(title,(x-.66,-4.13,.736),.217,
              chalk if i==0 else ink,rot=(0,0,0),parent=pedestal)

    # Assembly. A different silhouette seen over the tilt of the table.
    for x in [6.0, 12.0]:
        cube("Assembly table leg", (.62,.57,1.84),(x,.22,1.15),cast,.11)
        cube("Under-table crossbrace", (.35, 3.40, .35),(x,.35,.73),ink,.054)
    desk = cube("Broad glass proofing table", (7.48,4.40,.32), (9,.18,2.14), cast,.14)
    cube("Recessed ruler edge", (7.08,.14,.18),(9,-1.94,2.14),brass,.029)
    for i, word in enumerate(("Workshops","Workflows","Automations")):
        node = kit.empty("Assembly tab "+word,(6.68+i*2.29,-2.05,2.24))
        node["actionId"] = ["workshops-service","explore-workflows","automations-service"][i]
        cube("Table latch",(2.05,.58,.29),(6.68+i*2.29,-2.05,2.24),ox if i==1 else brass,.082,node)
        label(word,(5.89+i*2.29,-2.15,2.404),.266,chalk if i==1 else ink,
              rot=(0,0,0),parent=node)
    proof = kit.empty("Live assembled proof",(9,.23,2.35))
    cube("Pressed finished proof",(5.52,3.26,.11),(9,.23,2.35),chalk,.066,proof)
    if service_catalog:
        for i, phrase in enumerate(("Training, skills", "and automations", "for your real work.")):
            label(phrase,(6.46,1.28-i*.67,2.419),.50,ox if i==2 else ink,rot=(0,0,0),parent=proof)
        label("Five training tracks · Six delivery formats",(6.50,-1.02,2.419),.245,ink,rot=(0,0,0),parent=proof)
    else:
        label("Workflows",(6.46,1.27,2.416),1.0,ink,rot=(0,0,0),parent=proof)
        label("Make your expertise repeatable.",(6.46,.55,2.414),.37,ox,rot=(0,0,0),parent=proof)
        for i, word in enumerate(("Your brief and quality bar","Tailored design, build and testing","Skills and plugins the team can deploy")):
            label(word,(6.50,-.02-i*.42,2.418),.285,ink,rot=(0,0,0),parent=proof)
    for i in range(15):
        cube("Measurement tick",(.024,.20 if i%5 else .32,.009),(5.84+i*.43,-1.43,2.318),brass,.002)

    # Dispatch. Active drawers are part of the room wall, not a pedestal.
    cabinet_width = 5.82 if portrait else 7.60
    cabinet_height = 6.20 if portrait else 4.92
    wall_top = cabinet_height + .21
    width = cabinet_width - 1.36
    cube("Dispatch built-in wall",(cabinet_width,1.65,cabinet_height),
         (18.04,2.50,cabinet_height/2+.21),amber,.17)
    title_inset = .30 if portrait else .48
    label("Free resources",(18.04-cabinet_width/2+.52,1.63,wall_top-title_inset),
          .62 if portrait else .74,chalk)
    back_x = 19.02 if portrait else 19.72
    assembly_back=kit.empty("Return to assembly",(back_x,1.68,wall_top+.06))
    assembly_back["actionId"]="return-assembly"
    cube("Dispatch return plate",(2.75,.23,.39),(back_x,1.68,wall_top+.06),brass,.052,assembly_back)
    label("Return to assembly",(back_x-1.22,1.548,wall_top-.03),.190,ink,parent=assembly_back)
    drawers = []
    for i,line in enumerate(("AI Readiness Scorecard","C-Level AI Toolkit","AI Failure Modes Playbook",
                             "Claude skill packages","Strategic Advisor lesson")):
        x,z = 18.05,wall_top-.96-i*(.97 if portrait else .702)
        drawer = kit.empty("Dispatch drawer: "+line,(x,1.49,z))
        drawer["actionId"] = ["scorecard","toolkit","playbook","library","course"][i]
        face_height = .74 if portrait else .606
        cube("Drawer face",(width,.36,face_height),(x,1.50,z),cast,.075,drawer)
        cube("Drawer sides",(width-.18,1.36,face_height-.145),(x,2.08,z),amber,.060,drawer)
        plaque=cube("Resource label",(width-1.16,.10,face_height-.16),
                    (x-.4,1.302,z),brass,.046,drawer)
        plaque["hitSurface"]=True
        label(line,(x-width/2+.27,1.225,z-.065),.254 if portrait else .32,ink,parent=drawer)
        cube("Release latch",(.54,.34,.29),(x+width/2-.56,1.25,z),ox,.080,drawer)
        drawers.append(drawer)
    stand_offset = .52 if portrait else 0
    cube("Inspection stand",(3.34,1.50,.34),(16.52+stand_offset,-1.02,.91),cast,.112)
    cube("Inspection stand base",(1.15,1.02,.81),(16.52+stand_offset,-1.02,.49),ink,.142)
    cube("Inspection proof plates",(2.85,1.14,.125),(16.57+stand_offset,-1.02,1.142),chalk,.042)
    label("Start with the work.",(15.37+stand_offset,-1.17,1.218),.262,ink,rot=(0,0,0))

    carrier = kit.empty("Red transfer case",(-.1,-2.58,.53))
    cube("Red transfer case",(1.85,.78,.24),(-.1,-2.58,.53),ox,.061,carrier)
    stripe = cube("Broken-white registration stripe",(.75,.066,.015),(-.10,-2.58,.66),chalk,.004,carrier)
    stripe.rotation_euler.z = pi/5
    label("42",(.49,-2.985,.48),.166,chalk,parent=carrier)
    resource_gate = kit.empty("Dispatch route latch",(9.92,2.13,2.34))
    resource_gate["actionId"] = "dispatch"
    cube("Spring-loaded dispatch latch",(2.78,.48,.26),(9.92,2.13,2.34),ox,.081,resource_gate)
    label("Free resources",(8.83,2.014,2.485),.279,chalk,rot=(0,0,0),parent=resource_gate)
    strike_gate=kit.empty("Return to strike bay",(7.06,2.13,2.34))
    strike_gate["actionId"]="return"
    cube("Assembly return plate",(2.30,.46,.25),(7.06,2.13,2.34),brass,.074,strike_gate)
    label("Return to opening",(6.14,2.022,2.473),.208,ink,rot=(0,0,0),parent=strike_gate)

    def frame(t):
        return max(1,round(kit.scene.frame_end*t))

    def translate(obj, axis, frames):
        for t,v in frames:
            obj.location[axis] = v
            obj.keyframe_insert("location",frame=frame(t))

    translate(punch, 2, [(0,3.11),(.11,3.11),(.16,2.30),(.20,2.75),(.25,3.11),(1,3.11)])
    translate(carrier, 0, [(0,-.10),(.18,-.10),(.51,9.41),(.62,9.41),(.89,17.56),(1,17.56)])
    translate(proof, 1, [(0,.36),(.48,.36),(.53,.08),(.60,.23),(1,.23)])
    translate(drawers[0], 1, [(0,1.49),(.87,1.49),(.96,1.16),(1,1.22)])
    for phase, angle in [(0,0),(.09,-.04),(.14,.20),(.22,-.045),(.29,0),(1,0)]:
        stem.rotation_euler.x = angle
        stem.keyframe_insert("rotation_euler",frame=frame(phase))
    for phase, angle in [(0,0),(.09,0),(.23,pi),(.30,1.08*pi),(1,1.08*pi)]:
        camshaft.rotation_euler.y = angle
        camshaft.keyframe_insert("rotation_euler",frame=frame(phase))

    if portrait:
        cameras = [(-1.98,-15.4,6.12),(8.80,-7.96,12.65),(18.62,-11.72,5.04)]
        targets = [(.05,-.60,2.20),(9.02,-.07,1.96),(18.12,.33,3.20)]
    else:
        cameras = [(-3.82,-14.72,6.39),(8.38,-8.20,11.3),(19.28,-10.15,5.60)]
        targets = [(.14,-.34,2.0),(8.95,-.30,1.75),(18.00,.17,2.63)]

    def journey(points, t):
        first, start, end = (0, .15, .49) if t < .56 else (1, .61, .94)
        time = max(0, min(1, (t-start)/(end-start)))
        eased = time*time*(3-2*time)
        return tuple(a+(b-a)*eased for a,b in zip(points[first], points[first+1]))

    camera = kit.camera(cameras[0],targets[0],lens=37)
    kit.animate(camera,"location",lambda t: journey(cameras,t))
    kit.animate(kit.target_of(camera),"location",lambda t: journey(targets,t))

    kit.world("#BFCAE3",.20)
    kit.area("Strike amber window",(-3.2,-5.82,9.68),(.1,.2,1.5),2800,"#FFE7C3",6.1)
    kit.area("Daylight on assembly",(8.91,-5.17,10.21),(8.45,.26,2.15),2400,"#D7EDFD",6.8)
    kit.area("Dispatch amber strip",(17.3,-3.77,7.98),(17.90,2.2,2.4),1900,"#FFBF87",5.5)
    kit.area("Cobalt far edge",(15,5.90,7.70),(10,1.05,1.9),2250,"#B2CEFF",8.2)
    kit.scene.frame_set(1)
    kit.render(engine="EEVEE",exposure=.34,look="AgX - Medium High Contrast",motion_blur=False)


def build(kit):
    build_factory(kit)
