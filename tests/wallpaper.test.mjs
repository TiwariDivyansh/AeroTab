import test from 'node:test';
import assert from 'node:assert/strict';
import {cleanArtworkName,validateArtworkFile,PERSONAL_LIMIT} from '../src/wallpaper-library.mjs';
import {normalize} from '../src/state.mjs';
test('Personal library rejects unsupported and giant files and sanitizes filenames',()=>{
  assert.equal(PERSONAL_LIMIT,40);
  assert.equal(cleanArtworkName('Green hills.webp'),'Green hills');
  assert.equal(cleanArtworkName('  '),'Personal scenery');
  assert.doesNotThrow(()=>validateArtworkFile({type:'image/webp',size:1024}));
  assert.throws(()=>validateArtworkFile({type:'image/svg+xml',size:200}),/Choose a JPEG/);
  assert.throws(()=>validateArtworkFile({type:'image/png',size:30*1024*1024}),/under 20 MB/);
});
test('Personal selection stores an ID rather than a data URL or remote image',()=>{
  const id='26f2d129-0dba-4e0a-9ace-3cfd1a289e4b';
  assert.equal(normalize({wallpaperId:id}).wallpaperId,id);
  assert.equal(normalize({wallpaperId:'https://example.com/image.png'}).wallpaperId,null);
  assert.equal(normalize({wallpaperId:'data:image/png;base64,foo'}).wallpaperId,null);
});
