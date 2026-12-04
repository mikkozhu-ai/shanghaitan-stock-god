export function FloatText({children}:{children:string}) {
  return <span aria-hidden="true" className={'float-text'+(children.startsWith('-')?' expense':'')}>{children}</span>
}
