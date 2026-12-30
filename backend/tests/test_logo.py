"""Logo fitting checks: every shape must fit the code and still scan.
Run: uv run --with zxing-cpp python tests/test_logo.py  (zxing-cpp reads the codes back)"""
import base64
import io
import sys
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

import zxingcpp  # noqa: E402
from PIL import Image, ImageDraw  # noqa: E402

from app import logo  # noqa: E402
from app.qr_engine import _make_qr, generate_qr_png, generate_qr_svg  # noqa: E402
from app.schemas import QRRequest  # noqa: E402

RED, WHITE, CLEAR = (220, 40, 60, 255), (255, 255, 255, 255), (0, 0, 0, 0)


def picture(size, back, draw=None) -> bytes:
    img = Image.new("RGBA", size, back)
    if draw:
        draw(ImageDraw.Draw(img))
    out = io.BytesIO()
    img.save(out, format="PNG")
    return out.getvalue()


def photo(size) -> bytes:
    img = Image.merge("RGB", [Image.linear_gradient("L").rotate(a).resize(size) for a in (0, 90, 180)])
    out = io.BytesIO()
    img.save(out, format="JPEG")
    return out.getvalue()


def wordmark(d):
    d.rectangle((60, 90, 540, 210), fill=RED)


LOGOS = {
    "round": picture((400, 400), CLEAR, lambda d: d.ellipse((50, 50, 350, 350), fill=RED)),
    "round on white": picture((500, 400), WHITE, lambda d: d.ellipse((100, 50, 400, 350), fill=RED)),
    "wide": picture((600, 300), CLEAR, wordmark),
    "wide on white": picture((600, 300), WHITE, wordmark),
    "tall": picture((200, 600), CLEAR, lambda d: d.rectangle((40, 20, 160, 580), fill=RED)),
    "very wide": picture((1000, 60), CLEAR, lambda d: d.rectangle((0, 0, 999, 59), fill=RED)),
    "white": picture((300, 300), CLEAR, lambda d: d.polygon([(150, 0), (300, 300), (0, 300)], fill=WHITE)),
    "photo": photo((800, 500)),
    "portrait": photo((400, 900)),
    "plain": picture((100, 100), RED),
}
TEXTS = ["hi", "https://chreviq.vercel.app", "https://example.com/" + "a" * 120, "x" * 600]
FG, BG = (11, 12, 14), (255, 255, 255)


def shape_checks():
    def fit(name, shape="auto"):
        img, is_round = logo.prepare(LOGOS[name], shape, FG, BG)
        return img.width / img.height, is_round

    assert fit("round")[1] and fit("round on white")[1], "round logos are found, on any background"
    for name in ("wide", "wide on white", "tall", "white", "photo", "plain"):
        assert not fit(name)[1], name
    # The whole logo is kept: 480x120 is wider than the limit, so it gets space, not a crop
    assert abs(fit("wide")[0] - logo.MAX_ASPECT) < 0.05 and abs(fit("wide on white")[0] - logo.MAX_ASPECT) < 0.05
    assert fit("tall")[0] < 0.5
    assert 0.79 < fit("portrait")[0] < 0.81
    assert fit("wide", "square")[0] == 1 and fit("wide", "circle") == (1, True)
    # A white logo on a white code gets a dark plate
    plate = logo.prepare(LOGOS["white"], "auto", FG, BG)[0]
    assert plate.getpixel((plate.width // 2, 4))[:3] == FG
    try:
        logo.prepare(b"not an image", "auto", FG, BG)
    except ValueError:
        pass
    else:
        raise AssertionError("accepted a broken file")
    print("all shape checks passed")


def scan(name: str) -> tuple[list, int]:
    failed, count, raw = [], 0, LOGOS[name]
    url = "data:image/png;base64," + base64.b64encode(raw).decode()
    for text in TEXTS:
        for shape in ("auto", "square", "circle"):
            for scale in (0.14, 0.22, 0.26, 0.28):
                req = QRRequest(qr_type="text", text=text, logo_data_url=url, logo_shape=shape, logo_scale=scale)
                qr, _ = _make_qr(text, True)
                img, is_round = logo.prepare(raw, shape, FG, BG)
                w, h, cells = logo.place(len(qr.matrix), scale, img, is_round)
                n = len(qr.matrix)
                assert all(8 < r < n - 9 or 8 < c < n - 9 for r, c in cells), "corner squares stay clear"
                assert len(cells) / n**2 < 0.17, (name, text[:9], shape, scale, len(cells) / n**2)
                png = Image.open(io.BytesIO(generate_qr_png(req)[0])).convert("RGB")
                found = zxingcpp.read_barcodes(png)
                count += 1
                if not found or found[0].text != text:
                    failed.append((name, text[:9], shape, scale))
    assert 'class="qrgen-logo"' in generate_qr_svg(req)[0]
    return failed, count


if __name__ == "__main__":
    shape_checks()
    with ProcessPoolExecutor(4) as pool:
        results = list(pool.map(scan, LOGOS))
    failed, count = sum((f for f, _ in results), []), sum(n for _, n in results)
    assert not failed, f"{len(failed)} of {count} did not scan: {failed[:12]}"
    print(f"all {count} codes scan")
