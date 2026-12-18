import {Store} from './state.mjs';
import {getWorld} from './worlds.mjs';
const open=panel=>chrome.tabs.create({url:chrome.runtime.getURL('newtab.html')+(panel?'?panel='+panel:'')});
document.querySelector('#new-tab').addEventListener('click',()=>open());
document.querySelectorAll('[data-panel]').forEach(button=>button.addEventListener('click',()=>open(button.dataset.panel)));
try{
 const settings=await new Store().load(),world=getWorld(settings.theme);
 document.querySelector('#current-world').textContent=world.name;
 document.querySelector('#current-genre').textContent=world.genre;
 document.querySelector('.world-preview').style.background=world.file?'linear-gradient(0deg,#173e6499,transparent 65%),url("wallpapers/'+world.file+'") center / cover':world.preview;
}catch{}
