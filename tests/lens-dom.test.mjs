import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {runInNewContext} from 'node:vm';

test('Lens decorates the page only when enabled and removes its own frame on opt-out',async()=>{
  const script=await readFile(new URL('../content-scripts/lens.js',import.meta.url),'utf8');
  const p='https://example.org/*',key='aerotab.lens',attrs=new Map(),children=[];
  let listener;
  const root={setAttribute:(name,value)=>attrs.set(name,value),removeAttribute:name=>attrs.delete(name),append(el){children.push(el);el.isConnected=true}};
  const document={documentElement:root,createElement(){return {isConnected:false,setAttribute(){},remove(){this.isConnected=false;children.splice(children.indexOf(this),1)}}}};
  const chrome={storage:{local:{get:async()=>({[key]:{sites:[]}})},onChanged:{addListener:fn=>listener=fn}}};
  const context={chrome,document,location:{protocol:'https:',hostname:'example.org'}};
  runInNewContext(script,context);await new Promise(resolve=>setImmediate(resolve));
  assert.equal(children.length,0);assert.equal(attrs.size,0);
  const send=value=>listener({[key]:{newValue:value}},'local');
  send({sites:[p],resolvedPalette:'eco',style:'glass'});
  assert.equal(attrs.get('data-aerotab-lens'),'eco');assert.equal(attrs.get('data-aerotab-style'),'glass');assert.equal(children.length,1);
  send({global:true,excluded:[],resolvedPalette:'metro',style:'halo'});
  assert.equal(attrs.get('data-aerotab-lens'),'metro');assert.equal(children.length,1);
  send({global:true,resolvedPalette:'metro',worldPalette:'aqua',style:'glass',overrides:{[p]:{palette:'world',style:'gloss'}}});
  assert.equal(attrs.get('data-aerotab-lens'),'aqua');assert.equal(attrs.get('data-aerotab-style'),'gloss');
  runInNewContext(script,context);assert.equal(children.length,1);
  send({global:true,excluded:[p]});assert.equal(children.length,0);assert.equal(attrs.size,0);
  send(undefined);assert.equal(children.length,0);
});
