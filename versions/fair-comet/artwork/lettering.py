"""Convert the bundled display font to solid-state outline glyphs.

Run with FontTools and brotli. Only the Latin display glyphs used by this
version and standard English punctuation are exported.
"""
import json
import sys

from fontTools.pens.basePen import BasePen
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont


class OutlinePen(BasePen):
    def __init__(self, glyphs, scale):
        super().__init__(glyphs)
        self.scale = scale
        self.commands = []

    def point(self, point):
        return " ".join(str(round(value * self.scale)) for value in point)

    def _moveTo(self, point):
        self.commands.extend(("m", self.point(point)))

    def _lineTo(self, point):
        self.commands.extend(("l", self.point(point)))

    def _qCurveToOne(self, control, end):
        self.commands.extend(("q", self.point(end), self.point(control)))

    def _curveToOne(self, control, control2, end):
        self.commands.extend(("b", self.point(end), self.point(control), self.point(control2)))

    def _closePath(self):
        pass

    def _endPath(self):
        pass


def convert(source, destination, weight=700):
    font = instantiateVariableFont(TTFont(source), {"wght": int(weight)})
    glyphs = font.getGlyphSet()
    characters = font.getBestCmap()
    scale = 1000 / font["head"].unitsPerEm
    output = {}
    for codepoint, name in characters.items():
        if not (32 <= codepoint <= 255 or 0x2000 <= codepoint <= 0x2070 or codepoint in (0x2212, 0x2192)):
            continue
        outline = OutlinePen(glyphs, scale)
        glyph = glyphs[name]
        glyph.draw(outline)
        output[chr(codepoint)] = {"ha": round(glyph.width * scale), "o": " ".join(outline.commands)}
    metrics = font["head"]
    values = {
        "familyName": font["name"].getBestFamilyName(),
        "resolution": 1000,
        "boundingBox": {"yMin": round(metrics.yMin * scale), "yMax": round(metrics.yMax * scale)},
        "underlineThickness": 50,
        "glyphs": output,
    }
    with open(destination, "w", encoding="utf-8") as file:
        json.dump(values, file, ensure_ascii=False, separators=(",", ":"))
        file.write("\n")


if __name__ == "__main__":
    convert(*sys.argv[1:4])
