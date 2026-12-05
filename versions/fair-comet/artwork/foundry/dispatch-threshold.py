"""A traversable threshold with a tracked case and a separable camera path."""

from math import pi


def build(kit):
    enamel = kit.material("Graphite enamel", "#243238", metallic=0.36, roughness=0.42)
    casing = kit.material("Cast iron", "#172733", metallic=0.45, roughness=0.5)
    stock = kit.material("Ivory porcelain", "#DBCCAE", roughness=0.67)
    brass = kit.material("Worn brass", "#B18A55", metallic=0.72, roughness=0.37)
    red = kit.material("Oxide red carrier", "#AC3C2D", coat=0.28, roughness=0.33)
    glass = kit.material(
        "Lit amber lens", "#EFC184", emission="#F9B168", emission_strength=0.57
    )

    def box(name, size, location, finish, radius=0.05, parent=None):
        part = kit.box(name, size, location, finish, bevel=radius)
        if parent:
            kit.parent(part, parent)
        return part

    def eased(start, end, time):
        fraction = min(1, max(0, (time - start) / (end - start)))
        return fraction * fraction * (3 - 2 * fraction)

    kit.empty("HOME_EXIT", (0, -3.1, 1.52))
    kit.empty("RESOURCES_ENTRY", (0, 3.62, 1.52))
    box("Dark floor casting", (13.4, 14.8, 0.7), (0, 1.2, -1.19), casing, 0.25)
    box("Cast bridge bed", (8.8, 13.3, 0.52), (0, 0.72, -0.77), enamel, 0.14)
    box("Service beam behind gate", (12.2, 1.23, 0.52), (0, 0.9, 4.15), casing, 0.17)

    for side in (-1, 1):
        x = side * 4.03
        box("Upright casting", (1.47, 2.0, 5.4), (x, 0.75, 1.45), enamel, 0.21)
        box(
            "Polished reveal",
            (0.25, 0.65, 4.69),
            (side * 3.43, -0.05, 1.45),
            brass,
            0.08,
        )
        box(
            "Deferred passage wall",
            (0.48, 7.9, 4.5),
            (side * 4.55, 4.8, 1.43),
            casing,
            0.11,
        )
        box(
            "Entrance light channel",
            (0.19, 0.12, 2.85),
            (side * 3.85, -0.32, 1.55),
            glass,
            0.04,
        )
        box(
            "Brass bridge rail",
            (0.16, 11.1, 0.19),
            (side * 0.9, 0.83, -0.32),
            brass,
            0.04,
        )
        box(
            "Lateral service track",
            (0.63, 11.1, 0.25),
            (side * 1.28, 0.83, -0.48),
            casing,
            0.06,
        )
        for y in (-3.32, -1.54, 0.24, 2.02, 3.8, 5.58):
            kit.cylinder(
                "Recessed bridge fastener",
                0.11,
                0.08,
                (side * 1.42, y, -0.28),
                brass,
                segments=12,
            )
        hinge = kit.empty("Shutter hinge " + str(side), (side * 3.15, 0.25, 0))
        box(
            "Deep swing shutter",
            (3.02, 0.39, 4.09),
            (side * 1.66, 0.25, 1.48),
            enamel,
            0.12,
            hinge,
        )
        box(
            "Collar at the free edge",
            (0.07, 0.27, 3.64),
            (side * 0.26, 0.03, 1.47),
            brass,
            0.024,
            hinge,
        )
        for z in (0.02, 0.49, 0.96, 1.43, 1.9, 2.37, 2.84):
            box(
                "Inset horizontal rib",
                (1.96, 0.13, 0.085),
                (side * 1.76, 0.002, z),
                casing,
                0.025,
                hinge,
            )
        lag = 0.055 if side > 0 else 0.0
        kit.animate(
            hinge,
            "rotation_euler",
            lambda t, side=side, lag=lag: (
                0,
                0,
                -side * pi * 0.42 * eased(0.1 + lag, 0.49 + lag, t),
            ),
        )

    for y in (-3.0, -2.1, -1.2, -0.3, 0.6, 1.5, 2.4, 3.3, 4.2, 5.1):
        box("Crossed rail sleeper", (2.18, 0.17, 0.18), (0, y, -0.41), brass, 0.035)

    box("Archive wall casting", (10.9, 0.48, 5.7), (0, 7.62, 1.58), enamel, 0.2)
    box("Archive light top ledge", (7.68, 0.46, 0.39), (0, 7.05, 3.44), casing, 0.09)
    box("Warm light behind the dock", (6.84, 0.12, 0.21), (0, 6.81, 3.36), glass, 0.06)
    box("Cast destination plaque", (3.65, 0.19, 0.88), (0, 7.19, 2.18), brass, 0.095)
    box(
        "Porcelain destination face", (3.5, 0.085, 0.73), (0, 7.056, 2.18), stock, 0.055
    )
    kit.text(
        "Free resources",
        size=0.35,
        location=(0, 6.965, 2.18),
        material=casing,
        extrude=0.035,
        bevel=0.005,
        name="Cast Resources title",
    )
    box("Seated platform", (4.1, 1.88, 0.46), (0, 5.61, -0.66), casing, 0.16)
    for side in (-1, 1):
        box(
            "Archive dock upright",
            (0.44, 0.53, 3.33),
            (side * 3.16, 6.91, 1.7),
            brass,
            0.09,
        )
        box(
            "Ivory inset beside track",
            (1.21, 0.14, 1.76),
            (side * 2.02, 7.25, 1.5),
            stock,
            0.11,
        )
        box(
            "Archive receiving fork",
            (0.24, 1.56, 0.18),
            (side * 0.96, 5.45, -0.19),
            brass,
            0.056,
        )
    scanner = kit.empty("Case registration lever", (1.39, 5.75, 0.48))
    box(
        "Amber under scanner tip",
        (0.21, 0.16, 0.07),
        (1.04, 5.7, 0.42),
        glass,
        0.026,
        scanner,
    )
    box(
        "Bronze scanner arm",
        (0.71, 0.23, 0.13),
        (1.28, 5.74, 0.49),
        brass,
        0.046,
        scanner,
    )
    kit.animate(
        scanner, "rotation_euler", lambda t: (0, -pi / 4 * eased(0.79, 0.96, t), 0)
    )

    carrier = kit.empty("Traveling red case", (0, -2.55, 0.02))
    box(
        "Carrier enamel shell", (1.62, 1.38, 0.62), (0, -2.55, 0.04), red, 0.14, carrier
    )
    box(
        "Bronze case base", (1.65, 1.43, 0.14), (0, -2.55, -0.27), brass, 0.055, carrier
    )
    box("Porcelain payload", (1.23, 0.92, 0.12), (0, -2.55, 0.38), stock, 0.04, carrier)
    box("Bronze push face", (0.64, 0.09, 0.18), (0, -3.29, 0.1), brass, 0.04, carrier)
    kit.animate(
        carrier, "location", lambda t: (0, -2.55 + 7.77 * eased(0.36, 0.93, t), 0.02)
    )

    wide = (2.3, -12.6, 3.8)
    aim = (0, 1.45, 1.0)
    camera = kit.camera(wide, aim, lens=36)
    kit.dolly(
        camera,
        wide,
        (0.18, -0.15, 2.28),
        target_start=aim,
        target_end=(0, 5.02, 1.43),
        t0=0.12,
        t1=0.99,
    )
    kit.area(
        "Long warm entrance reflection",
        (-4.0, -3.7, 6.6),
        (0.1, 0.3, 1.3),
        1550,
        "#FFE5BE",
        6.2,
    )
    kit.area(
        "Cool metal return", (4.4, 1.1, 6.0), (-0.2, 1.0, 1.8), 1420, "#ACCDDF", 3.8
    )
    kit.area(
        "Amber light from the archive",
        (-0.7, 5.6, 4.1),
        (0, 0.0, 0.5),
        1900,
        "#FFCA87",
        3.6,
    )
    kit.world("#222E38", 0.32)
    kit.render(engine="EEVEE", look="AgX - Medium High Contrast", exposure=0.18)
