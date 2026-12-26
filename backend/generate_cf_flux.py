"""
SnugPaint Multi-Account Studio-Quality Daily Generator (Cloudflare Workers AI FLUX.2-klein-4b)
- Rotates & fails over seamlessly across all accounts in /root/secrets/cloudflare_accounts.json (20,000 free Neurons/day!)
- Strict 1-category-only global uniqueness (never repeats a subject or filename across categories)
- ZERO 'animals' generation (paused by user request) and ZERO text/letters (left to Nano Banana 3)
- Built-in PIL/NumPy quality gate automatically rejects colour leaks, grey shading, blank/corrupt outputs
- Runs until daily free Neurons across all accounts are cleanly consumed (--exhaust-daily), then optionally runs import_curated.py
"""
import argparse
import base64
import io
import json
import subprocess
import sys
import threading
import time
from concurrent.futures import ThreadPoolExecutor, as_completed
from datetime import datetime, timezone
from pathlib import Path
from typing import Dict, List, Optional, Tuple

import httpx
import numpy as np
from PIL import Image

ROOT_DIR = Path(__file__).resolve().parents[1]
CURATED_DIR = ROOT_DIR / "data" / "curated"
ACCOUNTS_FILE = ROOT_DIR / "secrets" / "cloudflare_accounts.json"
CF_ENV = ROOT_DIR / "secrets" / "cloudflare.env"
ILLUSTRATIONS_LOG = Path("/var/log/snugpaint/illustrations.log")

STYLE_SUFFIX = (
    "Professional bold toddler-friendly children coloring book illustration for ages 3 and up, portrait vertical composition. "
    "Clean, smooth, thick uniform pure-black outlines (#000000) on 100 percent pure white background (#FFFFFF). "
    "EVERY single shape MUST have completely closed, unbroken solid black outlines with ZERO gaps so paint bucket fill never spills. "
    "Use ONLY big, chunky, wide, roomy, easy-to-tap enclosed coloring areas with generous white breathing space around shapes so young kids can comfortably paint and tap-fill both zoomed out and zoomed in. "
    "STRICTLY NO small boxes, NO tiny cells, NO cross-hatch grids, NO racket mesh, NO brick walls, NO intricate lace or mandala patterns, NO tiny dense leaves or speckles. "
    "Black-and-white vector line art only. Zero color, zero red or pastel fill, zero grey shading, zero gradients, zero shadows, zero hatching, zero textures, zero text, zero letters, zero watermarks."
)

# 100% Globally Unique, Copyright-Safe, Non-Animal Prompt Pool
# Ordered so the 4 new loving & educational categories populate first!
PLAN: List[Tuple[str, str, str]] = [
    # =========================================================================
    # NEW CATEGORY 1: Kindness & Feelings (Emotional, Loving, Empathy, Ages 3+)
    # =========================================================================
    ("kindness-feelings", "warm-friendship-hug", "Two cute smiling young children giving each other a warm big friendly hug surrounded by floating hearts and stars."),
    ("kindness-feelings", "sharing-toys-together", "Two happy young kids sitting on a soft rug happily sharing a toy truck and building blocks with a big floating heart above them."),
    ("kindness-feelings", "helping-friend-up", "Kind smiling young child reaching out a helping hand to lift up a smiling friend in a sunny park with flowers and hearts."),
    ("kindness-feelings", "happy-gratitude-heart-jar", "Big cute glass jar overflowing with smiling stars and plump hearts tied with a cheerful ribbon bow and sparkles."),
    ("kindness-feelings", "calm-breathing-cloud", "Peaceful smiling fluffy cloud gently blowing soft swirls of stars and hearts while a cute child sits calmly smiling below."),
    ("kindness-feelings", "kindness-rainbow-hearts", "Big cheerful smiling rainbow arching between two happy fluffy clouds raining down plump floating hearts and stars."),
    ("kindness-feelings", "giving-flower-to-friend", "Sweet smiling little child offering a big blooming daisy flower to a delighted friend with floating hearts between them."),
    ("kindness-feelings", "proud-gold-star-kid", "Happy proud smiling young child holding up a big shiny star trophy with cheerful sparkles and puffy clouds behind."),
    ("kindness-feelings", "cozy-heart-tree-love", "Whimsical symmetrical round tree whose canopy is made of big plump hearts and smiling leaves with a little wooden bench underneath."),
    ("kindness-feelings", "peaceful-bedtime-cuddle", "Sweet sleepy child hugging a soft plush pillow under a smiling crescent moon and gentle twinkling stars."),
    ("kindness-feelings", "friendly-wave-hello", "Cheerful smiling child waving both hands warmly in greeting surrounded by floating hearts, smiling sun, and daisies."),
    ("kindness-feelings", "holding-hands-meadow", "Three happy children holding hands in a joyful line across a grassy hill with flowers and big floating hearts above."),
    ("kindness-feelings", "comforting-gentle-pat", "Sweet caring child putting a gentle comforting arm around a shy friend beside a big floating heart and smiling sun."),
    ("kindness-feelings", "smiling-sun-of-joy", "Giant warm smiling sun radiating big cheerful rays with little floating hearts, stars, and happy puffy clouds."),
    ("kindness-feelings", "caring-watering-heart-plant", "Cute smiling child watering a potted plant that blooms into big plump hearts instead of flowers with little sparkles."),
    ("kindness-feelings", "happy-teamwork-puzzle", "Two smiling kids fitting together two giant chunky puzzle pieces shaped like a heart with cheerful stars around them."),
    ("kindness-feelings", "cheerful-smile-mirror", "Cute child looking into a rounded heart-shaped hand mirror with a big joyful grin surrounded by twinkling stars."),
    ("kindness-feelings", "peaceful-yoga-butterfly", "Calm smiling young child sitting cross-legged in a gentle butterfly stretch surrounded by floating lotus petals and hearts."),

    # =========================================================================
    # NEW CATEGORY 2: Family & Home (Warm, Loving, Family Bonds, Ages 3+)
    # =========================================================================
    ("family-love", "mum-child-bedtime-story", "Warm loving mother sitting with her happy young child reading a big open storybook together under a smiling moon and stars."),
    ("family-love", "dad-child-baking-cookies", "Cheerful loving father and happy young child wearing matching aprons rolling dough together at a kitchen table with heart cookies."),
    ("family-love", "grandma-grandpa-holding-hands", "Sweet smiling grandmother and grandfather holding hands warmly beside a cosy garden bench with flowers and floating hearts."),
    ("family-love", "happy-family-picnic", "Loving family of parents and child sitting happily on a checkered picnic blanket with a fruit basket, smiling sun, and hearts."),
    ("family-love", "siblings-building-blocks", "Older sister and little brother sitting happily on a rug building a tall tower of wooden blocks with stars and hearts above."),
    ("family-love", "warm-mum-hug-hearts", "Loving mother bending down to give her happy little child a big warm hug surrounded by big floating hearts."),
    ("family-love", "dad-piggyback-ride", "Happy smiling father giving his giggling young child a fun piggyback ride through a sunny park with clouds and stars."),
    ("family-love", "grandpa-story-rocking-chair", "Kind smiling grandfather sitting in a cosy wooden rocking chair with a happy grandchild listening beside floating stars."),
    ("family-love", "grandma-knitting-scarf", "Warm smiling grandmother sitting in a comfy armchair knitting a chunky striped scarf with a happy child helping hold yarn."),
    ("family-love", "sweet-baby-cosy-crib", "Adorable smiling baby tucked safely into a cosy wooden crib with a hanging star-and-moon mobile and floating hearts."),
    ("family-love", "family-walk-in-park", "Loving mother and father holding their happy little child's hands in the middle walking along a sunny park path with flowers."),
    ("family-love", "family-heart-photo-frame", "Big decorative heart-shaped wooden picture frame adorned with flowers and stars framing a smiling family portrait."),
    ("family-love", "cosy-family-dinner-table", "Happy smiling family sitting around a round dining table with bowls, cups, and a big heart centerpiece above."),
    ("family-love", "family-gardening-together", "Smiling parent and young child planting cute little flowers together in a sunny backyard garden with floating hearts."),
    ("family-love", "cosy-home-sweet-heart", "Charming cosy family cottage with a big heart-shaped wreath on the front door, smoking chimney with heart puffs, and garden flowers."),
    ("family-love", "pushing-baby-stroller", "Loving parent smiling while pushing a cute classic baby stroller along a flower-lined path under a smiling sun."),
    ("family-love", "family-kite-flying-day", "Happy parent and young child flying a big diamond kite together on a breezy grassy hill with fluffy clouds and hearts."),
    ("family-love", "bedtime-goodnight-kiss", "Loving parent tucking a smiling young child into a cosy star-patterned bed with a gentle crescent moon outside the window."),

    # =========================================================================
    # NEW CATEGORY 3: Around the World (Educational Landmarks & Cultures)
    # =========================================================================
    ("world-cultures", "friendly-eiffel-tower-paris", "Charming kid-friendly Eiffel Tower standing tall over fluffy clouds, simple bushes, and a smiling sun in Paris."),
    ("world-cultures", "sunny-egyptian-pyramids", "Three symmetrical Egyptian pyramids on smooth sand dunes with a big smiling sun, fluffy clouds, and a cute palm tree."),
    ("world-cultures", "london-big-ben-clock", "Friendly cartoon London Big Ben clock tower with a big clear round clock face surrounded by fluffy clouds and twinkling stars."),
    ("world-cultures", "taj-mahal-palace-domes", "Graceful kid-friendly symmetrical Taj Mahal palace with big round onion domes, arched doorway, reflecting pool, and clouds."),
    ("world-cultures", "japanese-pagoda-blossoms", "Charming multi-tiered Japanese pagoda temple framed by two big branches of simple cherry blossom flowers and a smiling sun."),
    ("world-cultures", "venice-gondola-canal", "Cute curved Venetian gondola boat floating gently on wavy canal water under an arched stone bridge with puffy clouds."),
    ("world-cultures", "dutch-windmill-tulips", "Classic friendly Dutch windmill with wide sails surrounded by a neat row of big blooming tulip flowers and clouds."),
    ("world-cultures", "smiling-planet-earth-globe", "Big joyful smiling Earth globe on a classic tilted desk stand showing simple continents surrounded by stars and hearts."),
    ("world-cultures", "sydney-harbour-sails", "Iconic rounded shell-shaped sails of the Sydney Opera House sitting beside gentle ocean waves and a smiling sun."),
    ("world-cultures", "festive-paper-lanterns", "Three ornate symmetrical round festival paper lanterns hanging at different heights with tassels, stars, and fluffy clouds."),
    ("world-cultures", "friendly-compass-rose", "Big symmetrical ornate explorer compass rose with clear pointed star directions surrounded by tiny sparkles and clouds."),
    ("world-cultures", "swiss-mountain-chalet", "Cosy wooden alpine mountain chalet with scalloped roof nestled before big snow-capped peaks and simple pine trees."),
    ("world-cultures", "greek-island-domes", "Charming Mediterranean hillside houses with big round domed roofs overlooking gentle sea waves and a bright smiling sun."),
    ("world-cultures", "chinese-great-wall-hills", "Friendly winding stone Great Wall with cute watchtowers curving gently over rolling hills under puffy clouds."),
    ("world-cultures", "mexican-maracas-sombrero", "Large decorated wide-brim festive sombrero hat resting beside two cheerful striped maracas and floating musical stars."),
    ("world-cultures", "scottish-castle-lochs", "Charming stone highland castle with rounded turrets standing beside a calm wavy lake, rolling hills, and fluffy clouds."),
    ("world-cultures", "nordic-aurora-cabin", "Cosy wooden winter cabin with pine trees beneath sweeping smooth curved ribbons of northern lights and big twinkling stars."),
    ("world-cultures", "world-peace-dove-globe", "Gentle friendly peace dove carrying a simple olive twig flying above a cute smiling Earth globe with floating hearts."),

    # =========================================================================
    # NEW CATEGORY 4: Science & Discovery (Educational STEM & Nature Wonder)
    # =========================================================================
    ("science-discovery", "kids-magnifying-glass-leaf", "Big chunky kids magnifying glass examining a large detailed maple leaf and a tiny cute ladybug with sparkles."),
    ("science-discovery", "friendly-science-microscope", "Cute chunky cartoon laboratory microscope standing on a table with floating bubbles, stars, and simple atoms around it."),
    ("science-discovery", "bubbling-science-beakers", "Three friendly rounded science lab flasks and test tubes bubbling with big floating soap bubbles, stars, and hearts."),
    ("science-discovery", "butterfly-life-cycle", "Educational circular four-stage butterfly life cycle showing a leaf with eggs, cute caterpillar, hanging chrysalis, and smiling butterfly with simple arrows."),
    ("science-discovery", "sprouting-seed-plant", "Educational plant growth sequence showing a tiny seed in soil, a small sprout, and a tall blooming smiling sunflower."),
    ("science-discovery", "solar-system-orbits", "Educational friendly solar system showing a big smiling sun in the center with ringed Saturn and cute round planets on smooth orbit rings."),
    ("science-discovery", "weather-cycle-rainbow", "Educational weather scene with a smiling sun, puffy rain cloud, falling water drops, gentle wavy pond, and bright rainbow arch."),
    ("science-discovery", "horseshoe-magnet-stars", "Big chunky U-shaped horseshoe magnet with curved magnetic force lines attracting floating stars, bolts, and paperclips."),
    ("science-discovery", "vintage-sand-hourglass", "Large symmetrical classic wooden sand hourglass timer with smooth falling sand droplets surrounded by twinkling stars."),
    ("science-discovery", "balanced-weighing-scale", "Classic symmetrical two-pan balance scale holding a big apple on one side and a smiling star block on the other."),
    ("science-discovery", "stargazing-kids-telescope", "Friendly chunky tripod telescope pointed up toward a smiling crescent moon, ringed planet, and bright stars."),
    ("science-discovery", "light-prism-rainbow", "Big sparkling glass triangle prism splitting a beam of light into smooth wide curved rainbow bands with stars."),
    ("science-discovery", "friendly-volcano-eruption", "Educational cute cartoon volcano cone with smooth lava streams, puffy cloud puffs, and little rocks on a grassy island."),
    ("science-discovery", "kids-compass-map-scroll", "Unrolled explorer treasure map scroll with a dotted trail, mountains, and a chunky round explorer compass resting beside it."),
    ("science-discovery", "glowing-idea-lightbulb", "Big friendly smiling lightbulb glowing with cheerful rays, tiny gears, and floating stars symbolizing bright ideas."),
    ("science-discovery", "spinning-wind-turbine", "Tall friendly eco-friendly wind turbine with three smooth blades spinning on a sunny green hill with fluffy clouds."),
    ("science-discovery", "weather-thermometer-sun", "Large chunky cartoon glass thermometer with clear tick marks beside a smiling sun on one side and snowflakes on the other."),
    ("science-discovery", "friendly-dna-sparkle-helix", "Simple chunky playful twisted ribbon ladder spiral surrounded by floating bubbles and twinkling stars for young scientists."),

    # =========================================================================
    # NEW CATEGORY 5: Healthy Habits (Caring Daily Routines & Self-Care)
    # =========================================================================
    ("healthy-habits", "happy-brushing-teeth", "Cheerful smiling young child brushing teeth with a big foamy toothbrush surrounded by floating soap bubbles and sparkles."),
    ("healthy-habits", "soapy-hand-washing", "Happy little hands washing under a friendly curved water tap with big floating soap bubbles and a smiling bar of soap."),
    ("healthy-habits", "drinking-happy-water-glass", "Cute smiling glass of fresh clear water with a curly straw, tiny splash drops, and a cheerful sun shining beside it."),
    ("healthy-habits", "rainbow-fruit-bowl", "Big chunky bowl overflowing with smiling fresh fruits including apple, grapes, banana, and berries with little stars."),
    ("healthy-habits", "morning-sunshine-stretch", "Joyful smiling young child stretching both arms up high to greet a big warm morning sun with fluffy clouds."),
    ("healthy-habits", "tidying-toy-basket", "Kind smiling young child neatly placing wooden blocks and a ball into a big woven toy basket with floating hearts."),
    ("healthy-habits", "cosy-reading-armchair", "Happy calm child curled up in a big comfy armchair reading a favourite picture book with floating stars and hearts."),
    ("healthy-habits", "warm-bubble-bathtub", "Cute classic round bathtub overflowing with big fluffy soap bubbles, a smiling rubber ducky, and tiny sparkles."),
    ("healthy-habits", "sunny-hat-sunscreen-care", "Smiling child wearing a wide sunhat holding a cute bottle of sun lotion under a friendly beaming sun and clouds."),
    ("healthy-habits", "healthy-veggie-garden-plate", "Big smiling dinner plate neatly arranged with cute chunky broccoli trees, carrot slices, peas, and a star fork."),
    ("healthy-habits", "combing-neat-hair-mirror", "Happy smiling child gently brushing hair with a cute rounded hairbrush surrounded by floating hearts and sparkles."),
    ("healthy-habits", "outdoor-fresh-air-walk", "Cheerful child skipping happily along a sunny tree-lined park path taking a big joyful breath of fresh air with clouds."),
    ("healthy-habits", "packing-healthy-lunchbag", "Cute open kids lunch bag beside a smiling water bottle, crisp apple, and heart-shaped sandwich with stars."),
    ("healthy-habits", "gentle-sleep-alarm-clock", "Friendly smiling round bedside clock beside a folded cosy blanket and twinkling stars showing bedtime care."),
    ("healthy-habits", "happy-shoe-tying-practice", "Cute smiling child sitting happily tying the big bow laces on chunky sneakers with encouraging stars around."),
    ("healthy-habits", "washing-fresh-apples", "Two cute smiling apples rinsing inside a rounded colander under gentle water drops and sparkles."),

    # =========================================================================
    # NEW CATEGORY 6: Bedtime & Dreams (Soothing, Loving, Cozy Nighttime)
    # =========================================================================
    ("bedtime-dreams", "dreaming-on-fluffy-cloud", "Sweet peaceful child sleeping happily on a giant soft fluffy cloud surrounded by twinkling stars and a smiling crescent moon."),
    ("bedtime-dreams", "lullaby-crescent-moon", "Giant gentle smiling crescent moon wearing a soft pom-pom nightcap hanging among twinkling stars and fluffy clouds."),
    ("bedtime-dreams", "cosy-starry-pillow-fort", "Magical cosy bedroom pillow fort draped with a star-patterned blanket, fluffy cushions, and hanging twinkle lights."),
    ("bedtime-dreams", "glowing-star-nightlight", "Adorable smiling star-shaped bedside nightlight glowing softly with gentle rays, tiny moons, and floating dream bubbles."),
    ("bedtime-dreams", "floating-dream-balloon", "Whimsical bedtime dream hot-air balloon decorated with moons and stars floating peacefully through soft night clouds."),
    ("bedtime-dreams", "peaceful-dreamcatcher-stars", "Symmetrical gentle woven dreamcatcher hoop decorated with hanging stars, crescent moons, and three soft feathers."),
    ("bedtime-dreams", "starry-lullaby-music-box", "Charming wind-up bedtime music box with a big heart key playing gentle floating musical notes, moons, and stars."),
    ("bedtime-dreams", "warm-bedtime-milk-mug", "Cosy steaming mug of warm bedtime milk with heart-shaped steam puffs resting beside two cute star biscuits."),
    ("bedtime-dreams", "glowing-firefly-lantern-jar", "Big rounded glass night jar filled with cute gentle glowing star sparkles sitting on soft grass beneath a crescent moon."),
    ("bedtime-dreams", "counting-fluffy-dream-clouds", "Peaceful dreamy night sky filled with five smiling puffy clouds drifting past a gentle crescent moon and stars."),
    ("bedtime-dreams", "cosy-patchwork-star-quilt", "Soft puffy bedtime bed covered in a big patchwork quilt of hearts, moons, and stars beside a fluffy pillow."),
    ("bedtime-dreams", "sleeping-cloud-cradle", "Gentle curved crescent-moon cradle lined with soft clouds floating peacefully amidst twinkling bedtime stars."),
    ("bedtime-dreams", "night-sky-paper-boat", "Magical folded paper boat sailing gently across a sea of fluffy night clouds under a smiling moon and stars."),
    ("bedtime-dreams", "cozy-slippers-by-bed", "Cute pair of fluffy star-patterned bedtime slippers sitting neatly on a round rug beside a glowing moon lamp."),
    ("bedtime-dreams", "dream-castle-in-clouds", "Soft peaceful sleepy castle resting gently atop giant fluffy night clouds surrounded by big stars and crescent moon."),
    ("bedtime-dreams", "starry-telescope-window", "Cozy arched bedroom window with tied curtains opening to a peaceful smiling moon, Saturn, and twinkling stars."),

    # =========================================================================
    # EXPANSION: Newer Non-Text Categories (NO animals, NO abc-numbers)
    # =========================================================================
    # Cartoons & Superheroes
    ("cartoons-superheroes", "captain-rainbow-shield", "Cute smiling original cartoon kid superhero holding a big star-patterned round shield with flowing cape and clouds."),
    ("cartoons-superheroes", "bouncy-cloud-hero", "Adorable original cartoon fluffy cloud superhero wearing a tiny mask and flowing cape flying happily with stars."),
    ("cartoons-superheroes", "friendly-three-eyed-alien-pal", "Cute goofy friendly cartoon monster buddy with three smiling eyes, antennae, polka-dot tummy, and waving hands."),
    ("cartoons-superheroes", "happy-crayon-mascot", "Cheerful original cartoon giant chunky crayon character with smiling face, cartoon shoes, and waving gloves with stars."),
    ("cartoons-superheroes", "super-scooter-kid-hero", "Smiling original cartoon kid superhero wearing goggles and a star cape zooming joyfully on a chunky scooter."),
    ("cartoons-superheroes", "happy-star-wand-mascot", "Playful smiling cartoon shooting-star mascot wearing chunky sneakers and gloves leaping over fluffy clouds."),

    # Holidays & Parties
    ("holidays-parties", "festive-party-bunting-cake", "Tall joyful three-tier celebration cake topped with a big star under scalloped party bunting flags and confetti."),
    ("holidays-parties", "cute-trick-or-treat-bucket", "Smiling friendly pumpkin candy bucket overflowing with wrapped lollipops, round candies, and little floating stars."),
    ("holidays-parties", "cosy-hanukkah-menorah", "Symmetrical friendly nine-branch holiday menorah candelabrum with gentle little flames and floating twinkling stars."),
    ("holidays-parties", "festive-diwali-diya-lamp", "Ornate symmetrical traditional clay diya oil lamp with a big cheerful flame surrounded by lotus petals and stars."),
    ("holidays-parties", "happy-party-hat-confetti", "Big striped cone birthday party hat with a fluffy pom-pom on top surrounded by curling ribbons, stars, and balloons."),
    ("holidays-parties", "spring-flower-wreath", "Large circular spring celebration wreath woven with big daisies, tulips, a giant ribbon bow, and floating hearts."),

    # Sports & Games
    ("sports-games", "happy-swimming-goggles-float", "Cute smiling swim ring float with big stripes resting beside chunky swimming goggles and splashing water drops."),
    ("sports-games", "cute-golf-bag-flag", "Chunky cartoon golf bag with three clubs standing beside a smooth green hill with a waving flag and smiling sun."),
    ("sports-games", "happy-table-tennis-paddles", "Two crossed chunky ping-pong paddles with a cute smiling ball bouncing between them surrounded by stars."),
    ("sports-games", "cute-scooter-helmet-stars", "Playful kids kick scooter with star-patterned deck beside a cute rounded safety helmet and floating clouds."),
    ("sports-games", "happy-kite-surfing-waves", "Cheerful symmetrical striped surfboard standing upright on gentle wavy ocean ripples with a smiling sun and stars."),
    ("sports-games", "friendly-chess-knight-crown", "Cute oversized smiling cartoon wooden chess knight piece wearing a tiny crown beside stars and sparkles."),

    # Community Helpers
    ("community-helpers", "friendly-kid-astronaut-helper", "Smiling young space explorer in a chunky space suit holding a shiny star flag with floating planets and stars."),
    ("community-helpers", "cheerful-kid-farmer", "Happy young farmer wearing a straw sun hat and overalls holding a big woven basket of crisp apples and carrots."),
    ("community-helpers", "friendly-kid-artist", "Joyful young painter wearing a cute beret hat holding a big paint palette and chunky paintbrush beside stars."),
    ("community-helpers", "happy-kid-musician", "Cheerful young kid street musician wearing a cap playing a cute accordion surrounded by floating musical notes."),
    ("community-helpers", "friendly-park-ranger", "Smiling young park ranger wearing a ranger hat holding binoculars in a sunny forest clearing with pine trees."),
    ("community-helpers", "cheerful-kid-lifeguard", "Friendly young beach lifeguard sitting beside a classic striped life buoy ring under a smiling sun and clouds."),

    # Clothes & Style
    ("clothes-accessories", "cute-raincoat-hood", "Adorable kids hooded rain jacket with big round buttons and patch pockets surrounded by smiling raindrops and clouds."),
    ("clothes-accessories", "happy-striped-socks-pair", "Pair of cosy long striped knee socks hanging neatly side by side with star and heart patterns."),
    ("clothes-accessories", "fancy-party-dress-bow", "Cute puff-sleeve kids party dress with a big waist ribbon bow and scalloped hem surrounded by hearts and stars."),
    ("clothes-accessories", "cool-baseball-cap-stars", "Chunky kids baseball cap with a big star emblem on the front surrounded by fluffy clouds and sparkles."),
    ("clothes-accessories", "cute-heart-handbag", "Adorable heart-shaped kids shoulder purse with a braided strap and big flower clasp surrounded by stars."),
    ("clothes-accessories", "cosy-earmuffs-scarf", "Fluffy winter earmuffs with star patches resting beside a pair of cosy striped mittens and snowflakes."),

    # Non-Animal Classic Categories (Variety for daily Neuron exhaustion)
    ("vehicles-transport", "happy-double-decker-bus", "Cute smiling cartoon double-decker city bus with big round headlights driving along a smooth road under fluffy clouds."),
    ("vehicles-transport", "friendly-cable-car-hills", "Charming cartoon mountain cable car cabin hanging neatly from a smooth cable above pine trees and smiling sun."),
    ("vehicles-transport", "happy-ice-cream-bicycle", "Cute vintage three-wheel ice cream cart bicycle with a striped umbrella canopy and giant cone sign on top."),
    ("vehicles-transport", "friendly-rocket-train", "Sleek smiling cartoon bullet train zooming smoothly across an arched viaduct bridge with fluffy clouds and stars."),
    ("toys-music", "happy-toy-ukulele", "Cute smiling cartoon ukulele guitar with four simple strings and flower sound-hole surrounded by musical notes."),
    ("toys-music", "cute-jack-in-the-box", "Playful striped wind-up toy box with a crank handle and a friendly smiling jester star popping happily out the top."),
    ("toys-music", "happy-toy-kaleidoscope", "Chunky decorated toy kaleidoscope tube surrounded by floating symmetrical stars, hearts, and geometric sparkles."),
    ("food-treats", "happy-taco-smile", "Cute smiling crunchy taco shell filled with chunky lettuce, tomato circles, and cheese strips with little stars."),
    ("food-treats", "smiling-pretzel-hearts", "Big plump twisted soft pretzel with a cheerful smiling face and tiny salt sparkles floating around it."),
    ("food-treats", "happy-bento-lunchbox", "Cute open kids lunchbox neatly divided into smiling rice ball, apple slices, and star crackers."),
    ("nature-places", "cosy-lighthouse-cove", "Friendly striped coastal lighthouse on a rocky hill overlooking gentle ocean waves, a tiny sailboat, and clouds."),
    ("nature-places", "happy-waterfall-pond", "Peaceful cartoon waterfall cascading smoothly into a round pond framed by smooth rocks, big flowers, and a rainbow."),
    ("under-the-sea", "friendly-sunken-treasure-chest", "Open wooden undersea treasure chest overflowing with big round coins and pearls beside seaweed and floating bubbles."),
    ("under-the-sea", "happy-coral-arch-bubbles", "Whimsical underwater coral reef arch decorated with plump sea anemones, starfish, and rising soap bubbles."),
    ("fantasy-magic", "magic-flying-carpet", "Ornate tasseled magic flying carpet curving smoothly through fluffy clouds surrounded by big stars and crescent moon."),
    ("fantasy-magic", "enchanted-tree-lantern", "Whimsical fairytale hollow tree doorway with a hanging star lantern, mushrooms, and floating magic sparkles."),
]

# Explicit repair prompts for confirmed broken/tiny-box drawings found in audit
REPAIRS: List[Tuple[str, str, str]] = [
    ("fantasy-magic", "magic-flying-carpet", "Simple chunky cartoon magic flying carpet with only 3 big bold zigzag stripes and 4 plump corner tassels floating among 3 big fluffy clouds and 4 large stars. Completely closed thick outlines, big easy coloring areas, NO intricate rug pattern, NO tiny shapes."),
    ("world-cultures", "japanese-pagoda-blossoms", "Simple chunky 2-tier cartoon Japanese pagoda temple with smooth solid curved roofs (NO tiny roof tiles), wide doorway, and 4 big simple 5-petal cherry blossoms. Completely closed thick outlines, large easy coloring spaces."),
    ("nature-places", "cute-greenhouse-plants", "Simple cute cartoon garden greenhouse with only 4 big wide glass window panes, a big arched door, and 3 giant simple smiling potted flowers inside. Completely closed thick outlines, NO small panes, NO tiny leaves."),
    ("sports-games", "happy-badminton-shuttlecock", "Big smiling cartoon feathered shuttlecock with 5 wide feathers bouncing beside a simple chunky cartoon racket with a smooth blank star-decorated face (NO small mesh grid, NO tiny squares) and 3 big stars."),
    ("world-cultures", "indian-lotus-arch", "Simple graceful cartoon palace archway framing one giant blooming lotus flower with 7 wide petals floating on 2 smooth curved water ripples and 3 big stars. Completely closed outlines, NO intricate lattice or tiny carvings."),
    ("world-cultures", "festive-paper-lanterns", "Three big round smooth cartoon festival paper lanterns with wide simple curved vertical bands (NO mandala or intricate patterns) and chunky tassels hanging neatly among 3 big stars."),
    ("nature-places", "cosy-wooden-bird-garden", "Simple cosy cartoon wooden birdhouse on a sturdy post beside 3 giant simple daisies, a smooth curved garden path, and a big smiling sun. Completely closed outlines, large chunky coloring shapes, NO tiny grass blades or tiny petals."),
    ("world-cultures", "dutch-windmill-tulips", "Classic cute chunky cartoon Dutch windmill with 4 smooth solid wide paddle sails (NO small lattice grid squares!), round door, and 4 giant simple blooming tulips in front. Completely closed thick outlines."),
    ("holidays-parties", "spring-flower-wreath", "Big chunky circular spring wreath made of 8 large simple 5-petal flowers and a giant smooth ribbon bow at the bottom. Completely closed outlines, big easy coloring spaces, NO tiny leaves or crowded petals."),
    ("nature-places", "happy-stepping-stone-brook", "Peaceful simple curving cartoon brook with 5 big round smooth stepping stones, 2 large lily pads, 2 smooth green banks, and a big smiling sun. Completely closed outlines, NO tiny pebbles or tiny grass."),
    ("community-helpers", "cheerful-kid-florist", "Happy smiling young kid florist wearing a simple apron holding a bouquet of 4 giant blooming daisies wrapped in a big smooth ribbon bow. Completely closed outlines, large chunky coloring spaces, NO tiny blossoms."),
    ("kindness-feelings", "holding-hands-meadow", "Two happy cute young children holding hands on a simple smooth grassy hill with 3 big hearts and a smiling sun above. Completely closed thick outlines, big easy coloring areas, NO tiny meadow flowers or grass tufts."),
    ("holidays-parties", "festive-holiday-wreath-bow", "Big plump smooth circular holiday wreath decorated with 6 large round ornament balls and one giant ribbon bow at the top. Completely closed thick outlines, large easy coloring areas, NO tiny pine needles."),
]


def load_accounts() -> List[Dict[str, str]]:
    if ACCOUNTS_FILE.exists():
        data = json.loads(ACCOUNTS_FILE.read_text(encoding="utf-8"))
        if isinstance(data, list) and data:
            return data
    if CF_ENV.exists():
        env: Dict[str, str] = {}
        for line in CF_ENV.read_text(encoding="utf-8").splitlines():
            line = line.strip()
            if line and not line.startswith("#") and "=" in line:
                k, v = line.split("=", 1)
                env[k.strip()] = v.strip().strip('"').strip("'")
        if env.get("CF_ACCOUNT_ID") and env.get("CF_API_TOKEN"):
            return [{"name": "default", "account_id": env["CF_ACCOUNT_ID"], "api_token": env["CF_API_TOKEN"]}]
    raise RuntimeError("No Cloudflare credentials found in secrets/cloudflare_accounts.json or secrets/cloudflare.env")


def validate_colouring_image(img_bytes: bytes) -> Tuple[bool, str]:
    """Automated quality gate: rejects corrupt, coloured, shaded, or blank outputs."""
    if len(img_bytes) < 20_000:
        return False, f"too_small({len(img_bytes)}B)"
    try:
        with Image.open(io.BytesIO(img_bytes)) as im:
            im.load()
            w, h = im.size
            if w < 500 or h < 600:
                return False, f"lowres({w}x{h})"
            arr = np.asarray(im.convert("RGB"), dtype=np.int16)
    except Exception as exc:
        return False, f"corrupt({exc})"

    spread = arr.max(axis=2) - arr.min(axis=2)
    color_frac = float((spread > 28).mean())
    if color_frac > 0.012:
        return False, f"color_leak({color_frac*100:.1f}%)"

    gray = arr.mean(axis=2)
    white_frac = float((gray > 235).mean())
    ink_frac = float((gray < 100).mean())
    midgray_frac = float(((gray >= 100) & (gray <= 215)).mean())

    if white_frac < 0.65:
        return False, f"low_white({white_frac*100:.1f}%)"
    if ink_frac < 0.025:
        return False, f"too_sparse({ink_frac*100:.1f}%)"
    if ink_frac > 0.28:
        return False, f"heavy_ink({ink_frac*100:.1f}%)"
    if midgray_frac > 0.12:
        return False, f"gray_shading({midgray_frac*100:.1f}%)"

    # Flood-fill topology check: ensure closed outlines and no excessive tiny boxes
    nw = 224
    nh = max(1, int(h * (nw / float(w))))
    sm = Image.fromarray(gray.astype(np.uint8), mode="L").resize((nw, nh), Image.Resampling.BILINEAR)
    grid = (np.asarray(sm) >= 180).astype(np.uint8)
    # Mark exterior touching borders as 2
    stack: List[Tuple[int, int]] = []
    for x in range(nw):
        if grid[0, x] == 1:
            grid[0, x] = 2; stack.append((x, 0))
        if grid[nh - 1, x] == 1:
            grid[nh - 1, x] = 2; stack.append((x, nh - 1))
    for y in range(nh):
        if grid[y, 0] == 1:
            grid[y, 0] = 2; stack.append((0, y))
        if grid[y, nw - 1] == 1:
            grid[y, nw - 1] = 2; stack.append((nw - 1, y))
    while stack:
        cx, cy = stack.pop()
        if cx > 0 and grid[cy, cx - 1] == 1:
            grid[cy, cx - 1] = 2; stack.append((cx - 1, cy))
        if cx + 1 < nw and grid[cy, cx + 1] == 1:
            grid[cy, cx + 1] = 2; stack.append((cx + 1, cy))
        if cy > 0 and grid[cy - 1, cx] == 1:
            grid[cy - 1, cx] = 2; stack.append((cx, cy - 1))
        if cy + 1 < nh and grid[cy + 1, cx] == 1:
            grid[cy + 1, cx] = 2; stack.append((cx, cy + 1))

    tiny_boxes = 0
    usable = 0
    for y in range(1, nh - 1):
        for x in np.flatnonzero(grid[y] == 1):
            if grid[y, x] != 1:
                continue
            st = [(int(x), int(y))]
            grid[y, x] = 3
            area = 0
            while st:
                cx, cy = st.pop()
                area += 1
                if cx > 0 and grid[cy, cx - 1] == 1:
                    grid[cy, cx - 1] = 3; st.append((cx - 1, cy))
                if cx + 1 < nw and grid[cy, cx + 1] == 1:
                    grid[cy, cx + 1] = 3; st.append((cx + 1, cy))
                if cy > 0 and grid[cy - 1, cx] == 1:
                    grid[cy - 1, cx] = 3; st.append((cx, cy - 1))
                if cy + 1 < nh and grid[cy + 1, cx] == 1:
                    grid[cy + 1, cx] = 3; st.append((cx, cy + 1))
            if 2 <= area < 20:
                tiny_boxes += 1
            elif area >= 20:
                usable += 1

    if usable < 5:
        return False, f"open_outline(usable={usable})"
    if tiny_boxes > 55:
        return False, f"too_many_tiny_boxes({tiny_boxes})"

    return True, "ok"


class AccountPool:
    def __init__(self, accounts: List[Dict[str, str]]):
        self.accounts = accounts
        self.exhausted: set[str] = set()
        self.idx = 0
        self.lock = threading.Lock()

    def next_account(self) -> Optional[Dict[str, str]]:
        with self.lock:
            n = len(self.accounts)
            for _ in range(n):
                acc = self.accounts[self.idx % n]
                self.idx += 1
                if acc["account_id"] not in self.exhausted:
                    return acc
            return None

    def mark_exhausted(self, account_id: str) -> None:
        with self.lock:
            self.exhausted.add(account_id)

    def all_exhausted(self) -> bool:
        with self.lock:
            return len(self.exhausted) >= len(self.accounts)


def generate_one(
    pool: AccountPool,
    cat: str,
    slug: str,
    desc: str,
    overwrite: bool = False,
) -> Tuple[str, bool, str]:
    dest_dir = CURATED_DIR / cat
    dest_dir.mkdir(parents=True, exist_ok=True)
    dest = dest_dir / f"{slug}.jpg"
    if not overwrite and dest.exists() and dest.stat().st_size > 20_000:
        return f"{cat}/{slug}", True, "cached"

    prompt = f"{desc} {STYLE_SUFFIX}"
    last_err = "failed"

    for attempt in range(max(3, len(pool.accounts) + 1)):
        acc = pool.next_account()
        if acc is None:
            return f"{cat}/{slug}", False, "all accounts quota exhausted"
        url = f"https://api.cloudflare.com/client/v4/accounts/{acc['account_id']}/ai/run/@cf/black-forest-labs/flux-2-klein-4b"
        try:
            r = httpx.post(
                url,
                headers={"Authorization": f"Bearer {acc['api_token']}"},
                files={
                    "prompt": (None, prompt),
                    "width": (None, "768"),
                    "height": (None, "1024"),
                    "steps": (None, "4"),
                },
                timeout=60,
            )
            if r.status_code == 200:
                if "application/json" in r.headers.get("content-type", ""):
                    img_bytes = base64.b64decode(r.json()["result"]["image"])
                else:
                    img_bytes = r.content
                valid, reason = validate_colouring_image(img_bytes)
                if valid:
                    dest.write_bytes(img_bytes)
                    return f"{cat}/{slug}", True, f"{acc['name']} {len(img_bytes)//1024}KB"
                last_err = f"rejected:{reason}"
                continue
            elif r.status_code in (429, 402):
                pool.mark_exhausted(acc["account_id"])
                last_err = f"quota({r.status_code})"
                continue
            else:
                last_err = f"http_{r.status_code}"
                time.sleep(1.0)
        except Exception as exc:
            last_err = f"exc:{type(exc).__name__}"
            time.sleep(1.0)
    return f"{cat}/{slug}", False, last_err


def append_log(msg: str) -> None:
    try:
        ILLUSTRATIONS_LOG.parent.mkdir(parents=True, exist_ok=True)
        now = datetime.now(timezone.utc).isoformat()
        with ILLUSTRATIONS_LOG.open("a", encoding="utf-8") as fh:
            fh.write(f"[{now}] CF_FLUX {msg}\n")
    except OSError:
        pass


def build_balanced_queue(seen_slugs: set[str], max_items: int) -> List[Tuple[str, str, str]]:
    """
    Orders pending prompts smallest-category-first (round-robin balanced) so every
    non-animal category grows evenly and stays close in drawing count.
    """
    # Count current drawings per category on disk
    cat_counts: Dict[str, int] = {}
    if CURATED_DIR.exists():
        for d in CURATED_DIR.iterdir():
            if d.is_dir():
                cat_counts[d.name] = sum(
                    1 for f in d.iterdir()
                    if f.is_file() and f.suffix.lower() in {".jpg", ".jpeg", ".png", ".webp"}
                )

    # Group unused prompts from PLAN by category (excluding paused 'animals')
    by_cat: Dict[str, List[Tuple[str, str, str]]] = {}
    for cat, slug, desc in PLAN:
        if cat == "animals" or slug in seen_slugs:
            continue
        by_cat.setdefault(cat, []).append((cat, slug, desc))
        cat_counts.setdefault(cat, 0)

    # Also add clean, verified per-category expansion scenes so daily runs stay balanced
    # and never run out of unique drawings when consuming daily Neurons.
    extra_scenes: Dict[str, List[Tuple[str, str]]] = {
        "space-robots": [
            ("friendly-moon-buggy", "Cute smiling lunar rover buggy with big bouncy wheels driving past moon craters and stars."),
            ("happy-satellite-dish", "Cheerful smiling space satellite with wide solar wings floating peacefully among twinkling stars."),
            ("cute-comet-tail-smile", "Big joyful smiling shooting comet streaking smoothly past crescent moon and fluffy star clouds."),
            ("robot-watering-moon-flower", "Sweet gentle round robot holding a tiny watering can tending a blooming star flower on the moon."),
            ("happy-space-station", "Symmetrical kid-friendly orbiting space station with round portholes surrounded by stars and planets."),
            ("friendly-nebula-cloud", "Cute smiling puffy space cloud surrounded by shiny stars, little planets, and swirling sparkles."),
        ],
        "healthy-habits": [
            ("stretching-morning-cat-pose", "Happy child doing a gentle morning stretch on a soft floor mat beside a smiling sun and stars."),
            ("happy-soap-bubbles-sink", "Smiling bathroom sink with a friendly soap dispenser and big floating bubbles and sparkles."),
            ("fresh-berry-smoothie-cup", "Cheerful smiling smoothie cup with a striped straw and cute berries floating beside it."),
            ("putting-on-cosy-coat", "Happy child zipping up a warm cosy coat with big buttons beside fluffy clouds and snowflakes."),
            ("gentle-handkerchief-care", "Cute smiling tissue box decorated with hearts and stars resting on a tidy wooden table."),
            ("happy-water-bottle-stars", "Chunky reusable kids water bottle with a smiling face, flip straw, and floating water drops."),
        ],
        "bedtime-dreams": [
            ("sleepy-star-pillow-hug", "Cute big smiling star-shaped plush pillow resting on a fluffy cloud under twinkling little stars."),
            ("gentle-night-owl-lullaby", "Peaceful sleepy little musical chime mobile hanging with crescent moons, clouds, and soft stars."),
            ("cozy-bedtime-storybook", "Open chunky bedtime picture book with stars, a crescent moon, and fluffy clouds floating softly out."),
            ("warm-moonbeam-window", "Arched cosy bedroom window with a smiling crescent moon shining gentle starbeams onto a soft pillow."),
            ("dream-cloud-train", "Whimsical gentle dream train puffing soft heart-shaped clouds across a starry night sky."),
            ("peaceful-night-lantern", "Charming glowing bedside lantern shaped like a cosy little house surrounded by twinkling stars."),
        ],
        "toys-music": [
            ("happy-toy-accordion", "Cute smiling cartoon accordion instrument with big rounded keys surrounded by floating musical notes."),
            ("cute-wooden-pull-duck", "Classic wooden pull-along toy wheeled cart with a smiling star block sitting inside and a ribbon string."),
            ("happy-maracas-pair", "Two cheerful striped wooden maracas shaking joyfully with floating musical notes and stars."),
            ("cute-toy-tambourine", "Round smiling tambourine with jingling metal bells and flowing ribbons surrounded by music notes."),
            ("happy-toy-trumpet", "Chunky friendly cartoon brass trumpet puffing out big cheerful musical notes and floating stars."),
            ("cute-wooden-abacus", "Classic kid-friendly wooden counting abacus frame with big round beads and smiling star corners."),
        ],
        "under-the-sea": [
            ("happy-sea-anemone-garden", "Whimsical wavy underwater sea anemone cluster with smiling rising bubbles and gentle shells."),
            ("cute-message-in-bottle", "Floating corked glass bottle with a star scroll inside bobbing on gentle ocean waves and bubbles."),
            ("friendly-diving-helmet", "Cute vintage round deep-sea diver helmet resting on soft ocean sand surrounded by bubbles and starfish."),
            ("happy-sandcastle-shells", "Big symmetrical underwater sandcastle decorated with scallop shells, waving flags, and rising bubbles."),
            ("cute-pearl-oyster-smile", "Large open scalloped oyster shell holding a big glowing smiling pearl surrounded by bubbles."),
            ("friendly-undersea-arch", "Natural smooth underwater stone arch framed by waving kelp leaves and floating bubble rings."),
        ],
        "kindness-feelings": [
            ("happy-thank-you-bouquet", "Big cheerful bouquet of smiling flowers wrapped in a ribbon bow surrounded by floating hearts."),
            ("gentle-listening-friends", "Two cute smiling children sitting side by side on a park bench chatting happily under a big heart."),
            ("joyful-high-five-kids", "Two happy young friends giving each other a cheerful high-five surrounded by stars and sparkles."),
            ("calm-rainbow-jar", "Big rounded glass jar filled with layered peaceful clouds, stars, and smiling hearts."),
            ("sharing-umbrella-rain", "Two sweet smiling children happily sharing one big striped umbrella under gentle raindrops and hearts."),
            ("kind-helping-carry-books", "Friendly smiling child happily helping carry a neat stack of picture books with floating hearts."),
        ],
        "family-love": [
            ("family-pancake-breakfast", "Happy smiling parent and child at a cosy kitchen table with a tall stack of pancakes and hearts."),
            ("grandma-baking-pie", "Warm smiling grandmother holding a freshly baked heart-crust pie with a happy grandchild beside her."),
            ("dad-teaching-bike-ride", "Loving father smiling proudly beside his happy child on a kids bicycle with floating stars."),
            ("family-building-sandcastle", "Smiling parent and child sitting together building a big sandy castle under a warm sun."),
            ("cosy-family-movie-couch", "Happy family snuggled together under a big star blanket on a comfy sofa with floating hearts."),
            ("siblings-sharing-umbrella", "Cute older sibling holding an umbrella over a giggling younger sibling under raindrops and hearts."),
        ],
        "world-cultures": [
            ("italian-leaning-tower", "Charming kid-friendly Leaning Tower of Pisa with rounded arches under fluffy clouds and smiling sun."),
            ("spanish-guitar-fan", "Ornate folding hand fan resting beside a friendly acoustic guitar surrounded by flowers and stars."),
            ("african-drum-djembe", "Decorated traditional carved djembe hand drum with geometric patterns and floating musical notes."),
            ("canadian-maple-bridge", "Friendly wooden covered bridge framed by big classic maple leaves and gentle wavy river water."),
            ("indian-lotus-arch", "Graceful symmetrical blooming lotus pond framed by an ornate palace arch and twinkling stars."),
            ("nordic-fjord-sailboat", "Cute wooden sailboat gliding smoothly between tall rounded fjord hills under a smiling sun."),
        ],
        "science-discovery": [
            ("happy-weather-vane-rooftop", "Cute symmetrical rooftop weather vane spinning with N S E W arrows under fluffy clouds and sun."),
            ("kids-bug-observation-jar", "Friendly ventilated glass nature jar with a magnifying lid examining a smiling flower and leaf."),
            ("simple-pulley-bucket", "Educational wooden pulley wheel lifting a cute little bucket of stars with smooth curved rope."),
            ("gears-clockwork-stars", "Four big interlocking cartoon gears turning together smoothly surrounded by sparkles and stars."),
            ("solar-panel-sunshine", "Friendly eco solar panel angled toward a big beaming smiling sun with cheerful rays and clouds."),
            ("moon-phases-banner", "Educational curved row of five gentle moon phases from crescent to full smiling moon with stars."),
        ],
        "sports-games": [
            ("happy-badminton-shuttlecock", "Two crossed badminton rackets with a cute smiling feathered shuttlecock bouncing above with stars."),
            ("cute-gymnastics-ribbon", "Flowing swirling gymnastics ribbon wand looping into a heart shape surrounded by twinkling stars."),
            ("happy-karate-belt-trophy", "Neatly tied martial arts belt resting beside a smiling star medal and sparkles."),
            ("cute-archery-target-stars", "Big symmetrical round bullseye target board with a soft suction-cup arrow and cheerful stars."),
            ("happy-kayak-paddle", "Cute kids kayak boat with a double-ended paddle gliding on smooth ripples under fluffy clouds."),
            ("cute-hopscotch-clouds", "Playful curved hopscotch stepping stones decorated with stars and hearts in a sunny park."),
        ],
        "clothes-accessories": [
            ("cute-denim-overalls", "Adorable kids overalls with big front pocket, chunky buttons, and star patches surrounded by sparkles."),
            ("happy-winter-coat-hood", "Cosy puffy winter parka jacket with fluffy hood trim and heart buttons surrounded by snowflakes."),
            ("cute-flower-sun-dress", "Cheerful sleeveless summer sundress patterned with big daisies and a waist bow."),
            ("happy-swim-shorts-flipflops", "Playful striped beach shorts resting beside a cute pair of flip-flop sandals and a smiling sun."),
            ("cute-star-watch-bracelet", "Chunky smiling kids wristwatch with a star dial resting beside a beaded heart bracelet."),
            ("cosy-striped-sweater", "Chunky knitted crew-neck sweater with wide cozy stripes and a big smiling heart in the center."),
        ],
        "community-helpers": [
            ("friendly-kid-bus-driver", "Smiling young bus driver wearing a neat cap holding a steering wheel with fluffy clouds behind."),
            ("happy-kid-paramedic", "Kind smiling young paramedic holding a chunky first-aid kit with a big heart emblem and stars."),
            ("cheerful-kid-florist", "Happy young florist wearing an apron arranging a big bouquet of blooming daisies and tulips."),
            ("friendly-kid-carpenter", "Smiling young woodworker wearing a tool apron holding a wooden birdhouse and toy hammer."),
            ("happy-kid-scientist-helper", "Cheerful young scientist wearing big safety goggles holding a bubbling star flask with sparkles."),
            ("friendly-kid-recycling-helper", "Smiling young eco helper placing bottles into a neat recycling bin with hearts and clouds."),
        ],
        "cartoons-superheroes": [
            ("happy-bubble-hero-kid", "Cute original cartoon kid superhero blowing giant floating bubbles with cape and star mask."),
            ("silly-bouncy-spring-bot", "Goofy smiling original cartoon spring-legged robot buddy bouncing joyfully among floating stars."),
            ("friendly-star-cape-pup-mascot", "Adorable original cartoon star-emblem plush mascot wearing a flowing superhero cape and clouds."),
            ("cheerful-paintbrush-mascot", "Smiling original cartoon giant paintbrush character wearing chunky sneakers waving with sparkles."),
            ("happy-balloon-kid-hero", "Joyful original cartoon kid hero floating gently with three giant star balloons and puffy clouds."),
            ("friendly-pillow-monster", "Cute goofy huggable square cushion monster with big smiling eyes, tiny horns, and floating hearts."),
        ],
        "holidays-parties": [
            ("happy-confetti-popper", "Giant festive party popper bursting with big smiling stars, hearts, and curly paper streamers."),
            ("cute-lantern-festival-moon", "Cheerful autumn harvest festival lantern hanging beside a big smiling full moon and fluffy clouds."),
            ("festive-holiday-wreath-bow", "Big round festive evergreen wreath decorated with round ornaments, stars, and a giant bow."),
            ("happy-birthday-crown-cake", "Smiling birthday party crown resting beside a cute frosted slice of cake with a lit candle."),
            ("cute-picnic-party-bunting", "Festive outdoor garden party table topped with lemonade pitcher, cupcakes, and triangle bunting."),
            ("happy-new-year-clock", "Big cheerful smiling celebration clock with party hat on top surrounded by stars and sparkles."),
        ],
        "food-treats": [
            ("happy-waffle-berries", "Big crisp round waffle topped with a smiling scoop of ice cream and cute berries with sparkles."),
            ("smiling-smoothie-bowl", "Chunky bowl topped with neat rows of smiling banana slices, berries, and star sprinkles."),
            ("cute-sushi-roll-smile", "Three adorable smiling kawaii rice rolls resting neatly on a little wooden serving tray with stars."),
            ("happy-croissant-smile", "Plump smiling crescent bakery croissant surrounded by tiny floating hearts and sparkles."),
            ("cute-popcorn-bucket", "Classic striped movie popcorn bucket overflowing with big fluffy smiling popcorn puffs and stars."),
            ("happy-cheese-sandwich", "Cute smiling toasted sandwich cut in half with wavy lettuce and little stars around it."),
        ],
        "nature-places": [
            ("happy-meadow-picnic-hill", "Gentle rolling sunny hills dotted with big daisies, a winding footpath, and smiling fluffy clouds."),
            ("cosy-wooden-bird-garden", "Charming garden gazebo arch wrapped in blooming roses beside a stone path and smiling sun."),
            ("happy-stepping-stone-brook", "Peaceful curving stream with big round stepping stones, lily pads, and blooming wildflowers."),
            ("cute-greenhouse-plants", "Charming glass garden greenhouse filled with big smiling potted flowers and hanging baskets."),
            ("sunny-orchard-apple-tree", "Big symmetrical apple tree laden with plump apples and a woven wooden basket resting underneath."),
            ("peaceful-mountain-lake", "Calm mirror lake framed by smooth rounded hills, pine trees, and a bright smiling sun."),
        ],
    }

    for cat, items in extra_scenes.items():
        cat_counts.setdefault(cat, 0)
        for slug, desc in items:
            if slug in seen_slugs:
                continue
            by_cat.setdefault(cat, []).append((cat, slug, desc))

    # Round-robin pick always from the category with the FEWEST drawings
    pending: List[Tuple[str, str, str]] = []
    local_seen = set(seen_slugs)
    while len(pending) < max_items:
        available = [c for c, lst in by_cat.items() if lst]
        if not available:
            break
        # Pick the category with the smallest current count (tie-break alphabetically)
        available.sort(key=lambda c: (cat_counts.get(c, 0), c))
        chosen_cat = available[0]
        cat, slug, desc = by_cat[chosen_cat].pop(0)
        if slug in local_seen:
            continue
        local_seen.add(slug)
        pending.append((cat, slug, desc))
        cat_counts[chosen_cat] = cat_counts.get(chosen_cat, 0) + 1

    return pending


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--limit", type=int, default=200, help="Max new images to generate in this run")
    parser.add_argument("--workers", type=int, default=6, help="Parallel Cloudflare requests across accounts")
    parser.add_argument("--repairs-only", action="store_true", help="Only regenerate broken drawings in REPAIRS")
    parser.add_argument("--exhaust-daily", action="store_true", help="Run through full balanced prompt pool until all daily Neurons are exhausted")
    parser.add_argument("--auto-import", action="store_true", help="Run import_curated.py automatically after generation")
    args = parser.parse_args()

    accounts = load_accounts()
    pool = AccountPool(accounts)

    repairs_marker = ROOT_DIR / "data" / ".tinybox_repairs_done"
    if not args.repairs_only and REPAIRS and not repairs_marker.exists():
        print(f"Running {len(REPAIRS)} queued tiny-box/closed-outline repairs first...")
        rep_ok = 0
        with ThreadPoolExecutor(max_workers=args.workers) as ex:
            futs = [ex.submit(generate_one, pool, c, s, d, True) for c, s, d in REPAIRS]
            for fut in as_completed(futs):
                name, success, info = fut.result()
                if success:
                    rep_ok += 1
                print(f"  [REPAIR] {name}: {'OK' if success else 'ERR'} ({info})")
        if rep_ok == len(REPAIRS):
            repairs_marker.write_text(datetime.now(timezone.utc).isoformat() + "\n", encoding="utf-8")
            append_log(f"auto_repairs_completed={rep_ok}/{len(REPAIRS)}")

    if args.repairs_only:
        pending = list(REPAIRS)
        overwrite = True
    else:
        seen_slugs = set()
        if CURATED_DIR.exists():
            for p in CURATED_DIR.rglob("*"):
                if p.is_file() and p.suffix.lower() in {".jpg", ".jpeg", ".png", ".webp"}:
                    seen_slugs.add(p.stem)

        max_items = 500 if args.exhaust_daily else args.limit
        pending = build_balanced_queue(seen_slugs, max_items)
        overwrite = False

    if not pending:
        print("No pending prompts to generate.")
        return

    print(f"Generating {len(pending)} unique studio illustrations across {len(accounts)} Cloudflare accounts ({args.workers} workers)...")
    ok = 0
    fail = 0
    quota_stops = 0
    t0 = time.time()

    with ThreadPoolExecutor(max_workers=args.workers) as ex:
        futs = [ex.submit(generate_one, pool, c, s, d, overwrite) for c, s, d in pending]
        for fut in as_completed(futs):
            name, success, info = fut.result()
            if success:
                ok += 1
            else:
                fail += 1
                if "quota exhausted" in info:
                    quota_stops += 1
            if (ok + fail) % 5 == 0 or not success or (ok + fail) == len(pending):
                print(f"  [{ok + fail}/{len(pending)}] {name}: {'OK' if success else 'ERR'} ({info}) [{time.time()-t0:.1f}s]")

    elapsed = time.time() - t0
    summary = (
        f"mode={'repairs' if args.repairs_only else ('exhaust_daily' if args.exhaust_daily else 'batch')} "
        f"ok={ok} fail={fail} quota_stops={quota_stops} exhausted_accounts={len(pool.exhausted)}/{len(accounts)} "
        f"elapsed={elapsed:.1f}s"
    )
    print(f"Done! {summary}")
    append_log(summary)

    if args.auto_import and ok > 0:
        print("Running import_curated.py to update catalog & SEO sitemap...")
        subprocess.run([sys.executable, str(ROOT_DIR / "backend" / "import_curated.py")], check=True)


if __name__ == "__main__":
    main()
