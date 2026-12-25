"""
Generate 100% original, copyright-free starter colouring books for ages 3-7.
Each book gets a bright illustrated cover, crisp closed-region line-art pages,
and matching coloured reference previews (for the optional 'Peek' hint card).
"""
import io
import math
from typing import Callable, List, Tuple

from PIL import Image, ImageDraw

from app.catalog import add_page, load_catalog, upsert_book
from app.processor import process_colour_image, process_line_art_bytes

W, H = 960, 1120
OUTLINE = (18, 18, 18)
LW = 8  # Bold, kid-friendly closed outline width


def _new_canvas(bg=(255, 255, 255)) -> Tuple[Image.Image, ImageDraw.ImageDraw]:
    img = Image.new("RGB", (W, H), bg)
    return img, ImageDraw.Draw(img)


def _star_points(cx: float, cy: float, r_outer: float, r_inner: float, n: int = 5) -> List[Tuple[float, float]]:
    pts = []
    for i in range(n * 2):
        angle = -math.pi / 2 + i * math.pi / n
        r = r_outer if i % 2 == 0 else r_inner
        pts.append((cx + math.cos(angle) * r, cy + math.sin(angle) * r))
    return pts


def _to_png(img: Image.Image) -> bytes:
    buf = io.BytesIO()
    img.save(buf, format="PNG")
    return buf.getvalue()


def _draw_cat(d: ImageDraw.ImageDraw, col: bool) -> None:
    c = lambda val: val if col else (255, 255, 255)
    # Sky & grass backdrop
    if col:
        d.rectangle([0, 0, W, 800], fill=(224, 244, 255))
        d.rectangle([0, 800, W, H], fill=(166, 226, 130))
    d.line([(0, 800), (W, 800)], fill=OUTLINE, width=LW)
    # Tail
    d.arc([600, 620, 840, 920], 240, 70, fill=OUTLINE, width=26)
    if col:
        d.arc([606, 626, 834, 914], 240, 70, fill=(255, 179, 92), width=14)
    # Body
    d.ellipse([280, 560, 680, 960], fill=c((255, 179, 92)), outline=OUTLINE, width=LW)
    # Tummy patch
    d.ellipse([370, 660, 590, 910], fill=c((255, 236, 199)), outline=OUTLINE, width=LW)
    # Paws
    d.ellipse([300, 880, 440, 980], fill=c((255, 210, 145)), outline=OUTLINE, width=LW)
    d.ellipse([520, 880, 660, 980], fill=c((255, 210, 145)), outline=OUTLINE, width=LW)
    # Ears
    d.polygon([(270, 340), (310, 150), (430, 270)], fill=c((255, 179, 92)), outline=OUTLINE, width=LW)
    d.polygon([(305, 315), (325, 200), (395, 275)], fill=c((255, 182, 203)), outline=OUTLINE, width=LW)
    d.polygon([(690, 340), (650, 150), (530, 270)], fill=c((255, 179, 92)), outline=OUTLINE, width=LW)
    d.polygon([(655, 315), (635, 200), (565, 275)], fill=c((255, 182, 203)), outline=OUTLINE, width=LW)
    # Head
    d.ellipse([260, 230, 700, 620], fill=c((255, 179, 92)), outline=OUTLINE, width=LW)
    # Collar & bell
    d.rounded_rectangle([350, 565, 610, 615], radius=22, fill=c((239, 71, 111)), outline=OUTLINE, width=LW)
    d.ellipse([450, 595, 510, 655], fill=c((255, 209, 102)), outline=OUTLINE, width=LW)
    # Eyes, nose, smile, whiskers
    d.ellipse([365, 365, 420, 425], fill=OUTLINE)
    d.ellipse([540, 365, 595, 425], fill=OUTLINE)
    d.ellipse([380, 378, 396, 394], fill=(255, 255, 255))
    d.ellipse([555, 378, 571, 394], fill=(255, 255, 255))
    d.polygon([(455, 445), (505, 445), (480, 480)], fill=c((255, 128, 160)), outline=OUTLINE, width=6)
    d.arc([425, 465, 480, 515], 0, 180, fill=OUTLINE, width=7)
    d.arc([480, 465, 535, 515], 0, 180, fill=OUTLINE, width=7)
    for y in (430, 465, 500):
        d.line([(210, y - 10), (330, y)], fill=OUTLINE, width=6)
        d.line([(630, y), (750, y - 10)], fill=OUTLINE, width=6)
    # Yarn ball
    d.ellipse([110, 820, 240, 950], fill=c((114, 198, 255)), outline=OUTLINE, width=LW)
    d.arc([120, 840, 230, 930], 20, 170, fill=OUTLINE, width=5)
    d.arc([130, 825, 220, 945], 200, 340, fill=OUTLINE, width=5)


def _draw_butterfly(d: ImageDraw.ImageDraw, col: bool) -> None:
    c = lambda val: val if col else (255, 255, 255)
    if col:
        d.rectangle([0, 0, W, H], fill=(236, 250, 255))
    # Upper wings
    d.ellipse([80, 210, 470, 590], fill=c((255, 130, 180)), outline=OUTLINE, width=LW)
    d.ellipse([490, 210, 880, 590], fill=c((255, 130, 180)), outline=OUTLINE, width=LW)
    # Lower wings
    d.ellipse([150, 540, 460, 860], fill=c((160, 130, 255)), outline=OUTLINE, width=LW)
    d.ellipse([500, 540, 810, 860], fill=c((160, 130, 255)), outline=OUTLINE, width=LW)
    # Wing spots
    for box, fill in [
        ([160, 290, 340, 470], (255, 214, 90)),
        ([620, 290, 800, 470], (255, 214, 90)),
        ([230, 620, 360, 750], (100, 224, 200)),
        ([600, 620, 730, 750], (100, 224, 200)),
    ]:
        d.ellipse(box, fill=c(fill), outline=OUTLINE, width=LW)
    # Antennae
    d.line([(450, 290), (360, 150)], fill=OUTLINE, width=LW)
    d.line([(510, 290), (600, 150)], fill=OUTLINE, width=LW)
    d.ellipse([330, 120, 390, 180], fill=c((255, 214, 90)), outline=OUTLINE, width=LW)
    d.ellipse([570, 120, 630, 180], fill=c((255, 214, 90)), outline=OUTLINE, width=LW)
    # Body & head
    d.rounded_rectangle([435, 360, 525, 860], radius=45, fill=c((255, 196, 92)), outline=OUTLINE, width=LW)
    for y in (480, 570, 660, 750):
        d.line([(440, y), (520, y)], fill=OUTLINE, width=6)
    d.ellipse([415, 250, 545, 380], fill=c((255, 196, 92)), outline=OUTLINE, width=LW)
    d.ellipse([445, 295, 468, 320], fill=OUTLINE)
    d.ellipse([492, 295, 515, 320], fill=OUTLINE)
    d.arc([455, 320, 505, 355], 0, 180, fill=OUTLINE, width=6)
    # Decorative stars
    for cx, cy in [(160, 140), (800, 140), (140, 940), (820, 940)]:
        d.polygon(_star_points(cx, cy, 48, 22), fill=c((255, 224, 102)), outline=OUTLINE, width=6)


def _draw_whale(d: ImageDraw.ImageDraw, col: bool) -> None:
    c = lambda val: val if col else (255, 255, 255)
    if col:
        d.rectangle([0, 0, W, 680], fill=(214, 242, 255))
        d.rectangle([0, 680, W, H], fill=(104, 196, 245))
    # Waves
    for x in range(-40, W + 80, 160):
        d.arc([x, 650, x + 160, 720], 0, 180, fill=OUTLINE, width=LW)
    # Water spout
    d.ellipse([320, 140, 440, 240], fill=c((130, 222, 255)), outline=OUTLINE, width=LW)
    d.ellipse([460, 120, 580, 220], fill=c((130, 222, 255)), outline=OUTLINE, width=LW)
    d.line([(450, 350), (400, 230)], fill=OUTLINE, width=LW)
    d.line([(460, 350), (510, 210)], fill=OUTLINE, width=LW)
    # Tail
    d.polygon([(700, 590), (880, 440), (860, 580), (770, 650)], fill=c((86, 158, 245)), outline=OUTLINE, width=LW)
    d.polygon([(730, 650), (890, 710), (830, 790), (700, 700)], fill=c((86, 158, 245)), outline=OUTLINE, width=LW)
    # Body
    d.ellipse([120, 350, 760, 820], fill=c((86, 158, 245)), outline=OUTLINE, width=LW)
    # Belly
    d.chord([140, 580, 700, 820], 0, 180, fill=c((205, 236, 255)), outline=OUTLINE, width=LW)
    # Fin
    d.ellipse([430, 640, 590, 760], fill=c((64, 134, 225)), outline=OUTLINE, width=LW)
    # Eye & smile
    d.ellipse([260, 510, 315, 565], fill=OUTLINE)
    d.ellipse([274, 522, 290, 538], fill=(255, 255, 255))
    d.arc([155, 550, 340, 670], 15, 140, fill=OUTLINE, width=LW)
    # Sun
    d.ellipse([740, 90, 870, 220], fill=c((255, 214, 80)), outline=OUTLINE, width=LW)


def _draw_rocket(d: ImageDraw.ImageDraw, col: bool) -> None:
    c = lambda val: val if col else (255, 255, 255)
    if col:
        d.rectangle([0, 0, W, H], fill=(42, 48, 108))
    # Planets & stars
    d.ellipse([90, 140, 240, 290], fill=c((255, 192, 92)), outline=OUTLINE, width=LW)
    d.arc([50, 190, 280, 250], 0, 180, fill=OUTLINE, width=LW)
    for cx, cy in [(790, 180), (830, 460), (150, 640), (790, 880)]:
        d.polygon(_star_points(cx, cy, 46, 20), fill=c((255, 230, 102)), outline=OUTLINE, width=6)
    # Flame
    d.polygon([(400, 820), (480, 1040), (560, 820)], fill=c((255, 120, 60)), outline=OUTLINE, width=LW)
    d.polygon([(435, 820), (480, 960), (525, 820)], fill=c((255, 220, 80)), outline=OUTLINE, width=6)
    # Side fins
    d.polygon([(330, 610), (200, 830), (350, 800)], fill=c((239, 71, 111)), outline=OUTLINE, width=LW)
    d.polygon([(630, 610), (760, 830), (610, 800)], fill=c((239, 71, 111)), outline=OUTLINE, width=LW)
    # Rocket body
    d.ellipse([320, 140, 640, 860], fill=c((245, 247, 252)), outline=OUTLINE, width=LW)
    # Nose cone & base stripe
    d.chord([320, 140, 640, 420], 180, 360, fill=c((239, 71, 111)), outline=OUTLINE, width=LW)
    d.rectangle([375, 760, 585, 830], fill=c((74, 144, 226)), outline=OUTLINE, width=LW)
    # Porthole window
    d.ellipse([395, 380, 565, 550], fill=c((255, 209, 102)), outline=OUTLINE, width=LW)
    d.ellipse([425, 410, 535, 520], fill=c((120, 214, 255)), outline=OUTLINE, width=LW)


def _draw_train(d: ImageDraw.ImageDraw, col: bool) -> None:
    c = lambda val: val if col else (255, 255, 255)
    if col:
        d.rectangle([0, 0, W, 860], fill=(216, 242, 255))
        d.rectangle([0, 860, W, H], fill=(154, 218, 120))
    d.line([(0, 860), (W, 860)], fill=OUTLINE, width=LW)
    # Smoke puffs
    for box in ([180, 210, 300, 320], [280, 140, 420, 260], [400, 100, 560, 230]):
        d.ellipse(box, fill=c((245, 248, 255)), outline=OUTLINE, width=LW)
    # Chimney
    d.rectangle([205, 360, 285, 520], fill=c((70, 130, 220)), outline=OUTLINE, width=LW)
    d.rounded_rectangle([185, 330, 305, 375], radius=14, fill=c((255, 209, 102)), outline=OUTLINE, width=LW)
    # Boiler
    d.rounded_rectangle([160, 500, 560, 760], radius=36, fill=c((239, 71, 111)), outline=OUTLINE, width=LW)
    # Cab
    d.rounded_rectangle([540, 360, 830, 760], radius=24, fill=c((64, 186, 132)), outline=OUTLINE, width=LW)
    d.rounded_rectangle([515, 325, 855, 375], radius=18, fill=c((255, 209, 102)), outline=OUTLINE, width=LW)
    # Window
    d.rounded_rectangle([590, 415, 780, 565], radius=20, fill=c((165, 228, 255)), outline=OUTLINE, width=LW)
    # Cowcatcher
    d.polygon([(160, 670), (70, 770), (160, 770)], fill=c((255, 166, 77)), outline=OUTLINE, width=LW)
    # Wheels
    for cx, r in [(250, 85), (440, 85), (685, 110)]:
        d.ellipse([cx - r, 860 - 2 * r, cx + r, 860], fill=c((255, 209, 102)), outline=OUTLINE, width=LW)
        d.ellipse([cx - r // 2, 860 - r - r // 2, cx + r // 2, 860 - r + r // 2], fill=c((239, 71, 111)), outline=OUTLINE, width=6)


def _draw_teddy(d: ImageDraw.ImageDraw, col: bool) -> None:
    c = lambda val: val if col else (255, 255, 255)
    if col:
        d.rectangle([0, 0, W, H], fill=(255, 245, 232))
    # Ears
    d.ellipse([240, 150, 390, 300], fill=c((194, 134, 86)), outline=OUTLINE, width=LW)
    d.ellipse([275, 185, 355, 265], fill=c((244, 198, 158)), outline=OUTLINE, width=6)
    d.ellipse([570, 150, 720, 300], fill=c((194, 134, 86)), outline=OUTLINE, width=LW)
    d.ellipse([605, 185, 685, 265], fill=c((244, 198, 158)), outline=OUTLINE, width=6)
    # Arms & legs
    d.ellipse([150, 540, 360, 700], fill=c((194, 134, 86)), outline=OUTLINE, width=LW)
    d.ellipse([600, 540, 810, 700], fill=c((194, 134, 86)), outline=OUTLINE, width=LW)
    d.ellipse([210, 790, 420, 990], fill=c((194, 134, 86)), outline=OUTLINE, width=LW)
    d.ellipse([255, 835, 375, 945], fill=c((244, 198, 158)), outline=OUTLINE, width=6)
    d.ellipse([540, 790, 750, 990], fill=c((194, 134, 86)), outline=OUTLINE, width=LW)
    d.ellipse([585, 835, 705, 945], fill=c((244, 198, 158)), outline=OUTLINE, width=6)
    # Body & belly
    d.ellipse([275, 500, 685, 930], fill=c((194, 134, 86)), outline=OUTLINE, width=LW)
    d.ellipse([355, 580, 605, 860], fill=c((244, 198, 158)), outline=OUTLINE, width=LW)
    # Head & snout
    d.ellipse([270, 200, 690, 580], fill=c((194, 134, 86)), outline=OUTLINE, width=LW)
    d.ellipse([395, 390, 565, 520], fill=c((244, 198, 158)), outline=OUTLINE, width=LW)
    # Bowtie
    d.polygon([(380, 535), (480, 575), (380, 615)], fill=c((239, 71, 111)), outline=OUTLINE, width=6)
    d.polygon([(580, 535), (480, 575), (580, 615)], fill=c((239, 71, 111)), outline=OUTLINE, width=6)
    d.ellipse([455, 550, 505, 600], fill=c((255, 209, 102)), outline=OUTLINE, width=6)
    # Face
    d.ellipse([375, 330, 420, 375], fill=OUTLINE)
    d.ellipse([540, 330, 585, 375], fill=OUTLINE)
    d.ellipse([455, 415, 505, 455], fill=OUTLINE)
    d.arc([435, 455, 525, 495], 0, 180, fill=OUTLINE, width=6)


def _draw_castle(d: ImageDraw.ImageDraw, col: bool) -> None:
    c = lambda val: val if col else (255, 255, 255)
    if col:
        d.rectangle([0, 0, W, 920], fill=(198, 228, 255))
        d.rectangle([0, 920, W, H], fill=(138, 212, 118))
    d.line([(0, 920), (W, 920)], fill=OUTLINE, width=LW)
    # Stars & clouds
    for cx, cy in [(140, 160), (820, 170), (480, 110)]:
        d.polygon(_star_points(cx, cy, 42, 18), fill=c((255, 224, 102)), outline=OUTLINE, width=6)
    # Side towers
    d.rectangle([150, 460, 310, 920], fill=c((210, 185, 255)), outline=OUTLINE, width=LW)
    d.rectangle([650, 460, 810, 920], fill=c((210, 185, 255)), outline=OUTLINE, width=LW)
    # Roof cones
    d.polygon([(125, 460), (230, 250), (335, 460)], fill=c((239, 98, 159)), outline=OUTLINE, width=LW)
    d.polygon([(625, 460), (730, 250), (835, 460)], fill=c((239, 98, 159)), outline=OUTLINE, width=LW)
    # Center tower & roof
    d.rectangle([395, 360, 565, 620], fill=c((230, 212, 255)), outline=OUTLINE, width=LW)
    d.polygon([(365, 360), (480, 165), (595, 360)], fill=c((96, 165, 250)), outline=OUTLINE, width=LW)
    # Flags
    for fx, fy in [(230, 250), (480, 165), (730, 250)]:
        d.line([(fx, fy), (fx, fy - 75)], fill=OUTLINE, width=6)
        d.polygon([(fx, fy - 75), (fx + 75, fy - 50), (fx, fy - 25)], fill=c((255, 209, 102)), outline=OUTLINE, width=5)
    # Main keep
    d.rectangle([280, 560, 680, 920], fill=c((242, 232, 255)), outline=OUTLINE, width=LW)
    # Battlements
    for bx in range(280, 660, 80):
        d.rectangle([bx, 515, bx + 55, 565], fill=c((242, 232, 255)), outline=OUTLINE, width=LW)
    # Arch gate
    d.pieslice([395, 690, 565, 860], 180, 360, fill=c((186, 126, 76)), outline=OUTLINE, width=LW)
    d.rectangle([395, 775, 565, 920], fill=c((186, 126, 76)), outline=OUTLINE, width=LW)
    d.line([(480, 695), (480, 920)], fill=OUTLINE, width=6)
    # Tower windows
    for wx, wy in [(200, 560), (450, 420), (700, 560)]:
        d.rounded_rectangle([wx, wy, wx + 60, wy + 100], radius=30, fill=c((255, 224, 118)), outline=OUTLINE, width=6)


def _draw_crown(d: ImageDraw.ImageDraw, col: bool) -> None:
    c = lambda val: val if col else (255, 255, 255)
    if col:
        d.rectangle([0, 0, W, H], fill=(255, 240, 250))
    # Crown body
    pts = [(160, 740), (110, 360), (310, 510), (480, 260), (650, 510), (850, 360), (800, 740)]
    d.polygon(pts, fill=c((255, 209, 82)), outline=OUTLINE, width=LW)
    # Crown base band
    d.rounded_rectangle([150, 710, 810, 830], radius=32, fill=c((255, 180, 52)), outline=OUTLINE, width=LW)
    # Top pearls
    for cx, cy in [(110, 330), (480, 225), (850, 330)]:
        d.ellipse([cx - 38, cy - 38, cx + 38, cy + 38], fill=c((255, 128, 178)), outline=OUTLINE, width=LW)
    # Center gems
    d.polygon([(480, 510), (545, 590), (480, 670), (415, 590)], fill=c((239, 71, 111)), outline=OUTLINE, width=LW)
    d.ellipse([260, 565, 345, 650], fill=c((74, 186, 255)), outline=OUTLINE, width=LW)
    d.ellipse([615, 565, 700, 650], fill=c((74, 186, 255)), outline=OUTLINE, width=LW)
    # Band jewels
    for cx, fill in [(260, (110, 224, 160)), (370, (186, 130, 255)), (480, (239, 71, 111)), (590, (186, 130, 255)), (700, (110, 224, 160))]:
        d.ellipse([cx - 28, 742, cx + 28, 798], fill=c(fill), outline=OUTLINE, width=6)
    # Sparkles
    for cx, cy in [(190, 170), (770, 170), (200, 950), (760, 950)]:
        d.polygon(_star_points(cx, cy, 44, 18), fill=c((255, 226, 102)), outline=OUTLINE, width=6)


def _draw_wizard_hat(d: ImageDraw.ImageDraw, col: bool) -> None:
    c = lambda val: val if col else (255, 255, 255)
    if col:
        d.rectangle([0, 0, W, H], fill=(232, 228, 255))
    # Hat brim
    d.ellipse([90, 710, 870, 930], fill=c((114, 82, 214)), outline=OUTLINE, width=LW)
    # Hat cone
    d.polygon([(230, 780), (470, 160), (730, 780)], fill=c((136, 98, 240)), outline=OUTLINE, width=LW)
    # Band & buckle
    d.polygon([(255, 705), (705, 705), (730, 785), (230, 785)], fill=c((255, 198, 72)), outline=OUTLINE, width=LW)
    d.rounded_rectangle([425, 690, 535, 800], radius=16, fill=c((239, 71, 111)), outline=OUTLINE, width=LW)
    # Stars & moon on hat
    for cx, cy, r in [(480, 420, 56), (390, 590, 42), (575, 575, 42)]:
        d.polygon(_star_points(cx, cy, r, r * 0.45), fill=c((255, 224, 102)), outline=OUTLINE, width=6)
    # Magic wand beside hat
    d.line([(680, 520), (850, 260)], fill=OUTLINE, width=16)
    d.polygon(_star_points(850, 245, 72, 32), fill=c((255, 224, 92)), outline=OUTLINE, width=LW)
    for cx, cy in [(170, 320), (220, 520), (810, 500)]:
        d.polygon(_star_points(cx, cy, 34, 15), fill=c((120, 224, 255)), outline=OUTLINE, width=5)


def _draw_cottage(d: ImageDraw.ImageDraw, col: bool) -> None:
    c = lambda val: val if col else (255, 255, 255)
    if col:
        d.rectangle([0, 0, W, 860], fill=(208, 240, 255))
        d.rectangle([0, 860, W, H], fill=(144, 218, 122))
    d.line([(0, 860), (W, 860)], fill=OUTLINE, width=LW)
    # Sun & cloud
    d.ellipse([740, 90, 870, 220], fill=c((255, 214, 72)), outline=OUTLINE, width=LW)
    for box in ([110, 140, 230, 240], [180, 110, 320, 240], [270, 140, 380, 240]):
        d.ellipse(box, fill=c((255, 255, 255)), outline=OUTLINE, width=LW)
    # Chimney
    d.rectangle([620, 290, 710, 490], fill=c((226, 116, 98)), outline=OUTLINE, width=LW)
    # House wall
    d.rectangle([220, 520, 740, 880], fill=c((255, 238, 186)), outline=OUTLINE, width=LW)
    # Roof
    d.polygon([(160, 535), (480, 260), (800, 535)], fill=c((239, 96, 96)), outline=OUTLINE, width=LW)
    # Door
    d.rounded_rectangle([420, 660, 540, 880], radius=55, fill=c((166, 112, 72)), outline=OUTLINE, width=LW)
    d.ellipse([505, 770, 525, 790], fill=c((255, 214, 82)), outline=OUTLINE, width=5)
    # Windows
    for wx in (270, 590):
        d.rectangle([wx, 600, wx + 100, 710], fill=c((158, 224, 255)), outline=OUTLINE, width=LW)
        d.line([(wx + 50, 600), (wx + 50, 710)], fill=OUTLINE, width=6)
        d.line([(wx, 655), (wx + 100, 655)], fill=OUTLINE, width=6)
    # Stepping stones
    for sy, sw in [(915, 110), (980, 140), (1045, 170)]:
        d.ellipse([480 - sw // 2, sy, 480 + sw // 2, sy + 48], fill=c((210, 206, 198)), outline=OUTLINE, width=6)
    # Tree
    d.rectangle([85, 670, 145, 880], fill=c((166, 112, 72)), outline=OUTLINE, width=LW)
    d.ellipse([30, 470, 200, 700], fill=c((102, 198, 112)), outline=OUTLINE, width=LW)


def _draw_garden(d: ImageDraw.ImageDraw, col: bool) -> None:
    c = lambda val: val if col else (255, 255, 255)
    if col:
        d.rectangle([0, 0, W, 840], fill=(214, 244, 255))
        d.rectangle([0, 840, W, H], fill=(142, 218, 118))
    d.line([(0, 840), (W, 840)], fill=OUTLINE, width=LW)
    # Big smiling sun
    d.ellipse([360, 80, 600, 320], fill=c((255, 216, 78)), outline=OUTLINE, width=LW)
    d.ellipse([435, 165, 458, 190], fill=OUTLINE)
    d.ellipse([502, 165, 525, 190], fill=OUTLINE)
    d.arc([440, 205, 520, 255], 0, 180, fill=OUTLINE, width=6)
    # Three giant flowers
    flowers = [
        (210, 560, (255, 120, 168), (255, 214, 82)),
        (480, 480, (166, 130, 255), (255, 214, 82)),
        (750, 560, (255, 158, 78), (255, 224, 92)),
    ]
    for fx, fy, pcol, ccol in flowers:
        d.rectangle([fx - 14, fy + 60, fx + 14, 860], fill=c((88, 190, 96)), outline=OUTLINE, width=LW)
        d.ellipse([fx - 95, fy + 160, fx - 10, fy + 220], fill=c((110, 208, 114)), outline=OUTLINE, width=LW)
        d.ellipse([fx + 10, fy + 140, fx + 95, fy + 200], fill=c((110, 208, 114)), outline=OUTLINE, width=LW)
        for i in range(6):
            ang = i * math.pi / 3
            px = fx + math.cos(ang) * 78
            py = fy + math.sin(ang) * 78
            d.ellipse([px - 52, py - 52, px + 52, py + 52], fill=c(pcol), outline=OUTLINE, width=LW)
        d.ellipse([fx - 58, fy - 58, fx + 58, fy + 58], fill=c(ccol), outline=OUTLINE, width=LW)


def _draw_rainbow(d: ImageDraw.ImageDraw, col: bool) -> None:
    c = lambda val: val if col else (255, 255, 255)
    if col:
        d.rectangle([0, 0, W, H], fill=(214, 242, 255))
    bands = [
        (410, (244, 92, 92)),
        (350, (255, 164, 72)),
        (290, (255, 224, 92)),
        (230, (112, 214, 128)),
        (170, (96, 178, 255)),
        (110, (176, 126, 255)),
    ]
    cy = 720
    for r, bcol in bands:
        d.pieslice([480 - r, cy - r, 480 + r, cy + r], 180, 360, fill=c(bcol), outline=OUTLINE, width=LW)
    d.pieslice([480 - 60, cy - 60, 480 + 60, cy + 60], 180, 360, fill=c((214, 242, 255)), outline=OUTLINE, width=LW)
    # Fluffy clouds at both ends
    for base_x in (170, 790):
        for dx, dy, r in [(-80, 0, 75), (0, -35, 90), (80, 0, 75), (0, 25, 80)]:
            d.ellipse([base_x + dx - r, cy + dy - r, base_x + dx + r, cy + dy + r], fill=c((255, 255, 255)), outline=OUTLINE, width=LW)
    # Stars & hearts
    for cx, cy2 in [(160, 200), (480, 140), (800, 200), (480, 930)]:
        d.polygon(_star_points(cx, cy2, 48, 22), fill=c((255, 224, 96)), outline=OUTLINE, width=6)


BOOKS: List[dict] = [
    {
        "id": "animals-friends",
        "title": "Animals & Friends",
        "color": "#FF8C42",
        "emoji": "🐱",
        "cover_fn": _draw_cat,
        "pages": [
            ("Happy Cat", _draw_cat),
            ("Butterfly", _draw_butterfly),
            ("Smiling Whale", _draw_whale),
        ],
    },
    {
        "id": "toys-vehicles",
        "title": "Toys & Vehicles",
        "color": "#3B82F6",
        "emoji": "🚀",
        "cover_fn": _draw_rocket,
        "pages": [
            ("Space Rocket", _draw_rocket),
            ("Happy Train", _draw_train),
            ("Teddy Bear", _draw_teddy),
        ],
    },
    {
        "id": "magic-castles",
        "title": "Magic & Castles",
        "color": "#9333EA",
        "emoji": "🏰",
        "cover_fn": _draw_castle,
        "pages": [
            ("Magic Castle", _draw_castle),
            ("Royal Crown", _draw_crown),
            ("Wizard Hat", _draw_wizard_hat),
        ],
    },
    {
        "id": "nature-villages",
        "title": "Nature & Villages",
        "color": "#10B981",
        "emoji": "🏡",
        "cover_fn": _draw_cottage,
        "pages": [
            ("Cosy Cottage", _draw_cottage),
            ("Sunny Garden", _draw_garden),
            ("Happy Rainbow", _draw_rainbow),
        ],
    },
]


def seed_if_empty(force: bool = False) -> int:
    cat = load_catalog()
    if cat.get("pages") and not force:
        return 0

    added = 0
    for book in BOOKS:
        cover_img, cover_draw = _new_canvas()
        book["cover_fn"](cover_draw, True)
        cover_url, cover_sha = process_colour_image(_to_png(cover_img), kind="cover")
        upsert_book(
            book_id=book["id"],
            title=book["title"],
            color=book["color"],
            cover_url=cover_url,
            cover_sha256=cover_sha,
            emoji=book["emoji"],
        )

        for title, fn in book["pages"]:
            line_img, line_draw = _new_canvas()
            fn(line_draw, False)
            ref_img, ref_draw = _new_canvas()
            fn(ref_draw, True)

            assets = process_line_art_bytes(_to_png(line_img), reference_bytes=_to_png(ref_img))
            add_page(book_id=book["id"], title=title, assets=assets, age_band="3-7")
            added += 1

    return added


if __name__ == "__main__":
    count = seed_if_empty(force=True)
    print(f"Seeded {count} original starter colouring pages across {len(BOOKS)} books.")
