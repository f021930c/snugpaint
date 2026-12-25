"""
SnugPaint Resumable Studio-Quality Batch Generator (Cloudflare Workers AI FLUX.2-klein-4b)
- 100% Free tier (10,000 Neurons/day on Cloudflare Workers AI)
- Strict 1-category-only global uniqueness (never repeats a subject or filename across categories)
- Uses the user's exact professional children's colouring book standards (3:4 portrait, pure black
  #000000 uniform outlines on 100% pure white #FFFFFF background, zero colour/shading/text).
"""
import argparse
import base64
import os
import sys
import time
from concurrent.futures import ThreadPoolExecutor, as_completed
from pathlib import Path
from typing import List, Tuple

import httpx

ROOT_DIR = Path(__file__).resolve().parents[1]
CURATED_DIR = ROOT_DIR / "data" / "curated"
CF_ENV = ROOT_DIR / "secrets" / "cloudflare.env"

STYLE_SUFFIX = (
    "Professional children coloring book illustration for ages 3 to 7, portrait vertical composition. "
    "Clean, smooth, thick uniform pure-black outlines (#000000) on 100 percent pure white background (#FFFFFF). "
    "Black-and-white vector line art only. Symmetrical balanced centered composition with large simple enclosed coloring spaces. "
    "Zero color, zero grey shading, zero gradients, zero shadows, zero hatching, zero textures, zero text, zero letters, zero watermarks."
)

# 30 Distinct Categories with 100% Globally Unique Subjects (never repeated across categories!)
PLAN: List[Tuple[str, str, str]] = [
    # New categories (21 new categories to reach 30 total!)
    ("jungle-safari", "cute-baby-elephant", "Cute smiling cartoon baby elephant standing centered in a sunny meadow with two simple daisies, puffy cloud, and smiling sun."),
    ("jungle-safari", "happy-baby-lion", "Cute smiling cartoon baby lion cub with a fluffy round mane sitting centered in sunny grass with two simple flowers and a smiling sun."),
    ("jungle-safari", "friendly-tall-giraffe", "Cute smiling cartoon baby giraffe with big simple spots standing centered beside a simple palm tree, puffy cloud, and smiling sun."),
    ("forest-woodland", "smiling-baby-fox", "Cute smiling cartoon baby fox with a big fluffy tail sitting centered in a woodland clearing with two mushrooms and a smiling sun."),
    ("forest-woodland", "happy-baby-deer", "Cute smiling cartoon baby fawn deer with big gentle eyes standing centered among two simple flowers, rolling hills, and fluffy clouds."),
    ("forest-woodland", "cute-hedgehog-apple", "Cute smiling cartoon hedgehog holding a big simple apple centered on grass with two leaves and fluffy clouds."),
    ("arctic-animals", "happy-baby-penguin", "Cute smiling cartoon baby penguin wearing a cosy striped scarf standing centered on gentle snow hills with two snowflakes."),
    ("arctic-animals", "friendly-polar-bear", "Cute smiling cartoon baby polar bear cub sitting centered on a smooth ice hill with fluffy clouds and a smiling sun."),
    ("butterflies-bugs", "happy-garden-butterfly", "Large symmetrical cute smiling cartoon butterfly with big simple heart spots on its wings centered above two daisies."),
    ("butterflies-bugs", "smiling-ladybug-leaf", "Cute smiling cartoon ladybug with large round spots sitting centered on a big smooth leaf with two little flowers."),
    ("birds-owls", "cute-baby-owl", "Cute smiling cartoon baby owl with big round eyes perched centered on a smooth tree branch with a smiling crescent moon and stars."),
    ("birds-owls", "happy-bluebird-nest", "Cute smiling cartoon little songbird sitting happily in a cosy round nest with two leaves and fluffy clouds."),
    ("bunnies-rabbits", "happy-bunny-carrot", "Cute smiling cartoon fluffy bunny with tall ears holding a big carrot centered in a sunny flower meadow."),
    ("bunnies-rabbits", "bunny-flower-basket", "Cute smiling cartoon baby rabbit peeking happily out of a simple woven basket with two daisies and floating hearts."),
    ("teddy-bears", "teddy-bear-bowtie", "Cute smiling cartoon plush teddy bear wearing a neat big bowtie sitting centered with two stars and floating hearts."),
    ("teddy-bears", "teddy-bear-balloon", "Cute smiling cartoon teddy bear holding a big round balloon centered on grass with fluffy clouds and a smiling sun."),
    ("mermaids-shells", "friendly-little-mermaid", "Cute smiling cartoon little mermaid with a neat shell crown sitting on a smooth rock with big bubbles and a starfish."),
    ("mermaids-shells", "happy-pearl-seashell", "Large symmetrical open scalloped seashell with a smiling round pearl inside centered on ocean sand with two starfish and bubbles."),
    ("friendly-dragons", "baby-dragon-crown", "Cute smiling chubby cartoon baby dragon with little wings wearing a tiny royal crown sitting centered on a grassy hill."),
    ("friendly-dragons", "happy-dragon-hearts", "Cute smiling cartoon baby dragon puffing two simple heart shapes into the sky with fluffy clouds and a smiling sun."),
    ("queens-crowns", "royal-jewel-crown", "Large symmetrical royal princess crown decorated with big simple round and diamond jewels centered with twinkling stars."),
    ("queens-crowns", "smiling-little-queen", "Cute smiling cartoon little queen wearing a simple royal crown and puffy gown holding a flower centered in a sunny garden."),
    ("wizards-magic", "magic-wizard-hat", "Large symmetrical cartoon wizard hat decorated with a big centered star and neat band with a starry magic wand beside it."),
    ("wizards-magic", "friendly-little-wizard", "Cute smiling cartoon little wizard wearing a starry pointed hat holding a magic star wand centered with twinkling stars."),
    ("robots-gears", "happy-square-robot", "Cute smiling cartoon friendly robot with a round antenna, big buttons on its chest, and wavy arms standing centered with stars."),
    ("robots-gears", "cute-helper-bot", "Cute smiling cartoon round helper robot holding a simple flower centered on a smooth floor with two floating hearts."),
    ("construction-trucks", "happy-dump-truck", "Cute smiling cartoon dump truck with big round wheels and a raised back bed on a smooth road with fluffy clouds and a smiling sun."),
    ("construction-trucks", "friendly-yellow-digger", "Cute smiling cartoon excavator digger truck with a big scoop arm and round wheels on a smooth hill with fluffy clouds."),
    ("airplanes-sky", "happy-biplane-clouds", "Cute smiling cartoon propeller airplane flying centered through two fluffy clouds with a smiling sun above."),
    ("airplanes-sky", "striped-hot-air-balloon", "Large symmetrical cartoon hot air balloon with wide curved stripes floating centered among two fluffy clouds and stars."),
    ("boats-ships", "happy-sailboat-waves", "Cute symmetrical cartoon sailboat with two big triangular sails floating centered on gentle ocean waves with a smiling sun."),
    ("boats-ships", "friendly-tugboat-puff", "Cute smiling cartoon tugboat with a round smokestack puffing a heart cloud on gentle waves with fluffy clouds."),
    ("yummy-treats", "giant-cherry-cupcake", "Large symmetrical cute smiling cartoon cupcake with fluffy swirled frosting and a big cherry on top centered with floating hearts."),
    ("yummy-treats", "happy-ice-cream-cone", "Large symmetrical cute smiling triple-scoop ice cream cone with a waffle pattern centered with twinkling stars."),
    ("fruits-berries", "smiling-strawberry", "Large symmetrical cute smiling cartoon strawberry with simple seeds and leafy crown centered with two tiny flowers."),
    ("fruits-berries", "happy-pineapple-sun", "Large symmetrical cute smiling cartoon pineapple wearing neat sunglasses centered with simple leaves and stars."),
    ("flowers-garden", "giant-smiling-sunflower", "Large symmetrical cute smiling cartoon sunflower with wide petals in a neat flower pot centered with two fluffy clouds."),
    ("flowers-garden", "cosy-watering-can", "Cute smiling cartoon garden watering can with three big daisy flowers blooming out of the top centered on grass."),
    ("cosy-villages", "cosy-village-cottage", "Charming symmetrical cartoon storybook cottage with a round wooden door, two square windows, chimney, and garden path."),
    ("cosy-villages", "mushroom-fairy-house", "Cute symmetrical spotted mushroom cottage with a round arched door and round window surrounded by two simple flowers."),
    ("weather-rainbows", "rainbow-smiling-clouds", "Large symmetrical arched rainbow connecting two cute smiling fluffy clouds centered with twinkling stars above."),
    ("weather-rainbows", "happy-sun-raindrops", "Cute smiling umbrella open centered beneath a happy cloud with big simple raindrops and two puddle flowers."),
    ("music-toys", "happy-toy-drum", "Large symmetrical cartoon marching drum with neat zigzag stripes and two drumsticks centered with simple musical notes."),
    ("music-toys", "cute-rocking-horse", "Cute smiling cartoon wooden rocking horse toy with a neat saddle centered with two stars and floating hearts."),

    # Top up existing categories that only had 1-2 pages so every category has multiple unique drawings!
    ("space-rockets", "friendly-alien-ufo", "Cute smiling cartoon little alien waving from a round glass dome saucer spaceship hovering over a smooth cratered moon with stars."),
    ("space-rockets", "happy-astronaut-moon", "Cute smiling cartoon child astronaut waving beside a small flag on a smooth moon surface with ringed Saturn and stars."),
    ("magic-castles", "enchanted-carriage", "Cute symmetrical fairytale pumpkin carriage with big round spoked wheels centered on a garden path with twinkling stars."),
    ("unicorns-fairies", "fairy-mushroom-garden", "Cute smiling cartoon little fairy with butterfly wings sitting happily beside a giant daisy flower with twinkling stars."),
    ("puppies", "puppy-rain-umbrella", "Cute smiling cartoon puppy splashing happily in a puddle holding a simple open umbrella with big raindrops and a smiling cloud."),
    ("kittens", "kitten-garden-butterfly", "Cute smiling cartoon kitten sitting in grass reaching one paw gently toward a big simple butterfly with two daisies."),
    ("dinosaurs", "baby-dino-hatching", "Cute smiling cartoon baby dinosaur popping happily out of a big cracked spotted eggshell centered in sunny grass."),
    ("ocean-friends", "happy-smiling-octopus", "Cute smiling cartoon baby octopus with curled tentacles centered underwater with big simple bubbles and a starfish."),
    ("vehicles-trains", "cute-school-bus", "Cute smiling cartoon school bus with big round wheels and square windows driving on a smooth road with fluffy clouds and smiling sun."),
]


def load_cf_creds() -> Tuple[str, str]:
    if CF_ENV.exists():
        for line in CF_ENV.read_text().splitlines():
            if "=" in line and not line.strip().startswith("#"):
                k, v = line.strip().split("=", 1)
                os.environ.setdefault(k, v)
    acc = os.environ.get("CF_ACCOUNT_ID", "").strip()
    tok = os.environ.get("CF_API_TOKEN", "").strip()
    if not acc or not tok:
        raise RuntimeError("Missing CF_ACCOUNT_ID / CF_API_TOKEN in /root/secrets/cloudflare.env")
    return acc, tok


def generate_one(acc: str, tok: str, cat: str, slug: str, desc: str) -> Tuple[str, bool, str]:
    dest_dir = CURATED_DIR / cat
    dest_dir.mkdir(parents=True, exist_ok=True)
    dest = dest_dir / f"{slug}.jpg"
    if dest.exists() and dest.stat().st_size > 10_000:
        return f"{cat}/{slug}", True, "cached"

    prompt = f"{desc} {STYLE_SUFFIX}"
    url = f"https://api.cloudflare.com/client/v4/accounts/{acc}/ai/run/@cf/black-forest-labs/flux-2-klein-4b"
    for attempt in range(2):
        try:
            r = httpx.post(
                url,
                headers={"Authorization": f"Bearer {tok}"},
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
                    return f"{cat}/{slug}", True, f"{len(img_bytes)//1024}KB"
            elif r.status_code == 429:
                return f"{cat}/{slug}", False, "429 daily quota reached"
            else:
                if attempt == 0:
                    time.sleep(1.5)
                    continue
                return f"{cat}/{slug}", False, f"HTTP {r.status_code}"
        except Exception as e:
            if attempt == 0:
                time.sleep(1.5)
                continue
            return f"{cat}/{slug}", False, str(e)[:80]
    return f"{cat}/{slug}", False, "failed"


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--limit", type=int, default=60, help="Max new images to generate in this run")
    parser.add_argument("--workers", type=int, default=4, help="Parallel Cloudflare requests")
    args = parser.parse_args()

    acc, tok = load_cf_creds()
    pending = []
    seen_slugs = set()
    # Collect already-existing slugs globally to guarantee 0 cross-category duplicates
    if CURATED_DIR.exists():
        for p in CURATED_DIR.rglob("*"):
            if p.is_file() and p.suffix.lower() in {".jpg", ".jpeg", ".png", ".webp"}:
                seen_slugs.add(p.stem)

    for cat, slug, desc in PLAN:
        if slug in seen_slugs:
            continue
        seen_slugs.add(slug)
        pending.append((cat, slug, desc))
        if len(pending) >= args.limit:
            break

    print(f"Generating {len(pending)} unique studio illustrations via Cloudflare FLUX.2-klein-4b ({args.workers} workers)...")
    ok = 0
    fail = 0
    t0 = time.time()

    with ThreadPoolExecutor(max_workers=args.workers) as pool:
        futs = [pool.submit(generate_one, acc, tok, c, s, d) for c, s, d in pending]
        for fut in as_completed(futs):
            name, success, info = fut.result()
            if success:
                ok += 1
            else:
                fail += 1
            if (ok + fail) % 5 == 0 or not success or (ok + fail) == len(pending):
                print(f"  [{ok + fail}/{len(pending)}] {name}: {'OK' if success else 'ERR'} ({info}) [{time.time()-t0:.1f}s]")

    print(f"Done! Generated {ok} new images, {fail} failed in {time.time()-t0:.1f}s.")


if __name__ == "__main__":
    main()
