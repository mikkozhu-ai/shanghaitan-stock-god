import { cards, type ItemId } from './cards'

// 全部 72 张行动卡 128×128 透明像素立绘已生成并入库 public/art/items/<id>.png。
export const READY_ITEM_ART: ReadonlySet<ItemId> = new Set<ItemId>(cards.map(c => c.id))
