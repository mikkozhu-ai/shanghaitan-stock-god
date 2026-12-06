export const socialRules = {
  strength: [.4, .55, .7, .85, 1], levels: ['认识', '熟人', '朋友', '自己人', '生死之交'],
  issueChance: { empty: .22, active: .12 },
  contactsForRecovery: 12, visits: 3, capBonus: 1, initialBonus: 1,
  crewWeeks: 2, otherWeeks: 6, collectionWeeks: 4, changeEnergy: 2,
  intelCost: 1, mealGain: 1, commissionGain: 2, introductionCost: 2, cardCost: 3, cardWeeks: 12,
  meal: { normal: 300, blue: 800, purple: 2500, gold: 8000, red: 20000 },
  commission: { normal: 2000, blue: 5000, purple: 10000, gold: 20000, red: 30000 },
  hardship: { normal: 20000, blue: 50000, purple: 200000, gold: 800000, red: 3000000 },
  profitSignals: 3, hardshipWait: 156, marketWeeks: 4, drop: .12, weeklyChance: .04, halfWait: 16, declineWait: 24,
  repaymentWeeks: 10, repayChance: .8, goodReturn: 1.1, poorReturn: .5,
} as const

// 金额为元，比例为小数。来信类以符合原赛历的每次机会为基数。
export const passiveValues = {
  familyCredit: .35, rentalBonus: .15, capitalTable: .25, shortDesk: .5, shortProfit: .08,
  macroWatch: 1, auction: .5, auctionRise: .15, underwriter: .18, foreignDesk: .4,
  developer: .05, commodityMargin: .15, deposit: .002, techDesk: .06, exhibit: .002,
  riskIcons: 1, cloCoupon: .08, consumerDesk: .3, shippingWatch: 1, chipWatch: 1,
  medicalCover: .1, cloudWatch: 1, cryptoDesk: .5, landlord: .08, artDesk: .3,
  legalCover: .4, press: .25, stockFees: .15, restBonus: 1, fabWatch: .35, coffeeBreak: 1,
  freeRide: .2, budget: .06, cardPrice: .03, rentCut: 1000, bondFee: 1,
  portWatch: 1, auctionWatch: 1, swapFee: .2,
} as const
