import hashlib
import io
from pathlib import Path
from typing import Optional, Tuple

import pymupdf as fitz  # PyMuPDF
from PIL import Image, ImageFilter, ImageOps

from .config import (
    ASSETS_DIR,
    COVER_MAX_SIDE,
    MAX_CANVAS_SIDE,
    REF_MAX_SIDE,
    THUMB_MAX_SIDE,
)


def sha256_bytes(data: bytes) -> str:
    return hashlib.sha256(data).hexdigest()


def write_immutable_asset(kind: str, ext: str, data: bytes) -> Tuple[str, str, int]:
    """Write an immutable content-hashed asset to ASSETS_DIR before catalog updates."""
    digest = sha256_bytes(data)
    filename = f"{kind}-{digest[:16]}.{ext}"
    dest = ASSETS_DIR / filename
    if not dest.exists():
        tmp = ASSETS_DIR / f".{filename}.tmp"
        tmp.write_bytes(data)
        tmp.replace(dest)
    return f"/api/assets/{filename}", digest, len(data)


def _resize_fit(img: Image.Image, max_side: int) -> Image.Image:
    w, h = img.size
    longest = max(w, h)
    if longest <= max_side:
        return img
    scale = max_side / float(longest)
    new_size = (max(1, int(round(w * scale))), max(1, int(round(h * scale))))
    return img.resize(new_size, Image.Resampling.LANCZOS)


def normalize_line_art(img: Image.Image) -> Tuple[Image.Image, Image.Image]:
    """
    Convert a line-art image (including soft/light-grey pencil lines) into:
    1) A crisp black-on-transparent RGBA PNG for the top overlay layer & flood-fill wall.
    2) A clean white-background thumbnail image.
    """
    img = ImageOps.exif_transpose(img)
    if img.mode == "RGBA":
        # Composite transparent input onto white first so alpha lines become dark on white
        bg = Image.new("RGB", img.size, (255, 255, 255))
        bg.paste(img, mask=img.split()[3])
        rgb = bg
    else:
        rgb = img.convert("RGB")

    rgb = _resize_fit(rgb, MAX_CANVAS_SIDE)
    gray = rgb.convert("L")

    # Build alpha LUT: dark/grey pixels (< 225) become solid/crisp black; white (>= 235) becomes transparent.
    # This handles both bold black outlines and light pencil-grey outlines cleanly without leaking.
    lut = []
    for v in range(256):
        if v <= 170:
            lut.append(255)
        elif v >= 235:
            lut.append(0)
        else:
            # Smooth anti-aliased ramp between 170 and 235
            alpha = int(round(255 * (235 - v) / 65.0))
            lut.append(max(0, min(255, alpha)))

    alpha_channel = gray.point(lut, mode="L")
    # Morphological closing on the alpha ink wall (dilate 1px -> erode 1px) seals tiny 1-2px
    # hairline outline gaps so paint-bucket flood-fill never spills out of enclosed shapes,
    # while keeping the original crisp stroke thickness intact.
    alpha_channel = alpha_channel.filter(ImageFilter.MaxFilter(3)).filter(ImageFilter.MinFilter(3))
    black = Image.new("L", gray.size, 20)  # Rich near-black (#141414) looks softer than harsh #000
    line_rgba = Image.merge("RGBA", (black, black, black, alpha_channel))

    # Thumbnail on crisp white background
    thumb_bg = Image.new("RGB", line_rgba.size, (255, 255, 255))
    thumb_bg.paste(line_rgba, mask=alpha_channel)
    thumb = _resize_fit(thumb_bg, THUMB_MAX_SIDE)

    return line_rgba, thumb


def process_line_art_bytes(
    image_bytes: bytes,
    reference_bytes: Optional[bytes] = None,
) -> dict:
    """Process raw line-art image bytes (and optional reference image) into immutable assets."""
    with Image.open(io.BytesIO(image_bytes)) as src:
        line_rgba, thumb = normalize_line_art(src)
        width, height = line_rgba.size

    line_buf = io.BytesIO()
    line_rgba.save(line_buf, format="PNG", optimize=True)
    line_url, line_sha, line_size = write_immutable_asset("lineart", "png", line_buf.getvalue())

    thumb_buf = io.BytesIO()
    thumb.save(thumb_buf, format="WEBP", quality=82, method=4)
    thumb_url, thumb_sha, thumb_size = write_immutable_asset("thumb", "webp", thumb_buf.getvalue())

    ref_url = None
    ref_sha = None
    if reference_bytes:
        ref_url, ref_sha = process_colour_image(reference_bytes, kind="ref", max_side=REF_MAX_SIDE)

    return {
        "lineArtUrl": line_url,
        "lineArtSha256": line_sha,
        "lineArtSize": line_size,
        "thumbUrl": thumb_url,
        "thumbSha256": thumb_sha,
        "thumbSize": thumb_size,
        "referenceUrl": ref_url,
        "referenceSha256": ref_sha,
        "width": width,
        "height": height,
    }


def process_colour_image(image_bytes: bytes, kind: str = "cover", max_side: int = COVER_MAX_SIDE) -> Tuple[str, str]:
    """Process a coloured cover or reference image into an optimized WebP asset."""
    with Image.open(io.BytesIO(image_bytes)) as src:
        img = ImageOps.exif_transpose(src).convert("RGB")
        img = _resize_fit(img, max_side)
        buf = io.BytesIO()
        img.save(buf, format="WEBP", quality=84, method=4)
        url, digest, _ = write_immutable_asset(kind, "webp", buf.getvalue())
        return url, digest


def extract_pdf_pages(pdf_bytes: bytes, first_page_is_cover: bool = False, max_pages: int = 40) -> dict:
    """
    Render pages of an uploaded PDF to PNG bytes for ingestion.
    Returns {"cover": bytes | None, "pages": [{"title": str, "bytes": bytes}, ...]}.
    """
    doc = fitz.open(stream=pdf_bytes, filetype="pdf")
    cover_bytes = None
    pages = []
    try:
        total = min(len(doc), max_pages)
        for idx in range(total):
            page = doc[idx]
            # Render at ~200 DPI (zoom=2.4 from 72 DPI) for crisp line art
            mat = fitz.Matrix(2.4, 2.4)
            pix = page.get_pixmap(matrix=mat, alpha=False)
            png_data = pix.tobytes("png")
            if first_page_is_cover and idx == 0:
                cover_bytes = png_data
            else:
                # Try extracting a clean short title from top text, fallback to Page N
                raw_text = (page.get_text("text") or "").strip().splitlines()
                title = ""
                for line in raw_text[:3]:
                    cleaned = line.strip()
                    if 2 <= len(cleaned) <= 42 and "http" not in cleaned.lower() and "©" not in cleaned:
                        title = cleaned.title()
                        break
                pages.append({
                    "title": title or f"Page {idx + (0 if first_page_is_cover else 1)}",
                    "bytes": png_data,
                })
    finally:
        doc.close()

    return {"cover": cover_bytes, "pages": pages}
