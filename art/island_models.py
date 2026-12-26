"""The sculpted cast and scenery of Wangwang Island. Run from the repository root:

    blender --background --factory-startup --python art/island_models.py

It writes game/models/sculpts.min.js, which game/src/render/sculpts.js unpacks. Units are metres, y is up and
every creature faces +z, exactly as in the game.
"""

import json
import sys
from pathlib import Path

import numpy as np

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
from sculpting import Skin, blob, boulder, limb, ring, sculpt, smoothstep  # noqa: E402

SIDES = (-1, 1)
FUR, CREAM, CARAMEL, BLUSH = "#f8dcac", "#fff6e6", "#c9763f", "#ffb39c"
APRON, APRON_TRIM, SCARF = "#1f9a94", "#157a78", "#f2553d"


def shell(inner, thickness, region):
    """Cuts a layer of cloth that hugs `inner`: the skin swollen by `thickness`, kept only inside `region`."""
    return lambda points, _: np.maximum(inner.field(points) - thickness, region(points))


# --- Bao, the pup -------------------------------------------------------------------------------------------

def pup_body():
    fur = Skin([
        blob(0, 0.4, 0, 0.315, 0.27, 0.285, FUR),
        blob(0, 0.63, 0.005, 0.245, 0.27, 0.225, FUR, 0.12),
        blob(0, 0.7, 0.13, 0.17, 0.17, 0.12, CREAM, 0.08),
        *[blob(side * 0.16, 0.3, 0.02, 0.17, 0.16, 0.18, FUR, 0.1) for side in SIDES],
    ], 1700, 0.014)

    def apron_region(points):
        """A bib that widens into a skirt with a rounded hem, on the front half only."""
        x, y, z = np.abs(points[:, 0]), points[:, 1], points[:, 2]
        width = 0.155 + 0.2 * smoothstep(0.6, 0.46, y)
        hem = 0.2 + 0.09 * smoothstep(0.16, 0.36, x)
        return np.max([x - width, hem - y, y - 0.8, 0.02 - z], axis=0)

    apron = Skin([blob(0, 0.42, 0, 0.36, 0.42, 0.34, APRON)], 900, 0.012,
                 cut=shell(fur, 0.024, apron_region),
                 paint=[ring(0, 0.52, 0, 0.29, 0.035, APRON_TRIM, squash=0.7)])
    paw = [blob(0, 0.345, 0.31, 0.04, 0.032, 0.09, APRON_TRIM), *[blob(x, 0.395 - abs(x) * 0.25, 0.31, 0.017, 0.02, 0.09, APRON_TRIM) for x in (-0.045, 0, 0.045)]]
    pocket = Skin([blob(0, 0.37, 0.3, 0.16, 0.14, 0.08, "#fff2d5")], 620, 0.008, paint=paw,
                  cut=shell(fur, 0.04, blob(0, 0.36, 0.3, 0.125, 0.09, 0.14).distance))
    bow = Skin([
        *[blob(side * 0.1, 0.55, -0.27, 0.1, 0.06, 0.04, APRON_TRIM, 0.03, (0, 0, side * -0.4)) for side in SIDES],
        *[limb((side * 0.02, 0.53, -0.27), (side * 0.09, 0.36, -0.32), 0.026, 0.034, APRON_TRIM, 0.02) for side in SIDES],
        blob(0, 0.54, -0.28, 0.045, 0.045, 0.04, APRON_TRIM, 0.02),
    ], 360, 0.011)
    scarf = Skin([
        ring(0, 0.86, 0.01, 0.195, 0.075, SCARF),
        blob(0.1, 0.8, 0.235, 0.075, 0.06, 0.055, "#d9402f", 0.03),
        limb((0.12, 0.79, 0.25), (0.19, 0.58, 0.3), 0.04, 0.065, SCARF, 0.03),
        limb((0.08, 0.78, 0.26), (0.05, 0.6, 0.315), 0.035, 0.055, "#d9402f", 0.02),
    ], 800, 0.013, ripple=lambda p: 0.008 * np.sin(np.arctan2(p[:, 0], p[:, 2]) * 11 + p[:, 1] * 30))
    return sculpt([fur, apron, pocket, bow, scarf], reach=0.32)


def pup_head():
    skull = blob(0, 0.36, 0, 0.42, 0.375, 0.385, FUR)
    face = Skin([
        skull,
        *[blob(side * 0.2, 0.22, 0.1, 0.225, 0.185, 0.23, FUR, 0.1) for side in SIDES],
        blob(0, 0.27, 0.33, 0.1, 0.09, 0.15, CREAM, 0.1),
        *[blob(side * 0.072, 0.205, 0.38, 0.125, 0.098, 0.15, CREAM, 0.03) for side in SIDES],
        blob(0, 0.13, 0.36, 0.095, 0.065, 0.12, CREAM, 0.05),
        limb((-0.02, 0.7, 0.1), (0.05, 0.77, 0.12), 0.06, 0.04, FUR, 0.07),
        limb((0.05, 0.77, 0.12), (0.12, 0.755, 0.17), 0.04, 0.012, FUR, 0.03),
    ], 2900, 0.015, paint=[
        blob(0.24, 0.45, 0.22, 0.185, 0.2, 0.3, CARAMEL, turn=(0, 0, -0.3)),
        *[blob(side * 0.3, 0.21, 0.3, 0.075, 0.048, 0.12, BLUSH) for side in SIDES],
    ])

    def band_region(points):
        height = points[:, 1] - 0.535 + points[:, 2] * 0.12
        return np.abs(height) - 0.05

    band = Skin([blob(0, 0.5, 0, 0.47, 0.2, 0.44, CREAM)], 800, 0.014, cut=lambda p, _: np.maximum(skull.distance(p) - 0.036, band_region(p)))
    knot = Skin([
        blob(0, 0.58, -0.4, 0.06, 0.055, 0.045, CREAM, 0.02),
        *[blob(side * 0.085, 0.6, -0.41, 0.085, 0.05, 0.03, CREAM, 0.02, (0, 0, side * 0.35)) for side in SIDES],
        *[blob(side * 0.07, 0.46, -0.43, 0.045, 0.12, 0.02, CREAM, 0.02, (0.12, 0, side * 0.35)) for side in SIDES],
        blob(0, 0.5, 0.42, 0.058, 0.058, 0.032, SCARF, 0.01),
    ], 460, 0.012)
    return sculpt([face, band, knot], reach=0.34)


def pup_ear(side):
    color = CARAMEL if side > 0 else "#efc58c"
    return sculpt([Skin([
        blob(side * 0.03, -0.01, 0, 0.09, 0.075, 0.085, color),
        blob(side * 0.085, -0.15, 0.005, 0.075, 0.16, 0.115, color, 0.08, (0, 0, side * 0.25)),
        blob(side * 0.125, -0.31, 0.02, 0.062, 0.12, 0.105, color, 0.08, (0, 0, side * 0.1)),
    ], 640, 0.011, paint=[blob(side * 0.02, -0.24, 0.02, 0.075, 0.13, 0.075, BLUSH)])], reach=0.2)


def pup_arm():
    paw = [blob(x, -0.37, 0.085, 0.034, 0.04, 0.036, CREAM, 0.012) for x in (-0.05, 0, 0.05)]
    return sculpt([Skin([
        limb((0, 0.0, 0), (0, -0.26, 0.01), 0.092, 0.075, FUR),
        blob(0, -0.33, 0.025, 0.098, 0.085, 0.1, CREAM, 0.04), *paw,
    ], 820, 0.011)], reach=0.2)


def pup_leg():
    toes = [blob(x, -0.275, 0.18 - abs(x) * 0.3, 0.046, 0.05, 0.05, CREAM, 0.012) for x in (-0.065, 0, 0.065)]
    return sculpt([Skin([
        limb((0, 0.0, 0), (0, -0.2, 0), 0.125, 0.105, FUR),
        blob(0, -0.265, 0.05, 0.12, 0.078, 0.155, CREAM, 0.05), *toes,
    ], 820, 0.012)], reach=0.2)


def pup_tail():
    curl = [(0, 0, 0.0), (0, 0.05, -0.12), (0, 0.19, -0.19), (0, 0.32, -0.12), (0, 0.33, 0.0), (0, 0.25, 0.03)]
    girth = [0.075, 0.1, 0.112, 0.1, 0.075, 0.035]
    tint = [FUR, FUR, FUR, CARAMEL, CREAM]
    return sculpt([Skin([limb(curl[i], curl[i + 1], girth[i], girth[i + 1], tint[i], 0.03) for i in range(5)], 900, 0.012)], reach=0.2)


# --- The islanders: one shared robe, dyed in the game, and a creature for each species ------------------------

ROBE = Skin([
    limb((0, 0.3, 0), (0, 0.78, 0), 0.34, 0.2, "#ffffff"),
    ring(0, 0.24, 0, 0.3, 0.075, "#ffffff", 0.08),
    *[limb((side * 0.2, 0.74, 0), (side * 0.41, 0.44, 0.09), 0.095, 0.125, "#ffffff", 0.06) for side in SIDES],
], 760, 0.02,
    ripple=lambda p: 0.016 * np.sin(np.arctan2(p[:, 0], p[:, 2]) * 9) * np.clip((0.55 - p[:, 1]) * 2.5, 0, 1),
    cut=lambda p, d: np.maximum(d, 0.17 - p[:, 1]))

SASH = Skin([
    ring(0, 0.52, 0, 0.265, 0.05, "#ffffff", squash=1.3),
    ring(0, 0.83, 0.01, 0.205, 0.082, "#ffffff", 0.02),
    limb((0.1, 0.8, 0.23), (0.15, 0.6, 0.3), 0.05, 0.062, "#ffffff", 0.03),
    blob(0, 0.52, -0.31, 0.13, 0.085, 0.06, "#ffffff", 0.03),
], 640, 0.018)


def creature(fur, light, *, snout, ears, tail=(), extra=(), paint=(), triangles=1500):
    """Head, hands and feet in one skin; snout, ears, tail and extras make the species."""
    head = blob(0, 1.17, 0, 0.415, 0.37, 0.375, fur)
    return sculpt([
        Skin([head, *[blob(side * 0.2, 1.06, 0.1, 0.22, 0.19, 0.22, fur, 0.1) for side in SIDES], *snout, *ears], triangles, 0.021, paint=[
            *paint, *[blob(side * 0.29, 1.05, 0.29, 0.08, 0.05, 0.13, "#ff9a8f") for side in SIDES]]),
        Skin([blob(side * 0.15, 0.09, 0.05, 0.135, 0.095, 0.19, fur, 0.01) for side in SIDES], 200, 0.02),
        Skin([blob(side * 0.43, 0.37, 0.115, 0.085, 0.09, 0.09, fur, 0.01) for side in SIDES], 160, 0.018),
        *([Skin(list(tail), 260, 0.02)] if tail else []), *extra,
    ], reach=0.38, around=[ROBE, SASH])


def muzzle(light, width=0.1, height=0.1, depth=0.13, z=0.33, y=1.05):
    return [*[blob(side * width * 0.6, y, z, width, height, depth, light, 0.03) for side in SIDES],
            blob(0, y - height * 0.7, z - 0.01, width * 0.8, height * 0.6, depth * 0.85, light, 0.04)]


def villagers():
    point = lambda fur, tip=0.02, up=0.36: [limb((s * 0.22, 1.42, 0), (s * 0.31, 1.42 + up * 0.72, -0.01), 0.115, tip, fur, 0.06) for s in SIDES]
    button = lambda fur, size, y=1.46, x=0.3: [blob(s * x, y, -0.02, size, size, size * 0.62, fur, 0.04) for s in SIDES]
    inner = lambda color, size, y=1.46, x=0.3: [blob(s * x, y, 0.07, size * 0.55, size * 0.55, 0.06, color) for s in SIDES]
    quills = [limb((np.sin(a) * 0.2, 1.15 + h, -0.2), (np.sin(a) * 0.46, 1.17 + h * 1.55, -0.62 + abs(np.sin(a)) * 0.16), 0.1, 0.012, "#5e4640", 0.02)
              for h in (-0.14, 0.06, 0.26) for a in (-1.15, -0.55, 0, 0.55, 1.15)]
    return {
        "cat": creature("#f2a65a", "#fff1dc", snout=muzzle("#fff1dc", 0.09, 0.08, 0.1), ears=point("#f2a65a"),
                        tail=[limb((0, 0.28, -0.3), (0.1, 0.4, -0.62), 0.065, 0.065, "#f2a65a"), limb((0.1, 0.4, -0.62), (0.2, 0.78, -0.66), 0.065, 0.06, "#e08a3c", 0.03)],
                        paint=[blob(x, 1.5, 0.16, 0.028, 0.13, 0.2, "#d9803a") for x in (-0.1, 0, 0.1)]),
        "rabbit": creature("#f3e6ea", "#ffffff", snout=muzzle("#ffffff", 0.085, 0.075, 0.09),
                           ears=[limb((s * 0.14, 1.46, 0), (s * 0.24, 1.98, -0.05), 0.085, 0.075, "#f3e6ea", 0.05) for s in SIDES],
                           tail=[blob(0, 0.33, -0.42, 0.15, 0.15, 0.14, "#ffffff")],
                           paint=[blob(s * 0.2, 1.76, 0.06, 0.038, 0.2, 0.06, "#ffb9c4", turn=(0, 0, s * -0.19)) for s in SIDES]),
        "goat": creature("#e9dcc8", "#fff8ea", snout=[*muzzle("#fff8ea", 0.1, 0.1, 0.2, 0.33), limb((0, 0.93, 0.36), (0, 0.76, 0.36), 0.05, 0.015, "#ffffff", 0.03)],
                         ears=[blob(s * 0.46, 1.24, -0.02, 0.18, 0.065, 0.1, "#e9dcc8", 0.05, (0, 0, s * -0.4)) for s in SIDES],
                         extra=[Skin([shape for s in SIDES for shape in (limb((s * 0.15, 1.46, 0), (s * 0.2, 1.72, -0.1), 0.07, 0.052, "#c9a27a", 0.02), limb((s * 0.2, 1.72, -0.1), (s * 0.26, 1.76, -0.3), 0.052, 0.02, "#a9845f", 0.02))], 260, 0.018)],
                         tail=[blob(0, 0.33, -0.4, 0.11, 0.13, 0.12, "#fff8ea")]),
        "redPanda": creature("#c9553a", "#ffe6cf", snout=muzzle("#ffe6cf", 0.09, 0.085, 0.11), ears=button("#c9553a", 0.14),
                             tail=[limb((0, 0.24 + i * 0.075, -0.32 - i * 0.13), (0, 0.3 + i * 0.075, -0.42 - i * 0.13), 0.12 + 0.012 * i, 0.13, ("#c9553a", "#ffe6cf")[i % 2], 0.02) for i in range(5)],
                             paint=[*inner("#ffe6cf", 0.14), *[blob(s * 0.22, 1.33, 0.32, 0.08, 0.045, 0.14, "#ffe6cf") for s in SIDES], *[blob(s * 0.33, 1.06, 0.2, 0.1, 0.12, 0.12, "#ffe6cf") for s in SIDES]]),
        "capybara": creature("#a9744f", "#d9aa80", snout=[blob(0, 1.08, 0.36, 0.215, 0.18, 0.25, "#c08a60", 0.1), blob(0, 1.04, 0.5, 0.16, 0.13, 0.12, "#d9aa80", 0.06)], ears=button("#8f5f40", 0.085, 1.48, 0.27)),
        "otter": creature("#7d5a50", "#e6cdb8", snout=muzzle("#e6cdb8", 0.12, 0.1, 0.12), ears=button("#7d5a50", 0.085, 1.42, 0.31),
                          tail=[limb((0, 0.26, -0.28), (0, 0.12, -0.62), 0.12, 0.08, "#7d5a50"), limb((0, 0.12, -0.62), (0, 0.13, -0.9), 0.08, 0.03, "#6a4a42", 0.04)],
                          paint=[blob(0, 0.98, 0.3, 0.26, 0.12, 0.2, "#e6cdb8")]),
        "owl": creature("#7f74b8", "#e8def8", snout=[limb((0, 1.12, 0.36), (0, 1.0, 0.45), 0.055, 0.012, "#ffb84d", 0.01)], ears=point("#6a5fa6", 0.015, 0.3),
                        paint=[blob(s * 0.165, 1.17, 0.33, 0.165, 0.175, 0.16, "#e8def8") for s in SIDES]),
        "hedgehog": creature("#c39a78", "#f3dcc0", snout=[limb((0, 1.07, 0.28), (0, 1.08, 0.47), 0.13, 0.05, "#f3dcc0", 0.08)], ears=button("#a57d60", 0.095, 1.42, 0.3),
                             extra=[Skin([blob(0, 1.22, -0.1, 0.43, 0.39, 0.33, "#6b5048"), *quills], 760, 0.022)]),
    }


# --- Trees and stones ----------------------------------------------------------------------------------------

def leaf_ripple(amount, pace=2.6):
    return lambda p: amount * (np.sin(p[:, 0] * pace + p[:, 1] * 1.7) * np.sin(p[:, 2] * pace * 1.1 - p[:, 1] * 1.3) + 0.6 * np.sin(p[:, 1] * pace * 1.5 + p[:, 0] * 2.1 - p[:, 2] * 1.6))


def trunk(color, dark, radius, height, boughs, triangles):
    roots = [limb((0, 0.45, 0), (np.cos(a) * radius * 2.3, -0.15, np.sin(a) * radius * 2.3), radius * 0.62, radius * 0.3, dark, 0.22) for a in (0.4, 1.9, 3.3, 4.9)]
    return Skin([limb((0, 0.1, 0), (0.1, height, 0), radius, radius * 0.5, color), *roots,
                 *[limb(start, end, radius * 0.42, radius * 0.2, color, 0.16) for start, end in boughs]], triangles, 0.075)


def round_tree():
    crown = [
        blob(0, 4.45, 0, 1.45, 1.2, 1.4, "#46a35c"), blob(1.45, 4.0, 0.4, 1.1, 0.85, 1.1, "#5cb562", 0.05), blob(-1.4, 3.9, -0.35, 1.1, 0.85, 1.1, "#3f9660", 0.05),
        blob(0.15, 3.8, 1.35, 0.95, 0.75, 0.9, "#4aa85e", 0.05), blob(-0.1, 3.95, -1.35, 0.95, 0.75, 0.9, "#3f9660", 0.05),
        blob(-0.75, 5.2, 0.5, 0.95, 0.72, 0.9, "#6ac264", 0.05), blob(0.75, 5.4, -0.3, 1.0, 0.76, 0.95, "#84d56b", 0.05), blob(0.05, 6.1, 0.15, 0.75, 0.5, 0.72, "#a5e878", 0.05),
    ]
    boughs = [((0, 2.0, 0), (1.3, 3.6, 0.35)), ((0, 1.8, 0), (-1.25, 3.5, -0.35))]
    return sculpt([Skin(crown, 600, 0.11, ripple=leaf_ripple(0.05)), trunk("#83523f", "#6b4034", 0.33, 3.8, boughs, 130)], reach=1.5, shadow=1.0)


def maple_tree():
    crown = [
        blob(0, 4.3, 0, 1.5, 0.75, 1.45, "#f07a3e"), blob(-1.7, 3.7, -0.3, 1.2, 0.52, 1.15, "#ff9d4a", 0.1), blob(1.65, 4.0, 0.4, 1.15, 0.5, 1.1, "#e2564a", 0.1),
        blob(0.15, 3.65, 1.45, 1.0, 0.45, 0.95, "#ec6a40", 0.1), blob(-0.2, 3.75, -1.4, 1.0, 0.45, 0.95, "#e2564a", 0.1),
        blob(0.3, 5.1, -0.1, 1.15, 0.55, 1.1, "#ffb455", 0.1), blob(-0.3, 5.65, 0.1, 0.65, 0.35, 0.6, "#ffc76a", 0.1),
    ]
    boughs = [((0, 1.7, 0), (-1.6, 3.5, -0.3)), ((0, 2.0, 0), (1.5, 3.8, 0.4)), ((0, 2.2, 0), (0.1, 3.5, 1.3))]
    return sculpt([Skin(crown, 600, 0.1, ripple=leaf_ripple(0.045, 3.0)), trunk("#74474a", "#5c383c", 0.3, 4.0, boughs, 150)], reach=1.4, shadow=1.0)


def bush():
    return sculpt([Skin([
        blob(0, 0.42, 0, 0.72, 0.52, 0.68, "#46a062"), blob(0.6, 0.34, 0.2, 0.5, 0.4, 0.5, "#5ab464", 0.06),
        blob(-0.5, 0.3, 0.3, 0.42, 0.34, 0.42, "#4fa962", 0.06), blob(0.05, 0.74, -0.08, 0.42, 0.3, 0.4, "#78c86c", 0.06),
    ], 210, 0.06, ripple=leaf_ripple(0.03, 6.5))], reach=0.6, shadow=1.0)


def rock():
    stones = [Skin([boulder(0, 0.32, 0, 1.12, "#9a8fad", 5, 15, 0.8)], 84, 0.07, faceted=True, moss="#7fa866"),
              Skin([boulder(0.95, 0.18, 0.4, 0.58, "#aba0ba", 11, 12, 0.85)], 44, 0.045, faceted=True, moss="#8fb56e"),
              Skin([boulder(-0.75, 0.08, 0.7, 0.36, "#8b80a0", 23, 11, 0.85)], 34, 0.03, faceted=True)]
    return sculpt(stones, reach=0.9, shadow=0.75)


def main():
    models = {
        "pupBody": pup_body(), "pupHead": pup_head(), "pupEarLeft": pup_ear(1), "pupEarRight": pup_ear(-1),
        "pupArm": pup_arm(), "pupLeg": pup_leg(), "pupTail": pup_tail(),
        "robe": sculpt([ROBE], around=[SASH]), "sash": sculpt([SASH], around=[ROBE]), **villagers(),
        "roundTree": round_tree(), "mapleTree": maple_tree(), "bush": bush(), "rock": rock(),
    }
    target = HERE.parent / "game" / "models" / "sculpts.min.js"
    target.parent.mkdir(exist_ok=True)
    target.write_text(f"const SCULPT_DATA={json.dumps(models, separators=(',', ':'))};\n", encoding="utf-8", newline="\n")
    for name, model in models.items():
        print(f"{name:12} {len(model['faces']) * 3 // 4 // 6:5} triangles")
    print(f"{target.stat().st_size} bytes")


main()
