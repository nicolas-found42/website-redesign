"""Original linked Workshop, Workflows and Automations stages."""
from math import cos, pi, sin

SERVICE = (
    ("Workshops", "Build capability in your own work.",
     ("Guided practice on real work", "Reusable skills and review points", "A takeaway the team applies"),
     ("Real work", "Practice", "Group review")),
    ("Workflows", "Make your expertise repeatable.",
     ("Your brief and quality bar", "Tailored design, build and testing", "Skills and plugins the team can deploy"),
     ("Operating problem", "Test and review", "Deployment")),
    ("Automations", "Return attention to expert work.",
     ("Repetitive work and handoffs mapped", "Human review at key points", "An output the team can rely on"),
     ("System handoffs", "Human direction", "Human review")),
)

PORTRAIT_LINES = (
    ('Live or on-demand training on', "your team's real decisions,", 'documents and operating rhythms.', 'Teams learn on their own work,', 'not on demo prompts.'),
    ('Custom Claude skills and plugins', 'built around high-value, time-', 'consuming tasks your team does', 'every day. Your source material,', 'examples and quality bar shape', 'the result.'),
    ('End-to-end automations tied', 'directly to your CRM,', 'productivity apps and systems of', 'record to take repetitive work', 'off your team, with people in', 'control wherever judgment is', 'needed.'),
)

LANDSCAPE_LINES = (
    ("Live or on-demand training on your team's", 'real decisions, documents and operating', 'rhythms. Teams learn on their own work, not', 'on demo prompts.'),
    ('Custom Claude skills and plugins built', 'around high-value, time-consuming tasks your', 'team does every day. Your source material,', 'examples and quality bar shape the result.'),
    ('End-to-end automations tied directly to your', 'CRM, productivity apps and systems of record', 'to take repetitive work off your team, with', 'people in control wherever judgment is', 'needed.'),
)


def build(kit):
    portrait = kit.orientation == "vertical"
    paper = kit.material("Cream cotton proof", "#EEE2BD", roughness=.94, bump=(145,.015))
    ink = kit.material("Carbon-black ink", "#172827", roughness=.84)
    slate = kit.material("Burnished green machine cast", "#314746", roughness=.45,
                         metallic=.42, bump=(95,.12))
    brass = kit.material("Brushed bronze", "#9C7042", roughness=.42, metallic=.75, bump=(110,.13))
    graphite = kit.material("Oiled black gunmetal", "#283335", roughness=.44, metallic=.57)
    ceramic = kit.material("Firebrick enamel", "#8C2526", roughness=.39, coat=.25, bump=(178,.068))
    blush = kit.material("Workshop red pigment", "#6F211D", roughness=.89)
    floor = kit.material("Waxed brown mineral floor", "#514949", roughness=.64, bump=(42,.20))
    wall = kit.material("Green factory uprights", "#223B39", roughness=.89, bump=(22,.18))
    moss = kit.material("Deep juniper powder coat", "#203F40", roughness=.58, metallic=.22)
    umber = kit.material("Brownstone clay finish", "#6A453F", roughness=.73, metallic=.1)
    porcelain = kit.material("Blue slate porcelain", "#263B57", roughness=.59, metallic=.24)
    light = kit.material("Amber lamp diffuser", "#EBCCA1", roughness=.53, emission="#FFC285", emission_strength=.62)

    def box(name, size, location, finish, bevel=.037, parent=None):
        obj = kit.box(name, size, location, finish, bevel=bevel)
        if parent is not None:
            kit.parent(obj, parent)
        return obj

    def words(text, size, origin, finish=ink, parent=None):
        obj = kit.text(text, size, origin, rotation=(90,0,0), material=finish,
                       bevel=.003 if size<.34 else .007, extrude=.013 if size<.34 else .031, align="LEFT")
        obj.data.resolution_u=7
        obj.data.bevel_resolution=1
        if parent is not None:
            kit.parent(obj, parent)
        return obj

    def along(x, name, size, location, finish, bevel=.037, parent=None):
        return box(name,size,(x+location[0],location[1],location[2]),finish,bevel,parent)

    def smooth(t, a, b):
        p = max(0, min(1, (t-a)/(b-a)))
        return p*p*(3-2*p)

    box("Continuous factory floor",(37,33,.43),(8.1,0,-.37),floor,.1)
    box("Board-marked factory rear",(34,.50,7.9),(8.20,3.64,3.64),wall,.14)
    for n in range(13):
        x=-5.9+n*2.54
        along(x,"Raised plaster seam",(.045,.040,6.10),(0,3.37,3.24),graphite,.01)
        along(x,"Recessed workshop skylight",(.41,.12,1.92),(0,3.29,5.39),light,.06)
        along(x,"Bronze fastening bar",(.53,.15,.09),(0,3.18,5.80),brass,.016)
    for n in range(11):
        x=-5.48+n*3.10
        along(x,"Stone floor scored joint",(.016,17,.018),(0,0,-.148),graphite,.002)
    for x in [3.95,12.30]:
        for y in [-2.09,2.79]:
            along(x,"Threshold foot",(.85,.90,.30),(0,y,.06),graphite,.06)
            along(x,"Substantial threshold post",(.45,.46,5.86),(0,y,2.96),slate,.09)
        along(x,"Overhead threshold beam",(.57,5.38,.51),(0,.30,5.83),graphite,.08)
        along(x,"Threshold opal strip",(.37,4.83,.12),(0,.30,5.50),light,.043)
        along(x,"Threshold bronze wear sill",(.25,3.9,.078),(0,-1.53,.128),brass,.029)
        kit.area("Narrow light through the threshold",(x-.08,-2.66,4.99),(x,-2.41,.30),330,"#FFF0E1",1.13)
    for y in [-2.72,-2.08]:
        box("Polished guide rod",(26,.13,.11),(8.15,y,.26),brass,.047)
    for x in [-3.8+i*.47 for i in range(52)]:
        along(x,"Inset sleeper",(.12,1.15,.08),(0,-2.41,.18),graphite,.024)

    payload = kit.empty("Traveling signal case",(-2.58,-2.40,.49))
    box("Red canvas-covered registration case",(1.84,.92,.29),(-2.58,-2.40,.49),ceramic,.087,payload)
    box("Cream registration stripe",(.17,.94,.024),(-2.92,-2.40,.645),paper,.014,payload)

    # The selector stays reachable in every settled camera stop.
    dial_locations = [-1.73, 0.0, 1.73]
    intervals = [((0,.06),(.27,.38)),((.33,.48),(.64,.72)),((.65,.88),(1,1.1))]
    def bay_presence(time, index):
        enter, exit_ = intervals[index]
        return max(0,(1 if enter[0]==0 else smooth(time,*enter))-smooth(time,*exit_))

    hub = []
    for dock in range(3):
        origin = dock*8.13
        along(origin, "Bay selector console", (5.59,.43,.62), (0,-3.17,.28), graphite,.084)
        for i, ((name,*_), offset) in enumerate(zip(SERVICE, dial_locations)):
            selector = kit.empty("Select " + name + " from bay " + str(dock), (origin+offset,-3.40,.33))
            selector["actionId"] = f"service-bay-{dock}-{i}"
            face = along(origin+offset,"Selector key face",(1.64,.146,.47),(0,-3.40,.31),ceramic if i==dock else graphite,.06,selector)
            face["hitSurface"] = True
            words(name,.225,(origin+offset-.68,-3.484,.245),paper,selector)
            kit.animate(selector,"location",lambda t,xx=origin+offset,bay=dock:(xx,-3.40,.33-.57*(1-bay_presence(t,bay))))


    for i, (title, headline, points, stations) in enumerate(SERVICE):
        x=i*8.13
        hub.append(x)
        trim = [moss, porcelain, umber][i]
        plate_width=7.15 if not portrait else 6.05
        x_left=x-plate_width/2+.35
        along(x,"Painted workshop bay", (7.95,.25,7.4), (0,2.22,3.49), trim,.14)
        for hand in (-1,1):
            return_depth = 1.47 if hand > 0 else .93
            along(x,"Quarry-jamb workshop return",(.28,return_depth,6.79),(hand*(plate_width/2+.42),1.35,3.27),trim,.071)
            along(x,"Creased bronze jamb liner",(.045,return_depth-.10,5.14),(hand*(plate_width/2+.265),1.31,3.15),brass,.017)
        kit.cylinder("Exposed slat roller end",.26,.61,(x+plate_width/2+.19,.72,6.57),brass,rotation=(0,90,0),segments=20,bevel=.039)
        kit.area("Grazing rim on the visible roller",(x+plate_width/2+.55,-.25,6.92),(x+plate_width/2+.19,.72,6.57),125,"#FFD5A1",1.22)
        for k in range(3):
            along(x,"Recessed service lamp",(.15,.18,.84),(-3.4+k*3.42,2.055,6.43),light,.04)
        along(x,"Service lintel",(5.86,.27,.61),(0,.115,6.57),graphite,.07)
        words("Three ways we help",.31,(x-2.22,-.037,6.47),paper)
        along(x,"Service floor bench",(7.35,2.39,.82),(0,.31,.50),graphite,.09)
        along(x,"Bench cover",(7.30,2.43,.19),(0,.31,.94),slate,.08)
        stock_depth = 4.27 if i == 2 else 3.96
        along(x,"Attached service information plate",(plate_width,.25,stock_depth+.23),(0,.70,4.12),brass,.12)
        along(x,"Removable cotton stock",(plate_width-.22,.16,stock_depth),(0,.55,4.12),paper,.065)
        words(title,.69,(x_left,.443,5.48))
        words(headline,.32,(x_left,.43,5.01),blush)
        lines = (PORTRAIT_LINES if portrait else LANDSCAPE_LINES)[i]
        line_gap = .259 if portrait else .28
        body_top = 4.59
        details_top = min(3.16, body_top-len(lines)*line_gap-.13)
        for row, line in enumerate(lines):
            words(line,.309 if portrait else .286,(x_left,.444,body_top-row*line_gap))
        for row, line in enumerate(points):
            words(line,.264,(x_left,.444,details_top-row*.244))
        along(x,"Printed divider", (plate_width-1.0,.013,.017),(0,.451,details_top+.196),brass,.004)
        for n, part in enumerate(stations):
            p=x-2.18+n*2.18
            along(p,"Cast label foot",(.96,.81,.22),(0,-.80,1.13),graphite,.066)
            along(p,"Lettered station front",(1.86,.20,.59),(0,-.71,1.50),slate,.054)
            words(part,.137,(p-.81,-.830,1.43),paper)
            kit.cylinder("Brass pivot",.17,.15,(p+0.68,-.86,1.53),brass,
                         rotation=(90,0,0),segments=16,bevel=.02)
        contact = kit.empty("Service contact key "+title,(x,-1.25,.72))
        contact["actionId"]=["workshop-contact","workflow-contact","automation-contact"][i]
        along(x,"Contact button socket",(4.02,.46,.52),(0,-1.25,.72),brass,.073,contact)
        along(x,"Oxblood contact key",(3.84,.17,.45),(0,-1.51,.74),ceramic,.06,contact)["hitSurface"] = True
        words("Talk to us about "+title.lower(),.229,(x-1.63,-1.602,.66),paper,contact)
        kit.animate(contact,"location",lambda t,xx=x,bay=i:(xx,-1.25,.72-.63*(1-bay_presence(t,bay))))
        for edge in (-1,1):
            along(x,"Plate clip",(.21,.11,.47),(edge*(plate_width/2-.10),.404,5.55),graphite,.035)

        # Separate steel slats follow the guided rail and wind onto a visible drum.
        def shutter_open(t, bay=i):
            return bay_presence(t,bay)

        along(x,"Roller casing",(plate_width+.33,.56,.61),(0,.69,6.71),graphite,.08)
        for edge in (-1,1):
            along(x,"Steel shutter track",(.075,.13,4.13),(edge*(plate_width/2+.04),.40,4.22),brass,.018)
        for n in range(14):
            position = n*.286
            slat = along(x,"Shutter joined slat",(plate_width-.055,.105,.285),(0,.30,2.21+position),trim,.012)
            def roll(t, advance=position, movement=shutter_open):
                return max(0,(advance+4.1*movement(t)-3.92)/.48)
            def locate(t, advance=position, origin=x, movement=shutter_open, winding=roll):
                theta=winding(t)
                if not theta:
                    return (origin,.30,2.21+advance+4.1*movement(t))
                radius=.48-.020*theta
                return (origin,.78-radius*cos(theta),6.13+radius*sin(theta))
            kit.animate(slat,"location",locate)
            kit.animate(slat,"rotation_euler",lambda t,winding=roll:(-winding(t),0,0))

        start,end=[(.08,.28),(.39,.57),(.70,.90)][i]
        if i == 0:
            # A chalkboard proof, a keyboard and three participants occupy one bench.
            along(x,"Whiteboard tilt",(2.22,.20,1.25),(-1.96,.87,1.92),brass,.075)
            along(x,"Ivory working whiteboard",(2.09,.12,1.11),(-1.96,.71,1.92),paper,.043)
            for j in range(4):
                along(x,"Chalk marker stroke",(.58+.12*(j%2),.016,.022),(-2.44,.636,2.24-j*.136),ink,.008)
            chalk=kit.empty("Red note travels to the review area",(x-1.20,.595,2.10))
            along(x,"Moved note",(.27,.04,.29),(-1.20,.595,2.10),ceramic,.023,chalk)
            kit.animate(chalk,"location",lambda t,x=x,a=start,b=end:(x-1.20,.595,2.10-.28*smooth(t,a,b)))
            along(x,"Cream keyboard",(1.38,.72,.09),(.32,.28,1.16),paper,.04)
            for col in range(7):
                for row in range(3):
                    along(x,"Keyboard key",(.12,.122,.045),(-.18+col*.16,.09+row*.16,1.229),graphite,.017)
            for j, (xx,yy) in enumerate([(1.43,.47),(2.3,.73),(2.73,.11)]):
                color=[slate,ceramic,graphite][j]
                kit.cylinder("Workshop participant coat",.18,.45,(x+xx,yy,1.49),color,segments=14,radius_top=.12,bevel=.03)
                kit.sphere("Workshop participant head",.14,(x+xx,yy,1.86),paper,segments=16,rings=10)
        elif i == 1:
            # The customer's source opens into a testing instrument and stamped sample.
            along(x,"Test gate uprights",(.28,.28,1.74),(-.12,.65,1.93),graphite,.05)
            along(x,"Calibration fixture base",(2.17,1.41,.16),(.10,.36,1.11),brass,.056)
            spindle=kit.empty("Workflow test dial",(x+.23,.82,1.77))
            kit.torus("Calibrated brass rim",.47,.074,(x+.23,.77,1.77),brass,rotation=(90,0,0))
            kit.cylinder("Dark dial face",.414,.12,(x+.23,.80,1.77),slate,rotation=(90,0,0),segments=32)
            for j in range(9):
                q=(j/8)*2.10-1.05
                xx=.23+sin(q)*.32
                zz=1.77+sin(q+pi/2)*.32
                along(x,"Calibration peg",(.030,.044,.096),(xx,.716,zz),paper,.012)
            along(x,"Red test needle",(.057,.06,.43),(.23,.687,1.80),ceramic,.022,spindle)
            kit.animate(spindle,"rotation_euler",lambda t,a=start,b=end:(0,-1.27*smooth(t,a,b),0))
            for j in range(3):
                along(x,"Filed example document",(1.05,.85,.025),(-1.72,.23,1.18+j*.040),paper,.018)
            along(x,"Box for reviewed proof",(1.64,.94,.42),(2.06,.38,1.24),slate,.065)
        else:
            # A deliberate human latch changes whether the next packet may proceed.
            for lx in [-2.48,-1.32]:
                along(x,"Queue support tower",(.60,1.25,.87),(lx,.66,1.47),slate,.06)
                for height in [1.38,1.52,1.66]:
                    along(x,"Pending stock label",(.84,.12,.063),(lx,-.03,height),paper,.019)
            gate=kit.empty("Human approval gate",(x+1.88,1.30,1.41))
            along(x,"Approval frame leg",(.21,.29,.73),(1.29,1.36,1.52),graphite,.045)
            along(x,"Stamped bridge arm",(1.05,.32,.16),(1.76,1.37,1.79),slate,.065,gate)
            along(x,"Carmine human latch",(.49,.29,.19),(2.00,1.17,1.73),ceramic,.063,gate)
            kit.animate(gate,"rotation_euler",lambda t,a=start,b=end:(0,-.54*smooth(t,a,b),0))
            finished=kit.empty("Approved packet slides to output",(x+.36,.46,1.18))
            along(x,"Colored outcome cover",(1.27,.82,.13),(.36,.46,1.21),ceramic,.041,finished)
            along(x,"White proof receipt",(1.19,.73,.065),(.36,.46,1.303),paper,.020,finished)
            kit.animate(finished,"location",lambda t,x=x,a=start,b=end:(x+.36+1.78*smooth(t,a,b),.46,1.18))
        kit.area("Neutral reading strip "+title,(x-.24,-3.29,5.63),(x,.20,4.07),735,"#FFF0DF",4.29)
        kit.area("Copper machinery pool "+title,(x-2.85,-2.96,6.48),(x-.1,.2,1.85),855,"#FFD0A0",2.82)
        kit.area("Slate rim "+title,(x+2.5,1.53,6.7),(x,-.4,2.87),440,"#A9CFE9",2.67)

    def travel(t):
        a = smooth(t,.19,.49)
        b = smooth(t,.57,.89)
        return hub[0] + (hub[1]-hub[0])*a + (hub[2]-hub[1])*b

    def camera_at(t):
        x=travel(t)
        lean=sin(pi*smooth(t,.18,.90))
        return (x+(.40 if portrait else -1.65)+lean*.85,
                -11.0 if portrait else -14.10,
                4.23+lean*.69)

    def camera_target(t):
        return (travel(t),-.48,3.29)

    kit.animate(payload,"location",lambda t: (-2.58+1.28*smooth(t,.06,.22)+travel(t),-2.40,.49))
    kit.animate(payload,"rotation_euler",lambda t:(0,.045*sin(10*pi*t),0))
    camera=kit.camera(camera_at(0),camera_target(0),lens=32 if portrait else 32)
    kit.animate(camera,"location",camera_at)
    kit.animate(kit.target_of(camera),"location",camera_target)
    kit.world("#9AB3C0",.18)
    kit.scene.frame_set(1)
    kit.render(engine="EEVEE",look="AgX - Medium High Contrast",exposure=.26,motion_blur=False)
