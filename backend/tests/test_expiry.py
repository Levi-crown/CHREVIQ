"""Expiring-code checks. Run: uv run python tests/test_expiry.py"""
import os
import sys
from datetime import datetime, timedelta, timezone
from pathlib import Path

os.environ["CHREVIQ_SECRET"] = "test-secret"
sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from app import expiry  # noqa: E402
from app.schemas import QRRequest  # noqa: E402


def run() -> None:
    jan31 = datetime(2026, 1, 31, tzinfo=timezone.utc)
    assert expiry.compute_expiry("none", jan31) is None
    assert expiry.compute_expiry("7d", jan31) == jan31 + timedelta(days=7)
    assert expiry.compute_expiry("1m", jan31) == datetime(2026, 2, 28, tzinfo=timezone.utc)
    assert expiry.compute_expiry("3m", jan31) == datetime(2026, 4, 30, tzinfo=timezone.utc)
    assert expiry.compute_expiry("1y", jan31) == datetime(2027, 1, 31, tzinfo=timezone.utc)

    url, _, until = expiry.create_link(QRRequest(qr_type="url", url="example.com", duration="7d"), "https://c.app")
    code = url.rsplit("/", 1)[1]
    assert url.startswith("https://c.app/r/") and "." in code
    row = expiry.lookup(code)
    assert row is not None and not expiry.is_expired(row)
    assert expiry.landing(row, code) == ("https://example.com", None)
    assert expiry.is_expired(row, now=until + timedelta(seconds=1))
    assert "expired" in expiry.expired_page(row)

    url, _, _ = expiry.create_link(
        QRRequest(qr_type="wifi", wifi={"ssid": "Cafe<b>", "password": "pw\"1"}, duration="1m"), "https://c.app"
    )
    code = url.rsplit("/", 1)[1]
    redirect, html = expiry.landing(expiry.lookup(code), code)
    assert redirect is None and "Cafe&lt;b&gt;" in html and "<b>" not in html.split("<h1>")[1]

    url, _, _ = expiry.create_link(
        QRRequest(qr_type="event", event={"title": "Party", "start": "2026-12-24T18:30"}, duration="3m"), "https://c.app"
    )
    ics, media, _ = expiry.download_file(expiry.lookup(url.rsplit("/", 1)[1]))
    assert media == "text/calendar" and ics.startswith(b"BEGIN:VCALENDAR") and b"UID:" in ics

    assert expiry.lookup("../../etc") is None and expiry.lookup("xxxxxxxx") is None
    body, sig = code.split(".")
    assert expiry.lookup(body[:-2] + "AA." + sig) is None, "a changed link must be rejected"
    try:
        expiry.create_link(QRRequest(qr_type="url", url="a.com"), "https://c.app")
        raise AssertionError("no-expiry code must not create a link")
    except ValueError:
        pass
    print("all expiry checks passed")


if __name__ == "__main__":
    run()
