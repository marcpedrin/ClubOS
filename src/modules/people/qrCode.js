/**
 * Pure-JS Byte-mode QR Code matrix generator (Versions 1–6, ECC Level M).
 * Zero external dependencies; renders crisp SVG via DigitalSportsIdCard.
 */

const VERSIONS_M = [
  { version: 1, size: 21, align: [], totalData: 16, blocks: 1, dataPerBlock: 16, ecPerBlock: 10 },
  { version: 2, size: 25, align: [6, 18], totalData: 28, blocks: 1, dataPerBlock: 28, ecPerBlock: 16 },
  { version: 3, size: 29, align: [6, 22], totalData: 44, blocks: 1, dataPerBlock: 44, ecPerBlock: 26 },
  { version: 4, size: 33, align: [6, 26], totalData: 64, blocks: 2, dataPerBlock: 32, ecPerBlock: 18 },
  { version: 5, size: 37, align: [6, 30], totalData: 86, blocks: 2, dataPerBlock: 43, ecPerBlock: 24 },
  { version: 6, size: 41, align: [6, 34], totalData: 108, blocks: 4, dataPerBlock: 27, ecPerBlock: 16 },
]

// GF(256) tables with primitive polynomial 0x11d
const GF_EXP = new Uint8Array(512)
const GF_LOG = new Uint8Array(256)
{
  let x = 1
  for (let i = 0; i < 255; i += 1) {
    GF_EXP[i] = x
    GF_LOG[x] = i
    x <<= 1
    if (x & 0x100) x ^= 0x11d
  }
  for (let i = 255; i < 512; i += 1) GF_EXP[i] = GF_EXP[i - 255]
}

function gfMul(a, b) {
  if (a === 0 || b === 0) return 0
  return GF_EXP[GF_LOG[a] + GF_LOG[b]]
}

function rsGeneratorPoly(degree) {
  let poly = [1]
  for (let i = 0; i < degree; i += 1) {
    const next = new Array(poly.length + 1).fill(0)
    const factor = GF_EXP[i]
    for (let j = 0; j < poly.length; j += 1) {
      next[j] ^= poly[j]
      next[j + 1] ^= gfMul(poly[j], factor)
    }
    poly = next
  }
  return poly
}

function rsComputeEc(data, ecCount) {
  const gen = rsGeneratorPoly(ecCount)
  const res = new Uint8Array(data.length + ecCount)
  res.set(data, 0)
  for (let i = 0; i < data.length; i += 1) {
    const coef = res[i]
    if (coef !== 0) {
      for (let j = 0; j < gen.length; j += 1) {
        res[i + j] ^= gfMul(gen[j], coef)
      }
    }
  }
  return Array.from(res.slice(data.length))
}

function encodeCodewords(bytes, spec) {
  const bits = []
  const pushBits = (val, len) => {
    for (let i = len - 1; i >= 0; i -= 1) bits.push((val >>> i) & 1)
  }

  // Byte mode indicator (0100) + 8-bit character count (versions 1–9)
  pushBits(0b0100, 4)
  pushBits(bytes.length, 8)
  for (const b of bytes) pushBits(b, 8)

  const maxBits = spec.totalData * 8
  const terminatorLen = Math.min(4, maxBits - bits.length)
  pushBits(0, terminatorLen)

  while (bits.length % 8 !== 0) bits.push(0)

  const data = []
  for (let i = 0; i < bits.length; i += 8) {
    let byte = 0
    for (let b = 0; b < 8; b += 1) byte = (byte << 1) | bits[i + b]
    data.push(byte)
  }

  const pads = [0xec, 0x11]
  let p = 0
  while (data.length < spec.totalData) {
    data.push(pads[p % 2])
    p += 1
  }

  // Split into blocks & interleave data + EC codewords
  const dataBlocks = []
  const ecBlocks = []
  for (let b = 0; b < spec.blocks; b += 1) {
    const slice = data.slice(b * spec.dataPerBlock, (b + 1) * spec.dataPerBlock)
    dataBlocks.push(slice)
    ecBlocks.push(rsComputeEc(slice, spec.ecPerBlock))
  }

  const codewords = []
  for (let i = 0; i < spec.dataPerBlock; i += 1) {
    for (let b = 0; b < spec.blocks; b += 1) codewords.push(dataBlocks[b][i])
  }
  for (let i = 0; i < spec.ecPerBlock; i += 1) {
    for (let b = 0; b < spec.blocks; b += 1) codewords.push(ecBlocks[b][i])
  }
  return codewords
}

function createMatrix(spec) {
  const n = spec.size
  const modules = Array.from({ length: n }, () => new Array(n).fill(null))
  const isFunc = Array.from({ length: n }, () => new Array(n).fill(false))

  const setFunc = (r, c, dark) => {
    if (r >= 0 && r < n && c >= 0 && c < n) {
      modules[r][c] = dark ? 1 : 0
      isFunc[r][c] = true
    }
  }

  const drawFinder = (row, col) => {
    for (let dr = -1; dr <= 7; dr += 1) {
      for (let dc = -1; dc <= 7; dc += 1) {
        const r = row + dr
        const c = col + dc
        if (r < 0 || r >= n || c < 0 || c >= n) continue
        const inOuter = dr >= 0 && dr <= 6 && dc >= 0 && dc <= 6
        const onBorder = dr === 0 || dr === 6 || dc === 0 || dc === 6
        const inCore = dr >= 2 && dr <= 4 && dc >= 2 && dc <= 4
        setFunc(r, c, inOuter && (onBorder || inCore))
      }
    }
  }

  drawFinder(0, 0)
  drawFinder(0, n - 7)
  drawFinder(n - 7, 0)

  // Timing patterns
  for (let i = 8; i < n - 8; i += 1) {
    const dark = i % 2 === 0
    if (!isFunc[6][i]) setFunc(6, i, dark)
    if (!isFunc[i][6]) setFunc(i, 6, dark)
  }

  // Alignment patterns
  for (const r of spec.align) {
    for (const c of spec.align) {
      if (isFunc[r][c]) continue
      for (let dr = -2; dr <= 2; dr += 1) {
        for (let dc = -2; dc <= 2; dc += 1) {
          const onEdge = Math.abs(dr) === 2 || Math.abs(dc) === 2
          setFunc(r + dr, c + dc, onEdge || (dr === 0 && dc === 0))
        }
      }
    }
  }

  // Dark module
  setFunc(n - 8, 8, true)

  // Reserve format info cells
  for (let i = 0; i < 9; i += 1) {
    if (i !== 6) {
      setFunc(8, i, false)
      setFunc(i, 8, false)
    }
  }
  for (let i = 0; i < 8; i += 1) {
    setFunc(8, n - 1 - i, false)
    if (i < 7) setFunc(n - 1 - i, 8, false)
  }

  return { modules, isFunc }
}

function drawFormatInfo(modules, n, mask) {
  // ECC Level M = 00
  const data = mask
  let rem = data << 10
  for (let i = 4; i >= 0; i -= 1) {
    if ((rem >>> (i + 10)) & 1) rem ^= 0x537 << i
  }
  const bits = ((data << 10) | rem) ^ 0x5412

  for (let i = 0; i < 15; i += 1) {
    const bit = (bits >>> i) & 1
    // Vertical strip
    if (i < 6) modules[i][8] = bit
    else if (i < 8) modules[i + 1][8] = bit
    else modules[n - 15 + i][8] = bit

    // Horizontal strip
    if (i < 8) modules[8][n - 1 - i] = bit
    else if (i < 9) modules[8][7] = bit
    else modules[8][14 - i] = bit
  }
}

const MASK_FNS = [
  (r, c) => (r + c) % 2 === 0,
  (r) => r % 2 === 0,
  (_r, c) => c % 3 === 0,
  (r, c) => (r + c) % 3 === 0,
  (r, c) => (Math.floor(r / 2) + Math.floor(c / 3)) % 2 === 0,
  (r, c) => ((r * c) % 2) + ((r * c) % 3) === 0,
  (r, c) => (((r * c) % 2) + ((r * c) % 3)) % 2 === 0,
  (r, c) => (((r + c) % 2) + ((r * c) % 3)) % 2 === 0,
]

function placeCodewords(modules, isFunc, codewords) {
  const n = modules.length
  let bitIdx = 0
  const totalBits = codewords.length * 8
  let dirUp = true

  for (let right = n - 1; right >= 1; right -= 2) {
    if (right === 6) right = 5
    for (let step = 0; step < n; step += 1) {
      const r = dirUp ? n - 1 - step : step
      for (let j = 0; j < 2; j += 1) {
        const c = right - j
        if (isFunc[r][c]) continue
        let bit = 0
        if (bitIdx < totalBits) {
          bit = (codewords[bitIdx >>> 3] >>> (7 - (bitIdx & 7))) & 1
          bitIdx += 1
        }
        modules[r][c] = bit
      }
    }
    dirUp = !dirUp
  }
}

function penaltyScore(grid) {
  const n = grid.length
  let score = 0

  // Rule 1: 5+ consecutive same-colour modules in row or column
  for (let r = 0; r < n; r += 1) {
    let runR = 1
    let runC = 1
    for (let i = 1; i < n; i += 1) {
      if (grid[r][i] === grid[r][i - 1]) runR += 1
      else {
        if (runR >= 5) score += runR - 2
        runR = 1
      }
      if (grid[i][r] === grid[i - 1][r]) runC += 1
      else {
        if (runC >= 5) score += runC - 2
        runC = 1
      }
    }
    if (runR >= 5) score += runR - 2
    if (runC >= 5) score += runC - 2
  }

  // Rule 2: 2x2 blocks
  for (let r = 0; r < n - 1; r += 1) {
    for (let c = 0; c < n - 1; c += 1) {
      const v = grid[r][c]
      if (v === grid[r][c + 1] && v === grid[r + 1][c] && v === grid[r + 1][c + 1]) score += 3
    }
  }

  return score
}

/**
 * Generate a QR matrix (`number[][]` of 0/1) for `text`.
 * Returns `null` if text exceeds Version 6-M capacity (106 bytes).
 * @param {string} text
 * @returns {number[][] | null}
 */
export function generateQrMatrix(text) {
  if (!text) return null
  const bytes = Array.from(new TextEncoder().encode(String(text)))
  const spec = VERSIONS_M.find((v) => bytes.length <= v.totalData - 2)
  if (!spec) return null

  const codewords = encodeCodewords(bytes, spec)
  const { modules: base, isFunc } = createMatrix(spec)
  placeCodewords(base, isFunc, codewords)

  let bestMask = 0
  let bestScore = Infinity
  let bestGrid = null

  for (let m = 0; m < 8; m += 1) {
    const grid = base.map((row) => [...row])
    const fn = MASK_FNS[m]
    for (let r = 0; r < spec.size; r += 1) {
      for (let c = 0; c < spec.size; c += 1) {
        if (!isFunc[r][c] && fn(r, c)) grid[r][c] ^= 1
      }
    }
    drawFormatInfo(grid, spec.size, m)
    const s = penaltyScore(grid)
    if (s < bestScore) {
      bestScore = s
      bestMask = m
      bestGrid = grid
    }
  }

  return bestGrid || (drawFormatInfo(base, spec.size, bestMask), base)
}
