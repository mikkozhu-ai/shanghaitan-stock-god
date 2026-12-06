import type { BondChoice, BondStory } from '../bonds'
type Reward = 'ability' | 'charm' | 'vitality' | 'favor' | 'reputation' | 'cashDelta'
export function choice(label:string, note:string, reward:Reward, amount:number): BondChoice {
  if (reward === 'ability' || reward === 'charm' || reward === 'vitality') return { id:label,label,note,stat:reward,statXp:amount }
  return { id:label,label,note,[reward]:amount }
}
export function story(npcId:string, level:BondStory['level'], title:string, body:string, a:BondChoice,b:BondChoice):BondStory {
  return { npcId,level,title,body,choices:[a,b] }
}
