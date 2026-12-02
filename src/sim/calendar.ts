export const DAYS_PER_WEEK = 5
export const BARS_PER_DAY = 16
export const TICKS = DAYS_PER_WEEK * BARS_PER_DAY
export const HISTORY_LIMIT = 48
export function dateAt(week: number) {
  const absolute = 2008 * 12 + 10 + Math.floor(week / 4)
  return { year: Math.floor(absolute / 12), month: absolute % 12 + 1, w: week % 4 + 1 }
}

const weekdays = '一二三四五'
const pad = (value: number) => String(value).padStart(2, '0')

// 每个自然月取前 20 个工作日，每五个交易日组成一个模拟周。UTC 日期不受设备时区影响。
export function calendarAt(week: number, tick: number, closed = false) {
  const { year, month, w } = dateAt(week)
  const ordinal = (w - 1) * DAYS_PER_WEEK + Math.floor(tick / BARS_PER_DAY)
  const first = new Date(Date.UTC(year, month - 1, 1))
  const startDay = first.getUTCDay()
  const firstBusinessDay = startDay === 6 ? 3 : startDay === 0 ? 2 : 1
  first.setUTCDate(firstBusinessDay)
  const weekends = Math.floor((first.getUTCDay() - 1 + ordinal) / DAYS_PER_WEEK)
  first.setUTCDate(firstBusinessDay + ordinal + weekends * 2)
  const weekday = first.getUTCDay() - 1
  const bar = tick % BARS_PER_DAY
  const minutes = closed ? 900 : bar < 8 ? 570 + bar * 15 : 780 + (bar - 8) * 15
  return first.getUTCFullYear() + '.' + pad(first.getUTCMonth() + 1) + '.' + pad(first.getUTCDate()) +
    ' 周' + weekdays[weekday] + ' ' + pad(Math.floor(minutes / 60)) + ':' + pad(minutes % 60)
}
