"""Zimpost logo (option B: italic Z on retro stripes). Edit the settings below, then run:
    python3 -I build.py
It rewrites zimpost-logo.svg (512 mark) and zimpost-icon.svg (1024 app icon). Pure SVG paths, no fonts."""
import os
# ---- SETTINGS: change these ----------------------------------------------
STRIPES = [  # (top y, height, colour) from top to bottom, canvas is 512 high
    (0, 120, "#1C2F6B"), (120, 50, "#2B6CC4"), (170, 50, "#FFF3D6"),
    (220, 50, "#FFC21A"), (270, 50, "#F58220"), (320, 50, "#E63A2E"), (370, 142, "#3A1F63"),
]
Z_COLOUR = "#FFF3D6"      # the Z and its centre line
SHADOW = "#3A1F63"        # hard shadow behind the Z
RING = "#FFF3D6"          # thin ring round the badge ("" for none)
ICON_BG = "#0F1420"       # app icon background
Z_SCALE, SHADOW_OFFSET, SLANT = 0.74, 22, -16
# --------------------------------------------------------------------------
ZP, LN = "M120 130H392L120 382H392", "M256 130V382"
def z(c, dx=0):
    return (f'<g transform="translate(256 256) scale({Z_SCALE}) translate({-256+dx} {-256+dx})">'
            f'<g transform="translate(256 256) skewX({SLANT}) translate(-256 -256)">'
            f'<g fill="none" stroke="{c}" stroke-width="48" stroke-linecap="round" stroke-linejoin="round"><path d="{ZP}"/></g>'
            f'<g fill="none" stroke="{c}" stroke-width="26" stroke-linecap="round"><path d="{LN}"/></g></g></g>')
def mark():
    bands = "".join(f'<rect x="0" y="{y}" width="512" height="{h}" fill="{c}"/>' for y, h, c in STRIPES)
    ring = f'<circle cx="256" cy="256" r="205" fill="none" stroke="{RING}" stroke-width="8"/>' if RING else ""
    return (f'<clipPath id="zc"><circle cx="256" cy="256" r="214"/></clipPath><g clip-path="url(#zc)">{bands}</g>'
            f'{ring}{z(SHADOW, SHADOW_OFFSET)}{z(Z_COLOUR)}')
here = os.path.dirname(os.path.abspath(__file__))
open(f"{here}/zimpost-logo.svg", "w").write(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="512" height="512" role="img" aria-label="Zimpost">{mark()}</svg>\n')
open(f"{here}/zimpost-icon.svg", "w").write(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024" width="1024" height="1024" role="img" aria-label="Zimpost app icon"><rect width="1024" height="1024" rx="224" fill="{ICON_BG}"/><g transform="translate(512 512) scale(1.5) translate(-256 -256)">{mark()}</g></svg>\n')
