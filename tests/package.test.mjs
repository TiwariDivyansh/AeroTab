import test from 'node:test';
import assert from 'node:assert/strict';
import {inflateRawSync} from 'node:zlib';
import {makeZip,originalEntries} from '../scripts/package.mjs';
test('Original-only ZIP contains the extension and no inherited artwork or music',async()=>{
  const entries=await originalEntries(),names=entries.map(([name])=>name);
  for(const name of ['manifest.json','newtab.html','companion.html','src/companion.mjs','src/worker.mjs','src/edition.mjs','icons/icon-128.png'])assert.ok(names.includes(name));
  assert.ok(!names.some(n=>n.startsWith('wallpapers/')||n.startsWith('sounds/')));
  assert.match(entries.find(([n])=>n==='src/edition.mjs')[1].toString(),/INCLUDE_LEGACY = false/);
  const zip=makeZip(entries);assert.ok(zip.length<250000);assert.deepEqual(zip,makeZip(entries));
  const decoded=new Map();
  for(let pos=0;zip.readUInt32LE(pos)===0x04034b50;){
    const n=zip.readUInt16LE(pos+26),size=zip.readUInt32LE(pos+18),extra=zip.readUInt16LE(pos+28);
    const name=zip.subarray(pos+30,pos+30+n).toString();const start=pos+30+n+extra;
    decoded.set(name,inflateRawSync(zip.subarray(start,start+size)));pos=start+size;
  }
  for(const [name,bytes] of entries)assert.deepEqual(decoded.get(name),bytes);
  assert.throws(()=>makeZip([['../unsafe',Buffer.alloc(0)]]),/Unsafe ZIP/);
});
