# One scene surfaces and ground

Reading rooms, assessments and the consultation use the same mounted canvas as
the press. Their scrollable HTML faces use the camera projection and the
console's world matrix. The WebGL scene supplies the steel housing, brass
collar, latch, upright and floor shoe. The Consultation faces project onto
the original two cabinets, which carry cast lettering until the live face
can take over. The settled HTML faces expose native fields, links and
reading order. The directory can
take over that space. No CSS renderer with an independent camera is involved.

The matrix maps top-left DOM pixels to the local face, then through the world,
camera and clip-to-CSS-pixel matrices. Use CSS viewport dimensions here, including
space taken up by the hub and review strips. The renderer can use a different
backing resolution. The face scrolls inside its frame so the housing and props
keep their positions when reading, answering or opening a direct anchor.
This uses the same projective relationship as
[Three.js vector projection](https://threejs.org/docs/pages/Vector3.html#project)
and [CSS matrix3d](https://www.w3.org/TR/css-transforms-2/#funcdef-matrix3d).
The [Three.js CSS3D renderer](https://threejs.org/docs/pages/CSS3DRenderer.html)
documents zoom restrictions, and the
[mixed-renderer example](https://github.com/mrdoob/three.js/blob/dev/examples/css3d_mixed.html)
shows a separate aperture approach for foreground occlusion.

The shared floor is at Y = −0.18. The lowest authored station floor top is
Service Floor at −0.155. Complete rooms retain their local slabs. Standalone
mechanisms seat their lowest visible geometry on the floor and carry their
authored camera with them. The six rest bounds measured from the shipped GLBs
were Registration −1.165, Dispatch −1.795, Company −1.730, Audience −1.110,
Testimonials −2.650 and Archive −4.675.
[Three.js Box3](https://threejs.org/docs/pages/Box3.html#setFromObject) provides
the transformed bounds. The audience wheel goes 0.10 below the bench near the
end of its authored clip. Atlas lands on its rest pose. Recheck that wheel if
the room starts seeking the clip.

The authored surroundings that used to make some models self-contained are
suppressed in the atlas. One enclosed workshop supplies the floor, exterior
walls, roof girders, windows and tracks. Stations use individually laid out
X positions in three rows 28 units apart. Keep the machinery, working slabs
and local fixture parts attached when replacing the outer walls. A landing
camera usually sits 13–20 units in front of its model, which leaves a clear
aisle between the neighboring rows.

The flight controls lift the camera out into the aisle before crossing.
Their heights are capped below the room's overhead fixtures. Check a change
to clearance against both orientations, including Consultation to Departure
in both directions and the high camera at the press's assembly stop. Inspect
matched landing and travel frames with the hub and review strips present.
[Playwright screenshots](https://playwright.dev/docs/screenshots) capture
the composited HTML face and WebGL geometry together.
