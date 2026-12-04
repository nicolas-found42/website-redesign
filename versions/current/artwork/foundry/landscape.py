"""Concept probe: one physical machine carries the actual website."""
from math import pi


def build(kit):
    cream = kit.material("Uncoated warm stock", "#E9D8B2", roughness=.71)
    edge = kit.material("Paper cut edge", "#9E8058", roughness=.74)
    carbon = kit.material("Blue-black cast enamel", "#25272B", roughness=.46, coat=.23)
    black = kit.material("Recessed steel", "#14161B", roughness=.61, metallic=.22)
    chrome = kit.material("Brushed steel", "#A3A2A2", roughness=.38, metallic=.72)
    red = kit.material("Crimson lacquer", "#AA0F21", roughness=.29, coat=.40)
    light = kit.material("Type face", "#FFF0CD", roughness=.58)
    safe = kit.material("Task lamp lens", "#FFE7B2", roughness=.19, emission="#FFC990", emission_strength=.9)
    floor = kit.material("Painted radial floor", "#332824", roughness=.93)

    def box(name, size, pos, mat, bevel=.035):
        return kit.box(name, size, pos, mat, bevel=bevel)

    def engrave(name, pos, size, mat, thickness=.018):
        return kit.text(name, size, pos, rotation=(90, 0, 0), material=mat,
                        extrude=thickness, bevel=.008, align="LEFT", name=name)

    box("Back wall", (200, .4, 90), (0, 10, 20), floor, .08)
    box("Room foundation", (200, 200, .2), (0, 0, -.12), floor, 0)
    box("Rounded sill", (11.72, 4.30, .39), (0, 0, .21), black, .16)
    box("Enamel bed", (11.66, 4.13, .22), (0, 0, .46), carbon, .14)
    box("Backbone", (11.56, .46, 4.68), (0, .92, 2.82), carbon, .17)
    box("Shoulder", (11.36, 2.03, .31), (0, .14, 5.10), carbon, .14)
    for x in [-5.50, 5.50]:
        box("End structure", (.46, 2.48, 4.57), (x, -.16, 2.78), carbon, .125)
        foot = box("Black isolation foot", (.88, .77, .19), (x*.89, -1.05, .08), black, .09)
        for z in [.92, 2.58, 4.64]:
            kit.cylinder("Socket bolt", .089, .05, (x, -1.425, z), chrome,
                         rotation=(90, 0, 0), segments=24, bevel=.019)
    for x in [-4.85, 3.37]:
        box("Contact groove", (.15, .25, 3.58), (x, -.85, 2.93), chrome, .041)
    bank = [
        ("Train teams.", 3.98, -.96, light),
        ("Build useful skills.", 2.91, -1.08, light),
        ("Automate the work.", 1.84, -1.22, red),
    ]
    carriage = []
    for index, (message, z, y, ink) in enumerate(bank):
        slide = kit.empty(f"Page {index+1} • emboss", (-.64, y, z))
        kit.parent(box("Slotted letterpress chase", (8.02, .42, .94), (-.85, y, z), black, .115), slide)
        kit.parent(box("Laminated paper relief panel", (7.69, .11, .80), (-.85, y-.228, z), carbon, .049), slide)
        kit.parent(engrave(message, (-4.44, y-.30, z-.24), .77, ink, .057), slide)
        for x in [-4.63, 2.76]:
            kit.parent(box("Press clip", (.13, .14, .65), (x, y-.22, z), chrome, .024), slide)
        carriage.append(slide)

    box("Right column • recessed actuator bed", (1.64, .32, 3.54),
        (4.48, -1.03, 2.97), black, .11)
    selectors = [("Workshops", 4.02), ("Workflows", 2.95), ("Automations", 1.89)]
    for name, z in selectors:
        key = kit.empty("Hit surface " + name, (4.52, -1.35, z))
        kit.parent(box("Index key body", (1.35, .36, .67), (4.50, -1.34, z), red if z>3.9 else cream, .11), key)
        kit.parent(box("Edge of index key", (1.24, .07, .53), (4.50, -1.54, z), red if z>3.9 else edge, .052), key)
        kit.parent(engrave(name, (3.94, -1.585, z-.08), .21, light if z>3.9 else black), key)
        key["actionId"] = name.lower()

    block_mark = box("Exposed nameplate", (2.15, .13, .35), (-4.05, -1.05, 4.77), chrome, .060)
    kit.parent(engrave("FOUND42", (-4.96, -1.125, 4.67), .30, black), block_mark)
    box("Status filament guard", (1.13, .22, .17), (4.52, -1.24, 4.66), black, .045)
    box("Status filament", (.83, .10, .056), (4.52, -1.39, 4.66), safe, .028)
    box("Delivery tray", (7.49, 1.56, .20), (-1.14, -1.72, .7), carbon, .061)
    for i in range(9):
        box("Index press rule", (.019, .49, .011), (-4.44+i*.24, -2.05, .81), edge, .004)
    carrier = kit.empty("Work carrier", (-.32, -1.90, .86))
    kit.parent(box("Ready proof stock", (2.6, .94, .09), (-.32, -1.90, .86), cream, .025), carrier)
    kit.parent(box("Crimson register clip", (.33, 1.05, .13), (-1.59, -1.90, .89), red, .032), carrier)
    for i in range(5):
        rule = box("Set type in the proof", (1.8 - i*.12, .025, .004),
                   (-.32, -2.18 + i*.13, .907), black, .002)
        kit.parent(rule, carrier)
    # The path remains physically connected beyond the opening view.
    for y in [-2.40, -1.38]:
        box("Single transfer rail", (14.0, .13, .16), (6.52, y, .77), chrome, .044)
    box("Workbench support", (7.42, 3.62, .75), (12.40, -.66, .39), carbon, .15)
    box("Workbench bridge", (6.92, .65, 2.17), (12.16, .42, 2.53), carbon, .17)
    for x in [9.11, 15.19]:
        box("Bridge shoulder", (.51, 1.68, 3.82), (x, -.12, 2.44), black, .14)
        for z in [1.38, 3.61]:
            kit.cylinder("Bridge fastener", .122, .06, (x, -1.0, z), chrome, rotation=(90, 0, 0))
    box("Workbench marquee", (6.88, .31, .98), (12.16, -.16, 3.91), carbon, .14)
    engrave("Workflows", (9.30, -.345, 3.72), .65, light, .055)
    engrave("Build around the work you already own.", (9.32, -.01, 2.95), .245, cream)
    for x in [10.35, 12.16, 13.97]:
        box("Reusable skill sheet", (1.36, .16, .92), (x, .025, 2.20), cream, .055)
        for i in range(4):
            box("Pressed rules", (.88-i*.095, .016, .024),
                (x-.07, -.065, 2.45-i*.13), edge, .006)
    axle = kit.empty("Longitudinal axle", (12.16, -1.57, 1.24))
    axle.rotation_euler.y = pi / 2
    roller = kit.cylinder("Lacquer registration roller", .32, 2.91, (0, 0, 0), red, bevel=.077)
    kit.parent(roller, axle, keep_transform=False)
    kit.cylinder("Roller axle", .11, 3.05, (12.16, -1.57, 1.24), chrome, rotation=(0, 90, 0))
    for x in [10.62, 13.68]:
        box("Axle mount", (.29, .61, .72), (x, -1.57, .98), black, .052)
    shop_key = kit.empty("Hit surface View Workflows", (12.18, -2.42, 2.63))
    shop_key["actionId"] = "explore-workflows"
    kit.parent(box("Service key face", (3.10, .47, .62), (12.18, -2.42, 2.63), red, .093), shop_key)
    kit.parent(engrave("Explore workflows", (10.84, -2.68, 2.50), .27, light), shop_key)

    back = kit.empty("Hit surface Return to opening", (12.16, -.73, 4.53))
    back["actionId"] = "return"
    kit.parent(box("Chapter return bar", (3.21, .17, .34), (12.16, -.73, 4.53), chrome, .060), back)
    kit.parent(engrave("Return to opening", (10.80, -.84, 4.45), .22, black, .014), back)

    for x, caption, action in [(-4.71, "Talk to us", "contact"), (-2.68, "Explore free resources", "resources")]:
        key = kit.empty("Hit surface " + caption, (x+.58, -2.58, .63))
        key["actionId"] = action
        kit.parent(box("Front route key", (1.86 if x < -4 else 2.99, .41, .43),
                       (x+.63 if x < -4 else x+1.17, -2.58, .63), red if x < -4 else black, .074), key)
        kit.parent(engrave(caption, (x, -2.804, .55), .232, light, .018), key)

    camera = kit.camera((5.6, -16.6, 9.0), (-.1, -.04, 2.70), lens=42)
    kit.dolly(camera, (5.6, -16.6, 9.0), (13.2, -14.1, 6.25),
              target_start=(-.1, -.04, 2.70), target_end=(11.50, -.58, 2.39), t0=.10, t1=.93)
    for phase, x in [(0, -.32), (.23, -.32), (.88, 11.03), (1, 11.78)]:
        carrier.location.x = x
        frame = max(1, round(kit.scene.frame_end * phase))
        carrier.keyframe_insert("location", frame=frame)
        roller.rotation_euler.z = (x+.32)*1.55
        roller.keyframe_insert("rotation_euler", frame=frame)
    for i, slide in enumerate(carriage):
        rest = slide.location.y
        for phase, depth in [(0, .05), (.17+i*.10, .05), (.31+i*.10, -.28), (.66+i*.055, 0)]:
            slide.location.y = rest + depth
            slide.keyframe_insert("location", frame=max(1,round(kit.scene.frame_end*phase)))
    kit.world("#B5B7CA", .18)
    kit.area("Amber ceiling flag", (-5.8, -5.4, 8.2), (-.2, -.7, 2.5), 2000, "#FFE9C1", 5.9)
    kit.area("Metal edge strip", (5.4, 2.1, 7.1), (0, -.04, 2.6), 1750, "#C8DDFF", 5.5, size_y=2.2)
    kit.area("Cream fill", (4.3, -5.1, 4.0), (.4, -.8, 2.35), 430, "#F4DEC4", 6.0)
    kit.area("Workbench cream key", (8.6, -6.0, 10.0), (11.85, -1.2, 2.25), 1700, "#FFF2D0", 6.4)
    kit.area("Workbench blue rim", (16.2, 3.4, 7.3), (11.85, -1.3, 2.22), 1250, "#BBDAFF", 5.1)
    kit.scene.frame_set(1)
    kit.render(engine="EEVEE", exposure=.26, look="AgX - Medium High Contrast", motion_blur=False)
