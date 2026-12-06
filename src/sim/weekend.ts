import { districts, type DistrictId } from '../content/places'
import { sequence } from './rng'
const weatherLabels = ['微风晴夜', '江畔薄雾', '黄浦灯火', '梧桐晚风', '陆家嘴晴空', '梅雨初歇']
export function weekendHeaderFor(seed: number, week: number): { districtId: DistrictId; districtName: string; weather: string } {
  const rng = sequence((seed ^ Math.imul(week + 3, 0x85ebca6b)) >>> 0)
  const d = districts[Math.floor(rng.next() * districts.length)]
  const weather = weatherLabels[Math.floor(rng.next() * weatherLabels.length)]
  return { districtId: d.id, districtName: d.name, weather }
}
