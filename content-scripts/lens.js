// No page content is inspected. This script only controls its own appearance.
(()=>{
  if(globalThis.__aeroTabLensLoaded)return;
  globalThis.__aeroTabLensLoaded=true;
  const key='aerotab.lens',pattern=location.protocol+'//'+location.hostname+'/*';
  let frame;
  function apply(value){
    const c=value||{},enabled=c.global?!c.excluded?.includes(pattern):c.sites?.includes(pattern);
    const root=document.documentElement;
    if(!enabled){root.removeAttribute('data-aerotab-lens');frame?.remove();frame=null;return}
    const color=['crystal','aqua','eco','aurora'].includes(c.palette)?c.palette:'crystal';
    root.setAttribute('data-aerotab-lens',color);
    if(!frame?.isConnected){frame=document.createElement('div');frame.id='aerotab-lens-frame';frame.setAttribute('aria-hidden','true');root.append(frame)}
  }
  chrome.storage.local.get(key).then(data=>apply(data[key])).catch(()=>{});
  chrome.storage.onChanged.addListener((changes,area)=>{if(area==='local'&&changes[key])apply(changes[key].newValue)});
})();
