#!/usr/bin/env python3
"""bake_han.py - build apps/meridian_cluster/han.pack for han.js.

The pack holds one 40x40 grey tile per character, zlib-compressed, and an
index for every BMP code point (TCH1: magic + 65537 little-endian u32 file
offsets; index[65536] is the end of the file).  han.js copies a tile into a
reserved slot of the existing cluster-render font atlas on demand.

Source font: Noto Sans SC (variable), SIL Open Font License 1.1, as installed
with Windows (C:\\Windows\\Fonts\\NotoSansSC-VF.ttf).  The build is a static
snapshot for this app; the licence is in NOTICE / kit/runtime/fonts/OFL-NotoSansSC.txt.

    python tools/bake_han.py [font.ttf] [out.pack]

Ranges (only glyphs the font actually has are written):
  2010-2027, 2040          general punctuation (dashes, quotes, ellipsis, ...)
  3000-303F                CJK symbols and punctuation
  3040-309F                hiragana
  30A0-30FF                katakana (includes the prolonged sound mark)
  4E00-9FFF                CJK unified ideographs
  FF01-FF60                fullwidth forms
  FF61-FF9F                halfwidth katakana

Latin is deliberately absent: han.js leaves it to the app's existing Saira
fonts, so 夜に駆ける can use Noto for the Japanese part and Saira for Latin.
"""
import os
import struct
import sys
import zlib
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

SIZE = 36                 # em size used for the 40x40 tile
WEIGHT = 460              # Noto Sans SC variable weight axis
TILE = 40                 # tile width and height; han.js expects 1600 bytes
ANCHOR = (2, 33)          # baseline origin inside the 40x40 tile

RANGES = (
    (0x2010, 0x2027),
    (0x2040, 0x2040),
    (0x3000, 0x303F),
    (0x3040, 0x309F),
    (0x30A0, 0x30FF),
    (0x4E00, 0x9FFF),
    (0xFF01, 0xFF60),
    (0xFF61, 0xFF9F),
)

ROOT = Path(__file__).resolve().parents[1]
DEFAULT_FONT = Path(os.environ.get('NOTO_SC', r'C:\Windows\Fonts\NotoSansSC-VF.ttf'))
DEFAULT_OUT = ROOT / 'apps' / 'meridian_cluster' / 'han.pack'


def make_font(path):
    font = ImageFont.truetype(str(path), SIZE, layout_engine=ImageFont.Layout.BASIC)
    try:
        font.set_variation_by_axes([WEIGHT])
    except Exception:
        pass                         # a static font has no axis; the default is fine
    return font


def raster(font, cp):
    image = Image.new('L', (TILE, TILE), 0)
    ImageDraw.Draw(image).text(ANCHOR, chr(cp), fill=255, font=font, anchor='ls')
    return image.tobytes()


def main():
    font_path = Path(sys.argv[1]) if len(sys.argv) > 1 else DEFAULT_FONT
    out_path = Path(sys.argv[2]) if len(sys.argv) > 2 else DEFAULT_OUT
    if not font_path.is_file():
        raise SystemExit('font not found: %s (pass its path or set NOTO_SC)' % font_path)
    out_path.parent.mkdir(parents=True, exist_ok=True)
    font = make_font(font_path)
    missing = raster(font, 0x10FFFF)
    index = [0] * 65537
    counts = {}
    with open(out_path, 'wb') as f:
        f.write(b'TCH1')
        f.write(bytes(4 * 65537))
        for first, last in RANGES:
            label = '%04X-%04X' % (first, last)
            counts[label] = 0
            for cp in range(first, last + 1):
                tile = raster(font, cp)
                if tile == missing or not any(tile):
                    # U+3000 is deliberately blank but must advance a full em;
                    # everything else blank means the font lacks the glyph.
                    if cp != 0x3000:
                        continue
                    tile = bytes(TILE * TILE)
                index[cp] = f.tell()
                f.write(zlib.compress(tile, 4))
                counts[label] += 1
        index[65536] = f.tell()
        print('%d glyphs, %d bytes' % (sum(counts.values()), f.tell()))
        for label, n in counts.items():
            if n:
                print('  %-10s %d' % (label, n))
        # missing entries point at the next present glyph (or the end of file)
        for i in range(65535, -1, -1):
            if not index[i]:
                index[i] = index[i + 1]
        f.seek(4)
        f.write(struct.pack('<65537I', *index))
    print('wrote', out_path)


if __name__ == '__main__':
    main()
