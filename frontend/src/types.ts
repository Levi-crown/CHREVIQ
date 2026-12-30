export type QRType =
  | 'url'
  | 'text'
  | 'wifi'
  | 'vcard'
  | 'email'
  | 'phone'
  | 'sms'
  | 'whatsapp'
  | 'location'
  | 'event'
  | 'social'
  | 'crypto'
  | 'facetime'
  | 'skype'
  | 'zoom'
  | 'app'
  | 'review'
  | 'directions'
  | 'upi'
  | 'bank'
export type SocialPlatform =
  | 'instagram'
  | 'facebook'
  | 'tiktok'
  | 'x'
  | 'youtube'
  | 'linkedin'
  | 'github'
  | 'telegram'
  | 'threads'
  | 'spotify'
  | 'paypal'
  | 'snapchat'
  | 'pinterest'
  | 'reddit'
  | 'twitch'
  | 'discord'
  | 'messenger'
  | 'bluesky'
  | 'soundcloud'
  | 'behance'
  | 'dribbble'
  | 'medium'
  | 'patreon'
  | 'kofi'
  | 'cashapp'
  | 'venmo'
export type CryptoCoin =
  | 'bitcoin'
  | 'ethereum'
  | 'litecoin'
  | 'dogecoin'
  | 'bitcoincash'
  | 'solana'
  | 'monero'
  | 'dash'
export type Duration = 'none' | '7d' | '1m' | '3m' | '6m' | '1y'
export type WifiSecurity = 'WPA' | 'WEP' | 'nopass'
export type NavTab = 'home' | 'create' | 'about'

export interface WifiPayload {
  ssid: string
  password: string
  security: WifiSecurity
  hidden: boolean
}

export interface VCardPayload {
  full_name: string
  phone: string
  email: string
  organization: string
  website: string
}

export interface EmailPayload {
  to: string
  subject: string
  body: string
}

export interface PhonePayload {
  number: string
}

export interface MessagePayload {
  number: string
  message: string
}

export interface LocationPayload {
  latitude: string
  longitude: string
  query: string
}

export interface EventPayload {
  title: string
  location: string
  start: string
  end: string
  description: string
}

export interface SocialPayload {
  platform: SocialPlatform
  handle: string
}

export interface CryptoPayload {
  coin: CryptoCoin
  address: string
  amount: string
  label: string
}

export interface QRConfig {
  qr_type: QRType
  url: string
  text: string
  wifi: WifiPayload
  vcard: VCardPayload
  email: EmailPayload
  phone: PhonePayload
  sms: MessagePayload
  whatsapp: MessagePayload
  location: LocationPayload
  event: EventPayload
  social: SocialPayload
  crypto: CryptoPayload
  facetime: { target: string; audio_only: boolean }
  skype: { username: string; action: 'call' | 'chat' }
  zoom: { meeting_id: string; passcode: string }
  app: { store: 'apple' | 'google'; app_id: string }
  review: { place_id: string }
  directions: { destination: string; mode: 'driving' | 'walking' | 'transit' | 'bicycling' }
  upi: { vpa: string; name: string; amount: string; note: string }
  bank: {
    name: string
    bank_name: string
    iban: string
    bic: string
    currency: string
    amount: string
    reference: string
  }
  duration: Duration
  fg_color: string
  bg_color: string
  logo_data_url: string | null
  logo_png_data_url: string | null
  logo_scale: number
  logo_shape: 'auto' | 'square' | 'circle'
  size: number
}

export interface QRPreviewResponse {
  svg: string
  payload: string
  label: string
  error_correction: string
  version: number
  contrast_ratio: number
  contrast_ok: boolean
  permanent: boolean
  expires_at: string | null
}
