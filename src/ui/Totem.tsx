import type { ItemId } from '../content/cards'

// 24×24 像素版画。主图标表达用途，右下角的小印区分同类权益。
const motifs = {
  ticket:'M2 5h20v4h-2v6h2v4H2v-4h2V9H2z M7 8v2h9V8zm0 5v2h6v-2z',
  report:'M4 2h13v3h3v17H4z M7 6v2h7V6zm0 5v2h10v-2zm0 5v2h7v-2z',
  cup:'M3 9h14v1h4v2h1v4h-2v2h-4v2H5v-2H3z M17 12v4h2v-1h1v-3z M6 2h2v4H6zm5 1h2v4h-2z M2 21h18v1H2z',
  chip:'M7 2h10v2h3v3h2v10h-2v3h-3v2H7v-2H4v-3H2V7h2V4h3z M8 6v2H6v8h2v2h8v-2h2V8h-2V6z M10 9h4v2h2v2h-2v2h-4v-2H8v-2h2z',
  lens:'M6 2h8v2h3v3h2v7h-3v3h-2v1H7v-2H4v-3H2V7h2V4h2z M7 6v2H6v5h2v2h5v-2h2V8h-2V6z M16 16h3v2h2v2h2v3h-4v-2h-2v-2h-1z',
  ledger:'M3 3h17v18H5v-2H3z M7 5v12h2V5zm5 2v2h6V7zm0 5v2h5v-2z',
  radar:'M9 2h6v2h4v2h2v4h1v5h-2v4h-4v2H8v-2H4v-4H2V9h2V6h3V4h2z M9 6v2H6v7h2v2h8v-2h2V8h-3V6z M11 11h3V9h2V7h2v4h-2v2h-2v2h-3z',
  bars:'M2 20h20v2H2z M4 12h4v6H4zm6-5h4v11h-4zm6-5h4v16h-4z',
  wind:'M2 6h12V4h3v2h2v3h-2v2H6V9h9V8H2z M3 13h16v2h3v3h-2v2h-4v-2h3v-2H3z',
  cash:'M2 5h20v14H2z M4 8v8h16V8z M11 9h3v1h2v4h-2v1h-3v-1H9v-4h2z',
  letter:'M2 5h20v15H2z M4 7l8 7 8-7h-3l-5 4-5-4zm1 10h14l-4-3-3 2-3-2z',
  eye:'M2 10h2V8h3V6h10v2h3v2h2v4h-2v2h-3v2H7v-2H4v-2H2z M6 10v4h3v2h6v-2h3v-4h-3V8H9v2z M10 10h4v4h-4z',
  shield:'M3 3h18v11h-2v3h-3v2h-2v2h-4v-2H8v-2H5v-3H3z M6 6v7h2v3h3v2h2v-2h3v-3h2V6z',
  flame:'M10 2h3v3h2v3h2v3h2V9h2v7h-2v3h-3v2H8v-2H5v-3H3v-5h2V8h2v4h2V7h2z M10 17v2h4v-2h2v-3h-2v-2h-1v3h-3z',
  down:'M3 3h4v3h3v3h3v2h3v3h2V8h3v12H9v-3h6v-2h-3v-3H9v-2H6V7H3z',
  gem:'M6 4h12v2h3v3h2v2l-10 11h-2L1 11V9h2V6h3z M5 9h5l2-3H7z M14 9h5l-2-3h-4z M6 12l5 6-2-6zm6 5 3-5h-4z',
  lock:'M6 9V5h2V3h8v2h2v4h3v12H3V9z M9 9h6V6H9z M11 13v5h2v-5z',
  home:'M1 11h3V8h3V5h3V2h4v3h3v3h3v3h3v2h-4v8H5v-8H1z M10 21h4v-7h-4z',
  reverse:'M2 6h12V2l7 6-7 6v-4H2z M22 18H10v4l-7-6 7-6v4h12z',
  clock:'M8 2h8v2h4v4h2v8h-2v4h-4v2H8v-2H4v-4H2V8h2V4h4z M8 5v2H6v10h2v2h8v-2h2V7h-2V5z M11 7h2v5h4v2h-6z',
  flag:'M4 2h2v2h15v3h-2v3h2v3H7v8h3v1H2v-1h2z',
  bank:'M2 8l10-6 10 6v2H2z M4 12h3v6H4zm6 0h4v6h-4zm7 0h3v6h-3z M2 20h20v2H2z',
  seal:'M9 2h6v2h2v5h-2v4h5v3H4v-3h5V9H7V4h2z M3 18h18v4H3z',
  oil:'M10 2h3v3h2v4h2v3h2v5h-2v3h-3v2H9v-2H6v-3H4v-5h2V9h2V5h2z M7 14v3h2v2h3v-2H9v-3z',
  wafer:'M6 5h12v2h2v11H6z M8 8v7h8V8z M4 2h2v3H4zm5 0h2v3H9zm5 0h2v3h-2z M4 19h2v3H4zm5 0h2v3H9zm5 0h2v3h-2z M1 8h4v2H1zm0 5h4v2H1zm19-5h3v2h-3zm0 5h3v2h-3z',
  ship:'M2 14h20l-4 6H7z M5 9h6v4H5zm8-2h5v6h-5z M14 3h2v3h-2z M2 21h5v1H2zm8 0h5v1h-5zm8 0h4v1h-4z',
  vial:'M8 2h8v3h-2v6l6 8v3H4v-3l6-8V5H8z M11 6v6l-3 5h8l-3-5V6z',
}
const seals = {plus:'M3 0h2v3h3v2H5v3H3V5H0V3h3z',star:'M3 0h2v2h2v2h1v1H6v2H5v1H3V6H1V4H0V3h2V2h1z',
  cut:'M0 6h2V4h2V2h2V0h2v2H6v2H4v2H2v2H0z',two:'M0 1h2v6H0zm4 0h2v6H4z',three:'M0 1h1v6H0zm3 0h1v6H3zm3 0h1v6H6z'}
const designs:Record<ItemId,[keyof typeof motifs,(keyof typeof seals)?]> = {
  fee:['ticket'],brief:['report'],coffee:['cup'],chip:['chip'],credit:['lens'],frugal:['ledger'],radar:['radar'],borrow:['ticket','cut'],
  probe:['bars'],chill:['wind'],rebate:['cash'],intro:['letter'],notes:['ledger','plus'],eye:['eye'],clo:['radar','cut'],
  double:['bars','two'],put:['shield','cut'],ignite:['flame'],snipe:['down'],artDiscount:['gem','cut'],discount:['cash','cut'],floor:['lock'],
  down:['home','cut'],reverse:['reverse'],coupon:['bank','plus'],letter:['letter','star'],luck:['chip','star'],cycle:['clock','star'],
  triple:['bars','three'],shield:['shield'],rally:['flame','plus'],dividend:['cash','plus'],takeover:['flag'],half:['ticket','two'],
  rewind:['clock'],fortune:['seal','star'],familyCheque:['cash','star'],blockDesk:['flag','star'],shortList:['down','star'],
  policyMemo:['report','star'],authenticSeal:['seal'],creditLine:['shield','plus'],earningsCall:['report','plus'],
  auctionHome:['home'],oilDesk:['oil'],privateDeposit:['bank'],waferOrder:['wafer'],cardExhibit:['gem'],distressedDebt:['bank','cut'],
  cloAudit:['lens','plus'],channelCheck:['cup','star'],freightBook:['ship'],fabSchedule:['wafer','plus'],trialReadout:['vial'],
}
export function Totem({id}:{id:ItemId}) {
  const [motif,seal]=designs[id]
  return <svg className="totem" aria-hidden="true" viewBox="0 0 28 28" shapeRendering="crispEdges">
    <path transform="translate(1 1)" d={motifs[motif]} fill="currentColor" fillRule="evenodd"/>
    {seal&&<g transform="translate(18 18)"><rect x="-1" y="-1" width="10" height="10" fill="#162019"/><path d={seals[seal]} fill="currentColor"/></g>}
  </svg>
}
