import { Suspense, lazy, useCallback, useEffect, useRef, useState } from 'react'
import type { MouseEvent } from 'react'
import { flushSync } from 'react-dom'
import type { LucideIcon } from 'lucide-react'
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  AtSign,
  AppWindow,
  Bitcoin,
  Headset,
  IndianRupee,
  Landmark,
  MonitorPlay,
  Navigation,
  Star,
  Video,
  CalendarDays,
  Check,
  CheckCircle2,
  Coffee,
  Contact,
  Copy,
  Download,
  Eye,
  EyeOff,
  Link2,
  Loader2,
  Mail,
  MapPin,
  MessageCircle,
  MessageSquare,
  Moon,
  Phone,
  QrCode,
  Sun,
  Type,
  Upload,
  Wifi,
  X,
} from 'lucide-react'
import { downloadQRFile, fetchQRPreview, processLogoFile } from './api'
import { ColorPicker } from './components/ColorPicker'
import { Logo, LogoMark } from './components/Logo'
import { PreviewModal } from './components/PreviewModal'
import { getMetaForView, pathForType, resolveRoute, routeForType, syncDocumentHead } from './seo'
import type { Duration, NavTab, QRConfig, QRPreviewResponse, QRType } from './types'

const ThreeBackground = lazy(() =>
  import('./components/ThreeBackground').then((mod) => ({ default: mod.ThreeBackground })),
)

const DEVELOPER_NAME = 'Levi Crown'
const DEVELOPER_GITHUB_URL = 'https://github.com/Levi-crown'
const SOURCE_URL = 'https://github.com/Levi-crown/CHREVIQ'
const DEVELOPER_GITHUB_LABEL = 'github.com/Levi-crown'
const BUY_ME_A_COFFEE_URL = (import.meta.env.VITE_BMC_URL as string | undefined) || 'https://buymeacoffee.com/LevNotFound'

const FG_PRESETS = [
  '#1E1A1D',
  '#C2186B',
  '#7A1F5C',
  '#0C4A6E',
  '#0F5132',
  '#991B1B',
  '#9A3412',
  '#3F2E21',
  '#115E59',
  '#1D3557',
  '#374151',
  '#000000',
]

const BG_PRESETS = [
  '#FFFFFF',
  '#FFFAF3',
  '#F6EFE6',
  '#FDF2F8',
  '#FFE4F1',
  '#ECFDF5',
  '#FEFCE8',
  '#EFF6FF',
  '#1E1A1D',
  '#17131A',
  '#000000',
]

const DEFAULT_CONFIG: QRConfig = {
  qr_type: 'url',
  url: '',
  text: '',
  wifi: { ssid: '', password: '', security: 'WPA', hidden: false },
  vcard: { full_name: '', phone: '', email: '', organization: '', website: '' },
  email: { to: '', subject: '', body: '' },
  phone: { number: '' },
  sms: { number: '', message: '' },
  whatsapp: { number: '', message: '' },
  location: { latitude: '', longitude: '', query: '' },
  event: { title: '', location: '', start: '', end: '', description: '' },
  social: { platform: 'instagram', handle: '' },
  crypto: { coin: 'bitcoin', address: '', amount: '', label: '' },
  facetime: { target: '', audio_only: false },
  skype: { username: '', action: 'call' },
  zoom: { meeting_id: '', passcode: '' },
  app: { store: 'apple', app_id: '' },
  review: { place_id: '' },
  directions: { destination: '', mode: 'driving' },
  upi: { vpa: '', name: '', amount: '', note: '' },
  bank: { name: '', bank_name: '', iban: '', bic: '', currency: 'PHP', amount: '', reference: '' },
  duration: 'none',
  fg_color: '#1E1A1D',
  bg_color: '#FFFFFF',
  logo_data_url: null,
  logo_png_data_url: null,
  logo_scale: 0.22,
  logo_shape: 'auto',
  size: 1024,
}

type FieldKind = 'input' | 'textarea' | 'select' | 'checkbox' | 'password'

interface Field {
  /** '' for the plain-string sections (url, text) */
  key: string
  label: string
  kind?: FieldKind
  inputType?: string
  placeholder?: string
  options?: [string, string][]
  wide?: boolean
  autoComplete?: string
  maxLength?: number
}

interface TypeDef {
  id: QRType
  label: string
  icon: LucideIcon
  fields: Field[]
  hint?: string
  ready: (c: QRConfig) => boolean
}

const filled = (v: string) => v.trim().length > 0

const TYPES: TypeDef[] = [
  {
    id: 'url',
    label: 'Link',
    icon: Link2,
    fields: [{ key: '', label: 'Link', inputType: 'url', placeholder: 'https://example.com', wide: true }],
    hint: 'Paste any link. Your site, your shop, your menu.',
    ready: (c) => filled(c.url),
  },
  {
    id: 'text',
    label: 'Text',
    icon: Type,
    fields: [
      { key: '', label: 'Your text', kind: 'textarea', maxLength: 2000, placeholder: 'Type anything', wide: true },
    ],
    hint: 'Up to 2,000 characters. Reads fine even without internet.',
    ready: (c) => filled(c.text),
  },
  {
    id: 'wifi',
    label: 'Wi-Fi',
    icon: Wifi,
    fields: [
      { key: 'ssid', label: 'Network name', placeholder: 'Office-5G' },
      { key: 'password', label: 'Password', kind: 'password', placeholder: 'Network password' },
      {
        key: 'security',
        label: 'Security',
        kind: 'select',
        options: [
          ['WPA', 'WPA / WPA2 / WPA3'],
          ['WEP', 'WEP'],
          ['nopass', 'Open (no password)'],
        ],
      },
      { key: 'hidden', label: 'This network is hidden', kind: 'checkbox' },
    ],
    hint: 'Guests scan and they’re online. No more spelling out passwords.',
    ready: (c) => filled(c.wifi.ssid),
  },
  {
    id: 'vcard',
    label: 'Contact',
    icon: Contact,
    fields: [
      { key: 'full_name', label: 'Full name', placeholder: 'Juan dela Cruz', autoComplete: 'name' },
      { key: 'phone', label: 'Phone', inputType: 'tel', placeholder: '+63 917 123 4567' },
      { key: 'email', label: 'Email', inputType: 'email', placeholder: 'name@domain.com', autoComplete: 'email' },
      { key: 'organization', label: 'Company', placeholder: 'Optional' },
      { key: 'website', label: 'Website', inputType: 'url', placeholder: 'https://example.com', wide: true },
    ],
    hint: 'A name, phone or email is enough. Everything else is a bonus.',
    ready: (c) => filled(c.vcard.full_name) || filled(c.vcard.phone) || filled(c.vcard.email),
  },
  {
    id: 'email',
    label: 'Email',
    icon: Mail,
    fields: [
      { key: 'to', label: 'Send to', inputType: 'email', placeholder: 'hello@shop.ph', wide: true },
      { key: 'subject', label: 'Subject', placeholder: 'Optional', wide: true },
      { key: 'body', label: 'Message', kind: 'textarea', placeholder: 'Optional', wide: true },
    ],
    hint: 'One scan opens an email to you, ready to send.',
    ready: (c) => filled(c.email.to),
  },
  {
    id: 'phone',
    label: 'Call',
    icon: Phone,
    fields: [{ key: 'number', label: 'Phone number', inputType: 'tel', placeholder: '+63 917 123 4567', wide: true }],
    hint: 'One scan and their phone is ready to call you.',
    ready: (c) => filled(c.phone.number),
  },
  {
    id: 'sms',
    label: 'SMS',
    icon: MessageSquare,
    fields: [
      { key: 'number', label: 'Phone number', inputType: 'tel', placeholder: '+63 917 123 4567', wide: true },
      { key: 'message', label: 'Message', kind: 'textarea', placeholder: 'Optional', wide: true },
    ],
    hint: 'One scan opens a text to you with your message ready.',
    ready: (c) => filled(c.sms.number),
  },
  {
    id: 'whatsapp',
    label: 'WhatsApp',
    icon: MessageCircle,
    fields: [
      { key: 'number', label: 'Number with country code', inputType: 'tel', placeholder: '+63 917 123 4567', wide: true },
      { key: 'message', label: 'Starting message', kind: 'textarea', placeholder: 'Optional', wide: true },
    ],
    hint: 'One scan opens a WhatsApp chat with you.',
    ready: (c) => filled(c.whatsapp.number),
  },
  {
    id: 'location',
    label: 'Location',
    icon: MapPin,
    fields: [
      { key: 'query', label: 'Address or place', placeholder: 'Rizal Park, Manila', wide: true },
      { key: 'latitude', label: 'Latitude', placeholder: '14.5826' },
      { key: 'longitude', label: 'Longitude', placeholder: '120.9787' },
    ],
    hint: 'Type an address or paste exact coordinates. If you fill in both, coordinates win.',
    ready: (c) => filled(c.location.query) || (filled(c.location.latitude) && filled(c.location.longitude)),
  },
  {
    id: 'event',
    label: 'Event',
    icon: CalendarDays,
    fields: [
      { key: 'title', label: 'Event name', placeholder: 'Christmas party', wide: true },
      { key: 'start', label: 'Starts', inputType: 'datetime-local' },
      { key: 'end', label: 'Ends', inputType: 'datetime-local' },
      { key: 'location', label: 'Where', placeholder: 'Optional', wide: true },
      { key: 'description', label: 'Details', kind: 'textarea', placeholder: 'Optional', wide: true },
    ],
    hint: 'One scan and it’s on their calendar.',
    ready: (c) => filled(c.event.title) && filled(c.event.start),
  },
  {
    id: 'social',
    label: 'Social',
    icon: AtSign,
    fields: [
      {
        key: 'platform',
        label: 'Platform',
        kind: 'select',
        options: [
          ['instagram', 'Instagram'],
          ['facebook', 'Facebook'],
          ['tiktok', 'TikTok'],
          ['x', 'X (Twitter)'],
          ['youtube', 'YouTube'],
          ['linkedin', 'LinkedIn'],
          ['github', 'GitHub'],
          ['telegram', 'Telegram'],
          ['threads', 'Threads'],
          ['spotify', 'Spotify'],
          ['paypal', 'PayPal.me'],
          ['snapchat', 'Snapchat'],
          ['pinterest', 'Pinterest'],
          ['reddit', 'Reddit'],
          ['twitch', 'Twitch'],
          ['discord', 'Discord (invite code)'],
          ['messenger', 'Messenger'],
          ['bluesky', 'Bluesky'],
          ['soundcloud', 'SoundCloud'],
          ['behance', 'Behance'],
          ['dribbble', 'Dribbble'],
          ['medium', 'Medium'],
          ['patreon', 'Patreon'],
          ['kofi', 'Ko-fi'],
          ['cashapp', 'Cash App'],
          ['venmo', 'Venmo'],
        ],
      },
      { key: 'handle', label: 'Username', placeholder: '@yourname' },
    ],
    hint: 'Pasting your full profile link works too.',
    ready: (c) => filled(c.social.handle),
  },
  {
    id: 'crypto',
    label: 'Crypto',
    icon: Bitcoin,
    fields: [
      {
        key: 'coin',
        label: 'Coin',
        kind: 'select',
        options: [
          ['bitcoin', 'Bitcoin'],
          ['ethereum', 'Ethereum'],
          ['litecoin', 'Litecoin'],
          ['dogecoin', 'Dogecoin'],
          ['bitcoincash', 'Bitcoin Cash'],
          ['solana', 'Solana'],
          ['monero', 'Monero'],
          ['dash', 'Dash'],
        ],
      },
      { key: 'amount', label: 'Amount', placeholder: 'Optional, e.g. 0.001' },
      { key: 'address', label: 'Wallet address', placeholder: 'bc1q…', wide: true },
      { key: 'label', label: 'Note for the payer', placeholder: 'Optional', wide: true },
    ],
    hint: 'Check the address twice. You can’t fix it once it’s printed.',
    ready: (c) => filled(c.crypto.address),
  },
  {
    id: 'app',
    label: 'App download',
    icon: AppWindow,
    fields: [
      {
        key: 'store',
        label: 'Store',
        kind: 'select',
        options: [
          ['apple', 'App Store (iPhone)'],
          ['google', 'Google Play (Android)'],
        ],
      },
      { key: 'app_id', label: 'App ID', placeholder: 'id389801252 or com.example.app' },
    ],
    hint: 'One scan opens your app’s store page. Pasting the store link works too.',
    ready: (c) => filled(c.app.app_id),
  },
  {
    id: 'review',
    label: 'Google review',
    icon: Star,
    fields: [{ key: 'place_id', label: 'Place ID or review link', placeholder: 'ChIJN1t_tDeuEmsRUsoyG83frY4', wide: true }],
    hint: 'One scan opens the “write a review” box for your business. Find your Place ID in Google’s Place ID Finder.',
    ready: (c) => filled(c.review.place_id),
  },
  {
    id: 'directions',
    label: 'Directions',
    icon: Navigation,
    fields: [
      { key: 'destination', label: 'Destination', placeholder: 'SM Mall of Asia, Pasay', wide: true },
      {
        key: 'mode',
        label: 'Getting there by',
        kind: 'select',
        options: [
          ['driving', 'Car'],
          ['walking', 'Walking'],
          ['transit', 'Public transport'],
          ['bicycling', 'Bike'],
        ],
      },
    ],
    hint: 'One scan starts turn-by-turn directions to you.',
    ready: (c) => filled(c.directions.destination),
  },
  {
    id: 'zoom',
    label: 'Zoom',
    icon: MonitorPlay,
    fields: [
      { key: 'meeting_id', label: 'Meeting ID', placeholder: '123 4567 8901' },
      { key: 'passcode', label: 'Passcode', placeholder: 'Optional' },
    ],
    hint: 'One scan and they’re in your meeting.',
    ready: (c) => filled(c.zoom.meeting_id),
  },
  {
    id: 'facetime',
    label: 'FaceTime',
    icon: Video,
    fields: [
      { key: 'target', label: 'Phone or Apple ID email', placeholder: '+63 917 123 4567', wide: true },
      { key: 'audio_only', label: 'Audio only', kind: 'checkbox' },
    ],
    hint: 'One scan starts a FaceTime call on iPhone, iPad or Mac.',
    ready: (c) => filled(c.facetime.target),
  },
  {
    id: 'skype',
    label: 'Skype',
    icon: Headset,
    fields: [
      { key: 'username', label: 'Skype name', placeholder: 'live:yourname' },
      {
        key: 'action',
        label: 'On scan',
        kind: 'select',
        options: [
          ['call', 'Start a call'],
          ['chat', 'Open a chat'],
        ],
      },
    ],
    ready: (c) => filled(c.skype.username),
  },
  {
    id: 'upi',
    label: 'UPI payment',
    icon: IndianRupee,
    fields: [
      { key: 'vpa', label: 'UPI ID', placeholder: 'yourname@okaxis' },
      { key: 'name', label: 'Payee name', placeholder: 'Optional' },
      { key: 'amount', label: 'Amount (₹)', placeholder: 'Optional' },
      { key: 'note', label: 'Note', placeholder: 'Optional' },
    ],
    hint: 'Works with GPay, PhonePe, Paytm and any UPI app in India.',
    ready: (c) => filled(c.upi.vpa),
  },
  {
    id: 'bank',
    label: 'Bank transfer',
    icon: Landmark,
    fields: [
      { key: 'name', label: 'Account name', placeholder: 'Maria Santos', wide: true },
      { key: 'bank_name', label: 'Bank', placeholder: 'BDO, Chase, HSBC…' },
      { key: 'iban', label: 'Account number or IBAN', placeholder: '0012 3456 7890' },
      { key: 'bic', label: 'SWIFT/BIC', placeholder: 'Optional' },
      {
        key: 'currency',
        label: 'Currency',
        kind: 'select',
        options: [
          ['PHP', 'PHP · Philippine peso'],
          ['USD', 'USD · US dollar'],
          ['EUR', 'EUR · Euro'],
          ['GBP', 'GBP · British pound'],
          ['JPY', 'JPY · Japanese yen'],
          ['SGD', 'SGD · Singapore dollar'],
          ['AUD', 'AUD · Australian dollar'],
          ['CAD', 'CAD · Canadian dollar'],
          ['INR', 'INR · Indian rupee'],
          ['AED', 'AED · UAE dirham'],
          ['SAR', 'SAR · Saudi riyal'],
          ['HKD', 'HKD · Hong Kong dollar'],
          ['KRW', 'KRW · South Korean won'],
          ['CNY', 'CNY · Chinese yuan'],
          ['CHF', 'CHF · Swiss franc'],
        ],
      },
      { key: 'amount', label: 'Amount', placeholder: 'Optional' },
      { key: 'reference', label: 'Reference', placeholder: 'Optional' },
    ],
    hint: 'Any bank, any country: a scan shows your account details, ready to copy. A euro IBAN becomes a SEPA code that EU banking apps fill in for you.',
    ready: (c) => filled(c.bank.iban) && filled(c.bank.name),
  },
]

const DURATIONS: [Duration, string][] = [
  ['none', 'No expiry'],
  ['7d', '7 days'],
  ['1m', '1 month'],
  ['3m', '3 months'],
  ['6m', '6 months'],
  ['1y', '1 year'],
]

// Types whose data is a web link: an expiring code just redirects there after scanning
const LINK_TYPES: QRType[] = ['url', 'whatsapp', 'social', 'app', 'review', 'directions', 'zoom']

const formatDate = (iso: string) =>
  new Date(iso).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })

const TAB_PATHS: Record<NavTab, string> = { home: '/', create: '/create', about: '/about' }

function isPlainClick(e: MouseEvent<HTMLAnchorElement>): boolean {
  return !e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey && e.button === 0
}

// What a scan does, for the type cards on the home page
const TYPE_BLURBS: Record<QRType, string> = {
  url: 'Opens your site, shop or menu',
  text: 'Shows a note, even offline',
  wifi: 'Joins your network in one tap',
  vcard: 'Saves you to their contacts',
  email: 'Starts an email to you',
  phone: 'Dials your number',
  sms: 'Opens a text to you',
  whatsapp: 'Starts a WhatsApp chat',
  location: 'Drops a pin on the map',
  event: 'Adds your event to their calendar',
  social: 'Opens your profile',
  crypto: 'Fills in your wallet address',
  app: 'Opens your app in the store',
  review: 'Opens your Google review box',
  directions: 'Starts directions to you',
  zoom: 'Joins your Zoom meeting',
  facetime: 'Starts a FaceTime call',
  skype: 'Starts a Skype call or chat',
  upi: 'Pays you with any UPI app',
  bank: 'Shares your bank details, any bank',
}

function demoUntil(duration: Duration): string {
  const d = new Date()
  if (duration === '7d') d.setDate(d.getDate() + 7)
  else d.setMonth(d.getMonth() + { '1m': 1, '3m': 3, '6m': 6, '1y': 12, none: 0, '7d': 0 }[duration])
  return formatDate(d.toISOString())
}

const typeDef = (id: QRType) => TYPES.find((t) => t.id === id) ?? TYPES[0]
const hasValidInput = (cfg: QRConfig) => typeDef(cfg.qr_type).ready(cfg)

function readField(cfg: QRConfig, section: QRType, key: string): string | boolean {
  const value = cfg[section] as unknown
  if (!key) return value as string
  return (value as Record<string, string | boolean>)[key]
}

export default function App() {
  const [darkMode, setDarkMode] = useState<boolean>(() => {
    try {
      return localStorage.getItem('chreviq-theme') === 'dark'
    } catch {
      return false
    }
  })
  const initialRoute = resolveRoute(window.location.pathname)
  const [currentPath, setCurrentPath] = useState<string>(() => window.location.pathname)
  const [activeTab, setActiveTab] = useState<NavTab>(() => initialRoute.tab)
  const [config, setConfig] = useState<QRConfig>(() =>
    initialRoute.qrType ? { ...DEFAULT_CONFIG, qr_type: initialRoute.qrType } : DEFAULT_CONFIG,
  )
  const [logoName, setLogoName] = useState<string | null>(null)
  const [showPassword, setShowPassword] = useState(false)

  const [preview, setPreview] = useState<QRPreviewResponse | null>(null)
  const [previewLoading, setPreviewLoading] = useState(false)
  const [previewError, setPreviewError] = useState<string | null>(null)
  const [previewModalOpen, setPreviewModalOpen] = useState(false)

  const [copiedPayload, setCopiedPayload] = useState(false)
  const [downloading, setDownloading] = useState<'png' | 'svg' | null>(null)
  const [justDownloaded, setJustDownloaded] = useState(false)
  const [dragOver, setDragOver] = useState(false)
  const [statusNotice, setStatusNotice] = useState<{
    text: string
    kind: 'success' | 'error'
  } | null>(null)

  const [demoDuration, setDemoDuration] = useState<Duration>('1m')

  const fileInputRef = useRef<HTMLInputElement>(null)
  const noticeTimerRef = useRef<number | null>(null)

  const notify = useCallback((text: string, kind: 'success' | 'error' = 'success') => {
    setStatusNotice({ text, kind })
    if (noticeTimerRef.current) window.clearTimeout(noticeTimerRef.current)
    noticeTimerRef.current = window.setTimeout(() => setStatusNotice(null), 3200)
  }, [])

  useEffect(() => {
    document.documentElement.classList.toggle('dark', darkMode)
    const themeMeta = document.querySelector('meta[name="theme-color"]')
    if (themeMeta) {
      themeMeta.setAttribute('content', darkMode ? '#141116' : '#faf7f8')
    }
    try {
      localStorage.setItem('chreviq-theme', darkMode ? 'dark' : 'light')
    } catch {
      // ignore storage errors
    }
  }, [darkMode])

  useEffect(() => {
    if (!hasValidInput(config)) {
      setPreview(null)
      setPreviewError(null)
      setPreviewLoading(false)
      return
    }

    const controller = new AbortController()
    const timer = window.setTimeout(async () => {
      setPreviewLoading(true)
      setPreviewError(null)
      try {
        const res = await fetchQRPreview(config, controller.signal)
        setPreview(res)
      } catch (err) {
        if ((err as Error).name !== 'AbortError') {
          setPreviewError((err as Error).message || "Couldn't draw the preview. Try again in a second.")
        }
      } finally {
        setPreviewLoading(false)
      }
    }, 160)

    return () => {
      window.clearTimeout(timer)
      controller.abort()
    }
  }, [config])

  function setField(section: QRType, key: string, value: string | boolean) {
    setConfig(
      (prev) =>
        (key
          ? { ...prev, [section]: { ...(prev[section] as object), [key]: value } }
          : { ...prev, [section]: value }) as QRConfig,
    )
  }

  async function handleLogoFiles(files: FileList | null) {
    const file = files?.[0]
    if (!file) return
    try {
      const processed = await processLogoFile(file)
      setConfig((prev) => ({
        ...prev,
        logo_data_url: processed.logo_data_url,
        logo_png_data_url: processed.logo_png_data_url,
      }))
      setLogoName(processed.filename)
      notify('Logo added. We made the code tougher so it still scans.')
    } catch (err) {
      notify((err as Error).message, 'error')
    } finally {
      if (fileInputRef.current) fileInputRef.current.value = ''
    }
  }

  function handleRemoveLogo() {
    setConfig((prev) => ({ ...prev, logo_data_url: null, logo_png_data_url: null }))
    setLogoName(null)
  }

  async function handleDownload(format: 'png' | 'svg') {
    if (!hasValidInput(config)) {
      notify('Fill in the details first.', 'error')
      return
    }
    setDownloading(format)
    try {
      await downloadQRFile(config, format)
      setJustDownloaded(true)
      notify(`Done! Your ${format.toUpperCase()} is downloaded.`)
    } catch (err) {
      notify((err as Error).message, 'error')
    } finally {
      setDownloading(null)
    }
  }

  async function handleCopyPayload() {
    if (!preview) return
    try {
      await navigator.clipboard.writeText(preview.payload)
      setCopiedPayload(true)
      notify('Copied!')
      window.setTimeout(() => setCopiedPayload(false), 1800)
    } catch {
      notify('Couldn’t copy. Your browser blocked it.', 'error')
    }
  }

  const active = typeDef(config.qr_type)

  // Each view has its own URL so the back button and shared links work
  function goTo(tab: NavTab, customPath?: string) {
    const targetPath = customPath ?? TAB_PATHS[tab]
    if (targetPath !== window.location.pathname) {
      window.history.pushState({ inApp: true }, '', targetPath)
    }
    setCurrentPath(targetPath)
    setActiveTab(tab)
    window.scrollTo({ top: 0 })
  }

  // Back: return to the previous page of the site, or home when the page was opened directly
  const backButton = (
    <button
      type="button"
      onClick={() => goTo('home')}
      className="btn-secondary !min-h-11 !px-4 mb-6 inline-flex items-center gap-2 cursor-pointer"
    >
      <ArrowLeft className="w-4 h-4" />
      <span>Back to home</span>
    </button>
  )

  // Size the hero's 3D slot: as tall as the scene needs at this width, but kept on the first screen
  useEffect(() => {
    if (activeTab !== 'home') return
    const fit = () => {
      const el = document.getElementById('hero-scene')
      if (!el) return
      const top = el.getBoundingClientRect().top + window.scrollY
      const byWidth = window.innerWidth * 0.94 * (4.1 / 9.3) * 1.12
      const room = window.innerHeight - top - 16
      const floor = 220
      el.style.height = `${Math.round(Math.min(byWidth, Math.max(room, floor)))}px`
    }
    fit()
    document.fonts?.ready.then(fit)
    window.addEventListener('resize', fit)
    return () => window.removeEventListener('resize', fit)
  }, [activeTab])

  // The 3D scene is sharp behind the home hero and turns into a soft blur behind content
  useEffect(() => {
    const root = document.documentElement
    const update = () => {
      const slot = document.getElementById('hero-scene')?.getBoundingClientRect()
      // Sharp while at least half of the hero's 3D slot is on screen
      root.dataset.scene = activeTab === 'home' && slot && slot.bottom - 72 > slot.height * 0.5 ? 'sharp' : 'soft'
    }
    update()
    window.addEventListener('scroll', update, { passive: true })
    return () => window.removeEventListener('scroll', update)
  }, [activeTab])

  function openCreate(type: QRType) {
    setConfig((prev) => ({ ...prev, qr_type: type }))
    goTo('create', pathForType(type))
  }

  function selectGeneratorType(type: QRType) {
    setConfig((prev) => ({ ...prev, qr_type: type }))
    if (window.location.pathname !== '/create') {
      const nextPath = pathForType(type)
      if (nextPath !== window.location.pathname) {
        window.history.replaceState({ inApp: true }, '', nextPath)
        setCurrentPath(nextPath)
      }
    }
  }

  useEffect(() => {
    const onPop = () => {
      const next = resolveRoute(window.location.pathname)
      setCurrentPath(window.location.pathname)
      setActiveTab(next.tab)
      if (next.qrType) {
        setConfig((prev) => ({ ...prev, qr_type: next.qrType! }))
      }
    }
    window.addEventListener('popstate', onPop)
    return () => window.removeEventListener('popstate', onPop)
  }, [])

  const routeMeta = getMetaForView(activeTab, currentPath, config.qr_type)
  const dedicatedTypeMeta = activeTab === 'create' && currentPath !== '/create' ? routeForType(config.qr_type) : null

  useEffect(() => {
    syncDocumentHead(routeMeta.title, routeMeta.description, routeMeta.canonical)
  }, [routeMeta.title, routeMeta.description, routeMeta.canonical])

  // Theme switch: the new theme spreads out in a circle from the toggle button
  function toggleTheme(e: MouseEvent<HTMLButtonElement>) {
    const next = !darkMode
    const apply = () => {
      document.documentElement.classList.toggle('dark', next)
      flushSync(() => setDarkMode(next))
    }
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    if (!document.startViewTransition || reduce) {
      apply()
      return
    }
    const rect = e.currentTarget.getBoundingClientRect()
    const x = rect.left + rect.width / 2
    const y = rect.top + rect.height / 2
    const radius = Math.hypot(Math.max(x, window.innerWidth - x), Math.max(y, window.innerHeight - y))
    const transition = document.startViewTransition(apply)
    void transition.ready.then(() => {
      document.documentElement.animate(
        { clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${radius}px at ${x}px ${y}px)`] },
        { duration: 700, easing: 'cubic-bezier(0.65, 0, 0.35, 1)', pseudoElement: '::view-transition-new(root)' },
      )
    })
  }

  function renderField(field: Field) {
    const section = active.id
    const id = `f-${section}-${field.key || 'value'}`
    const value = readField(config, section, field.key)
    const kind = field.kind ?? 'input'
    const span = field.wide ? 'sm:col-span-2' : ''

    if (kind === 'checkbox') {
      return (
        <div key={id} className={`flex items-end ${span}`}>
          <label
            htmlFor={id}
            className="lg-control w-full h-12 px-3.5 flex items-center gap-2.5 text-sm cursor-pointer select-none"
          >
            <input
              id={id}
              type="checkbox"
              checked={Boolean(value)}
              onChange={(e) => setField(section, field.key, e.target.checked)}
              className="w-4 h-4 accent-[var(--pink-text)]"
            />
            <span>{field.label}</span>
          </label>
        </div>
      )
    }

    const label = (
      <div className="flex items-center justify-between mb-1.5">
        <label htmlFor={id} className="label">
          {field.label}
        </label>
        {field.maxLength && (
          <span className="label">
            {String(value).length}/{field.maxLength}
          </span>
        )}
      </div>
    )

    if (kind === 'textarea') {
      return (
        <div key={id} className={span}>
          {label}
          <textarea
            id={id}
            rows={3}
            maxLength={field.maxLength}
            value={String(value)}
            onChange={(e) => setField(section, field.key, e.target.value)}
            placeholder={field.placeholder}
            className="lg-control w-full p-3.5 text-base resize-none placeholder:text-[var(--muted)]"
          />
        </div>
      )
    }

    if (kind === 'select') {
      return (
        <div key={id} className={span}>
          {label}
          <select
            id={id}
            value={String(value)}
            onChange={(e) => setField(section, field.key, e.target.value)}
            className="lg-control w-full h-12 px-3.5 text-base cursor-pointer"
          >
            {field.options?.map(([v, text]) => (
              <option key={v} value={v}>
                {text}
              </option>
            ))}
          </select>
        </div>
      )
    }

    const isPassword = kind === 'password'
    const disabled = isPassword && config.wifi.security === 'nopass'
    return (
      <div key={id} className={span}>
        {label}
        <div className="lg-control h-12 px-3.5 flex items-center gap-2">
          <input
            id={id}
            type={isPassword ? (showPassword ? 'text' : 'password') : (field.inputType ?? 'text')}
            value={String(value)}
            disabled={disabled}
            autoComplete={field.autoComplete}
            onChange={(e) => setField(section, field.key, e.target.value)}
            placeholder={disabled ? 'Open network' : field.placeholder}
            className="w-full bg-transparent text-base focus:outline-none disabled:opacity-50 placeholder:text-[var(--muted)]"
          />
          {isPassword && (
            <button
              type="button"
              onClick={() => setShowPassword((s) => !s)}
              className="w-8 h-8 flex items-center justify-center text-[var(--muted)] hover:text-[var(--ink)] cursor-pointer"
              aria-label={showPassword ? 'Hide password' : 'Show password'}
            >
              {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            </button>
          )}
          {!isPassword && String(value) && (
            <button
              type="button"
              onClick={() => setField(section, field.key, '')}
              className="w-8 h-8 shrink-0 flex items-center justify-center text-[var(--muted)] hover:text-[var(--ink)] cursor-pointer"
              aria-label={`Clear ${field.label}`}
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>
    )
  }

  return (
    <div className="lg-ground min-h-screen flex flex-col">
      <Suspense fallback={null}>
        <ThreeBackground darkMode={darkMode} />
      </Suspense>

      <a className="skip-link" href="#top">
        Skip to content
      </a>

      <header className="lg-header">
        <div className="site-wrap h-full flex items-center justify-between gap-4">
          <a
            href="/"
            onClick={(e) => {
              if (isPlainClick(e)) {
                e.preventDefault()
                goTo('home')
              }
            }}
            className="min-h-[44px] flex items-center cursor-pointer no-underline"
            aria-label="CHREVIQ home"
          >
            <Logo />
          </a>

          <div className="flex items-center gap-1 sm:gap-2">
            <nav className="flex items-center gap-1" aria-label="Primary">
              {(
                [
                  { id: 'create', label: 'Make your QR code' },
                  { id: 'about', label: 'About' },
                ] as const
              ).map((tab) => (
                <a
                  key={tab.id}
                  href={TAB_PATHS[tab.id]}
                  onClick={(e) => {
                    if (isPlainClick(e)) {
                      e.preventDefault()
                      goTo(tab.id)
                    }
                  }}
                  aria-current={activeTab === tab.id ? 'page' : undefined}
                  className="nav-link whitespace-nowrap no-underline"
                >
                  {tab.id === 'create' ? (
                    <>
                      <span className="min-[400px]:hidden">Create</span>
                      <span className="hidden min-[400px]:inline">{tab.label}</span>
                    </>
                  ) : (
                    tab.label
                  )}
                </a>
              ))}
            </nav>
            <a
              href={BUY_ME_A_COFFEE_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="btn-coffee !min-h-[38px] !px-3 sm:!px-4 ml-1"
              aria-label="Buy me a coffee"
              title="Support CHREVIQ — help fund a custom domain and keep it free"
            >
              <Coffee className="w-4 h-4 shrink-0" />
              <span className="hidden md:inline">Buy me a coffee</span>
              <span className="hidden sm:inline md:hidden">Coffee</span>
            </a>
            <button
              type="button"
              onClick={toggleTheme}
              className="w-11 h-11 rounded-full flex items-center justify-center text-[var(--muted)] hover:text-[var(--ink)] hover:bg-[var(--surface-2)] transition-colors cursor-pointer"
              aria-label={darkMode ? 'Switch to light theme' : 'Switch to dark theme'}
              title={darkMode ? 'Light theme' : 'Dark theme'}
            >
              <span key={darkMode ? 'sun' : 'moon'} className="theme-icon">
                {darkMode ? <Sun className="w-[18px] h-[18px]" /> : <Moon className="w-[18px] h-[18px]" />}
              </span>
            </button>
          </div>
        </div>
      </header>

      <main id="top" className="relative z-10 flex-1">
        {/* ===================== HOME ===================== */}
        {activeTab === 'home' && (
          <>
            <section aria-labelledby="hero-heading" className="screen !pt-[calc(var(--nav-h)+min(40px,4vh))] overflow-hidden">
              <div className="site-wrap flex-1">
                {/* Top of the hero; the 3D scene fills the screen below it */}
                <div id="hero-copy" data-enter className="mx-auto max-w-3xl flex flex-col items-center text-center">
                  <h1 id="hero-heading" className="h1 !text-[clamp(34px,min(5vw,7.2vh),64px)]">
                    A free QR code for <span className="accent">anything</span> you share
                  </h1>
                  <p className="lead mt-5 max-w-[36rem]">
                    Links, Wi-Fi, contacts, payments, reviews and 15 more. Type it in, pick your colors and
                    download a print-ready code in seconds.
                  </p>
                  <div className="mt-7 flex flex-wrap justify-center gap-3">
                    <button
                      type="button"
                      onClick={() => goTo('create')}
                      className="btn-primary inline-flex items-center gap-2 cursor-pointer"
                    >
                      <span>Make your QR code</span>
                      <ArrowRight className="w-4 h-4" />
                    </button>
                    <a href="#types" className="btn-secondary inline-flex items-center no-underline">
                      See all 20 types
                    </a>
                  </div>
                  <p className="mt-5 text-[15px] text-[var(--muted)] flex flex-wrap justify-center gap-x-4 gap-y-1">
                    <span className="inline-flex items-center gap-1.5">
                      <Check className="w-4 h-4 text-[var(--pink-text)]" /> No sign-up
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <Check className="w-4 h-4 text-[var(--pink-text)]" /> 20 code types
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <Check className="w-4 h-4 text-[var(--pink-text)]" /> PNG and SVG
                    </span>
                  </p>
                </div>
                {/* Room for the 3D laptop, QR and phone (drawn by ThreeBackground) */}
                <div id="hero-scene" aria-hidden="true" className="mt-6 h-[300px]" />

              </div>
            </section>

            <section id="types" aria-labelledby="types-heading" className="screen">
              <div className="site-wrap">
                <div className="max-w-xl">
                  <h2 id="types-heading" className="h2">
                    20 QR code types for everyday sharing
                  </h2>
                  <p className="lead mt-4">
                    Pick one and the generator opens ready for it. Every type is free.
                  </p>
                </div>
                <div className="mt-10 grid grid-cols-2 md:grid-cols-4 lg:grid-cols-5 gap-3">
                  {TYPES.map(({ id, label, icon: Icon }) => (
                    <a
                      key={id}
                      href={pathForType(id)}
                      onClick={(e) => {
                        if (isPlainClick(e)) {
                          e.preventDefault()
                          openCreate(id)
                        }
                      }}
                      className="card-link lg-surface !rounded-[var(--r)] !shadow-none p-4 text-left flex flex-col gap-2.5 cursor-pointer no-underline text-inherit"
                    >
                      <span className="flex items-center justify-between">
                        <span className="w-10 h-10 rounded-[10px] grid place-items-center bg-[var(--pink-soft)] text-[var(--pink-text)]">
                          <Icon className="w-5 h-5" />
                        </span>
                        <ArrowUpRight className="card-link__arrow w-4 h-4 text-[var(--muted)]" />
                      </span>
                      <span>
                        <span className="block font-medium text-[17px]">{label}</span>
                        <span className="block mt-0.5 text-[14px] leading-snug text-[var(--muted)]">
                          {TYPE_BLURBS[id]}
                        </span>
                      </span>
                    </a>
                  ))}
                </div>
              </div>
            </section>

            <section aria-labelledby="expiry-heading" className="screen">
              <div className="site-wrap flex-1 grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-6 items-start">
                <div className="lg:col-span-5">
                  <h2 id="expiry-heading" className="h2">
                    Codes that last forever, or until your promo ends
                  </h2>
                  <p className="lead mt-6">
                    A standard code keeps scanning for good, even if this site goes down. Running a
                    sale or a one-night event? Give the code an end date from 7 days to a year.
                  </p>
                  <button
                    type="button"
                    onClick={() => goTo('create')}
                    className="btn-secondary mt-8 inline-flex items-center gap-2 cursor-pointer"
                  >
                    <span>Set an expiry date</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
                <div className="lit-frame lg:col-start-7 lg:col-span-6 p-6 sm:p-10">
                  <div className="lg-surface p-5 sm:p-6">
                    <span className="label">How long should it work?</span>
                    <div role="radiogroup" aria-label="Demo expiry" className="mt-3 grid grid-cols-3 gap-2">
                      {DURATIONS.map(([value, text]) => (
                        <button
                          key={value}
                          type="button"
                          role="radio"
                          aria-checked={demoDuration === value}
                          onClick={() => setDemoDuration(value)}
                          className="type-key !min-h-11 !flex-row"
                        >
                          {text}
                        </button>
                      ))}
                    </div>
                    <div className="mt-5 rounded-[var(--r)] bg-[var(--surface-2)] p-4 flex items-center gap-3">
                      <span className="w-10 h-10 shrink-0 rounded-full grid place-items-center bg-[var(--pink)] text-[var(--on-pink)]">
                        <CalendarDays className="w-5 h-5" />
                      </span>
                      <span className="text-[16px]">
                        {demoDuration === 'none' ? (
                          <>
                            <span className="font-medium">Works forever.</span>{' '}
                            <span className="text-[var(--muted)]">Nothing saved, works offline.</span>
                          </>
                        ) : (
                          <>
                            <span className="font-medium">Works until {demoUntil(demoDuration)}.</span>{' '}
                            <span className="text-[var(--muted)]">Then it shows an expired page.</span>
                          </>
                        )}
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            </section>
          </>
        )}

        {/* ===================== CREATE ===================== */}
        {activeTab === 'create' && (
          <div className="site-wrap pt-[calc(var(--nav-h)+48px)] pb-20">
            <div data-enter className="max-w-xl">
              {backButton}
              <h1 className="h1 !text-[clamp(36px,4.4vw,56px)]">
                {dedicatedTypeMeta ? dedicatedTypeMeta.h1 : 'QR code generator'}
              </h1>
              <p className="lead mt-4">
                {dedicatedTypeMeta
                  ? dedicatedTypeMeta.lead
                  : 'Pick a type, fill in the details and download. Your code updates as you type.'}
              </p>
            </div>

            <div data-enter="2" className="mt-10 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              <section aria-label="QR code settings" className="lg:col-span-7 lg-surface p-5 sm:p-8 space-y-9">
                <div>
                  <h2 id="type-label" className="step">
                    <span className="step__n">1</span> Pick a type
                  </h2>
                  <div
                    role="radiogroup"
                    aria-labelledby="type-label"
                    className="mt-4 grid grid-cols-3 sm:grid-cols-5 gap-2"
                  >
                    {TYPES.map(({ id, label, icon: Icon }) => (
                      <button
                        key={id}
                        type="button"
                        role="radio"
                        aria-checked={config.qr_type === id}
                        onClick={() => selectGeneratorType(id)}
                        className="type-key"
                      >
                        <Icon className="w-[18px] h-[18px]" />
                        <span>{label}</span>
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <h2 className="step">
                    <span className="step__n">2</span> Add your details
                  </h2>
                  <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-4">
                    {active.fields.map(renderField)}
                  </div>
                  {active.hint && <p className="mt-3 text-[15px] text-[var(--muted)]">{active.hint}</p>}
                </div>

                <div>
                  <h2 id="duration-label" className="step">
                    <span className="step__n">3</span> Choose how long it works
                  </h2>
                  <div
                    role="radiogroup"
                    aria-labelledby="duration-label"
                    className="mt-4 grid grid-cols-3 sm:grid-cols-6 gap-2"
                  >
                    {DURATIONS.map(([value, text]) => (
                      <button
                        key={value}
                        type="button"
                        role="radio"
                        aria-checked={config.duration === value}
                        onClick={() => setConfig((prev) => ({ ...prev, duration: value }))}
                        className="type-key !min-h-11"
                      >
                        {text}
                      </button>
                    ))}
                  </div>
                  <p className="mt-3 text-[15px] text-[var(--muted)]">
                    {config.duration === 'none'
                      ? 'Works forever, even offline. We don’t save a thing.'
                      : `Stops working${
                          preview?.expires_at ? ` on ${formatDate(preview.expires_at)}` : ''
                        }. Until then, a scan ${
                          LINK_TYPES.includes(config.qr_type)
                            ? 'takes people straight to your link.'
                            : 'opens a simple page with the details.'
                        } Keep this site online so the code can scan.`}
                  </p>
                </div>

                <div>
                  <h2 className="step">
                    <span className="step__n">4</span> Make it yours
                  </h2>
                  <div className="mt-4 grid grid-cols-1 md:grid-cols-12 gap-4">
                    <div className="md:col-span-7 grid grid-cols-2 gap-3">
                      <ColorPicker
                        label="Code color"
                        value={config.fg_color}
                        onChange={(fg_color) => setConfig((prev) => ({ ...prev, fg_color }))}
                        presets={FG_PRESETS}
                      />
                      <ColorPicker
                        label="Background"
                        value={config.bg_color}
                        onChange={(bg_color) => setConfig((prev) => ({ ...prev, bg_color }))}
                        presets={BG_PRESETS}
                        allowTransparent
                      />
                    </div>

                    <div className="md:col-span-5">
                      <div className="flex items-center justify-between mb-1.5 min-h-5">
                        <span className="label">Logo</span>
                        {config.logo_data_url && (
                          <button
                            type="button"
                            onClick={handleRemoveLogo}
                            className="text-[13px] font-medium text-[var(--pink-text)] link-draw cursor-pointer"
                          >
                            Remove
                          </button>
                        )}
                      </div>

                      <input
                        ref={fileInputRef}
                        type="file"
                        accept="image/png,image/jpeg,image/webp,image/svg+xml"
                        onChange={(e) => void handleLogoFiles(e.target.files)}
                        className="hidden"
                      />

                      {!config.logo_data_url ? (
                        <button
                          type="button"
                          onClick={() => fileInputRef.current?.click()}
                          onDragOver={(e) => {
                            e.preventDefault()
                            setDragOver(true)
                          }}
                          onDragLeave={() => setDragOver(false)}
                          onDrop={(e) => {
                            e.preventDefault()
                            setDragOver(false)
                            void handleLogoFiles(e.dataTransfer.files)
                          }}
                          className={`lg-control w-full h-[88px] !border-dashed flex flex-col items-center justify-center gap-1 cursor-pointer ${
                            dragOver ? '!border-[var(--pink)]' : ''
                          }`}
                        >
                          <Upload className="w-4 h-4" />
                          <span className="text-[15px] font-medium">Add your logo</span>
                          <span className="text-[13px] text-[var(--muted)]">PNG, JPG, WebP or SVG</span>
                        </button>
                      ) : (
                        <div className="lg-control p-3 space-y-2.5">
                          <div className="flex items-center gap-2.5">
                            <img
                              src={config.logo_data_url}
                              alt="Selected center logo"
                              className="w-10 h-10 object-contain bg-white border border-black/10 shrink-0 rounded-lg"
                            />
                            <div className="min-w-0 flex-1">
                              <div className="text-[14px] font-medium truncate">{logoName ?? 'Custom logo'}</div>
                              <button
                                type="button"
                                onClick={() => fileInputRef.current?.click()}
                                className="text-[13px] text-[var(--pink-text)] link-draw cursor-pointer"
                              >
                                Change logo
                              </button>
                            </div>
                          </div>
                          <div role="radiogroup" aria-label="Logo shape" className="grid grid-cols-3 gap-2">
                            {(
                              [
                                ['auto', 'Auto'],
                                ['square', 'Box'],
                                ['circle', 'Circle'],
                              ] as const
                            ).map(([value, text]) => (
                              <button
                                key={value}
                                type="button"
                                role="radio"
                                aria-checked={config.logo_shape === value}
                                onClick={() => setConfig((prev) => ({ ...prev, logo_shape: value }))}
                                className="type-key !min-h-9 !flex-row"
                              >
                                {value !== 'auto' && (
                                  <span
                                    aria-hidden="true"
                                    className={`w-3.5 h-3.5 border-[1.5px] border-current ${
                                      value === 'circle' ? 'rounded-full' : 'rounded-[3px]'
                                    }`}
                                  />
                                )}
                                {text}
                              </button>
                            ))}
                          </div>
                          <div className="flex items-center gap-2">
                            <label htmlFor="logo-size-range" className="label">
                              Size
                            </label>
                            <input
                              id="logo-size-range"
                              type="range"
                              min={0.14}
                              max={0.26}
                              step={0.01}
                              value={config.logo_scale}
                              onChange={(e) =>
                                setConfig((prev) => ({ ...prev, logo_scale: Number(e.target.value) }))
                              }
                              className="flex-1 accent-[var(--pink)] cursor-pointer"
                            />
                            <span className="text-[13px] font-mono text-[var(--muted)] w-9 text-right">
                              {Math.round(config.logo_scale * 100)}%
                            </span>
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              </section>

              {/* Live preview and downloads */}
              <aside aria-label="Your QR code" className="lg:col-span-5 lg:sticky lg:top-[calc(var(--nav-h)+24px)]">
                <div className="lit-frame p-6 sm:p-8 flex flex-col items-center">
                <div className="w-full flex items-center justify-between">
                  <h2 className="step">
                    <span className="step__n">5</span> Download
                  </h2>
                  <span className="label">
                    {config.duration === 'none'
                      ? 'Never expires'
                      : preview?.expires_at
                        ? `Until ${formatDate(preview.expires_at)}`
                        : ''}
                  </span>
                </div>

                <div
                  className={`lg-qr-frame mt-6 w-60 h-60 sm:w-[288px] sm:h-[288px] p-4 flex items-center justify-center shadow-[var(--shadow-lg)] ${
                    config.bg_color === 'transparent' ? 'checker-bg' : ''
                  }`}
                >
                  {previewLoading && !preview && (
                    <div className="flex flex-col items-center gap-2 text-[#686569]">
                      <Loader2 className="w-6 h-6 animate-spin" />
                      <span className="text-[14px]">Drawing your code…</span>
                    </div>
                  )}

                  {!previewLoading && !hasValidInput(config) && (
                    <div className="text-center px-5 text-[#686569]">
                      <QrCode className="w-10 h-10 mx-auto mb-2 opacity-35" />
                      <p className="text-[14px] leading-snug">Start typing and your code shows up here.</p>
                    </div>
                  )}

                  {previewError && (
                    <div className="text-center px-5 text-[#b42318]">
                      <AlertTriangle className="w-7 h-7 mx-auto mb-2" />
                      <p className="text-[14px]">{previewError}</p>
                    </div>
                  )}

                  {preview && !previewError && hasValidInput(config) && (
                    <div
                      className={`qr-svg-host w-full h-full overflow-hidden transition-opacity duration-150 ${
                        previewLoading ? 'opacity-60' : 'opacity-100'
                      }`}
                      dangerouslySetInnerHTML={{ __html: preview.svg }}
                    />
                  )}
                </div>

                {preview && !preview.contrast_ok && (
                  <div className="lg-surface !rounded-[var(--r)] mt-4 w-full p-3 text-[14px] flex items-start gap-2">
                    <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-[var(--pink-text)]" />
                    <span>
                      Hard to scan: the colors are too close ({preview.contrast_ratio}:1). Try a darker
                      code or a lighter background.
                    </span>
                  </div>
                )}

                <div className="mt-6 w-full grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <button
                    type="button"
                    disabled={downloading !== null || !hasValidInput(config)}
                    onClick={() => void handleDownload('png')}
                    className="btn-primary flex items-center justify-center gap-2 cursor-pointer"
                  >
                    {downloading === 'png' ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <Download className="w-4 h-4" />
                    )}
                    <span>Download PNG</span>
                  </button>
                  <button
                    type="button"
                    disabled={downloading !== null || !hasValidInput(config)}
                    onClick={() => void handleDownload('svg')}
                    className="btn-secondary flex items-center justify-center gap-2 cursor-pointer"
                  >
                    {downloading === 'svg' ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <Download className="w-4 h-4" />
                    )}
                    <span>Download SVG</span>
                  </button>
                </div>
                <p className="mt-3 text-[14px] text-[var(--muted)] text-center">
                  PNG for screens and chats. SVG stays sharp at any print size.
                </p>

                <div className="mt-4 flex items-center gap-1">
                  <button
                    type="button"
                    disabled={!preview}
                    onClick={() => setPreviewModalOpen(true)}
                    className="nav-link !text-[15px] gap-2 disabled:opacity-40"
                  >
                    <Eye className="w-4 h-4" />
                    <span>See it bigger</span>
                  </button>
                  <button
                    type="button"
                    disabled={!preview}
                    onClick={() => void handleCopyPayload()}
                    className="nav-link !text-[15px] gap-2 disabled:opacity-40"
                  >
                    {copiedPayload ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                    <span>{copiedPayload ? 'Copied' : 'Copy the data'}</span>
                  </button>
                </div>

                <div className={justDownloaded ? 'coffee-bar coffee-bar--highlight' : 'coffee-bar'}>
                  <span className="text-[13px] text-[var(--muted)] leading-snug">
                    {justDownloaded
                      ? 'Saved you a subscription? Help fund a custom domain & keep CHREVIQ free.'
                      : 'Free forever, no ads. Coffee helps fund a custom domain.'}
                  </span>
                  <a
                    href={BUY_ME_A_COFFEE_URL}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn-coffee !min-h-[36px] !px-3.5 !text-[13px]"
                  >
                    <Coffee className="w-3.5 h-3.5 shrink-0" />
                    <span>Buy me a coffee</span>
                  </a>
                </div>
                </div>
              </aside>
            </div>

            {dedicatedTypeMeta && dedicatedTypeMeta.faq.length > 0 && (
              <section aria-labelledby="type-faq-heading" className="mt-12 lg-surface p-6 sm:p-8">
                <h2 id="type-faq-heading" className="font-display text-[24px]">
                  Frequently asked questions
                </h2>
                <dl className="mt-4 grid grid-cols-1 md:grid-cols-2 gap-6">
                  {dedicatedTypeMeta.faq.map((item) => (
                    <div key={item.q}>
                      <dt className="font-medium text-[16px]">{item.q}</dt>
                      <dd className="mt-1.5 text-[15px] leading-relaxed text-[var(--muted)]">{item.a}</dd>
                    </div>
                  ))}
                </dl>
              </section>
            )}
          </div>
        )}

        {/* ===================== ABOUT ===================== */}
        {activeTab === 'about' && (
          <div className="site-wrap pt-[calc(var(--nav-h)+48px)] pb-20">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-6 items-start">
              <article data-enter aria-labelledby="about-heading" className="glass lg:col-span-6 p-7 sm:p-9">
                {backButton}
                <h1 id="about-heading" className="h1 !text-[clamp(36px,4.4vw,56px)]">
                  About CHREVIQ, the QR code maker that <span className="accent">stays put</span>
                </h1>
                <div className="mt-8 space-y-5 lead">
                  <p>
                    Lots of QR sites hand you a code that runs through their server. Stop paying, or
                    let them shut down, and every code you printed goes dead.
                  </p>
                  <p>
                    CHREVIQ writes your link, password or contact straight into the code. There’s no
                    middleman, so a printed code keeps working for as long as the paper lasts.
                  </p>
                  <p>
                    Want one that stops on purpose, like for a promo or a pass to one event? Give it
                    an end date and it switches off on that day.
                  </p>
                  <p>
                    CHREVIQ is open source under the MIT License.{' '}
                    <a
                      href={SOURCE_URL}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-[var(--pink-text)] link-draw"
                    >
                      Read the code on GitHub
                    </a>
                    .
                  </p>
                </div>

                <h2 className="mt-14 font-display text-[28px]">Four steps to a QR code</h2>
                <ol className="mt-5 space-y-3">
                  {[
                    ['Pick a type', 'Link, Wi-Fi, contact, payments, reviews and 15 more.'],
                    ['Add your details', 'The preview updates while you type.'],
                    ['Style it', 'Your colors and logo. We warn you if it gets hard to scan.'],
                    ['Download', 'PNG for screens, SVG for anything from stickers to tarps.'],
                  ].map(([title, body], i) => (
                    <li key={title} className="lg-surface !shadow-none !rounded-[var(--r)] p-4 flex gap-4">
                      <span className="step__n shrink-0 mt-0.5">{i + 1}</span>
                      <span>
                        <span className="block font-medium">{title}</span>
                        <span className="block text-[15px] text-[var(--muted)]">{body}</span>
                      </span>
                    </li>
                  ))}
                </ol>
                <button
                  type="button"
                  onClick={() => goTo('create')}
                  className="btn-primary mt-8 inline-flex items-center gap-2 cursor-pointer"
                >
                  <span>Make your QR code</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </article>

              <aside data-enter="2" className="lg:col-start-8 lg:col-span-5 lg:sticky lg:top-[calc(var(--nav-h)+24px)]">
                <div>
                  <div className="lg-surface p-7 sm:p-8">
                    <div className="flex items-center justify-between">
                      <span className="font-display text-[22px]">Quick facts</span>
                      <LogoMark className="w-6 h-6 text-[var(--ink)]" />
                    </div>
                    <dl className="mt-3 text-[16px]">
                      {[
                        ['Price', 'Free'],
                        ['Account', 'Not needed'],
                        ['Code types', '20'],
                        ['Expires', 'Never, unless you pick a date'],
                        ['Scans when scratched', 'Up to 15% damage, 30% with a logo'],
                        ['Files', 'PNG and SVG'],
                        ['Scan tracking', 'None'],
                        ['License', 'MIT, open source'],
                      ].map(([term, value]) => (
                        <div key={term} className="fact-row">
                          <dt className="font-medium">{term}</dt>
                          <dd className="text-[var(--muted)] text-right">{value}</dd>
                        </div>
                      ))}
                    </dl>
                    <div className="mt-4 pt-4 border-t border-[var(--line)] flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <div className="label">Made by</div>
                        <div className="mt-0.5 font-display text-[22px]">{DEVELOPER_NAME}</div>
                      </div>
                      <a
                        href={DEVELOPER_GITHUB_URL}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-[15px] font-mono text-[var(--pink-text)] link-draw"
                      >
                        <span>{DEVELOPER_GITHUB_LABEL}</span>
                        <ArrowUpRight className="w-3.5 h-3.5" />
                      </a>
                    </div>
                    <div className="mt-4 pt-4 border-t border-[var(--line)] flex flex-col gap-2.5">
                      <p className="text-[14px] text-[var(--muted)] m-0">
                        CHREVIQ is free with no ads, paywalls, or tracking. Buy me a coffee to help fund a custom
                        domain and keep the servers running.
                      </p>
                      <a
                        href={BUY_ME_A_COFFEE_URL}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="btn-coffee w-full !min-h-[44px] !text-[15px]"
                      >
                        <Coffee className="w-4 h-4 shrink-0" />
                        <span>Buy me a coffee</span>
                      </a>
                    </div>
                  </div>
                </div>
              </aside>
            </div>
          </div>
        )}
      </main>

      <footer className="relative z-10">
        {activeTab === 'home' && (
          <div className="site-wrap pb-16">
            <div className="lit-frame px-6 py-14 sm:px-14 sm:py-20 flex flex-col lg:flex-row lg:items-end justify-between gap-8">
              <div className="max-w-xl">
                <h2 className="h2">Your next QR code, free and ready to print</h2>
                <p className="lead mt-4">No account, no watermark, no limit on downloads.</p>
              </div>
              <button
                type="button"
                onClick={() => goTo('create')}
                className="btn-primary !min-h-14 !px-7 !text-[18px] inline-flex items-center gap-2 cursor-pointer self-start lg:self-auto"
              >
                <span>Make your QR code</span>
                <ArrowRight className="w-5 h-5" />
              </button>
            </div>
          </div>
        )}
        <div className="border-t border-[var(--line)]">
          <div className="site-wrap py-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-[15px] text-[var(--muted)]">
            <div className="flex items-center gap-3">
              <LogoMark className="w-5 h-5 text-[var(--ink)]" />
              <span>© {new Date().getFullYear()} CHREVIQ</span>
            </div>
            <div className="flex items-center gap-5">
              <a
                href="/create"
                onClick={(e) => {
                  if (isPlainClick(e)) {
                    e.preventDefault()
                    goTo('create')
                  }
                }}
                className="link-draw hover:text-[var(--ink)] cursor-pointer no-underline"
              >
                Generator
              </a>
              <a
                href="/about"
                onClick={(e) => {
                  if (isPlainClick(e)) {
                    e.preventDefault()
                    goTo('about')
                  }
                }}
                className="link-draw hover:text-[var(--ink)] cursor-pointer no-underline"
              >
                About
              </a>
              <a
                href={BUY_ME_A_COFFEE_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 link-draw hover:text-[var(--ink)] no-underline"
              >
                <Coffee className="w-4 h-4 text-[#d97706] dark:text-[#fbbf24]" />
                <span>Buy me a coffee</span>
              </a>
              <a
                href={DEVELOPER_GITHUB_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="link-draw hover:text-[var(--ink)]"
              >
                Made by {DEVELOPER_NAME}
              </a>
            </div>
          </div>
        </div>
      </footer>

      <PreviewModal
        open={previewModalOpen}
        onClose={() => setPreviewModalOpen(false)}
        preview={preview}
        config={config}
        onDownload={(fmt) => void handleDownload(fmt)}
      />

      {statusNotice && (
        <div className="fixed bottom-5 right-5 z-50" role="status" aria-live="polite">
          <div className="lg-surface px-4 py-3 flex items-center gap-2.5 text-sm font-medium">
            {statusNotice.kind === 'error' ? (
              <AlertTriangle className="w-4 h-4 shrink-0 text-[var(--pink-text)]" />
            ) : (
              <CheckCircle2 className="w-4 h-4 shrink-0" />
            )}
            <span>{statusNotice.text}</span>
          </div>
        </div>
      )}
    </div>
  )
}
