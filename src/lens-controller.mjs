import {ALL_WEB_ORIGINS,LENS_KEY,normalizeLens,changeLens,lensEnabled,sitePattern} from './lens.mjs';
const ids=['aerotab-lens'];
export function createLensController(api){
  let queue=Promise.resolve();
  async function read(){return normalizeLens((await api.storage.local.get(LENS_KEY))[LENS_KEY])}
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
    const old=await read(),tab=Number.isInteger(msg.tabId)?await api.tabs.get(msg.tabId).catch(()=>null):null,pattern=sitePattern(tab?.url);
    if(msg.action==='global'&&msg.value===true&&!await api.permissions.contains({origins:ALL_WEB_ORIGINS}))throw Error('Permission is required for all-site styling.');
    if(msg.action==='site'&&msg.value===true&&(!pattern||!await api.permissions.contains({origins:[pattern]})))throw Error('Website permission is required.');
    const next=changeLens(old,msg.action,pattern,msg.value);
    if(msg.action==='global'&&!next.global&&old.global)await api.permissions.remove({origins:ALL_WEB_ORIGINS});
    if(msg.action==='site'&&!next.global&&msg.value===false&&pattern&&!old.global&&!old.sites.includes(pattern))return old;
    const config=await reconcile(next);
    if(tab&&lensEnabled(config,pattern)&&msg.action!=='palette'){
      try{await api.scripting.insertCSS({target:{tabId:tab.id},files:['content-scripts/lens.css']});await api.scripting.executeScript({target:{tabId:tab.id},files:['content-scripts/lens.js']})}catch{}
    }
    return config;
  }
  function serial(fn){const result=queue.then(fn);queue=result.catch(()=>{});return result}
  return {status:read,change:msg=>serial(()=>update(msg)),reconcile:()=>serial(async()=>reconcile(await read()))}
}
