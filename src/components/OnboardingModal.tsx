import { useState } from 'react'
import { Icon, Modal } from './ui'

const steps = [
  { icon: 'paper', title: '开盘先看报', text: '《申城证券早报》每天发布线索，下一次收盘后兑现。第一天不妨留意浦东基建。' },
  { icon: 'market', title: '十股也能开张', text: '点行情里的股票就能下单。1 手等于 10 股，单边手续费 0.2%，最低 ¥1。涨用红色，跌用绿色。' },
  { icon: 'bell', title: '钟一响，换一天', text: '每天有两点精力可跑黄河路。盘算好仓位就敲钟，30 次收盘后看你的净资产能上哪版头条。' },
] as const

export function OnboardingModal({ onDone, onPaper }: { onDone: () => void; onPaper: () => void }) {
  const [index, setIndex] = useState(0)
  const step = steps[index]
  return <Modal title="西康路入门" onClose={onDone} variant="tutorial">
    <div className="tutorial-emblem"><Icon name={step.icon} size={30} /></div>
    <small>西康路入门 · {index + 1}/{steps.length}</small>
    <h2>{step.title}</h2><p>{step.text}</p>
    <div className="tutorial-pips" aria-hidden="true">{steps.map((entry, i) => <i className={i === index ? 'lit' : ''} key={entry.title} />)}</div>
    <div className="split"><button className="outline" onClick={onDone}>跳过</button><button className="gold" onClick={() => index < steps.length - 1 ? setIndex(index + 1) : onPaper()}>{index < steps.length - 1 ? '下一步' : '打开早报'}</button></div>
  </Modal>
}
