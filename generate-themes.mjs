// Generate original glossy Chrome frame textures, without assets or dependencies.
import {mkdir,writeFile} from 'node:fs/promises';
import {deflateSync} from 'node:zlib';
const crc32=buffer=>{let crc=0xffffffff;for(const byte of buffer){crc^=byte;for(let i=0;i<8;i++)crc=(crc>>>1)^((crc&1)?0xedb88320:0)}return (crc^0xffffffff)>>>0};
function chunk(name,data){const type=Buffer.from(name),size=Buffer.alloc(4),crc=Buffer.alloc(4);size.writeUInt32BE(data.length);crc.writeUInt32BE(crc32(Buffer.concat([type,data])));return Buffer.concat([size,type,data,crc])}
function png(width,height,pixel){
  const header=Buffer.alloc(13);header.writeUInt32BE(width,0);header.writeUInt32BE(height,4);header[8]=8;header[9]=2;
  const data=Buffer.alloc((width*3+1)*height);for(let y=0;y<height;y++)for(let x=0;x<width;x++){const p=y*(width*3+1)+1+x*3;pixel(x/Math.max(1,width-1),y/Math.max(1,height-1)).forEach((v,i)=>data[p+i]=Math.max(0,Math.min(255,Math.round(v))))}
  return Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]),chunk('IHDR',header),chunk('IDAT',deflateSync(data,{level:9})),chunk('IEND',Buffer.alloc(0))])
}
const mix=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t);
const themes=[
  {id:'crystal',name:'AeroTab Crystal Glass',base:[148,215,230],light:[236,255,255],deep:[91,176,205],toolbar:[218,243,248],text:[15,56,77],tint:[.53,.32,.4]},
  {id:'aurora',name:'AeroTab Midnight Aurora',base:[16,67,83],light:[74,152,161],deep:[7,26,45],toolbar:[17,50,66],text:[235,252,255],tint:[.5,.4,.65]},
  {id:'aqua',name:'AeroTab Aquamarine',base:[34,111,137],light:[125,229,239],deep:[14,53,91],toolbar:[18,66,86],text:[230,255,255],tint:[.50,.62,.68]},
  {id:'eco',name:'AeroTab Evergreen',base:[139,203,127],light:[246,255,217],deep:[92,158,106],toolbar:[219,245,205],text:[24,70,37],tint:[.28,.54,.33]},
  {id:'metro',name:'AeroTab Metro',base:[164,108,182],light:[255,212,230],deep:[117,69,158],toolbar:[245,223,240],text:[78,33,92],tint:[.83,.44,.44]},
  {id:'zen',name:'AeroTab Lotus',base:[159,204,188],light:[251,248,222],deep:[109,165,156],toolbar:[230,242,224],text:[36,71,63],tint:[.42,.28,.38]},
  {id:'dorfic',name:'AeroTab Dorfic',base:[47,54,106],light:[128,144,213],deep:[21,25,62],toolbar:[35,39,79],text:[243,237,255],tint:[.66,.47,.57]}
];
for(const t of themes){
  const dir=new URL('browser-themes/'+t.id+'/',import.meta.url);await mkdir(dir,{recursive:true});
  const frame=(x,y)=>{
    const vertical=y<.42?mix(t.light,t.base,y/.42):mix(t.deep,t.base,(y-.42)/.58);
    const gleam=Math.exp(-Math.pow((y-.10-.18*Math.sin(x*3.4+1))*14,2))*.2;
    return mix(vertical,t.light,gleam)
  };
  const toolbar=(x,y)=>mix(t.toolbar,t.light,Math.max(0,.30-y*.5));
  await writeFile(new URL('frame.png',dir),png(1920,85,frame));
  await writeFile(new URL('toolbar.png',dir),png(12,90,toolbar));
  const manifest={manifest_version:3,version:'1.0.0',name:t.name,description:'A tactile Aero-inspired browser frame to complement AeroTab.',theme:{images:{theme_frame:'frame.png',theme_toolbar:'toolbar.png'},colors:{frame:t.base,toolbar:t.toolbar,tab_text:t.text,tab_background_text:t.text,bookmark_text:t.text,ntp_text:t.text,ntp_link:t.text,button_background:t.toolbar},tints:{buttons:t.tint}}};
  await writeFile(new URL('manifest.json',dir),JSON.stringify(manifest,null,2)+'\n')
}
console.log('Generated seven original AeroTab native browser themes.');
