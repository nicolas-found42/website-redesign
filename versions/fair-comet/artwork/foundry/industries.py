"""The Found42 Proof Factory's three industry rooms.

Coordinates extend the factory rail gauge. The connector rail, registration stripe,
and bolted copy are modeled. Buttons carry actions consumed by the host website.
"""
from math import cos, pi, sin


def build(kit):
    portrait = kit.orientation == "vertical"
    concrete = kit.material("Oyster enamel concrete", "#C5B294", roughness=.77)
    cast = kit.material("Indigo cast steel", "#213442", roughness=.42, metallic=.32, coat=.20)
    ink = kit.material("Cast iron", "#1A2228", roughness=.54, metallic=.36)
    brass = kit.material("Machine brass", "#B89052", roughness=.30, metallic=.56)
    gold = kit.material("Brushed bronze trim", "#DAB179", roughness=.41, metallic=.38)
    ox = kit.material("Signal lacquer", "#AD292B", roughness=.29, coat=.46)
    chalk = kit.material("Uncoated proof", "#FFF0C8", roughness=.64)
    amber = kit.material("Dispatch wood", "#664038", roughness=.61)
    seam = kit.material("Grouted foundation", "#3A2B2A", roughness=.89)
    glass = kit.material("Indigo enamel", "#416984", roughness=.18, metallic=.42, coat=.30)
    glow = kit.material("Porcelain practical", "#F8ECCA", roughness=.29, emission="#FFE1AB", emission_strength=.54)
    blue = kit.material("Blue pilot lamp", "#BCDFFF", roughness=.30, emission="#91BFFF", emission_strength=.67)

    def box(name, dims, pos, finish, bevel=.055, parent=None):
        obj = kit.box(name, dims, pos, finish, bevel=bevel)
        if parent is not None:
            kit.parent(obj, parent)
        return obj

    def words(value, pos, size, finish=chalk, parent=None, rotation=(90, 0, 0), align="LEFT"):
        font = kit.text(value, size, pos, rotation=rotation, material=finish,
                        bevel=.008 if size < .39 else .014,
                        extrude=.011 if size < .39 else .032, align=align)
        font.data.resolution_u = 6
        font.data.bevel_resolution = 1
        if parent is not None:
            kit.parent(font, parent)
        return font

    def cylinder(name, radius, depth, pos, finish, parent=None, rotation=(90,0,0), segments=48):
        obj = kit.cylinder(name, radius, depth, pos, finish, rotation=rotation, segments=segments)
        if parent is not None:
            kit.parent(obj, parent)
        return obj

    def ring(name, radius, thickness, pos, finish, parent=None, rotation=(90,0,0)):
        obj = kit.torus(name, radius, thickness, pos, finish, rotation=rotation)
        if parent is not None:
            kit.parent(obj, parent)
        return obj

    def route(heading, x, y, z, width, action_id, href, red=False):
        height, depth = .59, .28
        room = 0 if x < 5 else 10 if x < 15 else 20
        if portrait:
            x_offset, z, width, height = {
                "contact": (-.15, .08, 6.66, 1.68),
                "training-tracks": (-2, -2.18, 3.91, 1.78),
                "scorecard": (2.28, -2.18, 3.22, 1.78),
            }[action_id]
            x, y, depth = room+x_offset, -4.65, .34
            box("Iron latch seat", (width+.19,.24,height+.12), (x,y+.13,z),
                ink, .11)
        pivot = kit.empty("Action • " + heading, (x,y,z))
        pivot["actionId"] = action_id
        pivot["href"] = href
        pivot["industry"] = "private-equity" if x < 5 else "portfolio-companies" if x < 15 else "b2b-saas"
        finish = ox if red else gold if portrait else brass
        face = box("Spring-loaded route face", (width,depth,height), (x,y,z),
                   finish, .106 if portrait else .062, pivot)
        face["hitSurface"] = True
        if portrait:
            words(heading,(x,y-depth/2-.022,z-.116),
                  .36 if red else .31,chalk if red else ink,pivot,align="CENTER")
            for edge in (-1, 1):
                cylinder("Recessed latch retaining pin",.061,.038,
                         (x+edge*(width/2-.20),y-depth/2-.013,z-height/2+.22),
                         gold if red else ink,pivot,segments=12)
        else:
            words(heading,(x-width/2+.15,y-.157,z-.085),.248,chalk if red else ink,pivot)
            cylinder("Action retaining pin",.046,.04,(x+width/2-.12,y-.154,z),
                     gold if red else ink,pivot,segments=12)
        return pivot

    def floor_and_rail():
        box("Full run of cast plinth", (30.8,9.2,.78),(10.1,.10,-.4),seam,.22)
        for i, x in enumerate((0,10,20)):
            box("Cast bay floor",(9.95,8.9,.23),(x,0,.08),concrete,.105)
            box("Foundry wall",(9.95,.35,5.26),(x,3.65,2.81),[ink,amber,cast][i],.09)
            box("Continuous machine skirting",(9.95,.09,.21),(x,3.43,.42),brass,.025)
            for j in range(5):
                box("Inset wall expansion seam",(.018,.037,5.14),(x-4.09+j*2.06,3.454,2.81),seam,.004)
                box("Cast floor expansion seam",(.019,8.64,.009),(x-4.16+j*2.07,-.05,.201),seam,.003)
            for j in range(8):
                box("Vent below rear decking",(.19,.08,.07),(x-4.16+j*.38,3.423,.73),ink,.02)
        for x in (4.99,14.99):
            box("Portal back pier",(.48,.83,5.07),(x,2.86,2.70),ink,.13)
            box("Cantilevered portal light beam",(.51,4.12,.51),(x,1.0,5.03),ink,.105)
            box("Portal illuminated hem",(.29,3.4,.08),(x,1.0,4.75),glow,.038)
        for y in (-2.99,-2.15):
            box("Running rail",(29.3,.14,.19),(10,y,.37),ink,.037)
            box("Machined rail crown",(29.3,.075,.022),(10,y,.478),brass,.007)
        for i in range(41):
            box("Rail sleeper",(.16,1.20,.08),(-4.35+i*.71,-2.58,.29),cast,.023)

    floor_and_rail()

    # Investment shop. The iris selects, the stamped carrier stays on the rail.
    box("Diligence drawbridge base",(8.4,2.45,.45),(-.35,1.13,.44),ink,.125)
    face_x = 2.73
    for z in (1.09,4.66):
        box("Diligence bolted mounting rail",(2.29,1.42,.28),(face_x,1.59,z),cast,.083)
    cylinder("Inboard lens shield",1.84,.54,(face_x,1.56,2.9),cast)
    ring("Exposed polished lens mounting",1.62,.14,(face_x,1.19,2.9),brass)
    cylinder("Blued lens back",1.29,.15,(face_x,1.12,2.9),glass)
    iris = kit.empty("First-pass screen rotor",(face_x,1.04,2.90))
    ring("Diligence rotating brass ring",1.31,.078,(face_x,1.04,2.90),gold,iris)
    for i in range(9):
        a = i*2*pi/9
        blade = box("Overlapping cast iris blade",(.74,.095,1.04),
                    (face_x+.88*cos(a),1.018,2.9+.88*sin(a)),ink if i%2==0 else cast,.057,iris)
        blade.rotation_euler.y = .87-a
        cylinder("Blade indexing pin",.052,.05,(face_x+1.30*cos(a),.92,2.9+1.30*sin(a)),brass,iris,segments=12)
    cylinder("Evidence aperture",.32,.073,(face_x,.895,2.9),glow,segments=36)
    ring("Aperture calibration rim",.35,.028,(face_x,.856,2.9),gold)
    box("Lens objective foot",(3.21,1.1,.57),(face_x,.91,.90),cast,.133)
    for idx, item in enumerate(("Deal screening","Diligence synthesis","Custom skills")):
        z = 1.28+.38*(2-idx)
        box("Screening sample flipper",(3.63,.28,.33),(-2.42,1.11,z),cast,.04)
        words(item,(-4.05,.945,z-.058),.226)
    scale = kit.empty("Evidence confirmation arm",(-.18,.85,.73))
    box("Evidence arm",(.17,.18,1.19),(-.18,.85,1.3),brass,.03,scale)
    cylinder("Confirmation grip",.20,.36,(-.18,.80,1.92),ox,scale)
    box("Drawbridge title surround",(5.30,.44,1.26),(-1.91,1.65,3.66),ink,.073)
    box("Cast title highlight",(4.98,.14,.065),(-1.91,1.418,4.285),brass,.02)
    words("Private equity",(-4.15,1.385,4.48),.295,gold)
    words("More signal",(-4.12,1.373,3.94),.690)
    words("per deal.",(-4.12,1.370,3.30),.690)
    words("High context. Clear controls.",(-4.14,1.31,2.72),.278,chalk)
    route("Bring us one live workflow.",-2.46,-3.66,.665,4.08,"contact","#contact",True)
    route("Explore training tracks",1.48,-3.67,.665,3.6,"training-tracks","services/#tracks")
    route("Scorecard",3.39,-.78,.91,1.72,"scorecard","resources/#scorecard")

    # Operations shop. Four workstations share one traveling hoist.
    for idx, (label, tower_height) in enumerate((
        ("Portfolio operations",2.05),("Role-based training",2.47),
        ("Custom skills",2.93),("Team adoption",2.49),
    )):
        x = 6.77 + idx*2.16
        y = .96+.30*idx
        box("Cross-laminated tower foot",(1.83,1.66,.31),(x,y,.38),amber,.08)
        box("One-piece operating station",(1.99,1.33,tower_height),(x,y,tower_height/2+.53),cast,.115)
        box("Readable station nameplate",(1.88,.12,.48),(x,y-.71,1.09),ink,.044)
        words(label,(x-.84,y-.792,1.026),.15)
        for j in range(4):
            box("Cassette port",(1.48,.13,.22),(x,y-.699,1.44+j*.24),brass if idx==j else ink,.035)
        box("Raised procedural stop",(1.57,1.05,.13),(x,y,tower_height+.58),brass,.046)
    for x in (5.52,14.49):
        box("Slender gantry upright",(.30,.62,4.82),(x,.90,2.58),brass,.061)
        box("Gantry upright marker",(.23,.16,.54),(x,.57,2.23),ox,.03)
    for y in (.65,1.62):
        box("Long overhead gantry channel",(9.2,.21,.41),(10.0,y,5.15),ink,.064)
        box("Gantry underside guidance strip",(9.10,.11,.026),(10.0,y,4.93),glow,.016)
    hook = kit.empty("Traveling proofreading hoist",(8.40,1.14,4.96))
    box("Traveling hoist body",(1.24,1.34,.40),(8.40,1.14,4.93),ox,.082,hook)
    cylinder("Polished hoist finger",.075,.81,(8.40,1.12,4.39),gold,hook,rotation=(0,0,0),segments=18)
    ring("Removable hoist hook",.23,.063,(8.40,1.12,3.91),brass,hook)
    box("Gantry endplate",(8.79,.31,1.48),(10,2.61,4.15),amber,.085)
    words("Portfolio companies",(5.92,2.41,4.81),.30,gold)
    words("Useful skills for", (5.89,2.41,4.29),.68)
    words("operating teams.", (5.89,2.41,3.72),.68)
    words("Built around your team's work.",(6.01,-.68,2.35),.286,ink,rotation=(65,0,0))
    box("Operations inspection plinth",(8.04,.49,.27),(10.04,-.40,2.18),concrete,.07)
    route("Bring us one live workflow.",7.81,-3.66,.665,4.10,"contact","#contact",True)
    route("Explore training tracks",11.89,-3.66,.665,3.65,"training-tracks","services/#tracks")
    route("Scorecard",13.55,-.83,.91,1.72,"scorecard","resources/#scorecard")

    # Software shop. A rotating drum presents different physical handoff trays.
    center = 22.91
    cylinder("Feedback drum body",1.54,1.20,(center,1.41,2.81),cast)
    for y, mat, radius in ((.67,ink,1.53),(.68,gold,1.38),(1.85,ink,1.45)):
        ring("Feedback drum collar",radius,.123,(center,y,2.81),mat)
    drum = kit.empty("Feedback classification drum",(center,.53,2.81))
    cylinder("Feedback drum spindle",.35,.56,(center,.60,2.81),gold,drum)
    for i in range(10):
        theta = i*2*pi/10
        wx = center+.92*cos(theta)
        wz = 2.81+.92*sin(theta)
        tooth = box("Drum classifier vane",(.85,.25,.28),(wx,.51,wz),
                    ox if i%5==0 else glass,.067,drum)
        tooth.rotation_euler.y=-theta
        cylinder("Classifier vane stud",.058,.023,(wx,.364,wz),brass,drum,segments=12)
    box("Classifier control pedestal",(3.11,1.27,.63),(center,1.41,.68),cast,.11)
    for i, item in enumerate(("Customer success","Feedback triage","GTM enablement","Team adoption")):
        x = 17.16+.95*i
        z = .83+.29*i
        tray = box("Software handoff tray",(2.65,1.04,.22),(x,.25+.29*i,z),cast,.071)
        tray.rotation_euler.y=-.13
        box("Tray front identity",(2.60,.12,.26),(x,-.30+.29*i,z),brass,.041)
        words(item,(x-1.15,-.381+.29*i,z-.051),.197,ink)
    box("Software sign on machine baffle",(5.73,.35,1.5),(17.95,1.98,4.03),cast,.082)
    words("Software companies",(15.27,1.77,4.57),.293,gold)
    words("Make expertise",(15.25,1.775,4.025),.63)
    words("repeatable.",(15.25,1.775,3.42),.63)
    words("Closer to customers. Faster to action.",(15.28,1.765,2.97),.234, chalk)
    for x in (23.80,24.30):
        box("Drum vertical guide",(.175,.38,3.70),(x,2.52,2.70),brass,.041)
    for i,z in enumerate((2.0,2.3,2.61)):
        cylinder("Soft pilot switch",.077,.14,(23.8,.07,z),blue if i<2 else glow,segments=20)
    route("Choose one customer workflow.",17.48,-3.67,.665,4.74,"contact","#contact",True)
    route("Explore training tracks",21.96,-3.67,.665,3.65,"training-tracks","services/#tracks")
    route("Scorecard",23.91,-.90,.91,1.72,"scorecard","resources/#scorecard")

    carrier = kit.empty("Red transfer case",(-1.38,-2.58,.53))
    box("Red transfer case",(1.85,.78,.24),(-1.38,-2.58,.53),ox,.061,carrier)
    stripe = box("Broken-white registration stripe",(.75,.066,.015),(-1.38,-2.58,.66),chalk,.004,carrier)
    stripe.rotation_euler.z=pi/5
    words("42",(-.79,-2.985,.48),.166,chalk,carrier)

    def animate(obj, property_name, axis, keyframes):
        for t, value in keyframes:
            if property_name == "location":
                obj.location[axis] = value
            else:
                obj.rotation_euler[axis] = value
            obj.keyframe_insert(property_name,frame=max(1,round(kit.scene.frame_end*t)))

    animate(iris,"rotation_euler",1,[(0,0),(.06,0),(.19,1.24),(.24,1.39),(1,1.39)])
    animate(scale,"rotation_euler",1,[(0,0),(.09,0),(.16,-.42),(.23,0),(1,0)])
    animate(hook,"location",0,[(0,7.4),(.40,7.4),(.53,12.8),(.62,12.8),(1,12.8)])
    animate(hook,"location",2,[(0,4.96),(.52,4.96),(.57,4.56),(.63,4.96),(1,4.96)])
    animate(drum,"rotation_euler",1,[(0,0),(.73,0),(.82,1.25),(.88,1.3),(1,2.48)])
    animate(carrier,"location",0,[(0,-1.38),(.13,-1.38),(.44,9.9),(.61,9.9),
                                  (.89,20.83),(.94,20.98),(1,20.98)])

    views = [(1.12,-14.08,5.42),(9.96,-14.19,5.40),(19.20,-14.11,5.47)]
    aims = [(-.17,.10,2.03),(10.04,.38,2.00),(20.20,.31,2.05)]
    if kit.orientation == "vertical":
        views = [(1.10,-18.54,7.23),(9.79,-19.31,7.51),(20.62,-19.34,7.05)]
        aims = [(-.26,.12,2.53),(9.94,.32,2.68),(19.57,.33,2.51)]

    def journey(positions,t):
        if t < .40:
            idx, a, b = 0, .21, .40
        else:
            idx, a, b = 1, .60, .81
        t = max(0,min(1,(t-a)/(b-a)))
        mix = (3-2*t)*t*t
        return tuple(x+(y-x)*mix for x,y in zip(positions[idx],positions[idx+1]))

    camera=kit.camera(views[0],aims[0],lens=37)
    kit.animate(camera,"location",lambda t: journey(views,t))
    kit.animate(kit.target_of(camera),"location",lambda t: journey(aims,t))
    for idx,(pos,target) in enumerate(zip(views,aims)):
        kit.scene["industryShotCamera"+str(idx)] = list(pos)
        kit.scene["industryShotTarget"+str(idx)] = list(target)

    if kit.orientation == "vertical":
        for idx, x in enumerate((0, 10, 20)):
            trim = (gold, brass, glass)[idx]
            kit.area("Apron window bounce",(x-.4,-7.25,-.64),(x,-4.6,-1.5),
                     205,"#FFEAD4",5.5)
            box("Cast apron for two control rows",(8.95,.88,4.21),
                (x,-4.00,-1.31),ink,.17)
            box("Machined upper hem",(8.62,.14,.11),(x,-4.46,.79),trim,.037)
            box("Machined lower hem",(8.62,.14,.13),(x,-4.46,-3.33),trim,.037)
            for edge in (-1,1):
                box("Inset apron end stile",(.27,.14,2.85),(x+edge*4.18,-4.47,-1.38),trim,.046)
                for z in (.82,-3.23):
                    box("Cast apron end foot",(.57,.88,.25),(x+edge*3.91,-4.0,z),
                        cast,.06)
            for i in range(3):
                box("Recessed oil drain grille",(.41,.09,.035),
                    (x,-4.46,-.93-i*.075),trim,.013)
            for end in (-1,1):
                box("Raised eave pier",(.40,.63,1.09),(x+end*4.40,2.98,5.63),ink,.082)
            box("Cast eave with inset face",(9.17,.86,.82),(x,2.97,6.30),cast,.133)
            box("Burnished eave edge",(8.65,.13,.118),(x,2.47,6.18),trim,.037)
            for i in range(4):
                cylinder("Portrait eave rivet",.085,.044,(x-3.88+i*2.59,2.485,6.44),trim,segments=16)
    kit.world("#ADBDDA",.22)
    kit.area("Diligence amber lantern",(-3.62,-4.75,8.21),(-.22,.40,2.35),1750,"#FFE3BA",5.67)
    kit.area("Operating teams skylight",(8.84,-4.90,8.61),(10.21,.42,2.26),1900,"#FFE6CC",5.70)
    kit.area("Software cold daylight",(21.67,-3.88,8.75),(20.91,.41,2.23),2050,"#C2DDFF",5.80)
    kit.area("Brass rim reflection",(23.18,4.82,8.50),(20.22,1.17,2.45),1550,"#FFB482",3.25)
    kit.area("Rear factory daylight",(7.83,5.99,9.61),(4.58,1.30,2.16),2200,"#B3D1FF",8.3)
    kit.render(engine="EEVEE",exposure=.40,look="AgX - Medium High Contrast",motion_blur=False)
    kit.scene.frame_set(1)
