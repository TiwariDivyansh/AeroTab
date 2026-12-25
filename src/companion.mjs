import {Store,normalize,searchTarget,id} from './state.mjs';
import {getWorld,renderWorld} from './worlds.mjs';
import {getArtwork} from './wallpaper-library.mjs';
import {getSound} from './audio.mjs';
import {worldLensColor} from './lens.mjs';
const $=id=>document.getElementById(id),store=new Store();
const accents={crystal:'#30a4d2',aqua:'#0097b7',eco:'#519b40',aurora:'#606ac8',metro:'#cf4c9e',zen:'#419386',dorfic:'#5a63c2'};
let state,session={playing:false,soundId:'clear-skies',volume:.35},noteBase='',noteDirty=false,artURL='',sceneVersion=0,taskQueue=Promise.resolve();
const status=message=>{$('status').textContent=message||''};
const open=panel=>chrome.tabs.create({url:chrome.runtime.getURL('newtab.html')+'?panel='+panel});
for(const [button,panel] of [['settings','settings'],['worlds','worlds'],['sounds','sound'],['edit-links','links']])$(button).onclick=()=>open(panel).catch(e=>status(e.message));
function today(){$('today').textContent=new Intl.DateTimeFormat(undefined,{weekday:'long',month:'long',day:'numeric'}).format(new Date())}
today();setInterval(today,60000);
for(const key of ['tasks-section','notes-section','links-section']){
  const section=$(key);try{const saved=localStorage.getItem('aerotab.companion.'+key);if(saved!==null)section.open=saved==='true'}catch{}
  section.addEventListener('toggle',()=>{try{localStorage.setItem('aerotab.companion.'+key,String(section.open))}catch{}});
}
function displayScene(world){const canvas=$('scene-canvas'),image=$('scene-image');canvas.hidden=!!world.file;image.style.backgroundImage=world.file?'url("'+(world.optimized||'wallpapers/'+world.file)+'")':'none';if(!world.file){let rect=canvas.getBoundingClientRect();renderWorld(canvas,world,Math.max(1,rect.width),Math.max(1,rect.height),Math.min(devicePixelRatio||1,1.5))}}
async function scene(){
  const version=++sceneVersion,world=getWorld(state.theme),canvas=$('scene-canvas'),image=$('scene-image');
  image.style.backgroundSize=state.artworkFit;image.style.backgroundPosition=state.artworkPosition+' center';image.style.backgroundRepeat='no-repeat';
  document.documentElement.style.setProperty('--tint',accents[worldLensColor(world.id)]);
  $('scene-name').textContent=world.name;$('scene-genre').textContent=world.genre;
  if(artURL){URL.revokeObjectURL(artURL);artURL=''}
  displayScene(world);
  if(state.wallpaperId)try{const item=await getArtwork(state.wallpaperId);if(version!==sceneVersion||!item?.image)return;artURL=URL.createObjectURL(item.image);canvas.hidden=true;image.style.backgroundImage='url("'+artURL+'")';$('scene-name').textContent=item.name}catch{}
}
new ResizeObserver(()=>{if(state&&!$('scene-canvas').hidden)displayScene(getWorld(state.theme))}).observe($('scene-canvas').parentElement);
function audioView(){
  $('sound-name').textContent=getSound(session.soundId).name;$('sound-status').textContent=session.playing?'Playing across tabs':'Paused';
  $('play').textContent=session.playing?'❚❚':'▶';$('play').setAttribute('aria-label',session.playing?'Pause ambience':'Play ambience');$('play').disabled=false;
  $('volume').value=session.volume;document.querySelector('.signal').dataset.playing=String(session.playing);
}
async function audio(command,extra={}){
  const result=await chrome.runtime.sendMessage({type:'audio-session',command,...extra});if(!result?.ok)throw Error(result?.error||'Ambience unavailable.');
  if(result.status)session=result.status;audioView();
}
$('play').onclick=async()=>{try{$('play').disabled=true;await audio(session.playing?'pause':'play',{soundId:session.soundId,volume:session.volume});status('')}catch(e){status(e.message);audioView()}};
$('volume').oninput=async e=>{session.volume=Number(e.target.value);try{await store.set({soundVolume:session.volume});await audio('volume',{volume:session.volume})}catch(e){status(e.message)}};
chrome.runtime.onMessage.addListener(msg=>{if(msg?.target==='aerotab-audio-ui'&&msg.status){session=msg.status;audioView()}});
$('search-form').onsubmit=e=>{e.preventDefault();const url=searchTarget($('search').value,state?.engine);if(url)chrome.tabs.create({url}).catch(e=>status(e.message))};
function tasks(){
  const list=$('task-list');list.replaceChildren();$('task-count').textContent=state.tasks.filter(t=>t.done).length+' / '+state.tasks.length;$('task-empty').hidden=!!state.tasks.length;
  for(const task of state.tasks){const li=document.createElement('li'),label=document.createElement('label'),check=document.createElement('input'),remove=document.createElement('button');check.type='checkbox';check.checked=task.done;label.classList.toggle('done',task.done);label.append(check,document.createTextNode(task.text));check.onchange=()=>mutateTasks(items=>items.map(t=>t.id===task.id?{...t,done:check.checked}:t));remove.type='button';remove.className='remove';remove.textContent='×';remove.setAttribute('aria-label','Remove '+task.text);remove.onclick=()=>mutateTasks(items=>items.filter(t=>t.id!==task.id));li.append(label,remove);list.append(li)}
}
function mutateTasks(fn){
  const work=taskQueue.then(async()=>{const latest=await store.load(),next=fn(latest.tasks);await store.set({tasks:next});state=normalize({...state,tasks:next});tasks();status('')});
  taskQueue=work.catch(e=>status(e.message));return work;
}
$('task-form').onsubmit=async e=>{e.preventDefault();const input=$('new-task'),text=input.value.trim();if(!text)return;try{await mutateTasks(items=>{if(items.length>=500)throw Error('Task list is full.');return [...items,{id:id(),text,done:false,createdAt:Date.now()}]});input.value=''}catch{}};
function notes(value){if(!noteDirty){noteBase=value;$('notes').value=value;$('note-status').textContent='';$('reload-note').hidden=true}else if(value!==noteBase){$('note-status').textContent='Changed in another tab';$('reload-note').hidden=false}}
$('notes').oninput=()=>{noteDirty=$('notes').value!==noteBase;$('save-note').disabled=!noteDirty};
$('save-note').onclick=async()=>{try{const latest=await store.load();if(latest.stickyNotesContent!==noteBase){notes(latest.stickyNotesContent);return}const value=$('notes').value;await store.set({stickyNotesContent:value});noteBase=value;noteDirty=$('notes').value!==value;$('save-note').disabled=!noteDirty;$('note-status').textContent='Saved';$('reload-note').hidden=true}catch(e){status(e.message)}};
$('reload-note').onclick=async()=>{try{const latest=await store.load();noteDirty=false;notes(latest.stickyNotesContent);$('save-note').disabled=true}catch(e){status(e.message)}};
function links(){const list=$('links');list.replaceChildren();$('links-empty').hidden=!!state.bookmarks.length;for(const link of state.bookmarks){const li=document.createElement('li'),a=document.createElement('a');a.href=link.url;a.target='_blank';a.rel='noopener noreferrer';a.textContent=link.label;li.append(a);list.append(li)}}
try{
  state=await store.load();scene();tasks();notes(state.stickyNotesContent);links();session={playing:false,soundId:state.sound,volume:state.soundVolume};audioView();
  store.subscribe(partial=>{state=normalize({...state,...partial});if(['theme','wallpaperId','artworkFit','artworkPosition'].some(key=>key in partial))scene();if('tasks' in partial)tasks();if('stickyNotesContent' in partial)notes(state.stickyNotesContent);if('bookmarks' in partial)links();if(!session.playing&&('sound' in partial||'soundVolume' in partial||'theme' in partial)){session.soundId=state.sound;session.volume=state.soundVolume;audioView()}});
  await audio('status');
}catch(e){status(e.message)}
addEventListener('pagehide',()=>{if(artURL)URL.revokeObjectURL(artURL)});
