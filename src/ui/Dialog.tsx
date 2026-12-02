import { useEffect, useRef, type ReactNode } from 'react'
export function Dialog({ title, close, children, drawer = false }: {
  title: string; close?: () => void; children: ReactNode; drawer?: boolean
}) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const el = ref.current!
    el.showModal()
    return () => el.close()
  }, [])
  return <dialog ref={ref} className={drawer ? 'sheet drawer' : 'sheet'} aria-label={title}
    onCancel={e => { e.preventDefault(); close?.() }}>
    <header className="sheet-head"><h2>{title}</h2>{close && <button onClick={close} aria-label="关闭">关闭 ×</button>}</header>
    <div className="sheet-body">{children}</div>
  </dialog>
}
