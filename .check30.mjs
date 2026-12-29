import {preview} from 'vite'
import {spawn} from 'node:child_process'
import {mkdirSync,mkdtempSync,writeFileSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {once} from 'node:events'
import assert from 'node:assert/strict'
const server=await preview({preview:{host:'127.0.0.1',port:4271,strictPort:true}})
const chrome=spawn('C:/Program Files/Google/Chrome/Application/chrome.exe',['--headless=new','--enable-unsafe-swiftshader','--remote-debugging-port=0','--no-first-run','--user-data-dir='+mkdtempSync(tmpdir()+'/arch25-'),'about:blank'],{windowsHide:true})
const sleep=ms=>new Promise(r=>setTimeout(r,ms))
let ws
try {
const port=await new Promise((resolve,reject)=>{chrome.on('error',reject);chrome.stderr.on('data',b=>{let m=String(b).match(/127.0.0.1:(\d+)/);if(m)resolve(m[1])})})
const tabs=await (await fetch('http://127.0.0.1:'+port+'/json/list')).json()
ws=new WebSocket(tabs.find(p=>p.type==='page').webSocketDebuggerUrl)
await once(ws,'open')
let id=0,pending=new Map
const errors=[]
ws.onmessage=e=>{const r=JSON.parse(e.data);if(r.id){pending.get(r.id)?.(r);pending.delete(r.id)}if(r.method==='Runtime.exceptionThrown')errors.push(r.params.exceptionDetails)}
function send(method,params={}){return new Promise((resolve,reject)=>{pending.set(++id,r=>r.error?reject(r.error):resolve(r.result));ws.send(JSON.stringify({id,method,params}))})}
await send('Page.enable')
await send('Runtime.enable')
await send('Page.addScriptToEvaluateOnNewDocument',{source:'window.contexts=0;window.draws=0;const original=HTMLCanvasElement.prototype.getContext;HTMLCanvasElement.prototype.getContext=function(...args){if(args[0]==="webgl2"){contexts++;if(location.search.includes("disabled"))return null}return original.apply(this,args)};for(const method of ["drawElements","drawArrays","drawElementsInstanced","drawArraysInstanced"]){const original=WebGL2RenderingContext.prototype[method];WebGL2RenderingContext.prototype[method]=function(...args){draws++;return original.apply(this,args)}}'})
const js=async expression=>{const r=await send('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});if(r.exceptionDetails)throw Error(JSON.stringify(r.exceptionDetails));return r.result.value}
const wait=async expr=>{for(let i=0;i<210;i++){if(await js(expr))return;await sleep(100)}throw Error(expr+' '+await js('[location.href,document.body.dataset.appMode,document.activeElement.outerHTML.slice(0,130),contexts,draws]'))}
const key=(code,key,type='rawKeyDown')=>send('Input.dispatchKeyEvent',{code,key,type,windowsVirtualKeyCode:({Escape:27,Enter:13,ArrowLeft:37,ArrowRight:39,Tab:9})[key]??key.toUpperCase().charCodeAt(0)})
const tap=async(c,k=c)=>{await key(c,k);await key(c,k,'keyUp');await sleep(270)}
const size=(width,height)=>send('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:false})
mkdirSync('evidence/legacy',{recursive:true})
const shot=async name=>writeFileSync('evidence/legacy/world-'+name+'.jpg',Buffer.from((await send('Page.captureScreenshot',{format:'jpeg',quality:85})).data,'base64'))
const base='http://127.0.0.1:4271/sea/'
const go=async path=>{await send('Page.navigate',{url:base+path});await sleep(550)}
const click=async q=>js('document.querySelector('+JSON.stringify(q)+').click()')
const detail=slug=>wait('document.querySelector(".study[open]")?.id==="/projects/'+slug+'"')
const mode=name=>wait('document.body.dataset.appMode==="'+name+'"')
const back=()=>js('history.back()')
const forward=()=>js('history.forward()')
await send('Page.addScriptToEvaluateOnNewDocument',{source:"window.metrics={listeners:0,buffers:0};const add=EventTarget.prototype.addEventListener;EventTarget.prototype.addEventListener=function(...a){metrics.listeners++;return add.apply(this,a)};for(const [key,sign] of [['createBuffer',1],['deleteBuffer',-1]]){const old=WebGL2RenderingContext.prototype[key];WebGL2RenderingContext.prototype[key]=function(...a){metrics.buffers+=sign;return old.apply(this,a)}}"})
await size(960,600)
await go('')
// This legacy repeat-travel stress check uses an already visited chart.
await js("sessionStorage.setItem('harbours','projects,technology,experience,lighthouse,open-source')")
await click('#explore')
await mode('exploration')
const travel=async id=>{
 await tap('KeyM','m')
 await wait('document.querySelector("#chart[open]")')
 await click('.port-list [data-port='+id+']')
 await click('#travel')
 await mode('exploration')
}
const inspect=async name=>{
 for(const [type,x,y] of [['mousePressed',600,400],['mouseMoved',630,345],['mouseReleased',630,345]])
  await send('Input.dispatchMouseEvent',{type,x,y,button:'left',buttons:type==='mouseReleased'?0:1,clickCount:1})
 await sleep(300)
 await shot(name)
}
await tap('KeyF','f')
await wait('document.querySelector("#harbour-notice").textContent.includes("bell")')
await shot('home')
await tap('KeyM','m')
await mode('chart')
await click('.port-list [data-port=projects]')
await shot('chart')
await click('#waypoint')
await mode('exploration')
await wait('!document.querySelector("#guide").hidden')
console.log('manual crossing started')
await key('KeyW','w')
await key('ShiftLeft','Shift')
await wait('document.querySelector("#dock-action span").textContent==="View Projects" && !document.querySelector("#dock-action").hidden')
await key('KeyW','w','keyUp')
await key('ShiftLeft','Shift','keyUp')
await tap('Space',' ')
await tap('KeyE','e')
console.log('project docking requested')
await mode('showcase')
await tap('Escape')
await mode('exploration')
await inspect('projects')
for(const [id,name] of [['lighthouse','contact'],['technology','skills'],['experience','experience'],['open-source','open-source'],['home','dock-reader']]){
 await travel(id)
 console.log('arrived',id)
 await inspect(id)
 if(id==='lighthouse'){
   await tap('KeyF','f')
   await wait('document.querySelector("#harbour-notice").textContent.includes("raised")')
 }
 await tap('KeyE','e')
 await mode(name)
 await tap('Escape')
 await mode('exploration')
 if(id!=='home'){await tap('KeyR','r');await mode('exploration')}
}
const read=()=>js('[contexts,document.querySelectorAll("#sea canvas").length,metrics.listeners,metrics.buffers]')
const warm=await read()
for(let i=0;i<10;i++)await travel(['projects','lighthouse','technology','experience','open-source','home'][i%6])
const end=await read()
console.log('warm/repeated WebGL contexts, canvas, listener additions, live buffers',warm,end)
assert.deepEqual(end.slice(0,3),warm.slice(0,3))
assert.equal(end[3],warm[3])
await send('Emulation.setTouchEmulationEnabled',{enabled:true,maxTouchPoints:5})
await size(390,844)
await travel('home')
const touch=async q=>{
 const [x,y]=await js('(()=>{const r=document.querySelector('+JSON.stringify(q)+').getBoundingClientRect();return [r.x+r.width/2,r.y+r.height/2]})()')
 await send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y}]})
 await send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})
 await sleep(220)
}


await touch('#harbour-signal')
await wait('document.querySelector("#harbour-notice").textContent.includes("bell")')
await shot('mobile')
await click('#sea .sea-actions a[href="#portfolio"]')
await mode('portfolio')
assert.deepEqual(errors,[])
console.log('passed')
}finally{ws?.send(JSON.stringify({method:'Browser.close',id:99999}));await sleep(200);chrome.kill();server.httpServer.close();ws?.close()}
