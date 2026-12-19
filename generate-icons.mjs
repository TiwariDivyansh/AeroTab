// Original glass-orb icon for AeroTab, generated as transparent RGBA PNGs.
// Supersampled signed-distance shapes and lighting; no imported images or fonts.
import {writeFile} from 'node:fs/promises';
import {deflateSync} from 'node:zlib';
const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v));
const lerp=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*clamp(t));
const smooth=(a,b,v)=>{const t=clamp((v-a)/(b-a));return t*t*(3-2*t)};
const distance=(x,y,ax,ay,bx,by)=>{const t=clamp(((x-ax)*(bx-ax)+(y-ay)*(by-ay))/((bx-ax)**2+(by-ay)**2));return Math.hypot(x-ax-t*(bx-ax),y-ay-t*(by-ay))};
function crc32(buffer){let c=0xffffffff;for(const b of buffer){c^=b;for(let i=0;i<8;i++)c=(c>>>1)^((c&1)?0xedb88320:0)}return (c^0xffffffff)>>>0}
function chunk(name,data){const t=Buffer.from(name),size=Buffer.alloc(4),crc=Buffer.alloc(4);size.writeUInt32BE(data.length);crc.writeUInt32BE(crc32(Buffer.concat([t,data])));return Buffer.concat([size,t,data,crc])}
function sample(x,y){
  const r=Math.hypot(x,y),radius=.90;
  if(r>radius)return [0,0,0,0];
  const nx=x/radius,ny=y/radius,z=Math.sqrt(Math.max(0,1-(r/radius)**2));
  const light=clamp(.35+.75*(-nx*.37-ny*.64+z*.5));
  let color=lerp([6,53,87],[60,194,225],light);
  // Curving green horizon, catching the warm light near the upper rim.
  const horizon=.22-.16*x+.28*Math.sin(x*2.4);
  const green=lerp([20,102,53],[168,237,78],light);
  color=lerp(color,green,smooth(horizon-.045,horizon+.035,y)*.88);
  // Reflective cap and refraction under the edge, independent of the logo glyph.
  const gleam=Math.exp(-((x+.27)**2/.31+(y+.52)**2/.085));
  color=lerp(color,[236,255,255],gleam*.74);
  const lower=Math.exp(-((r-.69)**2/.022+(y-.47)**2/.13));
  color=lerp(color,[109,239,233],lower*.40);
  const edge=smooth(.76,.88,r);
  color=lerp(color,[14,78,108],edge*.68);
  const rim=Math.exp(-((r-.865)**2/.00036));
  color=lerp(color,[204,252,255],rim*(.62+.36*Math.max(0,-ny)));
  // An abstract A / open wing, bright at small sizes and cut from the glass.
  const glyph=Math.min(distance(x,y,-.43,.36,.03,-.43),distance(x,y,.03,-.43,.48,.37),distance(x,y,-.25,.11,.25,.11));
  const shadow=Math.min(distance(x,y-.035,-.43,.36,.03,-.43),distance(x,y-.035,.03,-.43,.48,.37),distance(x,y-.035,-.25,.11,.25,.11));
  color=lerp(color,[7,80,84],(1-smooth(.08,.115,shadow))*.63);
  color=lerp(color,lerp([177,235,248],[255,255,255],clamp(.67-y)),1-smooth(.074,.089,glyph));
  // A small reflected pinpoint on the orb rather than an emblem or text.
  const sparkle=Math.exp(-((x+.50)**2/.010+(y+.46)**2/.004));
  color=lerp(color,[255,255,255],sparkle*.85);
  return [...color,255];
}
function png(size){
  const header=Buffer.alloc(13);header.writeUInt32BE(size,0);header.writeUInt32BE(size,4);header[8]=8;header[9]=6;
  const data=Buffer.alloc((size*4+1)*size);const ss=4;
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
    const a=[0,0,0,0];for(let sy=0;sy<ss;sy++)for(let sx=0;sx<ss;sx++){
      const rgba=sample((x+(sx+.5)/ss)/size*2-1,(y+(sy+.5)/ss)/size*2-1);
      const alpha=rgba[3]/255;for(let i=0;i<3;i++)a[i]+=rgba[i]*alpha;a[3]+=rgba[3];
    }
    const p=y*(size*4+1)+1+x*4,alpha=a[3]/255;
    for(let i=0;i<3;i++)data[p+i]=alpha?Math.round(clamp(a[i]/alpha,0,255)):0;
    data[p+3]=Math.round(a[3]/(ss*ss));
  }
  return Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]),chunk('IHDR',header),chunk('IDAT',deflateSync(data,{level:9})),chunk('IEND',Buffer.alloc(0))]);
}
for(const size of [16,32,48,128])await writeFile(new URL('icons/icon-'+size+'.png',import.meta.url),png(size));
console.log('Generated AeroTab transparent icon in four sizes.');
