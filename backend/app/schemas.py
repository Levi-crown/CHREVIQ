from __future__ import annotations

import re
from typing import Literal
from pydantic import BaseModel, Field, field_validator

QRType = Literal[
    "url", "text", "wifi", "vcard", "email", "phone", "sms", "whatsapp",
    "location", "event", "social", "crypto",
    "facetime", "skype", "zoom", "app", "review", "directions", "upi", "bank",
]
SocialPlatform = Literal[
    "instagram", "facebook", "tiktok", "x", "youtube", "linkedin",
    "github", "telegram", "threads", "spotify", "paypal",
    "snapchat", "pinterest", "reddit", "twitch", "discord", "messenger", "bluesky",
    "soundcloud", "behance", "dribbble", "medium", "patreon", "kofi", "cashapp", "venmo",
]
CryptoCoin = Literal["bitcoin", "ethereum", "litecoin", "dogecoin", "bitcoincash", "solana", "monero", "dash"]
Duration = Literal["none", "7d", "1m", "3m", "6m", "1y"]
WifiSecurity = Literal["WPA", "WEP", "nopass"]

HEX_COLOR_RE = re.compile(r"^#[0-9A-Fa-f]{6}$")


class WifiPayload(BaseModel):
    ssid: str = ""
    password: str = ""
    security: WifiSecurity = "WPA"
    hidden: bool = False


class VCardPayload(BaseModel):
    full_name: str = ""
    phone: str = ""
    email: str = ""
    organization: str = ""
    website: str = ""


class EmailPayload(BaseModel):
    to: str = ""
    subject: str = ""
    body: str = ""


class PhonePayload(BaseModel):
    number: str = ""


class MessagePayload(BaseModel):
    number: str = ""
    message: str = ""


class LocationPayload(BaseModel):
    latitude: str = ""
    longitude: str = ""
    query: str = ""


class EventPayload(BaseModel):
    title: str = ""
    location: str = ""
    # HTML datetime-local values, e.g. 2026-12-24T18:30
    start: str = ""
    end: str = ""
    description: str = ""


class SocialPayload(BaseModel):
    platform: SocialPlatform = "instagram"
    handle: str = ""


class CryptoPayload(BaseModel):
    coin: CryptoCoin = "bitcoin"
    address: str = ""
    amount: str = ""
    label: str = ""


class FaceTimePayload(BaseModel):
    target: str = ""
    audio_only: bool = False


class SkypePayload(BaseModel):
    username: str = ""
    action: Literal["call", "chat"] = "call"


class ZoomPayload(BaseModel):
    meeting_id: str = ""
    passcode: str = ""


class AppPayload(BaseModel):
    store: Literal["apple", "google"] = "apple"
    app_id: str = ""


class ReviewPayload(BaseModel):
    place_id: str = ""


class DirectionsPayload(BaseModel):
    destination: str = ""
    mode: Literal["driving", "walking", "transit", "bicycling"] = "driving"


class UpiPayload(BaseModel):
    vpa: str = ""
    name: str = ""
    amount: str = ""
    note: str = ""


class BankPayload(BaseModel):
    name: str = ""
    bank_name: str = ""
    iban: str = ""  # an IBAN or any local account number
    bic: str = ""
    currency: str = "EUR"
    amount: str = ""
    reference: str = ""


class QRRequest(BaseModel):
    qr_type: QRType = "url"
    url: str = ""
    text: str = ""
    wifi: WifiPayload = Field(default_factory=WifiPayload)
    vcard: VCardPayload = Field(default_factory=VCardPayload)
    email: EmailPayload = Field(default_factory=EmailPayload)
    phone: PhonePayload = Field(default_factory=PhonePayload)
    sms: MessagePayload = Field(default_factory=MessagePayload)
    whatsapp: MessagePayload = Field(default_factory=MessagePayload)
    location: LocationPayload = Field(default_factory=LocationPayload)
    event: EventPayload = Field(default_factory=EventPayload)
    social: SocialPayload = Field(default_factory=SocialPayload)
    crypto: CryptoPayload = Field(default_factory=CryptoPayload)
    facetime: FaceTimePayload = Field(default_factory=FaceTimePayload)
    skype: SkypePayload = Field(default_factory=SkypePayload)
    zoom: ZoomPayload = Field(default_factory=ZoomPayload)
    app: AppPayload = Field(default_factory=AppPayload)
    review: ReviewPayload = Field(default_factory=ReviewPayload)
    directions: DirectionsPayload = Field(default_factory=DirectionsPayload)
    upi: UpiPayload = Field(default_factory=UpiPayload)
    bank: BankPayload = Field(default_factory=BankPayload)

    # "none" = static code that never expires; anything else = short CHREVIQ link with an end date
    duration: Duration = "none"

    fg_color: str = "#0B0C0E"
    bg_color: str = "#FFFFFF"

    # Original logo data URL (PNG, JPG, WebP, or SVG) used for SVG output & preview
    logo_data_url: str | None = None
    # Optional rasterized PNG data URL (sent by frontend when user uploads an SVG logo)
    logo_png_data_url: str | None = None
    logo_scale: float = Field(default=0.22, ge=0.12, le=0.28)
    logo_shape: Literal["auto", "square", "circle"] = "auto"
    size: int = Field(default=1024, ge=256, le=2048)

    @field_validator("fg_color")
    @classmethod
    def validate_fg_color(cls, value: str) -> str:
        val = value.strip()
        if not HEX_COLOR_RE.match(val):
            raise ValueError("fg_color must be a 6-digit hex color like #0B0C0E")
        return val

    @field_validator("bg_color")
    @classmethod
    def validate_bg_color(cls, value: str) -> str:
        val = value.strip()
        if val.lower() == "transparent":
            return "transparent"
        if not HEX_COLOR_RE.match(val):
            raise ValueError("bg_color must be a 6-digit hex color or 'transparent'")
        return val


class QRPreviewResponse(BaseModel):
    svg: str
    payload: str
    label: str
    error_correction: str
    version: int
    contrast_ratio: float
    contrast_ok: bool
    permanent: bool = True
    expires_at: str | None = None
