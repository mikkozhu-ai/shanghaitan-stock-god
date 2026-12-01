import type { StockId } from '../types/game'

export const stocks = [
  { id: '600601', name: '申华真空', sector: '电子科技', intro: '老牌电子厂改制挂牌，题材一热就冲在最前面。', initial: 18.5, volatility: .030, bias: 1.15, history: [16.7,17.2,17.1,17.8,17.5,18.2,18.0,18.8,18.1,18.5] },
  { id: '600602', name: '豫园金店', sector: '消费商贸', intro: '城隍庙边的老字号，金柜前的人潮就是景气。', initial: 24, volatility: .018, bias: .6, history: [22.8,23.1,22.9,23.5,23.6,23.4,23.8,24.1,23.7,24] },
  { id: '600603', name: '浦东基建', sector: '浦东开发', intro: '隔江望过去，打桩机一响，营业部就有人抬头。', initial: 14.2, volatility: .025, bias: 1.08, history: [12.3,12.7,13.1,12.9,13.5,13.4,13.9,13.5,14.5,14.2] },
  { id: '600604', name: '黄浦纺织', sector: '轻工外贸', intro: '码头的装船单和纱厂的夜班灯，都是行家的线索。', initial: 10.8, volatility: .026, bias: .85, history: [12.1,11.5,11.7,11.2,10.9,11.4,10.6,11.1,10.4,10.8] },
  { id: '600605', name: '外滩洋行', sector: '金融地产', intro: '外滩最难猜的一块招牌，大户室里常有人盯着这块牌子。', initial: 32.6, volatility: .035, bias: 1.25, history: [35.0,34.6,35.2,33.7,34.3,32.9,33.6,32.4,33.2,32.6] },
  { id: '600606', name: '申江制药', sector: '医药防御', intro: '医院订单撑住底气，市况转冷时有人把筹码挪进来。', initial: 21.4, volatility: .015, bias: -.35, history: [20.8,21,21.2,20.9,21.3,21.5,21.1,21.7,21.6,21.4] },
] as const
export const stockById = Object.fromEntries(stocks.map(stock => [stock.id, stock])) as Record<StockId, typeof stocks[number]>
