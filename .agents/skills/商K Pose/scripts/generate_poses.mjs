import fs from 'node:fs'
import path from 'node:path'
import { spawn } from 'node:child_process'
import { fileURLToPath } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const SKILL_DIR = path.resolve(__dirname, '..')
const RES_DIR = path.join(SKILL_DIR, 'resources')
const ROOT = path.resolve(SKILL_DIR, '..', '..', '..')
const OUT_DIR = path.join(ROOT, 'public', 'art', 'hostess_poses')
fs.mkdirSync(OUT_DIR, { recursive: true })

const ALL_POSES = [
  ['pose_01', 'side-profile standing pose with one arm raised gracefully overhead and one leg bent upward with heel tucked back, head turned toward viewer'],
  ['pose_02', 'front standing stretch pose with both arms raised straight up overhead clasped together and one leg crossed/bent gracefully in front'],
  ['pose_03', 'seated kneeling pose sitting back on her heels with hands raised lightly near collarbone/neckline, looking calmly at viewer'],
  ['pose_04', 'standing slight forward-leaning pose with both hands resting neatly on her thighs/knees, gazing directly at viewer with confident smile'],
  ['pose_05', 'kneeling lounge pose on hands and knees with arched back looking up toward viewer with charming confident smile (no bed, transparent ground)'],
  ['pose_06', 'playful reclining-on-back pose with both legs raised high in the air crossed elegantly at the ankles, head tilted toward viewer (no bed, transparent background)'],
  ['pose_07', 'side-three-quarter standing studio pose with one arm raised gracefully behind her head and the other hand resting lightly on her hip'],
  ['pose_08', 'lying playfully on her stomach propped up with chin resting lightly on one hand, legs bent upward behind her in heels (no floor/bed, transparent background)'],
  ['pose_09', 'standing contrapposto studio pose (matching the left figure pose) with hands lightly framing her waist/ribcage and head tilted softly toward viewer'],
  ['pose_10', 'seated hugging-knees pose with knees drawn up to chest, arms wrapped around shins/ankles with clasped hands, head tilted gently toward viewer (no bed, transparent ground)'],
]

const args = process.argv.slice(2)
let concurrency = 5
let include10 = false
let force = false
const charIds = []

for (const a of args) {
  if (a.startsWith('--concurrency=')) concurrency = Math.max(1, Math.min(8, Number(a.split('=')[1]) || 5))
  else if (a === '--include10') include10 = true
  else if (a === '--force') force = true
  else if (/^female_\d{2}$/.test(a)) charIds.push(a)
}

if (!charIds.length) {
  console.error('Usage: node generate_poses.mjs [--concurrency=5] [--include10] [--force] female_02 female_03 ...')
  process.exit(1)
}

const activePoses = include10 ? ALL_POSES : ALL_POSES.slice(0, 9)
const jobs = []
for (const charId of charIds) {
  const refAlt = path.join(ROOT, 'public', 'art', 'hostess_alt', `${charId}.png`)
  const refBase = path.join(ROOT, 'public', 'art', 'hostess', `${charId}.png`)
  const outfitRef = fs.existsSync(refAlt) ? refAlt : refBase
  if (!fs.existsSync(outfitRef)) {
    console.error(`Missing reference sprite for ${charId}: ${outfitRef}`)
    process.exit(1)
  }
  for (const [poseKey, poseDesc] of activePoses) {
    jobs.push({
      charId,
      poseKey,
      name: `${charId}_${poseKey}`,
      outfitRef,
      poseImg: path.join(RES_DIR, `${poseKey}.jpg`),
      poseDesc,
    })
  }
}

function buildPrompt(job) {
  return `Follow C:\\Users\\mikko\\.codex\\skills\\.system\\imagegen\\SKILL.md strictly using the built-in image_gen tool (NOT CLI fallback).
You are given TWO input images:
- Image 1 (${path.basename(job.outfitRef)}): CHARACTER IDENTITY, EXACT OUTFIT, ACCESSORIES, TATTOO, AND PIXEL ART STYLE REFERENCE. Keep EVERYTHING about her identity and outfit IDENTICAL to Image 1: exact same face features, hairstyle and hair color, skin tone, exact costume/dress/corset/stockings/heels/accessories/tiny tattoo from Image 1.
- Image 2 (${job.poseKey}.jpg): POSE & BODY ANGLE REFERENCE ONLY (${job.poseDesc}). DO NOT copy any clothing, swimsuit, lingerie, nudity, background, wall, bed, or watermark from Image 2!

Generate ONE full-body high-precision pixel-art sprite of the Image 1 character wearing Image 1's EXACT complete outfit in the exact pose of Image 2:
- Strictly keep her FULLY CLOTHED in Image 1's exact outfit (NO nudity, NO missing outfit pieces).
- Crisp 1px dark outline, clean 2-3 tone flat pixel shading matching Image 1 identically.
- Genuine transparent background (alpha channel = 0), NO props, NO bed, NO wall, NO text, NO watermark.
- Expression: charming, alluring, playful smile/gaze matching Image 1's personality.
Crop tight to alpha bounding box and resize with nearest-neighbor scaling onto an exact 998x1331 Format32bppArgb transparent canvas (centered cleanly with generous framing, alpha=0 corners) and save to public/art/hostess_poses/${job.name}.png. Print ONLY: OK ${job.name}`
}

function runOne(job) {
  return new Promise(resolve => {
    const outFile = path.join(OUT_DIR, `${job.name}.png`)
    if (!force && fs.existsSync(outFile) && fs.statSync(outFile).size > 20000) {
      console.log(`SKIP ${job.name} (already exists)`)
      return resolve({ name: job.name, ok: true, skipped: true })
    }
    const child = spawn(
      'cmd.exe',
      ['/c', 'C:\\Users\\mikko\\AppData\\Roaming\\npm\\codex.cmd', 'exec', '-m', 'gpt-6.2-astra', '-c', 'model_reasoning_effort="high"', '-s', 'workspace-write', '--ephemeral', '-i', job.outfitRef, '-i', job.poseImg, '-'],
      { cwd: ROOT, stdio: ['pipe', 'pipe', 'pipe'] },
    )
    let out = ''
    child.stdout.on('data', d => { out += d.toString() })
    child.stderr.on('data', d => { out += d.toString() })
    child.stdin.write(buildPrompt(job))
    child.stdin.end()

    child.on('close', code => {
      const exists = fs.existsSync(outFile) && fs.statSync(outFile).size > 15000
      if (exists) {
        console.log(`DONE ${job.name} (${Math.round(fs.statSync(outFile).size / 1024)} KB)`)
        resolve({ name: job.name, ok: true })
      } else {
        console.error(`FAIL ${job.name} (exit=${code}): ${out.slice(-260).replace(/\s+/g, ' ')}`)
        resolve({ name: job.name, ok: false })
      }
    })
  })
}

let cursor = 0
const failed = []

async function worker() {
  while (cursor < jobs.length) {
    const job = jobs[cursor++]
    let res = await runOne(job)
    if (!res.ok) {
      console.log(`RETRY ${job.name}...`)
      res = await runOne(job)
    }
    if (!res.ok) failed.push(job.name)
  }
}

console.log(`Starting ${jobs.length} pose jobs for [${charIds.join(', ')}] (concurrency=${concurrency})...`)
await Promise.all(Array.from({ length: concurrency }, () => worker()))
console.log(`FINISHED: totalJobs=${jobs.length}, failed=${failed.length ? failed.join(',') : 'NONE'}`)
if (failed.length) process.exit(1)
