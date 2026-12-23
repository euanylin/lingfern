"""Build offline export faces with fonttools[woff] 4.69.1.

Supply the variable NotoSans<Script>[wdth,wght].ttf files from google/fonts/ofl
as <Script>.ttf alongside <Script>-OFL.txt, NotoSansCJKsc-Regular.otf from
notofonts/noto-cjk as Han.otf, and the two Plangothic V2.9.5795 release TTFs
as HanP1.ttf and HanP2.ttf. Only outlines needed for export are retained.
"""
import base64
import hashlib
import io
import json
import sys
import zlib
from pathlib import Path

from fontTools import subset
from fontTools.merge import Merger
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont

root = Path(__file__).resolve().parents[1]
source = Path(sys.argv[1])
target = root / "src/app/tree-fonts"
target.mkdir(exist_ok=True)
credits = []


def load(filename, digest):
    path = source / filename
    if hashlib.sha256(path.read_bytes()).hexdigest() != digest:
        raise ValueError(f"Unexpected export font source: {path}")
    return TTFont(path, recalcTimestamp=False)


def write(font, script, version):
    family = f"Fern Tree {script}"
    postscript = family.replace(" ", "") + "-Regular"
    for key, value in {1: family, 2: "Regular", 3: family + " " + version, 4: family + " Regular", 6: postscript}.items():
        font["name"].setName(value, key, 3, 1, 0x409)
    if "CFF " in font:
        cff = font["CFF "].cff
        cff.fontNames = [postscript]
        cff.topDictIndex[0].FamilyName = family
        cff.topDictIndex[0].FullName = family + " Regular"
    font.flavor = "woff2"
    font.save(target / f"{script}.woff2")


def reduce_font(font, codes):
    options = subset.Options()
    options.hinting = False
    options.drop_tables += ["FFTM", "prop"]
    options.name_IDs = [0, 5, 8, 9, 11, 12, 13, 14]
    builder = subset.Subsetter(options)
    builder.populate(unicodes=codes)
    builder.subset(font)


for script, (ranges, digest) in {
    "Arabic": ("0600-06FF,0750-077F,0870-08FF,FB50-FDFF,FE70-FEFF", "63111b5b2e074dd48cc67692e0a2726d86ee94c1c37fe8598257b7b4e87e869e"),
    "Devanagari": ("0900-097F,1CD0-1CFF,20B9,A8E0-A8FF", "14ec4af41f27482216d1c2229f417ff9b1425e1babb014e57d1d40d03229853e"),
    "Hebrew": ("0590-05FF,FB1D-FB4F", "7ef36a2c3593758cdb622e1bdef4f84523e92fbc3ccc667438dd80ff54c2de88"),
    "Tamil": ("0B80-0BFF,11FC0-11FFF", "aa3a9b321f4b0bb2c40203ffbde9af89713227866e0e13f76e5b9eeea727cf88"),
    "Thai": ("0E00-0E7F", "5a1c559bb539583c8a1fd99d1c5b9491e5e14478c9cd2bd0970d5c3096cc9ef8"),
}.items():
    font = load(f"{script}.ttf", digest)
    version = font["name"].getDebugName(5)
    copyright, terms = (source / f"{script}-OFL.txt").read_text().split("\n", 1)
    if hashlib.sha256(terms.lstrip().encode()).hexdigest() != "3c17a8394f32ef59bcf50896331249c22a4a4b9c53a5c6d5b9b88464b1c77239":
        raise ValueError(f"Check licence for {script}")
    credits.append(f"Noto Sans {script} {version}\n{copyright}")
    instantiateVariableFont(font, {"wght": 400, "wdth": 100}, inplace=True)
    reduce_font(font, subset.parse_unicodes(ranges + ",200C-200D,25CC"))
    write(font, script, version)

# Cover the entire basic Han block where the legacy TeX fonts have gaps.
# For other blocks retain just the code points needed by the local word
# packs and typography probes. No words or definitions are copied.
bits = base64.b64decode(json.loads((root / "src/shared/tree-latex-han.json").read_text()))
codes = {c for c in range(0x4e00, 0xa000) if not bits[(c - 0x4e00) // 4] & (2 << (c % 4 * 2))}
codes.update(map(ord, "㐀𠀀𠀁𪚥𠮷𠮟髙﨑"))
for language in ("zh", "ja"):
    data = json.loads((root / f"content/morphology-{language}.json").read_text())
    for char in set(zlib.decompress(base64.b64decode(data["packed"])).decode()):
        c = ord(char)
        if 0x3400 <= c < 0x4e00 or c >= 0xa000:
            codes.add(c)
font = load("Han.otf", "2c76254f6fc379fddfce0a7e84fb5385bb135d3e399294f6eeb6680d0365b74b")
credits.append("Noto Sans CJK SC 2.004\n" + font["name"].getDebugName(0))
reduce_font(font, {code for code in codes if code < 0x10000} |
            set(subset.parse_unicodes("3000-312F,FE30-FE6F,FF01-FF9F")))
write(font, "Han", "2.004")
codes.difference_update(font.getBestCmap())
if {c for c in codes if c < 0x10000} != set(range(0x9ff0, 0xa000)):
    raise ValueError("Review the Han and Supplement unicode-range entries in structure.css")
parts = []
timestamps = []
for name, digest in [
    ("HanP1.ttf", "550b5d0775b15405946b18f4843df439a51e69508d7e6778d94c1f7a53dc5ad6"),
    ("HanP2.ttf", "681933370adfe0fc7253f77735275a82fea09fe4f8adba907bdeb46c110daf8f"),
]:
    font = load(name, digest)
    timestamps.append((font["head"].created, font["head"].modified))
    reduce_font(font, codes)
    codes.difference_update(font.getBestCmap())
    stream = io.BytesIO()
    font.save(stream)
    parts.append(stream)
if codes:
    raise ValueError(f"Missing Han glyphs: {sorted(codes)}")
credits.append("Plangothic P1 and P2, V2.9.5795\n" + font["name"].getDebugName(0))
extended = Merger().merge(parts)
extended.recalcTimestamp = False
extended["head"].created = min(created for created, _ in timestamps)
extended["head"].modified = max(modified for _, modified in timestamps)
write(extended, "Supplement", "2.9.5795")

licence = root / "public/licenses/fern-tree-latex/OFL.txt"
licence.parent.mkdir(exist_ok=True)
licence.write_text("Fern Tree LaTeX export fonts, renamed subsets of\n\n" + "\n\n".join(credits) +
                   "\n\n" + "\n".join(line.rstrip() for line in terms.strip().splitlines()) + "\n")
