import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {inflateSync} from 'node:zlib';

test('The original AeroTab icons have transparent corners and correct dimensions',async()=>{
  for(const size of [16,32,48,128]){
    const png=await readFile(new URL('../icons/icon-'+size+'.png',import.meta.url));
    assert.equal(png.subarray(0,8).toString('hex'),'89504e470d0a1a0a');
    assert.equal(png.readUInt32BE(16),size);assert.equal(png.readUInt32BE(20),size);
    assert.equal(png[25],6,'RGBA color type');
    let parts=[];for(let offset=8;offset<png.length;){const n=png.readUInt32BE(offset),kind=png.subarray(offset+4,offset+8).toString();if(kind==='IDAT')parts.push(png.subarray(offset+8,offset+8+n));offset+=12+n}
    const data=inflateSync(Buffer.concat(parts)),stride=size*4+1;
    assert.equal(data[4],0);assert.equal(data[(size-1)*stride+size*4],0);
    assert.equal(data[Math.floor(size/2)*stride+Math.floor(size/2)*4+4],255);
  }
});
