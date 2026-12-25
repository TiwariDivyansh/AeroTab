import {getArtwork} from './wallpaper-library.mjs';
import {Store} from './state.mjs';
import {getWorld,renderWorld} from './worlds.mjs';
import {getSound} from './audio.mjs';
import {ALL_WEB_ORIGINS,sitePattern,normalizeLens,lensEnabled,siteAppearance,worldLensColor} from './lens.mjs';
const $=id=>document.getElementById(id),store=new Store();
const open=panel=>chrome.tabs.create({url:chrome.runtime.getURL('newtab.html')+(panel?'?panel='+panel:'')});
$('new-tab').onclick=()=>open();
document.querySelectorAll('[data-panel]').forEach(button=>button.onclick=()=>open(button.dataset.panel));
let config=normalizeLens(),tab,pattern,settings,session={playing:false,soundId:'clear-skies',volume:.35};
const swatches={crystal:'#30a4d2',aqua:'#0097b7',eco:'#519b40',aurora:'#606ac8',metro:'#cf4c9e',zen:'#419386',dorfic:'#5a63c2'};
const send=async(type,msg={})=>{const response=await chrome.runtime.sendMessage({type,...msg});if(response?.error)throw Error(response.error);return response};
function renderLens(){
  $('lens-site').checked=lensEnabled(config,pattern);$('lens-site').disabled=!pattern;
  $('lens-global').checked=config.global;$('lens-global').disabled=false;
  $('lens-palette').value=config.palette;$('lens-palette').disabled=false;
  $('lens-style').value=config.style;$('lens-style').disabled=false;
  const look=siteAppearance(config,pattern);
  $('site-look').hidden=!lensEnabled(config,pattern);
  $('site-style').value=look.style;$('site-style').disabled=false;
  $('site-palette').value=look.palette;$('site-palette').disabled=false;
  $('palette-swatch').style.background='linear-gradient(#f4ffff,'+(swatches[look.color]||swatches.crystal)+')';
}
function renderAudio(){
  $('sound-title').textContent=getSound(session.soundId).name;
  $('sound-status').textContent=session.playing?'Playing across tabs':'Paused';
  $('audio-toggle').textContent=session.playing?'Pause':'Play';$('audio-toggle').disabled=false;
  $('session-volume').value=session.volume;$('session-volume').disabled=false;
}
async function change(action,value){
  const controls=['lens-site','lens-global','lens-palette','lens-style','site-palette','site-style'];controls.forEach(id=>$(id).disabled=true);
  try{
    const origins=action==='global'&&value?ALL_WEB_ORIGINS:action==='site'&&value&&!config.global&&pattern?[pattern]:null;
    if(origins&&!await chrome.permissions.request({origins}))throw Error('Site access was not granted.');
    config=normalizeLens(await send('lens-change',{action,value,tabId:tab?.id}));
    $('lens-status').textContent=['palette','style','site-appearance'].includes(action)?'Appearance updated.':'Refresh other open pages to apply the change.';
  }catch(e){$('lens-status').textContent=e.message}finally{renderLens()}
}
$('lens-site').onchange=e=>change('site',e.target.checked);
$('lens-global').onchange=e=>change('global',e.target.checked);
$('lens-palette').onchange=e=>change('palette',e.target.value);
$('lens-style').onchange=e=>change('style',e.target.value);
$('site-style').onchange=e=>change('site-appearance',{style:e.target.value});
$('site-palette').onchange=e=>change('site-appearance',{palette:e.target.value});
$('audio-toggle').onclick=async()=>{
  $('audio-toggle').disabled=true;
  try{const result=await send('audio-session',{command:session.playing?'pause':'play',soundId:session.soundId,volume:session.volume});session=result.status||{...session,playing:false};renderAudio()}catch(e){renderAudio();$('sound-status').textContent=e.message}
};
$('session-volume').oninput=async e=>{
  session.volume=Number(e.target.value);
  try{await store.set({soundVolume:session.volume});await send('audio-session',{command:'volume',volume:session.volume})}catch{}
};
chrome.runtime.onMessage.addListener(msg=>{if(msg?.target==='aerotab-audio-ui'&&msg.status){session=msg.status;renderAudio()}});
try{
  settings=await store.load();const world=getWorld(settings.theme);
  document.documentElement.style.setProperty('--scene-color',swatches[worldLensColor(world.id)]||swatches.crystal);
  $('current-world').textContent=world.name;$('current-genre').textContent=world.genre;
  document.querySelector('.world-preview').style.background=world.file?'linear-gradient(0deg,#173e6499,transparent 65%),url("'+(world.thumb||'wallpapers/'+world.file)+'") center / cover':world.preview;
  if(!world.file){const canvas=$('popup-landscape');canvas.hidden=false;renderWorld(canvas,world,318,104,Math.min(devicePixelRatio||1,1.5))}
  if(settings.wallpaperId)try{const item=await getArtwork(settings.wallpaperId);if(item?.thumb){$('popup-landscape').hidden=true;$('current-world').textContent=item.name;document.querySelector('.world-preview').style.background='linear-gradient(0deg,#173e6499,transparent 65%),url("'+URL.createObjectURL(item.thumb)+'") center / cover'}}catch{}
  if(world.file||settings.wallpaperId){const preview=document.querySelector('.world-preview');preview.style.backgroundSize='cover, '+settings.artworkFit;preview.style.backgroundPosition='center, '+settings.artworkPosition+' center';preview.style.backgroundRepeat='no-repeat'}
  session={playing:false,soundId:settings.sound,volume:settings.soundVolume};renderAudio();
  const result=await send('audio-session',{command:'status'});if(result.status){session=result.status;renderAudio()}
}catch(e){$('sound-status').textContent=e.message}
try{
  [tab]=await chrome.tabs.query({active:true,currentWindow:true});pattern=sitePattern(tab?.url);
  $('site-name').textContent=pattern?new URL(tab.url).hostname:'Not available on this page';
  $('reader-open').disabled=!pattern;
  if(chrome.sidePanel?.open&&Number.isInteger(tab?.windowId)){
    $('companion-open').hidden=false;$('sound-fallback').hidden=true;
    $('companion-open').onclick=()=>chrome.sidePanel.open({windowId:tab.windowId}).then(()=>window.close()).catch(e=>{$('lens-status').textContent=e.message});
  }
  config=normalizeLens(await send('lens-status'));renderLens();
}catch(e){$('lens-status').textContent=e.message}

$('reader-open').onclick=async()=>{
  $('reader-open').disabled=true;$('reader-status').textContent='Preparing article…';
  try{await send('reader-open',{tabId:tab?.id});window.close()}
  catch(e){$('reader-status').textContent=e.message;$('reader-open').disabled=!pattern}
};
