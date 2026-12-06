import { venueById, type DistrictId } from '../content/places'
import { progressCommissions, checkAchievements } from './bonds'
import { maybeTriggerCityEvent } from './cityEvents'
import { readings } from '../content/fieldNotes'
import { assetById, clock, report, type Game, type OutingLines } from './model'
import { noteDeparture } from './outingClock'

export function finishOuting(g: Game, districtId: DistrictId, venueId: string, result: string | OutingLines) {
  noteDeparture(g)
  g.venueLog.strollCount++
  if (g.districtVisits) g.districtVisits[districtId]++
  if (venueById[venueId] && !g.visitedVenues?.includes(venueId)) (g.visitedVenues ??= []).push(venueId)
  progressCommissions(g, { type: 'stroll', districtId, isWeekend: g.phase === 'weekend' })
  checkAchievements(g)
  const event = maybeTriggerCityEvent(g,districtId,venueId)
  const lines = typeof result === 'string' ? undefined : result
  const summary = typeof result === 'string' ? result : [result.title, '精力 ' + result.energy, '现金 ' + result.cash,
    result.experience, result.people, ...(result.notes ?? []), ...(result.field ? [assetById[result.field.assetId].name,
      result.field.scene, readings[result.field.reading]] : [])].filter(Boolean).join(' · ')
  report(g,summary)
  g.lastStroll = { id: g.noticeId, at: clock(g), districtId, venueId, summary, lines, cityEventTriggered: !!event }
}
