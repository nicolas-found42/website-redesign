"""Lighting, finish and surrounding architecture for the real Found42 Factory."""
import bpy
from mathutils import Vector


def light_foundry(scene):
    def shader(name):
        return bpy.data.materials[name].node_tree.nodes.get("Principled BSDF")

    def ceramic_paint(name, color_low, color_high, rough_low, rough_high, scale):
        material = bpy.data.materials[name]
        bsdf = shader(name)
        nodes = material.node_tree.nodes
        links = material.node_tree.links
        position = nodes.new("ShaderNodeTexCoord")
        position.label = "Surface coordinates in physical model orientation"
        cloud = nodes.new("ShaderNodeTexNoise")
        cloud.label = "Large-scale pigment variation"
        cloud.inputs["Scale"].default_value = scale
        cloud.inputs["Detail"].default_value = 3.1
        fine = nodes.new("ShaderNodeTexNoise")
        fine.label = "Fine finish texture"
        fine.inputs["Scale"].default_value = 88
        fine.inputs["Detail"].default_value = 2
        for noise in [cloud, fine]:
            links.new(position.outputs["Object"], noise.inputs["Vector"])
        albedo = nodes.new("ShaderNodeValToRGB")
        albedo.color_ramp.elements[0].position = .19
        albedo.color_ramp.elements[0].color = (*color_low, 1)
        albedo.color_ramp.elements[1].position = .82
        albedo.color_ramp.elements[1].color = (*color_high, 1)
        links.new(cloud.outputs["Fac"], albedo.inputs[0])
        links.new(albedo.outputs["Color"], bsdf.inputs["Base Color"])
        rough = nodes.new("ShaderNodeMapRange")
        rough.inputs["To Min"].default_value = rough_low
        rough.inputs["To Max"].default_value = rough_high
        links.new(fine.outputs["Fac"], rough.inputs["Value"])
        links.new(rough.outputs["Result"], bsdf.inputs["Roughness"])
        bump = nodes.new("ShaderNodeBump")
        bump.inputs["Strength"].default_value = .15 if "concrete" in name else .21
        bump.inputs["Distance"].default_value = .010 if "concrete" in name else .004
        links.new(fine.outputs["Fac"], bump.inputs["Height"])
        links.new(bump.outputs["Normal"], bsdf.inputs["Normal"])
        # Retain glTF-compatible scalar values as the bake/export fallback.
        bsdf.inputs["Base Color"].default_value = tuple((a+b)/2 for a,b in zip(color_low,color_high)) + (1,)
        bsdf.inputs["Roughness"].default_value = (rough_low+rough_high)/2

    ceramic_paint("Oyster enamel concrete",(.27,.205,.154),(.39,.315,.25),.43,.65,1.92)
    ceramic_paint("Indigo cast steel",(.025,.051,.068),(.043,.076,.096),.38,.54,4.20)
    ceramic_paint("Cast iron",(.028,.039,.047),(.051,.062,.067),.42,.62,4.7)
    ceramic_paint("Machine brass",(.26,.151,.065),(.40,.248,.111),.42,.58,9.0)
    ceramic_paint("Dispatch wood",(.100,.053,.040),(.176,.102,.073),.57,.73,5.2)
    shader("Signal lacquer").inputs["Base Color"].default_value = (.70,.033,.024,1)
    shader("Signal lacquer").inputs["Coat Weight"].default_value = .56
    shader("Signal lacquer").inputs["Coat Roughness"].default_value = .23
    shader("Uncoated proof").inputs["Base Color"].default_value = (.91,.79,.63,1)

    # The word faces are pigment, separate from the hardware casting.
    inks = {
        "Cast iron": ("Cast lettering ink",(.012,.018,.021,1)),
        "Signal lacquer": ("Matte vermilion lettering",(.60,.021,.009,1)),
        "Uncoated proof": ("Dry cream lettering",(.91,.81,.65,1)),
    }
    prepared = {}
    for part in scene.objects:
        if part.type != "FONT" or not part.data.materials:
            continue
        finish = part.data.materials[0]
        if finish.name not in inks:
            continue
        name,color = inks[finish.name]
        if name not in prepared:
            ink = bpy.data.materials.new(name)
            ink.use_nodes = True
            surf = ink.node_tree.nodes.get('Principled BSDF')
            surf.inputs['Base Color'].default_value = color
            surf.inputs['Roughness'].default_value = .84
            surf.inputs['Specular IOR Level'].default_value = .18
            prepared[name] = ink
        part.data.materials[0] = prepared[name]

    previous = [obj for obj in scene.objects if obj.type == "LIGHT"]
    for light in previous:
        bpy.data.objects.remove(light, do_unlink=True)

    def area(name, at, aim, kelvin_rgb, power, size, size_y=None):
        data = bpy.data.lights.new(name, "AREA")
        data.color = kelvin_rgb
        data.energy = power
        data.shape = "RECTANGLE" if size_y is not None else "DISK"
        data.size = size
        if size_y is not None:
            data.size_y = size_y
        obj = bpy.data.objects.new(name, data)
        scene.collection.objects.link(obj)
        obj.location = at
        obj.rotation_euler = (Vector(aim)-obj.location).to_track_quat('-Z','Y').to_euler()
        return obj

    area("Strike side window",(-5.6,-3.6,7.2),(.02,-.20,1.2),(1.0,.78,.55),2100,3.0,4.2)
    area("Raking blue edge",(2.3,4.3,4.7),(-.65,.56,1.78),(.31,.57,1.0),980,2.3,3.0)
    area("Strike reading strip",(-.6,-6.0,4.0),(-.3,-.6,1.15),(1.0,.88,.72),390,6.25,.63)
    area("Assembly overhead bank",(8.75,-.60,6.9),(8.95,.16,2.1),(.73,.87,1.0),1250,4.1,3.5)
    area("Assembly bronze edge",(6.82,3.5,4.7),(9.2,.27,2.1),(1.0,.59,.28),480,3.7,.6)
    area("Dispatch drawer strip",(17.32,-4.55,5.9),(17.8,2.0,2.25),(1.0,.70,.46),1730,2.0,5.2)
    area("Dispatch cooler fill",(21.5,-2.2,5.2),(17.8,1.25,2.1),(.53,.71,1.0),430,2.8,2.4)

    # Real strips underneath the original practical lamps ground the portal.
    for x in [4.5,13.5]:
        for y in [-2.5,-.30,1.90]:
            area("Practical downlight", (x,y,4.91),(x,y,.35),(1.0,.63,.32),185,.59,.66)

    def material(name, color, roughness, metal=0):
        obj = bpy.data.materials.new(name)
        obj.use_nodes = True
        bsdf = obj.node_tree.nodes.get('Principled BSDF')
        bsdf.inputs['Base Color'].default_value = (*color,1)
        bsdf.inputs['Roughness'].default_value = roughness
        bsdf.inputs['Metallic'].default_value = metal
        return obj

    tread = material("Sealed anthracite corridor",(.028,.035,.037),.60)
    false_wall = material("Indigo wall beyond the line",(.031,.042,.054),.71)
    strut = material("Tarnished wall fittings",(.106,.065,.032),.47,.52)
    window_frame = material("Blue-black window fins",(.023,.035,.047),.53,.22)
    glow = bpy.data.materials["Porcelain light"]

    def architecture(name, dims, at, mat, bevel=.028):
        bpy.ops.mesh.primitive_cube_add(size=1,location=at)
        obj = bpy.context.object
        obj.name = name
        obj.dimensions = dims
        bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
        obj.data.materials.append(mat)
        if bevel:
            mod = obj.modifiers.new("Soft fitted edge","BEVEL")
            mod.width=bevel
            mod.segments=3
            norm = obj.modifiers.new("Frame normals","WEIGHTED_NORMAL")
            norm.keep_sharp=True
        return obj

    architecture("Lower factory foundation",(57,38,.3),(8.5,.0,-.88),tread,.0)
    architecture("Deep workshop shell",(49,.38,10),(8.5,5.9,3.50),false_wall,.0)
    architecture("Left corridor buttress",(.72,7.4,8),(-7.0,3.8,3.3),window_frame,.10)
    architecture("Right corridor buttress",(.72,7.4,8),(26.7,3.8,3.3),window_frame,.10)
    for x in [-5,0,5,10,15,20,25]:
        architecture("Rear vertical steel girder",(.42,.53,9),(x,5.51,3.8),window_frame,.045)
        inset = 1.3 if x < 10 else 1.7
        architecture("Rear wall concealed practical",(.06,.04,1.24),(x+.25,5.22,inset),glow,.007)
    for z in [1.18,4.03,5.63]:
        architecture("Supply rail beyond rear wall",(48,.10,.12),(8.50,5.32,z),strut,.02)
    for x in [-5.75,-4.88,-4.01]:
        fin = architecture("Window fin shadow occluder",(.18,1.95,3.2),(x,-1.3,5.85),window_frame,.02)
        fin.visible_camera = False
    for x in [4.5,13.5]:
        for y in [-4.24,2.64]:
            for z in [.54,4.66]:
                architecture("Brass portal tie",(.91,.083,.13),(x,y,z),strut,.026)

    scene.world.node_tree.nodes["Background"].inputs["Color"].default_value = (.10,.145,.22,1)
    scene.world.node_tree.nodes["Background"].inputs["Strength"].default_value = .29
    scene.render.engine = "CYCLES"
    scene.cycles.samples = 24
    scene.cycles.use_denoising = True
    scene.cycles.max_bounces = 5
    scene.view_settings.view_transform = "AgX"
    scene.view_settings.look = "AgX - Medium High Contrast"
    scene.view_settings.exposure = .26


def build(kit):
    build_factory(kit)
    light_foundry(kit.scene)
    kit.render(engine="CYCLES",exposure=.26,look="AgX - Medium High Contrast",motion_blur=False,bounces=5)
