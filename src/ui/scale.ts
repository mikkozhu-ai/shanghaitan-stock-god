/**
 * 整屏缩放：界面按 1280×720 逻辑画布设计，大屏按 0.5 步进整体放大
 * （1920×1080 → 1.5×，2560×1440 → 2×，4K → 3×），小于 1280×720 时保持 1×，
 * 由 844×390 紧凑布局的媒体查询接管。
 * 缩放后视口单位不再等于逻辑尺寸，所以样式统一用 --vw / --vh（1% 逻辑视口）。
 */
export const BASE_WIDTH = 1280
export const BASE_HEIGHT = 720

export function fitScale(width: number, height: number) {
  return Math.max(1, Math.floor(Math.min(width / BASE_WIDTH, height / BASE_HEIGHT) * 2) / 2)
}

/** 当前整屏缩放倍数；getBoundingClientRect 等视觉坐标要除以它才是本地 CSS 像素 */
export function uiScale() {
  return Number(document.documentElement.dataset.scale) || 1
}

export function installScale() {
  const root = document.documentElement
  const apply = () => {
    const scale = fitScale(window.innerWidth, window.innerHeight)
    if (scale === uiScale()) {
      if (scale > 1) setViewportUnits(root, scale)
      return
    }
    if (scale === 1) {
      root.style.removeProperty('zoom')
      root.style.removeProperty('--vw')
      root.style.removeProperty('--vh')
      delete root.dataset.scale
      return
    }
    root.style.setProperty('zoom', String(scale))
    root.dataset.scale = String(scale)
    setViewportUnits(root, scale)
  }
  apply()
  window.addEventListener('resize', apply)
}

function setViewportUnits(root: HTMLElement, scale: number) {
  root.style.setProperty('--vw', window.innerWidth / scale / 100 + 'px')
  root.style.setProperty('--vh', window.innerHeight / scale / 100 + 'px')
}
