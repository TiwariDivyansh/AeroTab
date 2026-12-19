import test from 'node:test';
import assert from 'node:assert/strict';
import {ALL_WEB_ORIGINS,sitePattern,normalizeLens,changeLens,lensEnabled} from '../src/lens.mjs';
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
  await lens.change({...action,value:false});assert.equal(registered.length,0);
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
