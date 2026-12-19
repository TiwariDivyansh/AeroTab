import {AmbientAudio,getSound} from './audio.mjs';
export class SessionAudio{
  constructor(element,onChange){
    this.onChange=onChange;this.sound=getSound();this.volume=.35;this.playing=false;this.localMode=false;
    this.local=new AmbientAudio(element,()=>{if(this.localMode){this.sound=this.local.sound;this.playing=this.local.playing;this.onChange()}});
    chrome.runtime.onMessage.addListener(msg=>{if(msg?.target==='aerotab-audio-ui'&&!this.localMode)this.accept(msg.status)});
  }
  accept(s){if(s){this.sound=getSound(s.soundId);this.volume=s.volume;this.playing=s.playing}else this.playing=false;this.onChange()}
  async command(command,extra={}){
    const result=await chrome.runtime.sendMessage({type:'audio-session',command,...extra});
    if(!result?.ok)throw Error(result?.error||'Ambient session is unavailable.');
    if(!this.localMode)this.accept(result.status);
  }
  async init(sound,volume){this.sound=sound;this.volume=volume;try{await this.command('status')}catch{}}
  setVolume(volume){this.volume=volume;this.local.setVolume(volume);if(!this.localMode)this.command('volume',{volume}).catch(()=>{})}
  async select(sound){
    const resume=this.localMode&&this.playing;
    if(this.localMode){await this.local.stop();this.localMode=false}
    this.sound=sound;this.onChange();
    await this.command(resume?'play':'select',{soundId:sound.id,volume:this.volume});
  }
  async toggle(){
    if(this.localMode){await this.local.toggle();return}
    await this.command(this.playing?'pause':'play',{soundId:this.sound.id,volume:this.volume})
  }
  async loadFile(file){await this.command('pause');this.localMode=true;this.local.setVolume(this.volume);await this.local.loadFile(file)}
  async stop(){if(this.localMode)await this.local.stop();else await this.command('pause')}
}
