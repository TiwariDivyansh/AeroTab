import {siteOrigins} from './services.mjs';

const registeredId=site=>'aerotab-'+site;
const sites=Object.keys(siteOrigins);
async function current(){
  const registered=await chrome.scripting.getRegisteredContentScripts();
  const result={};
  for(const site of sites)result[site]=registered.some(s=>s.id===registeredId(site))&&await chrome.permissions.contains({origins:siteOrigins[site]});
  return result
}
async function toggle(site,enabled){
  if(!sites.includes(site))throw Error('Unsupported site');
  const ids=[registeredId(site)],registered=await chrome.scripting.getRegisteredContentScripts({ids});
  if(enabled){
    if(!await chrome.permissions.contains({origins:siteOrigins[site]}))throw Error('Site permission is required');
    if(!registered.length)await chrome.scripting.registerContentScripts([{id:ids[0],matches:siteOrigins[site],css:['content-scripts/'+site+'.css'],runAt:'document_idle',persistAcrossSessions:true}]);
  }else{
    if(registered.length)await chrome.scripting.unregisterContentScripts({ids});
    const config=await lens.status();const unused=siteOrigins[site].filter(origin=>!lensEnabled(config,origin));if(unused.length&&!config.global)await chrome.permissions.remove({origins:unused});
  }
  return {ok:true}
}
chrome.runtime.onMessage.addListener((msg,sender,reply)=>{
  if(sender.id!==chrome.runtime.id)return false;
  if(msg?.type==='site-status'){current().then(reply,error=>reply({error:error.message}));return true}
  if(msg?.type==='site-toggle'&&typeof msg.enabled==='boolean'){toggle(msg.site,msg.enabled).then(reply,error=>reply({ok:false,error:error.message}));return true}
  return false
});
import {createLensController} from './lens-controller.mjs';
import {WORLD_KEY,lensEnabled} from './lens.mjs';
import {createAudioController,refreshWorldSound,WORLD_SOUND_KEY} from './audio-controller.mjs';
const lens=createLensController(chrome),session=createAudioController(chrome);
chrome.runtime.onMessage.addListener((msg,sender,reply)=>{
  if(sender.id!==chrome.runtime.id)return false;
  const work=msg?.type==='lens-status'?lens.status():msg?.type==='lens-change'?lens.change(msg):msg?.type==='audio-session'?session.command(msg):null;
  if(!work)return false;
  work.then(reply,e=>reply({ok:false,error:e.message}));return true;
});
chrome.runtime.onInstalled.addListener(()=>lens.reconcile().catch(console.error));
chrome.permissions.onRemoved.addListener(()=>lens.reconcile().catch(console.error));
import {createReaderController} from './reader.mjs';
const reader=createReaderController(chrome);
chrome.runtime.onMessage.addListener((msg,sender,reply)=>{
  if(sender.id!==chrome.runtime.id||msg?.type!=='reader-open')return false;
  reader.open(msg.tabId).then(reply,e=>reply({ok:false,error:e.message}));return true;
});
chrome.tabs.onRemoved.addListener(id=>reader.close(id).catch(()=>{}));

chrome.storage.onChanged.addListener((changes,area)=>{if(area==='local'&&changes[WORLD_KEY])lens.refreshWorld().catch(console.error)});

chrome.storage.onChanged.addListener((changes,area)=>{if(area==='local'&&(changes[WORLD_KEY]||changes[WORLD_SOUND_KEY]))refreshWorldSound(chrome,session).catch(console.error)});
