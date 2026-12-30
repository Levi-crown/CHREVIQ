"""Payload checks for every QR type. Run: uv run python tests/test_payloads.py"""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from app.qr_engine import build_static_payload  # noqa: E402
from app.schemas import QRRequest  # noqa: E402


def payload(**kw) -> str:
    return build_static_payload(QRRequest(**kw))[0]


def raises(**kw) -> bool:
    try:
        build_static_payload(QRRequest(**kw))
    except ValueError:
        return True
    return False


def run() -> None:
    assert payload(qr_type="url", url="example.com") == "https://example.com"
    assert payload(qr_type="email", email={"to": "a@b.co", "subject": "Hi there"}) == "mailto:a@b.co?subject=Hi%20there"
    assert payload(qr_type="email", email={"to": "a@b.co"}) == "mailto:a@b.co"
    assert payload(qr_type="phone", phone={"number": "+63 917-123 4567"}) == "tel:+639171234567"
    assert payload(qr_type="sms", sms={"number": "0917 123", "message": "hello"}) == "SMSTO:0917123:hello"
    assert payload(qr_type="whatsapp", whatsapp={"number": "+63 917", "message": "hi po"}) == "https://wa.me/63917?text=hi%20po"
    assert payload(qr_type="location", location={"latitude": "14.5995", "longitude": "120.9842"}) == "geo:14.5995,120.9842"
    assert payload(qr_type="location", location={"query": "Rizal Park"}).endswith("query=Rizal%20Park")
    assert raises(qr_type="location", location={"latitude": "99", "longitude": "1"})
    ev = payload(qr_type="event", event={"title": "Party; late", "start": "2026-12-24T18:30", "end": "2026-12-24T22:00"})
    assert "DTSTART:20261224T183000" in ev and "DTEND:20261224T220000" in ev and r"SUMMARY:Party\; late" in ev
    assert raises(qr_type="event", event={"title": "x", "start": "2026-12-24T18:30", "end": "2026-12-24T10:00"})
    assert payload(qr_type="social", social={"platform": "tiktok", "handle": "@levi"}) == "https://www.tiktok.com/@levi"
    assert payload(qr_type="social", social={"platform": "x", "handle": "https://x.com/a"}) == "https://x.com/a"
    assert payload(qr_type="crypto", crypto={"coin": "bitcoin", "address": "bc1qxyz", "amount": "0.01"}) == "bitcoin:bc1qxyz?amount=0.01"
    assert raises(qr_type="crypto", crypto={"address": "bad addr"})
    assert raises(qr_type="crypto", crypto={"address": "abc", "amount": "-1"})
    print("all payload checks passed")


if __name__ == "__main__":
    run()


def _new_types():
    from app.qr_engine import build_static_payload as b
    from app.schemas import QRRequest as R
    assert b(R(qr_type="facetime", facetime={"target": "+63 917 123 4567"}))[0] == "facetime:+639171234567"
    assert b(R(qr_type="facetime", facetime={"target": "a@b.co", "audio_only": True}))[0] == "facetime-audio:a@b.co"
    assert b(R(qr_type="skype", skype={"username": "levi.c", "action": "chat"}))[0] == "skype:levi.c?chat"
    assert b(R(qr_type="zoom", zoom={"meeting_id": "123 4567 890", "passcode": "a b"}))[0] == "https://zoom.us/j/1234567890?pwd=a%20b"
    assert b(R(qr_type="app", app={"store": "apple", "app_id": "id389801252"}))[0] == "https://apps.apple.com/app/id389801252"
    assert b(R(qr_type="app", app={"store": "google", "app_id": "com.whatsapp"}))[0].endswith("?id=com.whatsapp")
    assert b(R(qr_type="review", review={"place_id": "ChIJN1t_tDeuEmsRUsoyG83frY4"}))[0].endswith("placeid=ChIJN1t_tDeuEmsRUsoyG83frY4")
    assert b(R(qr_type="directions", directions={"destination": "Rizal Park, Manila", "mode": "walking"}))[0] == \
        "https://www.google.com/maps/dir/?api=1&destination=Rizal%20Park%2C%20Manila&travelmode=walking"
    assert b(R(qr_type="upi", upi={"vpa": "shop@okaxis", "name": "Chai Shop", "amount": "50"}))[0] == \
        "upi://pay?pa=shop%40okaxis&pn=Chai%20Shop&am=50.00&cu=INR"
    epc = b(R(qr_type="bank", bank={"name": "Red Cross", "iban": "DE89 3704 0044 0532 0130 00", "amount": "12.5", "reference": "Gift", "currency": "EUR"}))[0]
    local = b(R(qr_type="bank", bank={"name": "Maria Santos", "bank_name": "BDO", "iban": "0012-3456-7890", "currency": "PHP", "amount": "500"}))[0]
    assert local == "Bank transfer\nAccount name: Maria Santos\nBank: BDO\nAccount no.: 001234567890\nAmount: PHP 500.00", local
    assert epc == "BCD\n002\n1\nSCT\n\nRed Cross\nDE89370400440532013000\nEUR12.50\n\n\nGift", epc
    for bad in [R(qr_type="bank", bank={"name": "X", "iban": "DE89370400440532013001"}),
                R(qr_type="zoom", zoom={"meeting_id": "123"}),
                R(qr_type="upi", upi={"vpa": "nope"}),
                R(qr_type="app", app={"store": "google", "app_id": "bad id"})]:
        try:
            b(bad)
        except ValueError:
            continue
        raise AssertionError(f"accepted {bad.qr_type}")
    assert b(R(qr_type="social", social={"platform": "bluesky", "handle": "@levi.bsky.social"}))[0] == "https://bsky.app/profile/levi.bsky.social"
    assert b(R(qr_type="crypto", crypto={"coin": "solana", "address": "7xKXtg2CW87d97TXJSDpbD5jBkheTqA83TZRuJosgAsU"}))[0].startswith("solana:")
    print("new type checks passed")


_new_types()
