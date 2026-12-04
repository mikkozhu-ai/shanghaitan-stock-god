export type EmptyKind = 'intel' | 'mail' | 'poker' | 'wallet' | 'meeting'

function EmptyArt({ kind }: { kind: EmptyKind }) {
  if (kind === 'mail') {
    return (
      <svg className="empty-art" viewBox="0 0 48 48" aria-hidden="true" shapeRendering="crispEdges">
        <rect x="6" y="14" width="36" height="24" fill="currentColor" opacity=".14" />
        <path d="M6 14h36v24H6zM9 17v18h30V17z" fill="currentColor" fillRule="evenodd" />
        <path d="M9 17l15 11 15-11v3L24 31 9 20z" fill="currentColor" />
        <rect x="30" y="9" width="10" height="4" fill="#C44432" />
      </svg>
    )
  }
  if (kind === 'poker') {
    return (
      <svg className="empty-art" viewBox="0 0 48 48" aria-hidden="true" shapeRendering="crispEdges">
        <rect x="8" y="10" width="22" height="30" fill="currentColor" opacity=".15" />
        <path d="M8 10h22v30H8zM11 13v24h16V13z" fill="currentColor" fillRule="evenodd" />
        <path d="M22 8h18v28H22zM25 11v22h12V11z" fill="currentColor" fillRule="evenodd" opacity=".8" />
        <rect x="29" y="19" width="4" height="6" fill="#D4AE62" />
      </svg>
    )
  }
  if (kind === 'wallet') {
    return (
      <svg className="empty-art" viewBox="0 0 48 48" aria-hidden="true" shapeRendering="crispEdges">
        <rect x="6" y="14" width="36" height="24" fill="currentColor" opacity=".14" />
        <path d="M6 14h36v24H6zM9 17v18h30V17z" fill="currentColor" fillRule="evenodd" />
        <rect x="28" y="22" width="14" height="8" fill="currentColor" opacity=".45" />
        <rect x="31" y="25" width="3" height="3" fill="#D4AE62" />
      </svg>
    )
  }
  if (kind === 'meeting') {
    return (
      <svg className="empty-art" viewBox="0 0 48 48" aria-hidden="true" shapeRendering="crispEdges">
        <rect x="10" y="22" width="28" height="14" fill="currentColor" opacity=".15" />
        <path d="M12 22h20v12a4 4 0 0 1-4 4H16a4 4 0 0 1-4-4zM32 24h6v6h-6zM10 38h24v3H10z" fill="currentColor" />
        <rect x="17" y="12" width="3" height="7" fill="#D4AE62" opacity=".7" />
        <rect x="24" y="10" width="3" height="9" fill="#D4AE62" opacity=".7" />
      </svg>
    )
  }
  return (
    <svg className="empty-art" viewBox="0 0 48 48" aria-hidden="true" shapeRendering="crispEdges">
      <rect x="8" y="8" width="32" height="32" fill="currentColor" opacity=".12" />
      <path d="M18 14a8 8 0 1 1 0 16 8 8 0 0 1 0-16zm0 3a5 5 0 1 0 0 10 5 5 0 0 0 0-10z" fill="currentColor" fillRule="evenodd" />
      <path d="M25 26h4v4h4v4h4v4h-4v-4h-4v-4h-4z" fill="#B87D4B" />
    </svg>
  )
}

export function Empty({ text, action, go, kind = 'intel' }: { text: string; action?: string; go?: () => void; kind?: EmptyKind }) {
  return (
    <div className="empty">
      <EmptyArt kind={kind} />
      <p>{text}</p>
      {go && <button type="button" className="px-raised" onClick={go}>{action}</button>}
    </div>
  )
}
