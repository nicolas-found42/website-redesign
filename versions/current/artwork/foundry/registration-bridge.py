"""A registering gate built as the entrance to the skills and services rooms."""

from math import pi


def build(kit):
    iron = kit.material(
        "Dark fired enamel", "#25424A", roughness=0.47, coat=0.24, metallic=0.34
    )
    edge = kit.material(
        "Polished bronze edges", "#AD8253", roughness=0.31, metallic=0.63
    )
    recess = kit.material("Oxidized recess", "#101E25", roughness=0.73, metallic=0.18)
    lead = kit.material("Warm brushed alloy", "#D2BBA0", roughness=0.46, metallic=0.27)
    wax = kit.material("Vermilion carrier", "#9E352B", roughness=0.29, coat=0.39)
    lamp = kit.material(
        "Opal lamp",
        "#FFD99B",
        roughness=0.39,
        emission="#FFD397",
        emission_strength=0.68,
    )

    def block(name, size, position, material, bevel=0.045, parent=None):
        part = kit.box(name, size, position, material, bevel=bevel)
        if parent is not None:
            kit.parent(part, parent)
        return part

    block("Deep iron header", (10.8, 0.78, 0.78), (0, 0.64, 1.25), iron, 0.12)
    block("Header inset", (9.66, 0.21, 0.39), (0, 0.168, 1.26), recess, 0.05)
    block("Opal below iron ledge", (9.48, 0.13, 0.075), (0, 0.031, 1.04), lamp, 0.03)
    block("Bronze ceiling flange", (10.94, 0.15, 0.14), (0, 0.26, 1.73), edge, 0.05)
    block("Casting foot", (10.72, 1.67, 0.18), (0, 0.37, -0.94), iron, 0.068)
    block(
        "Bronze lip at door base", (10.06, 0.15, 0.10), (0, -0.53, -0.77), edge, 0.041
    )
    for side in (-1, 1):
        x = side * 4.56
        block("Bronze upright", (0.19, 0.22, 1.93), (x, -0.04, 0.06), edge, 0.035)
        block("Deep doorpost", (0.66, 0.92, 2.54), (x, 0.55, 0.20), iron, 0.095)
        block(
            "Dark guide inside post",
            (0.11, 0.69, 1.77),
            (x + side * 0.326, 0.06, 0.08),
            recess,
            0.025,
        )
        pivot = kit.empty(
            "Spring loaded indexing arm " + str(side), (x - side * 0.18, -0.13, 0.63)
        )
        block(
            "Canted polished index arm",
            (0.82, 0.16, 0.22),
            (x - side * 0.58, -0.23, 0.63),
            edge,
            0.060,
            pivot,
        )
        kit.parent(
            kit.cylinder(
                "Indexing button",
                0.151,
                0.12,
                (x - side * 0.94, -0.22, 0.62),
                lead,
                rotation=(90, 0, 0),
                segments=24,
            ),
            pivot,
        )
        kit.animate(
            pivot,
            "rotation_euler",
            lambda t, side=side: (0, side * (0.69 - 0.72 * min(1, t * 1.55) ** 2), 0),
        )
        for level in (-0.58, 0.70, 1.35):
            kit.cylinder(
                "Blackened bolt head",
                0.087,
                0.045,
                (x, -0.226, level),
                recess,
                rotation=(90, 0, 0),
                segments=12,
            )
        for offset in (-0.32, -0.13, 0.06):
            block(
                "Stack of leaf guides",
                (2.66, 0.12, 0.095),
                (side * 2.8, 0.46, offset),
                edge,
                0.026,
            )

    shaft = kit.empty("Red carrier sash", (0, -0.24, -0.41))
    block("Case", (1.53, 0.42, 0.55), (0, -0.24, -0.41), wax, 0.084, shaft)
    stamp = block(
        "Polished diagonal register",
        (0.70, 0.035, 0.06),
        (0, -0.478, -0.405),
        lead,
        0.024,
        shaft,
    )
    stamp.rotation_euler.y = pi / 9
    kit.animate(
        shaft,
        "location",
        lambda t: (
            0,
            -0.24,
            -0.41 + 0.71 * (min(1, t * 1.43) ** 2) * (3 - 2 * min(1, t * 1.43)),
        ),
    )
    for side in (-1, 1):
        x = side * 0.92
        block(
            "Vertical carrier guide", (0.17, 0.31, 1.46), (x, 0.30, -0.16), edge, 0.041
        )
        block(
            "Machined rail recess", (0.19, 0.23, 1.30), (x, 0.20, -0.17), recess, 0.024
        )
        for z in (-0.56, 0.25):
            kit.cylinder(
                "Fastener behind the red case",
                0.052,
                0.055,
                (x, 0.047, z),
                lead,
                rotation=(90, 0, 0),
                segments=12,
            )
    block(
        "Brass rear messenger track", (2.06, 0.12, 0.092), (0, 0.65, -0.61), edge, 0.027
    )
    block("Depth in the passage", (10.85, 0.31, 2.63), (0, 0.99, 0.15), recess, 0.09)
    block("Inset lower shelf", (10.7, 1.73, 0.19), (0, 0.42, -1.02), iron, 0.072)
    kit.camera((1.60, -13.80, 3.80), (0, 0.20, 0.24), lens=35)
    kit.area(
        "Large warm reflection", (-4.3, -5.0, 6.4), (0, 0, 0.32), 1470, "#FFE1B6", 4.6
    )
    kit.area("Cool steel edge", (4.5, 2.19, 5.0), (0, 0.15, 0.4), 1200, "#B9D7F5", 4.0)
    kit.area("Wide traveling fill", (0, -6.2, 2.1), (0, 0.44, 0.1), 260, "#FFF0D2", 6.2)
    kit.world("#26373E", 0.42)
    kit.render(engine="EEVEE", look="AgX - Medium High Contrast", exposure=0.15)
