"""Expiring QR codes.

A static QR code cannot expire: its data is in the printed pattern. When the user
picks a duration, the code instead holds a CHREVIQ link (/r/<data>.<signature>).
The link itself carries what it opens and until when, and this module renders what a phone sees
after scanning: a redirect for web links, a small page for everything else
(Wi-Fi details, a contact to save, an event to add...), or an "expired" notice.
"""

from __future__ import annotations

import base64
import calendar
import hashlib
import hmac
import json
import os
import re
import zlib
from datetime import datetime, timedelta, timezone
from html import escape
from urllib.parse import quote

from .qr_engine import build_static_payload
from .schemas import QRRequest

# Links are signed so nobody can change what a code opens or push its end date.
# Set CHREVIQ_SECRET on the server; the fallback is only for local development.
SECRET = os.environ.get("CHREVIQ_SECRET", "chreviq-local-dev-secret").encode()
SIG_LENGTH = 16  # base64url characters of HMAC-SHA256


def _b64(raw: bytes) -> str:
    return base64.urlsafe_b64encode(raw).decode().rstrip("=")


def _unb64(text: str) -> bytes:
    return base64.urlsafe_b64decode(text + "=" * (-len(text) % 4))


def _sign(body: str) -> str:
    return _b64(hmac.new(SECRET, body.encode(), hashlib.sha256).digest())[:SIG_LENGTH]


def _add_months(dt: datetime, months: int) -> datetime:
    m = dt.month - 1 + months
    year = dt.year + m // 12
    month = m % 12 + 1
    day = min(dt.day, calendar.monthrange(year, month)[1])
    return dt.replace(year=year, month=month, day=day)


def compute_expiry(duration: str, now: datetime | None = None) -> datetime | None:
    now = now or datetime.now(timezone.utc)
    if duration == "none":
        return None
    if duration == "7d":
        return now + timedelta(days=7)
    months = {"1m": 1, "3m": 3, "6m": 6, "1y": 12}[duration]
    return _add_months(now, months)


def public_base(request_base: str) -> str:
    # PUBLIC_BASE_URL is the domain printed codes must reach, e.g. https://chreviq.app
    return os.environ.get("PUBLIC_BASE_URL", request_base).rstrip("/")


def create_link(req: QRRequest, base: str) -> tuple[str, str, datetime]:
    """Return (link, label, expires_at). The link carries the code's data and end date,
    signed, so no database is needed. Raises ValueError on bad input."""
    _, label = build_static_payload(req)
    expires = compute_expiry(req.duration)
    if expires is None:
        raise ValueError("This code has no expiry, so it doesn't need a link.")
    section = getattr(req, req.qr_type)
    data = section if isinstance(section, str) else section.model_dump()
    packed = json.dumps({"t": req.qr_type, "d": data, "e": int(expires.timestamp())}, separators=(",", ":"))
    body = _b64(zlib.compress(packed.encode(), 9))
    return f"{base}/r/{body}.{_sign(body)}", label, expires


def lookup(code: str) -> dict | None:
    """The code's record, or None when the link is malformed or its signature is wrong."""
    body, _, sig = code.partition(".")
    if not body or len(code) > 4000 or not hmac.compare_digest(sig, _sign(body)):
        return None
    try:
        info = json.loads(zlib.decompress(_unb64(body)))
        req = QRRequest(qr_type=info["t"], **{info["t"]: info["d"]})
        payload, label = build_static_payload(req)
    except (ValueError, KeyError, TypeError, zlib.error):
        return None
    return {
        "id": hashlib.sha256(body.encode()).hexdigest()[:16],
        "qr_type": info["t"],
        "payload": payload,
        "label": label,
        "data_json": json.dumps(info["d"]),
        "expires_at": datetime.fromtimestamp(info["e"], timezone.utc).isoformat(),
    }


def is_expired(row: dict, now: datetime | None = None) -> bool:
    now = now or datetime.now(timezone.utc)
    return datetime.fromisoformat(row["expires_at"]) <= now


def nice_date(iso: str) -> str:
    dt = datetime.fromisoformat(iso)
    return f"{dt:%b} {dt.day}, {dt.year}"


# ---------------------------------------------------------------- pages

PAGE = """<!doctype html>
<html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>{title} · CHREVIQ</title>
<link rel="icon" type="image/svg+xml" href="/favicon.svg">
<style>
:root{{--paper:#f6efe6;--raised:#fffaf3;--ink:#1e1a1d;--muted:#625760;--pink:#ff48b0;--line:rgba(30,26,29,.2)}}
*{{box-sizing:border-box}}
body{{margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;padding:24px;
background:var(--paper);color:var(--ink);font:16px/1.5 system-ui,-apple-system,"Segoe UI",sans-serif}}
.card{{width:100%;max-width:420px;background:var(--raised);border:1.5px solid var(--ink);border-radius:6px;
box-shadow:6px 6px 0 var(--pink);padding:28px}}
.tag{{font:500 11.5px/1 ui-monospace,Menlo,Consolas,monospace;letter-spacing:.08em;text-transform:uppercase;color:var(--muted)}}
h1{{margin:10px 0 6px;font-size:28px;line-height:1.1;letter-spacing:-.03em}}
p{{margin:8px 0;color:var(--muted)}}
dl{{margin:18px 0 0}} dt{{font:500 11.5px ui-monospace,Menlo,Consolas,monospace;letter-spacing:.08em;text-transform:uppercase;color:var(--muted);margin-top:12px}}
dd{{margin:2px 0 0;font-size:17px;word-break:break-word;white-space:pre-wrap}}
.btn{{display:flex;align-items:center;justify-content:center;gap:8px;width:100%;height:48px;margin-top:20px;border-radius:6px;
border:1.5px solid var(--ink);background:var(--ink);color:var(--paper);font-weight:600;font-size:16px;text-decoration:none;
box-shadow:4px 4px 0 var(--pink);cursor:pointer}}
.btn.alt{{background:var(--raised);color:var(--ink);box-shadow:3px 3px 0 var(--ink)}}
.foot{{margin-top:22px;padding-top:14px;border-top:1.5px dashed var(--line);font-size:13px;color:var(--muted)}}
</style></head><body><main class="card">
<span class="tag">{tag}</span>
<h1>{title}</h1>
{body}
<div class="foot">{foot}</div>
</main>
<script>
document.querySelectorAll('[data-copy]').forEach(function(b){{b.addEventListener('click',function(){{
navigator.clipboard.writeText(b.getAttribute('data-copy')).then(function(){{b.textContent='Copied';}});}});}});
</script></body></html>"""


def _page(title: str, body: str, tag: str, foot: str) -> str:
    return PAGE.format(title=escape(title), body=body, tag=escape(tag), foot=foot)


def _rows(pairs: list[tuple[str, str]]) -> str:
    items = "".join(f"<dt>{escape(k)}</dt><dd>{escape(v)}</dd>" for k, v in pairs if v)
    return f"<dl>{items}</dl>" if items else ""


def _button(href: str, text: str, alt: bool = False) -> str:
    return f'<a class="btn{" alt" if alt else ""}" href="{escape(href, quote=True)}">{escape(text)}</a>'


def _copy(value: str, text: str) -> str:
    return f'<button type="button" class="btn alt" data-copy="{escape(value, quote=True)}">{escape(text)}</button>'


def expired_page(row: dict) -> str:
    body = (
        f"<p>It stopped working on {escape(nice_date(row['expires_at']))}.</p>"
        "<p>Ask the owner for a fresh one.</p>"
    )
    return _page("This code has expired", body, "Expired", "Made with CHREVIQ")


def not_found_page() -> str:
    return _page("Hmm, no code here", "<p>This link doesn't match any CHREVIQ code.</p>", "404", "Made with CHREVIQ")


def landing(row: dict, code: str) -> tuple[str | None, str | None]:
    """Return (redirect_url, html). Exactly one is set."""
    payload: str = row["payload"]
    qr_type: str = row["qr_type"]
    data = json.loads(row["data_json"])
    foot = f"Works until {escape(nice_date(row['expires_at']))} · Made with CHREVIQ"

    if payload.startswith(("https://", "http://")):
        return payload, None

    if qr_type == "text":
        body = f"<dl><dd>{escape(data)}</dd></dl>" + _copy(data, "Copy text")
        return None, _page("A note for you", body, "Text", foot)

    if qr_type == "wifi":
        open_net = data["security"] == "nopass"
        pairs = [("Network", data["ssid"]), ("Password", "" if open_net else data["password"]),
                 ("Security", "Open" if open_net else data["security"])]
        body = _rows(pairs)
        if not open_net and data["password"]:
            body += _copy(data["password"], "Copy password")
        body += "<p>Open your Wi-Fi settings, tap this network and paste the password.</p>"
        return None, _page(data["ssid"], body, "Wi-Fi", foot)

    if qr_type == "vcard":
        pairs = [("Phone", data["phone"]), ("Email", data["email"]),
                 ("Company", data["organization"]), ("Website", data["website"])]
        body = _rows(pairs) + _button(f"/r/{code}/file", "Save contact")
        return None, _page(data["full_name"] or data["email"] or data["phone"], body, "Contact", foot)

    if qr_type == "event":
        pairs = [("Starts", data["start"].replace("T", " ")), ("Ends", data["end"].replace("T", " ")),
                 ("Where", data["location"]), ("Details", data["description"])]
        body = _rows(pairs) + _button(f"/r/{code}/file", "Add to calendar")
        return None, _page(data["title"], body, "Event", foot)

    if qr_type == "email":
        body = _rows([("To", data["to"]), ("Subject", data["subject"]), ("Message", data["body"])])
        return None, _page("Send an email", body + _button(payload, "Write the email"), "Email", foot)

    if qr_type == "phone":
        number = payload.removeprefix("tel:")
        return None, _page(number, _button(payload, "Call"), "Call", foot)

    if qr_type == "sms":
        _, number, message = payload.split(":", 2)
        href = f"sms:{number}" + (f"?body={quote(message)}" if message else "")
        body = _rows([("Message", message)]) + _button(href, "Send text")
        return None, _page(number, body, "SMS", foot)

    if qr_type == "location":
        lat_lng = payload.removeprefix("geo:")
        href = f"https://www.google.com/maps?q={quote(lat_lng)}"
        return None, _page("A place on the map", _rows([("Coordinates", lat_lng)]) + _button(href, "Open in Maps"),
                           "Location", foot)

    if qr_type == "crypto":
        body = _rows([("Coin", data["coin"].title()), ("Amount", data["amount"]), ("Address", data["address"]),
                      ("Note", data["label"])])
        body += _button(payload, "Open in wallet") + _copy(data["address"], "Copy address")
        return None, _page("Payment request", body, "Crypto", foot)

    if qr_type == "facetime":
        target = payload.split(":", 1)[1]
        return None, _page(target, _button(payload, "Start FaceTime"), "FaceTime", foot)

    if qr_type == "skype":
        return None, _page(data["username"], _button(payload, "Open in Skype"), "Skype", foot)

    if qr_type == "upi":
        body = _rows([("Pay to", data["name"]), ("UPI ID", data["vpa"]), ("Amount", data["amount"] and f"₹{data['amount']}"),
                      ("Note", data["note"])])
        body += _button(payload, "Pay with a UPI app") + _copy(data["vpa"], "Copy UPI ID")
        return None, _page("Payment request", body, "UPI", foot)

    if qr_type == "bank":
        account = re.sub(r"[\s-]", "", data["iban"]).upper()
        currency = (data.get("currency") or "EUR").upper()
        body = _rows([("Account name", data["name"]), ("Bank", data.get("bank_name", "")), ("Account", account),
                      ("SWIFT/BIC", data["bic"]), ("Amount", data["amount"] and f"{currency} {data['amount']}"),
                      ("Reference", data["reference"])])
        body += _copy(account, "Copy account number")
        return None, _page("Bank transfer", body, "Bank", foot)

    return None, _page("Scanned", _rows([("Data", payload)]), qr_type, foot)


def download_file(row: dict) -> tuple[bytes, str, str] | None:
    """(.vcf or .ics bytes, media type, filename) for contact and event codes."""
    payload: str = row["payload"]
    if row["qr_type"] == "vcard":
        return payload.replace("\n", "\r\n").encode(), "text/vcard", "contact.vcf"
    if row["qr_type"] == "event":
        ics = "\r\n".join(["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//CHREVIQ//EN",
                           *payload.split("\n")[:1],
                           f"UID:{row['id']}@chreviq", f"DTSTAMP:{datetime.now(timezone.utc):%Y%m%dT%H%M%SZ}",
                           *payload.split("\n")[1:], "END:VCALENDAR"])
        return ics.encode(), "text/calendar", "event.ics"
    return None
