/* Optional real-browser smoke test. Uses a disposable Edge profile and a temporary
   copy of the extension granted access ONLY to a synthetic loopback article.
   The real manifest, browser profile, and website permissions are never modified. */
import {spawn} from 'node:child_process';
import fs from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import http from 'node:http';
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {originalEntries} from './package.mjs';
const repo=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const edge=process.env.EDGE_PATH||'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
const base=process.platform==='win32'?path.join(os.homedir(),'AppData','Local','Temp'):os.tmpdir();
const cleanupRoot=await fs.mkdtemp(path.join(base,'AeroTab-QA-'));
const original=process.env.AERO_QA_ORIGINAL==="1",ecoWorld=original?"evergreen":"eco-arcology";
const profile=path.join(cleanupRoot,'profile'),ext=path.join(cleanupRoot,'extension');
let browser,child,server;const sockets=[];
const delay=ms=>new Promise(r=>setTimeout(r,ms));
async function until(fn,label,ms=12000){const end=Date.now()+ms;let last;while(Date.now()<end){try{const v=await fn();if(v)return v}catch(e){last=e}await delay(200)}throw Error(label+(last?': '+last.message:''))}
function connect(url){
  return new Promise((resolve,reject)=>{
    const ws=new WebSocket(url);let id=0;const pending=new Map();sockets.push(ws);
    ws.addEventListener('error',reject,{once:true});
    ws.addEventListener('message',e=>{const data=JSON.parse(e.data),p=pending.get(data.id);if(!p)return;pending.delete(data.id);clearTimeout(p.timer);if(data.error)p.reject(Error(data.error.message));else p.resolve(data.result)});
    ws.addEventListener('open',()=>resolve({send(method,params={},ms=10000){
      return new Promise((res,rej)=>{const key=++id,timer=setTimeout(()=>{pending.delete(key);rej(Error('Timed out: '+method))},ms);pending.set(key,{resolve:res,reject:rej,timer});ws.send(JSON.stringify({id:key,method,params}))})
    }}),{once:true})
  })
}
async function evaluate(target,expression,userGesture=false){
  const r=await target.send('Runtime.evaluate',{expression,awaitPromise:true,returnByValue:true,userGesture},15000);
  if(r.exceptionDetails)throw Error(r.exceptionDetails.exception?.description||r.exceptionDetails.text);
  return r.result?.value;
}
const send=(target,msg)=>evaluate(target,'chrome.runtime.sendMessage('+JSON.stringify(msg)+')',true);
try{
  await fs.mkdir(ext);
  if(original){
    for(const [name,bytes] of await originalEntries()){const target=path.join(ext,name);await fs.mkdir(path.dirname(target),{recursive:true});await fs.writeFile(target,bytes)}
  }else for(const item of ['src','content-scripts','icons','wallpapers','sounds','manifest.json','audio-host.html','newtab.html','popup.html','reader.html','companion.html'])await fs.cp(path.join(repo,item),path.join(ext,item),{recursive:true});
  const manifestPath=path.join(ext,'manifest.json'),manifest=JSON.parse(await fs.readFile(manifestPath,'utf8'));
  manifest.host_permissions.push('http://127.0.0.1/*');
  await fs.writeFile(manifestPath,JSON.stringify(manifest));
  server=http.createServer((req,res)=>{res.writeHead(200,{'Content-Type':'text/html; charset=utf-8'});res.end('<!doctype html><title>Aero Reader Smoke Test</title><header>Sample website</header><main><article><h1>A garden of the future</h1><p>'+'A clear blue sky and an optimistic green landscape. '.repeat(13)+'</p><h2>Clean water</h2><p>Follow our <a href="/guide">reading guide</a> for more ideas. '+'Crystal clear water and a quiet place to read. '.repeat(9)+'</p><h2>Three ideas</h2><ol start="3"><li>Choose a calm space.</li><li>Take time to read.</li></ol><nav><p>Navigation only</p></nav><p hidden>Hidden test text</p></article><button>Sample control</button></main>')});
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  const fixture='http://127.0.0.1:'+server.address().port+'/article';
  child=spawn(edge,['--headless=new','--disable-gpu','--no-first-run','--no-default-browser-check','--disable-background-networking','--mute-audio','--window-size=1440,900','--remote-debugging-port=0','--user-data-dir='+profile,'--load-extension='+ext,'about:blank'],{windowsHide:true,stdio:'ignore'});
  child.on('error',()=>{});
  const port=await until(async()=>Number((await fs.readFile(path.join(profile,'DevToolsActivePort'),'utf8')).split(/\r?\n/)[0]),'Edge did not start',20000);
  const endpoint='http://127.0.0.1:'+port;
  const version=await (await fetch(endpoint+'/json/version')).json();browser=await connect(version.webSocketDebuggerUrl);
  const targets=async()=>await (await fetch(endpoint+'/json/list')).json();
  const worker=await until(async()=>(await targets()).find(t=>t.type==='service_worker'&&t.url.endsWith('/src/worker.mjs')),'AeroTab worker not loaded');
  const origin=new URL(worker.url).origin==='null'?worker.url.split('/src/')[0]:new URL(worker.url).origin;
  async function page(url){
    const {targetId}=await browser.send('Target.createTarget',{url});
    const target=await until(async()=>(await targets()).find(t=>t.id===targetId&&t.webSocketDebuggerUrl),'Page target not found');
    const c=await connect(target.webSocketDebuggerUrl);
    await until(()=>evaluate(c,'document.readyState==="complete"'),'Page did not load');
    return {id:targetId,c};
  }
  async function screenshot(c,name){
    if(!process.env.AERO_QA_SCREENSHOT_DIR)return;
    const dir=path.resolve(process.env.AERO_QA_SCREENSHOT_DIR);await fs.mkdir(dir,{recursive:true});
    const jpeg=process.env.AERO_QA_JPEG==='1';
    const shot=await c.send('Page.captureScreenshot',{format:jpeg?'jpeg':'png',...(jpeg?{quality:82}:{}),captureBeyondViewport:false});
    await fs.writeFile(path.join(dir,name+(jpeg?'.jpg':'.png')),Buffer.from(shot.data,'base64'));
  }
  const home=await page(origin+'/newtab.html');
  await until(()=>evaluate(home.c,'Boolean(document.querySelector("#search-form") || document.querySelector("#search-input"))'),'New tab did not render');
  assert.equal(await evaluate(home.c,'chrome.runtime.getManifest().name'),manifest.name);
  await delay(350);
  await screenshot(home.c,'newtab');
  console.log('PASS: real extension loaded; new-tab page rendered');
  const web=await page(fixture);
  const tabId=await evaluate(home.c,'chrome.tabs.query({}).then(t=>t.find(x=>x.url==='+JSON.stringify(fixture)+')?.id)');
  assert.ok(Number.isInteger(tabId),'Fixture tab ID missing');
  const l=await send(home.c,{type:'lens-change',action:'site',value:true,tabId});
  assert.ok(l.sites.includes('http://127.0.0.1/*'),JSON.stringify(l));
  await until(()=>evaluate(web.c,'document.documentElement.getAttribute("data-aerotab-lens")==="crystal"'),'Lens was not injected');
  const style=await send(home.c,{type:'lens-change',action:'style',value:'glass'});
  assert.equal(style.style,'glass');
  await evaluate(home.c,'chrome.storage.local.set({"aerotab.v2.theme":'+JSON.stringify(ecoWorld)+'})');
  await until(()=>evaluate(web.c,'document.documentElement.dataset.aerotabLens==="eco"&&document.documentElement.dataset.aerotabStyle==="glass"'),'Lens did not follow world');
  assert.equal(await evaluate(web.c,'getComputedStyle(document.querySelector("#aerotab-lens-frame")).pointerEvents'),'none');
  assert.notEqual(await evaluate(web.c,'getComputedStyle(document.querySelector("button")).boxShadow'),'none');
  const personalLook=await send(home.c,{type:'lens-change',action:'site-appearance',value:{style:'gloss',palette:'aqua'},tabId});
  assert.equal(personalLook.overrides['http://127.0.0.1/*'].style,'gloss');
  await until(()=>evaluate(web.c,'document.documentElement.dataset.aerotabLens==="aqua"&&document.documentElement.dataset.aerotabStyle==="gloss"'),'Site-specific finish not applied');
  await screenshot(web.c,'lens');
  await send(home.c,{type:'lens-change',action:'reset-site-appearance',pattern:'http://127.0.0.1/*'});
  await until(()=>evaluate(web.c,'document.documentElement.dataset.aerotabLens==="eco"&&document.documentElement.dataset.aerotabStyle==="glass"'),'Site-specific finish did not reset');
  // Settings is also accessible without visiting each enabled website.
  await evaluate(home.c,'document.getElementById("open-settings").click()');
  await until(()=>evaluate(home.c,'document.getElementById("lens-managed-sites").textContent.includes("127.0.0.1")'),'Lens manager missing the enabled site');
  console.log('PASS: live website injection, glass mode, world sync and central access manager');
  const reader=await send(home.c,{type:'reader-open',tabId});assert.ok(reader.ok,JSON.stringify(reader));
  const readerTarget=await until(async()=>(await targets()).find(t=>t.url.startsWith(origin+'/reader.html?id=')),'Reader tab not opened');
  const reading=await connect(readerTarget.webSocketDebuggerUrl);
  await until(()=>evaluate(reading,'document.getElementById("title")?.textContent==="A garden of the future"'),'Reader failed to extract article');
  assert.equal(await evaluate(reading,'document.getElementById("article").innerText.includes("Hidden test text")'),false);
  assert.equal(await evaluate(reading,'document.getElementById("article").innerText.includes("Navigation only")'),false);
  assert.equal(await evaluate(reading,'document.querySelector("#article a").textContent'),'reading guide');
  assert.equal(await evaluate(reading,'document.querySelector("#article ol li").value'),3);
  assert.equal(await evaluate(reading,'document.getElementById("contents").hidden'),false);
  assert.equal(await evaluate(reading,'document.querySelector("#article a").rel'),'noopener noreferrer');
  console.log('PASS: real reader preserved safe links, ordered lists and contents; hidden text excluded');
  await evaluate(home.c,'chrome.storage.local.set({"aerotab.v2.soundFollowsWorld":true})');
  await delay(250);
  assert.equal((await send(home.c,{type:'audio-session',command:'status'})).status,null,'Matching a world must not start playback');
  const started=await send(home.c,{type:'audio-session',command:'play',soundId:'forest',volume:.15});
  assert.equal(started.status?.playing,true,JSON.stringify(started));
  await browser.send('Target.closeTarget',{targetId:home.id});
  await delay(800);
  const status=await send(reading,{type:'audio-session',command:'status'});
  assert.equal(status.status?.playing,true,JSON.stringify(status));
  await evaluate(reading,'chrome.storage.local.set({"aerotab.v2.theme":"aquamarine"})');
  await until(async()=>{const now=await send(reading,{type:'audio-session',command:'status'});return now.status?.playing&&now.status?.soundId==='lagoon'},'Playing sound did not follow scene');
  await send(reading,{type:'audio-session',command:'pause'});
  await evaluate(reading,'chrome.storage.local.set({"aerotab.v2.theme":'+JSON.stringify(ecoWorld)+'})');
  await until(async()=>{const now=await send(reading,{type:'audio-session',command:'status'});return now.status?.playing===false&&now.status?.soundId==='forest'},'Paused sound did not follow scene');
  console.log('PASS: ambient sound survives tab closure and follows worlds without auto-starting');
  await screenshot(reading,'reader');
  const popup=await page(origin+'/popup.html');
  await popup.c.send('Emulation.setDeviceMetricsOverride',{width:344,height:600,deviceScaleFactor:1,mobile:false});
  await until(()=>evaluate(popup.c,'!document.querySelector("#lens-style").disabled'),'Toolbar did not load');
  assert.equal(await evaluate(popup.c,'document.querySelector("#lens-style").value'),'glass');
  assert.equal(await evaluate(popup.c,'document.querySelector("#lens-palette").value'),'world');
  if(original){
    assert.equal(await evaluate(popup.c,'document.getElementById("current-world").textContent'),'Evergreen');
    assert.ok(await evaluate(popup.c,'!document.getElementById("popup-landscape").hidden&&document.getElementById("popup-landscape").width>0'),'Toolbar living scenery missing');
    assert.ok(await evaluate(reading,'!document.getElementById("reader-landscape").hidden&&document.getElementById("reader-landscape").width>0'),'Reader living scenery missing');
  }else assert.ok(await evaluate(popup.c,'document.querySelector(".world-preview").style.background.includes("thumbs/eco-arcology.jpg")'),'Toolbar thumbnail missing');
  assert.ok(await evaluate(popup.c,'document.body.scrollHeight<=600'),'Toolbar overflows its expected height');
  await screenshot(popup.c,'popup');
  console.log('PASS: toolbar renders current world and glass settings');
  const companion=await page(origin+'/companion.html');
  await companion.c.send('Emulation.setDeviceMetricsOverride',{width:320,height:780,deviceScaleFactor:1,mobile:false});
  await until(()=>evaluate(companion.c,'!document.getElementById("play").disabled&&document.getElementById("scene-name").textContent!=="Clearwater"'),'Companion did not initialize');
  await evaluate(companion.c,'document.getElementById("new-task").value="Read a chapter";document.getElementById("task-form").requestSubmit()');
  await until(()=>evaluate(companion.c,'document.getElementById("task-list").textContent.includes("Read a chapter")'),'Companion task not added');
  await evaluate(companion.c,'document.getElementById("notes-section").open=true;document.getElementById("notes").value="Companion note";document.getElementById("notes").dispatchEvent(new Event("input"));document.getElementById("save-note").click()');
  await until(()=>evaluate(companion.c,'document.getElementById("note-status").textContent==="Saved"'),'Companion note not saved');
  const focusTab=await page(origin+'/newtab.html?panel=focus');
  await until(()=>evaluate(focusTab.c,'document.getElementById("notes").value==="Companion note"&&document.getElementById("task-list").textContent.includes("Read a chapter")'),'Companion did not share notes and tasks');
  await evaluate(focusTab.c,'document.getElementById("notes").value="Other tab note";document.getElementById("notes").dispatchEvent(new Event("input"))');
  await until(()=>evaluate(companion.c,'document.getElementById("notes").value==="Other tab note"'),'Companion note did not sync');
  await evaluate(companion.c,'document.getElementById("notes").value="Local draft";document.getElementById("notes").dispatchEvent(new Event("input"))');
  await evaluate(focusTab.c,'document.getElementById("notes").value="A little space to think.";document.getElementById("notes").dispatchEvent(new Event("input"))');
  await until(()=>evaluate(companion.c,'!document.getElementById("reload-note").hidden'),'Companion did not detect conflicting note');
  await evaluate(companion.c,'document.getElementById("save-note").click()');
  await until(()=>evaluate(companion.c,'document.getElementById("notes").value==="Local draft"&&document.getElementById("note-status").textContent==="Changed in another tab"'),'Companion overwritten draft');
  await evaluate(companion.c,'document.getElementById("reload-note").click()');
  await until(()=>evaluate(companion.c,'document.getElementById("notes").value==="A little space to think."'),'Companion note reload failed');
  assert.ok(await evaluate(companion.c,'document.documentElement.scrollWidth<=320'),'Companion horizontal overflow');
  await screenshot(companion.c,'companion');
  console.log('PASS: companion layout, synchronized task/notes, and edit conflict protection');
  // Import two real local image blobs through the file picker used by users.
  const gallery=await page(origin+'/newtab.html?panel=worlds');
  await until(()=>evaluate(gallery.c,'document.querySelector("#personal-mood").options.length>0'),'Personal gallery not initialized');
  await until(()=>evaluate(gallery.c,'document.getElementById("world-preview-name").textContent===document.getElementById("world-name").textContent'),'Active scene preview missing');
  assert.ok(await evaluate(gallery.c,'document.getElementById("world-preview").getBoundingClientRect().width>300'),'Artwork preview too narrow');
  await evaluate(gallery.c,'document.getElementById("preview-scenic").click()');
  await until(()=>evaluate(gallery.c,'document.body.classList.contains("scenic")&&document.getElementById("panel").hidden'),'Scenery view not opened');
  await evaluate(gallery.c,`document.getElementById("leave-scenic").click();document.querySelector('button[data-panel="worlds"]').click()`);
  await until(()=>evaluate(gallery.c,'!document.getElementById("worlds-panel").hidden&&!document.getElementById("panel").hidden'),'Gallery did not reopen');
  await evaluate(gallery.c,'(async()=>{const c=document.createElement("canvas");c.width=120;c.height=80;const ctx=c.getContext("2d"),d=new DataTransfer();for(const [name,color] of [["Ocean.png","#268acc"],["Garden.png","#79c84b"]]){ctx.fillStyle=color;ctx.fillRect(0,0,120,80);const b=await new Promise(r=>c.toBlob(r,"image/png"));d.items.add(new File([b],name,{type:"image/png"}))}const input=document.getElementById("wallpaper-input");input.files=d.files;input.dispatchEvent(new Event("change"));return true})()',true);
  await until(()=>evaluate(gallery.c,'document.querySelectorAll("#personal-grid [data-personal]").length===2&&document.getElementById("world-name").textContent==="Garden"'),'Personal images were not imported');
  const second=await page(origin+'/newtab.html');
  await until(()=>evaluate(second.c,'document.getElementById("custom-background").style.backgroundImage.includes("blob:")&&document.getElementById("world-name").textContent==="Garden"'),'Personal artwork did not persist across new tabs');
  await until(()=>evaluate(reading,'document.getElementById("scenery").style.background.includes("blob:")'),'Reader did not follow personal artwork');
  await until(()=>evaluate(companion.c,'document.getElementById("scene-name").textContent==="Garden"&&document.getElementById("scene-image").style.backgroundImage.includes("blob:")'),'Companion did not follow personal artwork');
  await until(()=>evaluate(gallery.c,'document.getElementById("world-preview-image").src.startsWith("blob:")&&document.getElementById("world-preview-name").textContent==="Garden"'),'Gallery active personal artwork preview missing');
  await evaluate(gallery.c,'for(const [key,value] of [["artwork-fit","contain"],["artwork-position","right"]]){const control=document.getElementById(key);control.value=value;control.dispatchEvent(new Event("change"))}');
  await until(()=>evaluate(gallery.c,'document.getElementById("world-preview-image").style.objectFit==="contain"&&document.getElementById("world-preview-image").style.objectPosition==="right center"'),'Gallery artwork framing not updated');
  await until(()=>evaluate(reading,'document.getElementById("scenery").style.backgroundSize.includes("contain")&&document.getElementById("scenery").style.backgroundPosition.includes("right")'),'Reader did not follow artwork framing');
  await until(()=>evaluate(companion.c,'document.getElementById("scene-image").style.backgroundSize==="contain"&&document.getElementById("scene-image").style.backgroundPosition.includes("right")'),'Companion did not follow artwork framing');
  const personalPopup=await page(origin+'/popup.html');
  await until(()=>evaluate(personalPopup.c,'document.getElementById("current-world").textContent==="Garden"&&document.querySelector(".world-preview").style.background.includes("blob:")'),'Personal toolbar preview missing');
  assert.ok(await evaluate(personalPopup.c,'document.querySelector(".world-preview").style.backgroundSize.includes("contain")&&document.querySelector(".world-preview").style.backgroundPosition.includes("right")'),'Toolbar framing mismatch');
  await evaluate(gallery.c,'document.getElementById("personal-jump").click()');await delay(300);await screenshot(gallery.c,'personal-library');
  await evaluate(gallery.c,'document.querySelector("#personal-grid .theme-card.active").closest(".personal-card").querySelector(".personal-remove").click()');
  await until(()=>evaluate(gallery.c,'document.querySelectorAll("#personal-grid [data-personal]").length===1'),'Artwork deletion failed');
  await until(()=>evaluate(second.c,'!document.getElementById("custom-background").style.backgroundImage.includes("blob:")'),'Deleting active artwork did not restore built-in scene');
  console.log('PASS: multi-image local gallery, cross-tab persistence, Reader/toolbar previews and removal');
  if(process.env.AERO_QA_SCREENSHOT){
    const shot=await reading.send('Page.captureScreenshot',{format:'png',captureBeyondViewport:false});
    await fs.writeFile(process.env.AERO_QA_SCREENSHOT,Buffer.from(shot.data,'base64'));
    console.log('Reader screenshot saved');
  }
}finally{
  if(browser)try{await browser.send('Browser.close',{},2500)}catch{}
  for(const ws of sockets)try{ws.close()}catch{}
  if(child&&!child.killed)try{child.kill()}catch{}
  if(server)server.close();
  await delay(500);
  // Only remove the exact directory this test created, never a real browser profile.
  const resolved=path.resolve(cleanupRoot),expected=path.resolve(base);
  if(path.dirname(resolved)===expected&&path.basename(resolved).startsWith('AeroTab-QA-'))await fs.rm(resolved,{recursive:true,force:true,maxRetries:2,retryDelay:150}).catch(()=>{});
}
