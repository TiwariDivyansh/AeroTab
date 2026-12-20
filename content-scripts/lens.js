/* The isolated script only manages extension-owned decoration and attributes. */
(()=>{
  if(globalThis.__aeroTabLensLoaded)return;
  globalThis.__aeroTabLensLoaded=true;
  const key='aerotab.lens',pattern=location.protocol+'//'+location.hostname+'/*';
  const colors=['crystal','aqua','eco','aurora','metro','zen','dorfic'];
  let frame;
  function apply(value){
    const c=value||{},enabled=c.global?!c.excluded?.includes(pattern):c.sites?.includes(pattern);
    const root=document.documentElement;
    if(!enabled){root.removeAttribute('data-aerotab-lens');root.removeAttribute('data-aerotab-style');frame?.remove();frame=null;return}
    const o=c.overrides?.[pattern]||{};
    const color=o.palette==='world'&&colors.includes(c.worldPalette)?c.worldPalette:colors.includes(o.palette)?o.palette:colors.includes(c.resolvedPalette)?c.resolvedPalette:colors.includes(c.palette)?c.palette:'crystal';
    const style=['halo','glass','gloss'].includes(o.style)?o.style:c.style;
    root.setAttribute('data-aerotab-lens',color);
    root.setAttribute('data-aerotab-style',['glass','gloss'].includes(style)?style:'halo');
    if(!frame?.isConnected){frame=document.createElement('div');frame.id='aerotab-lens-frame';frame.setAttribute('aria-hidden','true');root.append(frame)}
  }
  chrome.storage.local.get(key).then(data=>apply(data[key])).catch(()=>{});
  chrome.storage.onChanged.addListener((changes,area)=>{if(area==='local'&&changes[key])apply(changes[key].newValue)});
})();
