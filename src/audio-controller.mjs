export function createAudioController(api){
  let queue=Promise.resolve();
  async function run(msg){
    if(!['play','pause','select','volume','status'].includes(msg.command))throw Error('Unknown audio command');
    const contexts=await api.runtime.getContexts({contextTypes:['OFFSCREEN_DOCUMENT'],documentUrls:[api.runtime.getURL('audio-host.html')]});
    if(!contexts.length){
      if(msg.command!=='play')return {ok:true,status:null};
      await api.offscreen.createDocument({url:'audio-host.html',reasons:['AUDIO_PLAYBACK'],justification:'Continue user-initiated ambient sound as the user browses.'});
    }
    const result=await api.runtime.sendMessage({target:'aerotab-audio-host',command:msg.command,soundId:msg.soundId,volume:msg.volume});
    if(!result?.ok)throw Error(result?.error||'Ambient session is unavailable.');
    return result;
  }
  return {command(msg){const result=queue.then(()=>run(msg));queue=result.catch(()=>{});return result}}
}
