export type StockId = '600601' | '600602' | '600603' | '600604' | '600605' | '600606'
export type ContactId = 'uncle' | 'li' | 'qiang' | 'kid'
export type Flow = '吸筹' | '拉升' | '派发'
export type Catalyst = { stock: StockId; pct: number }
export type Intel = {
  day: number; source: string; text: string; stock?: StockId; badge?: string; direction?: number
}
export type Stock = { price: number; change: number; history: number[]; flow: Flow }
export type Position = { shares: number; basis: number }
export type Lottery = { day: number; tickets: number; wins: number; payout: number }
export type EndingId = 'legend' | 'tycoon' | 'elite' | 'steady' | 'rookie' | 'bust'
export type AchievementId = 'profit' | 'red' | 'lottery' | 'leverage' | 'debtfree' | 'social' | 'daily' | 'legend'
export type Result = {
  id: string; day: number; ending: EndingId; equity: number; trades: number;
  sales: number; wins: number; bestDay: number; reputation: number; curve: number[];
}
export type Game = {
  id: string; rng: number; intelRng: number; day: number; cash: number; debt: number;
  stocks: Record<StockId, Stock>; positions: Partial<Record<StockId, Position>>;
  mood: number; pendingCatalysts: Catalyst[]; newsRead: boolean; exceptional: boolean;
  points: number; contacts: Record<ContactId, number>; intel: Intel[]; reputation: number;
  tickets: number; boosted: boolean; lottery: Lottery | null; lifetimeWins: number;
  nextEvent: number; eventDeck: string[]; event: string | null; eventResult: string | null;
  receivables: { day: number; amount: number }[];
  trades: number; sales: number; wins: number; realized: number; usedLeverage: boolean;
  curve: number[]; bestDay: number; achievements: AchievementId[]; result: Result | null;
}
export type Action =
  | { type: 'trade'; stock: StockId; side: 'buy' | 'sell'; lots: number }
  | { type: 'liquidate' }
  | { type: 'borrow' | 'repay' | 'subscribe'; amount: number }
  | { type: 'visit'; contact: ContactId; queue?: boolean }
  | { type: 'choose'; choice: number }
  | { type: 'advance' | 'read' | 'dismissLottery' | 'dismissEventResult' }
export type Outcome = { game: Game; message?: string; sound?: 'buy' | 'sell' | 'bell' | 'paper' | 'win' | 'alarm' }
