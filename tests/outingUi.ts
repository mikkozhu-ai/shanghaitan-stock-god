import { mkdir, writeFile } from 'node:fs/promises'
import { expect } from 'vitest'
import type { BrowserPage } from './uiBrowser'

export async function checkOutingScreens(page: BrowserPage) {
  const dialog = 'dialog[open]'
  async function inspect(name:string, check:string) {
    for (const [width,height] of [[1280,720],[844,390]]) {
      await page.command('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:false})
      await page.evaluate('document.fonts.ready.then(()=>Promise.all([...document.images].map(i=>i.decode().catch(()=>{}))))')
      expect(await page.evaluate(check),name+' '+width).toBe(true)
      if (process.env.SHGS_T030_FIX_REVIEW) {
        await mkdir('docs/ui-review',{recursive:true})
        const shot = await page.command('Page.captureScreenshot',{format:'png'}) as {data:string}
        await writeFile('docs/ui-review/'+name+'-'+width+'.png',Buffer.from(shot.data,'base64'))
      }
    }
  }
  const leave = async () => {
    if (await page.evaluate("!!document.querySelector('.city-choice-btn')")) await page.click('.city-choice-btn:enabled')
    await page.click(dialog+' [aria-label=关闭]')
  }
  await inspect('14-stroll-evening',`(() => {
    const scroll=document.querySelector('.outing-scroll'), cards=[...document.querySelectorAll('.outing-venue')]
    const first=cards[0].getBoundingClientRect(), second=cards[1].getBoundingClientRect()
    const font=getComputedStyle(cards[0].querySelector('b')).fontSize
    return document.querySelector('.paused-label').textContent==='休市 · 傍晚' &&
      second.top===first.top && Math.max(first.bottom,second.bottom)<=scroll.getBoundingClientRect().bottom+1 &&
      (innerWidth<1280 || (font==='24px' && cards[2].getBoundingClientRect().top>=first.bottom &&
        document.querySelector('.field-directions button').getBoundingClientRect().height>=40))
  })()`)
  await page.click('.calendar-button')
  await inspect('15-calendar',`document.querySelectorAll('.calendar-status').length>0 &&
    !document.querySelector('.calendar-week button:disabled')`)
  await leave()
  await page.click('[data-venue=cfaNight]')
  await inspect('16-outing-summary',`!!document.querySelector('.outing-receipt h3') &&
    document.querySelector('.outing-receipt p').textContent.includes('现金') &&
    document.querySelector('.outing-receipt p+p').textContent.includes('经验')`)
  await leave()
  await page.click('[data-district=zhangjiang]')
  await page.click('[data-venue=geekShop]')
  await inspect('19-gear-shop',`document.querySelectorAll('.shop-item img').length===3 &&
    [...document.querySelectorAll('.shop-item img')].every(i=>i.naturalWidth===128 && i.naturalHeight===128)`)
  await leave()
  await page.click('.field-directions button:enabled')
  await inspect('17-field-research',`document.querySelectorAll('.reading-scale i').length===5 &&
    document.querySelector('.outing-receipt').textContent.includes('周末前有效，已记入情报网')`)
  await leave()
  await page.click('.actions [aria-label=人物]')
  await inspect('18-break-profile',`getComputedStyle(document.querySelector('.crew-member b')).fontSize==='24px' &&
    [...document.querySelectorAll('.identity-facts span')].every(s=>getComputedStyle(s).whiteSpace==='nowrap')`)
  const errors = await page.evaluate("performance.getEntriesByType('resource').filter(r=>r.responseStatus>=400).map(r=>r.name)")
  expect(errors).toEqual([])
}

