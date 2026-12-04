// node scripts/pixelize.mjs input.png output.png
// node scripts/pixelize.mjs --banner scene.png banner.png
// node scripts/pixelize.mjs --sheet review.png coffee.png letter.png takeover.png
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { dirname } from 'node:path'
import { inflateSync, deflateSync } from 'node:zlib'

const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])
// Outline, charcoal, ink greens, coffee, kraft, aged bronze, gold, paper,
// cold steel, market reds/greens and amber. Transparency uses its own entry.
const palette = [
  '0A0F0C', '202822', '163626', '30513A', '47634B', '311B0F',
  '684122', '996A41', 'C59A66', 'DCB883', '785522', 'B98835',
  'E4AD48', 'F8D476', 'FFE8BC', 'FFF3DA', '53605D', '92A09A',
  '971E17', 'D73723', 'FF4A3D', '1FCB7E', 'CC791E',
].map(hex => [...Buffer.from(hex, 'hex'), 255])

// Keep the shared material colours; trade bright market indicators for
// intermediate shadow tones on large, low-lit surfaces.
const bannerPalette = [
  ...palette.slice(0, 18), palette[22],
  ...['0F1814', '14221B', '202E23', '344032', '252015', '423321', '524326', '88834B']
    .map(hex => [...Buffer.from(hex, 'hex'), 255]),
]

const crcTable = Uint32Array.from({ length: 256 }, (_, n) => {
  for (let k = 0; k < 8; k++) n = (n >>> 1) ^ ((n & 1) ? 0xedb88320 : 0)
  return n
})

function crc32(bytes) {
  let crc = 0xffffffff
  for (const byte of bytes) crc = (crc >>> 8) ^ crcTable[(crc ^ byte) & 255]
  return (~crc) >>> 0
}

function raster(w, h) {
  return { w, h, data: Buffer.alloc(w * h * 4) }
}

function paeth(a, b, c) {
  const p = a + b - c
  const da = Math.abs(p - a), db = Math.abs(p - b), dc = Math.abs(p - c)
  if (da <= db && da <= dc) return a
  return db <= dc ? b : c
}

// Supports 8/16-bit truecolour, RGB transparency keys, and Adam7 passes.
function decode(file) {
  const png = readFileSync(file)
  if (!png.subarray(0, 8).equals(signature)) throw Error('Invalid PNG signature: ' + file)
  const parts = []
  let header, key, ended = false
  for (let offset = 8; offset + 12 <= png.length;) {
    const size = png.readUInt32BE(offset)
    const end = offset + 8 + size
    if (end + 4 > png.length) throw Error('Truncated PNG chunk')
    const type = png.toString('ascii', offset + 4, offset + 8)
    const body = png.subarray(offset + 8, end)
    if (crc32(png.subarray(offset + 4, end)) !== png.readUInt32BE(end)) throw Error('Invalid PNG CRC: ' + type)
    if (type === 'IHDR') header = body
    if (type === 'IDAT') parts.push(body)
    if (type === 'tRNS') key = body
    if (type === 'IEND') { ended = true; break }
    offset = end + 4
  }
  if (!ended || header?.length !== 13 || !parts.length) throw Error('Incomplete PNG')
  const w = header.readUInt32BE(0), h = header.readUInt32BE(4)
  const [depth, type, compression, filterMethod, interlace] = header.subarray(8)
  if (!w || !h || w * h > 16777216) throw Error('Unsupported PNG dimensions')
  if (![8, 16].includes(depth) || ![2, 6].includes(type) || compression || filterMethod || interlace > 1)
    throw Error('Expected an 8/16-bit RGB or RGBA PNG')
  const channels = type === 2 ? 3 : 4
  if (key && (type !== 2 || key.length !== 6)) throw Error('Invalid transparency key')
  const sampleBytes = depth / 8, stride = channels * sampleBytes
  const passes = interlace
    ? [[0,0,8,8], [4,0,8,8], [0,4,4,8], [2,0,4,4], [0,2,2,4], [1,0,2,2], [0,1,1,2]]
    : [[0,0,1,1]]
  const raw = inflateSync(Buffer.concat(parts), { maxOutputLength: h * (w * stride + 7) })
  const out = raster(w, h)
  let cursor = 0
  for (const [x0, y0, dx, dy] of passes) {
    if (x0 >= w || y0 >= h) continue
    const rowBytes = Math.ceil((w - x0) / dx) * stride
    let previous = Buffer.alloc(rowBytes)
    for (let y = y0; y < h; y += dy) {
      const filter = raw[cursor++]
      if (filter > 4 || cursor + rowBytes > raw.length) throw Error('Invalid PNG scanline')
      const row = raw.subarray(cursor, cursor + rowBytes)
      cursor += rowBytes
      for (let i = 0; i < rowBytes; i++) {
        const left = i >= stride ? row[i - stride] : 0
        const up = previous[i]
        const corner = i >= stride ? previous[i - stride] : 0
        let prediction = 0
        if (filter === 1) prediction = left
        if (filter === 2) prediction = up
        if (filter === 3) prediction = (left + up) >>> 1
        if (filter === 4) prediction = paeth(left, up, corner)
        row[i] += prediction
      }
      for (let x = x0, i = 0; x < w; x += dx, i += stride) {
        const dst = (y * w + x) * 4
        let transparent = Boolean(key)
        for (let c = 0; c < channels; c++) {
          const k = i + c * sampleBytes
          out.data[dst + c] = row[k]
          if (transparent && key.readUInt16BE(c * 2) !== (depth === 8 ? row[k] : row.readUInt16BE(k)))
            transparent = false
        }
        if (channels === 3) out.data[dst + 3] = transparent ? 0 : 255
      }
      previous = row
    }
  }
  if (cursor !== raw.length) throw Error('Unexpected PNG scanline length')
  return out
}

function chunk(type, body) {
  const out = Buffer.alloc(body.length + 12)
  out.writeUInt32BE(body.length)
  out.write(type, 4)
  body.copy(out, 8)
  out.writeUInt32BE(crc32(out.subarray(4, -4)), out.length - 4)
  return out
}

function save(file, { w, h, data }) {
  const header = Buffer.alloc(13)
  header.writeUInt32BE(w)
  header.writeUInt32BE(h, 4)
  header.set([8, 6], 8)
  const rowBytes = w * 4, raw = Buffer.alloc(h * (rowBytes + 1))
  for (let y = 0; y < h; y++)
    data.copy(raw, y * (rowBytes + 1) + 1, y * rowBytes, (y + 1) * rowBytes)
  const png = Buffer.concat([signature, chunk('IHDR', header),
    chunk('IDAT', deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0))])
  mkdirSync(dirname(file), { recursive: true })
  writeFileSync(file, png)
}

function colorGap(data, i, j) {
  return Math.max(...[0, 1, 2].map(c => Math.abs(data[i + c] - data[j + c])))
}

// Use a fixed background reference so a gradient on the subject cannot draw
// the flood progressively further from the background colour.
function removeBackdrop({ w, h, data }, queue) {
  const count = w * h
  const corners = [0, w - 1, count - w, count - 1]
  const groups = corners.map(i => corners.filter(j => colorGap(data, 4*i, 4*j) <= 24))
  const group = groups.reduce((a, b) => a.length >= b.length ? a : b)
  if (group.length < 2) throw Error('No consistent corner background; use a transparent PNG')
  let head = 0, tail = 0
  function visit(i) {
    const k = 4 * i
    if (!data[k + 3] || !group.some(j => colorGap(data, k, 4*j) <= 24)) return
    data[k + 3] = 0
    queue[tail++] = i
  }
  group.forEach(visit)
  while (head < tail) {
    const i = queue[head++], x = i % w
    if (x > 0) visit(i - 1)
    if (x + 1 < w) visit(i + 1)
    if (i >= w) visit(i - w)
    if (i + w < count) visit(i + w)
  }
}

function cutout(img) {
  const { w, h, data } = img, count = w * h
  const queue = new Uint32Array(count)
  let hasTransparency = false
  for (let k = 3; k < data.length; k += 4) {
    data[k] = data[k] >= 128 ? 255 : 0
    if (!data[k]) hasTransparency = true
  }
  if (!hasTransparency) removeBackdrop(img, queue)
  // Reject tiny disconnected source specks before measuring the bounds.
  // Eight-way connectivity keeps diagonal strokes, slips and detached glints.
  const seen = new Uint8Array(count)
  const noiseArea = Math.max(1, Math.floor(count / 65536))
  let xMin = w, xMax = -1, yMin = h, yMax = -1
  for (let start = 0; start < count; start++) {
    if (seen[start] || !data[start * 4 + 3]) continue
    let head = 0, tail = 1
    queue[0] = start
    seen[start] = 1
    while (head < tail) {
      const i = queue[head++], x = i % w, y = Math.floor(i / w)
      for (let ny = Math.max(0, y - 1); ny <= Math.min(h - 1, y + 1); ny++) {
        for (let nx = Math.max(0, x - 1); nx <= Math.min(w - 1, x + 1); nx++) {
          const n = ny * w + nx
          if (seen[n] || !data[n * 4 + 3]) continue
          seen[n] = 1
          queue[tail++] = n
        }
      }
    }
    for (let j = 0; j < tail; j++) {
      const i = queue[j]
      if (tail <= noiseArea) { data[i * 4 + 3] = 0; continue }
      const x = i % w, y = Math.floor(i / w)
      xMin = Math.min(xMin, x); xMax = Math.max(xMax, x)
      yMin = Math.min(yMin, y); yMax = Math.max(yMax, y)
    }
  }
  if (xMax < xMin) throw Error('No visible subject after background removal')
  return { x: xMin, y: yMin, w: xMax - xMin + 1, h: yMax - yMin + 1 }
}

function nearestColor(data, k, colors = palette) {
  let best = colors[0], distance = Infinity
  for (const color of colors) {
    const d = 2*(color[0]-data[k])**2 + 3*(color[1]-data[k+1])**2 + (color[2]-data[k+2])**2
    if (d < distance) { best = color; distance = d }
  }
  return best
}

function sample(i, srcSize, dstSize) {
  return Math.floor((i + 0.5) * srcSize / dstSize)
}

function banner(img) {
  const out = raster(960, 72)
  // One source-to-output scale on both axes defines an exact 40:3 crop,
  // even when the centred source rectangle has fractional edges.
  const scale = Math.min(img.w / out.w, img.h / out.h)
  const left = (img.w - out.w * scale) / 2
  const top = (img.h - out.h * scale) / 2
  for (let y = 0; y < out.h; y++) {
    const sy = Math.floor(top + (y + 0.5) * scale)
    for (let x = 0; x < out.w; x++) {
      const sx = Math.floor(left + (x + 0.5) * scale)
      const k = (sy * img.w + sx) * 4
      // Flatten RGBA against the outline tone before palette matching.
      const alpha = img.data[k + 3] / 255
      const color = alpha === 1 ? nearestColor(img.data, k, bannerPalette)
        : nearestColor(palette[0].map((bg, c) => bg + alpha * (img.data[k + c] - bg)), 0, bannerPalette)
      out.data.set(color, (y * out.w + x) * 4)
    }
  }
  return out
}

// Nearest-neighbour placement. Sheet inputs and sprites have binary alpha.
function blit(dst, src, left, top, w, h) {
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const k = (sample(y, src.h, h) * src.w + sample(x, src.w, w)) * 4
      if (src.data[k + 3]) src.data.copy(dst.data, ((top+y)*dst.w + left+x)*4, k, k+4)
    }
  }
}

function sprite(img) {
  const box = cutout(img)
  const grid = raster(128, 128), scale = 92 / Math.max(box.w, box.h)
  const w = Math.max(1, Math.round(box.w * scale)), h = Math.max(1, Math.round(box.h * scale))
  const left = Math.floor((grid.w-w)/2), top = Math.floor((grid.h-h)/2)
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const k = ((box.y + sample(y, box.h, h))*img.w + box.x + sample(x, box.w, w))*4
      if (img.data[k+3]) grid.data.set(nearestColor(img.data, k), ((top+y)*grid.w+left+x)*4)
    }
  }
  const outlined = { ...grid, data: Buffer.from(grid.data) }
  // Two hard pixels at 128 become one at inventory size. Four-way dilation
  // twice keeps stepped corners on the rays and the envelope lip.
  const row = grid.w
  const offsets = [-2, -1, 1, 2, -2*row, 2*row, -row-1, -row, -row+1, row-1, row, row+1]
  for (let i = 0; i < grid.w * grid.h; i++) {
    if (!grid.data[i*4+3]) continue
    for (const offset of offsets) {
      const n = i + offset
      if (!grid.data[n*4+3]) outlined.data.set(palette[0], n*4)
    }
  }
  return outlined
}

function sheet(images) {
  const result = raster(3 * 272 + 8, 360)
  const panel = Buffer.from([15, 24, 20, 255])
  const gold = Buffer.from([120, 94, 53, 255])
  result.data.fill(panel)
  function frame(x, y, size) {
    for (let i = -1; i <= size; i++) {
      for (const [px, py] of [[x+i,y-1], [x+i,y+size], [x-1,y+i], [x+size,y+i]])
        result.data.set(gold, (py*result.w + px)*4)
    }
  }
  images.forEach((img, i) => {
    if (img.w !== 128 || img.h !== 128) throw Error('Sheet requires three 128×128 finished sprites')
    const x = 12 + i * 272
    for (const [left, top, size] of [[x,12,256], [x+96,282,64]]) {
      frame(left, top, size)
      blit(result, img, left, top, size, size)
    }
  })
  return result
}

const args = process.argv.slice(2)
try {
  if (args[0] === '--sheet' && args.length === 5)
    save(args[1], sheet(args.slice(2).map(decode)))
  else if (args[0] === '--banner' && args.length === 3)
    save(args[2], banner(decode(args[1])))
  else if (args.length === 2 && !['--banner', '--sheet'].includes(args[0]))
    save(args[1], sprite(decode(args[0])))
  else throw Error('Usage: pixelize.mjs input.png output.png | --banner input.png output.png | --sheet out.png img1 img2 img3')
} catch (error) {
  console.error(error.message)
  process.exitCode = 1
}
