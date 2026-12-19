import {AmbientAudio,getSound} from './audio.mjs';
const snapshot=()=>({playing:audio.playing,soundId:audio.sound.id,volume:audio.volume});
const broadcast=()=>chrome.runtime.sendMessage({target:'aerotab-audio-ui',status:snapshot()}).catch(()=>{});
const audio=new AmbientAudio(document.querySelector('audio'),broadcast);
let queue=Promise.resolve();
async function command(msg){
  if(Number.isFinite(msg.volume))audio.setVolume(msg.volume);
  if(msg.command==='play'||msg.command==='select'){
    if(msg.soundId&&audio.sound.id!==msg.soundId)await audio.select(getSound(msg.soundId));
    if(msg.command==='play')await audio.start();
  }else if(msg.command==='pause')await audio.stop();
  else if(!['status','volume'].includes(msg.command))throw Error('Unknown audio command');
  broadcast();return {ok:true,status:snapshot()}
}
chrome.runtime.onMessage.addListener((msg,sender,reply)=>{
  if(msg?.target!=='aerotab-audio-host'||sender.id!==chrome.runtime.id)return false;
  const result=queue.then(()=>command(msg));queue=result.catch(()=>{});
  result.then(reply,e=>reply({ok:false,error:e.message}));return true;
});
