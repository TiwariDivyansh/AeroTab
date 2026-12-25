import {mountLensSettings} from './lens-settings.mjs';
import {getArtwork,importArtwork} from './wallpaper-library.mjs';
import {mountArtworkGallery} from './wallpaper-gallery.mjs';
import { WORLDS,LEGACY,FEATURED,ALL_WORLDS,getWorld,renderWorld,Atmosphere } from './worlds.mjs';
import { Store,normalize,safeURL,searchTarget,id,localDate,download,isExtension,LAYOUT_PRESETS,moveBookmark } from './state.mjs';
import {SessionAudio} from './session-audio.mjs';
import { SOUNDS,TRACKS,getSound,AmbientAudio } from './audio.mjs';
import { findCities,readWeather,siteOrigins } from './services.mjs';

const $=id=>document.getElementById(id);
const element=(name,cls='',value='')=>{const e=document.createElement(name);if(cls)e.className=cls;if(value)e.textContent=value;return e};
const store=new Store();
let state,scene,audio,activePanel='',previousFocus=null,editingLink=null,toastTimer,customWallpaper='',personalName='',artworkToken=0,worldCardsReady=false,artworkGallery;
function toast(message){$('toast').textContent=message;$('toast').hidden=false;clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('toast').hidden=true,3500)}
async function save(partial){state=normalize({...state,...partial});try{await store.set(partial)}catch{toast('Could not save. Check available browser storage.')}return state}
function smallButton(text,label,action){const b=element('button','small-button',text);b.type='button';if(label)b.setAttribute('aria-label',label);b.addEventListener('click',action);return b}
function updateClock(){const date=new Date(),h=date.getHours(),m=date.getMinutes(),s=date.getSeconds();$('time').dateTime=date.toISOString();$('time').textContent=(state.use24Hour?String(h).padStart(2,'0'):h%12||12)+':'+String(m).padStart(2,'0');$('period').textContent=state.use24Hour?'':h<12?'AM':'PM';$('date').textContent=date.toLocaleDateString(undefined,{weekday:'long',month:'long',day:'numeric'});const greeting=h<12?'Good morning':h<18?'Good afternoon':'Good evening';$('greeting').textContent=greeting+(state.userName.trim()?', '+state.userName.trim():'')+'.';if(state.layout.clock&&state.layout.clockStyle==='analog'){const c=$('analog-clock');c.style.setProperty('--hour',(h%12*30+m*.5)+'deg');c.style.setProperty('--minute',(m*6+s*.1)+'deg');c.style.setProperty('--second',(s*6)+'deg');c.setAttribute('aria-label','Analog clock: '+date.toLocaleTimeString(undefined,{hour:'numeric',minute:'2-digit'}))}}
// Draw the active artwork without overlays so it is easy to judge its composition.
let previewKey='';
function renderWorldPreview(){
  if(activePanel!=='worlds')return;
  const w=getWorld(state.theme),image=$('world-preview-image'),canvas=$('world-preview-canvas');
  $('world-preview-name').textContent=customWallpaper?(personalName||'Personal wallpaper'):w.name;
  $('world-preview-genre').textContent=customWallpaper?'Your artwork · '+w.genre:w.genre;
  const src=customWallpaper||w.optimized||(w.file?'wallpapers/'+w.file:'');
  image.style.objectFit=state.artworkFit;
  image.style.objectPosition=state.artworkPosition+' center';
  const key=src||w.id;
  if(key===previewKey)return;
  previewKey=key;
  if(src){
    canvas.hidden=true;image.hidden=false;
    image.onerror=()=>{if(previewKey!==key)return;image.onerror=null;if(w.thumb&&!customWallpaper&&image.getAttribute('src')!==w.thumb){image.src=w.thumb;return}image.hidden=true;canvas.hidden=false;renderWorld(canvas,w,960,540,1)};
    image.src=src;
  }else{
    image.onerror=null;image.hidden=true;image.removeAttribute('src');canvas.hidden=false;
    renderWorld(canvas,w,960,540,1);
  }
}
function updateWorld(){
  const w=getWorld(state.theme);document.body.classList.toggle('dark',w.dark);document.body.dataset.world=w.id;document.body.dataset.aesthetic=w.genre;document.body.style.setProperty('--accent',w.accent);$('world-name').textContent=customWallpaper?(personalName||'Personal wallpaper'):w.name;$('world-genre').textContent=customWallpaper?'Your scenery · '+w.genre:w.genre;
  const current=ALL_WORLDS.indexOf(w),next=ALL_WORLDS[(current+1)%ALL_WORLDS.length];$('world-count').textContent=(current+1)+' of '+ALL_WORLDS.length;$('next-world').style.setProperty('--preview',next.preview);$('next-world').title='Next world: '+next.name;scene.set(w,customWallpaper);
  document.querySelectorAll('.theme-card[data-world]').forEach(btn=>{const selected=btn.dataset.world===w.id&&!customWallpaper;btn.classList.toggle('active',selected);btn.setAttribute('aria-pressed',String(selected))});artworkGallery?.updateSelection();renderWorldPreview();
}
function forgetLegacyArtwork(){try{localStorage.removeItem('aerotab_v2_wallpaper');localStorage.removeItem('aerotab_custom_wallpaper')}catch{}}
async function refreshArtwork(fallback=''){
  const token=++artworkToken;let url=fallback,name='';
  if(state.wallpaperId)try{const item=await getArtwork(state.wallpaperId);if(item?.image){url=URL.createObjectURL(item.image);name=item.name}}catch{}
  if(token!==artworkToken){if(url.startsWith('blob:'))URL.revokeObjectURL(url);return}
  if(customWallpaper.startsWith('blob:'))URL.revokeObjectURL(customWallpaper);
  customWallpaper=url;personalName=name;if(scene)updateWorld();
}
async function selectPersonal(item){forgetLegacyArtwork();await save({theme:getWorld(item.theme).id,wallpaperId:item.id});await refreshArtwork();if(state.soundFollowsWorld)await syncWorldSound()}
async function clearPersonal(){forgetLegacyArtwork();await save({wallpaperId:null});await refreshArtwork()}
async function selectWorld(w){forgetLegacyArtwork();await save({theme:w.id,wallpaperId:null});await refreshArtwork();if(state.soundFollowsWorld)await syncWorldSound()}
function makeWorldCards(){if(!LEGACY.length){$('archive-collection').hidden=true;$('archive-rights').hidden=true;}
  if(worldCardsReady)return;
  worldCardsReady=true;
  for(const genre of new Set(ALL_WORLDS.map(w=>w.genre))){const option=element('option','',genre);option.value=genre;$('world-filter').append(option)}
  for(const [worlds,container] of [[LEGACY,$('theme-grid')],[WORLDS,$('living-grid')]])for(const w of worlds){
    const button=element('button','theme-card');button.type='button';button.dataset.world=w.id;button.dataset.genre=w.genre;
    if(w.file){const img=element('img');img.src=w.thumb;img.alt='';img.loading='lazy';img.decoding='async';button.append(img)}else{const canvas=element('canvas');canvas.setAttribute('aria-hidden','true');renderWorld(canvas,w,480,270,1);button.append(canvas)}
    const copy=element('div');copy.append(element('strong','',w.name),element('small','',w.genre));button.append(copy);button.addEventListener('click',()=>selectWorld(w));const selected=state.theme===w.id&&!customWallpaper;button.classList.toggle('active',selected);button.setAttribute('aria-pressed',String(selected));container.append(button)
  }
}
function filterWorlds(){
  const filter=$('world-filter').value;
  for(const card of document.querySelectorAll('.theme-card[data-world]'))card.hidden=filter!=='all'&&card.dataset.genre!==filter;
  for(const id of ['archive-collection','living-collection'])$(id).hidden=!$(id).querySelector('.theme-card:not([hidden])');
}
let lensSettings;
function openPanel(name){
  if(!['worlds','sound','focus','links','settings'].includes(name))name='settings';
  const wasClosed=$('panel').hidden;
  if(wasClosed){previousFocus=document.activeElement;$('panel').hidden=false;$('panel-backdrop').hidden=false;$('shell').inert=true}
  activePanel=name;document.body.dataset.panel=name;$('panel-title').textContent={worlds:'Worlds',sound:'Sound',focus:'Focus',links:'Quick links',settings:'Customize'}[name];
  document.querySelectorAll('.panel-page').forEach(p=>p.hidden=p.id!==name+'-panel');document.querySelectorAll('[data-tab]').forEach(b=>{b.setAttribute('aria-selected',String(b.dataset.tab===name));b.setAttribute('role','tab');b.setAttribute('aria-controls',b.dataset.tab+'-panel')});
  document.querySelector('.panel-tabs').setAttribute('role','tablist');document.querySelector('.panel-scroll').scrollTop=0;
  if(name==='worlds'){makeWorldCards();renderArtworkControls();artworkGallery?.open()}if(name==='focus')renderFocus();if(name==='links'){renderLinkManager();renderLayoutControls()}if(name==='settings'){renderSettings();syncSites();lensSettings?.refresh()}
  if(wasClosed)$('close-panel').focus()
}
function closePanel(){if($('panel').hidden)return;$('panel').hidden=true;$('panel-backdrop').hidden=true;$('shell').inert=false;activePanel='';delete document.body.dataset.panel;if(previousFocus?.isConnected&&!previousFocus.closest('[hidden]'))previousFocus.focus();else $('open-settings').focus()}
function scenic(on){document.body.classList.toggle('scenic',on);$('leave-scenic').hidden=!on;$('scenic').setAttribute('aria-pressed',String(on));$('shell').inert=on;if(on)$('leave-scenic').focus();else $('scenic').focus()}
function keyHandler(e){
  if(e.key==='Escape'){if(activePanel)closePanel();else if(document.body.classList.contains('scenic'))scenic(false);return}
  if(activePanel&&document.activeElement?.matches('[data-tab]')&&['ArrowLeft','ArrowRight','Home','End'].includes(e.key)){
    const tabs=[...document.querySelectorAll('[data-tab]')],i=tabs.indexOf(document.activeElement);
    const next=e.key==='Home'?0:e.key==='End'?tabs.length-1:(i+(e.key==='ArrowRight'?1:-1)+tabs.length)%tabs.length;e.preventDefault();openPanel(tabs[next].dataset.tab);tabs[next].focus();return
  }
  if(activePanel&&e.key==='Tab'){const items=[...$('panel').querySelectorAll('button:not(:disabled),input:not(:disabled),textarea,select,summary,a[href],[tabindex="0"]')].filter(el=>el.getClientRects().length>0);if(items.length){const first=items[0],last=items.at(-1);if(e.shiftKey&&document.activeElement===first){e.preventDefault();last.focus()}else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus()}}return}
  if(!activePanel&&state.layout.search&&!document.body.classList.contains('scenic')&&((e.key==='/'&&!['INPUT','TEXTAREA','SELECT'].includes(document.activeElement?.tagName))||((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'))){e.preventDefault();$('search').focus();$('search').select()}
}
const linkIcons={google:['G','#e9f7ff'],youtube:['▶','#f5b5b4'],github:['GH','#cddce8'],mail:['✉','#ffddab'],reddit:['r','#ffce9b']};
function linkGem(b){const [symbol,color]=linkIcons[b.id]||[b.label.slice(0,2).toUpperCase(),'#b3e7e1'];const gem=element('span','link-gem',symbol);gem.style.setProperty('--link-color',color);gem.setAttribute('aria-hidden','true');return gem}
function renderLinks(){
  const box=$('quick-links');box.replaceChildren();
  box.hidden=!state.layout.links||!state.bookmarks.length;
  for(const b of state.bookmarks.slice(0,7)){const link=element('a','quick-link');link.href=b.url;link.title=b.label;link.append(linkGem(b),element('span','',b.label));box.append(link)}
  const more=state.bookmarks.length>7,add=element('button','quick-link add-link');add.type='button';add.setAttribute('aria-label',more?'Manage all quick links':'Manage quick links');add.append(element('span','link-gem',more?'…':'+'),element('span','',more?'All links':'Manage'));add.addEventListener('click',()=>openPanel('links'));box.append(add)
}
function renderLinkManager(){
  const box=$('bookmark-manager');box.replaceChildren();$('clear-links').hidden=state.bookmarks.length<2;
  if(!state.bookmarks.length){box.append(element('p','empty-links','No quick links yet. Add your first site below.'));return}
  state.bookmarks.forEach((b,i)=>{
    const row=element('div','manager-row'),link=element('a','manager-title',b.label),host=element('small','manager-host',new URL(b.url).hostname);
    link.href=b.url;link.title=b.url;link.append(host);
    const move=delta=>async()=>{await save({bookmarks:moveBookmark(state.bookmarks,b.id,delta)});renderLinks();renderLinkManager();const target=box.children[i+delta];const control=target?.querySelector(delta<0?'[data-move="up"]':'[data-move="down"]');(control?.disabled?target.querySelector('a'):control)?.focus()};
    const up=smallButton('↑','Move '+b.label+' up',move(-1)),down=smallButton('↓','Move '+b.label+' down',move(1));up.disabled=i===0;down.disabled=i===state.bookmarks.length-1;up.dataset.move='up';down.dataset.move='down';
    row.append(link,up,down,smallButton('Edit','Edit '+b.label,()=>{editingLink=b.id;$('bookmark-label').value=b.label;$('bookmark-url').value=b.url;$('bookmark-submit').textContent='Save link';$('bookmark-cancel').hidden=false;$('bookmark-label').focus()}),smallButton('×','Remove '+b.label,async()=>{if(editingLink===b.id)cancelLinkEdit();await save({bookmarks:state.bookmarks.filter(x=>x.id!==b.id)});renderLinks();renderLinkManager();applyLayout()}));box.append(row)
  })
}
function cancelLinkEdit(){editingLink=null;$('bookmark-form').reset();$('bookmark-submit').textContent='Add link';$('bookmark-cancel').hidden=true}
function renderFocus(){
  $('intention').value=state.lastFocusDate===localDate()?state.focusText:'';$('notes').value=state.stickyNotesContent;
  const tasks=$('task-list');tasks.replaceChildren();$('task-count').textContent=state.tasks.filter(t=>t.done).length+' / '+state.tasks.length+' done';
  state.tasks.forEach(t=>{const li=element('li'),label=element('label',t.done?'done':'');const check=element('input');check.type='checkbox';check.checked=t.done;check.addEventListener('change',async()=>{await save({tasks:state.tasks.map(x=>x.id===t.id?{...x,done:check.checked}:x)});renderFocus()});label.append(check,document.createTextNode(t.text));li.append(label,smallButton('×','Remove task '+t.text,async()=>{await save({tasks:state.tasks.filter(x=>x.id!==t.id)});renderFocus()}));tasks.append(li)});
  const journal=$('journal-list');journal.replaceChildren();state.diaryEntries.forEach(entry=>{const li=element('li'),time=element('time','',new Date(entry.timestamp).toLocaleString());li.append(time,smallButton('×','Remove journal entry',async()=>{await save({diaryEntries:state.diaryEntries.filter(e=>e.id!==entry.id)});renderFocus()}),element('p','',entry.text));journal.append(li)});
}
function applyLayout(){
  const l=state.layout,body=document.body;
  body.dataset.alignment=l.alignment;body.dataset.compact=String(!l.sound&&!l.focus&&!l.sceneInfo);body.style.setProperty('--clock-scale',String(l.clockSize/100));body.style.setProperty('--veil',String(l.veil/100));
  $('digital-clock').hidden=!l.clock||l.clockStyle!=='digital';$('analog-clock').hidden=!l.clock||l.clockStyle!=='analog';$('date').hidden=!l.date;document.querySelector('.clock-block').hidden=!l.clock&&!l.date;
  $('greeting').hidden=!l.greeting;$('search-form').hidden=!l.search;$('quick-links').hidden=!l.links||!state.bookmarks.length;$('weather-button').hidden=!l.weather;$('sound-quick').hidden=!l.sound;document.querySelector('.dock [data-panel="focus"]').hidden=!l.focus;document.querySelector('.dock [data-panel="sound"]').hidden=!l.sound;document.querySelector('.world-caption').hidden=!l.sceneInfo;$('next-world').hidden=!l.sceneInfo;document.querySelector('.brand').hidden=!l.brand;
  body.dataset.hasContent=String(l.clock||l.date||l.greeting||l.search||(l.links&&state.bookmarks.length>0));updateClock();
}
function renderLayoutControls(){
  for(const control of document.querySelectorAll('[data-layout]')){const value=state.layout[control.dataset.layout];if(control.type==='checkbox')control.checked=value;else control.value=value}
  for(const btn of document.querySelectorAll('[data-layout-preset]')){const preset=LAYOUT_PRESETS[btn.dataset.layoutPreset],active=Object.keys(preset).every(k=>preset[k]===state.layout[k]);btn.setAttribute('aria-pressed',String(active))}
}
function renderArtworkControls(){
  $('artwork-fit').value=state.artworkFit;$('artwork-position').value=state.artworkPosition;
  $('custom-background').style.backgroundSize=state.artworkFit;$('custom-background').style.backgroundPosition=state.artworkPosition+' center';renderWorldPreview();
}
function updateAppearance(){document.body.dataset.motion=String(state.motion);document.body.dataset.contrast=String(state.highContrastBackplates);scene.setMotion(state.motion&&!matchMedia('(prefers-reduced-motion: reduce)').matches);applyLayout();renderArtworkControls()}
function renderSettings(){$('name').value=state.userName;$('time-format').checked=state.use24Hour;$('motion').checked=state.motion;$('contrast').checked=state.highContrastBackplates;$('weather-unit').value=state.weatherUnit;$('city').value=state.weatherLocation?.name||'';renderLayoutControls()}
async function syncWorldSound(){if(audio.sound.id!==state.sound)try{await audio.select(getSound(state.sound))}catch(e){toast(e.message)}renderSound()}
function renderSound(){
  const s=audio.sound;$('sound-follow-world').checked=state.soundFollowsWorld;$('volume').value=audio.volume;$('ambient-title').textContent=s.name;$('ambient-status').textContent=(s.file?'Music':'Ambient sound')+' · '+(audio.playing?'playing':'paused');$('sound-hero-name').textContent=s.name;$('sound-hero-label').textContent=s.description;$('sound-toggle').textContent=audio.playing?'Pause':'Play';$('play-symbol').textContent=audio.playing?'Ⅱ':'▶';$('waveform').classList.toggle('playing',audio.playing);document.querySelectorAll('.preset-button').forEach(b=>{b.classList.toggle('active',b.dataset.sound===s.id);b.setAttribute('aria-pressed',String(b.dataset.sound===s.id))})
}
function makeSoundButtons(){if(!TRACKS.length)$('legacy-tracks').closest('details').hidden=true;for(const [list,box] of [[SOUNDS,$('sound-presets')],[TRACKS,$('legacy-tracks')]])for(const s of list){const b=element('button','preset-button');b.type='button';b.dataset.sound=s.id;const copy=element('span','preset-copy');copy.append(element('strong','',s.name),element('small','',s.description));b.append(element('span','preset-icon',s.icon),copy);b.addEventListener('click',async()=>{try{await save({sound:s.id,soundFollowsWorld:false});await audio.select(s);renderSound()}catch(e){toast(e.message)}});box.append(b)}}
async function toggleAudio(){try{await audio.toggle()}catch(e){toast(e.message)}}
let weatherRequest=0;
async function refreshWeather(force=false){
  const loc=state.weatherLocation,token=++weatherRequest;
  if(!state.layout.weather)return;
  if(!loc){$('weather-value').textContent='Weather';$('weather-place').textContent='Set your city';$('weather-icon').textContent='☀';return}
  $('weather-place').textContent=loc.name;$('weather-value').textContent='Loading…';
  try{const data=await readWeather(loc,state.weatherUnit,force);if(token!==weatherRequest)return;$('weather-value').textContent=data.temperature;$('weather-icon').textContent=data.icon;$('weather-button').setAttribute('aria-label','Weather in '+loc.name+': '+data.temperature)}catch{if(token===weatherRequest)$('weather-value').textContent='Unavailable'}
}
async function findCity(query){const box=$('city-results');box.textContent='Finding cities…';try{const places=await findCities(query);box.replaceChildren();for(const place of places){const b=element('button','city-choice',place.name);b.type='button';b.addEventListener('click',async()=>{await save({weatherLocation:place});$('city').value=place.name;box.replaceChildren();refreshWeather(true)});box.append(b)}if(!box.children.length)box.textContent='No matching cities.'}catch{box.textContent='Could not look up cities. Try again when online.'}}
async function syncSites(){
  const switches=document.querySelectorAll('.site-switch');if(!isExtension()){switches.forEach(s=>s.disabled=true);$('site-status').textContent='Website styling is available in the installed browser extension.';return}
  try{const response=await chrome.runtime.sendMessage({type:'site-status'});switches.forEach(s=>s.checked=Boolean(response?.[s.dataset.site]));$('site-status').textContent=''}catch{$('site-status').textContent='Website styling is unavailable.'}
}
async function setSite(input){
  const site=input.dataset.site,enabled=input.checked;input.disabled=true;
  try{if(enabled&&!await chrome.permissions.request({origins:siteOrigins[site]}))throw Error('Permission was not granted.');
    const result=await chrome.runtime.sendMessage({type:'site-toggle',site,enabled});if(!result?.ok)throw Error(result?.error||'Could not update site styling');
    $('site-status').textContent=enabled?'Enabled. Refresh the website to see its Aero skin.':'Disabled. Refresh the website to clear its styling.';
  }catch(e){input.checked=!enabled;$('site-status').textContent=e.message}finally{input.disabled=false}
}
function bind(){
  $('search-form').addEventListener('submit',e=>{e.preventDefault();const url=searchTarget($('search').value,state.engine);if(url)location.assign(url)});$('engine').addEventListener('change',()=>save({engine:$('engine').value}));
  $('open-settings').addEventListener('click',()=>openPanel('settings'));$('weather-button').addEventListener('click',()=>{openPanel('settings');$('weather-settings').scrollIntoView({block:'nearest'})});
  $('world-filter').addEventListener('change',filterWorlds);
  $('preview-scenic').addEventListener('click',()=>{closePanel();scenic(true)});
  document.querySelectorAll('[data-panel],[data-tab]').forEach(b=>b.addEventListener('click',()=>openPanel(b.dataset.panel||b.dataset.tab)));$('close-panel').addEventListener('click',closePanel);$('panel-backdrop').addEventListener('click',closePanel);document.addEventListener('keydown',keyHandler);
  $('scenic').addEventListener('click',()=>scenic(true));$('leave-scenic').addEventListener('click',()=>scenic(false));$('next-world').addEventListener('click',()=>selectWorld(ALL_WORLDS[(ALL_WORLDS.findIndex(w=>w.id===state.theme)+1)%ALL_WORLDS.length]));
  document.addEventListener('pointerdown',e=>{if(!e.target.closest('button,a,input,textarea,select,#panel,label,summary')&&!activePanel)scene.ripple(e.clientX,e.clientY)});
  $('sound-follow-world').addEventListener('change',async e=>{const follow=e.target.checked;await save({soundFollowsWorld:follow,sound:state.sound});if(follow)await syncWorldSound();else renderSound()});
  $('sound-quick').addEventListener('click',toggleAudio);$('sound-toggle').addEventListener('click',toggleAudio);$('volume').addEventListener('input',()=>{audio.setVolume(Number($('volume').value));save({soundVolume:audio.volume})});
  $('audio-input').addEventListener('change',async e=>{const f=e.target.files[0];if(f)try{await save({sound:state.sound,soundFollowsWorld:false});await audio.loadFile(f);renderSound()}catch(err){toast(err.message)}e.target.value=''});
  $('name').addEventListener('input',()=>{save({userName:$('name').value});updateClock()});for(const [input,key] of [['time-format','use24Hour'],['motion','motion'],['contrast','highContrastBackplates']])$(input).addEventListener('change',()=>{save({[key]:$(input).checked});updateAppearance()});
  matchMedia('(prefers-reduced-motion: reduce)').addEventListener('change',updateAppearance);
  $('bookmark-form').addEventListener('submit',async e=>{e.preventDefault();const url=safeURL($('bookmark-url').value);if(!url){toast('Enter a valid HTTP or HTTPS URL.');return}const label=$('bookmark-label').value.trim()||new URL(url).hostname.replace(/^www\./,'').slice(0,40);if(!editingLink&&state.bookmarks.length>=40){toast('You can save up to 40 links.');return}const bookmarks=editingLink?state.bookmarks.map(b=>b.id===editingLink?{...b,label,url}:b):[...state.bookmarks,{id:id(),label,url}];await save({bookmarks});cancelLinkEdit();renderLinks();renderLinkManager();applyLayout()});$('bookmark-cancel').addEventListener('click',cancelLinkEdit);
  const setLayout=async next=>{const hadWeather=state.layout.weather;await save({layout:next});applyLayout();renderLayoutControls();if(hadWeather!==state.layout.weather)refreshWeather()};
  for(const control of document.querySelectorAll('[data-layout]'))control.addEventListener('change',()=>setLayout({...state.layout,[control.dataset.layout]:control.type==='checkbox'?control.checked:control.type==='range'?Number(control.value):control.value}));
  for(const btn of document.querySelectorAll('[data-layout-preset]'))btn.addEventListener('click',()=>setLayout({...LAYOUT_PRESETS[btn.dataset.layoutPreset]}));
  $('clear-links').addEventListener('click',async()=>{if(!confirm('Remove all '+state.bookmarks.length+' quick links from AeroTab?'))return;await save({bookmarks:[]});cancelLinkEdit();renderLinks();renderLinkManager();applyLayout()});
  for(const [control,key] of [['artwork-fit','artworkFit'],['artwork-position','artworkPosition']])$(control).addEventListener('change',async()=>{await save({[key]:$(control).value});renderArtworkControls()});
  $('intention').addEventListener('input',()=>save({focusText:$('intention').value,lastFocusDate:localDate()}));$('notes').addEventListener('input',()=>save({stickyNotesContent:$('notes').value}));
  $('task-form').addEventListener('submit',async e=>{e.preventDefault();const text=$('task-input').value.trim();if(!text||state.tasks.length>=500)return;await save({tasks:[...state.tasks,{id:id(),text,done:false,createdAt:Date.now()}]});$('task-input').value='';renderFocus()});
  $('journal-form').addEventListener('submit',async e=>{e.preventDefault();const text=$('journal').value.trim();if(!text)return;await save({diaryEntries:[{id:id(),text,timestamp:Date.now()},...state.diaryEntries].slice(0,500)});$('journal').value='';renderFocus();toast('Journal entry saved')});$('export-journal').addEventListener('click',()=>download('aerotab-journal.md',state.diaryEntries.map(e=>'## '+new Date(e.timestamp).toLocaleString()+'\n\n'+e.text).join('\n\n---\n\n'),'text/markdown'));
  $('city-form').addEventListener('submit',e=>{e.preventDefault();const q=$('city').value.trim();if(q)findCity(q)});$('weather-unit').addEventListener('change',async()=>{await save({weatherUnit:$('weather-unit').value});refreshWeather(true)});$('clear-weather').addEventListener('click',async()=>{await save({weatherLocation:null});$('city').value='';refreshWeather()});document.querySelectorAll('.site-switch').forEach(s=>s.addEventListener('change',()=>setSite(s)));
  $('export-settings').addEventListener('click',()=>download('aerotab-backup.json',JSON.stringify({version:2,...state},null,2)));
  $('import-settings').addEventListener('change',async e=>{try{const f=e.target.files[0];if(!f)return;if(f.size>6e6)throw Error('Backup is too large.');const data=JSON.parse(await f.text());if(!data||typeof data!=='object'||Array.isArray(data)||!('theme' in data))throw Error('Select a valid AeroTab JSON backup.');await save(normalize(data));await refreshArtwork();await applyState();toast('Backup imported')}catch(err){toast(err.message)}finally{e.target.value=''}});

}
async function applyState(){updateWorld();updateAppearance();renderLinks();$('engine').value=state.engine;$('volume').value=state.soundVolume;audio.setVolume(state.soundVolume);if(audio.sound.id!==state.sound)await audio.select(getSound(state.sound));renderSound();renderSettings();renderFocus();if(activePanel==='links')renderLinkManager();refreshWeather()}
async function init(){
  try{state=await store.load()}catch{state=normalize();toast('Storage is unavailable. Changes may not be saved.')}
  let legacyArtwork='';
  try{const image=localStorage.getItem('aerotab_v2_wallpaper')||localStorage.getItem('aerotab_custom_wallpaper');if(image?.startsWith('data:image/')&&!state.wallpaperId)legacyArtwork=image}catch{}
  if(legacyArtwork)try{const blob=await (await fetch(legacyArtwork)).blob(),item=await importArtwork(blob,state.theme,'Imported wallpaper');await save({wallpaperId:item.id});forgetLegacyArtwork();legacyArtwork=''}catch{}
  await refreshArtwork(legacyArtwork);
  scene=new Atmosphere($('landscape'),$('atmosphere'),$('custom-background'));audio=isExtension()?new SessionAudio($('local-audio'),renderSound):new AmbientAudio($('local-audio'),renderSound);await audio.init?.(getSound(state.sound),state.soundVolume);makeSoundButtons();lensSettings=mountLensSettings();artworkGallery=mountArtworkGallery({state:()=>state,select:selectPersonal,clear:clearPersonal,notify:toast});bind();await applyState();setInterval(updateClock,1000);
  const initialPanel=new URLSearchParams(location.search).get('panel');if(['worlds','sound','focus','links','settings'].includes(initialPanel))openPanel(initialPanel);
  store.subscribe(partial=>{
    const old=state;state=normalize({...state,...partial});if(old.theme!==state.theme||old.wallpaperId!==state.wallpaperId)refreshArtwork();if(old.userName!==state.userName||old.use24Hour!==state.use24Hour||old.motion!==state.motion||old.highContrastBackplates!==state.highContrastBackplates)updateAppearance();
    if(JSON.stringify(old.layout)!==JSON.stringify(state.layout)){applyLayout();renderLayoutControls();if(old.layout.weather!==state.layout.weather)refreshWeather()}
    if(old.artworkFit!==state.artworkFit||old.artworkPosition!==state.artworkPosition)renderArtworkControls();
    if(JSON.stringify(old.bookmarks)!==JSON.stringify(state.bookmarks)){renderLinks();applyLayout();if(activePanel==='links')renderLinkManager()}if(audio instanceof SessionAudio&&!audio.localMode&&!audio.playing){if(old.sound!==state.sound){audio.sound=getSound(state.sound);renderSound()}if(old.soundVolume!==state.soundVolume){audio.volume=state.soundVolume;$('volume').value=audio.volume}}if(old.soundFollowsWorld!==state.soundFollowsWorld)renderSound();if(!isExtension()&&state.soundFollowsWorld&&old.sound!==state.sound)syncWorldSound();if(old.engine!==state.engine)$('engine').value=state.engine;
  });
}
init().catch(e=>{console.error('AeroTab initialization failed',e);toast('AeroTab could not initialize. See browser console for details.')});
