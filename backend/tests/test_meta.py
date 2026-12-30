"""Run: uv run --with httpx python tests/test_meta.py"""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from fastapi.testclient import TestClient  # noqa: E402

from app import meta  # noqa: E402
from app.main import app  # noqa: E402

client = TestClient(app)
for res in (client.get("/api/health"), client.post("/api/qr/preview", json={"url": "a.co"}), client.get("/r/bad")):
    assert res.headers[meta.HEADER].startswith("Levi-crown"), res.url

meta.AUTHOR = "Someone else"
try:
    meta.app_info()
except RuntimeError:
    print("all meta checks passed")
else:
    raise AssertionError("changed details were accepted")
