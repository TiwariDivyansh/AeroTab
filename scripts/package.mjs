/* Build dependency-free, original-only ZIP files. No unverified legacy binaries
   or unrelated repo files are included. File entries and dates are deterministic. */
import fs from 'node:fs/promises';
import path from 'node:path';
import {deflateRawSync} from 'node:zlib';
import {fileURLToPath,pathToFileURL} from 'node:url';
const repo=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const CRC_TABLE=Array.from({length:256},(_,n)=>{for(let i=0;i<8;i++)n=(n>>>1)^((n&1)?0xedb88320:0);return n>>>0});
function crc32(bytes){let crc=0xffffffff;for(const b of bytes)crc=(crc>>>8)^CRC_TABLE[(crc^b)&255];return (crc^0xffffffff)>>>0}
export function makeZip(entries){
  const locals=[],directory=[];let offset=0;
  for(const [name,value] of [...entries].sort(([a],[b])=>a.localeCompare(b))){
    if(name.startsWith('/')||name.split('/').some(p=>p==='..'||!p)||name.includes('\\'))throw Error('Unsafe ZIP path');
    const filename=Buffer.from(name),data=Buffer.from(value),compressed=deflateRawSync(data,{level:9}),crc=crc32(data);
    const local=Buffer.alloc(30);local.writeUInt32LE(0x04034b50);local.writeUInt16LE(20,4);local.writeUInt16LE(0x800,6);local.writeUInt16LE(8,8);local.writeUInt16LE(33,12);local.writeUInt32LE(crc,14);local.writeUInt32LE(compressed.length,18);local.writeUInt32LE(data.length,22);local.writeUInt16LE(filename.length,26);
    const central=Buffer.alloc(46);central.writeUInt32LE(0x02014b50);central.writeUInt16LE(20,4);central.writeUInt16LE(20,6);central.writeUInt16LE(0x800,8);central.writeUInt16LE(8,10);central.writeUInt16LE(33,14);central.writeUInt32LE(crc,16);central.writeUInt32LE(compressed.length,20);central.writeUInt32LE(data.length,24);central.writeUInt16LE(filename.length,28);central.writeUInt32LE(offset,42);
    locals.push(local,filename,compressed);directory.push(central,filename);offset+=local.length+filename.length+compressed.length;
  }
  const central=Buffer.concat(directory),end=Buffer.alloc(22);end.writeUInt32LE(0x06054b50);end.writeUInt16LE(entries.length,8);end.writeUInt16LE(entries.length,10);end.writeUInt32LE(central.length,12);end.writeUInt32LE(offset,16);
  return Buffer.concat([...locals,central,end]);
}
async function add(entries,name,folder=repo){entries.push([name,await fs.readFile(path.join(folder,name))])}
export async function originalEntries(){
  const entries=[];
  for(const file of ['manifest.json','newtab.html','popup.html','reader.html','companion.html','audio-host.html'])await add(entries,file);
  for(const folder of ['src','content-scripts']){
    for(const item of await fs.readdir(path.join(repo,folder),{withFileTypes:true})){
      if(item.isFile()&&/\.(?:mjs|js|css)$/.test(item.name)&&item.name!=='edition.mjs')await add(entries,folder+'/'+item.name);
    }
  }
  entries.push(['src/edition.mjs',Buffer.from('export const INCLUDE_LEGACY = false;\n')]);
  for(const size of [16,32,48,128])await add(entries,'icons/icon-'+size+'.png');
  entries.push(['ABOUT.txt',Buffer.from('AeroTab original-only edition\n\nThis package contains the project’s original code-rendered worlds, synthesized soundscapes and icon set. The inherited wallpaper and music collection is intentionally absent. You can import your own local artwork and audio.\n\nTo install, extract this ZIP and load the extracted folder via chrome://extensions or edge://extensions (Developer mode → Load unpacked).\n')]);
  return entries;
}
export async function buildPackages(output=path.join(repo,'dist')){
  const manifest=JSON.parse(await fs.readFile(path.join(repo,'manifest.json'),'utf8'));
  await fs.mkdir(output,{recursive:true});
  const entries=await originalEntries();
  const files=[];
  async function save(name,items){const zip=makeZip(items),file=path.join(output,name);await fs.writeFile(file,zip);files.push({file,bytes:zip.length})}
  await save('AeroTab-'+manifest.version+'-original.zip',entries);
  for(const name of ['crystal','aurora','aqua','eco','metro','zen','dorfic']){
    const items=[],folder=path.join(repo,'browser-themes',name);
    for(const file of ['manifest.json','frame.png','toolbar.png'])await add(items,file,folder);
    await save('AeroTab-theme-'+name+'.zip',items);
  }
  return files;
}
if(process.argv[1]&&import.meta.url===pathToFileURL(path.resolve(process.argv[1])).href){
  for(const {file,bytes} of await buildPackages())console.log(path.relative(repo,file)+' ('+Math.ceil(bytes/1024)+' KB)');
}
