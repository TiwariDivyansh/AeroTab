import test from 'node:test';
import assert from 'node:assert/strict';
import {normalizeLens,changeLens,resolveLens,siteAppearance,LENS_KEY,WORLD_KEY} from '../src/lens.mjs';
import {createLensController} from '../src/lens-controller.mjs';
const p='https://example.com/*',q='https://other.org/*';
test('Site-specific finishes are independent of the global setting and follow the world only when chosen',()=>{
  let c=resolveLens({global:true,palette:'metro',style:'glass'},'evergreen');
  c=changeLens(c,'site-appearance',p,{palette:'world',style:'gloss'});
  assert.deepEqual(siteAppearance(c,p),{palette:'world',style:'gloss',color:'eco',finish:'gloss'});
  assert.deepEqual(siteAppearance(c,q),{palette:'inherit',style:'inherit',color:'metro',finish:'glass'});
  c=resolveLens(c,'aquamarine');assert.equal(siteAppearance(c,p).color,'aqua');
  c=changeLens(c,'site-appearance',p,{palette:'inherit',style:'inherit'});assert.deepEqual(c.overrides,{});
  assert.throws(()=>changeLens({},'site-appearance',p,{style:'gloss'}),/Enable Lens/);
  assert.deepEqual(normalizeLens({overrides:{'https://*/*':{style:'gloss'},[p]:{style:'invalid'}}}).overrides,{});
});
test('Site overrides are reset without changing global appearance or asking for site access',async()=>{
  let data={[LENS_KEY]:{global:true,palette:'metro'},[WORLD_KEY]:'aquamarine'};
  const api={storage:{local:{get:async()=>data,set:async v=>Object.assign(data,v)}},tabs:{get:async()=>({url:'https://example.com/path?private=1'})}};
  const lens=createLensController(api);
  const c=await lens.change({action:'site-appearance',tabId:1,value:{style:'gloss',palette:'world'}});
  assert.equal(siteAppearance(c,p).color,'aqua');
  data[WORLD_KEY]='evergreen';await lens.refreshWorld();assert.equal(siteAppearance(await lens.status(),p).color,'eco');
  const reset=await lens.change({action:'reset-site-appearance',pattern:p});assert.deepEqual(reset.overrides,{});assert.equal(reset.palette,'metro');
});
