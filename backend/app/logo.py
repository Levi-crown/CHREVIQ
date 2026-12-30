"""Fits an uploaded logo or picture into the middle of a QR code.

prepare() trims the picture, works out its shape and returns it ready to place.
place() picks a hole made of whole QR modules, so no module is left half covered.
"""

from __future__ import annotations

import io
import math
from functools import lru_cache

from PIL import Image, ImageChops, ImageDraw, ImageOps

RGB = tuple[int, int, int]

MAX_SIDE = 512
MAX_ASPECT = 4  # wider or taller logos get empty space instead of a longer hole
PHOTO_ASPECT = 1.25  # pictures are cropped to at most this
FLAT_TOLERANCE = 28  # how far a pixel may be from the background color and still count as background


def _distance(a: RGB, b: RGB) -> int:
    return max(abs(x - y) for x, y in zip(a, b))


def _flat_edge_color(img: Image.Image) -> RGB | None:
    """The background color when the picture's edge is one color, like a logo saved as JPG."""
    rgb = img.convert("RGB")
    w, h = rgb.size
    edge = [rgb.getpixel((x, y)) for x in range(w) for y in (0, h - 1)]
    edge += [rgb.getpixel((x, y)) for y in range(h) for x in (0, w - 1)]
    middle = len(edge) // 2
    color = tuple(sorted(p[c] for p in edge)[middle] for c in range(3))
    same = sum(_distance(p, color) <= FLAT_TOLERANCE for p in edge)
    return color if same >= len(edge) * 0.95 else None


def _content_mask(img: Image.Image, flat: RGB | None) -> Image.Image:
    if flat is None:
        return img.getchannel("A").point(lambda a: 255 if a > 16 else 0)
    diff = ImageChops.difference(img.convert("RGB"), Image.new("RGB", img.size, flat))
    r, g, b = diff.split()
    return ImageChops.lighter(ImageChops.lighter(r, g), b).point(lambda d: 255 if d > FLAT_TOLERANCE else 0)


def _is_round(mask: Image.Image) -> bool:
    """True when the outline is a circle. Gaps inside the outline do not matter."""
    w, h = mask.size
    if not 0.94 <= w / h <= 1.06:
        return False
    n = 64
    small = mask.resize((n, n), Image.Resampling.BILINEAR).point(lambda v: 255 if v > 96 else 0)
    wrong = 0
    for y in range(n):
        box = small.crop((0, y, n, y + 1)).getbbox()
        half = math.sqrt(max(0.0, (n / 2) ** 2 - (y + 0.5 - n / 2) ** 2))
        left, right = (box[0], box[2]) if box else (n / 2, n / 2)
        wrong += abs(left - (n / 2 - half)) + abs(right - (n / 2 + half))
    return wrong / (math.pi * (n / 2) ** 2) < 0.07


def _shape_mask(size: tuple[int, int], is_round: bool) -> Image.Image:
    # Drawn at 4x and scaled down for smooth edges
    w, h = size
    mask = Image.new("L", (w * 4, h * 4), 0)
    radius = min(w, h) * 2 if is_round else int(min(w, h) * 4 * 0.18)
    ImageDraw.Draw(mask).rounded_rectangle((0, 0, w * 4 - 1, h * 4 - 1), radius=radius, fill=255)
    return mask.resize(size, Image.Resampling.LANCZOS)


def _clip(img: Image.Image, is_round: bool) -> Image.Image:
    img.putalpha(ImageChops.multiply(img.getchannel("A"), _shape_mask(img.size, is_round)))
    return img


def _average_color(img: Image.Image) -> RGB:
    alpha = img.getchannel("A")
    rgb = img.convert("RGB")
    total = sum(alpha.histogram()[1:]) or 1
    solid = alpha.point(lambda a: 255 if a else 0)
    return tuple(int(sum(v * n for v, n in enumerate(ch.histogram(solid))) / total) for ch in rgb.split())


@lru_cache(maxsize=32)
def prepare(raw: bytes, shape: str, fg: RGB, bg: RGB) -> tuple[Image.Image, bool]:
    """Return (picture with transparent surroundings, is it round)."""
    try:
        source = Image.open(io.BytesIO(raw))
        source.draft("RGB", (MAX_SIDE * 2, MAX_SIDE * 2))
        img = ImageOps.exif_transpose(source).convert("RGBA")
    except (OSError, ValueError, SyntaxError, Image.DecompressionBombError) as exc:
        raise ValueError("Could not read the logo. Try a PNG, JPG or WebP image.") from exc
    img.thumbnail((MAX_SIDE, MAX_SIDE), Image.Resampling.LANCZOS)

    has_alpha = img.getchannel("A").getextrema()[0] < 16
    flat = None if has_alpha else _flat_edge_color(img)
    mask = _content_mask(img, flat)
    box = mask.getbbox() if has_alpha or flat else None

    if box is None:  # a photo, or a plain color block
        w, h = img.size
        aspect = 1.0 if shape != "auto" else min(PHOTO_ASPECT, max(1 / PHOTO_ASPECT, w / h))
        side = min(w, h * aspect)
        size = (max(1, round(side)), max(1, round(side / aspect)))
        # Faces sit above the middle of tall pictures
        img = ImageOps.fit(img, size, Image.Resampling.LANCZOS, centering=(0.5, 0.4))
        return _clip(img, shape == "circle"), shape == "circle"

    img, mask = img.crop(box), mask.crop(box)
    if shape != "square" and _is_round(mask):
        side = max(img.size)
        return _clip(img.resize((side, side), Image.Resampling.LANCZOS), True), True

    # A background plate is only drawn when the logo needs one to look right on this code
    plate = flat if flat and _distance(flat, bg) > FLAT_TOLERANCE else None
    if has_alpha and _distance(_average_color(img), bg) < 40:
        plate = fg  # e.g. a white logo on a white code

    w, h = img.size
    if shape == "circle":
        cw = ch = math.hypot(w, h) * (1.06 if plate else 1.0)
    else:
        room = max(w, h) * 0.12 if plate else 0
        cw, ch = w + room * 2, h + room * 2
        if shape == "square":
            cw = ch = max(cw, ch)
        cw, ch = max(cw, ch / MAX_ASPECT), max(ch, cw / MAX_ASPECT)
    canvas = Image.new("RGBA", (math.ceil(cw), math.ceil(ch)), (*(plate or bg), 255 if plate else 0))
    canvas.alpha_composite(img, ((canvas.width - w) // 2, (canvas.height - h) // 2))
    return (_clip(canvas, shape == "circle") if plate else canvas), shape == "circle"


def place(modules: int, scale: float, img: Image.Image, is_round: bool) -> tuple[float, float, list[tuple[int, int]]]:
    """Return (width, height, modules to clear), all in modules and centered on the code."""
    aspect = img.width / img.height
    longest = min(modules * 0.42, modules - 17)  # stay clear of the three corner squares
    w = modules * scale * math.sqrt(aspect)
    h = w / aspect
    shrink = min(1.0, longest / max(w, h))

    def odd(value: float) -> int:  # the code has an odd number of modules, so the hole does too
        return max(3, 2 * round((value - 1) / 2) + 1)

    # Half a module of space on each side
    hole_w, hole_h = odd(w * shrink + 1), odd(h * shrink + 1)
    fit = min((hole_w - 1) / w, (hole_h - 1) / h)
    w, h = w * fit, h * fit
    hole_w, hole_h = (max(3, 2 * math.ceil((side - 1e-6) / 2) + 1) for side in (w, h))

    middle = modules // 2
    cells = []
    for r in range(-(hole_h // 2), hole_h // 2 + 1):
        for c in range(-(hole_w // 2), hole_w // 2 + 1):
            nearest = math.hypot(max(0, abs(r) - 0.5), max(0, abs(c) - 0.5))
            if not is_round or nearest < w / 2 + 0.35:
                cells.append((middle + r, middle + c))
    return w, h, cells
