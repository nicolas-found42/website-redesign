"""Original printable objects. Append build(kit) calling build_object(kit, name)."""
from math import cos, pi, sin
from mathutils import Vector

INK = '#292624'
PAPER = '#F1E9D7'
WHITE = '#FFF6E2'
EDGE = '#BCAF95'
RED = '#B70611'
DARK_RED = '#760E16'


def block(kit, name, size, xy_z, finish, radius=0.025):
    return kit.box(name, size, xy_z, finish, bevel=radius)


def disk(kit, name, radius, depth, xyz, finish, bevel=0.016):
    return kit.cylinder(name, radius, depth, xyz, finish, segments=48, bevel=bevel)


def plate(kit, colors):
    ink, paper, white, edge, red, _ = colors
    block(kit, 'Bookbinder cloth underside', (4.16, 3.04, 0.16), (0, 0, 0.10), ink, 0.062)
    block(kit, 'Cut board edge', (4.16, 3.04, 0.14), (0, 0, 0.22), edge, 0.05)
    block(kit, 'Paper top', (4.12, 3.0, 0.08), (0, 0, 0.326), paper, 0.035)
    block(kit, 'Red registration mark', (0.28, 0.027, 0.008), (1.70, -1.31, 0.37), red, 0.004)
    for x in (-1.77, 1.77):
        disk(kit, 'Recessed binding pin', 0.043, 0.013, (x, 1.23, 0.37), white, 0.004)


def ribbon(kit, name, path, width, thickness, finish, reverse):
    """Sweep a solid paper strip through an XZ profile, with color on each face."""
    vertices = []
    for i, point in enumerate(path):
        before = path[max(0, i - 1)]
        after = path[min(len(path) - 1, i + 1)]
        tangent = Vector(after) - Vector(before)
        thickness_offset = Vector((-tangent.z, 0, tangent.x)).normalized() * thickness / 2
        for edge, side in [(-1, 1), (1, 1), (1, -1), (-1, -1)]:
            vertices.append(Vector(point) + Vector((0, edge * width / 2, 0)) + side * thickness_offset)
    faces = [(3, 2, 1, 0)]
    for i in range(len(path) - 1):
        a = 4 * i
        faces.extend(tuple(a + j for j in face) for face in
                     [(0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)])
    end = 4 * (len(path) - 1)
    faces.append(tuple(end + i for i in range(4)))
    strip = kit.mesh(name, vertices, faces, finish)
    strip.data.materials.append(reverse)
    for polygon in strip.data.polygons:
        polygon.material_index = 0 if polygon.index % 4 == 1 else 1
    bevel = strip.modifiers.new('Soft cut edge', 'BEVEL')
    bevel.width = 0.016
    bevel.segments = 3
    normals = strip.modifiers.new('Paper face normals', 'WEIGHTED_NORMAL')
    normals.keep_sharp = True
    return strip


def marked_card(kit, name, xyz, color, ink, size=(0.78, 0.96), lines=3):
    x, y, z = xyz
    card = kit.empty(name, xyz)
    kit.parent(block(kit, name + ' • stock', (*size, 0.075), xyz, color, 0.026), card)
    for line in range(lines):
        width = size[0] * (0.62 if line % 2 == 0 else 0.43)
        xyz = (x - (size[0] * 0.62 - width) / 2, y + size[1] * (0.25 - 0.15 * line), z + 0.041)
        kit.parent(block(kit, name + ' • rule', (width, 0.024, 0.005), xyz, ink, 0.004), card)
    return card


def workshop(kit, colors):
    ink, paper, white, edge, red, dark_red = colors
    # Three upright plan leaves form an accordion with a deep reveal behind it.
    for i, (start, end) in enumerate(zip([(-1.70, -0.18), (-0.58, 0.60), (0.55, 0.16)],
                                           [(-0.58, 0.60), (0.55, 0.16), (1.69, 0.77)])):
        x, y = start
        ex, ey = end
        face = kit.mesh(f'Folded lesson plan {i + 1}',
                        [(x, y, 0.42), (ex, ey, 0.42), (ex, ey, 2.22), (x, y, 2.22)],
                        [(0, 1, 2, 3)], white if i != 1 else paper)
        thick = face.modifiers.new('Cover stock', 'SOLIDIFY')
        thick.thickness = 0.047
        direction = Vector((ex - x, ey - y, 0)).normalized()
        normal = Vector((direction.y, -direction.x, 0))
        length = (Vector((ex, ey, 0)) - Vector((x, y, 0))).length
        theta = direction.xy.angle_signed((1, 0)) * 180 / pi
        for row, fraction in enumerate((.73, .51, .64)):
            anchor = Vector((x, y, 1.49 - row * 0.22)) + 0.15 * direction + 0.053 * normal
            span = length * fraction
            rule = block(kit, 'Letterpress lesson rule', (span, .016, .029),
                         anchor + direction * span / 2, ink if row else edge, .006)
            rule.rotation_euler.z = theta * pi / 180
        if i == 0:
            anchor = Vector((x, y, 1.87)) + .29 * direction + .057 * normal
            tab = block(kit, 'Lesson marker', (.33, .029, .23), anchor, red, .011)
            tab.rotation_euler.z = theta * pi / 180

    card = marked_card(kit, 'Practice sheet', (0.85, -0.57, 0.45), white, ink, (1.28, .93), 4)
    card.rotation_euler.z = -0.14
    tool = kit.empty('Place the square', (-0.78, -.70, .43))
    kit.parent(block(kit, 'Red composing square • long arm', (1.17, .19, .09),
                     (-.72, -.80, .43), red, .024), tool)
    kit.parent(block(kit, 'Red composing square • short arm', (.19, .72, .09),
                     (-1.21, -.51, .43), red, .024), tool)
    for i in range(5):
        kit.parent(block(kit, 'Rule tick', (.015, .075 if i % 2 == 0 else .045, .008),
                         (-1.10 + i*.185, -.84, .479), dark_red, .002), tool)
    return tool


def workflow(kit, colors):
    ink, paper, white, edge, red, dark_red = colors
    for y, material, backing in [(.52, white, edge), (-.43, white, edge)]:
        path = [(-1.78, y, .48), (-1.22, y, .49), (-.98, y, .58)]
        # Two open-lip guide chutes. Real inner and reverse faces catch the light.
        for i in range(25):
            t = pi * i / 24
            path.append((-.72 * cos(t), y, .73 + 1.28 * sin(t)))
        path.extend([(.98, y, .58), (1.28, y, .49), (1.76, y, .48)])
        ribbon(kit, 'Paper guide chute', path, .66, .095, material, backing)
    for x in [-1.47, 1.47]:
        for i in range(4):
            deck = marked_card(kit, 'Indexed skill card', (x, -.43 + .033*i, .57 + .058*i),
                               paper if i % 2 else white, ink, (.62, .55), lines=2 if i == 3 else 0)
            deck.rotation_euler.z = .055 * (i - 1)
    slider = kit.empty('Align the source and output', (0, .02, 1.13))
    for y in [-.43, .52]:
        hub = disk(kit, 'Clamp wheel', .23, .10, (0, y, 1.13), dark_red)
        hub.rotation_euler.x = pi / 2
        kit.parent(hub, slider)
    kit.parent(block(kit, 'Red alignment bar', (.26, 2.20, .16), (0, .02, 1.16), red, .040), slider)
    knob = disk(kit, 'Red index knob', .35, .20, (0, -1.08, 1.16), red, .026)
    knob.rotation_euler.x = pi / 2
    kit.parent(knob, slider)
    pin = disk(kit, 'Knob paper center', .19, .025, (0, -1.195, 1.16), paper)
    pin.rotation_euler.x = pi / 2
    kit.parent(pin, slider)
    return slider


def automation(kit, colors):
    ink, paper, white, edge, red, dark_red = colors
    for y in [-.97, .70]:
        block(kit, 'Ink transport rail', (3.77, .17, .12), (0, y, .45), ink, .032)
    for x in [-1.29, -.65, -.01, .63, 1.27]:
        roller = disk(kit, 'Paper advance roller', .085, 1.66, (x, -.14, .48), edge)
        roller.rotation_euler.x = pi / 2
    for x in [-1.42, .12, 1.47]:
        marked_card(kit, 'Work packet', (x, -.12, .61), white, ink, (.77, 1.18), 4)
    # Rounded press frame, plunger, spring and lacquered hand pad.
    block(kit, 'Cast press upright', (.52, .38, 1.66), (.10, .79, 1.21), ink, .063)
    block(kit, 'Cast press arm', (.52, 1.33, .28), (.10, .32, 1.55), ink, .065)
    ram = kit.empty('Approve the work packet', (.10, -.27, 1.11))
    kit.parent(disk(kit, 'Plunger shaft', .116, 1.10, (.10, -.27, 1.55), edge), ram)
    kit.parent(block(kit, 'Press shoe', (.88, .90, .17), (.10, -.27, 1.03), dark_red, .052), ram)
    kit.parent(disk(kit, 'Human review button', .48, .32, (.10, -.27, 2.23), red, .067), ram)
    kit.parent(disk(kit, 'Deboss circle on hand pad', .23, .018, (.10, -.27, 2.392), dark_red, .008), ram)
    return ram


def diligence(kit, colors):
    ink, paper, white, edge, red, _ = colors
    for i, y in enumerate([-.51, -.06, .39, .84]):
        x = -.38 + i * .24
        block(kit, 'Diligence file edge', (2.1, 1.12, .084), (x, y, .48 + i*.17), edge)
        marked_card(kit, 'Diligence document', (x, y, .55 + i*.17),
                    white, ink, (2.14, 1.17), 4)
    loupe = kit.empty('Move the red review frame', (-.89, -.40, 1.19))
    for x in [-.53, .53]:
        kit.parent(block(kit, 'Loupe side', (.13, 1.18, .15), (x - .89, -.40, 1.19),
                         red, .036), loupe)
    for y in [-.53, .53]:
        kit.parent(block(kit, 'Loupe rail', (1.10, .13, .15), (-.89, y - .40, 1.19),
                         red, .036), loupe)
    kit.parent(block(kit, 'Loupe handle', (.25, .47, .14), (-.89, -1.16, 1.19),
                     ink, .05), loupe)
    return loupe


def portfolio(kit, colors):
    ink, paper, white, edge, red, dark_red = colors
    for i, (x, height) in enumerate([(-1.15, .47), (0, .94), (1.15, 1.42)]):
        for layer in range(i + 2):
            z = .42 + layer * .13
            block(kit, 'Operations book', (.94, 1.76, .105), (x, .16, z),
                  paper if layer % 2 else edge, .029)
        block(kit, 'Operations block', (.91, 1.68, height - (i + 2)*.10),
              (x, .16, .36 + (height + (i + 2)*.10) / 2), white, .043)
        for y in [-.27, -.12, .03]:
            block(kit, 'Plan line', (.58, .023, .008),
                  (x - .075, y, .367 + height), ink, .006)
    points = [(-1.66, -.46, .85), (-.86, -.46, .85), (-.58, -.46, 1.32),
              (.26, -.46, 1.32), (.57, -.46, 1.79), (1.56, -.46, 1.79)]
    tab = ribbon(kit, 'Shared operating pattern', points, .36, .08, red, dark_red)
    return tab


def software(kit, colors):
    ink, paper, white, edge, red, dark_red = colors
    for i, y in enumerate([-.66, 0, .66]):
        block(kit, 'Issue tray', (3.01, .58, .17), (0, y, .45), edge, .032)
        for x in [-1.37, 1.37]:
            block(kit, 'Card register', (.10, .53, .26), (x, y, .5), ink, .023)
        for j in range(i + 2):
            card = marked_card(kit, 'Customer signal', (-.79 + j*.42, y, .57 + j*.11),
                               white, ink, (.72, .53), 2)
            card.rotation_euler.y = -(j+1) * .18
    sorter = kit.empty('Fan into the open lane', (.84, -.66, .66))
    for i, y in enumerate([-.66, 0, .66]):
        knob = disk(kit, 'Priority puck', .23, .12, (.86, y, .68 + .12*i),
                    red if i != 1 else dark_red, .026)
        kit.parent(knob, sorter)
    return sorter


def resources(kit, colors):
    ink, paper, white, edge, red, _ = colors
    block(kit, 'Book board sleeve', (2.57, 1.87, .18), (-.45, .14, .5), ink, .054)
    for y in [-.74, 1.02]:
        block(kit, 'Sleeve seam', (2.59, .10, .78), (-.45, y, .85), ink, .035)
    block(kit, 'Slipcase back', (.18, 1.86, .78), (-1.64, .14, .85), ink, .048)
    for i in range(5):
        card = marked_card(kit, 'Reference card', (.23 + i*.08, .13, .59 + i*.1),
                           paper if i % 2 else white, ink, (2.48, 1.54), 3)
        card.rotation_euler.z = -.04*i
    draw = kit.empty('Pull the reference card', (.79, .01, 1.07))
    kit.parent(marked_card(kit, 'Ready-to-use reference', (.79, .01, 1.07),
                          white, ink, (2.51, 1.54), 4), draw)
    kit.parent(block(kit, 'Pull tab', (.37, .50, .105), (1.9, -.41, 1.12),
                     red, .041), draw)
    return draw


def about(kit, colors):
    ink, paper, white, edge, red, _ = colors
    disk(kit, 'Compass body', 1.20, .32, (0, 0, .55), ink, .050)
    disk(kit, 'Compass dial', 1.13, .18, (0, 0, .74), white, .037)
    for i in range(32):
        angle = i*pi/16
        mark = block(kit, 'Compass dial tick', (.043, .16 if i % 4 == 0 else .09, .012),
                     (sin(angle), cos(angle), .837), edge if i % 4 else ink, .005)
        mark.rotation_euler.z = -angle
    needle = kit.empty('Set the compass needle', (0, 0, .88))
    pointer = kit.mesh('Red pointing hand',
                      [(-.142, -.63, .88), (.142, -.63, .88), (.142, .29, .88),
                       (.31, .29, .88), (0, .87, .88), (-.31, .29, .88), (-.142, .29, .88)],
                      [(0, 1, 2, 3, 4, 5, 6)], red)
    solid = pointer.modifiers.new('Powder-coated gauge', 'SOLIDIFY')
    solid.thickness = .080
    kit.parent(pointer, needle)
    disk(kit, 'Compass pin', .097, .14, (0, 0, .92), ink)
    return needle


def blog(kit, colors):
    ink, paper, white, edge, red, dark_red = colors
    card = marked_card(kit, 'Printing proof', (.48, -.37, .44), white, ink, (2.42, 1.32), 4)
    card.rotation_euler.z = -.12
    block(kit, 'Ink roller frame', (2.18, .22, .29), (-.20, .75, .79), ink, .044)
    for x in [-1.22, .82]:
        block(kit, 'Roller stand', (.20, .71, .44), (x, .73, .58), edge, .04)
    lever = kit.empty('Ink a fresh proof', (-.20, .67, 1.07))
    roller = disk(kit, 'Letterpress roller', .31, 1.85, (-.20, .67, 1.07), red, .05)
    roller.rotation_euler.y = pi/2
    kit.parent(roller, lever)
    for x in [-1.19, .79]:
        axle = disk(kit, 'Roller axle', .11, .22, (x, .67, 1.07), dark_red)
        axle.rotation_euler.y = pi/2
        kit.parent(axle, lever)
    return lever


OBJECTS = {
    'workshops': workshop, 'workflows': workflow, 'automations': automation,
    'diligence': diligence, 'portfolio': portfolio, 'software': software,
    'resources': resources, 'about': about, 'blog': blog,
}
MOTIONS = {
    'workshops': (.55, .10, .19), 'workflows': (.46, 0, .04), 'automations': (0, 0, -.295),
    'diligence': (.72, .26, 0), 'portfolio': (0, .01, .26), 'software': (0, .43, .12),
    'resources': (.33, -.19, .36), 'about': (0, 0, 0), 'blog': (0, -.68, -.18),
}


def build_object(kit, name):
    colors = tuple(kit.material(label, value, roughness=.64 if label != 'Red enamel' else .38,
                                coat=.24 if label == 'Red enamel' else .0)
                   for label, value in [('Charcoal', INK), ('Warm stock', PAPER), ('Ivory stock', WHITE),
                                        ('Cut edge', EDGE), ('Red enamel', RED), ('Dark red', DARK_RED)])
    model = kit.empty('Working Object')
    previous = set(kit.scene.objects)
    plate(kit, colors)
    actuator = OBJECTS[name](kit, colors)
    for obj in set(kit.scene.objects) - previous:
        if not obj.parent:
            kit.parent(obj, model)

    # Ease a deliberate mechanical action out and back. The rest pose is frame one.
    initial = actuator.location.copy()
    travel = Vector(MOTIONS[name])
    last = kit.scene.frame_end + 1
    for phase, distance in [(0, 0), (.09, 0), (.54, 1), (.66, 1), (1, 0)]:
        frame = 1 + round((last-1)*phase)
        if name == 'about':
            actuator.rotation_euler.z = -1.18 * distance
            actuator.keyframe_insert('rotation_euler', frame=frame, group='Mechanism')
        else:
            actuator.location = initial + travel * distance
            actuator.keyframe_insert('location', frame=frame, group='Mechanism')

    kit.camera((6.65, -9.1, 7.45), (0, 0, 1.08), ortho_scale=5.85)
    kit.world('#FFF6EA', .34)
    kit.area('Window • raking across the stock', (-3.9, -4.2, 6.4), (0, 0, .8),
             740, '#FFF4E4', 4.7)
    kit.area('Ivory bounce', (4.8, -1, 4.4), (0, 0, 1.1), 225, '#EDF2FF', 3.8)
    kit.area('Back edge strip', (1, 4.0, 5.4), (0, 0, .45), 460, '#FFF0DB', 3.1, size_y=1.8)
    kit.scene.frame_set(1)
    kit.render(engine='EEVEE', exposure=.22, look='AgX - Medium High Contrast')
