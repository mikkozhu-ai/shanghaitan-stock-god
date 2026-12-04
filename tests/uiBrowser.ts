import { spawn } from 'node:child_process'
import { existsSync } from 'node:fs'
import { mkdtemp, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { setTimeout as delay } from 'node:timers/promises'
import { build, preview } from 'vite'

export const browserPath=[process.env.CHROME_BIN,'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  '/usr/bin/chromium','/usr/bin/google-chrome','/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'].find(p=>p&&existsSync(p))

export async function withBrowser(run:(page:BrowserPage)=>Promise<void>) {
  const profile=await mkdtemp(join(tmpdir(),'shgs-ui-'))
  const config={configLoader:'runner' as const,logLevel:'error' as const,build:{outDir:join(profile,'app'),emptyOutDir:false}}
  await build(config)
  const server=await preview({...config,preview:{host:'127.0.0.1',port:0}})
  const child=spawn(browserPath!,['--headless=new','--no-first-run','--disable-extensions','--disable-gpu','--in-process-gpu',
    '--no-sandbox','--disable-breakpad','--remote-debugging-port=0','--user-data-dir='+join(profile,'browser'),'about:blank'],{stdio:'ignore',windowsHide:true})
  let socket:WebSocket|undefined
  try {
    let endpoint=''
    for(let i=0;i<160&&!endpoint;i++){
      try {
        const port=(await readFile(join(profile,'browser','DevToolsActivePort'),'utf8')).split(/\r?\n/)[0]
        const tabs=await (await fetch('http://127.0.0.1:'+port+'/json/list')).json() as {type:string;webSocketDebuggerUrl:string}[]
        endpoint=tabs.find(t=>t.type==='page')?.webSocketDebuggerUrl??''
      }catch{ /* Chromium is still starting. */ }
      if(!endpoint)await delay(100)
    }
    if(!endpoint)throw Error('测试浏览器启动超时')
    socket=new WebSocket(endpoint)
    await new Promise<void>((resolve,reject)=>{socket!.onopen=()=>resolve();socket!.onerror=reject})
    const page=new BrowserPage(socket)
    await page.command('Emulation.setDeviceMetricsOverride',{width:1280,height:720,deviceScaleFactor:1,mobile:false})
    await page.command('Page.navigate',{url:server.resolvedUrls!.local[0]})
    await page.wait("document.querySelector('.title-actions, .entry-submit')")
    await run(page)
  }finally{
    socket?.close()
    child.kill()
    await server.close()
    await rm(profile,{recursive:true,force:true,maxRetries:8,retryDelay:150}).catch(()=>{})
  }
}
export class BrowserPage {
  private id=0
  private readonly replies=new Map<number,(message:{result:unknown;error?:{message:string}})=>void>()
  constructor(private readonly socket: WebSocket) {
    socket.onmessage=e=>{
      const m=JSON.parse(String(e.data))
      this.replies.get(m.id)?.(m)
      this.replies.delete(m.id)
    }
  }
  command(method:string,params:Record<string,unknown>={}):Promise<unknown>{
    const id=++this.id
    return new Promise((resolve,reject)=>{
      this.replies.set(id,m=>m.error?reject(Error(m.error.message)):resolve(m.result))
      this.socket.send(JSON.stringify({id,method,params}))
    })
  }
  async evaluate(expression:string){
    const r=await this.command('Runtime.evaluate',{expression,awaitPromise:true,returnByValue:true}) as {
      result:{value:unknown};exceptionDetails?:{text:string;exception?:{description:string}}
    }
    if(r.exceptionDetails)throw Error(r.exceptionDetails.exception?.description??r.exceptionDetails.text)
    return r.result.value
  }
  async wait(expression:string){
    for(let i=0;i<120;i++){
      if(await this.evaluate('Boolean('+expression+')'))return
      await delay(75)
    }
    throw Error('等待界面超时 '+expression)
  }
  async click(selector:string){
    const query='document.querySelector('+JSON.stringify(selector)+')'
    await this.wait(query+' && !'+query+'.disabled')
    const point=await this.evaluate(`(()=>{
      const el=${query}
      el.scrollIntoView({block:'nearest',inline:'nearest'})
      const rect=el.getBoundingClientRect()
      const x=rect.left+rect.width/2,y=rect.top+rect.height/2
      if(!el.contains(document.elementFromPoint(x,y)))throw Error('按钮不可点击 '+el.outerHTML.slice(0,100))
      return {x,y}
    })()`) as {x:number;y:number}
    for(const type of ['mouseMoved','mousePressed','mouseReleased']){
      await this.command('Input.dispatchMouseEvent',{type,...point,button:type==='mouseMoved'?'none':'left',clickCount:1})
    }
  }
}
