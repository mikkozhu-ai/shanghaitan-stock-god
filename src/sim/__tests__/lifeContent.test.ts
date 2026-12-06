import { expect,it } from 'vitest'
import { roster } from '../../content/roster'
import { bondStories } from '../../content/bonds'
import { commissionTemplates } from '../../content/commissions'
import { hardshipSets } from '../../content/hardships'
import { personalJobs } from '../../content/personalJobs'
it('三十六位人物的来信、委托与职业难关齐全',()=>{
  expect(bondStories).toHaveLength(144)
  expect(personalJobs).toHaveLength(26)
  expect(hardshipSets).toHaveLength(8)
  for(const n of roster) {
    const stories=bondStories.filter(s=>s.npcId===n.id)
    expect(stories.map(s=>s.level)).toEqual([2,3,4,5])
    expect(commissionTemplates.some(t=>t.npcId===n.id)).toBe(true)
    expect(hardshipSets.filter(t=>t.ids.includes(n.id))).toHaveLength(1)
    for(const s of stories) {
      expect(s.body.length).toBeLessThanOrEqual(70)
      expect(s.choices).toHaveLength(2)
      for(const c of s.choices) {
        expect(c.label.split('（')[0].length).toBeLessThanOrEqual(12)
        expect(c.note.length).toBeLessThanOrEqual(30)
      }
    }
  }
})
