"""
SnugPaint Clean Vector SVG Storybook Library
Generates 8 distinct categories x 3 completely unique hand-crafted smooth-Bezier SVG drawings
(24 unique drawings total — ZERO repetitive clones, ZERO broken lines, crisp closed outlines).
Each drawing includes both a clean black-on-transparent line-art PNG and a full-colour Peek preview.
"""
from datetime import datetime, timezone
from typing import Dict, List, Tuple

import pymupdf

from app.catalog import save_catalog
from app.config import ASSETS_DIR
from app.processor import process_colour_image, process_line_art_bytes

STROKE = 'stroke="#161616" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"'
STROKE_SM = 'stroke="#161616" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round"'


def _f(col: bool, hex_col: str) -> str:
    return hex_col if col else "#FFFFFF"


def _wrap(body: str, bg: str, col: bool) -> str:
    bg_fill = bg if col else "#FFFFFF"
    return (
        f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 960">'
        f'<rect width="800" height="960" fill="{bg_fill}"/>'
        f'{body}'
        f'<rect x="18" y="18" width="764" height="924" rx="18" fill="none" stroke="#161616" stroke-width="6"/>'
        f'</svg>'
    )


def _render_svg_png(svg_str: str) -> bytes:
    doc = pymupdf.open(stream=svg_str.encode("utf-8"), filetype="svg")
    try:
        pix = doc[0].get_pixmap(matrix=pymupdf.Matrix(1.2, 1.2), alpha=False)
        return pix.tobytes("png")
    finally:
        doc.close()


# ==================== 1. PUPPIES ====================
def svg_puppy_bone(col: bool) -> str:
    f = lambda c: _f(col, c)
    return _wrap(f'''
      <path d="M18 680 Q400 620 782 680 L782 942 L18 942 Z" fill="{f('#A7E9AF')}" {STROKE}/>
      <circle cx="670" cy="125" r="58" fill="{f('#FFE066')}" {STROKE}/>
      <path d="M110 155 Q130 110 175 120 Q205 90 250 115 Q290 110 295 155 Q315 185 275 195 L125 195 Q88 185 110 155 Z" fill="#FFFFFF" {STROKE}/>
      <!-- Wagging tail -->
      <path d="M565 570 Q670 500 650 400 Q605 445 595 515 Q580 545 540 555 Z" fill="{f('#E5A869')}" {STROKE}/>
      <!-- Back body & hind leg -->
      <ellipse cx="440" cy="590" rx="175" ry="125" fill="{f('#E5A869')}" {STROKE}/>
      <ellipse cx="565" cy="675" rx="68" ry="44" fill="{f('#F3C892')}" {STROKE}/>
      <!-- Fluffy chest -->
      <ellipse cx="365" cy="610" rx="100" ry="95" fill="{f('#FFF3E0')}" {STROKE}/>
      <!-- Collar -->
      <path d="M275 495 Q380 545 485 495 L475 535 Q380 580 285 535 Z" fill="{f('#EF4444')}" {STROKE}/>
      <circle cx="380" cy="558" r="22" fill="{f('#FACC15')}" {STROKE}/>
      <!-- Floppy ears -->
      <path d="M250 285 Q145 310 140 435 Q145 490 205 475 Q260 450 270 365 Z" fill="{f('#C68642')}" {STROKE}/>
      <path d="M510 285 Q615 310 620 435 Q615 490 555 475 Q500 450 490 365 Z" fill="{f('#C68642')}" {STROKE}/>
      <!-- Head -->
      <ellipse cx="380" cy="365" rx="145" ry="132" fill="{f('#E5A869')}" {STROKE}/>
      <!-- Snout & happy tongue -->
      <ellipse cx="380" cy="420" rx="68" ry="48" fill="{f('#FFF3E0')}" {STROKE}/>
      <path d="M352 442 Q380 505 408 442 Z" fill="{f('#FB7185')}" {STROKE}/>
      <ellipse cx="380" cy="402" rx="28" ry="20" fill="#161616"/>
      <ellipse cx="372" cy="396" rx="7" ry="4" fill="#FFFFFF"/>
      <path d="M338 430 Q359 452 380 432 Q401 452 422 430" fill="none" {STROKE}/>
      <!-- Big sparkly eyes -->
      <circle cx="322" cy="340" r="28" fill="#FFFFFF" {STROKE}/>
      <circle cx="438" cy="340" r="28" fill="#FFFFFF" {STROKE}/>
      <circle cx="326" cy="342" r="18" fill="#161616"/>
      <circle cx="434" cy="342" r="18" fill="#161616"/>
      <circle cx="332" cy="334" r="6" fill="#FFFFFF"/>
      <circle cx="440" cy="334" r="6" fill="#FFFFFF"/>
      <!-- Big dog bone -->
      <path d="M190 735 C150 700 110 745 145 785 C110 825 155 865 195 825 L505 825 C545 865 590 825 555 785 C590 745 550 700 510 735 Z" fill="{f('#FEF3C7')}" {STROKE}/>
      <!-- Front paws resting on bone -->
      <ellipse cx="275" cy="725" rx="56" ry="40" fill="{f('#F3C892')}" {STROKE}/>
      <ellipse cx="455" cy="725" rx="56" ry="40" fill="{f('#F3C892')}" {STROKE}/>
    ''', "#DCFCE7", col)


def svg_puppy_bath(col: bool) -> str:
    f = lambda c: _f(col, c)
    return _wrap(f'''
      <!-- Splash puddle -->
      <path d="M90 815 Q200 770 400 785 Q600 770 710 815 Q730 870 590 875 Q420 895 220 875 Q70 865 90 815 Z" fill="{f('#BAE6FD')}" {STROKE}/>
      <!-- Floating bubbles -->
      <circle cx="150" cy="240" r="42" fill="{f('#E0F2FE')}" {STROKE}/>
      <circle cx="195" cy="155" r="24" fill="{f('#E0F2FE')}" {STROKE}/>
      <circle cx="655" cy="215" r="48" fill="{f('#E0F2FE')}" {STROKE}/>
      <circle cx="600" cy="135" r="26" fill="{f('#E0F2FE')}" {STROKE}/>
      <circle cx="685" cy="335" r="30" fill="{f('#E0F2FE')}" {STROKE}/>
      <!-- Puppy ears & head -->
      <path d="M270 290 Q175 320 185 430 Q205 470 265 445 Z" fill="{f('#D99B66')}" {STROKE}/>
      <path d="M530 290 Q625 320 615 430 Q595 470 535 445 Z" fill="{f('#D99B66')}" {STROKE}/>
      <ellipse cx="400" cy="375" rx="135" ry="125" fill="{f('#F3C892')}" {STROKE}/>
      <!-- Foam bubble hat on head -->
      <circle cx="340" cy="245" r="42" fill="{f('#FFFFFF')}" {STROKE}/>
      <circle cx="400" cy="225" r="52" fill="{f('#FFFFFF')}" {STROKE}/>
      <circle cx="460" cy="245" r="42" fill="{f('#FFFFFF')}" {STROKE}/>
      <circle cx="372" cy="255" r="32" fill="{f('#FFFFFF')}" {STROKE}/>
      <circle cx="430" cy="255" r="32" fill="{f('#FFFFFF')}" {STROKE}/>
      <!-- Eyes & nose -->
      <circle cx="345" cy="355" r="24" fill="#FFFFFF" {STROKE}/>
      <circle cx="455" cy="355" r="24" fill="#FFFFFF" {STROKE}/>
      <circle cx="348" cy="356" r="15" fill="#161616"/>
      <circle cx="452" cy="356" r="15" fill="#161616"/>
      <circle cx="353" cy="349" r="5" fill="#FFFFFF"/>
      <circle cx="457" cy="349" r="5" fill="#FFFFFF"/>
      <ellipse cx="400" cy="402" rx="22" ry="16" fill="#161616"/>
      <path d="M368 426 Q384 446 400 428 Q416 446 432 426" fill="none" {STROKE}/>
      <!-- Bathtub -->
      <path d="M155 545 L645 545 L590 805 L210 805 Z" fill="{f('#F472B6')}" {STROKE}/>
      <rect x="135" y="515" width="530" height="44" rx="22" fill="{f('#F9A8D4')}" {STROKE}/>
      <!-- Tub soap bubbles -->
      <circle cx="220" cy="510" r="44" fill="#FFFFFF" {STROKE}/>
      <circle cx="290" cy="495" r="48" fill="#FFFFFF" {STROKE}/>
      <circle cx="510" cy="495" r="48" fill="#FFFFFF" {STROKE}/>
      <circle cx="580" cy="510" r="44" fill="#FFFFFF" {STROKE}/>
      <!-- Paws over rim -->
      <ellipse cx="348" cy="530" rx="44" ry="34" fill="{f('#F3C892')}" {STROKE}/>
      <ellipse cx="452" cy="530" rx="44" ry="34" fill="{f('#F3C892')}" {STROKE}/>
      <!-- Rubber ducky -->
      <ellipse cx="625" cy="800" rx="72" ry="48" fill="{f('#FACC15')}" {STROKE}/>
      <circle cx="585" cy="730" r="42" fill="{f('#FACC15')}" {STROKE}/>
      <path d="M545 730 L505 742 L545 755 Z" fill="{f('#F97316')}" {STROKE}/>
      <circle cx="575" cy="722" r="9" fill="#161616"/>
      <path d="M605 795 Q650 775 670 810 Q635 830 605 795 Z" fill="{f('#FDE047')}" {STROKE_SM}/>
    ''', "#F0F9FF", col)


def svg_puppy_basket(col: bool) -> str:
    f = lambda c: _f(col, c)
    return _wrap(f'''
      <!-- Floating hearts -->
      <path d="M235 200 C235 175 200 175 200 200 C200 225 235 248 235 248 C235 248 270 225 270 200 C270 175 235 175 235 200 Z" fill="{f('#FDA4AF')}" {STROKE_SM}/>
      <path d="M575 180 C575 155 540 155 540 180 C540 205 575 228 575 228 C575 228 610 205 610 180 C610 155 575 155 575 180 Z" fill="{f('#FDA4AF')}" {STROKE_SM}/>
      <!-- Basket Handle -->
      <path d="M135 535 C135 120 665 120 665 535 L625 535 C625 175 175 175 175 535 Z" fill="{f('#D97706')}" {STROKE}/>
      <!-- Blanket inside -->
      <path d="M130 545 Q400 475 670 545 L640 615 L160 615 Z" fill="{f('#A5B4FC')}" {STROKE}/>
      <!-- Sleepy Puppy Head & Ears -->
      <path d="M275 385 Q185 415 205 520 Q255 535 290 480 Z" fill="{f('#C68642')}" {STROKE}/>
      <path d="M525 385 Q615 415 595 520 Q545 535 510 480 Z" fill="{f('#C68642')}" {STROKE}/>
      <ellipse cx="400" cy="455" rx="140" ry="118" fill="{f('#F3C892')}" {STROKE}/>
      <!-- Cute closed sleeping eyes -->
      <path d="M320 445 Q348 470 375 445" fill="none" {STROKE}/>
      <path d="M425 445 Q452 470 480 445" fill="none" {STROKE}/>
      <ellipse cx="400" cy="488" rx="22" ry="15" fill="#161616"/>
      <path d="M372 512 Q400 532 428 512" fill="none" {STROKE}/>
      <!-- Paws tucked on basket rim -->
      <ellipse cx="320" cy="560" rx="52" ry="34" fill="{f('#F3C892')}" {STROKE}/>
      <ellipse cx="480" cy="560" rx="52" ry="34" fill="{f('#F3C892')}" {STROKE}/>
      <!-- Woven Basket Base -->
      <path d="M115 565 L685 565 L615 835 Q400 875 185 835 Z" fill="{f('#F59E0B')}" {STROKE}/>
      <line x1="138" y1="645" x2="662" y2="645" {STROKE}/>
      <line x1="158" y1="725" x2="642" y2="725" {STROKE}/>
      <line x1="178" y1="795" x2="622" y2="795" {STROKE}/>
      <line x1="280" y1="565" x2="305" y2="850" {STROKE_SM}/>
      <line x1="400" y1="565" x2="400" y2="858" {STROKE_SM}/>
      <line x1="520" y1="565" x2="495" y2="850" {STROKE_SM}/>
    ''', "#FFF1F2", col)


# ==================== 2. KITTENS ====================
def svg_kitten_yarn(col: bool) -> str:
    f = lambda c: _f(col, c)
    return _wrap(f'''
      <path d="M18 710 Q400 665 782 710 L782 942 L18 942 Z" fill="{f('#FDE68A')}" {STROKE}/>
      <!-- Curled tail -->
      <path d="M510 660 Q660 645 660 515 Q660 445 605 455 Q570 465 595 505 Q615 535 585 590 Q555 620 495 620 Z" fill="{f('#FB923C')}" {STROKE}/>
      <!-- Kitten body & belly -->
      <ellipse cx="410" cy="635" rx="145" ry="155" fill="{f('#FB923C')}" {STROKE}/>
      <ellipse cx="410" cy="655" rx="86" ry="110" fill="{f('#FFEDD5')}" {STROKE}/>
      <!-- Ears -->
      <polygon points="270,350 285,175 385,275" fill="{f('#FB923C')}" {STROKE}/>
      <polygon points="295,325 302,220 362,282" fill="{f('#F9A8D4')}" {STROKE_SM}/>
      <polygon points="550,350 535,175 435,275" fill="{f('#FB923C')}" {STROKE}/>
      <polygon points="525,325 518,220 458,282" fill="{f('#F9A8D4')}" {STROKE_SM}/>
      <!-- Head -->
      <ellipse cx="410" cy="385" rx="148" ry="130" fill="{f('#FB923C')}" {STROKE}/>
      <!-- Bowtie -->
      <polygon points="340,490 410,520 340,550" fill="{f('#EC4899')}" {STROKE}/>
      <polygon points="480,490 410,520 480,550" fill="{f('#EC4899')}" {STROKE}/>
      <circle cx="410" cy="520" r="20" fill="{f('#FACC15')}" {STROKE}/>
      <!-- Face -->
      <circle cx="352" cy="365" r="26" fill="#FFFFFF" {STROKE}/>
      <circle cx="468" cy="365" r="26" fill="#FFFFFF" {STROKE}/>
      <circle cx="356" cy="366" r="16" fill="#161616"/>
      <circle cx="464" cy="366" r="16" fill="#161616"/>
      <circle cx="362" cy="358" r="5" fill="#FFFFFF"/>
      <circle cx="470" cy="358" r="5" fill="#FFFFFF"/>
      <polygon points="394,405 426,405 410,428" fill="{f('#F472B6')}" {STROKE_SM}/>
      <path d="M372 440 Q391 460 410 438 Q429 460 448 440" fill="none" {STROKE}/>
      <line x1="215" y1="390" x2="300" y2="405" {STROKE_SM}/>
      <line x1="215" y1="425" x2="300" y2="425" {STROKE_SM}/>
      <line x1="520" y1="405" x2="605" y2="390" {STROKE_SM}/>
      <line x1="520" y1="425" x2="605" y2="425" {STROKE_SM}/>
      <!-- Paws -->
      <ellipse cx="335" cy="775" rx="52" ry="34" fill="{f('#FFEDD5')}" {STROKE}/>
      <ellipse cx="485" cy="775" rx="52" ry="34" fill="{f('#FFEDD5')}" {STROKE}/>
      <!-- Big yarn ball -->
      <circle cx="195" cy="755" r="78" fill="{f('#38BDF8')}" {STROKE}/>
      <path d="M135 725 Q195 755 255 715" fill="none" {STROKE_SM}/>
      <path d="M130 775 Q195 795 262 760" fill="none" {STROKE_SM}/>
      <path d="M175 680 Q215 745 185 830" fill="none" {STROKE_SM}/>
    ''', "#FFF7ED", col)


def svg_kitten_butterfly(col: bool) -> str:
    f = lambda c: _f(col, c)
    return _wrap(f'''
      <path d="M18 685 Q400 635 782 685 L782 942 L18 942 Z" fill="{f('#86EFAC')}" {STROKE}/>
      <!-- Big Friendly Butterfly -->
      <ellipse cx="185" cy="240" rx="68" ry="52" fill="{f('#F472B6')}" {STROKE}/>
      <ellipse cx="295" cy="240" rx="68" ry="52" fill="{f('#F472B6')}" {STROKE}/>
      <ellipse cx="198" cy="312" rx="52" ry="42" fill="{f('#A855F7')}" {STROKE}/>
      <ellipse cx="282" cy="312" rx="52" ry="42" fill="{f('#A855F7')}" {STROKE}/>
      <rect x="228" y="210" width="24" height="130" rx="12" fill="{f('#FACC15')}" {STROKE}/>
      <path d="M235 210 Q215 165 195 160" fill="none" {STROKE_SM}/>
      <path d="M245 210 Q265 165 285 160" fill="none" {STROKE_SM}/>
      <!-- Kitten reaching paw up -->
      <ellipse cx="505" cy="640" rx="135" ry="145" fill="{f('#CBD5E1')}" {STROKE}/>
      <ellipse cx="470" cy="655" rx="75" ry="95" fill="#FFFFFF" {STROKE}/>
      <path d="M395 570 Q315 510 295 450 Q335 425 365 465 Q410 510 435 545 Z" fill="{f('#CBD5E1')}" {STROKE}/>
      <!-- Ears & Head -->
      <polygon points="385,370 400,220 490,310" fill="{f('#CBD5E1')}" {STROKE}/>
      <polygon points="625,370 610,220 520,310" fill="{f('#CBD5E1')}" {STROKE}/>
      <ellipse cx="505" cy="405" rx="132" ry="118" fill="{f('#CBD5E1')}" {STROKE}/>
      <circle cx="455" cy="390" r="24" fill="#FFFFFF" {STROKE}/>
      <circle cx="555" cy="390" r="24" fill="#FFFFFF" {STROKE}/>
      <circle cx="450" cy="386" r="14" fill="#161616"/>
      <circle cx="550" cy="386" r="14" fill="#161616"/>
      <polygon points="492,425 518,425 505,442" fill="{f('#F472B6')}" {STROKE_SM}/>
      <path d="M475 452 Q505 478 535 452" fill="none" {STROKE}/>
      <!-- Meadow flowers -->
      <circle cx="155" cy="765" r="28" fill="{f('#FACC15')}" {STROKE}/>
      <circle cx="122" cy="740" r="22" fill="{f('#FFFFFF')}" {STROKE_SM}/>
      <circle cx="188" cy="740" r="22" fill="{f('#FFFFFF')}" {STROKE_SM}/>
      <circle cx="122" cy="790" r="22" fill="{f('#FFFFFF')}" {STROKE_SM}/>
      <circle cx="188" cy="790" r="22" fill="{f('#FFFFFF')}" {STROKE_SM}/>
      <circle cx="155" cy="765" r="22" fill="{f('#FACC15')}" {STROKE_SM}/>
    ''', "#E0F2FE", col)


def svg_kitten_teacup(col: bool) -> str:
    f = lambda c: _f(col, c)
    return _wrap(f'''
      <!-- Saucer -->
      <ellipse cx="400" cy="800" rx="275" ry="58" fill="{f('#FDE047')}" {STROKE}/>
      <!-- Cup handle -->
      <path d="M600 545 C715 545 715 715 585 715 L575 670 C655 670 655 590 595 590 Z" fill="{f('#F472B6')}" {STROKE}/>
      <!-- Kitten ears & head peeking out -->
      <polygon points="270,350 285,180 385,275" fill="{f('#FDE68A')}" {STROKE}/>
      <polygon points="530,350 515,180 415,275" fill="{f('#FDE68A')}" {STROKE}/>
      <ellipse cx="400" cy="395" rx="145" ry="125" fill="{f('#FDE68A')}" {STROKE}/>
      <circle cx="345" cy="380" r="25" fill="#FFFFFF" {STROKE}/>
      <circle cx="455" cy="380" r="25" fill="#FFFFFF" {STROKE}/>
      <circle cx="348" cy="382" r="15" fill="#161616"/>
      <circle cx="452" cy="382" r="15" fill="#161616"/>
      <polygon points="388,418 412,418 400,435" fill="{f('#FB7185')}" {STROKE_SM}/>
      <path d="M368 446 Q400 472 432 446" fill="none" {STROKE}/>
      <!-- Teacup body -->
      <path d="M185 495 L615 495 C610 715 520 795 400 795 C280 795 190 715 185 495 Z" fill="{f('#F472B6')}" {STROKE}/>
      <!-- Polka dots on teacup -->
      <circle cx="290" cy="600" r="32" fill="{f('#FFFFFF')}" {STROKE_SM}/>
      <circle cx="400" cy="655" r="36" fill="{f('#FFFFFF')}" {STROKE_SM}/>
      <circle cx="510" cy="600" r="32" fill="{f('#FFFFFF')}" {STROKE_SM}/>
      <!-- Little paws over rim -->
      <ellipse cx="330" cy="500" rx="46" ry="30" fill="{f('#FEF3C7')}" {STROKE}/>
      <ellipse cx="470" cy="500" rx="46" ry="30" fill="{f('#FEF3C7')}" {STROKE}/>
    ''', "#FDF2F8", col)


# ==================== 3. DINOSAURS ====================
def svg_dino_bronto(col: bool) -> str:
    f = lambda c: _f(col, c)
    return _wrap(f'''
      <path d="M18 710 Q400 660 782 710 L782 942 L18 942 Z" fill="{f('#86EFAC')}" {STROKE}/>
      <circle cx="675" cy="130" r="56" fill="{f('#FDE047')}" {STROKE}/>
      <!-- Palm tree on right -->
      <rect x="640" y="340" width="44" height="365" rx="16" fill="{f('#B45309')}" {STROKE}/>
      <ellipse cx="585" cy="320" rx="85" ry="36" fill="{f('#22C55E')}" {STROKE}/>
      <ellipse cx="715" cy="315" rx="75" ry="34" fill="{f('#22C55E')}" {STROKE}/>
      <ellipse cx="660" cy="275" rx="58" ry="42" fill="{f('#4ADE80')}" {STROKE}/>
      <!-- Tail -->
      <path d="M230 610 Q95 660 75 735 Q165 735 270 695 Z" fill="{f('#4ADE80')}" {STROKE}/>
      <!-- Legs -->
      <rect x="265" y="655" width="76" height="145" rx="28" fill="{f('#4ADE80')}" {STROKE}/>
      <rect x="435" y="655" width="76" height="145" rx="28" fill="{f('#4ADE80')}" {STROKE}/>
      <!-- Body & belly -->
      <ellipse cx="390" cy="590" rx="165" ry="120" fill="{f('#4ADE80')}" {STROKE}/>
      <ellipse cx="420" cy="615" rx="100" ry="75" fill="{f('#FEF08A')}" {STROKE}/>
      <!-- Long neck & smiling head -->
      <path d="M445 505 C455 360 470 250 515 245 C565 240 560 365 535 525 Z" fill="{f('#4ADE80')}" {STROKE}/>
      <ellipse cx="520" cy="255" rx="88" ry="66" fill="{f('#4ADE80')}" {STROKE}/>
      <circle cx="545" cy="242" r="20" fill="#FFFFFF" {STROKE}/>
      <circle cx="550" cy="242" r="11" fill="#161616"/>
      <path d="M510 282 Q550 302 588 278" fill="none" {STROKE}/>
      <!-- Dino spots -->
      <circle cx="315" cy="555" r="26" fill="{f('#F97316')}" {STROKE_SM}/>
      <circle cx="365" cy="515" r="20" fill="{f('#F97316')}" {STROKE_SM}/>
      <circle cx="285" cy="615" r="18" fill="{f('#F97316')}" {STROKE_SM}/>
    ''', "#E0F2FE", col)


def svg_dino_triceratops(col: bool) -> str:
    f = lambda c: _f(col, c)
    return _wrap(f'''
      <path d="M18 715 L782 715 L782 942 L18 942 Z" fill="{f('#A7F3D0')}" {STROKE}/>
      <!-- Friendly volcano in back -->
      <polygon points="520,715 625,405 745,715" fill="{f('#A8A29E')}" {STROKE}/>
      <path d="M600 475 Q625 450 655 475 L640 405 L615 405 Z" fill="{f('#F97316')}" {STROKE_SM}/>
      <!-- Body & legs -->
      <rect x="210" y="645" width="74" height="125" rx="24" fill="{f('#60A5FA')}" {STROKE}/>
      <rect x="375" y="645" width="74" height="125" rx="24" fill="{f('#60A5FA')}" {STROKE}/>
      <ellipse cx="335" cy="585" rx="160" ry="110" fill="{f('#60A5FA')}" {STROKE}/>
      <!-- Frill -->
      <ellipse cx="455" cy="455" rx="115" ry="125" fill="{f('#38BDF8')}" {STROKE}/>
      <!-- Head & horns -->
      <polygon points="485,380 575,320 530,425" fill="{f('#FEF08A')}" {STROKE}/>
      <polygon points="545,455 615,435 565,495" fill="{f('#FEF08A')}" {STROKE}/>
      <ellipse cx="495" cy="495" rx="105" ry="82" fill="{f('#60A5FA')}" {STROKE}/>
      <circle cx="515" cy="472" r="20" fill="#FFFFFF" {STROKE}/>
      <circle cx="520" cy="472" r="11" fill="#161616"/>
      <path d="M485 525 Q535 550 580 520" fill="none" {STROKE}/>
      <!-- Beach ball -->
      <circle cx="165" cy="795" r="76" fill="{f('#F472B6')}" {STROKE}/>
      <path d="M165 719 Q205 795 165 871" fill="none" {STROKE_SM}/>
      <path d="M165 719 Q125 795 165 871" fill="none" {STROKE_SM}/>
    ''', "#FEF3C7", col)


def svg_dino_egg(col: bool) -> str:
    f = lambda c: _f(col, c)
    return _wrap(f'''
      <path d="M18 730 Q400 680 782 730 L782 942 L18 942 Z" fill="{f('#BBF7D0')}" {STROKE}/>
      <!-- Baby dino head popping out -->
      <ellipse cx="400" cy="390" rx="130" ry="118" fill="{f('#A78BFA')}" {STROKE}/>
      <polygon points="355,280 380,225 405,275" fill="{f('#FACC15')}" {STROKE}/>
      <polygon points="405,275 435,225 455,285" fill="{f('#FACC15')}" {STROKE}/>
      <circle cx="350" cy="375" r="24" fill="#FFFFFF" {STROKE}/>
      <circle cx="450" cy="375" r="24" fill="#FFFFFF" {STROKE}/>
      <circle cx="354" cy="376" r="14" fill="#161616"/>
      <circle cx="446" cy="376" r="14" fill="#161616"/>
      <path d="M355 430 Q400 465 445 430" fill="none" {STROKE}/>
      <!-- Cracked eggshell bottom -->
      <path d="M195 520 L265 575 L335 510 L400 575 L465 510 L535 575 L605 520 C620 715 530 825 400 825 C270 825 180 715 195 520 Z" fill="{f('#FEF3C7')}" {STROKE}/>
      <circle cx="300" cy="680" r="34" fill="{f('#FB7185')}" {STROKE_SM}/>
      <circle cx="485" cy="665" r="28" fill="{f('#38BDF8')}" {STROKE_SM}/>
      <circle cx="410" cy="755" r="26" fill="{f('#4ADE80')}" {STROKE_SM}/>
    ''', "#EEF2FF", col)


# ==================== 4. OCEAN FRIENDS ====================
def svg_ocean_whale(col: bool) -> str:
    f = lambda c: _f(col, c)
    return _wrap(f'''
      <circle cx="675" cy="120" r="56" fill="{f('#FDE047')}" {STROKE}/>
      <!-- Water spout -->
      <path d="M375 385 Q365 260 295 225" fill="none" {STROKE}/>
      <path d="M395 385 Q405 260 475 225" fill="none" {STROKE}/>
      <ellipse cx="275" cy="210" rx="44" ry="26" fill="{f('#7DD3FC')}" {STROKE}/>
      <ellipse cx="495" cy="210" rx="44" ry="26" fill="{f('#7DD3FC')}" {STROKE}/>
      <!-- Whale tail & body -->
      <path d="M570 545 Q700 445 715 535 Q680 585 620 595 Q705 625 690 695 Q610 690 555 620 Z" fill="{f('#3B82F6')}" {STROKE}/>
      <ellipse cx="375" cy="545" rx="230" ry="158" fill="{f('#3B82F6')}" {STROKE}/>
      <path d="M165 595 Q375 640 570 595 Q495 705 375 703 Q235 703 165 595 Z" fill="{f('#DBEAFE')}" {STROKE}/>
      <circle cx="260" cy="510" r="24" fill="#FFFFFF" {STROKE}/>
      <circle cx="256" cy="512" r="14" fill="#161616"/>
      <path d="M175 565 Q245 615 320 575" fill="none" {STROKE}/>
      <!-- Ocean waves -->
      <path d="M18 680 Q115 635 210 680 Q305 635 400 680 Q495 635 590 680 Q685 635 782 680 L782 942 L18 942 Z" fill="{f('#38BDF8')}" {STROKE}/>
    ''', "#E0F2FE", col)


def svg_ocean_turtle(col: bool) -> str:
    f = lambda c: _f(col, c)
    return _wrap(f'''
      <!-- Bubbles -->
      <circle cx="155" cy="185" r="34" fill="{f('#E0F2FE')}" {STROKE}/>
      <circle cx="215" cy="125" r="22" fill="{f('#E0F2FE')}" {STROKE}/>
      <circle cx="645" cy="205" r="40" fill="{f('#E0F2FE')}" {STROKE}/>
      <!-- Flippers -->
      <ellipse cx="220" cy="455" rx="95" ry="48" fill="{f('#4ADE80')}" {STROKE}/>
      <ellipse cx="580" cy="455" rx="95" ry="48" fill="{f('#4ADE80')}" {STROKE}/>
      <ellipse cx="265" cy="685" rx="75" ry="42" fill="{f('#4ADE80')}" {STROKE}/>
      <ellipse cx="535" cy="685" rx="75" ry="42" fill="{f('#4ADE80')}" {STROKE}/>
      <!-- Head -->
      <circle cx="400" cy="285" r="88" fill="{f('#4ADE80')}" {STROKE}/>
      <circle cx="368" cy="272" r="20" fill="#FFFFFF" {STROKE}/>
      <circle cx="432" cy="272" r="20" fill="#FFFFFF" {STROKE}/>
      <circle cx="368" cy="272" r="11" fill="#161616"/>
      <circle cx="432" cy="272" r="11" fill="#161616"/>
      <path d="M368 318 Q400 342 432 318" fill="none" {STROKE}/>
      <!-- Patterned Shell -->
      <ellipse cx="400" cy="545" rx="175" ry="205" fill="{f('#16A34A')}" {STROKE}/>
      <polygon points="400,425 485,485 455,605 345,605 315,485" fill="{f('#FACC15')}" {STROKE}/>
      <line x1="400" y1="340" x2="400" y2="425" {STROKE}/>
      <line x1="485" y1="485" x2="570" y2="485" {STROKE}/>
      <line x1="315" y1="485" x2="230" y2="485" {STROKE}/>
      <line x1="455" y1="605" x2="515" y2="710" {STROKE}/>
      <line x1="345" y1="605" x2="285" y2="710" {STROKE}/>
    ''', "#BAE6FD", col)


def svg_ocean_octopus(col: bool) -> str:
    f = lambda c: _f(col, c)
    return _wrap(f'''
      <path d="M18 790 Q400 745 782 790 L782 942 L18 942 Z" fill="{f('#FDE68A')}" {STROKE}/>
      <!-- Tentacles -->
      <path d="M250 560 Q115 620 115 725 Q115 785 185 775 Q225 765 215 715 Q215 675 280 635 Z" fill="{f('#A855F7')}" {STROKE}/>
      <path d="M550 560 Q685 620 685 725 Q685 785 615 775 Q575 765 585 715 Q585 675 520 635 Z" fill="{f('#A855F7')}" {STROKE}/>
      <path d="M315 600 Q265 730 305 815 Q355 835 365 780 Q355 715 375 625 Z" fill="{f('#A855F7')}" {STROKE}/>
      <path d="M485 600 Q535 730 495 815 Q445 835 435 780 Q445 715 425 625 Z" fill="{f('#A855F7')}" {STROKE}/>
      <!-- Big round octopus head -->
      <ellipse cx="400" cy="405" rx="185" ry="175" fill="{f('#C084FC')}" {STROKE}/>
      <circle cx="335" cy="395" r="32" fill="#FFFFFF" {STROKE}/>
      <circle cx="465" cy="395" r="32" fill="#FFFFFF" {STROKE}/>
      <circle cx="338" cy="396" r="18" fill="#161616"/>
      <circle cx="462" cy="396" r="18" fill="#161616"/>
      <circle cx="345" cy="388" r="6" fill="#FFFFFF"/>
      <circle cx="469" cy="388" r="6" fill="#FFFFFF"/>
      <path d="M350 470 Q400 512 450 470" fill="none" {STROKE}/>
      <!-- Bubbles -->
      <circle cx="145" cy="215" r="34" fill="{f('#E0F2FE')}" {STROKE}/>
      <circle cx="655" cy="235" r="42" fill="{f('#E0F2FE')}" {STROKE}/>
    ''', "#CFFAFE", col)


# ==================== 5. SPACE & ROCKETS ====================
def svg_space_rocket(col: bool) -> str:
    f = lambda c: _f(col, c)
    return _wrap(f'''
      <!-- Ringed Planet -->
      <circle cx="150" cy="210" r="62" fill="{f('#FDBA74')}" {STROKE}/>
      <ellipse cx="150" cy="210" rx="108" ry="26" fill="none" {STROKE}/>
      <!-- Stars -->
      <polygon points="650,145 668,195 720,195 678,225 694,275 650,245 606,275 622,225 580,195 632,195" fill="{f('#FDE047')}" {STROKE_SM}/>
      <!-- Rocket Flame -->
      <path d="M330 700 Q400 895 470 700 Z" fill="{f('#F97316')}" {STROKE}/>
      <path d="M365 700 Q400 820 435 700 Z" fill="{f('#FACC15')}" {STROKE_SM}/>
      <!-- Fins -->
      <path d="M285 520 Q175 620 185 715 L305 675 Z" fill="{f('#EF4444')}" {STROKE}/>
      <path d="M515 520 Q625 620 615 715 L495 675 Z" fill="{f('#EF4444')}" {STROKE}/>
      <!-- Rocket Body -->
      <path d="M400 115 C515 225 535 450 505 705 L295 705 C265 450 285 225 400 115 Z" fill="{f('#F8FAFC')}" {STROKE}/>
      <path d="M400 115 C455 170 485 235 498 295 L302 295 C315 235 345 170 400 115 Z" fill="{f('#EF4444')}" {STROKE}/>
      <!-- Porthole Window -->
      <circle cx="400" cy="435" r="78" fill="{f('#FACC15')}" {STROKE}/>
      <circle cx="400" cy="435" r="54" fill="{f('#7DD3FC')}" {STROKE}/>
    ''', "#1E1B4B", col)


def svg_space_ufo(col: bool) -> str:
    f = lambda c: _f(col, c)
    return _wrap(f'''
      <!-- Moon surface -->
      <path d="M18 755 Q400 675 782 755 L782 942 L18 942 Z" fill="{f('#E2E8F0')}" {STROKE}/>
      <ellipse cx="220" cy="835" rx="58" ry="26" fill="{f('#CBD5E1')}" {STROKE_SM}/>
      <ellipse cx="585" cy="845" rx="72" ry="30" fill="{f('#CBD5E1')}" {STROKE_SM}/>
      <!-- Glass dome -->
      <path d="M235 465 C235 240 565 240 565 465 Z" fill="{f('#BAE6FD')}" {STROKE}/>
      <!-- Cute smiling alien inside -->
      <circle cx="400" cy="395" r="78" fill="{f('#4ADE80')}" {STROKE}/>
      <circle cx="372" cy="382" r="20" fill="#FFFFFF" {STROKE}/>
      <circle cx="428" cy="382" r="20" fill="#FFFFFF" {STROKE}/>
      <circle cx="372" cy="382" r="10" fill="#161616"/>
      <circle cx="428" cy="382" r="10" fill="#161616"/>
      <path d="M368 430 Q400 455 432 430" fill="none" {STROKE}/>
      <!-- Saucer body -->
      <ellipse cx="400" cy="515" rx="285" ry="92" fill="{f('#A855F7')}" {STROKE}/>
      <circle cx="225" cy="515" r="28" fill="{f('#FACC15')}" {STROKE}/>
      <circle cx="340" cy="542" r="28" fill="{f('#F472B6')}" {STROKE}/>
      <circle cx="460" cy="542" r="28" fill="{f('#F472B6')}" {STROKE}/>
      <circle cx="575" cy="515" r="28" fill="{f('#FACC15')}" {STROKE}/>
    ''', "#312E81", col)


def svg_space_astronaut(col: bool) -> str:
    f = lambda c: _f(col, c)
    return _wrap(f'''
      <path d="M18 750 Q400 685 782 750 L782 942 L18 942 Z" fill="{f('#E2E8F0')}" {STROKE}/>
      <!-- Flag -->
      <line x1="610" y1="355" x2="610" y2="735" {STROKE}/>
      <rect x="610" y="365" width="120" height="82" rx="10" fill="{f('#FACC15')}" {STROKE}/>
      <!-- Backpack -->
      <rect x="255" y="455" width="290" height="195" rx="34" fill="{f('#94A3B8')}" {STROKE}/>
      <!-- Suit body, arms, legs -->
      <rect x="295" y="455" width="210" height="225" rx="48" fill="{f('#F8FAFC')}" {STROKE}/>
      <rect x="205" y="485" width="95" height="62" rx="30" fill="{f('#F8FAFC')}" {STROKE}/>
      <rect x="500" y="485" width="95" height="62" rx="30" fill="{f('#F8FAFC')}" {STROKE}/>
      <rect x="305" y="655" width="80" height="135" rx="28" fill="{f('#F8FAFC')}" {STROKE}/>
      <rect x="415" y="655" width="80" height="135" rx="28" fill="{f('#F8FAFC')}" {STROKE}/>
      <rect x="345" y="515" width="110" height="75" rx="16" fill="{f('#38BDF8')}" {STROKE}/>
      <!-- Helmet -->
      <circle cx="400" cy="335" r="140" fill="{f('#F8FAFC')}" {STROKE}/>
      <ellipse cx="400" cy="340" rx="102" ry="86" fill="{f('#7DD3FC')}" {STROKE}/>
      <circle cx="368" cy="330" r="14" fill="#161616"/>
      <circle cx="432" cy="330" r="14" fill="#161616"/>
      <path d="M372 372 Q400 398 428 372" fill="none" {STROKE}/>
    ''', "#1E293B", col)


# ==================== 6. MAGIC CASTLES ====================
def svg_castle_rainbow(col: bool) -> str:
    f = lambda c: _f(col, c)
    return _wrap(f'''
      <!-- Rainbow Arch -->
      <path d="M85 690 A315 315 0 0 1 715 690" fill="none" stroke="{f('#EF4444')}" stroke-width="32"/>
      <path d="M120 690 A280 280 0 0 1 680 690" fill="none" stroke="{f('#FACC15')}" stroke-width="32"/>
      <path d="M155 690 A245 245 0 0 1 645 690" fill="none" stroke="{f('#38BDF8')}" stroke-width="32"/>
      <path d="M18 760 L782 760 L782 942 L18 942 Z" fill="{f('#86EFAC')}" {STROKE}/>
      <!-- Side Towers -->
      <rect x="145" y="425" width="120" height="335" fill="{f('#DDD6FE')}" {STROKE}/>
      <rect x="535" y="425" width="120" height="335" fill="{f('#DDD6FE')}" {STROKE}/>
      <polygon points="125,425 205,245 285,425" fill="{f('#F472B6')}" {STROKE}/>
      <polygon points="515,425 595,245 675,425" fill="{f('#F472B6')}" {STROKE}/>
      <!-- Center Tower -->
      <rect x="330" y="310" width="140" height="230" fill="{f('#EDE9FE')}" {STROKE}/>
      <polygon points="305,310 400,130 495,310" fill="{f('#60A5FA')}" {STROKE}/>
      <!-- Main Keep -->
      <rect x="240" y="495" width="320" height="265" fill="{f('#F5F3FF')}" {STROKE}/>
      <!-- Arch Gate -->
      <path d="M335 760 L335 645 A65 65 0 0 1 465 645 L465 760 Z" fill="{f('#B45309')}" {STROKE}/>
      <line x1="400" y1="580" x2="400" y2="760" {STROKE}/>
      <!-- Windows -->
      <rect x="180" y="505" width="50" height="75" rx="25" fill="{f('#FDE047')}" {STROKE}/>
      <rect x="375" y="365" width="50" height="75" rx="25" fill="{f('#FDE047')}" {STROKE}/>
      <rect x="570" y="505" width="50" height="75" rx="25" fill="{f('#FDE047')}" {STROKE}/>
    ''', "#E0F2FE", col)


def svg_royal_crown(col: bool) -> str:
    f = lambda c: _f(col, c)
    return _wrap(f'''
      <polygon points="150,645 105,320 270,455 400,235 530,455 695,320 650,645" fill="{f('#FACC15')}" {STROKE}/>
      <rect x="145" y="615" width="510" height="105" rx="34" fill="{f('#F59E0B')}" {STROKE}/>
      <circle cx="105" cy="295" r="34" fill="{f('#F472B6')}" {STROKE}/>
      <circle cx="400" cy="205" r="38" fill="{f('#F472B6')}" {STROKE}/>
      <circle cx="695" cy="295" r="34" fill="{f('#F472B6')}" {STROKE}/>
      <polygon points="400,435 455,510 400,585 345,510" fill="{f('#EF4444')}" {STROKE}/>
      <circle cx="245" cy="668" r="28" fill="{f('#38BDF8')}" {STROKE}/>
      <circle cx="400" cy="668" r="28" fill="{f('#A855F7')}" {STROKE}/>
      <circle cx="555" cy="668" r="28" fill="{f('#38BDF8')}" {STROKE}/>
    ''', "#FDF2F8", col)


def svg_wizard_hat(col: bool) -> str:
    f = lambda c: _f(col, c)
    return _wrap(f'''
      <!-- Symmetrical Wizard Hat -->
      <ellipse cx="400" cy="675" rx="300" ry="88" fill="{f('#7C3AED')}" {STROKE}/>
      <path d="M210 665 L400 155 L590 665 Z" fill="{f('#8B5CF6')}" {STROKE}/>
      <path d="M232 605 L568 605 L590 665 L210 665 Z" fill="{f('#FACC15')}" {STROKE}/>
      <rect x="355" y="592" width="90" height="86" rx="18" fill="{f('#EF4444')}" {STROKE}/>
      <!-- Perfectly centred star & symmetrical moons/circles -->
      <polygon points="400,285 418,338 474,338 429,371 446,424 400,391 354,424 371,371 326,338 382,338" fill="{f('#FDE047')}" {STROKE}/>
      <circle cx="320" cy="500" r="32" fill="{f('#38BDF8')}" {STROKE}/>
      <circle cx="480" cy="500" r="32" fill="{f('#38BDF8')}" {STROKE}/>
      <circle cx="400" cy="500" r="24" fill="{f('#F472B6')}" {STROKE}/>
      <!-- Symmetrical corner stars -->
      <polygon points="145,215 158,252 198,252 166,275 178,312 145,289 112,312 124,275 92,252 132,252" fill="{f('#FDE047')}" {STROKE_SM}/>
      <polygon points="655,215 668,252 708,252 676,275 688,312 655,289 622,312 634,275 602,252 642,252" fill="{f('#FDE047')}" {STROKE_SM}/>
    ''', "#EEF2FF", col)


# ==================== 7. VEHICLES & TRAINS ====================
def svg_steam_train(col: bool) -> str:
    f = lambda c: _f(col, c)
    return _wrap(f'''
      <path d="M18 755 L782 755 L782 942 L18 942 Z" fill="{f('#86EFAC')}" {STROKE}/>
      <!-- Smoke clouds -->
      <circle cx="210" cy="245" r="52" fill="#FFFFFF" {STROKE}/>
      <circle cx="295" cy="185" r="64" fill="#FFFFFF" {STROKE}/>
      <circle cx="400" cy="155" r="72" fill="#FFFFFF" {STROKE}/>
      <!-- Chimney & Boiler -->
      <rect x="175" y="345" width="75" height="140" rx="16" fill="{f('#3B82F6')}" {STROKE}/>
      <rect x="155" y="315" width="115" height="40" rx="16" fill="{f('#FACC15')}" {STROKE}/>
      <rect x="135" y="465" width="335" height="225" rx="34" fill="{f('#EF4444')}" {STROKE}/>
      <!-- Cab -->
      <rect x="455" y="345" width="245" height="345" rx="26" fill="{f('#22C55E')}" {STROKE}/>
      <rect x="435" y="315" width="285" height="44" rx="18" fill="{f('#FACC15')}" {STROKE}/>
      <rect x="500" y="395" width="155" height="130" rx="20" fill="{f('#BAE6FD')}" {STROKE}/>
      <!-- Cowcatcher -->
      <polygon points="135,610 55,695 135,695" fill="{f('#F97316')}" {STROKE}/>
      <!-- Wheels -->
      <circle cx="215" cy="705" r="72" fill="{f('#FACC15')}" {STROKE}/>
      <circle cx="215" cy="705" r="34" fill="{f('#EF4444')}" {STROKE}/>
      <circle cx="380" cy="705" r="72" fill="{f('#FACC15')}" {STROKE}/>
      <circle cx="380" cy="705" r="34" fill="{f('#EF4444')}" {STROKE}/>
      <circle cx="585" cy="685" r="92" fill="{f('#FACC15')}" {STROKE}/>
      <circle cx="585" cy="685" r="44" fill="{f('#EF4444')}" {STROKE}/>
    ''', "#E0F2FE", col)


def svg_fire_truck(col: bool) -> str:
    f = lambda c: _f(col, c)
    return _wrap(f'''
      <path d="M18 755 L782 755 L782 942 L18 942 Z" fill="{f('#CBD5E1')}" {STROKE}/>
      <!-- Siren -->
      <rect x="545" y="315" width="70" height="58" rx="24" fill="{f('#38BDF8')}" {STROKE}/>
      <!-- Ladder on roof -->
      <rect x="115" y="340" width="385" height="52" rx="14" fill="{f('#FACC15')}" {STROKE}/>
      <line x1="185" y1="340" x2="185" y2="392" {STROKE}/>
      <line x1="265" y1="340" x2="265" y2="392" {STROKE}/>
      <line x1="345" y1="340" x2="345" y2="392" {STROKE}/>
      <line x1="425" y1="340" x2="425" y2="392" {STROKE}/>
      <!-- Truck Body & Cab -->
      <rect x="95" y="405" width="395" height="295" rx="28" fill="{f('#EF4444')}" {STROKE}/>
      <rect x="465" y="370" width="240" height="330" rx="34" fill="{f('#EF4444')}" {STROKE}/>
      <rect x="515" y="415" width="150" height="125" rx="22" fill="{f('#BAE6FD')}" {STROKE}/>
      <rect x="135" y="465" width="295" height="135" rx="18" fill="{f('#FEF08A')}" {STROKE}/>
      <!-- Wheels -->
      <circle cx="225" cy="705" r="78" fill="{f('#334155')}" {STROKE}/>
      <circle cx="225" cy="705" r="38" fill="{f('#F8FAFC')}" {STROKE}/>
      <circle cx="580" cy="705" r="78" fill="{f('#334155')}" {STROKE}/>
      <circle cx="580" cy="705" r="38" fill="{f('#F8FAFC')}" {STROKE}/>
    ''', "#FEF3C7", col)


def svg_sailboat(col: bool) -> str:
    f = lambda c: _f(col, c)
    return _wrap(f'''
      <circle cx="670" cy="135" r="56" fill="{f('#FDE047')}" {STROKE}/>
      <!-- Mast & Sails -->
      <rect x="386" y="165" width="28" height="445" rx="10" fill="{f('#92400E')}" {STROKE}/>
      <polygon points="386,185 170,565 386,565" fill="{f('#F472B6')}" {STROKE}/>
      <polygon points="414,235 615,565 414,565" fill="{f('#FACC15')}" {STROKE}/>
      <!-- Hull -->
      <path d="M135 595 L665 595 L595 755 L205 755 Z" fill="{f('#3B82F6')}" {STROKE}/>
      <circle cx="295" cy="675" r="30" fill="{f('#BAE6FD')}" {STROKE}/>
      <circle cx="400" cy="675" r="30" fill="{f('#BAE6FD')}" {STROKE}/>
      <circle cx="505" cy="675" r="30" fill="{f('#BAE6FD')}" {STROKE}/>
      <!-- Waves -->
      <path d="M18 730 Q115 685 210 730 Q305 685 400 730 Q495 685 590 730 Q685 685 782 730 L782 942 L18 942 Z" fill="{f('#38BDF8')}" {STROKE}/>
    ''', "#E0F2FE", col)


# ==================== 8. NATURE & GARDEN ====================
def svg_cosy_cottage(col: bool) -> str:
    f = lambda c: _f(col, c)
    return _wrap(f'''
      <path d="M18 730 L782 730 L782 942 L18 942 Z" fill="{f('#86EFAC')}" {STROKE}/>
      <circle cx="670" cy="125" r="56" fill="{f('#FDE047')}" {STROKE}/>
      <!-- Chimney & Roof -->
      <rect x="525" y="245" width="74" height="175" rx="12" fill="{f('#EA580C')}" {STROKE}/>
      <rect x="195" y="450" width="410" height="305" rx="18" fill="{f('#FEF3C7')}" {STROKE}/>
      <polygon points="145,465 400,225 655,465" fill="{f('#EF4444')}" {STROKE}/>
      <!-- Door & Windows -->
      <path d="M350 755 L350 615 A50 50 0 0 1 450 615 L450 755 Z" fill="{f('#92400E')}" {STROKE}/>
      <circle cx="428" cy="685" r="10" fill="{f('#FACC15')}" {STROKE_SM}/>
      <rect x="235" y="520" width="85" height="85" rx="12" fill="{f('#BAE6FD')}" {STROKE}/>
      <line x1="278" y1="520" x2="278" y2="605" {STROKE_SM}/>
      <line x1="235" y1="562" x2="320" y2="562" {STROKE_SM}/>
      <rect x="480" y="520" width="85" height="85" rx="12" fill="{f('#BAE6FD')}" {STROKE}/>
      <line x1="522" y1="520" x2="522" y2="605" {STROKE_SM}/>
      <line x1="480" y1="562" x2="565" y2="562" {STROKE_SM}/>
      <!-- Stepping stones -->
      <ellipse cx="400" cy="805" rx="58" ry="22" fill="{f('#CBD5E1')}" {STROKE_SM}/>
      <ellipse cx="400" cy="870" rx="76" ry="26" fill="{f('#CBD5E1')}" {STROKE_SM}/>
    ''', "#E0F2FE", col)


def svg_sunny_garden(col: bool) -> str:
    f = lambda c: _f(col, c)
    return _wrap(f'''
      <path d="M18 745 L782 745 L782 942 L18 942 Z" fill="{f('#86EFAC')}" {STROKE}/>
      <!-- Big Smiling Sun -->
      <circle cx="400" cy="185" r="95" fill="{f('#FDE047')}" {STROKE}/>
      <circle cx="368" cy="172" r="12" fill="#161616"/>
      <circle cx="432" cy="172" r="12" fill="#161616"/>
      <path d="M368 212 Q400 238 432 212" fill="none" {STROKE}/>
      <!-- Three Giant Flowers -->
      <rect x="188" y="525" width="24" height="235" rx="10" fill="{f('#16A34A')}" {STROKE}/>
      <rect x="388" y="465" width="24" height="295" rx="10" fill="{f('#16A34A')}" {STROKE}/>
      <rect x="588" y="525" width="24" height="235" rx="10" fill="{f('#16A34A')}" {STROKE}/>
      <circle cx="200" cy="450" r="46" fill="{f('#F472B6')}" {STROKE}/>
      <circle cx="150" cy="505" r="46" fill="{f('#F472B6')}" {STROKE}/>
      <circle cx="250" cy="505" r="46" fill="{f('#F472B6')}" {STROKE}/>
      <circle cx="200" cy="555" r="46" fill="{f('#F472B6')}" {STROKE}/>
      <circle cx="200" cy="505" r="48" fill="{f('#FACC15')}" {STROKE}/>

      <circle cx="400" cy="390" r="52" fill="{f('#A855F7')}" {STROKE}/>
      <circle cx="342" cy="450" r="52" fill="{f('#A855F7')}" {STROKE}/>
      <circle cx="458" cy="450" r="52" fill="{f('#A855F7')}" {STROKE}/>
      <circle cx="400" cy="508" r="52" fill="{f('#A855F7')}" {STROKE}/>
      <circle cx="400" cy="450" r="52" fill="{f('#FACC15')}" {STROKE}/>

      <circle cx="600" cy="450" r="46" fill="{f('#FB923C')}" {STROKE}/>
      <circle cx="550" cy="505" r="46" fill="{f('#FB923C')}" {STROKE}/>
      <circle cx="650" cy="505" r="46" fill="{f('#FB923C')}" {STROKE}/>
      <circle cx="600" cy="555" r="46" fill="{f('#FB923C')}" {STROKE}/>
      <circle cx="600" cy="505" r="48" fill="{f('#FACC15')}" {STROKE}/>
    ''', "#E0F2FE", col)


def svg_rainbow_clouds(col: bool) -> str:
    f = lambda c: _f(col, c)
    return _wrap(f'''
      <!-- Rainbow Bands -->
      <path d="M110 640 A290 290 0 0 1 690 640 L635 640 A235 235 0 0 0 165 640 Z" fill="{f('#EF4444')}" {STROKE}/>
      <path d="M165 640 A235 235 0 0 1 635 640 L580 640 A180 180 0 0 0 220 640 Z" fill="{f('#F97316')}" {STROKE}/>
      <path d="M220 640 A180 180 0 0 1 580 640 L525 640 A125 125 0 0 0 275 640 Z" fill="{f('#FACC15')}" {STROKE}/>
      <path d="M275 640 A125 125 0 0 1 525 640 L470 640 A70 70 0 0 0 330 640 Z" fill="{f('#22C55E')}" {STROKE}/>
      <!-- Fluffy Clouds at Both Ends -->
      <circle cx="115" cy="655" r="62" fill="#FFFFFF" {STROKE}/>
      <circle cx="185" cy="625" r="76" fill="#FFFFFF" {STROKE}/>
      <circle cx="255" cy="660" r="62" fill="#FFFFFF" {STROKE}/>
      <circle cx="545" cy="660" r="62" fill="#FFFFFF" {STROKE}/>
      <circle cx="615" cy="625" r="76" fill="#FFFFFF" {STROKE}/>
      <circle cx="685" cy="655" r="62" fill="#FFFFFF" {STROKE}/>
      <!-- Stars -->
      <polygon points="400,120 420,175 478,175 432,210 448,265 400,232 352,265 368,210 322,175 380,175" fill="{f('#FDE047')}" {STROKE}/>
    ''', "#E0F2FE", col)


BOOKS = [
    ("puppies", "Puppies", "#F59E0B", "🐶", [
        ("puppy-with-bone", "Happy Puppy with Bone", svg_puppy_bone),
        ("puppy-bubble-bath", "Puppy Bubble Bath", svg_puppy_bath),
        ("sleepy-puppy-basket", "Sleepy Puppy in Basket", svg_puppy_basket),
    ]),
    ("kittens", "Kittens", "#FF8C42", "🐱", [
        ("kitten-yarn-ball", "Playful Kitten & Yarn", svg_kitten_yarn),
        ("kitten-butterfly", "Kitten & Butterfly", svg_kitten_butterfly),
        ("kitten-teacup", "Kitten in a Teacup", svg_kitten_teacup),
    ]),
    ("dinosaurs", "Dinosaurs", "#22C55E", "🦕", [
        ("smiling-brontosaurus", "Smiling Brontosaurus", svg_dino_bronto),
        ("happy-triceratops", "Happy Triceratops", svg_dino_triceratops),
        ("baby-dino-egg", "Baby Dino Hatching", svg_dino_egg),
    ]),
    ("ocean-friends", "Ocean Friends", "#0284C7", "🐳", [
        ("smiling-whale", "Smiling Whale", svg_ocean_whale),
        ("friendly-sea-turtle", "Friendly Sea Turtle", svg_ocean_turtle),
        ("happy-octopus", "Happy Octopus", svg_ocean_octopus),
    ]),
    ("space-rockets", "Space & Rockets", "#3B82F6", "🚀", [
        ("blast-off-rocket", "Blast-Off Rocket", svg_space_rocket),
        ("friendly-alien-ufo", "Friendly Alien UFO", svg_space_ufo),
        ("astronaut-on-moon", "Astronaut on the Moon", svg_space_astronaut),
    ]),
    ("magic-castles", "Magic Castles", "#9333EA", "🏰", [
        ("fairytale-castle", "Fairytale Castle & Rainbow", svg_castle_rainbow),
        ("royal-crown", "Royal Crown & Gems", svg_royal_crown),
        ("wizard-hat", "Magic Wizard Hat", svg_wizard_hat),
    ]),
    ("vehicles-trains", "Vehicles & Trains", "#EF4444", "🚂", [
        ("happy-steam-train", "Happy Steam Train", svg_steam_train),
        ("friendly-fire-truck", "Friendly Fire Truck", svg_fire_truck),
        ("ocean-sailboat", "Sailboat on the Waves", svg_sailboat),
    ]),
    ("nature-garden", "Nature & Garden", "#10B981", "🌸", [
        ("cosy-cottage", "Cosy Village Cottage", svg_cosy_cottage),
        ("sunny-flower-garden", "Sunny Flower Garden", svg_sunny_garden),
        ("rainbow-and-clouds", "Rainbow & Fluffy Clouds", svg_rainbow_clouds),
    ]),
]


def build_all() -> Tuple[int, int]:
    # Wipe old repetitive geometric assets completely
    for f in ASSETS_DIR.glob("*"):
        if f.is_file():
            f.unlink()

    now = datetime.now(timezone.utc).isoformat()
    books_out: List[dict] = []
    pages_out: List[dict] = []

    for order_idx, (book_id, title, color, emoji, items) in enumerate(BOOKS):
        # First drawing's coloured version becomes the crisp book cover
        cover_png = _render_svg_png(items[0][2](True))
        cover_url, cover_sha = process_colour_image(cover_png, kind="cover")
        books_out.append({
            "id": book_id,
            "title": title,
            "color": color,
            "emoji": emoji,
            "coverUrl": cover_url,
            "coverSha256": cover_sha,
            "order": order_idx + 1,
        })

        for page_id, page_title, fn in items:
            line_png = _render_svg_png(fn(False))
            ref_png = _render_svg_png(fn(True))
            assets = process_line_art_bytes(line_png, reference_bytes=ref_png)
            pages_out.append({
                "id": page_id,
                "bookId": book_id,
                "title": page_title,
                "ageBand": "3-7",
                "version": 1,
                "withdrawn": False,
                "createdAt": now,
                "updatedAt": now,
                **assets,
            })

    catalog = {
        "schemaVersion": 1,
        "catalogVersion": 4,
        "updatedAt": now,
        "books": books_out,
        "pages": pages_out,
    }
    save_catalog(catalog)
    return len(books_out), len(pages_out)


if __name__ == "__main__":
    b, p = build_all()
    print(f"Built clean zero-repetition library: {b} categories, {p} unique vector drawings!")
