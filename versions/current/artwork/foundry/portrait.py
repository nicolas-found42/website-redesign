"""A tall proof press built as a portrait set with usable chapter keys."""
from math import pi


def build(kit):
    shell = kit.material("Oxblood enamel", "#781E2B", roughness=.4, coat=.45)
    ink = kit.material("Aubergine cast iron", "#251D26", roughness=.52, metallic=.28)
    slate = kit.material("Deep blue ink well", "#112632", roughness=.46, metallic=.24)
    brass = kit.material("Satin brass", "#AF8660", roughness=.32, metallic=.73)
    paper = kit.material("Ivory type metal", "#FFF4D8", roughness=.52, metallic=.12)
    dark = kit.material("Carbon letter", "#1A191E", roughness=.66)
    red = kit.material("Vermilion enamel", "#E13A31", roughness=.32, coat=.3)
    lens = kit.material("Indigo lamp glass", "#768EB6", roughness=.22, emission="#7A99CD", emission_strength=.45)
    room = kit.material("Warm graphite stage", "#26202A", roughness=.9)

    def block(name, dims, pos, material, bevel=.06, parent=None):
        obj = kit.box(name, dims, pos, material, bevel=bevel)
        if parent is not None:
            kit.parent(obj, parent)
        return obj

    def cast(value, x, y, z, scale, material, depth=.028, parent=None, center=False):
        obj = kit.text(value, scale, (x, y, z), rotation=(90, 0, 0), material=material,
                       extrude=depth, bevel=min(.006, depth / 3), align="CENTER" if center else "LEFT",
                       name=value)
        obj.data.resolution_u = 7
        obj.data.bevel_resolution = 1
        if parent is not None:
            kit.parent(obj, parent)
        return obj

    def fastener(x, y, z, radius=.085):
        return kit.cylinder("Brass domed rivet", radius, .055, (x, y, z), brass, rotation=(90, 0, 0),
                            segments=16, bevel=.02)

    block("Room floor", (200, 200, .3), (0, 0, -.16), room, 0)
    block("Room back", (200, .2, 80), (0, 18, 18), room, 0)
    block("Splayed cast bed", (6.80, 3.50, .42), (0, -.34, .24), ink, .18)
    block("Powder-coated chassis", (6.33, 2.30, 7.62), (0, .04, 4.08), shell, .25)
    block("Brass rim", (5.80, .24, 7.22), (0, -1.19, 4.10), brass, .19)
    block("Sunken instrument panel", (5.65, .29, 7.07), (0, -1.27, 4.10), slate, .16)

    for x in [-3.04, 3.04]:
        for z in [.82, 2.04, 4.75, 6.72, 7.53]:
            fastener(x, -1.09, z)
    for x in [-2.86, 2.86]:
        block("Steel vertical guide", (.13, .18, 6.62), (x, -1.48, 4.1), brass, .057)
    block("Name plate", (2.49, .22, .62), (-1.45, -1.49, 7.20), brass, .084)
    cast("FOUND42", -1.45, -1.625, 7.07, .45, dark, .013, center=True)
    for i in range(5):
        block("Vent opening", (.060, .033, .27), (1.35+i*.24, -1.45, 7.20), dark, .02)
    block("Pilot lamp bezel", (.26, .25, .26), (2.51, -1.50, 7.17), brass, .078)
    block("Pilot lamp lens", (.16, .105, .16), (2.51, -1.65, 7.17), lens, .061)

    type_chases = []
    for title, lines, z, color in [
        ("Train teams.", ["Train teams."], 6.28, paper),
        ("Build useful skills.", ["Build useful", "skills."], 4.86, paper),
        ("Automate the work.", ["Automate", "the work."], 3.03, red),
    ]:
        depth = 1.20 if len(lines) == 1 else 1.69
        parent = kit.empty("Type chase: " + title, (0, -1.55, z))
        block("Rubber type chase", (5.37, .38, depth), (0, -1.52, z), ink, .116, parent)
        block("Machined edge", (5.19, .095, depth-.17), (0, -1.74, z+.006), slate, .082, parent)
        for x in [-2.53, 2.53]:
            kit.parent(fastener(x, -1.80, z, .07), parent)
        for i, line in enumerate(lines):
            label_z = z-.23 if len(lines) == 1 else z+.20-i*.70
            cast(line, -2.31, -1.80, label_z, .77, color, .059, parent)
        type_chases.append(parent)

    opening_keys = {}
    for i, caption in enumerate(("Workshops", "Workflows", "Automations")):
        x = (i-1)*1.76
        block("Recess for " + caption, (1.74, .29, .76), (x, -1.59, 1.55), ink, .094)
        key = kit.empty("Modeled " + caption + " key", (x, -1.78, 1.55))
        key["actionId"] = caption.lower()
        block("Molded " + caption, (1.56, .44, .57), (x, -1.77, 1.55), red if i == 1 else paper, .10, key)
        cast(caption, x, -2.005, 1.454, .235, paper if i == 1 else dark, .012, key, center=True)
        opening_keys[caption] = key

    for label, action_id, x, width in [
        ("Talk to us", "contact", -1.41, 1.93),
        ("Explore free resources", "resources", .99, 2.83),
    ]:
        key = kit.empty("Modeled " + label, (x, -2.35, .81))
        key["actionId"] = action_id
        is_primary = action_id == "contact"
        block("Opening action key", (width, .36, .56), (x, -2.35, .81), red if is_primary else paper, .091, key)
        cast(label, x, -2.54, .718, .22, paper if is_primary else dark, .013, key, center=True)
    for y in [-3.38, -2.58]:
        block("Brass delivery rail", (10.40, .16, .15), (4.4, y, .35), brass, .052)
    block("Proof slot", (5.74, .46, .57), (0, -1.43, .84), ink, .115)
    proof = kit.empty("Persistent proof carrier", (-.18, -2.96, .37))
    block("Stack of uncoated proofs", (2.36, .74, .094), (-.18, -2.96, .37), paper, .032, proof)
    block("Red registration clip", (.34, .83, .13), (-1.25, -2.96, .41), red, .036, proof)
    for i in range(5):
        block("Proof's cast type", (1.4-i*.12, .021, .014), (-.09, -3.19+i*.112, .424), dark, .004, proof)

    block("Workbench plinth", (6.00, 3.0, .39), (8.75, -.73, .24), ink, .18)
    block("Workflows tower", (5.80, 2.19, 6.82), (8.6, .12, 3.67), shell, .22)
    block("Reading plate rim", (5.40, .28, 5.96), (8.6, -1.01, 3.96), brass, .15)
    block("Reading plate", (5.20, .36, 5.75), (8.6, -1.16, 3.96), slate, .14)
    cast("Workflows", 8.6, -1.39, 5.93, .75, paper, .063, center=True)
    for line, z in [("Build around the work", 5.16), ("you already own.", 4.76)]:
        cast(line, 8.6, -1.39, z, .39, paper, .023, center=True)
    for i, caption in enumerate(("Input", "Reusable skill", "Review")):
        z = 4.00-i*.57
        block("Routing slip " + caption, (3.92, .09, .46), (8.66, -1.44, z), paper, .058)
        cast(caption, 7.28, -1.50, z-.081, .235, dark, .012)
        fastener(6.95, -1.52, z, .065)
    back = kit.empty("Modeled Back to opening", (8.6, -1.44, 6.55))
    back["actionId"] = "return"
    block("Chapter return bar", (2.95, .21, .46), (8.6, -1.44, 6.55), brass, .067, back)
    cast("Return to opening", 8.6, -1.55, 6.469, .211, dark, .012, back, center=True)
    destination = kit.empty("Modeled Explore workflows key", (8.6, -1.8, 1.70))
    destination["actionId"] = "explore-workflows"
    block("Vermilion release key", (3.71, .44, .66), (8.6, -1.8, 1.70), red, .115, destination)
    cast("Explore workflows", 8.6, -2.05, 1.594, .37, paper, .023, destination, center=True)
    axle = kit.empty("Longitudinal axle", (8.6, -2.96, .71))
    axle.rotation_euler.y = pi / 2
    roller = kit.cylinder("Proof pressure roller", .25, 3.12, (0, 0, 0), brass,
                          segments=32, bevel=.042)
    kit.parent(roller, axle, keep_transform=False)
    for x in [6.99, 10.21]:
        block("Axle housing", (.32, .48, .46), (x, -2.96, .54), ink, .073)

    camera = kit.camera((3.28, -18.7, 7.10), (-.05, -.65, 4.15), lens=48)
    kit.dolly(camera, (3.28, -18.7, 7.10), (10.18, -17.40, 6.3),
              target_start=(-.05, -.65, 4.15), target_end=(8.60, -.76, 3.74), t0=.20, t1=.94)

    def time(phase):
        return max(1, round(kit.scene.frame_end*phase))

    action = opening_keys["Workflows"]
    key_rest = action.location.y
    for phase, offset in [(0, 0), (.07, .143), (.17, .157), (.24, 0), (1, 0)]:
        action.location.y = key_rest+offset
        action.keyframe_insert("location", frame=time(phase))
    for i, chase in enumerate(type_chases):
        rest = chase.location.y
        for phase, offset in [(0, 0), (.12+i*.035, 0), (.23+i*.045, .16), (.39+i*.05, 0)]:
            chase.location.y = rest+offset
            chase.keyframe_insert("location", frame=time(phase))
    for phase, x in [(0, -.18), (.185, -.18), (.47, 2.1), (.69, 7.19), (.87, 8.62), (1, 8.82)]:
        proof.location.x = x
        proof.keyframe_insert("location", frame=time(phase))
        roller.rotation_euler.z = max(0, x-5.9)*1.9
        roller.keyframe_insert("rotation_euler", frame=time(phase))

    kit.world("#B7A3BC", .11)
    kit.area("Large warm bounce", (-4.0, -7.4, 9.1), (0, -1.05, 4.9), 1870, "#FFD8AD", 5.4, size_y=6.0)
    kit.area("Cold steel kicker", (4.05, 2.5, 8.7), (0, -.33, 4.48), 1940, "#A7C6FF", 5.8, size_y=2.0)
    kit.area("Front silk", (3.3, -7.2, 5.27), (0, -1.7, 3.90), 520, "#FFF4EC", 5.5)
    kit.area("Workflows reading key", (6.55, -7.4, 9.6), (8.6, -1.23, 3.90), 1780, "#FFE7C4", 5.9)
    kit.area("Workbench edge", (12.30, 3.1, 8.9), (8.5, -.8, 3.72), 1630, "#AACBFF", 5.0)
    kit.scene.frame_set(1)
    kit.render(engine="EEVEE", exposure=.36, look="AgX - Medium High Contrast", motion_blur=False)
