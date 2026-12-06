import { PixelIcon } from './Visuals'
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
  return <dialog ref={ref} className={drawer ? 'sheet px-frame drawer' : 'sheet px-frame'} aria-label={title}
    onKeyDown={e => { if (e.key === 'Escape') e.stopPropagation() }}
    onCancel={e => { e.preventDefault(); close?.() }}>
    <header className="sheet-head"><h2>{title}</h2>{close && <button onClick={close} aria-label="关闭"><PixelIcon name="close"/></button>}</header>
    <div className="sheet-body">{children}</div>
  </dialog>
}
