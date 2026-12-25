import {getArtwork} from './wallpaper-library.mjs';
import {Store} from './state.mjs';
import {getWorld,renderWorld} from './worlds.mjs';
import {getSound} from './audio.mjs';
import {READER_PREFIX,normalizeArticle,wordCount} from './reader.mjs';
const $=id=>document.getElementById(id),root=document.documentElement;
let size=20,sans=false,dark=false,wide=false,entry,article,session={playing:false,soundId:'clear-skies',volume:.35};
const prefKey='aerotab.reader.preferences';
try{const p=JSON.parse(localStorage.getItem(prefKey)||'{}');if(Number.isFinite(p.size))size=Math.max(16,Math.min(30,p.size));sans=p.sans===true;dark=p.dark===true;wide=p.wide===true}catch{}
function apply(){
  root.style.setProperty('--size',size+'px');root.classList.toggle('sans',sans);root.classList.toggle('dark',dark);root.classList.toggle('wide',wide);
  $('font').setAttribute('aria-pressed',String(sans));$('paper').setAttribute('aria-pressed',String(dark));
  $('smaller').disabled=size<=16;$('larger').disabled=size>=30;$('width').setAttribute('aria-pressed',String(wide));
  try{localStorage.setItem(prefKey,JSON.stringify({size,sans,dark,wide}))}catch{}
}
$('smaller').onclick=()=>{size=Math.max(16,size-2);apply()};
$('larger').onclick=()=>{size=Math.min(30,size+2);apply()};
$('font').onclick=()=>{sans=!sans;apply()};
$('paper').onclick=()=>{dark=!dark;apply()};
$('width').onclick=()=>{wide=!wide;apply();progress()};
apply();
function progress(){const max=document.documentElement.scrollHeight-innerHeight;$('progress').style.width=(max>0?Math.min(100,Math.max(0,scrollY/max*100)):100)+'%'}
addEventListener('scroll',progress,{passive:true});addEventListener('resize',progress);
function renderAudio(){
  $('audio').textContent=session.playing?'Pause ambience':'Play ambience';$('audio').title=getSound(session.soundId).name;$('audio').disabled=false;
}
async function audio(command){
  const response=await chrome.runtime.sendMessage({type:'audio-session',command,soundId:session.soundId,volume:session.volume});
  if(!response?.ok)throw Error(response?.error||'Audio is unavailable.');
  if(response.status)session=response.status;else session.playing=false;
  renderAudio()
}
$('audio').onclick=async()=>{try{$('audio').disabled=true;await audio(session.playing?'pause':'play')}catch(e){$('status').textContent=e.message;renderAudio()}};
chrome.runtime.onMessage.addListener(msg=>{if(msg?.target==='aerotab-audio-ui'&&msg.status){session=msg.status;renderAudio()}});
$('return').onclick=async()=>{
  if(!article)return;
  try{
    await chrome.tabs.get(entry.sourceTab).then(tab=>{if(tab.url!==article.url)throw Error();return chrome.tabs.update(tab.id,{active:true})});
    const source=await chrome.tabs.get(entry.sourceTab);await chrome.windows.update(source.windowId,{focused:true});
  }catch{await chrome.tabs.create({url:article.url})}
};
let sceneryURL='',sceneryToken=0,sceneryWorld=null,resizeFrame=0;
async function scenery(world,wallpaperId=null,fit='cover',position='center'){
  const token=++sceneryToken;let url=world.optimized||(world.file?'wallpapers/'+world.file:null);
  if(wallpaperId)try{const item=await getArtwork(wallpaperId);if(item?.image)url=URL.createObjectURL(item.image)}catch{}
  if(token!==sceneryToken){if(url?.startsWith('blob:'))URL.revokeObjectURL(url);return}
  if(sceneryURL.startsWith('blob:'))URL.revokeObjectURL(sceneryURL);sceneryURL=url||'';
  sceneryWorld=url?null:world;
  $('reader-landscape').hidden=Boolean(url);
  $('scenery').style.background=url?'linear-gradient(120deg,#072e4a30,#286d7c12),url("'+url+'") center / cover':world.preview;
  if(url){const background=$('scenery').style;background.backgroundSize='cover, '+fit;background.backgroundPosition='center, '+position+' center';background.backgroundRepeat='no-repeat'}
  if(sceneryWorld)renderWorld($('reader-landscape'),sceneryWorld,innerWidth,innerHeight,Math.min(devicePixelRatio||1,1.5));
  root.style.setProperty('--world-accent',world.dark?'#08778b':world.accent||'#057c99');
}
addEventListener('resize',()=>{if(!sceneryWorld)return;cancelAnimationFrame(resizeFrame);resizeFrame=requestAnimationFrame(()=>{if(sceneryWorld)renderWorld($('reader-landscape'),sceneryWorld,innerWidth,innerHeight,Math.min(devicePixelRatio||1,1.5))})});
try{
  const store=new Store(),prefs=await store.load();await scenery(getWorld(prefs.theme),prefs.wallpaperId,prefs.artworkFit,prefs.artworkPosition);store.subscribe(partial=>{if(['theme','wallpaperId','artworkFit','artworkPosition'].some(key=>Object.hasOwn(partial,key)))store.load().then(p=>scenery(getWorld(p.theme),p.wallpaperId,p.artworkFit,p.artworkPosition))});
  session={playing:false,soundId:prefs.sound,volume:prefs.soundVolume};
  audio('status').catch(()=>renderAudio());
  const id=new URLSearchParams(location.search).get('id');
  if(!id||!/^[-a-f0-9]{36}$/i.test(id))throw Error('Open Aero Reader from a webpage using the toolbar popup.');
  const key=READER_PREFIX+id;entry=(await chrome.storage.session.get(key))[key];
  if(!entry)throw Error('This reading session has expired. Open the original page and choose Aero Reader again.');
  article=normalizeArticle(entry.article);
  $('title').textContent=article.title;document.title=article.title+' — Aero Reader';
  $('source').textContent=new URL(article.url).hostname;
  $('duration').textContent=Math.max(1,Math.ceil(wordCount(article)/220))+' min read (approx.)';
  if(article.lang)$('article').lang=article.lang;$('article').dir='auto';$('title').dir='auto';
  function appendText(el,block){
    let pos=0;
    for(const link of block.links||[]){
      el.append(document.createTextNode(block.text.slice(pos,link.start)));
      const a=document.createElement('a');a.textContent=block.text.slice(link.start,link.end);a.href=link.href;a.target='_blank';a.rel='noopener noreferrer';el.append(a);pos=link.end;
    }
    el.append(document.createTextNode(block.text.slice(pos)));
  }
  let list=null,lastGroup=null,heading=0;
  for(const block of article.blocks){
    let tag=block.kind;if(tag==='h1')tag='h2';
    if(tag==='li'){
      const group=block.list?.group??null,ordered=block.list?.ordered===true;
      if(!list||group!==lastGroup){list=document.createElement(ordered?'ol':'ul');$('article').append(list);lastGroup=group}
      const element=document.createElement('li');if(ordered&&Number.isSafeInteger(block.list.value))element.value=block.list.value;
      appendText(element,block);list.append(element);continue;
    }
    list=null;lastGroup=null;
    const element=document.createElement(tag);appendText(element,block);
    if(/^h[2-6]$/.test(tag)){
      element.id='section-'+(++heading);
      if(heading<=80){const link=document.createElement('a');link.href='#'+element.id;link.textContent=block.text;link.className='level-'+tag.slice(1);$('contents-list').append(link)}
    }
    $('article').append(element);
  }
  $('contents').hidden=heading<2;
  $('original').href=article.url;$('original').target='_blank';$('original').rel='noopener noreferrer';$('end').hidden=false;progress();
}catch(e){$('title').textContent='Reader unavailable';$('status').textContent=e.message;$('return').disabled=true}
