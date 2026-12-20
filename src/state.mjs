import { WORLDS, LEGACY, FEATURED } from './worlds.mjs';
import {getSound,getWorldSound} from './audio.mjs';

const KEY='aerotab.v2.';
export const ENGINES={
  google:'https://www.google.com/search?q=',
  duckduckgo:'https://duckduckgo.com/?q=',
  bing:'https://www.bing.com/search?q=',
  youtube:'https://www.youtube.com/results?search_query=',
  wikipedia:'https://en.wikipedia.org/wiki/Special:Search?search='
};
// These presets affect presentation only. They never modify personal links or notes.
export const LAYOUT_PRESETS={
  essentials:{clock:true,date:true,greeting:false,search:true,links:true,weather:false,sound:false,focus:false,sceneInfo:false,brand:false,alignment:'left',clockStyle:'analog',clockSize:100,veil:55},
  desktop:{clock:true,date:true,greeting:true,search:true,links:true,weather:true,sound:true,focus:true,sceneInfo:true,brand:true,alignment:'left',clockStyle:'analog',clockSize:100,veil:65},
  scenery:{clock:false,date:false,greeting:false,search:false,links:false,weather:false,sound:false,focus:false,sceneInfo:false,brand:false,alignment:'left',clockStyle:'digital',clockSize:100,veil:0}
};
export const DEFAULT_LAYOUT=LAYOUT_PRESETS.essentials;
export function normalizeLayout(input){
  const layout={...DEFAULT_LAYOUT};
  if(!input||typeof input!=='object'||Array.isArray(input))return layout;
  for(const key of Object.keys(DEFAULT_LAYOUT))if(typeof DEFAULT_LAYOUT[key]==='boolean'&&typeof input[key]==='boolean')layout[key]=input[key];
  if(['left','center','right'].includes(input.alignment))layout.alignment=input.alignment;
  if(['digital','analog'].includes(input.clockStyle))layout.clockStyle=input.clockStyle;
  layout.clockSize=finite(input.clockSize,65,125,DEFAULT_LAYOUT.clockSize);
  layout.veil=finite(input.veil,0,100,DEFAULT_LAYOUT.veil);
  return layout;
}
export function moveBookmark(bookmarks,id,delta){
  const index=bookmarks.findIndex(b=>b.id===id),target=index+delta;
  if(index<0||!Number.isInteger(delta)||target<0||target>=bookmarks.length)return bookmarks;
  const next=[...bookmarks];[next[index],next[target]]=[next[target],next[index]];return next;
}
export const DEFAULTS={
  theme:FEATURED[0].id,userName:'',use24Hour:false,motion:true,highContrastBackplates:false,
  wallpaperId:null,artworkFit:'cover',artworkPosition:'center',
  engine:'google',sound:'clear-skies',soundFollowsWorld:false,soundVolume:.35,weatherLocation:null,weatherUnit:'metric',
  layout:{...DEFAULT_LAYOUT},bookmarks:[],tasks:[],focusText:'',lastFocusDate:'',stickyNotesContent:'',diaryEntries:[]
};
const string=(v,max=200)=>typeof v==='string'?v.slice(0,max):'';
const finite=(n,min,max,fallback)=>typeof n==='number'&&Number.isFinite(n)?Math.min(max,Math.max(min,n)):fallback;
export function safeURL(raw){
  if(typeof raw!=='string')return null;
  let value=raw.trim();
  if(!value||/\s/.test(value))return null;
  if(/^(?:localhost|(?:[\w-]+\.)+[a-z]{2,}):\d+(?:[/?#]|$)/i.test(value)||! /^[a-z][a-z0-9+.-]*:/i.test(value))value='https://'+value;
  try{const url=new URL(value);if(!['https:','http:'].includes(url.protocol)||!url.hostname||url.username||url.password)return null;return url.href}catch{return null}
}
export function searchTarget(raw,engine='google'){
  const q=String(raw||'').trim();if(!q)return null;
  if(/^https?:\/\//i.test(q)||/^(?:localhost(?::\d+)?|(?:[\w-]+\.)+[a-z]{2,})(?:[/:?#]|$)/i.test(q)){
    const target=safeURL(q);if(target)return target;
  }
  return (ENGINES[engine]||ENGINES.google)+encodeURIComponent(q);
}
export function normalize(data={}){
  const d=data&&typeof data==='object'&&!Array.isArray(data)?data:{};
  const out=structuredClone(DEFAULTS);
  const aliases={bliss:'clearwater','aqua-marine':'aquamarine',vista:'afterglow',eco:'evergreen','eco-biophilia':'evergreen','minimalist-dusk':'afterglow'};
  const theme=aliases[d.theme]||d.theme;
  if([...WORLDS,...LEGACY].some(w=>w.id===theme))out.theme=theme;
  if(typeof d.wallpaperId==='string'&&/^[a-f0-9-]{36}$/i.test(d.wallpaperId))out.wallpaperId=d.wallpaperId;
  if(['cover','contain'].includes(d.artworkFit))out.artworkFit=d.artworkFit;
  if(['left','center','right'].includes(d.artworkPosition))out.artworkPosition=d.artworkPosition;
  for(const key of ['use24Hour','motion','highContrastBackplates'])if(typeof d[key]==='boolean')out[key]=d[key];
  out.layout=normalizeLayout(d.layout);
  out.userName=string(d.userName,60);
  out.focusText=string(d.focusText,180);out.lastFocusDate=string(d.lastFocusDate,40);
  out.stickyNotesContent=string(d.stickyNotesContent,20000);
  if(Object.hasOwn(ENGINES,d.engine))out.engine=d.engine;
  out.soundFollowsWorld=d.soundFollowsWorld===true;out.sound=out.soundFollowsWorld?getWorldSound(out.theme).id:getSound(string(d.sound,60)||DEFAULTS.sound).id;
  out.soundVolume=finite(d.soundVolume,0,1,DEFAULTS.soundVolume);
  if(d.weatherUnit==='imperial')out.weatherUnit='imperial';
  const loc=d.weatherLocation;
  if(loc&&typeof loc.name==='string'&&Number.isFinite(loc.latitude)&&Number.isFinite(loc.longitude)&&Math.abs(loc.latitude)<=90&&Math.abs(loc.longitude)<=180)out.weatherLocation={name:string(loc.name,120),latitude:loc.latitude,longitude:loc.longitude};
  if(Array.isArray(d.bookmarks))out.bookmarks=d.bookmarks.slice(0,40).flatMap((b,i)=>{
    const url=safeURL(b?.url),label=string(b?.label,40).trim();return url&&label?[{id:string(b?.id,80)||'link-'+i,label,url}]:[];
  });
  if(Array.isArray(d.tasks))out.tasks=d.tasks.slice(0,500).flatMap((t,i)=>{
    const text=string(t?.text,200).trim();return text?[{id:string(t.id,80)||'task-'+i,text,done:Boolean(t.done),createdAt:finite(t.createdAt,0,9e15,Date.now())}]:[];
  });
  if(Array.isArray(d.diaryEntries))out.diaryEntries=d.diaryEntries.slice(0,500).flatMap((e,i)=>{
    const text=string(e?.text,12000).trim();return text?[{id:string(e.id,80)||'entry-'+i,text,timestamp:finite(e.timestamp,0,8.64e15,Date.now())}]:[];
  });
  return out;
}
function readJSON(key){try{return JSON.parse(localStorage.getItem(key)||'null')}catch{return null}}
function writeJSON(key,value){localStorage.setItem(key,JSON.stringify(value))}
export const isExtension=()=>Boolean(globalThis.chrome?.runtime?.id&&globalThis.chrome?.storage?.local);
export class Store {
  async load(){
    if(isExtension()){
      const saved=await chrome.storage.local.get(null);
      const fields=Object.fromEntries(Object.keys(DEFAULTS).filter(k=>Object.hasOwn(saved,KEY+k)).map(k=>[k,saved[KEY+k]]));
      if(saved[KEY+'migrated'])return normalize(fields);
      // Read old sync storage only once; private notes now remain local.
      let legacy={};try{legacy=await chrome.storage.sync.get(null)}catch{}
      const result=normalize({...readJSON('aerotab_settings'),...legacy,...fields});
      await this.set(result);await chrome.storage.local.set({[KEY+'migrated']:true});return result;
    }
    const current=readJSON(KEY+'data');
    if(current)return normalize(current);
    const legacy=readJSON('aerotab_settings')||{};
    const result=normalize({...legacy,engine:localStorage.getItem('aerotab_search_engine')||legacy.engine});await this.set(result);return result;
  }
  async set(partial){
    const known=Object.fromEntries(Object.entries(partial).filter(([k])=>Object.hasOwn(DEFAULTS,k)));
    if(isExtension())await chrome.storage.local.set(Object.fromEntries(Object.entries(known).map(([k,v])=>[KEY+k,v])));
    else writeJSON(KEY+'data',{...readJSON(KEY+'data'),...known});
  }
  subscribe(fn){
    if(isExtension())chrome.storage.onChanged.addListener((changes,area)=>{
      if(area!=='local')return;const partial={};for(const k of Object.keys(DEFAULTS))if(changes[KEY+k])partial[k]=changes[KEY+k].newValue; if(Object.keys(partial).length)fn(partial);
    });else window.addEventListener('storage',e=>{if(e.key===KEY+'data')fn(normalize(readJSON(KEY+'data')))});
  }
}
export const id=()=>globalThis.crypto?.randomUUID?.()||Date.now().toString(36)+'-'+Math.random().toString(36).slice(2);
export function localDate(now=new Date()){return [now.getFullYear(),String(now.getMonth()+1).padStart(2,'0'),String(now.getDate()).padStart(2,'0')].join('-')}
export function download(name,body,type='application/json'){
  const url=URL.createObjectURL(new Blob([body],{type}));const link=document.createElement('a');link.href=url;link.download=name;link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
}
