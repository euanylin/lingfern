"""Rebuild the invisible Unicode carrier for the LaTeXiT pdfTeX path (fontTools)."""
from io import BytesIO
import json
from pathlib import Path
from zlib import compress

from fontTools.fontBuilder import FontBuilder
from fontTools.pens.ttGlyphPen import TTGlyphPen

# No artwork or third-party fonts. Each CID equals its BMP code point and
# advances by 1 em. The shaped, visible glyphs are supplied by the image mask.
names = ['.notdef'] + [f'uni{i:04X}' for i in range(1, 0xffff)]
font = FontBuilder(1000, isTTF=True)
font.setupGlyphOrder(names)
font.setupCharacterMap({i: names[i] for i in range(1, len(names)) if not 0xd800 <= i <= 0xdfff})
font.setupGlyf({key: TTGlyphPen(None).glyph() for key in names})
font.setupHorizontalMetrics(dict.fromkeys(names, (1000, 0)))
font.setupHorizontalHeader(ascent=800, descent=-200)
font.setupNameTable({'familyName': 'LingfernText', 'styleName': 'Regular', 'psName': 'LingfernText-Regular',
                     'fullName': 'LingfernText Regular', 'uniqueFontIdentifier': 'LingfernText'})
font.setupOS2(sTypoAscender=800, sTypoDescender=-200, usWinAscent=800, usWinDescent=200)
font.setupPost(keepGlyphNames=False)
font.setupMaxp()
font.font.recalcTimestamp = False
font.font['head'].created = font.font['head'].modified = 3786912000
stream = BytesIO()
font.save(stream)
data = stream.getvalue()
dest = Path(__file__).resolve().parents[1] / 'src/shared/tree-latex-carrier.json'
dest.write_text(json.dumps({'length': len(data), 'hex': compress(data, 9).hex()}) + '\n')
