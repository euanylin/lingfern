"""Run with fonttools 4.69.1 and DejaVuSans-Bold.ttf (2.37) as argument."""
import base64
import hashlib
import io
import json
import sys
import zlib
from pathlib import Path

from fontTools import subset
from fontTools.ttLib import TTFont

root = Path(__file__).resolve().parents[1]
source = Path(sys.argv[1])
if hashlib.sha256(source.read_bytes()).hexdigest() != "e6476c1b80502924294eed40894c5b18e06c181444ca953e5334262df9c27724":
    raise ValueError("Unexpected DejaVu Sans Bold source")
font = TTFont(source, recalcTimestamp=False)
license_file = root / "public/licenses/fern-tree/LICENSE"
license_file.parent.mkdir(parents=True, exist_ok=True)
terms = font["name"].getDebugName(0) + "\n" + font["name"].getDebugName(13)
license_file.write_text("\n".join(line.rstrip() for line in terms.splitlines()) + "\n")

# Keep the repertoire for editing, including IPA, Greek, Cyrillic and syntax symbols.
options = subset.Options()
options.hinting = False
options.layout_features = []
options.drop_tables += ["FFTM"]
options.name_IDs = [0, 5, 13, 14]
builder = subset.Subsetter(options)
builder.populate(unicodes=subset.parse_unicodes("0020-052F,1D00-1FFF,2000-22FF,27C0-27FF,2C60-2C7F,A720-A7FF"))
builder.subset(font)
for key, value in {1: "Fern Tree", 2: "Bold", 3: "Fern Tree Bold 2.37", 4: "Fern Tree Bold", 6: "FernTree-Bold"}.items():
    font["name"].setName(value, key, 3, 1, 0x409)

# Save the PDF widths alongside the compressed FontFile2 to avoid a runtime font parser.
data = io.BytesIO()
font.save(data)
def units(value):
    return round(value * 1000 / font["head"].unitsPerEm)

asset = {
    "bbox": [units(getattr(font["head"], key)) for key in ("xMin", "yMin", "xMax", "yMax")],
    "ascent": units(font["hhea"].ascent),
    "descent": units(font["hhea"].descent),
    "capHeight": units(font["glyf"]["H"].yMax),
    "glyphs": {chr(code): [font.getGlyphID(name), units(font["hmtx"][name][0])]
               for code, name in font.getBestCmap().items()},
    "length": data.tell(),
    "compressed": base64.b64encode(zlib.compress(data.getvalue(), 9)).decode(),
}
(root / "src/app/fern-tree-font.json").write_text(json.dumps(asset, separators=(",", ":")) + "\n")
