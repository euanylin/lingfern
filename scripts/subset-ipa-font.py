"""Run with fonttools[woff] 4.69.1 and the unpacked Andika 7.000 directory as argument."""
import hashlib
import sys
from pathlib import Path

from fontTools import subset
from fontTools.ttLib import TTFont


root = Path(__file__).resolve().parents[1]
source = Path(sys.argv[1])
family = "Fern Phonetic"
# Keep base characters and combining marks in one face, including OpenType anchors.
characters = subset.parse_unicodes(
    "0020-007E,00E6,00E7,00F0,00F8,0127,014B,0153,01C0-01C3,"
    "0250-036F,03B2,03B8,03C7,1DC4-1DC8,2016,203F,207F,2190-2199,2C71"
)
for weight, digest in {
    "Regular": "27484fdc98d0d63f90407f8266e28295f6fb16d2b13c5024df0214f17152919a",
    "SemiBold": "73c4df767769af2e545bf66ca4caabd4294ce61eb7206a9908eedfd6a7cc965e",
}.items():
    path = source / f"Andika-{weight}.ttf"
    if hashlib.sha256(path.read_bytes()).hexdigest() != digest:
        raise ValueError(f"Unexpected Andika 7.000 source: {path}")
    font = TTFont(path, recalcTimestamp=False)
    options = subset.Options()
    options.drop_tables += ["Silt"]
    options.name_IDs = [0, 5, 8, 9, 11, 12, 13, 14]
    builder = subset.Subsetter(options)
    builder.populate(unicodes=characters)
    builder.subset(font)
    # Respect the reserved font names on the modified faces.
    full = f"{family} {weight}"
    for key, value in {1: family, 2: weight, 3: full + " 7.000", 4: full, 6: f"FernPhonetic-{weight}"}.items():
        font["name"].setName(value, key, 3, 1, 0x409)
    font.flavor = "woff2"
    font.save(root / "src/app" / f"FernPhonetic-{weight}.woff2")
