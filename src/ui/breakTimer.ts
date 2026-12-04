// 返回暂停时剩余的毫秒数，反复打开弹窗也能保留未走满的一秒。
export function startBreakTimer(milliseconds: number, show: (seconds: number) => void, open: () => void) {
  const deadline = performance.now() + milliseconds
  let timer: ReturnType<typeof setTimeout>
  function update() {
    const left = deadline - performance.now()
    if (left <= 0) { open(); return }
    show(Math.ceil(left / 1000))
    timer = setTimeout(update, left % 1000 || 1000)
  }
  update()
  return () => {
    clearTimeout(timer)
    return Math.max(0, deadline - performance.now())
  }
}
