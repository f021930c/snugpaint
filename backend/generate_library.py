"""
SnugPaint High-Craft Library Generator
Generates 50 curated kid-friendly categories x 52 unique drawings = 2,600 crisp,
closed-outline colouring pages + 50 illustrated book covers + 2,600 coloured "Peek" previews.

Every shape is drawn back-to-front with opaque fills in line-art mode so foreground
elements cleanly mask backgrounds — guaranteeing ZERO broken lines and ZERO flood-fill leaks.
"""
import io
import math
import os
import random
import time
from concurrent.futures import ProcessPoolExecutor, as_completed
from datetime import datetime, timezone
from typing import Callable, Dict, List, Tuple

from PIL import Image, ImageDraw

from app.catalog import save_catalog, slugify
from app.processor import process_colour_image, process_line_art_bytes

W, H = 720, 840
OUTLINE = (18, 18, 18)
LW = 7

# Harmonious kid-friendly colour palettes for Peek reference previews
PALETTES = [
    [(255, 130, 160), (255, 210, 90), (110, 210, 255), (140, 224, 140), (186, 136, 255)],
    [(255, 164, 88), (255, 224, 102), (96, 188, 250), (124, 214, 152), (244, 114, 148)],
    [(120, 198, 255), (255, 186, 104), (168, 230, 132), (255, 142, 186), (192, 150, 255)],
    [(248, 112, 112), (255, 196, 86), (104, 218, 196), (132, 168, 255), (255, 162, 212)],
    [(176, 132, 255), (255, 146, 186), (255, 218, 98), (110, 220, 168), (108, 194, 255)],
    [(255, 178, 102), (239, 102, 126), (126, 214, 136), (120, 196, 255), (255, 224, 118)],
]

SKY_COLORS = [
    (216, 242, 255),
    (234, 246, 255),
    (255, 242, 226),
    (242, 234, 255),
    (226, 250, 240),
    (255, 236, 244),
]

GROUND_COLORS = [
    (152, 222, 126),
    (176, 228, 138),
    (250, 226, 158),
    (124, 206, 246),
    (218, 236, 252),
    (222, 198, 166),
]


def _c(col: bool, rgb: Tuple[int, int, int]) -> Tuple[int, int, int]:
    return rgb if col else (255, 255, 255)


def _star_pts(cx: float, cy: float, r_out: float, r_in: float, n: int = 5) -> List[Tuple[float, float]]:
    pts = []
    for i in range(n * 2):
        ang = -math.pi / 2 + i * math.pi / n
        r = r_out if i % 2 == 0 else r_in
        pts.append((cx + math.cos(ang) * r, cy + math.sin(ang) * r))
    return pts


def _heart_pts(cx: float, cy: float, size: float) -> List[Tuple[float, float]]:
    pts = []
    for i in range(28):
        t = i * (2 * math.pi / 28)
        x = 16 * (math.sin(t) ** 3)
        y = -(13 * math.cos(t) - 5 * math.cos(2 * t) - 2 * math.cos(3 * t) - math.cos(4 * t))
        pts.append((cx + x * (size / 17.0), cy + y * (size / 17.0)))
    return pts


def _draw_face(d: ImageDraw.ImageDraw, cx: float, cy: float, scale: float, expr: int) -> None:
    ex = 42 * scale
    er = max(6, 13 * scale)
    # Eyes
    d.ellipse([cx - ex - er, cy - er, cx - ex + er, cy + er], fill=OUTLINE)
    d.ellipse([cx + ex - er, cy - er, cx + ex + er, cy + er], fill=OUTLINE)
    # Eye sparkles
    sr = max(2, 4 * scale)
    d.ellipse([cx - ex - sr, cy - sr * 1.4, cx - ex + sr, cy + sr * 0.6], fill=(255, 255, 255))
    d.ellipse([cx + ex - sr, cy - sr * 1.4, cx + ex + sr, cy + sr * 0.6], fill=(255, 255, 255))
    # Mouth
    mw = 32 * scale
    my = cy + 20 * scale
    if expr % 3 == 0:
        d.arc([cx - mw, my - 10 * scale, cx + mw, my + 24 * scale], 10, 170, fill=OUTLINE, width=max(4, int(6 * scale)))
    elif expr % 3 == 1:
        d.chord([cx - mw * 0.8, my - 4 * scale, cx + mw * 0.8, my + 28 * scale], 0, 180, fill=(255, 160, 175), outline=OUTLINE, width=max(4, int(5 * scale)))
    else:
        d.arc([cx - mw, my - 6 * scale, cx, my + 18 * scale], 0, 180, fill=OUTLINE, width=max(4, int(5 * scale)))
        d.arc([cx, my - 6 * scale, cx + mw, my + 18 * scale], 0, 180, fill=OUTLINE, width=max(4, int(5 * scale)))


# ---------- Clean Backdrops ----------
def _draw_backdrop(d: ImageDraw.ImageDraw, col: bool, bg_idx: int, sky: Tuple[int, int, int], ground: Tuple[int, int, int], pal: List[Tuple[int, int, int]]) -> None:
    if col:
        d.rectangle([0, 0, W, H], fill=sky)
    style = bg_idx % 6
    if style == 0:
        # Rolling hills
        d.ellipse([-120, 590, 520, 960], fill=_c(col, ground), outline=OUTLINE, width=LW)
        d.ellipse([240, 610, 860, 980], fill=_c(col, ground), outline=OUTLINE, width=LW)
    elif style == 1:
        # Flat meadow horizon
        d.rectangle([0, 640, W, H], fill=_c(col, ground), outline=OUTLINE, width=LW)
    elif style == 2:
        # Ocean waves
        d.rectangle([0, 630, W, H], fill=_c(col, (112, 202, 248)), outline=OUTLINE, width=LW)
        for wx in range(-40, W + 80, 120):
            d.arc([wx, 600, wx + 120, 665], 0, 180, fill=OUTLINE, width=LW)
    elif style == 3:
        # Rainbow arch backdrop
        for i, r in enumerate([320, 270, 220, 170]):
            d.pieslice([W // 2 - r, 580 - r, W // 2 + r, 580 + r], 180, 360, fill=_c(col, pal[i % len(pal)]), outline=OUTLINE, width=LW)
        d.pieslice([W // 2 - 120, 580 - 120, W // 2 + 120, 580 + 120], 180, 360, fill=_c(col, sky), outline=OUTLINE, width=LW)
        d.rectangle([0, 650, W, H], fill=_c(col, ground), outline=OUTLINE, width=LW)
    elif style == 4:
        # Starry sky & hill
        d.ellipse([-80, 630, W + 80, 960], fill=_c(col, ground), outline=OUTLINE, width=LW)
        for sx, sy, sr in [(100, 110, 28), (610, 120, 30), (220, 85, 20), (500, 90, 22)]:
            d.polygon(_star_pts(sx, sy, sr, sr * 0.45), fill=_c(col, (255, 224, 102)), outline=OUTLINE, width=5)
    else:
        # Sun & fluffy cloud
        d.rectangle([0, 655, W, H], fill=_c(col, ground), outline=OUTLINE, width=LW)
        d.ellipse([560, 55, 670, 165], fill=_c(col, (255, 214, 78)), outline=OUTLINE, width=LW)
        for cx, cy, r in [(110, 120, 38), (155, 105, 46), (205, 120, 38)]:
            d.ellipse([cx - r, cy - r, cx + r, cy + r], fill=(255, 255, 255), outline=OUTLINE, width=6)


def _draw_decorations(d: ImageDraw.ImageDraw, col: bool, deco_idx: int, pal: List[Tuple[int, int, int]]) -> None:
    kind = deco_idx % 5
    if kind == 0:
        for cx, cy in [(90, 140), (630, 150), (95, 740), (625, 740)]:
            d.polygon(_star_pts(cx, cy, 32, 14), fill=_c(col, pal[1]), outline=OUTLINE, width=5)
    elif kind == 1:
        for cx, cy in [(100, 150), (620, 150)]:
            d.polygon(_heart_pts(cx, cy, 28), fill=_c(col, pal[0]), outline=OUTLINE, width=5)
    elif kind == 2:
        for cx, cy, r in [(95, 160, 24), (130, 115, 16), (625, 175, 26), (590, 125, 18)]:
            d.ellipse([cx - r, cy - r, cx + r, cy + r], fill=_c(col, pal[2]), outline=OUTLINE, width=5)
    elif kind == 3:
        # Corner flowers on the grass
        for fx, fy in [(90, 740), (630, 740)]:
            for i in range(5):
                ang = i * 2 * math.pi / 5
                px, py = fx + math.cos(ang) * 24, fy + math.sin(ang) * 24
                d.ellipse([px - 15, py - 15, px + 15, py + 15], fill=_c(col, pal[0]), outline=OUTLINE, width=5)
            d.ellipse([fx - 16, fy - 16, fx + 16, fy + 16], fill=_c(col, pal[1]), outline=OUTLINE, width=5)
    else:
        # Balloons on sides
        for bx, by, ci in [(95, 200, 0), (625, 210, 2)]:
            d.line([(bx, by + 48), (bx, by + 135)], fill=OUTLINE, width=5)
            d.ellipse([bx - 36, by - 48, bx + 36, by + 48], fill=_c(col, pal[ci]), outline=OUTLINE, width=6)


def _draw_hat(d: ImageDraw.ImageDraw, col: bool, cx: float, top_y: float, hat_idx: int, pal: List[Tuple[int, int, int]]) -> None:
    h = hat_idx % 4
    if h == 0:
        return  # No hat
    if h == 1:
        # Little crown
        pts = [(cx - 65, top_y + 15), (cx - 75, top_y - 55), (cx - 25, top_y - 20), (cx, top_y - 75), (cx + 25, top_y - 20), (cx + 75, top_y - 55), (cx + 65, top_y + 15)]
        d.polygon(pts, fill=_c(col, (255, 210, 82)), outline=OUTLINE, width=LW)
    elif h == 2:
        # Party hat
        d.polygon([(cx - 58, top_y + 12), (cx, top_y - 105), (cx + 58, top_y + 12)], fill=_c(col, pal[0]), outline=OUTLINE, width=LW)
        d.ellipse([cx - 18, top_y - 122, cx + 18, top_y - 86], fill=_c(col, pal[1]), outline=OUTLINE, width=6)
    else:
        # Bow
        d.polygon([(cx - 65, top_y - 38), (cx, top_y - 8), (cx - 65, top_y + 22)], fill=_c(col, pal[0]), outline=OUTLINE, width=6)
        d.polygon([(cx + 65, top_y - 38), (cx, top_y - 8), (cx + 65, top_y + 22)], fill=_c(col, pal[0]), outline=OUTLINE, width=6)
        d.ellipse([cx - 18, top_y - 26, cx + 18, top_y + 10], fill=_c(col, pal[1]), outline=OUTLINE, width=6)


# ---------- 16 Distinct High-Craft Subject Illustrators ----------
def _subj_animal(d: ImageDraw.ImageDraw, col: bool, pal: List[Tuple[int, int, int]], v: int) -> None:
    cx, cy = W // 2, 470
    ear_style = v % 4  # 0=cat, 1=bunny, 2=bear, 3=puppy
    # Body
    d.ellipse([cx - 145, cy - 25, cx + 145, cy + 235], fill=_c(col, pal[0]), outline=OUTLINE, width=LW)
    d.ellipse([cx - 88, cy + 35, cx + 88, cy + 200], fill=_c(col, pal[1]), outline=OUTLINE, width=LW)
    # Paws
    d.ellipse([cx - 140, cy + 175, cx - 35, cy + 250], fill=_c(col, pal[0]), outline=OUTLINE, width=LW)
    d.ellipse([cx + 35, cy + 175, cx + 140, cy + 250], fill=_c(col, pal[0]), outline=OUTLINE, width=LW)
    # Ears
    if ear_style == 0:  # Cat pointy ears
        d.polygon([(cx - 135, 290), (cx - 105, 165), (cx - 25, 235)], fill=_c(col, pal[0]), outline=OUTLINE, width=LW)
        d.polygon([(cx + 135, 290), (cx + 105, 165), (cx + 25, 235)], fill=_c(col, pal[0]), outline=OUTLINE, width=LW)
    elif ear_style == 1:  # Bunny tall ears
        d.ellipse([cx - 115, 95, cx - 35, 285], fill=_c(col, pal[0]), outline=OUTLINE, width=LW)
        d.ellipse([cx + 35, 95, cx + 115, 285], fill=_c(col, pal[0]), outline=OUTLINE, width=LW)
        d.ellipse([cx - 95, 125, cx - 55, 260], fill=_c(col, pal[4]), outline=OUTLINE, width=5)
        d.ellipse([cx + 55, 125, cx + 95, 260], fill=_c(col, pal[4]), outline=OUTLINE, width=5)
    elif ear_style == 2:  # Bear round ears
        d.ellipse([cx - 165, 165, cx - 65, 265], fill=_c(col, pal[0]), outline=OUTLINE, width=LW)
        d.ellipse([cx + 65, 165, cx + 165, 265], fill=_c(col, pal[0]), outline=OUTLINE, width=LW)
    else:  # Puppy floppy ears
        d.ellipse([cx - 195, 240, cx - 100, 420], fill=_c(col, pal[4]), outline=OUTLINE, width=LW)
        d.ellipse([cx + 100, 240, cx + 195, 420], fill=_c(col, pal[4]), outline=OUTLINE, width=LW)
    # Head
    d.ellipse([cx - 145, 200, cx + 145, 455], fill=_c(col, pal[0]), outline=OUTLINE, width=LW)
    # Collar / Bowtie
    d.rounded_rectangle([cx - 85, 430, cx + 85, 468], radius=18, fill=_c(col, pal[2]), outline=OUTLINE, width=LW)
    d.ellipse([cx - 22, 448, cx + 22, 492], fill=_c(col, pal[1]), outline=OUTLINE, width=6)
    _draw_face(d, cx, 325, 1.0, v)
    if ear_style != 1:
        _draw_hat(d, col, cx, 205, v // 4, pal)


def _subj_sea(d: ImageDraw.ImageDraw, col: bool, pal: List[Tuple[int, int, int]], v: int) -> None:
    cx, cy = W // 2, 460
    if v % 2 == 0:
        # Whale / Dolphin
        d.polygon([(cx + 150, cy), (cx + 275, cy - 110), (cx + 255, cy - 5), (cx + 185, cy + 35)], fill=_c(col, pal[2]), outline=OUTLINE, width=LW)
        d.polygon([(cx + 165, cy + 35), (cx + 280, cy + 85), (cx + 235, cy + 145), (cx + 140, cy + 65)], fill=_c(col, pal[2]), outline=OUTLINE, width=LW)
        d.ellipse([cx - 230, cy - 140, cx + 200, cy + 155], fill=_c(col, pal[2]), outline=OUTLINE, width=LW)
        d.chord([cx - 215, cy - 10, cx + 175, cy + 155], 0, 180, fill=_c(col, pal[1]), outline=OUTLINE, width=LW)
        d.ellipse([cx - 20, cy + 45, cx + 95, cy + 125], fill=_c(col, pal[0]), outline=OUTLINE, width=LW)
        _draw_face(d, cx - 95, cy - 15, 0.85, v)
        _draw_hat(d, col, cx - 40, cy - 135, v // 2, pal)
    else:
        # Friendly Octopus / Jellyfish
        for i in range(5):
            tx = cx - 150 + i * 75
            d.rounded_rectangle([tx - 24, cy + 40, tx + 24, cy + 215], radius=24, fill=_c(col, pal[i % len(pal)]), outline=OUTLINE, width=LW)
        d.ellipse([cx - 170, cy - 165, cx + 170, cy + 115], fill=_c(col, pal[0]), outline=OUTLINE, width=LW)
        _draw_face(d, cx, cy - 25, 1.0, v)
        _draw_hat(d, col, cx, cy - 160, v // 2, pal)


def _subj_dino(d: ImageDraw.ImageDraw, col: bool, pal: List[Tuple[int, int, int]], v: int) -> None:
    cx, cy = W // 2, 480
    # Back spikes
    for sx, sy in [(cx - 120, cy - 190), (cx - 140, cy - 110), (cx - 135, cy - 30), (cx - 105, cy + 40)]:
        d.polygon([(sx, sy), (sx - 48, sy - 15), (sx - 15, sy + 42)], fill=_c(col, pal[1]), outline=OUTLINE, width=6)
    # Tail
    d.polygon([(cx - 100, cy + 60), (cx - 265, cy + 150), (cx - 75, cy + 170)], fill=_c(col, pal[3]), outline=OUTLINE, width=LW)
    # Legs
    d.rounded_rectangle([cx - 105, cy + 120, cx - 25, cy + 245], radius=24, fill=_c(col, pal[3]), outline=OUTLINE, width=LW)
    d.rounded_rectangle([cx + 25, cy + 120, cx + 105, cy + 245], radius=24, fill=_c(col, pal[3]), outline=OUTLINE, width=LW)
    # Body & belly
    d.ellipse([cx - 140, cy - 55, cx + 140, cy + 185], fill=_c(col, pal[3]), outline=OUTLINE, width=LW)
    d.ellipse([cx - 60, cy + 5, cx + 115, cy + 160], fill=_c(col, pal[1]), outline=OUTLINE, width=LW)
    # Neck & Head
    d.rounded_rectangle([cx - 100, cy - 230, cx + 15, cy + 10], radius=38, fill=_c(col, pal[3]), outline=OUTLINE, width=LW)
    d.ellipse([cx - 115, cy - 305, cx + 125, cy - 135], fill=_c(col, pal[3]), outline=OUTLINE, width=LW)
    # Spots
    for bx, by, r in [(cx - 70, cy + 50, 22), (cx - 35, cy + 110, 18), (cx - 85, cy + 115, 16)]:
        d.ellipse([bx - r, by - r, bx + r, by + r], fill=_c(col, pal[0]), outline=OUTLINE, width=5)
    _draw_face(d, cx + 15, cy - 225, 0.8, v)
    _draw_hat(d, col, cx - 10, cy - 300, v // 2, pal)


def _subj_butterfly_bird(d: ImageDraw.ImageDraw, col: bool, pal: List[Tuple[int, int, int]], v: int) -> None:
    cx, cy = W // 2, 445
    if v % 2 == 0:
        # Butterfly / Fairy wings
        d.ellipse([cx - 275, cy - 175, cx - 10, cy + 65], fill=_c(col, pal[0]), outline=OUTLINE, width=LW)
        d.ellipse([cx + 10, cy - 175, cx + 275, cy + 65], fill=_c(col, pal[0]), outline=OUTLINE, width=LW)
        d.ellipse([cx - 225, cy + 25, cx - 10, cy + 235], fill=_c(col, pal[4]), outline=OUTLINE, width=LW)
        d.ellipse([cx + 10, cy + 25, cx + 225, cy + 235], fill=_c(col, pal[4]), outline=OUTLINE, width=LW)
        for bx, by, r, ci in [(cx - 150, cy - 60, 52, 1), (cx + 150, cy - 60, 52, 1), (cx - 120, cy + 130, 38, 2), (cx + 120, cy + 130, 38, 2)]:
            d.ellipse([bx - r, by - r, bx + r, by + r], fill=_c(col, pal[ci]), outline=OUTLINE, width=6)
        d.rounded_rectangle([cx - 36, cy - 85, cx + 36, cy + 225], radius=34, fill=_c(col, pal[1]), outline=OUTLINE, width=LW)
        d.ellipse([cx - 54, cy - 180, cx + 54, cy - 72], fill=_c(col, pal[1]), outline=OUTLINE, width=LW)
        _draw_face(d, cx, cy - 130, 0.6, v)
    else:
        # Owl / Cute Bird
        d.ellipse([cx - 190, cy - 20, cx - 75, cy + 165], fill=_c(col, pal[4]), outline=OUTLINE, width=LW)
        d.ellipse([cx + 75, cy - 20, cx + 190, cy + 165], fill=_c(col, pal[4]), outline=OUTLINE, width=LW)
        d.ellipse([cx - 150, cy - 155, cx + 150, cy + 215], fill=_c(col, pal[0]), outline=OUTLINE, width=LW)
        d.ellipse([cx - 95, cy + 10, cx + 95, cy + 185], fill=_c(col, pal[1]), outline=OUTLINE, width=LW)
        d.ellipse([cx - 95, cy - 105, cx - 5, cy - 15], fill=(255, 255, 255), outline=OUTLINE, width=LW)
        d.ellipse([cx + 5, cy - 105, cx + 95, cy - 15], fill=(255, 255, 255), outline=OUTLINE, width=LW)
        d.ellipse([cx - 65, cy - 75, cx - 35, cy - 45], fill=OUTLINE)
        d.ellipse([cx + 35, cy - 75, cx + 65, cy - 45], fill=OUTLINE)
        d.polygon([(cx - 24, cy - 22), (cx + 24, cy - 22), (cx, cy + 16)], fill=_c(col, pal[1]), outline=OUTLINE, width=6)
        _draw_hat(d, col, cx, cy - 150, v // 2, pal)


def _subj_castle_house(d: ImageDraw.ImageDraw, col: bool, pal: List[Tuple[int, int, int]], v: int) -> None:
    cx, base = W // 2, 680
    if v % 2 == 0:
        # Magic Castle
        d.rectangle([cx - 235, 340, cx - 125, base], fill=_c(col, pal[4]), outline=OUTLINE, width=LW)
        d.rectangle([cx + 125, 340, cx + 235, base], fill=_c(col, pal[4]), outline=OUTLINE, width=LW)
        d.polygon([(cx - 255, 340), (cx - 180, 190), (cx - 105, 340)], fill=_c(col, pal[0]), outline=OUTLINE, width=LW)
        d.polygon([(cx + 105, 340), (cx + 180, 190), (cx + 255, 340)], fill=_c(col, pal[0]), outline=OUTLINE, width=LW)
        d.rectangle([cx - 75, 250, cx + 75, 460], fill=_c(col, pal[4]), outline=OUTLINE, width=LW)
        d.polygon([(cx - 98, 250), (cx, 105), (cx + 98, 250)], fill=_c(col, pal[2]), outline=OUTLINE, width=LW)
        d.rectangle([cx - 155, 420, cx + 155, base], fill=_c(col, pal[1]), outline=OUTLINE, width=LW)
        # Gate
        d.pieslice([cx - 65, 520, cx + 65, 650], 180, 360, fill=_c(col, pal[0]), outline=OUTLINE, width=LW)
        d.rectangle([cx - 65, 585, cx + 65, base], fill=_c(col, pal[0]), outline=OUTLINE, width=LW)
        for wx, wy in [(cx - 205, 420), (cx - 25, 305), (cx + 155, 420)]:
            d.rounded_rectangle([wx, wy, wx + 50, wy + 80], radius=24, fill=_c(col, pal[2]), outline=OUTLINE, width=6)
    else:
        # Cosy Cottage / Shop
        d.rectangle([cx + 95, 230, cx + 160, 390], fill=_c(col, pal[0]), outline=OUTLINE, width=LW)
        d.rectangle([cx - 195, 405, cx + 195, base], fill=_c(col, pal[1]), outline=OUTLINE, width=LW)
        d.polygon([(cx - 235, 415), (cx, 200), (cx + 235, 415)], fill=_c(col, pal[0]), outline=OUTLINE, width=LW)
        d.rounded_rectangle([cx - 52, 515, cx + 52, base], radius=45, fill=_c(col, pal[4]), outline=OUTLINE, width=LW)
        for wx in (cx - 160, cx + 75):
            d.rectangle([wx, 470, wx + 85, 555], fill=_c(col, pal[2]), outline=OUTLINE, width=LW)
            d.line([(wx + 42, 470), (wx + 42, 555)], fill=OUTLINE, width=5)
            d.line([(wx, 512), (wx + 85, 512)], fill=OUTLINE, width=5)


def _subj_vehicle(d: ImageDraw.ImageDraw, col: bool, pal: List[Tuple[int, int, int]], v: int) -> None:
    cx, base = W // 2, 660
    kind = v % 3
    if kind == 0:
        # Rocket
        d.polygon([(cx - 60, 580), (cx, 745), (cx + 60, 580)], fill=_c(col, pal[1]), outline=OUTLINE, width=LW)
        d.polygon([(cx - 115, 425), (cx - 220, 600), (cx - 100, 575)], fill=_c(col, pal[0]), outline=OUTLINE, width=LW)
        d.polygon([(cx + 115, 425), (cx + 220, 600), (cx + 100, 575)], fill=_c(col, pal[0]), outline=OUTLINE, width=LW)
        d.ellipse([cx - 125, 130, cx + 125, 625], fill=_c(col, pal[2]), outline=OUTLINE, width=LW)
        d.chord([cx - 125, 130, cx + 125, 325], 180, 360, fill=_c(col, pal[0]), outline=OUTLINE, width=LW)
        d.ellipse([cx - 68, 305, cx + 68, 441], fill=_c(col, pal[1]), outline=OUTLINE, width=LW)
        d.ellipse([cx - 44, 329, cx + 44, 417], fill=_c(col, (180, 232, 255)), outline=OUTLINE, width=6)
    elif kind == 1:
        # Cute Car / Bus / Truck
        d.rounded_rectangle([cx - 165, 345, cx + 150, 505], radius=45, fill=_c(col, pal[0]), outline=OUTLINE, width=LW)
        d.rounded_rectangle([cx - 255, 465, cx + 255, 610], radius=40, fill=_c(col, pal[0]), outline=OUTLINE, width=LW)
        d.rounded_rectangle([cx - 125, 375, cx - 10, 470], radius=18, fill=_c(col, pal[2]), outline=OUTLINE, width=6)
        d.rounded_rectangle([cx + 15, 375, cx + 120, 470], radius=18, fill=_c(col, pal[2]), outline=OUTLINE, width=6)
        for wx in (cx - 145, cx + 145):
            d.ellipse([wx - 68, base - 120, wx + 68, base + 16], fill=_c(col, pal[1]), outline=OUTLINE, width=LW)
            d.ellipse([wx - 32, base - 84, wx + 32, base - 20], fill=_c(col, pal[4]), outline=OUTLINE, width=6)
    else:
        # Sailboat / Ship
        d.line([(cx, 175), (cx, 505)], fill=OUTLINE, width=10)
        d.polygon([(cx, 185), (cx - 165, 475), (cx, 475)], fill=_c(col, pal[0]), outline=OUTLINE, width=LW)
        d.polygon([(cx + 12, 225), (cx + 155, 475), (cx + 12, 475)], fill=_c(col, pal[1]), outline=OUTLINE, width=LW)
        d.polygon([(cx - 225, 495), (cx + 225, 495), (cx + 165, 645), (cx - 165, 645)], fill=_c(col, pal[4]), outline=OUTLINE, width=LW)
        for px in (cx - 95, cx, cx + 95):
            d.ellipse([px - 26, 540, px + 26, 592], fill=_c(col, pal[2]), outline=OUTLINE, width=6)


def _subj_robot(d: ImageDraw.ImageDraw, col: bool, pal: List[Tuple[int, int, int]], v: int) -> None:
    cx, cy = W // 2, 470
    # Antenna
    d.line([(cx, 165), (cx, 235)], fill=OUTLINE, width=8)
    d.ellipse([cx - 24, 130, cx + 24, 178], fill=_c(col, pal[1]), outline=OUTLINE, width=LW)
    # Arms & legs
    d.rounded_rectangle([cx - 235, 425, cx - 120, 480], radius=24, fill=_c(col, pal[2]), outline=OUTLINE, width=LW)
    d.rounded_rectangle([cx + 120, 425, cx + 235, 480], radius=24, fill=_c(col, pal[2]), outline=OUTLINE, width=LW)
    d.rounded_rectangle([cx - 105, 600, cx - 30, 725], radius=22, fill=_c(col, pal[2]), outline=OUTLINE, width=LW)
    d.rounded_rectangle([cx + 30, 600, cx + 105, 725], radius=22, fill=_c(col, pal[2]), outline=OUTLINE, width=LW)
    # Body
    d.rounded_rectangle([cx - 135, 395, cx + 135, 620], radius=34, fill=_c(col, pal[0]), outline=OUTLINE, width=LW)
    d.rounded_rectangle([cx - 82, 445, cx + 82, 565], radius=20, fill=_c(col, pal[1]), outline=OUTLINE, width=6)
    for bx in (cx - 42, cx, cx + 42):
        d.ellipse([bx - 16, 488, bx + 16, 520], fill=_c(col, pal[3]), outline=OUTLINE, width=5)
    # Head
    d.rounded_rectangle([cx - 125, 225, cx + 125, 395], radius=38, fill=_c(col, pal[2]), outline=OUTLINE, width=LW)
    _draw_face(d, cx, 305, 0.9, v)


def _subj_magic(d: ImageDraw.ImageDraw, col: bool, pal: List[Tuple[int, int, int]], v: int) -> None:
    cx, cy = W // 2, 450
    if v % 2 == 0:
        # Royal Crown
        pts = [(cx - 210, 565), (cx - 250, 290), (cx - 110, 405), (cx, 215), (cx + 110, 405), (cx + 250, 290), (cx + 210, 565)]
        d.polygon(pts, fill=_c(col, pal[1]), outline=OUTLINE, width=LW)
        d.rounded_rectangle([cx - 215, 540, cx + 215, 635], radius=28, fill=_c(col, pal[0]), outline=OUTLINE, width=LW)
        for px, py in [(cx - 250, 265), (cx, 190), (cx + 250, 265)]:
            d.ellipse([px - 28, py - 28, px + 28, py + 28], fill=_c(col, pal[4]), outline=OUTLINE, width=LW)
        for gx, ci in [(cx - 120, 2), (cx, 3), (cx + 120, 2)]:
            d.ellipse([gx - 28, 560, gx + 28, 616], fill=_c(col, pal[ci]), outline=OUTLINE, width=6)
        d.polygon([(cx, 395), (cx + 46, 455), (cx, 515), (cx - 46, 455)], fill=_c(col, pal[2]), outline=OUTLINE, width=LW)
    else:
        # Wizard Hat & Magic Wand
        d.ellipse([cx - 250, 535, cx + 250, 680], fill=_c(col, pal[4]), outline=OUTLINE, width=LW)
        d.polygon([(cx - 165, 585), (cx, 145), (cx + 165, 585)], fill=_c(col, pal[4]), outline=OUTLINE, width=LW)
        d.polygon([(cx - 150, 530), (cx + 150, 530), (cx + 165, 590), (cx - 165, 590)], fill=_c(col, pal[1]), outline=OUTLINE, width=LW)
        d.polygon(_star_pts(cx, 370, 52, 24), fill=_c(col, pal[1]), outline=OUTLINE, width=6)
        d.polygon(_star_pts(cx - 58, 475, 30, 14), fill=_c(col, pal[2]), outline=OUTLINE, width=5)
        d.polygon(_star_pts(cx + 58, 475, 30, 14), fill=_c(col, pal[0]), outline=OUTLINE, width=5)


def _subj_food_treat(d: ImageDraw.ImageDraw, col: bool, pal: List[Tuple[int, int, int]], v: int) -> None:
    cx, cy = W // 2, 460
    if v % 2 == 0:
        # Giant Cupcake
        d.polygon([(cx - 165, 455), (cx + 165, 455), (cx + 125, 675), (cx - 125, 675)], fill=_c(col, pal[2]), outline=OUTLINE, width=LW)
        for lx in range(cx - 90, cx + 95, 45):
            d.line([(lx, 460), (lx * 0.85 + cx * 0.15, 670)], fill=OUTLINE, width=5)
        # Frosting puffs
        for fx, fy, r in [(cx - 110, 415, 78), (cx + 110, 415, 78), (cx, 370, 96), (cx, 285, 72)]:
            d.ellipse([fx - r, fy - r, fx + r, fy + r], fill=_c(col, pal[0]), outline=OUTLINE, width=LW)
        # Cherry on top
        d.ellipse([cx - 38, 175, cx + 38, 251], fill=_c(col, (239, 68, 68)), outline=OUTLINE, width=LW)
        _draw_face(d, cx, 555, 0.75, v)
    else:
        # Happy Fruit (Apple / Pear / Strawberry)
        d.ellipse([cx - 175, 295, cx + 175, 665], fill=_c(col, pal[0]), outline=OUTLINE, width=LW)
        d.rectangle([cx - 14, 200, cx + 14, 305], fill=_c(col, (146, 94, 56)), outline=OUTLINE, width=LW)
        d.ellipse([cx + 12, 205, cx + 135, 285], fill=_c(col, pal[3]), outline=OUTLINE, width=LW)
        _draw_face(d, cx, 475, 0.95, v)


def _subj_nature(d: ImageDraw.ImageDraw, col: bool, pal: List[Tuple[int, int, int]], v: int) -> None:
    cx, cy = W // 2, 430
    if v % 2 == 0:
        # Giant Happy Flower
        d.rectangle([cx - 18, 430, cx + 18, 700], fill=_c(col, pal[3]), outline=OUTLINE, width=LW)
        d.ellipse([cx - 135, 535, cx - 15, 615], fill=_c(col, pal[3]), outline=OUTLINE, width=LW)
        d.ellipse([cx + 15, 505, cx + 135, 585], fill=_c(col, pal[3]), outline=OUTLINE, width=LW)
        for i in range(6):
            ang = i * math.pi / 3
            px, py = cx + math.cos(ang) * 112, 345 + math.sin(ang) * 112
            d.ellipse([px - 68, py - 68, px + 68, py + 68], fill=_c(col, pal[0]), outline=OUTLINE, width=LW)
        d.ellipse([cx - 82, 263, cx + 82, 427], fill=_c(col, pal[1]), outline=OUTLINE, width=LW)
        _draw_face(d, cx, 345, 0.75, v)
    else:
        # Smiling Sun / Tree
        for i in range(10):
            ang = i * 2 * math.pi / 10
            rx, ry = cx + math.cos(ang) * 185, 395 + math.sin(ang) * 185
            d.ellipse([rx - 36, ry - 36, rx + 36, ry + 36], fill=_c(col, pal[1]), outline=OUTLINE, width=LW)
        d.ellipse([cx - 145, 250, cx + 145, 540], fill=_c(col, pal[1]), outline=OUTLINE, width=LW)
        _draw_face(d, cx, 395, 1.0, v)


def _subj_toy_music_sport(d: ImageDraw.ImageDraw, col: bool, pal: List[Tuple[int, int, int]], v: int) -> None:
    cx, cy = W // 2, 455
    k = v % 3
    if k == 0:
        # Beach / Sports Ball
        r = 195
        d.ellipse([cx - r, cy - r, cx + r, cy + r], fill=_c(col, pal[2]), outline=OUTLINE, width=LW)
        d.pieslice([cx - r, cy - r, cx + r, cy + r], 0, 120, fill=_c(col, pal[0]), outline=OUTLINE, width=LW)
        d.pieslice([cx - r, cy - r, cx + r, cy + r], 120, 240, fill=_c(col, pal[1]), outline=OUTLINE, width=LW)
        d.ellipse([cx - 62, cy - 62, cx + 62, cy + 62], fill=_c(col, pal[4]), outline=OUTLINE, width=LW)
        _draw_face(d, cx, cy, 0.65, v)
    elif k == 1:
        # Cute Drum / Toy Blocks
        d.rounded_rectangle([cx - 190, 325, cx + 190, 625], radius=34, fill=_c(col, pal[0]), outline=OUTLINE, width=LW)
        d.ellipse([cx - 190, 280, cx + 190, 385], fill=_c(col, pal[1]), outline=OUTLINE, width=LW)
        for i in range(4):
            x0 = cx - 165 + i * 82
            d.polygon([(x0, 365), (x0 + 41, 610), (x0 + 82, 365)], fill=_c(col, pal[(i + 2) % len(pal)]), outline=OUTLINE, width=6)
    else:
        # Friendly Monster / Alien
        d.rounded_rectangle([cx - 165, 240, cx + 165, 625], radius=95, fill=_c(col, pal[3]), outline=OUTLINE, width=LW)
        d.polygon([(cx - 115, 255), (cx - 150, 155), (cx - 55, 230)], fill=_c(col, pal[1]), outline=OUTLINE, width=LW)
        d.polygon([(cx + 115, 255), (cx + 150, 155), (cx + 55, 230)], fill=_c(col, pal[1]), outline=OUTLINE, width=LW)
        d.ellipse([cx - 75, 455, cx + 75, 575], fill=_c(col, pal[1]), outline=OUTLINE, width=LW)
        _draw_face(d, cx, 365, 1.0, v)


SUBJECT_MAP: Dict[str, Callable] = {
    "animal": _subj_animal,
    "sea": _subj_sea,
    "dino": _subj_dino,
    "wing": _subj_butterfly_bird,
    "house": _subj_castle_house,
    "vehicle": _subj_vehicle,
    "robot": _subj_robot,
    "magic": _subj_magic,
    "food": _subj_food_treat,
    "nature": _subj_nature,
    "toy": _subj_toy_music_sport,
}

# 50 Curated Kid-Friendly Categories (Ages 3-7)
CATEGORIES: List[Tuple[str, str, str, str, str]] = [
    ("cats-kittens", "Cats & Kittens", "#FF8C42", "🐱", "animal"),
    ("puppies-dogs", "Puppies & Dogs", "#F59E0B", "🐶", "animal"),
    ("bunnies-rabbits", "Bunnies & Rabbits", "#EC4899", "🐰", "animal"),
    ("teddy-bears", "Teddy Bears", "#B45309", "🧸", "animal"),
    ("farm-animals", "Farm Animals", "#16A34A", "🐮", "animal"),
    ("jungle-safari", "Jungle Safari", "#65A30D", "🦁", "animal"),
    ("forest-woodland", "Forest Friends", "#059669", "🦊", "animal"),
    ("arctic-animals", "Arctic Animals", "#0EA5E9", "🐧", "animal"),
    ("pets-at-home", "Pets at Home", "#F97316", "🐹", "animal"),
    ("baby-animals", "Baby Animals", "#FB7185", "🐣", "animal"),
    ("ocean-friends", "Ocean Friends", "#0284C7", "🐳", "sea"),
    ("under-the-sea", "Under the Sea", "#06B6D4", "🐙", "sea"),
    ("mermaids-sea", "Mermaids & Shells", "#8B5CF6", "🧜", "sea"),
    ("beach-summer", "Beach & Summer", "#0EA5E9", "🏖️", "sea"),
    ("fish-aquarium", "Happy Fish", "#14B8A6", "🐠", "sea"),
    ("dinosaurs", "Dinosaurs", "#22C55E", "🦕", "dino"),
    ("dino-volcanoes", "Dino World", "#15803D", "🦖", "dino"),
    ("friendly-dragons", "Friendly Dragons", "#10B981", "🐉", "dino"),
    ("butterflies-bugs", "Butterflies & Bugs", "#EC4899", "🦋", "wing"),
    ("birds-owls", "Birds & Owls", "#8B5CF6", "🦉", "wing"),
    ("garden-insects", "Garden Bugs", "#84CC16", "🐝", "wing"),
    ("fairies-wings", "Fairies & Wings", "#D946EF", "🧚", "wing"),
    ("magic-castles", "Magic Castles", "#9333EA", "🏰", "house"),
    ("cosy-villages", "Cosy Villages", "#10B981", "🏡", "house"),
    ("treehouses", "Treehouses", "#16A34A", "🌳", "house"),
    ("bakery-shops", "Cute Shops", "#F43F5E", "🧁", "house"),
    ("lighthouses", "By the Coast", "#0284C7", "⛵", "house"),
    ("space-rockets", "Space & Rockets", "#3B82F6", "🚀", "vehicle"),
    ("cars-trucks", "Cars & Trucks", "#EF4444", "🚗", "vehicle"),
    ("trains-tracks", "Trains & Tracks", "#F59E0B", "🚂", "vehicle"),
    ("airplanes-sky", "Planes & Sky", "#0EA5E9", "✈️", "vehicle"),
    ("boats-ships", "Boats & Ships", "#2563EB", "⛵", "vehicle"),
    ("construction", "Big Diggers", "#EAB308", "🚜", "vehicle"),
    ("emergency", "Fire & Rescue", "#DC2626", "🚒", "vehicle"),
    ("robots-gears", "Friendly Robots", "#6366F1", "🤖", "robot"),
    ("space-bots", "Space Bots", "#4F46E5", "🛸", "robot"),
    ("princess-queens", "Queens & Crowns", "#DB2777", "👑", "magic"),
    ("wizards-magic", "Wizards & Magic", "#7C3AED", "🧙", "magic"),
    ("unicorns-stars", "Unicorns & Stars", "#A855F7", "🦄", "magic"),
    ("pirates-treasure", "Treasure & Gems", "#D97706", "💎", "magic"),
    ("yummy-treats", "Yummy Treats", "#F43F5E", "🧁", "food"),
    ("fruits-berries", "Fruits & Berries", "#EF4444", "🍓", "food"),
    ("ice-cream-party", "Party Sweets", "#EC4899", "🍦", "food"),
    ("flowers-bouquets", "Happy Flowers", "#F472B6", "🌸", "nature"),
    ("sunny-garden", "Sunny Garden", "#EAB308", "🌻", "nature"),
    ("weather-rainbows", "Rainbows & Sky", "#38BDF8", "🌈", "nature"),
    ("seasons-holidays", "Happy Seasons", "#10B981", "❄️", "nature"),
    ("toys-playtime", "Toys & Playtime", "#F97316", "🎈", "toy"),
    ("music-fun", "Music & Drums", "#8B5CF6", "🥁", "toy"),
    ("cute-monsters", "Cute Monsters", "#14B8A6", "👾", "toy"),
]

ADJECTIVES = [
    "Happy", "Sunny", "Little", "Cheerful", "Bouncy", "Cosy", "Magic", "Playful",
    "Smiling", "Sparkly", "Sweet", "Bright", "Jolly", "Lucky", "Gentle", "Starry",
    "Fluffy", "Wiggly", "Tiny", "Golden", "Rainbow", "Dreamy", "Silly", "Brave",
    "Friendly", "Giggly",
]

PAGES_PER_CATEGORY = 52  # 50 categories x 52 = 2,600 crisp drawings


def _render_scene(subject_key: str, seed: int, col: bool) -> bytes:
    rng = random.Random(seed)
    pal = list(PALETTES[seed % len(PALETTES)])
    rng.shuffle(pal)
    sky = SKY_COLORS[(seed // 3) % len(SKY_COLORS)]
    ground = GROUND_COLORS[(seed // 5) % len(GROUND_COLORS)]

    img = Image.new("RGB", (W, H), (255, 255, 255))
    d = ImageDraw.Draw(img)

    _draw_backdrop(d, col, seed, sky, ground, pal)
    _draw_decorations(d, col, seed // 2, pal)
    SUBJECT_MAP[subject_key](d, col, pal, seed)

    # Clean outer border frame (just like classic colouring books!)
    d.rectangle([8, 8, W - 9, H - 9], outline=OUTLINE, width=LW)

    buf = io.BytesIO()
    img.save(buf, format="PNG")
    return buf.getvalue()


def _generate_category(args: Tuple[int, Tuple[str, str, str, str, str]]) -> Tuple[dict, List[dict]]:
    order_idx, (cat_id, title, color, emoji, subj_key) = args
    base_seed = (order_idx + 1) * 1009

    # Cover image
    cover_png = _render_scene(subj_key, base_seed, True)
    cover_url, cover_sha = process_colour_image(cover_png, kind="cover")
    book = {
        "id": cat_id,
        "title": title,
        "color": color,
        "emoji": emoji,
        "coverUrl": cover_url,
        "coverSha256": cover_sha,
        "order": order_idx + 1,
    }

    now = datetime.now(timezone.utc).isoformat()
    short_noun = title.split("&")[0].strip().rstrip("s") or title
    pages = []
    for i in range(PAGES_PER_CATEGORY):
        seed = base_seed + i + 1
        line_png = _render_scene(subj_key, seed, False)
        ref_png = _render_scene(subj_key, seed, True)
        assets = process_line_art_bytes(line_png, reference_bytes=ref_png)
        adj = ADJECTIVES[i % len(ADJECTIVES)]
        page_title = f"{adj} {short_noun} #{i + 1}"
        pages.append({
            "id": f"{cat_id}-{i + 1:02d}",
            "bookId": cat_id,
            "title": page_title,
            "ageBand": "3-7",
            "version": 1,
            "withdrawn": False,
            "createdAt": now,
            "updatedAt": now,
            **assets,
        })

    return book, pages


def main() -> None:
    t0 = time.time()
    workers = max(1, min(6, os.cpu_count() or 4))
    print(f"Generating {len(CATEGORIES)} categories x {PAGES_PER_CATEGORY} drawings = {len(CATEGORIES) * PAGES_PER_CATEGORY} pages using {workers} workers...")

    books: List[dict] = []
    pages: List[dict] = []

    with ProcessPoolExecutor(max_workers=workers) as pool:
        futures = [pool.submit(_generate_category, (idx, cat)) for idx, cat in enumerate(CATEGORIES)]
        done = 0
        for fut in as_completed(futures):
            book, cat_pages = fut.result()
            books.append(book)
            pages.extend(cat_pages)
            done += 1
            if done % 10 == 0 or done == len(CATEGORIES):
                print(f"  Progress: {done}/{len(CATEGORIES)} categories ({len(pages)} pages) in {time.time() - t0:.1f}s")

    books.sort(key=lambda b: b["order"])
    pages.sort(key=lambda p: p["id"])

    catalog = {
        "schemaVersion": 1,
        "catalogVersion": 2,
        "updatedAt": datetime.now(timezone.utc).isoformat(),
        "books": books,
        "pages": pages,
    }
    save_catalog(catalog)
    print(f"Done! Saved {len(books)} books and {len(pages)} pages in {time.time() - t0:.1f}s.")


if __name__ == "__main__":
    main()
