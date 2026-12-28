"""Cuts the display fonts down to what the headings use. Both are under the SIL Open Font License.

pip install fonttools brotli; npm i @fontsource-variable/playfair @fontsource/mea-culpa; python subset.py <node_modules> <out>
"""
import sys

from fontTools import subset
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont

modules, out = sys.argv[1:]


def save(font, text, name):
    options = subset.Options(layout_features=["kern"], name_IDs=["*"])
    cutter = subset.Subsetter(options)
    cutter.populate(text=text)
    cutter.subset(font)
    font.flavor = "woff2"
    font.save(f"{out}/{name}.woff2")


serif = TTFont(f"{modules}/@fontsource-variable/playfair/files/playfair-latin-standard-normal.woff2")
serif = instantiateVariableFont(serif, {"wdth": 87.5, "wght": 380, "opsz": (12, 1200)})  # narrow, with hairlines at large sizes
save(serif, " ABCDEFGHIJKLMNOPQRSTUVWXYZ.,&-0123456789'’", "playfair-caps")
save(TTFont(f"{modules}/@fontsource/mea-culpa/files/mea-culpa-latin-400-normal.woff2"), "RYGr", "mea-culpa")
