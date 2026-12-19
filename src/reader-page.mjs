import {Store} from './state.mjs';
import {getWorld} from './worlds.mjs';
import {getSound} from './audio.mjs';
import {READER_PREFIX,normalizeArticle,wordCount} from './reader.mjs';
const $=id=>document.getElementById(id),root=document.documentElement;
let size=20,sans=false,dark=false,entry,article,session={playing:false,soundId:'clear-skies',volume:.35};
const prefKey='aerotab.reader.preferences';
try{const p=JSON.parse(localStorage.getItem(prefKey)||'{}');if(Number.isFinite(p.size))size=Math.max(16,Math.min(30,p.size));sans=p.sans===true;dark=p.dark===true}catch{}
function apply(){
  root.style.setProperty('--size',size+'px');root.classList.toggle('sans',sans);root.classList.toggle('dark',dark);
  $('font').setAttribute('aria-pressed',String(sans));$('paper').setAttribute('aria-pressed',String(dark));
  $('smaller').disabled=size<=16;$('larger').disabled=size>=30;
  try{localStorage.setItem(prefKey,JSON.stringify({size,sans,dark}))}catch{}
}
$('smaller').onclick=()=>{size=Math.max(16,size-2);apply()};
$('larger').onclick=()=>{size=Math.min(30,size+2);apply()};
$('font').onclick=()=>{sans=!sans;apply()};
$('paper').onclick=()=>{dark=!dark;apply()};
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
function scenery(world){
  const url=world.optimized||(world.file?'wallpapers/'+world.file:null);
  $('scenery').style.background=url?'linear-gradient(120deg,#072e4a30,#286d7c12),url("'+url+'") center / cover':world.preview;
  root.style.setProperty('--world-accent',world.dark?'#08778b':world.accent||'#057c99');
}
try{
  const prefs=await new Store().load();scenery(getWorld(prefs.theme));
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
  let list=null;
  for(const block of article.blocks){
    let tag=block.kind;if(tag==='h1')tag='h2';
    if(tag==='li'){if(!list){list=document.createElement('ul');$('article').append(list)}const element=document.createElement('li');element.textContent=block.text;list.append(element);continue}
    list=null;const element=document.createElement(tag);element.textContent=block.text;$('article').append(element);
  }
  $('original').href=article.url;$('original').target='_blank';$('original').rel='noopener noreferrer';$('end').hidden=false;progress();
}catch(e){$('title').textContent='Reader unavailable';$('status').textContent=e.message;$('return').disabled=true}
