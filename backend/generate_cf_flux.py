"""
SnugPaint Multi-Account Studio-Quality Batch Generator (Cloudflare Workers AI FLUX.2-klein-4b)
- Rotates & fails over seamlessly across all accounts in /root/secrets/cloudflare_accounts.json (20,000+ free Neurons/day!)
- Strict 1-category-only global uniqueness (never repeats a subject or filename across categories)
- Uses the user's exact commercial colouring-book prompt (768x1024 portrait, uniform #000000 outlines on #FFFFFF, zero shading/colour/text).
"""
import argparse
import base64
import json
import os
import threading
import time
from concurrent.futures import ThreadPoolExecutor, as_completed
from pathlib import Path
from typing import Dict, List, Optional, Tuple

import httpx

ROOT_DIR = Path(__file__).resolve().parents[1]
CURATED_DIR = ROOT_DIR / "data" / "curated"
ACCOUNTS_FILE = ROOT_DIR / "secrets" / "cloudflare_accounts.json"
CF_ENV = ROOT_DIR / "secrets" / "cloudflare.env"

STYLE_SUFFIX = (
    "Professional children coloring book illustration for ages 3 to 7, portrait vertical composition. "
    "Clean, smooth, thick uniform pure-black outlines (#000000) on 100 percent pure white background (#FFFFFF). "
    "Black-and-white vector line art only. Balanced centered composition with large simple enclosed coloring spaces. "
    "Zero color, zero grey shading, zero gradients, zero shadows, zero hatching, zero textures, zero text, zero letters, zero watermarks."
)

# 100% Globally Unique Scenes Across All 30 Categories (1 category per drawing, zero duplicates!)
PLAN: List[Tuple[str, str, str]] = [
    # 1. Farm Animals (already has 10 -> adding 3 more)
    ("farm-animals", "happy-barn-house", "Charming symmetrical red-style farm barn with big double doors, round hayloft window, and wooden fence beneath a smiling sun."),
    ("farm-animals", "friendly-farm-tractor", "Cute smiling cartoon farm tractor with giant back wheels driving on a smooth meadow hill with two fluffy clouds."),
    ("farm-animals", "cute-mother-hen-chicks", "Cute smiling mother hen sitting happily in a straw nest with two tiny chicks beside her and simple daisies."),
    # 2. Puppies
    ("puppies", "puppy-on-skateboard", "Cute smiling cartoon puppy wearing a neat helmet riding happily on a skateboard with floating hearts and stars."),
    ("puppies", "puppy-picnic-basket", "Cute smiling cartoon puppy sitting on a picnic blanket beside a woven picnic basket and a big apple."),
    ("puppies", "puppy-eating-ice-cream", "Cute smiling cartoon puppy sitting happily holding a single-scoop ice cream cone with two floating hearts."),
    ("puppies", "puppy-on-garden-swing", "Cute smiling cartoon puppy sitting happily on a wooden rope swing hanging between two leafy branches with a smiling sun."),
    ("puppies", "puppy-catching-frisbee", "Playful smiling cartoon puppy leaping happily in grass toward a round flying frisbee beneath fluffy clouds."),
    # 3. Kittens
    ("kittens", "kitten-sleeping-pillow", "Cute peaceful cartoon kitten curled up sleeping on a big round polka-dot pillow with two floating hearts."),
    ("kittens", "kitten-birthday-cake", "Cute smiling cartoon kitten wearing a striped party hat sitting behind a simple birthday cake with one big candle."),
    ("kittens", "kitten-milk-bowl", "Cute smiling cartoon kitten sitting happily beside a round milk bowl with a little fish shape on it and two stars."),
    ("kittens", "kitten-in-rain-boots", "Cute smiling cartoon kitten peeking happily out of a big pair of rain boots with two simple daisies."),
    ("kittens", "kitten-fishing-pond", "Cute smiling cartoon kitten sitting by a little pond holding a simple fishing pole with a smiling sun above."),
    # 4. Dinosaurs
    ("dinosaurs", "friendly-t-rex-smile", "Cute chubby smiling cartoon baby T-Rex dinosaur waving happily in a sunny valley with two simple palm trees."),
    ("dinosaurs", "happy-stegosaurus", "Cute smiling cartoon baby stegosaurus dinosaur with big rounded back plates standing in a meadow with fluffy clouds."),
    ("dinosaurs", "flying-pterodactyl", "Cute smiling cartoon baby pterodactyl gliding happily among fluffy clouds and a smiling sun."),
    ("dinosaurs", "ankylosaurus-flower", "Cute smiling cartoon baby ankylosaurus dinosaur sniffing a big simple daisy flower in a sunny meadow."),
    ("dinosaurs", "dino-birthday-hat", "Cute smiling cartoon baby dinosaur wearing a polka-dot party hat holding a balloon in sunny grass."),
    # 5. Ocean Friends
    ("ocean-friends", "jumping-happy-dolphin", "Cute smiling cartoon dolphin leaping joyfully over gentle ocean waves beneath a smiling sun and fluffy clouds."),
    ("ocean-friends", "smiling-baby-seal", "Cute smiling cartoon baby seal balancing a big striped beach ball on its nose on a smooth rock."),
    ("ocean-friends", "cute-clownfish-coral", "Cute smiling cartoon clownfish with wide smooth stripes swimming among simple round bubbles and smooth coral."),
    ("ocean-friends", "happy-ocean-crab", "Cute symmetrical smiling cartoon crab with big round claws standing on smooth sand with two seashells."),
    ("ocean-friends", "friendly-seahorse", "Cute smiling cartoon seahorse with a curled tail swimming upright among big round bubbles and simple seaweed."),
    # 6. Space & Rockets
    ("space-rockets", "smiling-planet-saturn", "Large symmetrical smiling cartoon ringed planet Saturn floating centered among twinkling stars and a crescent moon."),
    ("space-rockets", "cute-space-rover", "Cute smiling cartoon moon rover vehicle with big round wheels and an antenna driving on a smooth cratered moon."),
    ("space-rockets", "sleeping-crescent-moon", "Cute peaceful smiling crescent moon wearing a cosy nightcap with hanging stars around it."),
    ("space-rockets", "space-dog-helmet", "Cute smiling cartoon astronaut puppy wearing a round glass space helmet floating happily with big stars."),
    ("space-rockets", "shooting-comet-star", "Large cute smiling shooting star comet with a smooth curved tail flying across a starry sky."),
    # 7. Magic Castles
    ("magic-castles", "friendly-little-knight", "Cute smiling cartoon little knight wearing a simple rounded helmet holding a heart shield standing by a castle gate."),
    ("magic-castles", "magic-mirror-stars", "Large symmetrical ornate fairytale hand mirror with a simple heart frame surrounded by twinkling stars."),
    ("magic-castles", "royal-castle-bridge", "Charming symmetrical arched stone bridge over a gentle stream leading to a little fairytale tower with clouds."),
    ("magic-castles", "princess-tower-window", "Cute fairytale castle tower with a pointed roof, waving flag, arched balcony window, and climbing simple flowers."),
    ("magic-castles", "golden-treasure-chest", "Cute symmetrical open wooden treasure chest overflowing with big simple round coins and diamond gems."),
    # 8. Vehicles & Trains
    ("vehicles-trains", "happy-police-car", "Cute smiling cartoon police car with a round siren light on top and big round wheels on a smooth road with clouds."),
    ("vehicles-trains", "friendly-ice-cream-truck", "Cute cartoon ice cream truck with a big ice cream cone sign on the roof and round wheels beneath a smiling sun."),
    ("vehicles-trains", "cute-racing-car", "Cute smiling cartoon race car with a sleek curved body, big round wheels, and a small checkered flag beside it."),
    ("vehicles-trains", "happy-bicycle-basket", "Cute cartoon kids bicycle with a front woven basket holding three big daisies on a smooth park path."),
    ("vehicles-trains", "friendly-garbage-truck", "Cute smiling cartoon recycling truck with big round wheels driving along a smooth road with fluffy clouds."),
    # 9. Unicorns & Fairies
    ("unicorns-fairies", "unicorn-cupcake-party", "Cute smiling cartoon baby unicorn wearing a party hat sitting beside a big swirled cupcake with stars."),
    ("unicorns-fairies", "sleeping-baby-unicorn", "Cute peaceful baby unicorn curled up sleeping on a big fluffy cloud beneath a smiling crescent moon."),
    ("unicorns-fairies", "unicorn-flower-crown", "Cute smiling cartoon baby unicorn wearing a simple daisy flower crown standing centered in a sunny meadow."),
    ("unicorns-fairies", "fairy-magic-wand", "Large symmetrical sparkling fairy star wand with flowing ribbons and twinkling stars around it."),
    ("unicorns-fairies", "unicorn-castle-cloud", "Cute smiling baby unicorn prancing happily in front of a little cloud castle with a rainbow above."),
    # 10. Jungle Safari
    ("jungle-safari", "playful-baby-monkey", "Cute smiling cartoon baby monkey hanging happily from a smooth jungle vine holding a big banana."),
    ("jungle-safari", "happy-striped-zebra", "Cute smiling cartoon baby zebra with wide smooth stripes standing centered in sunny grass with a smiling sun."),
    ("jungle-safari", "friendly-baby-hippo", "Cute smiling cartoon baby hippo sitting happily in a calm river pool with two lily pads and clouds."),
    ("jungle-safari", "smiling-jungle-tiger", "Cute smiling cartoon baby tiger cub with simple stripes sitting centered among two large jungle leaves."),
    ("jungle-safari", "cute-baby-koala", "Cute smiling cartoon baby koala hugging a smooth eucalyptus tree branch with simple round leaves."),
    # 11. Forest Friends
    ("forest-woodland", "happy-bushy-squirrel", "Cute smiling cartoon squirrel with a big curled fluffy tail holding a large acorn centered on grass."),
    ("forest-woodland", "friendly-baby-raccoon", "Cute smiling cartoon baby raccoon with a striped tail sitting happily beside a smooth tree stump and mushrooms."),
    ("forest-woodland", "cute-forest-bear-cub", "Cute smiling cartoon forest bear cub sitting happily beside a round honey pot with two simple flowers."),
    ("forest-woodland", "smiling-little-beaver", "Cute smiling cartoon beaver with a flat patterned tail sitting happily beside a calm woodland pond."),
    ("forest-woodland", "baby-badger-meadow", "Cute smiling cartoon baby badger sitting centered among two woodland ferns and a smiling sun."),
    # 12. Arctic Animals
    ("arctic-animals", "happy-baby-walrus", "Cute smiling cartoon baby walrus with tiny rounded tusks resting happily on a smooth ice floe with snowflakes."),
    ("arctic-animals", "cute-arctic-fox", "Cute smiling cartoon fluffy arctic fox sitting centered on gentle snow hills with two big snowflakes."),
    ("arctic-animals", "friendly-narwhal-whale", "Cute smiling cartoon narwhal whale with a neat spiral horn swimming in calm icy waves with bubbles."),
    ("arctic-animals", "cosy-igloo-house", "Charming symmetrical round snow igloo with neat ice blocks and an arched doorway beneath falling snowflakes."),
    ("arctic-animals", "reindeer-cosy-scarf", "Cute smiling cartoon baby reindeer with simple antlers wearing a cosy striped scarf on snowy hills."),
    # 13. Butterflies & Bugs
    ("butterflies-bugs", "happy-bumblebee-flower", "Cute smiling chubby cartoon bumblebee with wide stripes hovering happily above a giant daisy flower."),
    ("butterflies-bugs", "smiling-caterpillar", "Cute smiling cartoon caterpillar made of big round segments crawling happily along a smooth leafy branch."),
    ("butterflies-bugs", "friendly-garden-snail", "Cute smiling cartoon snail with a big smooth spiral shell gliding along grass beside a little mushroom."),
    ("butterflies-bugs", "cute-dragonfly-pond", "Large symmetrical cute smiling cartoon dragonfly with big rounded wings hovering above a calm lily pad."),
    ("butterflies-bugs", "happy-ant-picnic", "Cute smiling cartoon little ant carrying a big round cherry centered on grass with two flowers."),
    # 14. Birds & Owls
    ("birds-owls", "proud-peacock-feathers", "Cute symmetrical smiling cartoon baby peacock with big simple fanned tail feathers decorated with round spots."),
    ("birds-owls", "happy-tropical-parrot", "Cute smiling cartoon parrot perched happily on a smooth tropical branch with two big leaves."),
    ("birds-owls", "cute-pink-flamingo", "Cute smiling cartoon baby flamingo standing gracefully on one leg in shallow water with simple reeds."),
    ("birds-owls", "friendly-toucan-branch", "Cute smiling cartoon toucan with a big smooth curved beak perched on a branch with two leaves."),
    ("birds-owls", "happy-robin-birdhouse", "Cute smiling cartoon little bird perched happily outside a cosy wooden birdhouse with a round entrance."),
    # 15. Bunnies & Rabbits
    ("bunnies-rabbits", "bunny-easter-egg", "Cute smiling cartoon bunny hugging a giant decorated egg with simple stripes and polka dots."),
    ("bunnies-rabbits", "bunny-riding-scooter", "Cute smiling cartoon bunny with tall ears riding happily on a little kids scooter with stars."),
    ("bunnies-rabbits", "sleeping-bunny-moon", "Cute peaceful baby bunny sleeping on a soft cloud beneath a smiling crescent moon and stars."),
    ("bunnies-rabbits", "bunny-watering-flowers", "Cute smiling cartoon bunny holding a small watering can watering two giant daisies in a sunny garden."),
    ("bunnies-rabbits", "bunny-picnic-carrot", "Cute smiling cartoon bunny sitting on a checkered blanket with two big carrots and a smiling sun."),
    # 16. Teddy Bears
    ("teddy-bears", "teddy-bear-heart", "Cute symmetrical cartoon plush teddy bear hugging a big smooth heart centered with twinkling stars."),
    ("teddy-bears", "teddy-bear-bedtime", "Cute smiling cartoon teddy bear wearing a cosy nightcap sitting on a fluffy cloud with a crescent moon."),
    ("teddy-bears", "teddy-bear-tea-party", "Cute smiling cartoon teddy bear sitting beside a round teapot and teacup on a small table."),
    ("teddy-bears", "teddy-bear-gift-box", "Cute smiling cartoon teddy bear peeking happily out of a big square gift box with a large ribbon bow."),
    ("teddy-bears", "teddy-bear-umbrella", "Cute smiling cartoon teddy bear holding a cute striped umbrella in gentle raindrops."),
    # 17. Mermaids & Shells
    ("mermaids-shells", "mermaid-with-seahorse", "Cute smiling cartoon little mermaid waving happily beside a friendly little seahorse and big round bubbles."),
    ("mermaids-shells", "mermaid-treasure-pearl", "Cute smiling cartoon little mermaid sitting beside an open clam shell holding a big glowing pearl."),
    ("mermaids-shells", "happy-starfish-reef", "Large symmetrical cute smiling starfish resting on smooth ocean sand with two scalloped shells and bubbles."),
    ("mermaids-shells", "mermaid-dolphin-friend", "Cute smiling cartoon little mermaid swimming happily alongside a cute baby dolphin with round bubbles."),
    ("mermaids-shells", "coral-castle-undersea", "Charming symmetrical underwater sandcastle with pointed towers, flags, and a cute starfish beside it."),
    # 18. Friendly Dragons
    ("friendly-dragons", "dragon-reading-book", "Cute smiling cartoon baby dragon sitting comfortably reading a big open storybook with twinkling stars."),
    ("friendly-dragons", "flying-baby-dragon", "Cute smiling cartoon baby dragon flapping its little wings happily among fluffy clouds and a rainbow."),
    ("friendly-dragons", "dragon-hatching-egg", "Cute smiling cartoon baby dragon peeking happily out of a big cracked scaly egg in sunny grass."),
    ("friendly-dragons", "dragon-castle-friend", "Cute smiling cartoon baby dragon waving happily in front of a little stone tower with a waving flag."),
    ("friendly-dragons", "dragon-birthday-cake", "Cute smiling cartoon baby dragon wearing a party hat blowing out one candle on a simple birthday cake."),
    # 19. Queens & Crowns
    ("queens-crowns", "queen-garden-roses", "Cute smiling cartoon little queen holding a bouquet of three big simple flowers in a sunny castle garden."),
    ("queens-crowns", "royal-tiara-hearts", "Large symmetrical sparkling princess tiara decorated with simple hearts and stars centered on the page."),
    ("queens-crowns", "queen-with-puppy", "Cute smiling cartoon little queen wearing a royal crown petting a tiny smiling puppy beside her."),
    ("queens-crowns", "royal-glass-slipper", "Cute symmetrical fairytale royal shoe with a neat bow on top surrounded by twinkling stars and hearts."),
    ("queens-crowns", "queen-rainbow-castle", "Cute smiling cartoon little queen waving happily on a garden path with a big rainbow arching behind."),
    # 20. Wizards & Magic
    ("wizards-magic", "magic-potion-bottle", "Large symmetrical round magic potion bottle with a cork stopper, heart label, and floating sparkles."),
    ("wizards-magic", "wizard-flying-broom", "Cute smiling cartoon little wizard wearing a starry hat riding happily on a broomstick among fluffy clouds."),
    ("wizards-magic", "magic-crystal-ball", "Large symmetrical crystal ball on a neat ornate stand with a smiling crescent moon and stars inside."),
    ("wizards-magic", "wizard-spell-book", "Large open magical storybook lying centered with sparkling stars and a tiny smiling cloud floating above."),
    ("wizards-magic", "wizard-cat-hat", "Cute smiling cartoon kitten wearing an oversized starry wizard hat sitting beside a tiny star wand."),
    # 21. Friendly Robots
    ("robots-gears", "dancing-music-robot", "Cute smiling cartoon robot dancing happily with raised arms and simple musical notes around it."),
    ("robots-gears", "robot-dog-pet", "Cute smiling cartoon robot puppy with rounded ears, antenna tail, and heart button on its collar."),
    ("robots-gears", "rocket-pack-robot", "Cute smiling cartoon robot flying happily with a simple jetpack among two fluffy clouds and stars."),
    ("robots-gears", "robot-painting-easel", "Cute smiling cartoon robot holding a paintbrush standing beside a simple wooden art easel."),
    ("robots-gears", "giant-gear-robot", "Cute symmetrical round-headed robot with big simple gear shapes on its belly waving hello."),
    # 22. Big Diggers
    ("construction-trucks", "happy-cement-mixer", "Cute smiling cartoon cement mixer truck with a striped spinning drum and big round wheels on a road."),
    ("construction-trucks", "friendly-bulldozer", "Cute smiling cartoon bulldozer with a big front blade and rounded tracks pushing a smooth mound of dirt."),
    ("construction-trucks", "tall-crane-truck", "Cute smiling cartoon crane truck lifting a big square building block beneath fluffy clouds and a sun."),
    ("construction-trucks", "happy-steamroller", "Cute smiling cartoon road roller with a giant front cylinder wheel and smiling cab on a smooth road."),
    ("construction-trucks", "forklift-lifting-box", "Cute smiling cartoon forklift truck carrying a neat gift box with a bow on its forks."),
    # 23. Planes & Sky
    ("airplanes-sky", "happy-helicopter-sky", "Cute smiling cartoon helicopter with a big top rotor flying happily among two fluffy clouds."),
    ("airplanes-sky", "friendly-jumbo-jet", "Cute smiling cartoon passenger airplane with rounded wings flying joyfully above fluffy clouds and a sun."),
    ("airplanes-sky", "cute-blimp-airship", "Cute smiling cartoon rounded airship blimp with a neat tail fin floating peacefully among fluffy clouds."),
    ("airplanes-sky", "paper-airplane-stars", "Large cute cartoon glider plane flying along a looping dotted trail with fluffy clouds and stars."),
    ("airplanes-sky", "seaplane-on-water", "Cute smiling cartoon seaplane with pontoons floating happily on gentle lake waves with a smiling sun."),
    # 24. Boats & Ships
    ("boats-ships", "friendly-submarine", "Cute smiling cartoon yellow-style submarine with three round porthole windows and periscope underwater with bubbles."),
    ("boats-ships", "happy-pirate-ship", "Cute cartoon pirate ship with big curved sails, a smiling skull-free star flag, and gentle ocean waves."),
    ("boats-ships", "cute-paddle-boat", "Cute smiling cartoon river paddle boat with a big spoked side wheel floating on calm waves."),
    ("boats-ships", "friendly-lighthouse-boat", "Tall symmetrical striped lighthouse on a smooth rocky island with a tiny sailboat on calm waves."),
    ("boats-ships", "happy-rowboat-ducks", "Cute wooden rowboat with two oars floating gently on a pond beside two tiny lily pads."),
    # 25. Yummy Treats
    ("yummy-treats", "smiling-frosted-donut", "Large symmetrical cute smiling cartoon donut with wavy frosting and simple round sprinkles centered."),
    ("yummy-treats", "happy-birthday-cake", "Large symmetrical two-tier birthday cake with wavy icing and three big candles centered with stars."),
    ("yummy-treats", "cute-popsicle-smile", "Large symmetrical cute smiling striped ice pop popsicle on a wooden stick centered with floating hearts."),
    ("yummy-treats", "happy-pancake-stack", "Cute smiling stack of three fluffy pancakes topped with a pat of butter and syrup drip on a plate."),
    ("yummy-treats", "smiling-cookie-jar", "Cute symmetrical glass cookie jar filled with big round chocolate-chip cookies centered with hearts."),
    # 26. Fruits & Berries
    ("fruits-berries", "happy-watermelon-slice", "Large symmetrical cute smiling cartoon watermelon wedge slice with simple teardrop seeds centered."),
    ("fruits-berries", "smiling-red-apple", "Large symmetrical cute smiling cartoon apple with a smooth stem and single leaf centered with two stars."),
    ("fruits-berries", "happy-bunch-bananas", "Cute smiling cartoon bunch of three smooth curved bananas centered with two twinkling stars."),
    ("fruits-berries", "cute-cherry-pair", "Large symmetrical pair of cute smiling cherries joined by a curved stem and single leaf centered."),
    ("fruits-berries", "friendly-orange-slice", "Large symmetrical cute smiling cartoon orange fruit with a leafy top beside a neat half-slice."),
    # 27. Flowers & Garden
    ("flowers-garden", "happy-tulip-pot", "Large symmetrical cute smiling tulip flower growing in a neat striped flower pot centered with clouds."),
    ("flowers-garden", "cute-cactus-flower", "Cute smiling cartoon round cactus in a terracotta pot with one big blooming flower on top."),
    ("flowers-garden", "daisy-bouquet-ribbon", "Charming symmetrical bouquet of five big simple daisies tied together with a neat ribbon bow."),
    ("flowers-garden", "happy-rose-bud", "Large symmetrical cute smiling cartoon rose with wide smooth petals and two leaves on a stem."),
    ("flowers-garden", "garden-wheelbarrow", "Cute cartoon garden wheelbarrow overflowing with big simple flowers beneath a smiling sun."),
    # 28. Cosy Villages
    ("cosy-villages", "happy-windmill-hill", "Charming symmetrical storybook windmill with four big wide sails standing on a grassy flower hill."),
    ("cosy-villages", "cosy-treehouse-ladder", "Cute wooden treehouse built in the wide branches of a leafy tree with a neat rope ladder."),
    ("cosy-villages", "cute-bakery-shop", "Charming symmetrical little village bakery shop with a striped awning, big display window, and cupcake sign."),
    ("cosy-villages", "village-water-bridge", "Cute arched stone footbridge crossing a gentle brook with two round bushes and fluffy clouds."),
    ("cosy-villages", "cosy-camping-tent", "Cute symmetrical triangular camping tent pitched on a meadow hill beneath a smiling moon and stars."),
    # 29. Rainbows & Sky
    ("weather-rainbows", "happy-smiling-sun", "Large symmetrical cute smiling sun with big rounded sunbeams centered among two fluffy clouds."),
    ("weather-rainbows", "cute-snow-cloud", "Cute smiling fluffy winter cloud gently dropping big symmetrical snowflakes over smooth snowy hills."),
    ("weather-rainbows", "rainbow-kite-sky", "Large symmetrical diamond kite with a bow-tied tail flying joyfully among fluffy clouds and a sun."),
    ("weather-rainbows", "happy-crescent-clouds", "Cute smiling crescent moon nestled gently on a big fluffy cloud surrounded by five-point stars."),
    ("weather-rainbows", "sunny-pinwheel-breeze", "Large symmetrical smiling garden pinwheel on a stick spinning happily beneath fluffy clouds."),
    # 30. Music & Toys
    ("music-toys", "happy-toy-guitar", "Large symmetrical cute cartoon acoustic guitar with big round sound hole centered with musical notes."),
    ("music-toys", "cute-stacking-blocks", "Cute neat pyramid of six large smooth wooden toy blocks decorated with stars and hearts."),
    ("music-toys", "happy-xylophone-mallets", "Cute cartoon kids xylophone with six wide smooth bars and two round-tipped mallets with music notes."),
    ("music-toys", "smiling-beach-ball", "Large symmetrical cute smiling striped beach ball bouncing happily with two twinkling stars."),
    ("music-toys", "cute-toy-spinning-top", "Large symmetrical classic striped spinning top toy spinning neatly with simple sparkle stars."),
]


class AccountPool:
    def __init__(self, accounts: List[Dict[str, str]]):
        self.accounts = accounts
        self.exhausted = set()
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


def load_accounts() -> List[Dict[str, str]]:
    if ACCOUNTS_FILE.exists():
        data = json.loads(ACCOUNTS_FILE.read_text(encoding="utf-8"))
        if isinstance(data, list) and data:
            return data
    if CF_ENV.exists():
        env = {}
        for line in CF_ENV.read_text().splitlines():
            if "=" in line and not line.strip().startswith("#"):
                k, v = line.strip().split("=", 1)
                env[k] = v
        if env.get("CF_ACCOUNT_ID") and env.get("CF_API_TOKEN"):
            return [{"name": "cf-1", "account_id": env["CF_ACCOUNT_ID"], "api_token": env["CF_API_TOKEN"]}]
    raise RuntimeError("No Cloudflare credentials found in /root/secrets/")


def generate_one(pool: AccountPool, cat: str, slug: str, desc: str) -> Tuple[str, bool, str]:
    dest_dir = CURATED_DIR / cat
    dest_dir.mkdir(parents=True, exist_ok=True)
    dest = dest_dir / f"{slug}.jpg"
    if dest.exists() and dest.stat().st_size > 10_000:
        return f"{cat}/{slug}", True, "cached"

    prompt = f"{desc} {STYLE_SUFFIX}"
    for _ in range(len(pool.accounts) + 1):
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
                if len(img_bytes) > 10_000:
                    dest.write_bytes(img_bytes)
                    return f"{cat}/{slug}", True, f"{acc['name']} {len(img_bytes)//1024}KB"
            elif r.status_code in (429, 402):
                pool.mark_exhausted(acc["account_id"])
                continue
            else:
                time.sleep(1.0)
        except Exception as e:
            time.sleep(1.0)
    return f"{cat}/{slug}", False, "failed"


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--limit", type=int, default=150, help="Max new images to generate in this run")
    parser.add_argument("--workers", type=int, default=6, help="Parallel Cloudflare requests across accounts")
    args = parser.parse_args()

    accounts = load_accounts()
    pool = AccountPool(accounts)

    seen_slugs = set()
    if CURATED_DIR.exists():
        for p in CURATED_DIR.rglob("*"):
            if p.is_file() and p.suffix.lower() in {".jpg", ".jpeg", ".png", ".webp"}:
                seen_slugs.add(p.stem)

    pending = []
    for cat, slug, desc in PLAN:
        if slug in seen_slugs:
            continue
        seen_slugs.add(slug)
        pending.append((cat, slug, desc))
        if len(pending) >= args.limit:
            break

    print(f"Generating {len(pending)} unique studio illustrations across {len(accounts)} Cloudflare accounts ({args.workers} workers)...")
    ok = 0
    fail = 0
    t0 = time.time()

    with ThreadPoolExecutor(max_workers=args.workers) as ex:
        futs = [ex.submit(generate_one, pool, c, s, d) for c, s, d in pending]
        for fut in as_completed(futs):
            name, success, info = fut.result()
            if success:
                ok += 1
            else:
                fail += 1
            if (ok + fail) % 10 == 0 or not success or (ok + fail) == len(pending):
                print(f"  [{ok + fail}/{len(pending)}] {name}: {'OK' if success else 'ERR'} ({info}) [{time.time()-t0:.1f}s]")

    print(f"Done! Generated {ok} new images, {fail} failed in {time.time()-t0:.1f}s.")


if __name__ == "__main__":
    main()
