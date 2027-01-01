# Draws the brand files. Usage: python3 scripts/logo.py public/baloo.woff2 brand (needs fonttools and brotli)
import os, sys
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
src, out = sys.argv[1:3]
f = instantiateVariableFont(TTFont(src), {"wght": 750}); gs, cm = f.getGlyphSet(), f.getBestCmap()
scale, x, d = 0.0475, 0, []
for ch in "Yearcrown":
    g = cm[ord(ch)]; p = SVGPathPen(gs, ntos=lambda v: f"{v:.1f}".rstrip("0").rstrip("."))
    gs[g].draw(TransformPen(p, (scale, 0, 0, -scale, 46 + x, 34.5))); d.append(p.getCommands()); x += gs[g].width * scale - .2
w = round(46 + x + 1)
ROOT = "M9 24c.6 4 .8 6.600 1.200 9.200C11 39 12 45.500 14.600 45.500c3 0 2-9.700 5.400-9.700s2.400 9.700 5.400 9.700c2.600 0 3.600-6.500 4.400-12.300.4-2.600.6-5.200 1.200-9.200z"
HALF = "M8.600 21.500C4.800 14 6.600 4.500 14 4.500c2.400 0 4.400.9 6 1.300V20.900c-2.300-.3-4.900 1.800-7.600 1.800-1.500 0-2.900-.4-3.800-1.200z"
def sym(ink, stone, tooth, gap=2.6):
    return f'<g transform="translate(0 -3) scale(.98)"><path d="{ROOT}" fill="{tooth}" stroke="{ink}" stroke-width="{gap}" stroke-linejoin="round"/><g fill="{stone}" stroke="{ink}" stroke-width="{gap}" stroke-linejoin="round"><path d="{HALF}"/><path transform="translate(40 0) scale(-1 1)" d="{HALF}"/></g></g>'
def svg(box, body): return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{box}" role="img" aria-label="Yearcrown">{body}</svg>\n'
def word(c): return f'<path d="{"".join(d)}" fill="{c}"/>'
INK, STONE = "#14264D", "#F2C84B"
files = {
    "logo.svg": svg(f"0 0 {w} 44", sym(INK, STONE, "#fff") + word(INK)),
    "logo-white.svg": svg(f"0 0 {w} 44", sym(INK, STONE, "#fff") + word("#fff")),
    "logo-one-color.svg": svg(f"0 0 {w} 44", sym(INK, "none", "none") + word(INK)),
    "symbol.svg": svg("0 0 40 44", sym(INK, STONE, "#fff")),
    "symbol-white.svg": svg("0 0 40 44", sym("#14264D", STONE, "#fff")),
    # A square for browser tabs: only the crown, in its two halves, so it stays clear at 16 pixels.
    "icon.svg": svg("0 0 32 32", f'<rect width="32" height="32" rx="7" fill="{INK}"/><path d="M5.500 25C2 14 4 5.500 10 5.500c2.200 0 3.600 1 4.800 1.500V23.500c-2 0-3.300 3-5.800 3-1.500 0-2.800-.4-3.500-1.500z" fill="{STONE}"/><path d="M26.500 25C30 14 28 5.500 22 5.500c-2.200 0-3.600 1-4.800 1.500V23.500c2 0 3.300 3 5.800 3 1.500 0 2.800-.4 3.500-1.500z" fill="#fff"/>'),
}
for name, s in files.items(): open(os.path.join(out, name), "w").write(s)
print(w)
