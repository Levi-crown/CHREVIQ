import { useEffect, useRef } from 'react'
import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'

interface ThreeBackgroundProps {
  darkMode: boolean
}

function easeOutCubic(t: number): number {
  return 1 - Math.pow(1 - t, 3)
}

function easeInOutCubic(t: number): number {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2
}

function createWebsiteScreenTexture(isDark: boolean): THREE.CanvasTexture {
  const w = 1024
  const h = 680
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext('2d')!

  const bg = isDark ? '#1e1a20' : '#ffffff'
  const chrome = isDark ? '#2a2330' : '#f4eef1'
  const border = isDark ? '#3d3540' : '#e8dde3'
  const ink = isDark ? '#faf7f8' : '#1d1a1f'
  const muted = isDark ? '#7d7078' : '#cdbfc6'
  const card = isDark ? '#1c171f' : '#ffffff'
  const accent = isDark ? '#ff5cad' : '#e6338f'
  const accentSoft = isDark ? 'rgba(255,92,184,0.18)' : 'rgba(255,72,176,0.16)'

  // Background
  ctx.fillStyle = bg
  ctx.fillRect(0, 0, w, h)

  // Browser top bar
  ctx.fillStyle = chrome
  ctx.fillRect(0, 0, w, 74)
  ctx.fillStyle = border
  ctx.fillRect(0, 73, w, 2)

  // Minimal window dots
  const dotColors = isDark
    ? ['#ff5cad', '#f9a8d4', '#7d7078']
    : ['#f472b6', '#fbcfe8', '#e9c6d6']
  dotColors.forEach((col, i) => {
    ctx.fillStyle = col
    ctx.beginPath()
    ctx.arc(38 + i * 26, 37, 7, 0, Math.PI * 2)
    ctx.fill()
  })

  // Address bar pill
  const roundRect = (x: number, y: number, rw: number, rh: number, r: number) => {
    ctx.beginPath()
    ctx.roundRect(x, y, rw, rh, r)
  }

  ctx.fillStyle = bg
  roundRect(140, 18, 660, 38, 10)
  ctx.fill()
  ctx.strokeStyle = border
  ctx.lineWidth = 2
  ctx.stroke()

  // Lock dot + URL text
  ctx.fillStyle = accent
  ctx.beginPath()
  ctx.arc(166, 37, 5, 0, Math.PI * 2)
  ctx.fill()

  ctx.fillStyle = ink
  ctx.font = '500 20px "Geist Mono", monospace'
  ctx.fillText('https://chreviq.app', 184, 44)

  // Webpage top nav
  ctx.fillStyle = ink
  roundRect(56, 110, 34, 34, 8)
  ctx.fill()
  ctx.fillStyle = muted
  roundRect(108, 120, 96, 14, 6)
  ctx.fill()
  roundRect(740, 120, 64, 12, 6)
  ctx.fill()
  roundRect(824, 120, 64, 12, 6)
  ctx.fill()
  ctx.fillStyle = accent
  roundRect(908, 112, 60, 28, 7)
  ctx.fill()

  // Hero block inside 3D webpage
  ctx.fillStyle = accentSoft
  roundRect(56, 184, 190, 26, 13)
  ctx.fill()
  ctx.fillStyle = accent
  roundRect(72, 193, 158, 8, 4)
  ctx.fill()

  // Headline bars
  ctx.fillStyle = ink
  roundRect(56, 234, 420, 32, 8)
  ctx.fill()
  roundRect(56, 280, 310, 32, 8)
  ctx.fill()

  // Paragraph bars
  ctx.fillStyle = muted
  roundRect(56, 336, 390, 14, 6)
  ctx.fill()
  roundRect(56, 364, 330, 14, 6)
  ctx.fill()

  // CTA buttons
  ctx.fillStyle = accent
  roundRect(56, 408, 154, 42, 10)
  ctx.fill()
  ctx.fillStyle = card
  roundRect(226, 408, 136, 42, 10)
  ctx.fill()
  ctx.strokeStyle = border
  ctx.lineWidth = 2
  ctx.stroke()

  // Right preview card inside webpage
  ctx.fillStyle = card
  roundRect(528, 184, 440, 266, 18)
  ctx.fill()
  ctx.strokeStyle = border
  ctx.lineWidth = 2
  ctx.stroke()

  // Subtle architectural illustration lines inside the webpage card
  ctx.fillStyle = accentSoft
  roundRect(560, 216, 376, 134, 12)
  ctx.fill()
  ctx.fillStyle = accent
  roundRect(590, 250, 110, 68, 10)
  ctx.fill()
  ctx.fillStyle = ink
  roundRect(720, 254, 184, 16, 6)
  ctx.fill()
  ctx.fillStyle = muted
  roundRect(720, 284, 140, 12, 6)
  ctx.fill()
  roundRect(560, 374, 240, 14, 6)
  ctx.fill()
  roundRect(560, 402, 170, 12, 6)
  ctx.fill()

  // Bottom 3-column bento row inside webpage
  for (let i = 0; i < 3; i++) {
    const cx = 56 + i * 314
    ctx.fillStyle = card
    roundRect(cx, 488, 284, 142, 16)
    ctx.fill()
    ctx.strokeStyle = border
    ctx.lineWidth = 2
    ctx.stroke()

    ctx.fillStyle = i === 0 ? accent : muted
    roundRect(cx + 24, 514, 44, 12, 6)
    ctx.fill()
    ctx.fillStyle = ink
    roundRect(cx + 24, 544, 176, 16, 6)
    ctx.fill()
    ctx.fillStyle = muted
    roundRect(cx + 24, 574, 220, 12, 6)
    ctx.fill()
    roundRect(cx + 24, 596, 150, 12, 6)
    ctx.fill()
  }

  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  texture.anisotropy = 8
  texture.needsUpdate = true
  return texture
}

function roundedRectShape(w: number, h: number, r: number): THREE.Shape {
  const s = new THREE.Shape()
  const x = -w / 2
  const y = -h / 2
  s.moveTo(x + r, y)
  s.lineTo(x + w - r, y)
  s.quadraticCurveTo(x + w, y, x + w, y + r)
  s.lineTo(x + w, y + h - r)
  s.quadraticCurveTo(x + w, y + h, x + w - r, y + h)
  s.lineTo(x + r, y + h)
  s.quadraticCurveTo(x, y + h, x, y + h - r)
  s.lineTo(x, y + r)
  s.quadraticCurveTo(x, y, x + r, y)
  return s
}

/** ShapeGeometry UVs are in shape units; map them to 0..1 so a texture fills the shape */
function roundedUv(geo: THREE.BufferGeometry, w: number, h: number) {
  const pos = geo.attributes.position
  const uv = geo.attributes.uv
  for (let i = 0; i < pos.count; i++) uv.setXY(i, pos.getX(i) / w + 0.5, pos.getY(i) / h + 0.5)
  uv.needsUpdate = true
}

function createKeyboardTexture(isDark: boolean): THREE.CanvasTexture {
  const w = 1024
  const h = 560
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext('2d')!
  // Aluminium deck with black keys, like a Mac notebook
  const deck = isDark ? '#55565b' : '#d4d6da'
  const key = isDark ? '#141416' : '#1c1c1e'
  const keyEdge = isDark ? '#0b0b0c' : '#2a2a2d'

  ctx.fillStyle = deck
  ctx.fillRect(0, 0, w, h)

  const cols = 14
  const rows = 5
  const pad = 40
  const gap = 8
  const kw = (w - pad * 2 - gap * (cols - 1)) / cols
  const kh = 46
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const x = pad + c * (kw + gap)
      const y = 26 + r * (kh + gap)
      // space bar row: merge middle keys
      if (r === rows - 1 && c > 3 && c < 10) {
        if (c === 4) {
          ctx.fillStyle = key
          ctx.beginPath()
          ctx.roundRect(x, y, kw * 6 + gap * 5, kh, 8)
          ctx.fill()
          ctx.strokeStyle = keyEdge
          ctx.lineWidth = 2
          ctx.stroke()
        }
        continue
      }
      ctx.fillStyle = key
      ctx.beginPath()
      ctx.roundRect(x, y, kw, kh, 8)
      ctx.fill()
      ctx.strokeStyle = keyEdge
      ctx.lineWidth = 2
      ctx.stroke()
    }
  }

  // trackpad
  ctx.fillStyle = isDark ? '#4d4e53' : '#cbcdd1'
  ctx.beginPath()
  ctx.roundRect(w / 2 - 210, 26 + rows * (kh + gap) + 18, 420, 200, 18)
  ctx.fill()
  ctx.strokeStyle = isDark ? '#3e3f44' : '#b5b7bb'
  ctx.lineWidth = 2
  ctx.stroke()

  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  texture.anisotropy = 8
  return texture
}

function createPhoneTexture(isDark: boolean, mode: 'scan' | 'site'): THREE.CanvasTexture {
  const w = 360
  const h = 740
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext('2d')!
  const accent = isDark ? '#ff5cad' : '#e6338f'
  const rr = (x: number, y: number, rw: number, rh: number, r: number, fill: string) => {
    ctx.fillStyle = fill
    ctx.beginPath()
    ctx.roundRect(x, y, rw, rh, r)
    ctx.fill()
  }

  if (mode === 'scan') {
    // Camera viewfinder: a softly blurred desk and wall, like a real phone camera
    const wall = ctx.createLinearGradient(0, 0, 0, h * 0.62)
    wall.addColorStop(0, '#6f6a66')
    wall.addColorStop(1, '#8d857e')
    ctx.fillStyle = wall
    ctx.fillRect(0, 0, w, h)
    const desk = ctx.createLinearGradient(0, h * 0.58, 0, h)
    desk.addColorStop(0, '#a88b72')
    desk.addColorStop(1, '#6d5644')
    ctx.fillStyle = desk
    ctx.fillRect(0, h * 0.58, w, h * 0.42)
    // out-of-focus shapes: a lamp glow, a plant, a mug
    ctx.filter = 'blur(14px)'
    const glow = ctx.createRadialGradient(w * 0.82, h * 0.12, 4, w * 0.82, h * 0.12, 150)
    glow.addColorStop(0, 'rgba(255,236,200,0.95)')
    glow.addColorStop(1, 'rgba(255,236,200,0)')
    ctx.fillStyle = glow
    ctx.fillRect(0, 0, w, h * 0.5)
    ctx.fillStyle = '#3f5a3c'
    ctx.beginPath()
    ctx.ellipse(w * 0.12, h * 0.42, 60, 110, 0, 0, Math.PI * 2)
    ctx.fill()
    ctx.fillStyle = '#e9e4de'
    ctx.fillRect(w * 0.78, h * 0.66, 70, 90)
    ctx.filter = 'none'
    // the printed card the QR is on, with a soft shadow
    ctx.shadowColor = 'rgba(0,0,0,0.35)'
    ctx.shadowBlur = 24
    ctx.shadowOffsetY = 10
    rr(48, 196, w - 96, 300, 10, '#f7f4ef')
    ctx.shadowColor = 'transparent'
    // vignette
    const vig = ctx.createRadialGradient(w / 2, h / 2, h * 0.25, w / 2, h / 2, h * 0.7)
    vig.addColorStop(0, 'rgba(0,0,0,0)')
    vig.addColorStop(1, 'rgba(0,0,0,0.45)')
    ctx.fillStyle = vig
    ctx.fillRect(0, 0, w, h)
    // camera controls: zoom pill and shutter
    rr(w / 2 - 26, 520, 52, 30, 15, 'rgba(0,0,0,0.35)')
    ctx.fillStyle = '#ffd60a'
    ctx.font = '600 15px system-ui, sans-serif'
    ctx.textAlign = 'center'
    ctx.fillText('1×', w / 2, 540)
    ctx.fillStyle = 'rgba(0,0,0,0.55)'
    ctx.fillRect(0, h - 110, w, 110)
    ctx.beginPath()
    ctx.arc(w / 2, h - 55, 30, 0, Math.PI * 2)
    ctx.fillStyle = '#ffffff'
    ctx.fill()
    ctx.lineWidth = 4
    ctx.strokeStyle = 'rgba(0,0,0,0.6)'
    ctx.beginPath()
    ctx.arc(w / 2, h - 55, 25, 0, Math.PI * 2)
    ctx.stroke()

    const box = 220
    const bx = (w - box) / 2
    const by = 230
    // QR seen through the camera: rounded finders and round data dots
    rr(bx + 20, by + 20, box - 40, box - 40, 14, 'rgba(255,255,255,0.94)')
    const cell = 9
    const ox = bx + 33
    const oy = by + 33
    const finderAt = (fx: number, fy: number) => {
      rr(fx, fy, cell * 7, cell * 7, 12, '#1d1a1f')
      rr(fx + cell, fy + cell, cell * 5, cell * 5, 8, '#ffffff')
      rr(fx + cell * 2, fy + cell * 2, cell * 3, cell * 3, 5, accent)
    }
    finderAt(ox, oy)
    finderAt(ox + cell * 10, oy)
    finderAt(ox, oy + cell * 10)
    ctx.fillStyle = '#1d1a1f'
    for (let r = 0; r < 17; r++) {
      for (let c = 0; c < 17; c++) {
        if ((r < 8 && c < 8) || (r < 8 && c > 8) || (r > 8 && c < 8)) continue
        const hsh = Math.sin(r * 12.9898 + c * 78.233) * 43758.5453
        if (hsh - Math.floor(hsh) > 0.48) {
          ctx.beginPath()
          ctx.arc(ox + c * cell + cell / 2, oy + r * cell + cell / 2, cell * 0.42, 0, Math.PI * 2)
          ctx.fill()
        }
      }
    }
    // reticle corners
    ctx.strokeStyle = accent
    ctx.lineWidth = 7
    ctx.lineCap = 'round'
    const arm = 40
    const corners: [number, number, number, number][] = [
      [bx, by, 1, 1],
      [bx + box, by, -1, 1],
      [bx, by + box, 1, -1],
      [bx + box, by + box, -1, -1],
    ]
    for (const [x, y, sx, sy] of corners) {
      ctx.beginPath()
      ctx.moveTo(x, y + sy * arm)
      ctx.lineTo(x, y)
      ctx.lineTo(x + sx * arm, y)
      ctx.stroke()
    }
    rr(w / 2 - 90, 570, 180, 40, 20, 'rgba(0,0,0,0.45)')
    ctx.fillStyle = '#ffffff'
    ctx.font = '500 18px system-ui, sans-serif'
    ctx.textAlign = 'center'
    ctx.fillText('Scanning…', w / 2, 596)
  } else {
    const bg = isDark ? '#1e1a20' : '#ffffff'
    const ink = isDark ? '#faf7f8' : '#1d1a1f'
    const muted = isDark ? '#7d7078' : '#cdbfc6'
    const soft = isDark ? 'rgba(255,92,184,0.18)' : 'rgba(255,72,176,0.16)'
    ctx.fillStyle = bg
    ctx.fillRect(0, 0, w, h)
    // url pill
    rr(30, 58, w - 60, 40, 20, isDark ? '#2a2330' : '#f4eef1')
    ctx.fillStyle = ink
    ctx.font = '500 18px "Geist Mono", monospace'
    ctx.textAlign = 'center'
    ctx.fillText('chreviq.app', w / 2, 84)
    // nav
    rr(30, 128, 34, 34, 9, accent)
    rr(w - 80, 140, 50, 10, 5, muted)
    // hero
    rr(30, 196, 150, 24, 12, soft)
    rr(30, 238, 280, 30, 8, ink)
    rr(30, 278, 210, 30, 8, ink)
    rr(30, 330, 290, 12, 6, muted)
    rr(30, 354, 240, 12, 6, muted)
    rr(30, 396, w - 60, 52, 14, accent)
    // card
    rr(30, 476, w - 60, 150, 18, soft)
    rr(54, 502, 90, 90, 14, accent)
    rr(164, 510, 140, 14, 7, ink)
    rr(164, 540, 110, 12, 6, muted)
    rr(164, 564, 90, 12, 6, muted)
    // success toast
    rr(30, 656, w - 60, 52, 26, isDark ? '#ff5cad' : '#1d1a1f')
    ctx.fillStyle = isDark ? '#1d0612' : '#ffffff'
    ctx.font = '600 19px "Geist", system-ui, sans-serif'
    ctx.fillText('✓ Link opened', w / 2, 689)
  }

  // status bar
  ctx.fillStyle = mode === 'scan' ? '#ffffff' : isDark ? '#faf7f8' : '#1d1a1f'
  ctx.font = '600 16px "Geist", system-ui, sans-serif'
  ctx.textAlign = 'left'
  ctx.fillText('9:41', 30, 34)
  ctx.beginPath()
  ctx.roundRect(w - 62, 22, 32, 14, 4)
  ctx.fill()

  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  texture.anisotropy = 8
  return texture
}

function createExtrudedArrowGeometry(): THREE.ExtrudeGeometry {
  // Crisp architectural right-pointing 3D arrow
  const shape = new THREE.Shape()
  shape.moveTo(-0.78, -0.17)
  shape.lineTo(0.08, -0.17)
  shape.lineTo(0.08, -0.48)
  shape.lineTo(0.84, 0.0)
  shape.lineTo(0.08, 0.48)
  shape.lineTo(0.08, 0.17)
  shape.lineTo(-0.78, 0.17)
  shape.closePath()

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.2,
    bevelEnabled: true,
    bevelSegments: 4,
    steps: 1,
    bevelSize: 0.035,
    bevelThickness: 0.035,
  })
  geo.center()
  return geo
}

function isFinderCell(r: number, c: number, size: number): 'outer' | 'core' | 'quiet' | null {
  const origins: [number, number][] = [
    [0, 0],
    [0, size - 7],
    [size - 7, 0],
  ]
  for (const [or, oc] of origins) {
    const dr = r - or
    const dc = c - oc
    if (dr >= -1 && dr <= 7 && dc >= -1 && dc <= 7) {
      if (dr < 0 || dr > 6 || dc < 0 || dc > 6) return 'quiet'
      if (dr === 0 || dr === 6 || dc === 0 || dc === 6) return 'outer'
      if (dr >= 2 && dr <= 4 && dc >= 2 && dc <= 4) return 'core'
      return 'quiet'
    }
  }
  return null
}

function buildQRModules(size = 21): {
  r: number
  c: number
  accent: boolean
  delay: number
  height: number
}[] {
  const modules: { r: number; c: number; accent: boolean; delay: number; height: number }[] = []
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      // finder and alignment patterns are drawn as solid rounded shapes elsewhere
      if (isFinderCell(r, c, size)) continue
      const a = size - 7
      if (Math.abs(r - a) <= 2 && Math.abs(c - a) <= 2) continue
      const diagDelay = (c / (size - 1)) * 0.65 + (r / (size - 1)) * 0.35
      if ((r === 6 && c % 2 === 0) || (c === 6 && r % 2 === 0)) {
        modules.push({ r, c, accent: false, delay: diagDelay, height: 0.07 })
        continue
      }
      const hash = Math.sin(r * 12.9898 + c * 78.233) * 43758.5453
      const frac = hash - Math.floor(hash)
      if (frac > 0.5) {
        modules.push({ r, c, accent: false, delay: diagDelay, height: 0.07 })
      }
    }
  }
  return modules
}

function buildScannerCorners(width: number, height: number, mat: THREE.Material): THREE.Group {
  const group = new THREE.Group()
  const arm = 0.42
  const thick = 0.055
  const depth = 0.055
  const hw = width / 2 + 0.14
  const hh = height / 2 + 0.14

  const corners: [number, number][] = [
    [-1, 1],
    [1, 1],
    [-1, -1],
    [1, -1],
  ]

  const hGeo = new RoundedBoxGeometry(arm, thick, depth, 2, 0.015)
  const vGeo = new RoundedBoxGeometry(thick, arm, depth, 2, 0.015)

  for (const [sx, sy] of corners) {
    const hBar = new THREE.Mesh(hGeo, mat)
    hBar.position.set(sx * (hw - arm / 2), sy * hh, 0)
    const vBar = new THREE.Mesh(vGeo, mat)
    vBar.position.set(sx * hw, sy * (hh - arm / 2), 0)
    group.add(hBar, vBar)
  }

  return group
}

export function ThreeBackground({ darkMode }: ThreeBackgroundProps) {
  const hostRef = useRef<HTMLDivElement>(null)
  const themeRef = useRef(darkMode)
  themeRef.current = darkMode

  useEffect(() => {
    const container = hostRef.current
    if (!container) return

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches

    let renderer: THREE.WebGLRenderer
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: true,
        powerPreference: 'high-performance',
      })
    } catch {
      return
    }

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2))
    renderer.setSize(window.innerWidth, window.innerHeight)
    renderer.toneMapping = THREE.ACESFilmicToneMapping
    renderer.toneMappingExposure = 1.05
    container.appendChild(renderer.domElement)

    const scene = new THREE.Scene()
    const camera = new THREE.PerspectiveCamera(
      34,
      window.innerWidth / window.innerHeight,
      0.1,
      100,
    )
    camera.position.set(0, 0, 16.2)

    // A studio room for reflections, so metal and glass read as real materials
    const pmrem = new THREE.PMREMGenerator(renderer)
    const envMap = pmrem.fromScene(new RoomEnvironment(), 0.04).texture
    scene.environment = envMap
    scene.environmentIntensity = 0.7

    // Architectural studio lighting
    const hemiLight = new THREE.HemisphereLight(0xffffff, 0xcbd5e1, 1.35)
    scene.add(hemiLight)

    const keyLight = new THREE.DirectionalLight(0xffffff, 1.9)
    keyLight.position.set(-7, 10, 12)
    scene.add(keyLight)

    const rimLight = new THREE.DirectionalLight(0xe6338f, 1.2)
    rimLight.position.set(10, -4, 7)
    scene.add(rimLight)

    const backLight = new THREE.DirectionalLight(0xe2e8f0, 0.85)
    backLight.position.set(4, 7, -9)
    scene.add(backLight)

    // Animated architectural 3D perspective floor grid (subtle living spatial backdrop)
    const floorGroup = new THREE.Group()
    floorGroup.position.set(0, -4.6, -4.5)
    floorGroup.rotation.x = -Math.PI * 0.44
    scene.add(floorGroup)

    const floorDotGeo = new THREE.BoxGeometry(0.075, 0.075, 0.025)
    const floorDotMat = new THREE.MeshBasicMaterial({
      color: 0x64748b,
      transparent: true,
      opacity: 0.2,
    })
    const fCols = 18
    const fRows = 12
    const floorDots = new THREE.InstancedMesh(floorDotGeo, floorDotMat, fCols * fRows)
    const fDummy = new THREE.Object3D()
    floorGroup.add(floorDots)

    // =========================================================================
    // MAIN 3D DIORAMA: [3D Website Being Scanned] --> [3D Arrow] --> [3D QR Code]
    // =========================================================================
    const diorama = new THREE.Group()
    scene.add(diorama)

    // --- 1. LAPTOP showing the website (left) ---
    const laptopY = -1.05
    const laptopGroup = new THREE.Group()
    laptopGroup.position.set(-2.65, laptopY, 0)
    laptopGroup.rotation.y = 0.2
    diorama.add(laptopGroup)

    // lid hinges at the back edge of the base
    const lidPivot = new THREE.Group()
    lidPivot.rotation.x = -0.16
    laptopGroup.add(lidPivot)

    const webW = 3.5
    const webH = 2.3
    const webGroup = new THREE.Group()
    webGroup.position.y = webH / 2 + 0.04
    lidPivot.add(webGroup)

    const webChassisGeo = new RoundedBoxGeometry(webW, webH, 0.1, 4, 0.05)
    // Bead-blasted aluminium
    const webChassisMat = new THREE.MeshPhysicalMaterial({
      color: 0xd6d8dc,
      roughness: 0.38,
      metalness: 0.9,
      clearcoat: 0.15,
    })
    const webChassis = new THREE.Mesh(webChassisGeo, webChassisMat)
    webGroup.add(webChassis)

    // Black glass bezel and camera notch over the lid, like a Mac notebook
    // Glossy black glass that picks up the room's reflections
    const glassMat = new THREE.MeshPhysicalMaterial({
      color: 0x0a0a0c,
      roughness: 0.08,
      metalness: 0,
      clearcoat: 1,
      clearcoatRoughness: 0.04,
    })
    const bezelGeo = new THREE.ShapeGeometry(roundedRectShape(webW - 0.06, webH - 0.06, 0.05))
    const bezel = new THREE.Mesh(bezelGeo, glassMat)
    bezel.position.z = 0.051
    webGroup.add(bezel)
    const lidNotchGeo = new THREE.ShapeGeometry(roundedRectShape(0.34, 0.1, 0.04))
    const lidNotch = new THREE.Mesh(lidNotchGeo, glassMat)
    lidNotch.position.set(0, (webH - 0.2) / 2 - 0.02, 0.054)
    webGroup.add(lidNotch)

    let screenTex = createWebsiteScreenTexture(themeRef.current)
    const webScreenGeo = new THREE.PlaneGeometry(webW - 0.2, webH - 0.2)
    const webScreenMat = new THREE.MeshBasicMaterial({ map: screenTex })
    const webScreen = new THREE.Mesh(webScreenGeo, webScreenMat)
    webScreen.position.z = 0.052
    webGroup.add(webScreen)

    const baseGeo = new RoundedBoxGeometry(webW + 0.2, 0.12, 2.1, 3, 0.05)
    const baseMesh = new THREE.Mesh(baseGeo, webChassisMat)
    baseMesh.position.set(0, -0.06, 1.05)
    laptopGroup.add(baseMesh)

    let keyboardTex = createKeyboardTexture(themeRef.current)
    const keyboardGeo = new THREE.PlaneGeometry(webW, 1.92)
    const keyboardMat = new THREE.MeshStandardMaterial({ map: keyboardTex, roughness: 0.7 })
    const keyboard = new THREE.Mesh(keyboardGeo, keyboardMat)
    keyboard.rotation.x = -Math.PI / 2
    keyboard.position.set(0, 0.002, 1.05)
    laptopGroup.add(keyboard)

    // Scanner corner reticle brackets around the 3D Website
    const accentMat = new THREE.MeshStandardMaterial({
      color: 0xe6338f,
      emissive: 0xe6338f,
      emissiveIntensity: 0.24,
      roughness: 0.25,
      metalness: 0.15,
    })
    const webCorners = buildScannerCorners(webW, webH, accentMat)
    webCorners.position.z = 0.1
    webGroup.add(webCorners)

    // Sweeping optical 3D scan laser bar + soft scan trail over the 3D Website
    const scanBarGroup = new THREE.Group()
    scanBarGroup.position.z = 0.12
    webGroup.add(scanBarGroup)

    const scanRodGeo = new RoundedBoxGeometry(webW + 0.18, 0.06, 0.05, 2, 0.02)
    const scanRodMat = new THREE.MeshBasicMaterial({
      color: 0xe6338f,
      transparent: true,
      opacity: 0.95,
    })
    const scanRod = new THREE.Mesh(scanRodGeo, scanRodMat)
    scanBarGroup.add(scanRod)

    const scanTrailGeo = new THREE.PlaneGeometry(webW - 0.1, 0.56)
    const scanTrailMat = new THREE.MeshBasicMaterial({
      color: 0xe6338f,
      transparent: true,
      opacity: 0.16,
      depthWrite: false,
    })
    const scanTrail = new THREE.Mesh(scanTrailGeo, scanTrailMat)
    scanTrail.position.set(0, 0.28, -0.02)
    scanBarGroup.add(scanTrail)

    // --- 2. 3D DIRECTIONAL ARROW (Center bridge: Website -> QR Code) ---
    const arrowGroup = new THREE.Group()
    arrowGroup.position.set(-0.25, 0.2, 0.4)
    diorama.add(arrowGroup)

    const arrowGeo = createExtrudedArrowGeometry()
    const arrowMat = new THREE.MeshStandardMaterial({
      color: 0xe6338f,
      emissive: 0xe6338f,
      emissiveIntensity: 0.18,
      roughness: 0.22,
      metalness: 0.22,
    })
    const arrowMesh = new THREE.Mesh(arrowGeo, arrowMat)
    arrowMesh.scale.setScalar(0.55)
    arrowGroup.add(arrowMesh)

    // Pixel cubes that peel off the website and fly into QR module spots
    const pulseCount = 34
    const pulseGeo = new RoundedBoxGeometry(0.11, 0.11, 0.11, 2, 0.025)
    const pulseMat = new THREE.MeshStandardMaterial({
      color: 0xe6338f,
      emissive: 0xe6338f,
      emissiveIntensity: 0.45,
      roughness: 0.2,
      metalness: 0.1,
      transparent: true,
      opacity: 0.95,
    })
    const pulseMatSoft = new THREE.MeshStandardMaterial({
      color: 0xf9a8d4,
      emissive: 0xf472b6,
      emissiveIntensity: 0.35,
      roughness: 0.25,
      metalness: 0.05,
      transparent: true,
      opacity: 0.9,
    })
    // Deterministic pseudo-random so every loop looks the same
    const rand = (n: number) => {
      const x = Math.sin(n * 91.345 + 17.17) * 43758.5453
      return x - Math.floor(x)
    }
    const pulses = Array.from({ length: pulseCount }, (_, i) => {
      const m = new THREE.Mesh(pulseGeo, i % 3 === 0 ? pulseMatSoft : pulseMat)
      diorama.add(m)
      return {
        mesh: m,
        start: 1.2 + (i / pulseCount) * 1.6 + rand(i) * 0.15,
        dur: 1.05 + rand(i + 50) * 0.35,
        from: new THREE.Vector3(-2.65 + (rand(i + 100) - 0.5) * 2.9, 0.2 + (rand(i + 200) - 0.5) * 1.8, 0.4),
        to: new THREE.Vector3(1.55 + (rand(i + 300) - 0.5) * 1.9, 0.2 + (rand(i + 400) - 0.5) * 1.9, 0.4),
        lift: 0.5 + rand(i + 500) * 0.9,
        spin: 1 + rand(i + 600) * 2,
      }
    })

    // --- 3. 3D EXTRUDED QR CODE PLAQUE (Right of diorama) ---
    const qrGroup = new THREE.Group()
    qrGroup.position.set(1.55, 0.2, 0.2)
    qrGroup.rotation.y = -0.1
    qrGroup.scale.setScalar(0.9)
    diorama.add(qrGroup)

    const qrBaseSize = 2.68
    const qrBaseGeo = new RoundedBoxGeometry(qrBaseSize, qrBaseSize, 0.18, 4, 0.08)
    const qrBaseMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.22,
      metalness: 0.08,
    })
    const qrBase = new THREE.Mesh(qrBaseGeo, qrBaseMat)
    qrGroup.add(qrBase)

    const qrGridSize = 25
    const qrModules = buildQRModules(qrGridSize)
    const modStep = 0.092
    // round dots, extruded along z with unit height so scale.z sets the height
    const modGeo = new THREE.CylinderGeometry(0.039, 0.039, 1, 24)
    modGeo.rotateX(Math.PI / 2)
    const modMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.3,
      metalness: 0.16,
    })
    const qrInstanced = new THREE.InstancedMesh(modGeo, modMat, qrModules.length)
    qrInstanced.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
    qrGroup.add(qrInstanced)

    // Solid rounded finder rings (3 corners) and the alignment mark (version 2 layout)
    const roundedRect = (w: number, h: number, r: number) => {
      const sh = new THREE.Shape()
      sh.moveTo(-w / 2 + r, -h / 2)
      sh.lineTo(w / 2 - r, -h / 2)
      sh.quadraticCurveTo(w / 2, -h / 2, w / 2, -h / 2 + r)
      sh.lineTo(w / 2, h / 2 - r)
      sh.quadraticCurveTo(w / 2, h / 2, w / 2 - r, h / 2)
      sh.lineTo(-w / 2 + r, h / 2)
      sh.quadraticCurveTo(-w / 2, h / 2, -w / 2, h / 2 - r)
      sh.lineTo(-w / 2, -h / 2 + r)
      sh.quadraticCurveTo(-w / 2, -h / 2, -w / 2 + r, -h / 2)
      return sh
    }
    const ringShape = (outer: number, inner: number, ro: number, ri: number) => {
      const sh = roundedRect(outer, outer, ro)
      sh.holes.push(roundedRect(inner, inner, ri))
      return sh
    }
    const extrude = (shape: THREE.Shape) => {
      const g = new THREE.ExtrudeGeometry(shape, {
        depth: 1,
        bevelEnabled: false,
        curveSegments: 10,
      })
      return g
    }
    const finderRingGeo = extrude(ringShape(modStep * 7, modStep * 5, 0.13, 0.08))
    const finderCoreGeo = extrude(roundedRect(modStep * 3, modStep * 3, 0.07))
    const alignRingGeo = extrude(ringShape(modStep * 5, modStep * 3, 0.09, 0.05))
    const alignDotGeo = new THREE.CylinderGeometry(0.045, 0.045, 1, 24)
    alignDotGeo.rotateX(Math.PI / 2)
    alignDotGeo.translate(0, 0, 0.5)
    const finderMat = new THREE.MeshStandardMaterial({ color: 0x1d1a1f, roughness: 0.35, metalness: 0.1 })
    const finderCoreMat = new THREE.MeshStandardMaterial({
      color: 0xe6338f,
      emissive: 0xe6338f,
      emissiveIntensity: 0.15,
      roughness: 0.3,
      metalness: 0.1,
    })
    const gridPos = (r: number, c: number) =>
      new THREE.Vector2((c - (qrGridSize - 1) / 2) * modStep, ((qrGridSize - 1) / 2 - r) * modStep)
    const solids: { mesh: THREE.Mesh; height: number; delay: number }[] = []
    const addSolid = (geo: THREE.BufferGeometry, mat: THREE.Material, r: number, c: number, height: number) => {
      const mesh = new THREE.Mesh(geo, mat)
      const p = gridPos(r, c)
      mesh.position.set(p.x, p.y, 0.09)
      qrGroup.add(mesh)
      solids.push({ mesh, height, delay: (c / (qrGridSize - 1)) * 0.65 + (r / (qrGridSize - 1)) * 0.35 })
    }
    for (const [r, c] of [
      [3, 3],
      [3, qrGridSize - 4],
      [qrGridSize - 4, 3],
    ]) {
      addSolid(finderRingGeo, finderMat, r, c, 0.08)
      addSolid(finderCoreGeo, finderCoreMat, r, c, 0.11)
    }
    addSolid(alignRingGeo, finderMat, qrGridSize - 7, qrGridSize - 7, 0.08)
    addSolid(alignDotGeo, finderMat, qrGridSize - 7, qrGridSize - 7, 0.08)

    const qrCorners = buildScannerCorners(qrBaseSize, qrBaseSize, accentMat)
    qrCorners.position.z = 0.16
    qrGroup.add(qrCorners)

    // Glow ring that bursts out when the QR finishes building
    const ringGeo = new THREE.RingGeometry(1.0, 1.08, 64)
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0xff5cad,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      side: THREE.DoubleSide,
    })
    const ring = new THREE.Mesh(ringGeo, ringMat)
    ring.position.z = 0.2
    qrGroup.add(ring)

    // --- 4. PHONE that scans the QR and opens the site (right) ---
    const phoneX = 3.95
    const phoneY = 0.15
    const phoneGroup = new THREE.Group()
    phoneGroup.position.set(phoneX, phoneY, 0.5)
    phoneGroup.rotation.y = -0.32
    diorama.add(phoneGroup)

    const phoneBodyGeo = new RoundedBoxGeometry(1.15, 2.3, 0.12, 4, 0.05)
    const phoneBodyMat = new THREE.MeshPhysicalMaterial({ color: 0xc4c6ca, roughness: 0.28, metalness: 0.95, clearcoat: 0.3 })
    phoneGroup.add(new THREE.Mesh(phoneBodyGeo, phoneBodyMat))
    // Black glass front with thin, even borders
    const phoneGlassGeo = new THREE.ShapeGeometry(roundedRectShape(1.1, 2.25, 0.16))
    const phoneGlass = new THREE.Mesh(phoneGlassGeo, glassMat)
    phoneGlass.position.z = 0.061
    phoneGroup.add(phoneGlass)

    let phoneScanTex = createPhoneTexture(themeRef.current, 'scan')
    let phoneSiteTex = createPhoneTexture(themeRef.current, 'site')
    const phoneScreenGeo = new THREE.ShapeGeometry(roundedRectShape(1.04, 2.19, 0.13))
    roundedUv(phoneScreenGeo, 1.04, 2.19)
    const phoneScreenMat = new THREE.MeshBasicMaterial({ map: phoneScanTex })
    const phoneScreen = new THREE.Mesh(phoneScreenGeo, phoneScreenMat)
    phoneScreen.position.z = 0.062
    phoneGroup.add(phoneScreen)
    let phoneShowsSite = false

    // Pill-shaped camera island
    const notchGeo = new THREE.ShapeGeometry(roundedRectShape(0.32, 0.09, 0.045))
    const notch = new THREE.Mesh(notchGeo, glassMat)
    notch.position.set(0, 0.97, 0.064)
    phoneGroup.add(notch)

    // white flash on the phone screen the moment the scan succeeds
    const flashMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, depthWrite: false })
    const flash = new THREE.Mesh(phoneScreenGeo, flashMat)
    flash.position.z = 0.064
    phoneGroup.add(flash)

    // scan beam between QR and phone
    const beamGeo = new THREE.PlaneGeometry(1, 1.5)
    const beamMat = new THREE.MeshBasicMaterial({
      color: 0xff5cad,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    })
    const beam = new THREE.Mesh(beamGeo, beamMat)
    beam.position.set(2.95, 0.2, 0.45)
    diorama.add(beam)

    // Theme sync (blush light / plum-night dark)
    const qrDarkColor = new THREE.Color()
    const qrAccentColor = new THREE.Color()

    function applyTheme(isDark: boolean) {
      screenTex.dispose()
      screenTex = createWebsiteScreenTexture(isDark)
      webScreenMat.map = screenTex
      webScreenMat.needsUpdate = true
      keyboardTex.dispose()
      keyboardTex = createKeyboardTexture(isDark)
      keyboardMat.map = keyboardTex
      keyboardMat.needsUpdate = true
      phoneScanTex.dispose()
      phoneSiteTex.dispose()
      phoneScanTex = createPhoneTexture(isDark, 'scan')
      phoneSiteTex = createPhoneTexture(isDark, 'site')
      phoneScreenMat.map = phoneShowsSite ? phoneSiteTex : phoneScanTex
      phoneScreenMat.needsUpdate = true
      phoneBodyMat.color.set(isDark ? '#4a4b50' : '#b9bcc1')
      beamMat.color.set(isDark ? '#ff5cad' : '#e6338f')

      if (isDark) {
        webChassisMat.color.set('#5a5b60')
        qrBaseMat.color.set('#ffffff')
        qrDarkColor.set('#1d1a1f')
        qrAccentColor.set('#e6338f')
        accentMat.color.set('#ff5cad')
        accentMat.emissive.set('#ff5cad')
        accentMat.emissiveIntensity = 0.36
        scanRodMat.color.set('#ff5cad')
        scanTrailMat.color.set('#ff5cad')
        arrowMat.color.set('#ff5cad')
        arrowMat.emissive.set('#ff5cad')
        arrowMat.emissiveIntensity = 0.26
        pulseMat.color.set('#ff5cad')
        pulseMat.emissive.set('#ff5cad')
        ringMat.color.set('#ff8fc1')
        rimLight.color.set('#ff5cad')
        rimLight.intensity = 1.6
        hemiLight.color.set('#faf7f8')
        hemiLight.groundColor.set('#1d1a1f')
        hemiLight.intensity = 1.15
        floorDotMat.color.set('#f9a8d4')
        floorDotMat.opacity = 0.2
      } else {
        webChassisMat.color.set('#cfd2d7')
        qrBaseMat.color.set('#ffffff')
        qrDarkColor.set('#1d1a1f')
        qrAccentColor.set('#e6338f')
        accentMat.color.set('#e6338f')
        accentMat.emissive.set('#e6338f')
        accentMat.emissiveIntensity = 0.2
        scanRodMat.color.set('#e6338f')
        scanTrailMat.color.set('#e6338f')
        arrowMat.color.set('#e6338f')
        arrowMat.emissive.set('#e6338f')
        arrowMat.emissiveIntensity = 0.16
        pulseMat.color.set('#e6338f')
        pulseMat.emissive.set('#e6338f')
        ringMat.color.set('#e6338f')
        rimLight.color.set('#e6338f')
        rimLight.intensity = 1.2
        hemiLight.color.set('#ffffff')
        hemiLight.groundColor.set('#e8dde3')
        hemiLight.intensity = 1.4
        floorDotMat.color.set('#1d1a1f')
        floorDotMat.opacity = 0.08
      }

      // Modules fade from deep plum to pink along the build direction
      for (let i = 0; i < qrModules.length; i++) {
        qrInstanced.setColorAt(i, qrDarkColor)
      }
      finderMat.color.copy(qrDarkColor)
      finderCoreMat.color.copy(qrAccentColor)
      finderCoreMat.emissive.copy(qrAccentColor)
      if (qrInstanced.instanceColor) {
        qrInstanced.instanceColor.needsUpdate = true
      }
    }

    let appliedDark = themeRef.current
    applyTheme(appliedDark)

    // Responsive positioning: framed cleanly in upper-right hero open area on desktop
    function updateLayout() {
      const w = window.innerWidth
      const h = window.innerHeight
      camera.aspect = w / h
      camera.updateProjectionMatrix()
      renderer.setSize(w, h)
    }

    // The diorama is the page background: fitted to the whole viewport, below the header
    const worldHeight = 2 * camera.position.z * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2))
    const natW = 9.3
    const natH = 4.1
    function placeDiorama() {
      const vw = window.innerWidth
      const vh = window.innerHeight
      const top = 72
      // Home: fills the hero's reserved slot and scrolls with it, then rests under the header.
      // Other pages: a soft backdrop in the middle of the screen.
      const slot = document.getElementById('hero-scene')?.getBoundingClientRect()
      const r =
        slot && slot.height > 0
          ? { left: vw * 0.03, width: vw * 0.94, top: Math.max(slot.top, top + 12), height: slot.height }
          : { left: vw * 0.05, width: vw * 0.9, top: top + (vh - top) * 0.2, height: (vh - top) * 0.6 }
      const wpp = worldHeight / vh
      const sc = Math.min((r.width * wpp) / natW, (r.height * wpp) / natH) * 0.94
      diorama.scale.setScalar(sc)
      diorama.position.set(
        (r.left + r.width / 2 - vw / 2) * wpp,
        // +0.45: the tilted laptop base hangs below the scene's origin
        (vh / 2 - (r.top + r.height / 2)) * wpp + 0.45 * sc,
        0,
      )
    }

    updateLayout()

    const pointerTarget = { x: 0, y: 0 }
    const pointerCurrent = { x: 0, y: 0 }
    function onPointerMove(e: PointerEvent) {
      pointerTarget.x = (e.clientX / window.innerWidth) * 2 - 1
      pointerTarget.y = (e.clientY / window.innerHeight) * 2 - 1
    }

    window.addEventListener('resize', updateLayout)
    window.addEventListener('pointermove', onPointerMove, { passive: true })

    const dummy = new THREE.Object3D()
    const cycleSec = 9

    function renderFrame(elapsedSec: number) {
      if (appliedDark !== themeRef.current) {
        appliedDark = themeRef.current
        applyTheme(appliedDark)
      }

      // Smooth damped pointer parallax
      pointerCurrent.x += (pointerTarget.x - pointerCurrent.x) * 0.045
      pointerCurrent.y += (pointerTarget.y - pointerCurrent.y) * 0.045

      placeDiorama()
      diorama.rotation.y = pointerCurrent.x * 0.1 + Math.sin(elapsedSec * 0.45) * 0.03
      diorama.rotation.x = 0.2 + pointerCurrent.y * 0.05 + Math.cos(elapsedSec * 0.4) * 0.02

      // Animated subtle wave on far-field 3D floor grid
      let fIdx = 0
      for (let r = 0; r < fRows; r++) {
        for (let c = 0; c < fCols; c++) {
          const x = (c - (fCols - 1) / 2) * 1.45
          const y = (r - (fRows - 1) / 2) * 1.45
          const waveZ = Math.sin(x * 0.45 + elapsedSec * 1.2) * Math.cos(y * 0.45 - elapsedSec * 0.9) * 0.24
          fDummy.position.set(x, y, waveZ)
          fDummy.updateMatrix()
          floorDots.setMatrixAt(fIdx++, fDummy.matrix)
        }
      }
      floorDots.instanceMatrix.needsUpdate = true

      // Choreography over 9 seconds (Act 4 = phone scan, 4.6 -> 5.35s; site shown until 8.4s):
      // Act 1 (0.0 -> 2.4s): Scan beam sweeps cleanly down the 3D Website
      // Act 2 (1.8 -> 3.6s): 3D Arrow lunges & data packets fly from Website -> QR Code
      // Act 3 (2.4 -> 4.6s): 3D QR Code modules extrude wave-by-wave out of the plaque
      // Hold  (4.6 -> 7.9s): Laptop -> Arrow -> QR -> Phone showcase
      // Reset (7.9 -> 9.0s): Soft retraction before next scan
      const t = elapsedSec % cycleSec

      // --- Act 1: Website Scan Beam ---
      if (t < 2.4) {
        const p = easeInOutCubic(t / 2.4)
        const halfH = (webH - 0.24) / 2
        scanBarGroup.visible = true
        scanBarGroup.position.y = halfH - p * (halfH * 2)
        const edgeFade = Math.sin(p * Math.PI)
        scanRodMat.opacity = 0.35 + edgeFade * 0.65
        scanTrailMat.opacity = edgeFade * 0.22
        laptopGroup.position.y = laptopY + Math.sin(elapsedSec * 1.3) * 0.04
        webCorners.scale.setScalar(1 + edgeFade * 0.025)
      } else {
        scanBarGroup.visible = false
        laptopGroup.position.y = laptopY + Math.sin(elapsedSec * 1.3) * 0.04
        webCorners.scale.setScalar(1)
      }

      // --- Act 2: 3D Arrow Kinetic Transfer ---
      const arrowActive = t >= 1.7 && t <= 3.9
      const arrowPulse = arrowActive ? Math.sin(((t - 1.7) / 2.2) * Math.PI) : 0
      arrowGroup.position.x = -0.25 + arrowPulse * 0.18
      arrowGroup.rotation.x = arrowPulse * 0.18
      arrowMesh.scale.setScalar(0.55 + arrowPulse * 0.1)
      arrowMat.emissiveIntensity = (appliedDark ? 0.24 : 0.14) + arrowPulse * 0.45

      // Pixel cubes arc from the website, over the arrow, and snap into the QR face
      for (const pu of pulses) {
        const m = pu.mesh
        if (t >= pu.start && t <= pu.start + pu.dur) {
          const p = easeInOutCubic((t - pu.start) / pu.dur)
          m.visible = true
          m.position.lerpVectors(pu.from, pu.to, p)
          m.position.z += Math.sin(p * Math.PI) * pu.lift
          m.position.y += Math.sin(p * Math.PI) * 0.35
          m.rotation.set(p * Math.PI * pu.spin, p * Math.PI * pu.spin * 0.8, 0)
          // grow out of the screen, shrink as it lands
          m.scale.setScalar(Math.max(0.01, Math.min(1, p * 4) * (1 - p * 0.55)))
        } else {
          m.visible = false
        }
      }

      // Ring burst once the QR is complete
      const ringT = (t - 4.35) / 1.1
      if (ringT >= 0 && ringT <= 1) {
        ring.visible = true
        ring.scale.setScalar(1 + easeOutCubic(ringT) * 1.1)
        ringMat.opacity = (1 - ringT) * 0.7
      } else {
        ring.visible = false
      }

      // --- Act 3: 3D QR Code Extrusion ---
      let qrBuildProgress = 0
      if (t >= 2.35 && t < 4.55) {
        qrBuildProgress = (t - 2.35) / 2.2
      } else if (t >= 4.55 && t < 7.9) {
        qrBuildProgress = 1
      } else if (t >= 7.9) {
        qrBuildProgress = 1 - easeInOutCubic(Math.min(1, (t - 7.9) / 0.95))
      } else {
        // Keep faint ghost modules ready on the plaque (0.14) so the QR side is always readable
        qrBuildProgress = 0.14
      }

      const qrHighlight = t >= 4.2 && t < 6.6 ? Math.sin(((t - 4.2) / 2.4) * Math.PI) : 0
      qrGroup.position.y = 0.2 + Math.cos(elapsedSec * 1.2) * 0.05 + qrHighlight * 0.05
      qrCorners.scale.setScalar(1 + qrHighlight * 0.03)
      // small turn toward the viewer as the code finishes
      qrGroup.rotation.y = -0.1 + qrHighlight * 0.1
      qrGroup.scale.setScalar(0.9 * (1 + qrHighlight * 0.04))

      for (let i = 0; i < qrModules.length; i++) {
        const m = qrModules[i]
        // Wave buildup from left-to-right (where the arrow arrives!)
        let localP: number
        if (t >= 7.9) {
          localP = Math.max(0.14, qrBuildProgress)
        } else if (t < 2.35) {
          localP = 0.14
        } else {
          const shifted = (qrBuildProgress - m.delay * 0.58) / 0.42
          localP = Math.max(0.14, Math.min(1, easeOutCubic(Math.max(0, Math.min(1, shifted)))))
        }

        const modH = m.height * localP
        const x = (m.c - (qrGridSize - 1) / 2) * modStep
        const y = ((qrGridSize - 1) / 2 - m.r) * modStep
        const z = 0.09 + modH / 2 + (1 - localP) * 0.01

        dummy.position.set(x, y, z)
        dummy.rotation.set(0, 0, 0)
        dummy.scale.set(0.4 + localP * 0.6, 0.4 + localP * 0.6, modH)
        dummy.updateMatrix()
        qrInstanced.setMatrixAt(i, dummy.matrix)
      }
      qrInstanced.instanceMatrix.needsUpdate = true

      // Finder rings and alignment mark rise with the same wave, slightly ahead of the dots
      for (const so of solids) {
        let p: number
        if (t >= 7.9) p = Math.max(0.14, qrBuildProgress)
        else if (t < 2.35) p = 0.14
        else p = Math.max(0.14, Math.min(1, easeOutCubic(Math.max(0, Math.min(1, (qrBuildProgress - so.delay * 0.4) / 0.4)))))
        so.mesh.scale.set(0.85 + p * 0.15, 0.85 + p * 0.15, Math.max(0.001, so.height * p))
      }

      // --- Act 4: phone scans the finished QR and opens the site ---
      const beamT = (t - 4.6) / 0.75
      if (beamT >= 0 && beamT <= 1) {
        beam.visible = true
        beam.scale.set(0.4 + easeOutCubic(beamT) * 0.8, 1, 1)
        beamMat.opacity = Math.sin(beamT * Math.PI) * (0.35 + Math.sin(elapsedSec * 40) * 0.08)
      } else {
        beam.visible = false
      }

      const wantSite = t >= 5.35 && t < 8.4
      if (wantSite !== phoneShowsSite) {
        phoneShowsSite = wantSite
        phoneScreenMat.map = wantSite ? phoneSiteTex : phoneScanTex
      }
      const flashT = (t - 5.35) / 0.35
      flashMat.opacity = flashT >= 0 && flashT <= 1 ? (1 - flashT) * 0.85 : 0
      const pop = t >= 5.35 && t < 5.95 ? Math.sin(((t - 5.35) / 0.6) * Math.PI) : 0
      phoneGroup.scale.setScalar(1 + pop * 0.06)
      phoneGroup.position.y = phoneY + Math.sin(elapsedSec * 1.1 + 1) * 0.05 + pop * 0.08
      phoneGroup.rotation.y = -0.32 + pop * 0.12

      renderer.render(scene, camera)
    }

    let rafId = 0
    const startTime = performance.now()

    // Reduced motion: freeze on the finished laptop -> QR -> phone frame, but keep
    // rendering so the scene still follows #hero-stage on scroll and tab changes.
    const tick = (now: number) => {
      renderFrame(reducedMotion ? 6.4 : (now - startTime) / 1000)
      rafId = window.requestAnimationFrame(tick)
    }
    rafId = window.requestAnimationFrame(tick)

    return () => {
      window.cancelAnimationFrame(rafId)
      window.removeEventListener('resize', updateLayout)
      window.removeEventListener('pointermove', onPointerMove)
      screenTex.dispose()
      floorDotGeo.dispose()
      floorDotMat.dispose()
      webChassisGeo.dispose()
      webChassisMat.dispose()
      webScreenGeo.dispose()
      webScreenMat.dispose()
      accentMat.dispose()
      scanRodGeo.dispose()
      scanRodMat.dispose()
      scanTrailGeo.dispose()
      scanTrailMat.dispose()
      arrowGeo.dispose()
      arrowMat.dispose()
      pulseGeo.dispose()
      pulseMat.dispose()
      pulseMatSoft.dispose()
      ringGeo.dispose()
      ringMat.dispose()
      baseGeo.dispose()
      keyboardGeo.dispose()
      keyboardMat.dispose()
      keyboardTex.dispose()
      phoneBodyGeo.dispose()
      phoneBodyMat.dispose()
      glassMat.dispose()
      bezelGeo.dispose()
      lidNotchGeo.dispose()
      phoneGlassGeo.dispose()
      phoneScreenGeo.dispose()
      phoneScreenMat.dispose()
      phoneScanTex.dispose()
      phoneSiteTex.dispose()
      notchGeo.dispose()
      flashMat.dispose()
      beamGeo.dispose()
      beamMat.dispose()
      qrBaseGeo.dispose()
      qrBaseMat.dispose()
      modGeo.dispose()
      modMat.dispose()
      finderRingGeo.dispose()
      finderCoreGeo.dispose()
      alignRingGeo.dispose()
      alignDotGeo.dispose()
      finderMat.dispose()
      finderCoreMat.dispose()
      envMap.dispose()
      pmrem.dispose()
      renderer.dispose()
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement)
      }
    }
  }, [])

  return (
    <div
      ref={hostRef}
      className="scene-bg fixed inset-0 z-0 pointer-events-none select-none overflow-hidden"
      aria-hidden="true"
    />
  )
}
