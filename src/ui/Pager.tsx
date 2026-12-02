export function Pager({page,count,size,go}:{page:number;count:number;size:number;go:(page:number)=>void}) {
  const total = Math.ceil(count/size)
  return total>1 ? <nav className="pager" aria-label="分页"><button aria-label="上一页" disabled={!page} onClick={() => go(page-1)}>◀</button>
    <span>{page+1} / {total}</span><button aria-label="下一页" disabled={page+1>=total} onClick={() => go(page+1)}>▶</button></nav> : null
}
