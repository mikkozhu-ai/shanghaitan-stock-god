import { observationSample } from './observationSample'
import { circles } from '../../src/content/growth'
import { socialOrigins, socialSample } from './socialSample'

const median = (values: number[]) => [...values].sort((a, b) => a - b)[Math.floor(values.length / 2)]
console.log('打法 / 出身 / 种子 / 48–240周每周询问 / 首位Lv3、Lv4、Lv5周 / 240周班底强度 / 12周三项增量 / 48周最高 / 240周内首次满值 / 240周三项≥75、圈层、资产倍数（Infinity 表示观察期未达）')
let passed = true
for (const informed of [false,true]) for (const origin of socialOrigins) {
  const runs = [7, 19, 41].map(seed => {
    const r = socialSample(origin, seed, informed)
    console.log(informed ? '情报交易' : '全力社交', origin, seed, r.asks.toFixed(2),r.first3,r.first4,r.first5,r.strength.toFixed(3), r.gain12.join('/'), r.max48, Number.isFinite(r.first100) ? r.first100 : '240周内未达', r.all75, circles[r.circle].title, r.multiple.toFixed(4))
    console.log('外出', origin,seed,r.known12,r.known48,r.highTier,r.known240,r.departures.toFixed(3),r.hits+'/'+r.settled)
    return r
  })
  const gains = runs[0].gain12.map((_, i) => median(runs.map(r => r.gain12[i])))
  const max = median(runs.map(r => r.max48)), first = median(runs.map(r => r.first100))
  const all = median(runs.map(r => Number(r.all75))), circle = median(runs.map(r => r.circle))
  const ratio = median(runs.map(r => r.multiple))
  const pacing = (key: 'asks' | 'first3' | 'first4' | 'first5' | 'strength') => median(runs.map(r => r[key]))
  const first3 = pacing('first3'), first5 = pacing('first5'), strength = pacing('strength')
  const departures=median(runs.map(r=>r.departures)), accuracy=median(runs.map(r=>r.accuracy))
  const outingOk=departures>=3 && departures<=12 && (informed ? median(runs.map(r=>r.known240))>=10 && median(runs.map(r=>r.known240))<=26 && accuracy>=.55 && accuracy<=.9
    : median(runs.map(r=>r.known12))<=8 && median(runs.map(r=>r.known48))>=6 && median(runs.map(r=>r.known48))<=22 && runs.every(r=>r.known12<=10 && r.known48>=6 && r.known48<=22) && median(runs.map(r=>r.highTier))===0)
  const ok = outingOk && first3 >= 4 && first3 <= 20 && (informed ? pacing('first4') >= 20 && pacing('first4') <= 70 && first5 >= 130 && first5 <= 230 && strength >= .55 && strength <= .92 : pacing('asks') <= 8 && pacing('first4') === Infinity && gains.every(n => n <= 12) && max <= 80 && first >= 150 && !all && circle <= 1 && ratio <= 3)
  console.log(origin + ' 中位数',pacing('asks').toFixed(2),first3,pacing('first4'),first5,strength.toFixed(3), gains.join('/'), max, Number.isFinite(first) ? first : '240周内未达', !!all,
    circles[circle].title, ratio.toFixed(4), ok ? '通过' : '未达标')
  passed &&= ok
}
const reached: number[] = []
for (const origin of socialOrigins) for (const seed of [7,19,41]) {
  const r=socialSample(origin,seed,true,true)
  console.log('省着花',origin,seed,r.entryWeek,r.firstDinner,r.purpleWithin96,JSON.stringify(r.checkpoints))
  if (r.entryWeek <= 480) {
    reached.push(r.purpleWithin96)
    console.log('引荐诊断',origin,seed,JSON.stringify(r.blockers))
  }
}
const ordered = reached.sort((a,b)=>a-b)
const highMedian = (ordered[Math.floor((ordered.length-1)/2)] + ordered[Math.floor(ordered.length/2)]) / 2
console.log('进大户室后96周紫卡中位数', ordered.length, highMedian)
passed &&= highMedian >= 1
const accuracy = [0,50,100].map(ability => {
  const sample=observationSample(ability)
  console.log('能力对照',ability,sample.hits+'/'+sample.total,sample.rate.toFixed(4))
  return sample.rate
})
passed &&= accuracy[0]<accuracy[1] && accuracy[1]<accuracy[2]
if (!passed) process.exitCode = 1
