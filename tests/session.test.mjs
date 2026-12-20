import test from 'node:test';
import assert from 'node:assert/strict';
import {ALL_WEB_ORIGINS,LENS_KEY,WORLD_KEY,sitePattern,normalizeLens,changeLens,lensEnabled,resolveLens,worldLensColor} from '../src/lens.mjs';
import {createLensController} from '../src/lens-controller.mjs';
import {createAudioController} from '../src/audio-controller.mjs';

test('Lens only accepts exact ordinary web origins and excludes sites in global mode',()=>{
  const p=sitePattern('https://example.com/articles/1?q=private');
  assert.equal(p,'https://example.com/*');
  for(const url of ['chrome://settings','file:///a','https://user:pass@example.com','https://chromewebstore.google.com'])assert.equal(sitePattern(url),null);
  assert.deepEqual(normalizeLens({sites:[p,p,'https://*/*'],palette:'bogus'}).sites,[p]);
  let c=changeLens({},'site',p,true);
  assert.ok(lensEnabled(c,p));assert.ok(!lensEnabled(c,'https://other.org/*'));
  c=changeLens(c,'global',null,true);c=changeLens(c,'site',p,false);
  assert.ok(!lensEnabled(c,p));assert.ok(lensEnabled(c,'https://other.org/*'));
  c=changeLens(c,'global',null,false);assert.ok(lensEnabled(c,p));
});

test('Lens controller requires permissions, registers exact sites, and removes its registration',async()=>{
  let saved={},registered=[],granted=new Set(),injected=0;
  const api={
    storage:{local:{get:async()=>saved,set:async value=>{saved=value}}},
    tabs:{get:async id=>({id,url:'https://example.com/test'})},
    permissions:{contains:async({origins})=>origins.every(p=>granted.has(p)||ALL_WEB_ORIGINS.every(p=>granted.has(p))),remove:async({origins})=>origins.forEach(p=>granted.delete(p))},
    scripting:{getRegisteredContentScripts:async()=>registered,registerContentScripts:async scripts=>{registered=scripts},updateContentScripts:async scripts=>{registered=scripts},unregisterContentScripts:async()=>{registered=[]},insertCSS:async()=>{},executeScript:async()=>{injected++}}
  };
  const lens=createLensController(api);
  const action={action:'site',tabId:1,value:true};
  await assert.rejects(lens.change(action),/permission/);
  granted.add('https://example.com/*');
  await lens.change(action);
  assert.deepEqual(registered[0].matches,['https://example.com/*']);assert.equal(injected,1);
  await lens.change({...action,value:false});assert.equal(registered.length,0);assert.ok(!granted.has('https://example.com/*'));
  await assert.rejects(lens.change({action:'global',value:true}),/Permission/);
  ALL_WEB_ORIGINS.forEach(p=>granted.add(p));await lens.change({action:'global',value:true});
  assert.deepEqual(registered[0].matches,ALL_WEB_ORIGINS);
  granted.clear();await lens.reconcile();assert.equal(registered.length,0);assert.equal((await lens.status()).global,false);
});

test('audio controller creates only one host, and only on explicit play',async()=>{
  let contexts=[],created=0,commands=[];
  const api={runtime:{getURL:p=>'extension://id/'+p,getContexts:async()=>contexts,sendMessage:async msg=>{commands.push(msg.command);return {ok:true,status:{playing:msg.command==='play'}}}},
    offscreen:{createDocument:async()=>{created++;contexts=[{}]}}};
  const audio=createAudioController(api);
  assert.equal((await audio.command({command:'status'})).status,null);
  await audio.command({command:'volume',volume:.5});assert.equal(created,0);
  await Promise.all([audio.command({command:'play'}),audio.command({command:'play'})]);
  assert.equal(created,1);await audio.command({command:'pause'});
  assert.deepEqual(commands,['play','play','pause']);
});

test('Aero Lens follows the world and preserves an explicit palette and finish',()=>{
  const c=resolveLens({},'eco-arcology');
  assert.equal(c.palette,'world');assert.equal(c.resolvedPalette,'eco');assert.equal(c.style,'halo');
  assert.equal(worldLensColor('vista-aurora'),'aurora');
  assert.equal(worldLensColor('metro-zune'),'metro');
  const custom=resolveLens(changeLens(changeLens(c,'palette',null,'aqua'),'style',null,'glass'),'eco-arcology');
  assert.equal(custom.resolvedPalette,'aqua');assert.equal(custom.style,'glass');
  assert.equal(resolveLens(custom,'dark-aero').resolvedPalette,'aqua');
  assert.throws(()=>changeLens(custom,'style',null,'unknown'),/Unknown glass/);
});

test('Appearance changes and world switching do not use tab permissions',async()=>{
  let data={[WORLD_KEY]:'aero-tech-globe'},writes=0;
  const api={storage:{local:{get:async()=>data,set:async value=>{Object.assign(data,value);writes++}}}};
  const lens=createLensController(api);
  const result=await lens.change({action:'style',value:'glass'});
  assert.equal(result.style,'glass');assert.equal(result.resolvedPalette,'crystal');
  data[WORLD_KEY]='aqua-pool';await lens.refreshWorld();
  assert.equal(data[LENS_KEY].resolvedPalette,'aqua');
  await lens.change({action:'palette',value:'zen'});
  data[WORLD_KEY]='eco-arcology';const before=writes;await lens.refreshWorld();
  assert.equal(writes,before);assert.equal(data[LENS_KEY].resolvedPalette,'zen');
});

test('Disabling Lens retains a host grant shared with another active skin',async()=>{
  const p='https://www.youtube.com/*';
  let data={[LENS_KEY]:{sites:[p]}},registered=[{id:'aerotab-lens',matches:[p]},{id:'aerotab-youtube',matches:[p]}],removed=[];
  const api={
    storage:{local:{get:async()=>data,set:async v=>Object.assign(data,v)}},
    tabs:{get:async()=>({id:1,url:'https://www.youtube.com/watch?v=1'})},
    permissions:{contains:async({origins})=>origins.length===1&&origins[0]===p,remove:async({origins})=>removed.push(...origins)},
    scripting:{getRegisteredContentScripts:async filter=>filter?registered.filter(s=>filter.ids.includes(s.id)):registered,unregisterContentScripts:async({ids})=>{registered=registered.filter(s=>!ids.includes(s.id))}}
  };
  await createLensController(api).change({action:'site',value:false,tabId:1});
  assert.equal(registered.length,1);assert.equal(registered[0].id,'aerotab-youtube');assert.deepEqual(removed,[]);
});

test('Lens manager can turn off all styling without removing grants used by deeper skins',async()=>{
  const a='https://example.com/*',b='https://www.youtube.com/*';
  let data={[LENS_KEY]:{global:true,sites:[a,b],excluded:[a]}},removed=[],unregistered=false;
  const api={
    storage:{local:{get:async()=>data,set:async v=>Object.assign(data,v)}},
    permissions:{remove:async({origins})=>removed.push(...origins)},
    scripting:{getRegisteredContentScripts:async filter=>filter?[{id:'aerotab-lens',matches:ALL_WEB_ORIGINS}]:[{id:'aerotab-lens'},{id:'aerotab-youtube',matches:[b]}],unregisterContentScripts:async()=>{unregistered=true}}
  };
  const lens=createLensController(api);
  const result=await lens.change({action:'disable-all'});
  assert.equal(result.global,false);assert.deepEqual(result.sites,[]);assert.deepEqual(result.excluded,[a]);
  assert.ok(unregistered);assert.ok(removed.includes(a));assert.ok(!removed.includes(b));
  await lens.change({action:'remove-exception',pattern:a});
  assert.deepEqual((await lens.status()).excluded,[]);
});

test('World audio follows aesthetics only when opted in, without ever requesting playback',async()=>{
  const {refreshWorldSound,WORLD_SOUND_KEY,AUDIO_WORLD_KEY}=await import('../src/audio-controller.mjs');
  const {normalize}=await import('../src/state.mjs');
  let prefs={[WORLD_SOUND_KEY]:false,[AUDIO_WORLD_KEY]:'aquamarine'},commands=[];
  const api={storage:{local:{get:async()=>prefs}}},session={command:async msg=>{commands.push(msg);return {ok:true}}};
  assert.equal(await refreshWorldSound(api,session),null);assert.deepEqual(commands,[]);
  prefs[WORLD_SOUND_KEY]=true;await refreshWorldSound(api,session);
  assert.deepEqual(commands,[{command:'select',soundId:'lagoon'}]);
  assert.equal(normalize({theme:'evergreen',sound:'rain',soundFollowsWorld:true}).sound,'forest');
  assert.equal(normalize({theme:'evergreen',sound:'rain',soundFollowsWorld:false}).sound,'rain');
});
