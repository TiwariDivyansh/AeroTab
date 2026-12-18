import { WORLDS,LEGACY,FEATURED,ALL_WORLDS,getWorld,renderWorld,Atmosphere } from './worlds.mjs';
import { Store,normalize,safeURL,searchTarget,id,localDate,download,isExtension } from './state.mjs';
import { SOUNDS,TRACKS,getSound,AmbientAudio } from './audio.mjs';
import { findCities,readWeather,siteOrigins } from './services.mjs';

const $=id=>document.getElementById(id);
const element=(name,cls='',value='')=>{const e=document.createElement(name);if(cls)e.className=cls;if(value)e.textContent=value;return e};
const store=new Store();
let state,scene,audio,activePanel='',previousFocus=null,editingLink=null,toastTimer,customWallpaper='';
function toast(message){$('toast').textContent=message;$('toast').hidden=false;clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('toast').hidden=true,3500)}
async function save(partial){state=normalize({...state,...partial});try{await store.set(partial)}catch{toast('Could not save. Check available browser storage.')}return state}
function smallButton(text,label,action){const b=element('button','small-button',text);b.type='button';if(label)b.setAttribute('aria-label',label);b.addEventListener('click',action);return b}
function updateClock(){const date=new Date(),h=date.getHours();$('time').dateTime=date.toISOString();$('time').textContent=(state.use24Hour?String(h).padStart(2,'0'):h%12||12)+':'+String(date.getMinutes()).padStart(2,'0');$('period').textContent=state.use24Hour?'':h<12?'AM':'PM';$('date').textContent=date.toLocaleDateString(undefined,{weekday:'long',month:'long',day:'numeric'});const greeting=h<12?'Good morning':h<18?'Good afternoon':'Good evening';$('greeting').textContent=greeting+(state.userName.trim()?', '+state.userName.trim():'')+'.'}
function updateWorld(){
  const w=getWorld(state.theme);document.body.classList.toggle('dark',w.dark);document.body.dataset.world=w.id;document.body.style.setProperty('--accent',w.accent);$('world-name').textContent=customWallpaper?'Personal wallpaper':w.name;$('world-genre').textContent=customWallpaper?'Your scenery':w.genre;
  const current=ALL_WORLDS.indexOf(w),next=ALL_WORLDS[(current+1)%ALL_WORLDS.length];$('world-count').textContent=(current+1)+' of '+ALL_WORLDS.length;$('next-world').style.setProperty('--preview',next.preview);$('next-world').title='Next world: '+next.name;scene.set(w,customWallpaper);
  document.querySelectorAll('.theme-card').forEach(btn=>{const selected=btn.dataset.world===w.id&&!customWallpaper;btn.classList.toggle('active',selected);btn.setAttribute('aria-pressed',String(selected))});
}
async function selectWorld(w){customWallpaper='';try{localStorage.removeItem('aerotab_v2_wallpaper')}catch{}await save({theme:w.id});updateWorld()}
function makeWorldCards(){
  for(const [worlds,container] of [[FEATURED,$('theme-grid')],[LEGACY.slice(6),$('legacy-grid')],[WORLDS,$('living-grid')]])for(const w of worlds){
    const button=element('button','theme-card');button.type='button';button.dataset.world=w.id;
    if(w.file){const img=element('img');img.src='wallpapers/'+w.file;img.alt='';img.loading='lazy';button.append(img)}else{const canvas=element('canvas');canvas.setAttribute('aria-hidden','true');renderWorld(canvas,w,286,157,1);button.append(canvas)}
    const copy=element('div');copy.append(element('strong','',w.name),element('small','',w.genre));button.append(copy);button.addEventListener('click',()=>selectWorld(w));container.append(button)
  }
}
function openPanel(name){
  if(!['worlds','sound','focus','settings'].includes(name))name='settings';
  const wasClosed=$('panel').hidden;
  if(wasClosed){previousFocus=document.activeElement;$('panel').hidden=false;$('panel-backdrop').hidden=false;$('shell').inert=true}
  activePanel=name;$('panel-title').textContent={worlds:'Worlds',sound:'Sound',focus:'Focus',settings:'Customize'}[name];
  document.querySelectorAll('.panel-page').forEach(p=>p.hidden=p.id!==name+'-panel');document.querySelectorAll('[data-tab]').forEach(b=>{b.setAttribute('aria-selected',String(b.dataset.tab===name));b.setAttribute('role','tab');b.setAttribute('aria-controls',b.dataset.tab+'-panel')});
  document.querySelector('.panel-tabs').setAttribute('role','tablist');document.querySelector('.panel-scroll').scrollTop=0;
  if(name==='focus')renderFocus();if(name==='settings'){renderSettings();syncSites()}
  if(wasClosed)$('close-panel').focus()
}
function closePanel(){if($('panel').hidden)return;$('panel').hidden=true;$('panel-backdrop').hidden=true;$('shell').inert=false;activePanel='';previousFocus?.focus()}
function scenic(on){document.body.classList.toggle('scenic',on);$('leave-scenic').hidden=!on;$('scenic').setAttribute('aria-pressed',String(on));$('shell').inert=on;if(on)$('leave-scenic').focus();else $('scenic').focus()}
function keyHandler(e){
  if(e.key==='Escape'){if(activePanel)closePanel();else if(document.body.classList.contains('scenic'))scenic(false);return}
  if(activePanel&&document.activeElement?.matches('[data-tab]')&&['ArrowLeft','ArrowRight','Home','End'].includes(e.key)){
    const tabs=[...document.querySelectorAll('[data-tab]')],i=tabs.indexOf(document.activeElement);
    const next=e.key==='Home'?0:e.key==='End'?tabs.length-1:(i+(e.key==='ArrowRight'?1:-1)+tabs.length)%tabs.length;e.preventDefault();openPanel(tabs[next].dataset.tab);tabs[next].focus();return
  }
  if(activePanel&&e.key==='Tab'){const items=[...$('panel').querySelectorAll('button:not(:disabled),input:not(:disabled),textarea,select,summary,a[href],[tabindex="0"]')].filter(el=>el.getClientRects().length>0);if(items.length){const first=items[0],last=items.at(-1);if(e.shiftKey&&document.activeElement===first){e.preventDefault();last.focus()}else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus()}}return}
  if(!activePanel&&!document.body.classList.contains('scenic')&&((e.key==='/'&&!['INPUT','TEXTAREA','SELECT'].includes(document.activeElement?.tagName))||((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'))){e.preventDefault();$('search').focus();$('search').select()}
}
const linkIcons={google:['G','#e9f7ff'],youtube:['▶','#f5b5b4'],github:['GH','#cddce8'],mail:['✉','#ffddab'],reddit:['r','#ffce9b']};
function linkGem(b){const [symbol,color]=linkIcons[b.id]||[b.label.slice(0,2).toUpperCase(),'#b3e7e1'];const gem=element('span','link-gem',symbol);gem.style.setProperty('--link-color',color);gem.setAttribute('aria-hidden','true');return gem}
function renderLinks(){
  const box=$('quick-links');box.replaceChildren();
  for(const b of state.bookmarks.slice(0,7)){const link=element('a','quick-link');link.href=b.url;link.title=b.label;link.append(linkGem(b),element('span','',b.label));box.append(link)}
  const more=state.bookmarks.length>=7,add=element('button','quick-link add-link');add.type='button';add.setAttribute('aria-label',more?'Manage all quick links':'Add quick link');add.append(element('span','link-gem',more?'…':'+'),element('span','',more?'All links':'Add link'));add.addEventListener('click',()=>{openPanel('settings');(more?$('bookmark-manager'):$('bookmark-form')).scrollIntoView({block:'nearest'});if(!more)$('bookmark-label').focus()});box.append(add)
}
function renderLinkManager(){
  const box=$('bookmark-manager');box.replaceChildren();state.bookmarks.forEach(b=>{const row=element('div','manager-row'),link=element('a','manager-title',b.label);link.href=b.url;link.title=b.url;row.append(link,smallButton('Edit','Edit '+b.label,()=>{editingLink=b.id;$('bookmark-label').value=b.label;$('bookmark-url').value=b.url;$('bookmark-submit').textContent='Save link';$('bookmark-cancel').hidden=false;$('bookmark-label').focus()}),smallButton('×','Remove '+b.label,async()=>{await save({bookmarks:state.bookmarks.filter(x=>x.id!==b.id)});renderLinks();renderLinkManager()}));box.append(row)})
}
function cancelLinkEdit(){editingLink=null;$('bookmark-form').reset();$('bookmark-submit').textContent='Add link';$('bookmark-cancel').hidden=true}
function renderFocus(){
  $('intention').value=state.lastFocusDate===localDate()?state.focusText:'';$('notes').value=state.stickyNotesContent;
  const tasks=$('task-list');tasks.replaceChildren();$('task-count').textContent=state.tasks.filter(t=>t.done).length+' / '+state.tasks.length+' done';
  state.tasks.forEach(t=>{const li=element('li'),label=element('label',t.done?'done':'');const check=element('input');check.type='checkbox';check.checked=t.done;check.addEventListener('change',async()=>{await save({tasks:state.tasks.map(x=>x.id===t.id?{...x,done:check.checked}:x)});renderFocus()});label.append(check,document.createTextNode(t.text));li.append(label,smallButton('×','Remove task '+t.text,async()=>{await save({tasks:state.tasks.filter(x=>x.id!==t.id)});renderFocus()}));tasks.append(li)});
  const journal=$('journal-list');journal.replaceChildren();state.diaryEntries.forEach(entry=>{const li=element('li'),time=element('time','',new Date(entry.timestamp).toLocaleString());li.append(time,smallButton('×','Remove journal entry',async()=>{await save({diaryEntries:state.diaryEntries.filter(e=>e.id!==entry.id)});renderFocus()}),element('p','',entry.text));journal.append(li)});
}
function updateAppearance(){document.body.dataset.motion=String(state.motion);document.body.dataset.contrast=String(state.highContrastBackplates);scene.setMotion(state.motion&&!matchMedia('(prefers-reduced-motion: reduce)').matches);updateClock()}
function renderSettings(){$('name').value=state.userName;$('time-format').checked=state.use24Hour;$('motion').checked=state.motion;$('contrast').checked=state.highContrastBackplates;$('weather-unit').value=state.weatherUnit;$('city').value=state.weatherLocation?.name||'';renderLinkManager()}
function renderSound(){
  const s=audio.sound;$('ambient-title').textContent=s.name;$('ambient-status').textContent=(s.file?'Music':'Ambient sound')+' · '+(audio.playing?'playing':'paused');$('sound-hero-name').textContent=s.name;$('sound-hero-label').textContent=s.description;$('sound-toggle').textContent=audio.playing?'Pause':'Play';$('play-symbol').textContent=audio.playing?'Ⅱ':'▶';$('waveform').classList.toggle('playing',audio.playing);document.querySelectorAll('.preset-button').forEach(b=>{b.classList.toggle('active',b.dataset.sound===s.id);b.setAttribute('aria-pressed',String(b.dataset.sound===s.id))})
}
function makeSoundButtons(){for(const [list,box] of [[SOUNDS,$('sound-presets')],[TRACKS,$('legacy-tracks')]])for(const s of list){const b=element('button','preset-button');b.type='button';b.dataset.sound=s.id;const copy=element('span','preset-copy');copy.append(element('strong','',s.name),element('small','',s.description));b.append(element('span','preset-icon',s.icon),copy);b.addEventListener('click',async()=>{try{await audio.select(s);await save({sound:s.id});renderSound()}catch(e){toast(e.message)}});box.append(b)}}
async function toggleAudio(){try{await audio.toggle()}catch(e){toast(e.message)}}
let weatherRequest=0;
async function refreshWeather(force=false){
  const loc=state.weatherLocation,token=++weatherRequest;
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
  document.querySelectorAll('[data-panel],[data-tab]').forEach(b=>b.addEventListener('click',()=>openPanel(b.dataset.panel||b.dataset.tab)));$('close-panel').addEventListener('click',closePanel);$('panel-backdrop').addEventListener('click',closePanel);document.addEventListener('keydown',keyHandler);
  $('scenic').addEventListener('click',()=>scenic(true));$('leave-scenic').addEventListener('click',()=>scenic(false));$('next-world').addEventListener('click',()=>selectWorld(ALL_WORLDS[(ALL_WORLDS.findIndex(w=>w.id===state.theme)+1)%ALL_WORLDS.length]));
  document.addEventListener('pointerdown',e=>{if(!e.target.closest('button,a,input,textarea,select,#panel,label,summary')&&!activePanel)scene.ripple(e.clientX,e.clientY)});
  $('sound-quick').addEventListener('click',toggleAudio);$('sound-toggle').addEventListener('click',toggleAudio);$('volume').addEventListener('input',()=>{audio.setVolume(Number($('volume').value));save({soundVolume:audio.volume})});
  $('audio-input').addEventListener('change',async e=>{const f=e.target.files[0];if(f)try{await audio.loadFile(f);renderSound()}catch(err){toast(err.message)}e.target.value=''});
  $('name').addEventListener('input',()=>{save({userName:$('name').value});updateClock()});for(const [input,key] of [['time-format','use24Hour'],['motion','motion'],['contrast','highContrastBackplates']])$(input).addEventListener('change',()=>{save({[key]:$(input).checked});updateAppearance()});
  matchMedia('(prefers-reduced-motion: reduce)').addEventListener('change',updateAppearance);
  $('bookmark-form').addEventListener('submit',async e=>{e.preventDefault();const url=safeURL($('bookmark-url').value),label=$('bookmark-label').value.trim();if(!url||!label){toast('Enter a name and a valid HTTP or HTTPS URL.');return}if(!editingLink&&state.bookmarks.length>=40){toast('You can save up to 40 links.');return}const bookmarks=editingLink?state.bookmarks.map(b=>b.id===editingLink?{...b,label,url}:b):[...state.bookmarks,{id:id(),label,url}];await save({bookmarks});cancelLinkEdit();renderLinks();renderLinkManager()});$('bookmark-cancel').addEventListener('click',cancelLinkEdit);
  $('intention').addEventListener('input',()=>save({focusText:$('intention').value,lastFocusDate:localDate()}));$('notes').addEventListener('input',()=>save({stickyNotesContent:$('notes').value}));
  $('task-form').addEventListener('submit',async e=>{e.preventDefault();const text=$('task-input').value.trim();if(!text||state.tasks.length>=500)return;await save({tasks:[...state.tasks,{id:id(),text,done:false,createdAt:Date.now()}]});$('task-input').value='';renderFocus()});
  $('journal-form').addEventListener('submit',async e=>{e.preventDefault();const text=$('journal').value.trim();if(!text)return;await save({diaryEntries:[{id:id(),text,timestamp:Date.now()},...state.diaryEntries].slice(0,500)});$('journal').value='';renderFocus();toast('Journal entry saved')});$('export-journal').addEventListener('click',()=>download('aerotab-journal.md',state.diaryEntries.map(e=>'## '+new Date(e.timestamp).toLocaleString()+'\n\n'+e.text).join('\n\n---\n\n'),'text/markdown'));
  $('city-form').addEventListener('submit',e=>{e.preventDefault();const q=$('city').value.trim();if(q)findCity(q)});$('weather-unit').addEventListener('change',async()=>{await save({weatherUnit:$('weather-unit').value});refreshWeather(true)});$('clear-weather').addEventListener('click',async()=>{await save({weatherLocation:null});$('city').value='';refreshWeather()});document.querySelectorAll('.site-switch').forEach(s=>s.addEventListener('change',()=>setSite(s)));
  $('export-settings').addEventListener('click',()=>download('aerotab-backup.json',JSON.stringify({version:2,...state},null,2)));
  $('import-settings').addEventListener('change',async e=>{try{const f=e.target.files[0];if(!f)return;if(f.size>6e6)throw Error('Backup is too large.');const data=JSON.parse(await f.text());if(!data||typeof data!=='object'||Array.isArray(data)||!('theme' in data))throw Error('Select a valid AeroTab JSON backup.');await save(normalize(data));await applyState();toast('Backup imported')}catch(err){toast(err.message)}finally{e.target.value=''}});
  $('wallpaper-input').addEventListener('change',async e=>{const f=e.target.files[0];if(!f)return;try{if(!/^image\/(jpeg|png|webp|avif)$/.test(f.type)||f.size>20e6)throw Error('Choose a supported image under 20 MB.');const bmp=await createImageBitmap(f);const c=document.createElement('canvas');const s=Math.min(1,1920/bmp.width,1440/bmp.height);c.width=Math.max(1,Math.round(bmp.width*s));c.height=Math.max(1,Math.round(bmp.height*s));c.getContext('2d').drawImage(bmp,0,0,c.width,c.height);bmp.close();const url=c.toDataURL('image/webp',.86);localStorage.setItem('aerotab_v2_wallpaper',url);customWallpaper=url;updateWorld();toast('Wallpaper saved on this device')}catch(err){toast(err.message||'Could not save wallpaper')}finally{e.target.value=''}});
  $('remove-wallpaper').addEventListener('click',()=>{customWallpaper='';try{localStorage.removeItem('aerotab_v2_wallpaper')}catch{}updateWorld()});
}
async function applyState(){updateWorld();updateAppearance();renderLinks();$('engine').value=state.engine;$('volume').value=state.soundVolume;audio.setVolume(state.soundVolume);if(audio.sound.id!==state.sound)await audio.select(getSound(state.sound));renderSound();renderSettings();renderFocus();refreshWeather()}
async function init(){
  try{state=await store.load()}catch{state=normalize();toast('Storage is unavailable. Changes may not be saved.')}
  try{const image=localStorage.getItem('aerotab_v2_wallpaper')||localStorage.getItem('aerotab_custom_wallpaper');if(image?.startsWith('data:image/'))customWallpaper=image}catch{}
  scene=new Atmosphere($('landscape'),$('atmosphere'),$('custom-background'));audio=new AmbientAudio($('local-audio'),renderSound);makeWorldCards();makeSoundButtons();bind();await applyState();setInterval(updateClock,1000);
  const initialPanel=new URLSearchParams(location.search).get('panel');if(['worlds','sound','focus','settings'].includes(initialPanel))openPanel(initialPanel);
  store.subscribe(partial=>{
    const old=state;state=normalize({...state,...partial});if(old.theme!==state.theme){customWallpaper='';updateWorld()}if(old.userName!==state.userName||old.use24Hour!==state.use24Hour||old.motion!==state.motion||old.highContrastBackplates!==state.highContrastBackplates)updateAppearance();
    if(JSON.stringify(old.bookmarks)!==JSON.stringify(state.bookmarks)){renderLinks();if(activePanel==='settings')renderLinkManager()}if(old.engine!==state.engine)$('engine').value=state.engine;
  });
}
init().catch(e=>{console.error('AeroTab initialization failed',e);toast('AeroTab could not initialize. See browser console for details.')});
