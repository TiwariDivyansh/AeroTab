import {INCLUDE_LEGACY} from './edition.mjs';
import {getWorld} from './worlds.mjs';
// Original soundscapes, plus the repository's existing personal music collection.
export const SOUNDS=[
  {id:'clear-skies',name:'Clear skies',description:'Water & crystalline chords',icon:'◈',type:'water',music:true},
  {id:'rain',name:'Rain on glass',description:'Gentle steady rainfall',icon:'☂',type:'rain'},
  {id:'lagoon',name:'Lagoon',description:'Soft waves and water ripples',icon:'≈',type:'water'},
  {id:'forest',name:'Morning forest',description:'Wind and distant birdsong',icon:'❋',type:'forest'},
  {id:'aurora',name:'Aurora drift',description:'Warm, slowly unfolding chords',icon:'✧',type:'air',music:true}
];
export const TRACKS=[
  {id:'legacy-mii',name:'Editing a Mii',description:'Nintendo Wii U (legacy file)',file:'sounds/wii_u_mii_maker.mp3',icon:'♫'},
  {id:'legacy-lease',name:'LEASE',description:'Takeshi Abo (legacy file)',file:'sounds/takeshi_abo_lease.mp3',icon:'♫'},
  {id:'legacy-clear',name:'Clear Skies',description:'PrismCorp Virtual Enterprises (legacy file)',file:'sounds/prismcorp_clear_skies.mp3',icon:'♫'},
  {id:'legacy-lotus',name:'Lotus Waters',description:'Yume 2kki (legacy file)',file:'sounds/yume_2kki_lotus_waters.mp3',icon:'♫'}
].filter(()=>INCLUDE_LEGACY);
export const getSound=id=>[...SOUNDS,...TRACKS].find(s=>s.id===id)||SOUNDS[0];
const genreSound={'Frutiger Aero':'clear-skies','Frutiger Aqua':'lagoon','Frutiger Eco':'forest','Dark Aero':'aurora','Frutiger Metro':'aurora','Frutiger Zen':'rain','Dorfic':'aurora'};
export function getWorldSound(id){
  const w=getWorld(id);return getSound(w.dark&&w.genre==='Frutiger Aero'?'aurora':genreSound[w.genre]);
}
export class AmbientAudio{
  constructor(audio,onChange){this.audio=audio;this.onChange=onChange;this.sound=SOUNDS[0];this.volume=.35;this.playing=false;this.nodes=[];this.timer=null;this.context=null;this.customURL=null;this.sequence=0;audio.loop=true;audio.addEventListener('pause',()=>{if(this.sound.file){this.playing=false;this.onChange()}});audio.addEventListener('play',()=>{if(this.sound.file){this.playing=true;this.onChange()}});audio.addEventListener('error',()=>{this.playing=false;this.onChange()})}
  setVolume(n){this.volume=Math.min(1,Math.max(0,n));this.audio.volume=this.volume;if(this.master)this.master.gain.setTargetAtTime(this.volume*.6,this.context.currentTime,.12)}
  async select(sound){const resume=this.playing;await this.stop();if(this.customURL&&sound.file!==this.customURL){URL.revokeObjectURL(this.customURL);this.customURL=null}this.sound=sound;this.audio.hidden=!sound.file;if(sound.file&&this.audio.getAttribute('src')!==sound.file)this.audio.src=sound.file;this.onChange();if(resume)await this.start()}
  async loadFile(file){await this.stop();if(this.customURL)URL.revokeObjectURL(this.customURL);this.customURL=URL.createObjectURL(file);await this.select({id:'custom',name:file.name.replace(/\.[^.]+$/,''),description:'Your local audio file',file:this.customURL,icon:'♫'});await this.start()}
  async toggle(){if(this.playing)await this.stop();else await this.start()}
  async start(){
    if(this.playing)return;
    const token=++this.sequence;
    if(this.sound.file){if(this.audio.getAttribute('src')!==this.sound.file)this.audio.src=this.sound.file;this.audio.volume=this.volume;try{await this.audio.play()}catch{throw new Error('This audio file could not be played.')}if(token!==this.sequence){this.audio.pause();return}this.playing=true;this.onChange();return}
    const AudioContext=globalThis.AudioContext||globalThis.webkitAudioContext;
    if(!AudioContext)throw new Error('Web Audio is not available in this browser.');
    if(!this.context)this.context=new AudioContext();
    await this.context.resume();if(token!==this.sequence)return;
    const ctx=this.context;this.master=ctx.createGain();this.master.gain.value=0;this.master.connect(ctx.destination);this.master.gain.setTargetAtTime(this.volume*.6,ctx.currentTime,.35);
    const buffer=ctx.createBuffer(1,ctx.sampleRate*4,ctx.sampleRate);const data=buffer.getChannelData(0);let pink=0;
    for(let i=0;i<data.length;i++){pink+=.025*(Math.random()*2-1);data[i]=pink*2+(Math.random()*2-1)*.12;pink*=.988}
    const source=ctx.createBufferSource();source.buffer=buffer;source.loop=true;const filter=ctx.createBiquadFilter();filter.type='lowpass';filter.frequency.value=this.sound.type==='rain'?1700:this.sound.type==='forest'?720:450;filter.Q.value=.6;
    const level=ctx.createGain();level.gain.value=this.sound.type==='rain'?.45:this.sound.type==='air'?.05:.25;source.connect(filter);filter.connect(level);level.connect(this.master);source.start();this.nodes=[source,filter,level];
    if(this.sound.type==='water'||this.sound.type==='forest'||this.sound.music){this.tick();this.timer=setInterval(()=>this.tick(),this.sound.music?1650:2200)}
    this.playing=true;this.onChange()
  }
  tick(){
    if(!this.master||!this.context)return;
    const ctx=this.context,base=ctx.currentTime+.04;
    const tone=(frequency,offset,duration,amplitude,slide=1)=>{
      const t=base+offset,osc=ctx.createOscillator(),gain=ctx.createGain();osc.type='sine';osc.frequency.setValueAtTime(frequency,t);osc.frequency.exponentialRampToValueAtTime(frequency*slide,t+duration);gain.gain.setValueAtTime(.0001,t);gain.gain.exponentialRampToValueAtTime(amplitude,t+.13);gain.gain.exponentialRampToValueAtTime(.0001,t+duration);osc.connect(gain);gain.connect(this.master);osc.start(t);osc.stop(t+duration+.03);osc.onended=()=>{osc.disconnect();gain.disconnect()};
    };
    if(this.sound.music){const chords=[[261.63,329.63,392,493.88],[220,261.63,329.63,392],[174.61,220,261.63,329.63],[196,246.94,293.66,440]];const chord=chords[Math.floor((this.chordIndex||0)/2)%chords.length];this.chordIndex=(this.chordIndex||0)+1;chord.forEach((f,i)=>tone(f*(i===3?2:1),i*.28,3.3,.045))}
    else if(this.sound.type==='forest'){tone(1700+Math.random()*500,.1,.6,.045,1.3);tone(2100,.6,.35,.025,.8)}
    else if(this.sound.type==='water'){tone(280+Math.random()*550,0,.6,.04,.63);tone(700,.18,.8,.018,.7)}
  }
  async stop(){++this.sequence;clearInterval(this.timer);this.timer=null;this.audio.pause();if(this.master){const master=this.master,nodes=this.nodes;master.gain.setTargetAtTime(.0001,this.context.currentTime,.08);setTimeout(()=>{for(const node of nodes){try{node.stop?.()}catch{}node.disconnect()}master.disconnect()},300);this.master=null;this.nodes=[]}this.playing=false;this.onChange()}
}
