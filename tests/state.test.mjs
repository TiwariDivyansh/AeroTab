import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile,access} from 'node:fs/promises';
import {normalize,DEFAULTS,safeURL,searchTarget,localDate,Store,LAYOUT_PRESETS,normalizeLayout,moveBookmark} from '../src/state.mjs';
import {WORLDS,LEGACY,FEATURED,ALL_WORLDS,getWorld} from '../src/worlds.mjs';
import {findCities,readWeather,siteOrigins} from '../src/services.mjs';
import {SOUNDS,TRACKS,getSound} from '../src/audio.mjs';

test('default state has valid assets and distinct curated and original worlds',()=>{
  assert.equal(DEFAULTS.theme,FEATURED[0].id);
  assert.equal(ALL_WORLDS.length,new Set(ALL_WORLDS.map(w=>w.id)).size);
  assert.ok(WORLDS.length>=6);
  assert.equal(getWorld('not-a-world').id,DEFAULTS.theme);
  assert.equal(getSound('missing').id,SOUNDS[0].id);
});
test('every configured existing asset is present',async()=>{
  await Promise.all(LEGACY.map(w=>access(new URL('../wallpapers/'+w.file,import.meta.url))));
  await Promise.all(TRACKS.map(t=>access(new URL('../'+t.file,import.meta.url))));
});
test('every artwork has a compact JPEG preview and large originals have smaller display copies',async()=>{
  function jpegDimensions(data){
    let offset=2;
    while(offset+8<data.length){
      if(data[offset++]!==0xff)throw Error('Invalid JPEG marker');
      while(data[offset]===0xff)offset++;
      const marker=data[offset++],length=data.readUInt16BE(offset);
      if([0xc0,0xc1,0xc2,0xc3].includes(marker))return [data.readUInt16BE(offset+5),data.readUInt16BE(offset+3)];
      if(length<2||marker===0xda)break;
      offset+=length;
    }
    throw Error('Missing JPEG dimensions');
  }
  let total=0;
  for(const w of LEGACY){
    const thumbnail=await readFile(new URL('../'+w.thumb,import.meta.url));
    assert.equal(thumbnail.subarray(0,2).toString('hex'),'ffd8');total+=thumbnail.length;
    const dimensions=jpegDimensions(thumbnail);
    assert.ok(Math.min(...dimensions)>50&&Math.max(...dimensions)<=640,w.id+' thumbnail dimensions');
    if(w.optimized){
      const optimized=await readFile(new URL('../'+w.optimized,import.meta.url));
      const original=await readFile(new URL('../wallpapers/'+w.file,import.meta.url));
      assert.equal(optimized.subarray(0,2).toString('hex'),'ffd8');
      const fullDimensions=jpegDimensions(optimized);
      assert.ok(Math.min(...fullDimensions)>500&&Math.max(...fullDimensions)<=2560,w.id+' display dimensions');
      assert.ok(optimized.length<original.length,w.id);
    }
  }
  assert.ok(total<500000);
});
test('a fresh install contains no imposed links or optional widgets',()=>{
  const fresh=normalize();assert.deepEqual(fresh.bookmarks,[]);
  assert.equal(fresh.layout.weather,false);assert.equal(fresh.layout.focus,false);assert.equal(fresh.layout.sound,false);
  assert.equal(fresh.layout.clock,true);assert.equal(fresh.layout.search,true);
});
test('layout presets preserve personal content and normalize invalid inputs',()=>{
  const old={bookmarks:[{id:'a',label:'My site',url:'https://example.com'}],stickyNotesContent:'Keep this'};
  for(const layout of Object.values(LAYOUT_PRESETS)){
    const current=normalize({...old,layout});
    assert.equal(current.bookmarks.length,1);assert.equal(current.stickyNotesContent,'Keep this');assert.deepEqual(current.layout,layout);
  }
  const bad=normalizeLayout({clock:'false',alignment:'up',clockStyle:'invalid',clockSize:200,veil:-15,unknown:true});
  assert.equal(bad.clock,true);assert.equal(bad.alignment,'left');assert.equal(bad.clockSize,125);assert.equal(bad.veil,0);assert.equal(bad.unknown,undefined);
  assert.equal(normalize({artworkFit:'contain',artworkPosition:'right'}).artworkFit,'contain');
  assert.equal(normalize({artworkFit:'bad',artworkPosition:'bad'}).artworkPosition,'center');
});
test('shortcut reordering is immutable and handles boundaries',()=>{
  const links=[{id:'a'},{id:'b'},{id:'c'}];
  assert.deepEqual(moveBookmark(links,'b',-1).map(b=>b.id),['b','a','c']);
  assert.deepEqual(moveBookmark(links,'b',1).map(b=>b.id),['a','c','b']);
  assert.deepEqual(links.map(b=>b.id),['a','b','c']);
  for(const [id,delta] of [['a',-1],['c',1],['missing',1],['a',0.5]])assert.equal(moveBookmark(links,id,delta),links);
});
test('URL validation accepts safe navigation, rejects unsafe schemes and credentials',()=>{
  assert.equal(safeURL('example.com'), 'https://example.com/');
  assert.equal(safeURL('https://example.com/a?x=b'),'https://example.com/a?x=b');
  assert.equal(safeURL('localhost:3210'),'https://localhost:3210/');
  for(const v of ['javascript:alert(1)','data:text/html,abc','file:///secret','https://user:password@example.com','https://a b',''])assert.equal(safeURL(v),null,v);
});
test('search routing handles URLs, provider choices, special characters and blank terms',()=>{
  assert.equal(searchTarget('example.com/path','google'),'https://example.com/path');
  assert.equal(searchTarget('frutiger & aero','duckduckgo'),'https://duckduckgo.com/?q=frutiger%20%26%20aero');
  assert.equal(searchTarget('water','youtube'),'https://www.youtube.com/results?search_query=water');
  assert.equal(searchTarget('','google'),null);
  assert.equal(searchTarget('water','invalid'),'https://www.google.com/search?q=water');
});
test('normalization preserves migrated content, clamps settings and discards unsafe data',()=>{
  const migrated=normalize({theme:'aqua-marine',userName:'Alex',soundVolume:4,bookmarks:[{id:'a',label:'Example',url:'example.com'},{label:'Bad',url:'javascript:alert(1)'}],tasks:[{id:'t',text:'Revise',done:true}],diaryEntries:[{id:'d',text:'Note',timestamp:10}],stickyNotesContent:'A note',unknown:'ignore'});
  assert.equal(migrated.theme,'aquamarine');assert.equal(migrated.soundVolume,1);assert.equal(migrated.bookmarks.length,1);assert.equal(migrated.tasks[0].text,'Revise');assert.equal(migrated.diaryEntries[0].text,'Note');assert.equal(migrated.stickyNotesContent,'A note');assert.equal(migrated.unknown,undefined);
  assert.equal(normalize(null).theme,FEATURED[0].id);
  assert.equal(normalize({weatherLocation:{name:'X',latitude:100,longitude:20}}).weatherLocation,null);
  assert.equal(localDate(new Date(2026,11,18)),'2026-12-18');
});
test('local migration and partial saves persist without overwriting other fields',async()=>{
  const data=new Map([['aerotab_settings',JSON.stringify({userName:'Alex',stickyNotesContent:'hello',theme:'eco'})]]);
  globalThis.localStorage={getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v)};
  const store=new Store();const first=await store.load();assert.equal(first.userName,'Alex');assert.equal(first.stickyNotesContent,'hello');
  await store.set({theme:'afterglow'});const second=await store.load();assert.equal(second.theme,'afterglow');assert.equal(second.stickyNotesContent,'hello');delete globalThis.localStorage;
});
test('weather services send only an explicit city or coordinates and respond to mocks',async()=>{
  let request;
  const city=await findCities('Jaipur',async url=>{request=url;return {ok:true,json:async()=>({results:[{name:'Jaipur',admin1:'Rajasthan',country:'India',latitude:26.9,longitude:75.8}]})}});
  assert.equal(city[0].name,'Jaipur, Rajasthan, India');assert.equal(request.searchParams.get('name'),'Jaipur');
  const weather=await readWeather(city[0],'imperial',true,async url=>{request=url;return {ok:true,json:async()=>({current:{temperature_2m:72.4,weather_code:0}})}});
  assert.equal(weather.temperature,'72°F');assert.equal(request.searchParams.get('temperature_unit'),'fahrenheit');
});
test('manifest only requests declared permissions and references real modules',async()=>{
  const manifest=JSON.parse(await readFile(new URL('../manifest.json',import.meta.url),'utf8'));
  assert.equal(manifest.manifest_version,3);assert.equal(manifest.chrome_url_overrides.newtab,'newtab.html');
  assert.ok(!manifest.host_permissions.includes('<all_urls>'));assert.ok(!manifest.content_scripts);assert.ok(manifest.permissions.includes('sidePanel'));assert.deepEqual(new Set(manifest.optional_host_permissions),new Set([...Object.values(siteOrigins).flat(),'https://*/*','http://*/*']));
  for(const path of [manifest.chrome_url_overrides.newtab,manifest.background.service_worker,manifest.action.default_popup,manifest.side_panel.default_path,...Object.values(manifest.icons)])await access(new URL('../'+path,import.meta.url));
});

test('companion themes have PNG textures and valid manifests',async()=>{
  for(const name of ['crystal','aurora','aqua','eco','metro','zen','dorfic']){
    const dir=new URL('../browser-themes/'+name+'/',import.meta.url);
    const manifest=JSON.parse(await readFile(new URL('manifest.json',dir),'utf8'));
    assert.equal(manifest.manifest_version,3);
    assert.ok(manifest.theme && !manifest.permissions);
    for(const path of Object.values(manifest.theme.images)){
      const png=await readFile(new URL(path,dir));
      assert.equal(png.subarray(0,8).toString('hex'),'89504e470d0a1a0a');
      assert.ok(png.readUInt32BE(16)>0 && png.readUInt32BE(20)>0);
    }
  }
});
