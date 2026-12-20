import {ALL_WEB_ORIGINS,LENS_KEY,WORLD_KEY,resolveLens,normalizeLens,changeLens,lensEnabled,sitePattern} from './lens.mjs';
const ids=['aerotab-lens'];
export function createLensController(api){
  let queue=Promise.resolve();
  async function read(){const data=await api.storage.local.get([LENS_KEY,WORLD_KEY]);return resolveLens(data[LENS_KEY],data[WORLD_KEY])}
  async function reconcile(config){
    if(config.global&&!await api.permissions.contains({origins:ALL_WEB_ORIGINS}))config.global=false;
    const allowed=[];
    for(const pattern of config.sites)if(await api.permissions.contains({origins:[pattern]}))allowed.push(pattern);
    config.sites=allowed;
    const matches=config.global?ALL_WEB_ORIGINS:config.sites;
    const registered=await api.scripting.getRegisteredContentScripts({ids});
    if(matches.length){
      const script={id:ids[0],matches,js:['content-scripts/lens.js'],css:['content-scripts/lens.css'],runAt:'document_idle',persistAcrossSessions:true};
      if(registered.length)await api.scripting.updateContentScripts([script]);else await api.scripting.registerContentScripts([script]);
    }else if(registered.length)await api.scripting.unregisterContentScripts({ids});
    await api.storage.local.set({[LENS_KEY]:config});
    return config;
  }
  async function update(msg){
    const old=await read(),appearance=['palette','style','site-appearance','reset-site-appearance'].includes(msg.action);
    // Appearance-only changes need no tab access or content script registration.
    if(appearance){
      const data=await api.storage.local.get(WORLD_KEY);
      const pattern=msg.action==='site-appearance'?sitePattern((await api.tabs.get(msg.tabId).catch(()=>null))?.url):msg.action==='reset-site-appearance'?msg.pattern:null;
      const config=resolveLens(changeLens(old,msg.action,pattern,msg.value),data[WORLD_KEY]);
      await api.storage.local.set({[LENS_KEY]:config});return config;
    }
    if(['remove-site','remove-exception','disable-all'].includes(msg.action)){
      const pattern=msg.pattern;
      if(msg.action==='remove-site'&&!old.sites.includes(pattern))throw Error('This site is not in your Lens list.');
      if(msg.action==='remove-exception'&&!old.excluded.includes(pattern))throw Error('This exception is not in your Lens list.');
      const next=changeLens(old,msg.action,pattern,false);
      if(msg.action==='disable-all'&&old.global)await api.permissions.remove({origins:ALL_WEB_ORIGINS}).catch(()=>false);
      const removed=old.sites.filter(p=>!next.sites.includes(p));
      if(removed.length&&!next.global){
        const scripts=await api.scripting.getRegisteredContentScripts();
        const unused=removed.filter(p=>!scripts.some(s=>s.id!==ids[0]&&s.matches?.includes(p)));
        if(unused.length)await api.permissions.remove({origins:unused}).catch(()=>false);
      }
      return reconcile(next);
    }
    const tab=Number.isInteger(msg.tabId)?await api.tabs.get(msg.tabId).catch(()=>null):null,pattern=sitePattern(tab?.url);
    if(msg.action==='global'&&msg.value===true&&!await api.permissions.contains({origins:ALL_WEB_ORIGINS}))throw Error('Permission is required for all-site styling.');
    if(msg.action==='site'&&msg.value===true&&(!pattern||!await api.permissions.contains({origins:[pattern]})))throw Error('Website permission is required.');
    const next=changeLens(old,msg.action,pattern,msg.value);
    if(msg.action==='global'&&!next.global&&old.global)await api.permissions.remove({origins:ALL_WEB_ORIGINS});
    if(msg.action==='site'&&!next.global&&msg.value===false&&pattern){
      // Keep access if the same exact host is used by an explicitly enabled deeper skin.
      const scripts=await api.scripting.getRegisteredContentScripts();
      const used=scripts.some(s=>s.id!==ids[0]&&s.matches?.includes(pattern));
      const broad=await api.permissions.contains({origins:ALL_WEB_ORIGINS});
      if(!used&&!broad)await api.permissions.remove({origins:[pattern]}).catch(()=>false);
    }
    const config=await reconcile(next);
    if(tab&&lensEnabled(config,pattern)&&msg.value===true){
      try{await api.scripting.insertCSS({target:{tabId:tab.id},files:['content-scripts/lens.css']});await api.scripting.executeScript({target:{tabId:tab.id},files:['content-scripts/lens.js']})}catch{}
    }
    return config;
  }
  function serial(fn){const result=queue.then(fn);queue=result.catch(()=>{});return result}
  return {status:read,change:msg=>serial(()=>update(msg)),reconcile:()=>serial(async()=>reconcile(await read())),
    refreshWorld:()=>serial(async()=>{
      const data=await api.storage.local.get([WORLD_KEY,LENS_KEY]);
      const old=normalizeLens(data[LENS_KEY]),next=resolveLens(old,data[WORLD_KEY]);
      if(old.resolvedPalette!==next.resolvedPalette||Object.values(old.overrides).some(o=>o.palette==='world')&&old.worldPalette!==next.worldPalette)await api.storage.local.set({[LENS_KEY]:next});
      return next;
    })}
}
