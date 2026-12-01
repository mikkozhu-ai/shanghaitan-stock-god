export function ToastLayer({ text }: { text: string }) {
  return <div className="toast" role="status" aria-live="polite">{text && <span>{text}</span>}</div>
}
