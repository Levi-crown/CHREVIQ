from __future__ import annotations

import base64
import io
import re
from datetime import datetime
from urllib.parse import quote, urlencode
from xml.sax.saxutils import escape as xml_escape

import segno
from PIL import Image, ImageChops, ImageDraw, ImageOps

from .schemas import QRRequest

DATA_URL_RE = re.compile(r"^data:(?P<mime>image/[a-zA-Z0-9.+-]+);base64,(?P<data>[A-Za-z0-9+/=\s]+)$")


def _escape_wifi_field(value: str) -> str:
    return (
        value.replace("\\", "\\\\")
        .replace(";", "\\;")
        .replace(",", "\\,")
        .replace(":", "\\:")
    )


def _escape_vcard_field(value: str) -> str:
    return (
        value.replace("\\", "\\\\")
        .replace("\n", "\\n")
        .replace(";", "\\;")
        .replace(",", "\\,")
    )


def build_static_payload(req: QRRequest) -> tuple[str, str]:
    """
    Build a 100% static ISO/IEC 18004 QR payload directly from user data.
    Because no redirect URL or external server is referenced, the resulting
    QR code works permanently and NEVER expires.
    Returns (encoded_payload, human_readable_label).
    """
    if req.qr_type == "url":
        raw = req.url.strip()
        if not raw:
            raise ValueError("Please enter a URL to generate a QR code.")
        # Auto-prepend https:// if user typed a bare domain (e.g. google.com)
        if not re.match(r"^[a-zA-Z][a-zA-Z0-9+.-]*://", raw) and not raw.startswith(("mailto:", "tel:")):
            encoded = f"https://{raw}"
        else:
            encoded = raw
        return encoded, encoded

    if req.qr_type == "text":
        raw = req.text.strip()
        if not raw:
            raise ValueError("Please enter text to generate a QR code.")
        label = raw.splitlines()[0][:64]
        return raw, label

    if req.qr_type == "wifi":
        ssid = req.wifi.ssid.strip()
        if not ssid:
            raise ValueError("Please enter a Wi-Fi network name (SSID).")
        sec = req.wifi.security
        pwd = "" if sec == "nopass" else req.wifi.password
        hidden = "true" if req.wifi.hidden else "false"
        encoded = (
            f"WIFI:T:{sec};"
            f"S:{_escape_wifi_field(ssid)};"
            f"P:{_escape_wifi_field(pwd)};"
            f"H:{hidden};;"
        )
        return encoded, f"Wi-Fi: {ssid}"

    if req.qr_type == "vcard":
        vc = req.vcard
        full_name = vc.full_name.strip()
        if not full_name and not vc.phone.strip() and not vc.email.strip():
            raise ValueError("Please enter at least a name, phone, or email for the vCard.")
        parts = full_name.split(" ", 1) if full_name else [""]
        first = parts[0]
        last = parts[1] if len(parts) > 1 else ""

        lines = [
            "BEGIN:VCARD",
            "VERSION:3.0",
        ]
        if full_name:
            lines.append(f"N:{_escape_vcard_field(last)};{_escape_vcard_field(first)};;;")
            lines.append(f"FN:{_escape_vcard_field(full_name)}")
        if vc.organization.strip():
            lines.append(f"ORG:{_escape_vcard_field(vc.organization.strip())}")
        if vc.phone.strip():
            lines.append(f"TEL;TYPE=CELL:{vc.phone.strip()}")
        if vc.email.strip():
            lines.append(f"EMAIL:{vc.email.strip()}")
        if vc.website.strip():
            site = vc.website.strip()
            if not re.match(r"^[a-zA-Z][a-zA-Z0-9+.-]*://", site):
                site = f"https://{site}"
            lines.append(f"URL:{site}")
        lines.append("END:VCARD")
        encoded = "\n".join(lines)
        label = full_name or vc.email.strip() or vc.phone.strip()
        return encoded, f"vCard: {label}"

    if req.qr_type == "email":
        to = req.email.to.strip()
        if not to:
            raise ValueError("Please enter an email address.")
        params = {k: v for k, v in (("subject", req.email.subject.strip()), ("body", req.email.body.strip())) if v}
        # quote_via=quote keeps spaces as %20; many mail apps show a literal "+" otherwise
        query = urlencode(params, quote_via=quote)
        return f"mailto:{to}" + (f"?{query}" if query else ""), f"Email: {to}"

    if req.qr_type == "phone":
        number = _clean_phone(req.phone.number)
        if not number:
            raise ValueError("Please enter a phone number.")
        return f"tel:{number}", f"Call: {number}"

    if req.qr_type == "sms":
        number = _clean_phone(req.sms.number)
        if not number:
            raise ValueError("Please enter a phone number for the SMS.")
        return f"SMSTO:{number}:{req.sms.message.strip()}", f"SMS: {number}"

    if req.qr_type == "whatsapp":
        digits = re.sub(r"\D", "", req.whatsapp.number)
        if not digits:
            raise ValueError("Please enter a WhatsApp number with country code.")
        msg = req.whatsapp.message.strip()
        url = f"https://wa.me/{digits}" + (f"?text={quote(msg)}" if msg else "")
        return url, f"WhatsApp: +{digits}"

    if req.qr_type == "location":
        loc = req.location
        lat, lng, q = loc.latitude.strip(), loc.longitude.strip(), loc.query.strip()
        if lat and lng:
            try:
                lat_f, lng_f = float(lat), float(lng)
            except ValueError as exc:
                raise ValueError("Latitude and longitude must be numbers.") from exc
            if not (-90 <= lat_f <= 90 and -180 <= lng_f <= 180):
                raise ValueError("Latitude must be -90 to 90 and longitude -180 to 180.")
            return f"geo:{lat_f},{lng_f}", f"Location: {lat_f}, {lng_f}"
        if q:
            return f"https://www.google.com/maps/search/?api=1&query={quote(q)}", f"Location: {q[:48]}"
        raise ValueError("Enter an address, or both latitude and longitude.")

    if req.qr_type == "event":
        ev = req.event
        title = ev.title.strip()
        if not title or not ev.start.strip():
            raise ValueError("An event needs at least a title and a start time.")
        start = _ical_time(ev.start)
        end = _ical_time(ev.end) if ev.end.strip() else start
        if end < start:
            raise ValueError("The event ends before it starts.")
        lines = ["BEGIN:VEVENT", f"SUMMARY:{_escape_ical(title)}", f"DTSTART:{start}", f"DTEND:{end}"]
        if ev.location.strip():
            lines.append(f"LOCATION:{_escape_ical(ev.location.strip())}")
        if ev.description.strip():
            lines.append(f"DESCRIPTION:{_escape_ical(ev.description.strip())}")
        lines.append("END:VEVENT")
        return "\n".join(lines), f"Event: {title[:48]}"

    if req.qr_type == "social":
        handle = req.social.handle.strip().lstrip("@")
        if not handle:
            raise ValueError("Please enter a username.")
        if re.match(r"^https?://", handle):
            return handle, handle
        url = SOCIAL_URLS[req.social.platform].format(quote(handle, safe="/"))
        return url, url

    if req.qr_type == "crypto":
        c = req.crypto
        address = c.address.strip()
        if not address:
            raise ValueError("Please enter a wallet address.")
        if not re.fullmatch(r"[A-Za-z0-9]+", address):
            raise ValueError("Wallet addresses only contain letters and numbers.")
        params: dict[str, str] = {}
        if c.amount.strip():
            try:
                if float(c.amount) <= 0:
                    raise ValueError
            except ValueError as exc:
                raise ValueError("Amount must be a positive number.") from exc
            params["amount"] = c.amount.strip()
        if c.label.strip():
            params["label"] = c.label.strip()
        query = urlencode(params, quote_via=quote)
        return f"{c.coin}:{address}" + (f"?{query}" if query else ""), f"{c.coin.title()}: {address[:12]}…"

    if req.qr_type == "facetime":
        target = req.facetime.target.strip()
        if "@" in target:
            if not EMAIL_RE.fullmatch(target):
                raise ValueError("That email address doesn't look right.")
        else:
            target = _clean_phone(target)
        if not target:
            raise ValueError("Enter a phone number or Apple ID email.")
        scheme = "facetime-audio" if req.facetime.audio_only else "facetime"
        return f"{scheme}:{target}", f"FaceTime: {target}"

    if req.qr_type == "skype":
        user = req.skype.username.strip()
        if not re.fullmatch(r"[A-Za-z0-9._:,\-]{2,64}", user):
            raise ValueError("Enter a Skype username (letters, numbers, dots, dashes).")
        return f"skype:{user}?{req.skype.action}", f"Skype: {user}"

    if req.qr_type == "zoom":
        meeting = re.sub(r"\D", "", req.zoom.meeting_id)
        if not 9 <= len(meeting) <= 11:
            raise ValueError("A Zoom meeting ID has 9 to 11 digits.")
        pwd = req.zoom.passcode.strip()
        url = f"https://zoom.us/j/{meeting}" + (f"?pwd={quote(pwd, safe='')}" if pwd else "")
        return url, f"Zoom: {meeting}"

    if req.qr_type == "app":
        app_id = req.app.app_id.strip()
        if re.match(r"^https?://", app_id):
            return app_id, app_id
        if req.app.store == "apple":
            digits = re.sub(r"^id", "", app_id, flags=re.I)
            if not digits.isdigit():
                raise ValueError("Enter the App Store ID (the digits after 'id' in the app's link).")
            return f"https://apps.apple.com/app/id{digits}", f"App Store: id{digits}"
        if not re.fullmatch(r"[A-Za-z][A-Za-z0-9_]*(\.[A-Za-z0-9_]+)+", app_id):
            raise ValueError("Enter the Google Play package name, like com.example.app.")
        return f"https://play.google.com/store/apps/details?id={app_id}", f"Google Play: {app_id}"

    if req.qr_type == "review":
        place = req.review.place_id.strip()
        if re.match(r"^https?://", place):
            return place, place
        if not re.fullmatch(r"[A-Za-z0-9_-]{10,}", place):
            raise ValueError("Enter your Google Place ID or paste your review link.")
        return f"https://search.google.com/local/writereview?placeid={place}", f"Google review: {place[:16]}…"

    if req.qr_type == "directions":
        dest = req.directions.destination.strip()
        if not dest:
            raise ValueError("Enter where people should go.")
        query = urlencode({"api": "1", "destination": dest, "travelmode": req.directions.mode}, quote_via=quote)
        return f"https://www.google.com/maps/dir/?{query}", f"Directions: {dest[:48]}"

    if req.qr_type == "upi":
        u = req.upi
        vpa = u.vpa.strip()
        if not re.fullmatch(r"[A-Za-z0-9._-]{2,256}@[A-Za-z0-9.-]{2,64}", vpa):
            raise ValueError("Enter a UPI ID like name@bank.")
        params = {"pa": vpa}
        if u.name.strip():
            params["pn"] = u.name.strip()
        if u.amount.strip():
            params["am"] = _money(u.amount, 100000)
        params["cu"] = "INR"
        if u.note.strip():
            params["tn"] = u.note.strip()[:80]
        return "upi://pay?" + urlencode(params, quote_via=quote), f"UPI: {vpa}"

    if req.qr_type == "bank":
        b = req.bank
        name = b.name.strip()
        if not name:
            raise ValueError("Enter the name on the account.")
        if len(name) > 70:
            raise ValueError("The account name can be 70 characters at most.")
        account = re.sub(r"[\s-]", "", b.iban).upper()
        if not account:
            raise ValueError("Enter the account number or IBAN.")
        looks_iban = bool(re.fullmatch(r"[A-Z]{2}\d{2}[A-Z0-9]+", account))
        if looks_iban and not _iban_ok(account):
            raise ValueError("That IBAN doesn't check out. Look for a typo.")
        if not re.fullmatch(r"[A-Z0-9]{4,34}", account):
            raise ValueError("An account number has 4 to 34 letters and numbers.")
        bic = re.sub(r"\s", "", b.bic).upper()
        if bic and not re.fullmatch(r"[A-Z]{6}[A-Z0-9]{2}([A-Z0-9]{3})?", bic):
            raise ValueError("A SWIFT/BIC code has 8 or 11 letters and numbers.")
        currency = (b.currency.strip().upper() or "EUR")
        if not re.fullmatch(r"[A-Z]{3}", currency):
            raise ValueError("Currency is a 3-letter code like PHP, USD or EUR.")
        amount = _money(b.amount, 999999999.99) if b.amount.strip() else ""
        reference = b.reference.strip()[:140]
        if looks_iban and currency == "EUR":
            # EPC069-12 "SEPA credit transfer" QR (GiroCode), read by most EU banking apps
            lines = ["BCD", "002", "1", "SCT", bic, name, account, amount and f"EUR{amount}", "", "", reference]
            return "\n".join(lines).rstrip("\n"), f"Bank transfer: {name[:40]}"
        # No worldwide bank-QR standard: any phone camera shows these details as text
        rows = [
            ("Account name", name),
            ("Bank", b.bank_name.strip()[:70]),
            ("IBAN" if looks_iban else "Account no.", account),
            ("SWIFT/BIC", bic),
            ("Amount", amount and f"{currency} {amount}"),
            ("Reference", reference),
        ]
        text = "Bank transfer\n" + "\n".join(f"{k}: {v}" for k, v in rows if v)
        return text, f"Bank transfer: {name[:40]}"

    raise ValueError(f"Unsupported QR type: {req.qr_type}")


EMAIL_RE = re.compile(r"[^@\s]+@[^@\s]+\.[^@\s]+")


def _money(value: str, maximum: float) -> str:
    try:
        amount = float(value.strip())
    except ValueError as exc:
        raise ValueError("Amount must be a number.") from exc
    if not 0.01 <= amount <= maximum:
        raise ValueError(f"Amount must be between 0.01 and {maximum:,.2f}.")
    return f"{amount:.2f}"


def _iban_ok(iban: str) -> bool:
    if not re.fullmatch(r"[A-Z]{2}\d{2}[A-Z0-9]{11,30}", iban):
        return False
    digits = "".join(str(int(ch, 36)) for ch in iban[4:] + iban[:4])
    return int(digits) % 97 == 1


SOCIAL_URLS = {
    "instagram": "https://instagram.com/{}",
    "facebook": "https://facebook.com/{}",
    "tiktok": "https://www.tiktok.com/@{}",
    "x": "https://x.com/{}",
    "youtube": "https://www.youtube.com/@{}",
    "linkedin": "https://www.linkedin.com/in/{}",
    "github": "https://github.com/{}",
    "telegram": "https://t.me/{}",
    "threads": "https://www.threads.net/@{}",
    "spotify": "https://open.spotify.com/user/{}",
    "paypal": "https://paypal.me/{}",
    "snapchat": "https://www.snapchat.com/add/{}",
    "pinterest": "https://www.pinterest.com/{}",
    "reddit": "https://www.reddit.com/user/{}",
    "twitch": "https://www.twitch.tv/{}",
    "discord": "https://discord.gg/{}",
    "messenger": "https://m.me/{}",
    "bluesky": "https://bsky.app/profile/{}",
    "soundcloud": "https://soundcloud.com/{}",
    "behance": "https://www.behance.net/{}",
    "dribbble": "https://dribbble.com/{}",
    "medium": "https://medium.com/@{}",
    "patreon": "https://www.patreon.com/{}",
    "kofi": "https://ko-fi.com/{}",
    "cashapp": "https://cash.app/${}",
    "venmo": "https://account.venmo.com/u/{}",
}


def _clean_phone(value: str) -> str:
    # keep a leading + and digits only; scanners choke on spaces and dashes
    value = value.strip()
    digits = re.sub(r"\D", "", value)
    return ("+" + digits) if value.startswith("+") and digits else digits


def _ical_time(value: str) -> str:
    try:
        dt = datetime.fromisoformat(value.strip())
    except ValueError as exc:
        raise ValueError("Use a valid date and time for the event.") from exc
    return dt.strftime("%Y%m%dT%H%M%S")


def _escape_ical(value: str) -> str:
    return value.replace("\\", "\\\\").replace(";", "\\;").replace(",", "\\,").replace("\n", "\\n")


def _hex_to_rgb(hex_color: str) -> tuple[int, int, int]:
    h = hex_color.lstrip("#")
    return (int(h[0:2], 16), int(h[2:4], 16), int(h[4:6], 16))


def _relative_luminance(rgb: tuple[int, int, int]) -> float:
    def channel(c: int) -> float:
        s = c / 255.0
        return s / 12.92 if s <= 0.03928 else ((s + 0.055) / 1.055) ** 2.4

    r, g, b = rgb
    return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b)


def compute_contrast(fg_color: str, bg_color: str) -> tuple[float, bool]:
    effective_bg = "#FFFFFF" if bg_color == "transparent" else bg_color
    l1 = _relative_luminance(_hex_to_rgb(fg_color))
    l2 = _relative_luminance(_hex_to_rgb(effective_bg))
    bright, dark = max(l1, l2), min(l1, l2)
    ratio = round((bright + 0.05) / (dark + 0.05), 2)
    return ratio, ratio >= 3.0


def _make_qr(payload: str, has_logo: bool) -> tuple[segno.QRCode, str]:
    # Level H (30% error recovery) guarantees reliable scanning when a logo covers the center.
    ec = "h" if has_logo else "m"
    qr = segno.make(payload, error=ec, micro=False)
    return qr, ec.upper()


def _parse_data_url(data_url: str | None) -> tuple[str, bytes] | None:
    if not data_url:
        return None
    match = DATA_URL_RE.match(data_url.strip())
    if not match:
        return None
    mime = match.group("mime").lower()
    raw_b64 = re.sub(r"\s+", "", match.group("data"))
    if len(raw_b64) > 6_000_000:
        raise ValueError("Uploaded logo is too large. Please use an image under 4 MB.")
    return mime, base64.b64decode(raw_b64)


def generate_qr_svg(
    req: QRRequest, encoded: tuple[str, str] | None = None
) -> tuple[str, str, str, str, int, float, bool]:
    # encoded: (payload, label) to use instead of the static payload, e.g. an expiring short link
    payload, label = encoded or build_static_payload(req)
    has_logo = bool(req.logo_data_url)
    qr, ec_label = _make_qr(payload, has_logo)
    contrast_ratio, contrast_ok = compute_contrast(req.fg_color, req.bg_color)

    border = 3
    matrix_size = qr.symbol_size(scale=1, border=0)[0]
    total_units = matrix_size + border * 2

    buf = io.BytesIO()
    qr.save(
        buf,
        kind="svg",
        scale=1,
        border=border,
        dark=req.fg_color,
        light=None if req.bg_color == "transparent" else req.bg_color,
        xmldecl=False,
        svgns=True,
        omitsize=True,
    )
    svg_str = buf.getvalue().decode("utf-8")

    # Ensure crisp viewBox & responsive sizing
    if 'viewBox="' not in svg_str:
        svg_str = svg_str.replace(
            "<svg ",
            f'<svg viewBox="0 0 {total_units} {total_units}" ',
            1,
        )

    # Embed centered logo with protective rounded cutout badge if provided
    if has_logo and req.logo_data_url:
        parsed = _parse_data_url(req.logo_data_url)
        if parsed is not None:
            logo_side = matrix_size * req.logo_scale
            pad = logo_side * 0.08
            badge_side = logo_side + pad * 2
            center = total_units / 2.0
            bx = center - badge_side / 2.0
            by = center - badge_side / 2.0
            lx = center - logo_side / 2.0
            ly = center - logo_side / 2.0
            circle = req.logo_shape == "circle"
            radius = badge_side / 2.0 if circle else badge_side * 0.22
            inner_radius = logo_side / 2.0 if circle else logo_side * 0.18
            badge_fill = "#FFFFFF" if req.bg_color == "transparent" else req.bg_color
            safe_href = xml_escape(req.logo_data_url.strip(), {'"': "&quot;"})

            # Image fills the shape (slice = cover) and is clipped to it, so any aspect ratio fits.
            logo_overlay = (
                f'<g class="qrgen-logo">'
                f'<clipPath id="qrgen-logo-clip"><rect x="{lx:.3f}" y="{ly:.3f}" '
                f'width="{logo_side:.3f}" height="{logo_side:.3f}" '
                f'rx="{inner_radius:.3f}" ry="{inner_radius:.3f}" /></clipPath>'
                f'<rect x="{bx:.3f}" y="{by:.3f}" width="{badge_side:.3f}" height="{badge_side:.3f}" '
                f'rx="{radius:.3f}" ry="{radius:.3f}" fill="{badge_fill}" />'
                f'<image x="{lx:.3f}" y="{ly:.3f}" width="{logo_side:.3f}" height="{logo_side:.3f}" '
                f'href="{safe_href}" preserveAspectRatio="xMidYMid slice" clip-path="url(#qrgen-logo-clip)" />'
                f"</g>"
            )
            svg_str = svg_str.replace("</svg>", f"{logo_overlay}</svg>")

    return svg_str, payload, label, ec_label, int(qr.version), contrast_ratio, contrast_ok


def generate_qr_png(req: QRRequest, encoded: tuple[str, str] | None = None) -> tuple[bytes, str]:
    payload, label = encoded or build_static_payload(req)
    has_logo = bool(req.logo_png_data_url or req.logo_data_url)
    qr, _ = _make_qr(payload, has_logo)

    border = 3
    matrix_w = qr.symbol_size(scale=1, border=0)[0]
    total_modules = matrix_w + border * 2
    target_px = req.size
    module_px = max(4, target_px // total_modules)
    actual_px = module_px * total_modules

    fg_rgba = (*_hex_to_rgb(req.fg_color), 255)
    bg_rgba = (0, 0, 0, 0) if req.bg_color == "transparent" else (*_hex_to_rgb(req.bg_color), 255)

    img = Image.new("RGBA", (actual_px, actual_px), bg_rgba)
    draw = ImageDraw.Draw(img)

    for r_idx, row in enumerate(qr.matrix):
        y0 = (r_idx + border) * module_px
        y1 = y0 + module_px - 1
        for c_idx, dark in enumerate(row):
            if dark:
                x0 = (c_idx + border) * module_px
                x1 = x0 + module_px - 1
                draw.rectangle((x0, y0, x1, y1), fill=fg_rgba)

    # Composite centered logo if available (prefer rasterized PNG if user uploaded SVG)
    logo_source = req.logo_png_data_url or req.logo_data_url
    parsed = _parse_data_url(logo_source)
    if parsed is not None:
        mime, raw_bytes = parsed
        if mime != "image/svg+xml":
            try:
                logo_img = Image.open(io.BytesIO(raw_bytes)).convert("RGBA")
                inner_px = matrix_w * module_px
                logo_box = int(inner_px * req.logo_scale)
                pad = max(4, int(logo_box * 0.08))
                badge_size = logo_box + pad * 2
                circle = req.logo_shape == "circle"
                badge_radius = badge_size // 2 if circle else int(badge_size * 0.22)

                # Cover-fit to a square, then clip to the chosen shape so any aspect ratio fits
                logo_img = ImageOps.fit(logo_img, (logo_box, logo_box), Image.Resampling.LANCZOS)
                mask = Image.new("L", (logo_box, logo_box), 0)
                inner_radius = logo_box // 2 if circle else int(logo_box * 0.18)
                ImageDraw.Draw(mask).rounded_rectangle(
                    (0, 0, logo_box - 1, logo_box - 1), radius=inner_radius, fill=255
                )
                logo_img.putalpha(ImageChops.multiply(logo_img.getchannel("A"), mask))

                # Draw protective rounded badge
                cx = actual_px // 2
                cy = actual_px // 2
                bx0 = cx - badge_size // 2
                by0 = cy - badge_size // 2
                bx1 = bx0 + badge_size
                by1 = by0 + badge_size
                badge_rgba = (255, 255, 255, 255) if req.bg_color == "transparent" else bg_rgba
                draw.rounded_rectangle((bx0, by0, bx1, by1), radius=badge_radius, fill=badge_rgba)

                # Paste logo centered inside badge
                lx = cx - logo_img.width // 2
                ly = cy - logo_img.height // 2
                img.alpha_composite(logo_img, dest=(lx, ly))
            except Exception:
                # If an unsupported image slipped through, still return valid QR code
                pass

    # Resize smoothly to requested exact pixel size if slightly smaller
    if actual_px != target_px:
        img = img.resize((target_px, target_px), Image.Resampling.NEAREST)

    out = io.BytesIO()
    img.save(out, format="PNG", optimize=True)
    return out.getvalue(), label
