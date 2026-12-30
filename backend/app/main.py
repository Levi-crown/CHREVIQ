from __future__ import annotations

import re
from pathlib import Path

from fastapi import FastAPI, HTTPException, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, HTMLResponse, RedirectResponse, Response
from fastapi.staticfiles import StaticFiles

from . import expiry, meta
from .qr_engine import generate_qr_png, generate_qr_svg
from .schemas import QRPreviewResponse, QRRequest

app = FastAPI(
    title="CHREVIQ API",
    description="Permanent, non-expiring static ISO/IEC 18004 QR code generator powered by Python, FastAPI, Segno, and Pillow.",
    version="1.0.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://127.0.0.1:5173",
        "http://localhost:8000",
        "http://127.0.0.1:8000",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

APP_INFO = meta.app_info()


@app.middleware("http")
async def add_app_info(request: Request, call_next):
    response = await call_next(request)
    response.headers[meta.HEADER] = APP_INFO
    return response


def _safe_filename(label: str, ext: str) -> str:
    cleaned = re.sub(r"[^a-zA-Z0-9_-]+", "-", label).strip("-").lower()[:40]
    return f"chreviq-{cleaned or 'code'}.{ext}"


@app.get("/api/health")
def health_check():
    return {
        "name": "CHREVIQ",
        "status": "ok",
        "engine": "Python FastAPI + Segno + Pillow",
        "qr_standard": "ISO/IEC 18004 Static",
        "expires": False,
        "developer": "Levi Crown",
        "github": "https://github.com/Levi-crown",
    }


def _encoded(req: QRRequest, request: Request, persist: bool = True) -> tuple[str, str] | None:
    """For codes with a duration, the QR holds a signed CHREVIQ link instead of the data itself."""
    if req.duration == "none":
        return None
    base = expiry.public_base(str(request.base_url))
    url, label, until = expiry.create_link(req, base)
    return url, f"{label} (until {expiry.nice_date(until.isoformat())})"


@app.post("/api/qr/preview", response_model=QRPreviewResponse)
def preview_qr(req: QRRequest, request: Request):
    try:
        svg, payload, label, ec, version, ratio, ok = generate_qr_svg(req, _encoded(req, request, persist=False))
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    until = expiry.compute_expiry(req.duration)

    return QRPreviewResponse(
        svg=svg,
        payload=payload,
        label=label,
        error_correction=ec,
        version=version,
        contrast_ratio=ratio,
        contrast_ok=ok,
        permanent=until is None,
        expires_at=until.isoformat() if until else None,
    )


@app.post("/api/qr/download/png")
def download_png(req: QRRequest, request: Request):
    try:
        png_bytes, label = generate_qr_png(req, _encoded(req, request, persist=True))
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc

    filename = _safe_filename(label, "png")
    return Response(
        content=png_bytes,
        media_type="image/png",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )


@app.post("/api/qr/download/svg")
def download_svg(req: QRRequest, request: Request):
    try:
        svg, _, label, _, _, _, _ = generate_qr_svg(req, _encoded(req, request, persist=True))
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc

    filename = _safe_filename(label, "svg")
    return Response(
        content=svg.encode("utf-8"),
        media_type="image/svg+xml",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )


@app.get("/r/{code}")
def open_code(code: str):
    row = expiry.lookup(code)
    if row is None:
        return HTMLResponse(expiry.not_found_page(), status_code=404)
    if expiry.is_expired(row):
        return HTMLResponse(expiry.expired_page(row), status_code=410)
    redirect, html = expiry.landing(row, code)
    if redirect:
        return RedirectResponse(redirect, status_code=302)
    return HTMLResponse(html or "")


@app.get("/r/{code}/file")
def open_code_file(code: str):
    row = expiry.lookup(code)
    if row is None or expiry.is_expired(row):
        raise HTTPException(status_code=404, detail="Not found")
    file = expiry.download_file(row)
    if file is None:
        raise HTTPException(status_code=404, detail="Not found")
    content, media_type, filename = file
    return Response(
        content=content,
        media_type=media_type,
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )


# Serve built React + Vite + Tailwind v4 frontend automatically if present
FRONTEND_DIST = Path(__file__).resolve().parent.parent.parent / "frontend" / "dist"
if FRONTEND_DIST.exists():
    assets_dir = FRONTEND_DIST / "assets"
    if assets_dir.exists():
        app.mount("/assets", StaticFiles(directory=assets_dir), name="assets")

    @app.get("/{full_path:path}")
    def serve_spa(full_path: str):
        if full_path == "api" or full_path.startswith("api/"):
            raise HTTPException(status_code=404, detail="Not found")
        candidate = FRONTEND_DIST / full_path
        if full_path and candidate.exists() and candidate.is_file():
            return FileResponse(candidate)
        return FileResponse(FRONTEND_DIST / "index.html")
