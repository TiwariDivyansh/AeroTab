import {INCLUDE_LEGACY} from './edition.mjs';
// Hand-authored, deterministic Canvas artwork. No downloaded or generative-AI imagery.
export const WORLDS = [
  { id:'clearwater',name:'Clearwater',genre:'Frutiger Aero',mode:'lake',dark:false,accent:'#007b9c',preview:'linear-gradient(160deg,#159fe2,#dbffff 48%,#84d21a 49%,#09a9c6)',palette:['#148bd6','#95e1fa','#e7fff3','#49b947','#167c64','#048fae'] },
  { id:'aquamarine',name:'Aquamarine',genre:'Frutiger Aqua',mode:'ocean',dark:true,accent:'#81f5ff',preview:'linear-gradient(160deg,#caffff,#12b4c9,#043165)',palette:['#71e8f2','#169ebf','#005577','#04305a'] },
  { id:'evergreen',name:'Evergreen',genre:'Frutiger Eco',mode:'lake',dark:false,accent:'#167a55',preview:'linear-gradient(160deg,#79cbef,#f3ffd6 44%,#b6e66a 45%,#20876b)',palette:['#5ab4d4','#c8f5ef','#ffeec4','#a9ce43','#3a925a','#4bb7a1'] },
  { id:'afterglow',name:'Afterglow',genre:'Dark Aero',mode:'ribbons',dark:true,accent:'#66f1d3',preview:'linear-gradient(135deg,#02162a,#10486a,#08b997,#153156)',palette:['#020f27','#0a2647','#085371','#0bb8a5','#a8fff0'] },
  { id:'prism',name:'Prism',genre:'Frutiger Metro',mode:'prism',dark:true,accent:'#ffbdd9',preview:'linear-gradient(135deg,#202558,#7c519f,#f2638c,#fcbe6c)',palette:['#171943','#423c7f','#ed649c','#fec66b','#8afae6'] },
  { id:'lotus',name:'Lotus',genre:'Frutiger Zen',mode:'lake',dark:false,accent:'#247c70',preview:'linear-gradient(150deg,#a6c2e9,#f3ece1 47%,#94c5a1 48%,#238e9d)',palette:['#8baacb','#d4dedb','#fff2dc','#88b68e','#35837c','#4ea7ad'] }
];
// Existing repository assets. Their original redistribution rights are not documented.
export const LEGACY = [
  {id:'aero-tech-globe',name:'Tech optimism',genre:'Frutiger Aero',file:'frutiger-aero-asadal-stock-197.jpg',dark:false},
  {id:'eco-arcology',name:'Eco skyline',genre:'Frutiger Eco',file:'frutiger-aero-asadal-stock-66.jpg',dark:false},
  {id:'aero-aquatic',name:'Crystal world',genre:'Frutiger Aqua',file:'frutiger-aero-asadal-stock-69.jpg',dark:false},
  {id:'aqua-reef',name:'Aquarium',genre:'Frutiger Aqua',file:'aquarium.png',dark:true},
  {id:'zen-garden',name:'Garden sanctuary',genre:'Frutiger Zen',file:'frutiger-aero-asadal-stock-137.jpg',dark:false},
  {id:'vista-aurora',name:'Aurora',genre:'Frutiger Aero',file:'windows-vista.jpg',dark:true},
  {id:'bliss-4k',name:'Green hills',genre:'Frutiger Aero',file:'bliss-4k.png',dark:false},
  {id:'aqua-pool',name:'Glass pool',genre:'Frutiger Aqua',file:'archpool.png',dark:true},
  {id:'dark-aero',name:'Dark glass',genre:'Dark Aero',file:'dark-aero-ultimate.png',dark:true},
  {id:'dorfic-strands',name:'Organic strands',genre:'Dorfic',file:'dorfic-strands.png',dark:true},
  {id:'metro-zune',name:'Metro',genre:'Frutiger Metro',file:'frutiger-metro-zune.png',dark:true}
].filter(()=>INCLUDE_LEGACY).map(w=>({...w,accent:w.dark?'#a6fff2':'#057c99',thumb:'wallpapers/thumbs/'+w.id+'.jpg',
  optimized:['aero-tech-globe','aqua-reef','aqua-pool','bliss-4k'].includes(w.id)?'wallpapers/optimized/'+w.id+'.jpg':null,
  preview:'url("wallpapers/thumbs/'+w.id+'.jpg") center / cover'}));
export const FEATURED=(LEGACY.length?LEGACY:WORLDS).slice(0,6);
export const ALL_WORLDS=[...LEGACY,...WORLDS];
export const getWorld = id => ALL_WORLDS.find(w=>w.id===id)||FEATURED[0];
const TAU = Math.PI*2;
function rng(seed=42){return ()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}}
function gradient(ctx,x0,y0,x1,y1,stops){const g=ctx.createLinearGradient(x0,y0,x1,y1);stops.forEach(([p,c])=>g.addColorStop(p,c));return g}
function glow(ctx,x,y,r,color,alpha=1){const g=ctx.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,color);g.addColorStop(1,'transparent');ctx.save();ctx.globalAlpha=alpha;ctx.fillStyle=g;ctx.fillRect(x-r,y-r,r*2,r*2);ctx.restore()}
function ellipse(ctx,x,y,rx,ry,fill){ctx.beginPath();ctx.ellipse(x,y,rx,ry,0,0,TAU);ctx.fillStyle=fill;ctx.fill()}
function softCloud(ctx,x,y,w,h,rand){
  ctx.save();ctx.globalAlpha=.88;
  const puffs=[];
  for(let i=0;i<30;i++){const u=rand()-.5,px=x+u*w,py=y-h*(.08+.36*Math.cos(u*Math.PI))+(rand()-.5)*h*.42,rx=w*(.045+rand()*.11),ry=h*(.19+rand()*.26);puffs.push({px,py,rx,ry})}
  // Layer a blue-grey underside and irregular illuminated cloud lobes.
  for(const {px,py,rx,ry} of puffs){ctx.save();ctx.translate(px,py+ry*.22);ctx.scale(1,ry/rx);const g=ctx.createRadialGradient(0,0,0,0,0,rx);g.addColorStop(0,'rgba(118,174,202,.28)');g.addColorStop(1,'rgba(118,174,202,0)');ellipse(ctx,0,0,rx,rx,g);ctx.restore()}
  for(const {px,py,rx,ry} of puffs){ctx.save();ctx.translate(px,py);ctx.scale(1,ry/rx);const g=ctx.createRadialGradient(-rx*.25,-rx*.24,rx*.08,0,0,rx);g.addColorStop(0,'rgba(255,255,255,.94)');g.addColorStop(.5,'rgba(248,254,255,.74)');g.addColorStop(.82,'rgba(230,247,255,.28)');g.addColorStop(1,'rgba(224,245,255,0)');ellipse(ctx,0,0,rx,rx,g);ctx.restore()}
  ctx.restore()
}
// Actual material cues: rim lighting, refraction bands, specular highlight, caustic reflection.
export function bubble(ctx,x,y,r,opacity=1,globe=false){
  ctx.save();ctx.globalAlpha=opacity;
  const g=ctx.createRadialGradient(x-r*.38,y-r*.42,r*.04,x,y,r);
  g.addColorStop(0,'rgba(255,255,255,.28)');g.addColorStop(.43,'rgba(160,242,255,.08)');g.addColorStop(.73,'rgba(24,147,179,.15)');g.addColorStop(.87,'rgba(3,99,143,.34)');g.addColorStop(.96,'rgba(203,255,255,.82)');g.addColorStop(1,'rgba(255,255,255,.45)');
  ellipse(ctx,x,y,r,r,g);
  ctx.beginPath();ctx.arc(x,y,r*.987,0,TAU);ctx.strokeStyle='#d9ffffb0';ctx.lineWidth=Math.max(.6,r*.012);ctx.stroke();
  if(globe){
    ctx.save();ctx.beginPath();ctx.arc(x,y,r*.92,0,TAU);ctx.clip();ctx.translate(x,y);ctx.rotate(-.29);ctx.scale(r,r);
    const glass=gradient(ctx,-.75,-.8,.72,.9,[[0,'#eaffffbc'],[.33,'#31c0d87a'],[.67,'#1596c590'],[1,'#004e8fb0']]);ellipse(ctx,0,0,.94,.94,glass);
    // Latitude and longitude lines bend across the surface.
    ctx.strokeStyle='#e7ffff9c';ctx.lineWidth=.012;
    for(const q of [-.66,-.43,0,.43,.66]){ctx.beginPath();ctx.ellipse(0,0,Math.max(.05,Math.abs(q)),.94,0,0,TAU);ctx.stroke()}
    for(const q of [-.62,-.32,0,.32,.62]){ctx.beginPath();ctx.ellipse(0,q,Math.sqrt(1-q*q)*.94,.12*(1-Math.abs(q)),0,0,TAU);ctx.stroke()}
    const land=gradient(ctx,-.6,-.7,.8,.7,[[0,'#dfff93'],[.4,'#8ce542'],[.72,'#38bd64'],[1,'#0a8266']]);
    const shape=(points)=>{ctx.beginPath();const last=points.at(-1);ctx.moveTo((last[0]+points[0][0])/2,(last[1]+points[0][1])/2);points.forEach(([a,b],i)=>{const n=points[(i+1)%points.length];ctx.quadraticCurveTo(a,b,(a+n[0])/2,(b+n[1])/2)});ctx.closePath();ctx.fillStyle=land;ctx.fill();ctx.strokeStyle='#e0ffb28c';ctx.lineWidth=.009;ctx.stroke()};
    // Stylized original continental forms, deliberately not a copy of a map asset.
    shape([[-.88,-.40],[-.66,-.63],[-.46,-.68],[-.29,-.55],[-.09,-.58],[.02,-.42],[-.10,-.28],[-.24,-.24],[-.32,-.05],[-.47,.02],[-.55,-.18],[-.76,-.23]]);
    shape([[-.43,.06],[-.24,.1],[-.10,.29],[-.17,.53],[-.39,.8],[-.47,.61],[-.42,.41],[-.55,.25]]);
    shape([[.12,-.42],[.30,-.62],[.58,-.60],[.77,-.39],[.89,-.16],[.66,.01],[.48,-.10],[.36,.09],[.17,-.01],[.02,-.24]]);
    shape([[.15,.04],[.38,.07],[.49,.29],[.28,.59],[.12,.43],[.05,.20]]);
    shape([[.6,.38],[.81,.33],[.94,.53],[.79,.67],[.57,.55]]);
    ctx.restore();
  }
  // A smooth curved reflection follows the surface rather than a flat white circle.
  ctx.save();ctx.translate(x,y);ctx.rotate(-.46);
  const shine=gradient(ctx,0,-r*.91,0,-r*.15,[[0,'#ffffffdc'],[.42,'#ffffff65'],[1,'#ffffff00']]);
  ellipse(ctx,0,-r*.55,r*.69,r*.29,shine);
  ctx.beginPath();ctx.arc(0,0,r*.91,Math.PI*1.03,Math.PI*1.55);ctx.strokeStyle='#ffffffbb';ctx.lineWidth=Math.max(1,r*.027);ctx.lineCap='round';ctx.stroke();
  ctx.beginPath();ctx.arc(0,0,r*.92,.12,.75);ctx.strokeStyle='#b5fffeb0';ctx.lineWidth=Math.max(.7,r*.014);ctx.stroke();ctx.restore();
  ctx.restore();
}
function hills(ctx,W,H,y,fill,points){
  ctx.beginPath();ctx.moveTo(0,y);for(const p of points)ctx.bezierCurveTo(...p.map((v,i)=>i%2===0?v*W:v*H));ctx.lineTo(W,H);ctx.lineTo(0,H);ctx.closePath();ctx.fillStyle=fill;ctx.fill()
}
function meadowTexture(ctx,W,H,rand,amount,near=false){
  ctx.save();ctx.clip();
  for(let i=0;i<amount;i++){
    const x=rand()*W,y=H*(.43+rand()*.57),depth=Math.max(.15,(y/H-.42)*2.1),len=(.7+rand()*3.8)*depth*(near?1.8:1);
    ctx.strokeStyle=i%5===0?'#f5ffb14a':i%3===0?'#163d2d34':'#6cbf4f36';ctx.lineWidth=Math.max(.4,depth*.85);ctx.beginPath();ctx.moveTo(x,y);ctx.quadraticCurveTo(x+len*.15,y-len*.5,x+(rand()-.5)*len,y-len);ctx.stroke();
  }
  ctx.restore();
}
function lake(ctx,W,H,world,rand){
  const [sky,mist,sun,grass,grassDark,water]=world.palette;
  ctx.fillStyle=gradient(ctx,0,0,0,H,[[0,sky],[.40,mist],[.59,sun],[1,water]]);ctx.fillRect(0,0,W,H);
  glow(ctx,W*.89,H*.13,H*.52,'#ffffef',.42);glow(ctx,W*.88,H*.135,H*.115,'#fff',.95);
  for(let i=0;i<12;i++){const a=-.8+i*.18;ctx.beginPath();ctx.moveTo(W*.89,H*.135);ctx.lineTo(W*.89+Math.sin(a)*W*.85,H*.135+Math.cos(a)*H*1.1);ctx.lineTo(W*.89+Math.sin(a+.035)*W*.85,H*.135+Math.cos(a+.035)*H*1.1);ctx.closePath();ctx.fillStyle='#ffffff0a';ctx.fill()}
  softCloud(ctx,W*.16,H*.18,W*.36,H*.14,rand);softCloud(ctx,W*.56,H*.22,W*.25,H*.13,rand);softCloud(ctx,W*.72,H*.34,W*.37,H*.16,rand);softCloud(ctx,W*.3,H*.43,W*.26,H*.12,rand);
  hills(ctx,W,H,H*.66,gradient(ctx,0,H*.52,0,H*.8,[[0,'#a5d99d'],[1,'#448c7d']]),[[.16,.49,.27,.59,.40,.58],[.58,.46,.73,.63,1,.48]]);
  meadowTexture(ctx,W,H,rand,Math.min(2300,Math.round(W*H/550)));
  hills(ctx,W,H,H*.67,gradient(ctx,0,H*.54,0,H*.88,[[0,grass],[.6,grassDark],[1,'#0a847f']]),[[.13,.49,.30,.71,.46,.64],[.65,.51,.78,.57,1,.65]]);
  meadowTexture(ctx,W,H,rand,Math.min(6500,Math.round(W*H/210)),true);
  // Distant clean-tech structures, kept below the horizon, away from the controls.
  if(world.id!=='lotus'){
    for(let i=0;i<11;i++){const x=W*(.69+i*.018),base=H*.633,h=H*(.035+rand()*.085),w=W*(.008+rand()*.009);
      ctx.fillStyle=gradient(ctx,x,0,x+w,0,[[0,'#b4f6e3'],[.45,'#ecffff'],[1,'#4c949e']]);ctx.fillRect(x,base-h,w,h);
      ctx.fillStyle='#e3ffffa3';ctx.fillRect(x+w*.18,base-h+2,w*.18,h-2);ctx.fillStyle='#73bdd080';for(let j=base-h+5;j<base;j+=5)ctx.fillRect(x,j,w,1)}
  }
  // Bright water plane and silky perspective highlights.
  ctx.beginPath();ctx.moveTo(0,H*.73);ctx.bezierCurveTo(W*.24,H*.65,W*.38,H*.79,W*.56,H*.70);ctx.bezierCurveTo(W*.74,H*.65,W*.89,H*.69,W,H*.64);ctx.lineTo(W,H);ctx.lineTo(0,H);ctx.closePath();
  ctx.fillStyle=gradient(ctx,0,H*.65,0,H,[[0,'#d1fcdb'],[.13,'#78e6db'],[.45,water],[.81,'#006b92'],[1,'#054a75']]);ctx.fill();
  ctx.save();ctx.clip();glow(ctx,W*.79,H*.69,H*.35,'#efffdb',.7);
  for(let i=0;i<Math.min(2300,Math.max(360,W*H/550));i++){const y=H*(.66+rand()*.35),depth=(y/H-.65)*2.9,x=rand()*W,len=(.003+rand()*.028)*W*(.25+depth);ctx.strokeStyle=i%5===0?'#d7ffff66':i%3===0?'#d9ffff20':'#075e8129';ctx.lineWidth=.3+depth*1.4;ctx.beginPath();ctx.moveTo(x,y);ctx.quadraticCurveTo(x+len*.5,y+(rand()-.5)*3,x+len,y);ctx.stroke()}
  ctx.restore();
  // Foreground grassy banks with perspective texture and reflected light.
  ctx.beginPath();ctx.moveTo(0,H*.78);ctx.bezierCurveTo(W*.15,H*.74,W*.35,H*.96,W*.63,H);ctx.lineTo(0,H);ctx.closePath();ctx.fillStyle=gradient(ctx,0,H*.76,0,H,[[0,'#b2e860'],[.35,grass],[1,grassDark]]);ctx.fill();ctx.save();ctx.clip();
  meadowTexture(ctx,W,H,rand,Math.min(12000,Math.round(W*H/95)),true);
  for(let i=0;i<1100;i++){const y=H*(.77+rand()*.23),x=rand()*W*.66,d=(y/H-.76)*4;ctx.strokeStyle=i%3===0?'#d4f98e72':'#155e4250';ctx.lineWidth=.4+d;ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x+(rand()-.5)*4*d,y-(1+rand()*6)*d);ctx.stroke()}ctx.restore();
  // The signature floating crystal Earth has a reflection and rings on the lagoon.
  const r=Math.min(H*.225,W*.19),x=W*.77,y=H*.42;
  ctx.save();ctx.globalAlpha=.33;ctx.scale(1,.25);ellipse(ctx,x,H*.78/.25,r*.9,r*.36,gradient(ctx,x-r,0,x+r,0,[[0,'transparent'],[.45,'#d3ffff'],[.7,'#b5eea3'],[1,'transparent']]));ctx.restore();
  for(let i=0;i<5;i++){ctx.beginPath();ctx.ellipse(x,H*(.755+i*.017),r*(.75+i*.27),H*(.011+i*.003),0,0,TAU);ctx.strokeStyle='#e6ffff66';ctx.lineWidth=1.7;ctx.stroke()}
  bubble(ctx,x,y,r,.99,world.id!=='lotus');bubble(ctx,W*.91,H*.58,r*.27,.84);bubble(ctx,W*.58,H*.28,r*.19,.8);bubble(ctx,W*.87,H*.19,r*.105,.8);
  if(world.id==='lotus'){for(let i=0;i<16;i++){const px=W*(.60+rand()*.40),py=H*(.81+rand()*.16),s=3+rand()*13;ellipse(ctx,px,py,s*1.5,s*.44,'#78b88e');ellipse(ctx,px+s*.2,py-s*.4,s*.43,s*.5,'#f2d5dd')}}
}
function ocean(ctx,W,H,world,rand){
  ctx.fillStyle=gradient(ctx,0,0,0,H,[[0,'#c6fcff'],[.14,'#24bfd6'],[.5,'#007b9b'],[1,'#051b44']]);ctx.fillRect(0,0,W,H);
  glow(ctx,W*.72,0,H*.65,'#eeffff',.87);ctx.save();ctx.globalCompositeOperation='screen';
  for(let i=0;i<19;i++){let x=W*(.4+rand()*.65);ctx.beginPath();ctx.moveTo(x,-10);ctx.lineTo(x+W*(rand()-.43),H*.98);ctx.lineTo(x+W*(rand()-.13),H*.98);ctx.closePath();ctx.fillStyle='#b4ffff09';ctx.fill()}
  for(let i=0;i<24;i++){let y=H*(.015+rand()*.12);ctx.beginPath();for(let x=0;x<W+10;x+=12){let yy=y+Math.sin(x*.012+i)*9+Math.sin(x*.027+i*1.7)*4;x===0?ctx.moveTo(x,yy):ctx.lineTo(x,yy)}ctx.strokeStyle='#efffff40';ctx.lineWidth=1.5;ctx.stroke()}
  for(let i=0;i<180;i++){let x=rand()*W,y=rand()*H;ellipse(ctx,x,y,.5+rand()*1.4,.5+rand()*1.4,'#caffff39')}
  ctx.restore();
  for(let i=0;i<8;i++){const x=W*(.60+rand()*.38),y=H*(.2+rand()*.68);bubble(ctx,x,y,H*(.018+rand()*.085),.7)}
  bubble(ctx,W*.76,H*.43,H*.205,1,false);bubble(ctx,W*.89,H*.68,H*.08,.9)
  // A school of stylized small fish in silhouette, not icon sprites.
  for(let i=0;i<22;i++){const x=W*(.53+rand()*.48),y=H*(.55+rand()*.21),s=2+rand()*4;ctx.save();ctx.translate(x,y);ctx.fillStyle='#a8efef5e';ellipse(ctx,0,0,s*2,s,'#a8efef5e');ctx.beginPath();ctx.moveTo(-s,0);ctx.lineTo(-s*3,-s);ctx.lineTo(-s*3,s);ctx.fill();ctx.restore()}
}
function ribbons(ctx,W,H,world,rand,prism=false){
  const p=world.palette;ctx.fillStyle=gradient(ctx,0,0,W,H,[[0,p[0]],[.53,p[1]],[1,p[0]]]);ctx.fillRect(0,0,W,H);
  glow(ctx,W*.82,H*.54,H*.8,p[2],.32);glow(ctx,W*.9,H*.86,H*.65,p[3],.32);
  ctx.save();ctx.globalCompositeOperation='screen';
  for(let i=0;i<7;i++){const shift=i*H*.045;ctx.beginPath();ctx.moveTo(-W*.1,H*(.91-i*.025));ctx.bezierCurveTo(W*.37,H*.96-shift,W*.66,H*.68-shift,W*.83,H*.19-shift);ctx.bezierCurveTo(W*.95,H*.0-shift,W*1.08,H*.18-shift,W*1.13,H*.35-shift);ctx.bezierCurveTo(W*.90,H*.13-shift,W*.83,H*.74-shift,W*.42,H*.96-shift);ctx.closePath();ctx.fillStyle=gradient(ctx,0,H,W,0,[[0,'transparent'],[.42,p[2]+'05'],[.65,p[3]+'44'],[.84,p[4]+'77'],[1,'transparent']]);ctx.fill()}
  for(let i=0;i<40;i++){const s=i*.006*H;ctx.beginPath();ctx.moveTo(W*.28,H*.96-s*.3);ctx.bezierCurveTo(W*.65,H*.94-s,W*.81,H*.37-s,W*1.01,H*.07-s);ctx.strokeStyle=p[4]+(i%7===0?'58':'11');ctx.lineWidth=i%7===0?1.6:.7;ctx.stroke()}
  if(prism){for(let i=0;i<11;i++){const x=W*(.53+rand()*.45),y=H*(.12+rand()*.75),s=H*(.03+rand()*.16);ctx.save();ctx.translate(x,y);ctx.rotate(Math.PI/4);ctx.strokeStyle=i%2?p[4]+'55':p[3]+'67';ctx.lineWidth=1.5;ctx.strokeRect(-s/2,-s/2,s,s);ctx.fillStyle=p[2]+'15';ctx.fillRect(-s/2,-s/2,s,s);ctx.restore()}}
  ctx.restore();bubble(ctx,W*.77,H*.43,H*.17,.72,false);
}
export function renderWorld(canvas,world,width,height,scale=1){
  canvas.width=Math.round(width*scale);canvas.height=Math.round(height*scale);
  const ctx=canvas.getContext('2d');ctx.setTransform(scale,0,0,scale,0,0);
  const rand=rng(827);
  if(world.mode==='lake')lake(ctx,width,height,world,rand);
  else if(world.mode==='ocean')ocean(ctx,width,height,world,rand);
  else if(world.mode==='ribbons'||world.mode==='prism')ribbons(ctx,width,height,world,rand,world.mode==='prism');
  else{ctx.fillStyle=world.dark?'#082f44':'#aee7f0';ctx.fillRect(0,0,width,height)}
}
export class Atmosphere {
  constructor(base,layer,custom){this.base=base;this.layer=layer;this.custom=custom;this.world=getWorld();this.motion=true;this.last=0;this.frame=0;this.ripples=[];this.resize=()=>this.draw();window.addEventListener('resize',this.resize);document.addEventListener('visibilitychange',()=>this.sync());this.draw()}
  set(world,custom=''){
    this.world=world;const token=this.imageToken=(this.imageToken||0)+1;
    this.custom.style.backgroundImage=custom?'url("'+custom+'")':world.thumb?'url("'+world.thumb+'")':'';
    if(!custom&&world.file){
      const original='wallpapers/'+world.file;
      const display=world.optimized&&Math.max(innerWidth,innerHeight)*(devicePixelRatio||1)<=2560?world.optimized:original;
      const image=new Image();
      image.onload=()=>{if(token===this.imageToken)this.custom.style.backgroundImage='url("'+image.getAttribute('src')+'")'};
      image.onerror=()=>{if(image.getAttribute('src')!==original&&token===this.imageToken)image.src=original};
      image.src=display;
    }
    this.draw()
  }
  draw(){const w=window.innerWidth,h=window.innerHeight,dpr=Math.min(window.devicePixelRatio||1,1.6);this.w=w;this.h=h;this.dpr=dpr;renderWorld(this.base,this.world,w,h,dpr);this.layer.width=Math.round(w*dpr);this.layer.height=Math.round(h*dpr);this.ctx=this.layer.getContext('2d');this.ctx.setTransform(dpr,0,0,dpr,0,0);this.paint(0);this.sync()}
  setMotion(motion){this.motion=motion;this.sync();if(!motion)this.paint(0)}
  ripple(x,y){if(!this.motion)return;this.ripples.push({x,y,t:performance.now()});if(this.ripples.length>8)this.ripples.shift()}
  sync(){cancelAnimationFrame(this.frame);if(this.motion&&!document.hidden){this.frame=requestAnimationFrame(this.loop)}}
  loop=(t)=>{if(!this.motion||document.hidden)return;if(t-this.last>=41){this.last=t;this.paint(t)}this.frame=requestAnimationFrame(this.loop)}
  paint(t){if(!this.ctx)return;const {ctx,w,h}=this;ctx.clearRect(0,0,w,h);
    const archival=Boolean(this.world.file||this.custom.style.backgroundImage);
    for(let i=0;i<(archival?3:5);i++){const x=w*(.57+i*.12)+Math.sin(t*.00017+i*2)*12,y=h*(.73-(i%3)*.18)+Math.sin(t*.0003+i*2)*16,r=h*(archival?.008+i*.002:.013+i*.003);bubble(ctx,x,y,r,archival?.29:.48)}
    this.ripples=this.ripples.filter(r=>t-r.t<1150);for(const r of this.ripples){const u=Math.max(0,(t-r.t)/1150);ctx.beginPath();ctx.ellipse(r.x,r.y,4+u*80,3+u*35,0,0,TAU);ctx.strokeStyle='rgba(230,255,255,'+(1-u)*.65+')';ctx.lineWidth=2;ctx.stroke()}
  }
}
