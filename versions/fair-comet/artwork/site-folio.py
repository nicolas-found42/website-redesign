"""The page's document, index, binding and chapter sheets."""
from math import pi


def materials(kit):
    values = [
        ('Oxide frame', '#312722', .74),
        ('Pressed ivory', '#F6EDD9', .76),
        ('Brown cut edge', '#967D62', .58),
        ('Felt compartment', '#311D20', .9),
        ('Binding brass', '#B28D5D', .39),
        ('Red index tab', '#B70611', .34),
        ('Deep indent', '#130E0C', .95),
    ]
    return [kit.material(name, color, roughness=rough) for name, color, rough in values]


def laminate(kit, name, center, size, color, bevel):
    return kit.box(name, size, center, color, bevel=bevel)


def screws(kit, locations, brass, sink):
    for x, y, z in locations:
        kit.cylinder('Binding rivet', .071, .045, (x, y, z), brass, segments=24, bevel=.012)
        laminate(kit, 'Slotted rivet head', (x, y, z+.025), (.09, .016, .006), sink, .003)


def build_folio(kit, kind):
    cloth, paper, edge, felt, brass, red, sink = materials(kit)
    model = kit.empty('Folio construction')
    previous = set(kit.scene.objects)
    if kind == 'folio':
        # The complete web opening is a single piece of joinery. The two shallow
        # faces reserve flat reading/interaction regions on either side of the hinge.
        laminate(kit, 'Linen wrap cover', (0, 0, 0), (12.22, 7.0, .47), cloth, .19)
        laminate(kit, 'Chamfered short edge', (0, -.15, .235), (12.06, 6.55, .07), edge, .11)
        laminate(kit, 'Left leaf backing', (-2.58, .02, .36), (6.72, 6.54, .19), edge, .067)
        laminate(kit, 'Left leaf reading face', (-2.58, .09, .478), (6.66, 6.45, .12), paper, .05)
        laminate(kit, 'Swivel binding', (.83, .01, .40), (.19, 6.56, .28), brass, .08)
        laminate(kit, 'Right well wood rim', (3.44, -.02, .38), (5.06, 6.52, .25), cloth, .115)
        laminate(kit, 'Right well felt floor', (3.44, -.02, .53), (4.79, 6.28, .04), felt, .065)
        laminate(kit, 'Recessed filing lip', (3.44, -2.93, .58), (4.78, .28, .17), cloth, .057)
        rail = kit.empty('Recessed filing lip grip', (4.38, -2.93, .67))
        kit.parent(laminate(kit, 'Pull tab', (4.38, -2.93, .68), (1.08, .27, .11), red, .055), rail)
        for x in [-5.50, 5.68]:
            screws(kit, [(x, y, .57) for y in (-2.81, 2.81)], brass, sink)
        scale = 12.7
        matte = '#1C1412'
    elif kind == 'leaf':
        # Portrait crop with a single strong left binding. The ivory plane remains
        # quiet so the owner-approved copy can reflow and grow on the face.
        laminate(kit, 'Portrait cloth cover', (0, 0, 0), (6.68, 8.26, .4), cloth, .135)
        laminate(kit, 'Portrait board edge', (.10, -.07, .24), (6.33, 8.02, .13), edge, .075)
        laminate(kit, 'Portrait reading face', (.16, .03, .355), (6.23, 7.88, .13), paper, .062)
        laminate(kit, 'Portrait metal spine', (-3.06, 0, .51), (.18, 7.89, .21), brass, .075)
        screws(kit, [(-3.05, y, .64) for y in (-3.4, 0, 3.4)], brass, sink)
        laminate(kit, 'Red finder tab', (2.72, -3.84, .449), (.76, .26, .13), red, .04)
        scale = 8.74
        matte = '#1C1412'
    else:
        laminate(kit, 'Chapter cover', (0, 0, 0), (12.0, 6.71, .41), cloth, .14)
        laminate(kit, 'Chapter edge', (0, -.11, .23), (11.92, 6.48, .15), edge, .093)
        laminate(kit, 'Chapter working face', (.10, .015, .36), (11.75, 6.48, .11), paper, .066)
        laminate(kit, 'Narrow binding', (-5.77, .01, .48), (.18, 6.30, .20), brass, .057)
        screws(kit, [(-5.77, y, .59) for y in (-2.71, 0, 2.71)], brass, sink)
        laminate(kit, 'Chapter index', (4.82, 2.98, .463), (1.03, .24, .15), red, .047)
        scale = 12.4
        matte = '#251918'
    for obj in set(kit.scene.objects)-previous:
        if not obj.parent:
            kit.parent(obj, model)
    kit.world('#F8ECE0', .4)
    kit.area('Wall of light', (-3.8, 3, 10.0), (0, 0, 0), 1700, '#FFF0DD', 5.4)
    kit.area('Desk fill', (4, -4.2, 10), (0, 0, 0), 750, '#EDF1FF', 6.0)
    kit.camera((0, 0, 18), (0, 0, 0), ortho_scale=scale)
    kit.render(engine='EEVEE', exposure=.3, look='AgX - Medium High Contrast', motion_blur=False)
    # Render one moving light sweep for Studio review, with all print faces fixed.
    light = kit.scene.objects['Wall of light']
    at_rest = light.location.copy()
    for fraction, movement in [(0, 0), (.5, 1.8), (1, 0)]:
        light.location.x = at_rest.x + movement
        light.keyframe_insert("location", frame=1 + round(kit.scene.frame_end*fraction))
    kit.scene.frame_set(1)
