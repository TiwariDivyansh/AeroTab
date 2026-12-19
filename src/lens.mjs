// Browser-wide appearance is opt-in. Patterns are exact hosts, not URL history.
export const LENS_KEY='aerotab.lens';
export const ALL_WEB_ORIGINS=['https://*/*','http://*/*'];
export const LENS_PALETTES=['crystal','aqua','eco','aurora'];
export function sitePattern(value){
  try{
    const url=new URL(value);
    if(!['http:','https:'].includes(url.protocol)||url.username||url.password||!url.hostname||url.hostname.includes('*')||url.hostname==='chromewebstore.google.com')return null;
    return url.protocol+'//'+url.hostname+'/*';
  }catch{return null}
}
function validPattern(value){return typeof value==='string'&&value.endsWith('/*')&&sitePattern(value.slice(0,-1))===value}
export function normalizeLens(value={}){
  const d=value&&typeof value==='object'?value:{};
  const list=v=>Array.isArray(v)?[...new Set(v.filter(validPattern))].slice(0,500):[];
  return {global:d.global===true,sites:list(d.sites),excluded:list(d.excluded),palette:LENS_PALETTES.includes(d.palette)?d.palette:'crystal'};
}
export function lensEnabled(config,pattern){
  const c=normalizeLens(config);return !!pattern&&(c.global?!c.excluded.includes(pattern):c.sites.includes(pattern));
}
export function changeLens(config,action,pattern,value){
  const c=normalizeLens(config);
  if(action==='global')c.global=value===true;
  else if(action==='palette'){if(!LENS_PALETTES.includes(value))throw Error('Unknown palette');c.palette=value}
  else if(action==='site'&&validPattern(pattern)){
    if(c.global)c.excluded=value===true?c.excluded.filter(p=>p!==pattern):[...c.excluded,pattern];
    else c.sites=value===true?[...c.sites,pattern]:c.sites.filter(p=>p!==pattern);
  }else throw Error('Unsupported website');
  return normalizeLens(c)
}
