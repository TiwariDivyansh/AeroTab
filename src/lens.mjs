// Browser-wide appearance is opt-in. Patterns are exact hosts, not URL history.
import {getWorld} from './worlds.mjs';
export const LENS_KEY='aerotab.lens';
export const WORLD_KEY='aerotab.v2.theme';
export const ALL_WEB_ORIGINS=['https://*/*','http://*/*'];
export const LENS_COLORS=['crystal','aqua','eco','aurora','metro','zen','dorfic'];
export const LENS_PALETTES=['world',...LENS_COLORS];
export const LENS_STYLES=['halo','glass'];
const WORLD_COLORS={'Frutiger Aero':'crystal','Frutiger Aqua':'aqua','Frutiger Eco':'eco','Dark Aero':'aurora','Frutiger Metro':'metro','Frutiger Zen':'zen','Dorfic':'dorfic'};
export function worldLensColor(world){const scene=getWorld(world);return scene.dark&&scene.genre==='Frutiger Aero'?'aurora':WORLD_COLORS[scene.genre]||'crystal'}
export function sitePattern(value){
  try{
    const url=new URL(value);
    if(!['http:','https:'].includes(url.protocol)||url.username||url.password||!url.hostname||url.hostname.includes('*')||url.hostname==='chromewebstore.google.com'||(url.hostname==='chrome.google.com'&&url.pathname.startsWith('/webstore')))return null;
    return url.protocol+'//'+url.hostname+'/*';
  }catch{return null}
}
function validPattern(value){return typeof value==='string'&&value.endsWith('/*')&&sitePattern(value.slice(0,-1))===value}
export function normalizeLens(value={}){
  const d=value&&typeof value==='object'?value:{};
  const list=v=>Array.isArray(v)?[...new Set(v.filter(validPattern))].slice(0,500):[];
  return {global:d.global===true,sites:list(d.sites),excluded:list(d.excluded),palette:LENS_PALETTES.includes(d.palette)?d.palette:'world',style:LENS_STYLES.includes(d.style)?d.style:'halo',resolvedPalette:LENS_COLORS.includes(d.resolvedPalette)?d.resolvedPalette:'crystal'};
}
export function resolveLens(config,world){
  const c=normalizeLens(config);
  c.resolvedPalette=c.palette==='world'?worldLensColor(world):c.palette;
  return c;
}
export function lensEnabled(config,pattern){
  const c=normalizeLens(config);return !!pattern&&(c.global?!c.excluded.includes(pattern):c.sites.includes(pattern));
}
export function changeLens(config,action,pattern,value){
  const c=normalizeLens(config);
  if(action==='global')c.global=value===true;
  else if(action==='palette'){if(!LENS_PALETTES.includes(value))throw Error('Unknown palette');c.palette=value}
  else if(action==='style'){if(!LENS_STYLES.includes(value))throw Error('Unknown glass style');c.style=value}
  else if(action==='remove-site'&&validPattern(pattern))c.sites=c.sites.filter(p=>p!==pattern);
  else if(action==='remove-exception'&&validPattern(pattern))c.excluded=c.excluded.filter(p=>p!==pattern);
  else if(action==='disable-all'){c.global=false;c.sites=[]}
  else if(action==='site'&&validPattern(pattern)){
    if(c.global)c.excluded=value===true?c.excluded.filter(p=>p!==pattern):[...c.excluded,pattern];
    else c.sites=value===true?[...c.sites,pattern]:c.sites.filter(p=>p!==pattern);
  }else throw Error('Unsupported website');
  return normalizeLens(c)
}
