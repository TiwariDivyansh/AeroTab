import test from 'node:test';
import assert from 'node:assert/strict';
import {normalizeArticle,wordCount,createReaderController,extractArticle,READER_PREFIX} from '../src/reader.mjs';
const article={title:'A garden of the future',url:'https://example.com/article',lang:'en',blocks:[{kind:'p',text:'A green landscape with blue skies and clear water. '.repeat(8)},{kind:'script',text:'alert(1)'},{kind:'h2',text:'A new world'}]};
test('Reader validates URLs and only accepts text blocks, not executable markup',()=>{
  const a=normalizeArticle(article);
  assert.deepEqual(a.blocks.map(b=>b.kind),['p','h2']);
  assert.ok(wordCount(a)>40);
  assert.throws(()=>normalizeArticle({...article,url:'javascript:alert(1)'}),/cannot be read/);
  assert.throws(()=>normalizeArticle({...article,url:'https://user:password@example.com'}),/cannot be read/);
  assert.throws(()=>normalizeArticle({...article,blocks:[]}),/No readable/);
});
test('Reader creates a temporary snapshot only after explicit extraction and deletes it on close',async()=>{
  let data={},created=[],executions=0;
  const api={
    scripting:{executeScript:async ({target,func})=>{assert.equal(target.tabId,8);assert.equal(func,extractArticle);executions++;return [{result:article}]}},
    storage:{session:{get:async()=>data,set:async value=>{Object.assign(data,value)},remove:async keys=>{for(const key of [].concat(keys))delete data[key]}}},
    runtime:{getURL:p=>'extension://test/'+p},
    tabs:{create:async options=>{created.push(options);return {id:9}}}
  };
  const reader=createReaderController(api);
  assert.equal(executions,0);
  await reader.open(8);assert.equal(executions,1);assert.equal(created[0].openerTabId,8);
  const key=Object.keys(data)[0];assert.ok(key.startsWith(READER_PREFIX));assert.equal(data[key].readerTab,9);
  assert.ok(created[0].url.startsWith('extension://test/reader.html?id='));
  await reader.close(9);assert.deepEqual(data,{});
  await assert.rejects(reader.open(null),/regular webpage/);
});
test('Reader does not open a tab or retain content if the page is not readable',async()=>{
  const api={scripting:{executeScript:async()=>[{result:null}]},storage:{session:{set:async()=>assert.fail('No snapshot should be stored')}},tabs:{create:async()=>assert.fail('No tab should be created')}};
  await assert.rejects(createReaderController(api).open(1),/No readable article/);
});

test('Reader keeps only bounded, non-overlapping safe HTTP links and ordered-list metadata',()=>{
  const text='Read the guide and more information. '.repeat(12);
  const a=normalizeArticle({...article,blocks:[{kind:'p',text,links:[
    {start:9,end:14,href:'https://example.com/guide'},
    {start:1,end:5,href:'https://example.com/overlap'},
    {start:15,end:18,href:'javascript:alert(1)'},
    {start:19,end:23,href:'https://user:password@example.com'}
  ]},{kind:'li',text:'Third item',list:{group:1,ordered:true,value:3}}]});
  assert.deepEqual(a.blocks[0].links,[{start:9,end:14,href:'https://example.com/guide'}]);
  assert.deepEqual(a.blocks[1].list,{group:1,ordered:true,value:3});
});
