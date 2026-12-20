/* Executed on demand in the current tab's isolated world. No network calls or hidden-content extraction. */
export function extractArticle(){
  const skipped='nav,aside,footer,form,dialog,[role="navigation"],[role="complementary"],[role="dialog"],[aria-hidden="true"],[hidden],script,style,template';
  function visible(node){
    if(!node||node.closest(skipped)||!node.getClientRects().length)return false;
    for(let el=node;el;el=el.parentElement){
      const style=getComputedStyle(el);
      if(style.display==='none'||style.visibility==='hidden'||style.visibility==='collapse'||Number(style.opacity)===0||style.contentVisibility==='hidden')return false;
      if((style.overflow==='hidden'||style.overflowY==='hidden'||style.overflow==='clip')&&el!==document.body&&el!==document.documentElement){
        const bounds=el.getBoundingClientRect(),r=node.getBoundingClientRect();
        if(bounds.height<2||r.top>=bounds.bottom||r.bottom<=bounds.top)return false;
      }
    }
    return true;
  }
  const clean=text=>text.replace(/\s+/g,' ').trim();
  function collect(root){
    const out=[];let chars=0;let listGroup=0,lastList=null;
    for(const el of root.querySelectorAll('h1,h2,h3,h4,h5,h6,p,li,blockquote,pre,figcaption')){
      if(!visible(el)||el.parentElement?.closest('blockquote,pre,li'))continue;
      const kind=el.tagName.toLowerCase(),text=kind==='pre'?el.innerText.trim():clean(el.innerText||'');
      if(!text||text.length>20000||chars+text.length>350000||out.length>=1800)continue;
      if(['p','li'].includes(kind)&&el.querySelector('a')&&clean(Array.from(el.querySelectorAll('a')).map(a=>a.innerText).join(' ')).length>text.length*.8)continue;
            const block={kind,text};
      if(kind!=='pre'){
        let cursor=0;const links=[];
        for(const a of el.querySelectorAll('a[href]')){
          if(!visible(a)||links.length>=100)continue;
          const label=clean(a.innerText||'');if(!label)continue;
          let url;try{url=new URL(a.href);if(!['http:','https:'].includes(url.protocol)||url.username||url.password)continue}catch{continue}
          const start=text.indexOf(label,cursor);if(start<0)continue;
          cursor=start+label.length;links.push({start,end:cursor,href:url.href});
        }
        if(links.length)block.links=links;
      }
      if(kind==='li'){
        const parent=el.parentElement;
        if(parent!==lastList){listGroup++;lastList=parent}
        if(parent?.tagName==='OL'){
          const siblings=Array.from(parent.children).filter(n=>n.tagName==='LI'),index=siblings.indexOf(el);
          let value=parent.hasAttribute('start')?Number(parent.getAttribute('start')):parent.reversed?siblings.length:1;
          for(let i=0;i<=index;i++){if(siblings[i].hasAttribute('value'))value=Number(siblings[i].getAttribute('value'));else if(i>0)value+=parent.reversed?-1:1}
          block.list={group:listGroup,ordered:true,value:Number.isFinite(value)?value:1};
        }else block.list={group:listGroup,ordered:false};
      }else lastList=null;
      out.push(block);chars+=text.length;
    }
    return {blocks:out,chars}
  }
  const candidates=Array.from(document.querySelectorAll('article,main,[role="main"]')).filter(visible).slice(0,30);
  const rank=candidates.map(el=>({el,...collect(el)})).sort((a,b)=>b.chars-a.chars);
  const best=rank[0]?.chars>=300?rank[0]:{el:document.body,...collect(document.body)};
  const h1=Array.from(best.el.querySelectorAll('h1')).find(visible);
  const title=clean(h1?.innerText||document.title||location.hostname).slice(0,300);
  const blocks=best.blocks.filter(b=>!(b.kind==='h1'&&b.text===title));
  const meaningful=blocks.filter(b=>b.kind==='p'||b.kind==='blockquote').reduce((sum,b)=>sum+b.text.length,0);
  if(meaningful<240)return null;
  return {title,blocks,url:location.href,lang:document.documentElement.lang||''};
}
const kinds=new Set(['h1','h2','h3','h4','h5','h6','p','li','blockquote','pre','figcaption']);
export const READER_PREFIX='aerotab.reader.';
export function normalizeArticle(value){
  if(!value||typeof value.title!=='string'||!Array.isArray(value.blocks))throw Error('No readable article was found on this page.');
  let url;
  try{url=new URL(value.url);if(!['http:','https:'].includes(url.protocol)||url.username||url.password)throw Error()}catch{throw Error('This page cannot be read in Aero Reader.')}
  let length=0;const blocks=[];
  for(const block of value.blocks.slice(0,1800)){
    if(!block||!kinds.has(block.kind)||typeof block.text!=='string')continue;
    const text=block.text.trim().slice(0,20000);
    if(!text||length+text.length>350000)continue;
        const cleanBlock={kind:block.kind,text};
    if(Array.isArray(block.links)&&block.kind!=='pre'){
      let cursor=0;const links=[];
      for(const l of block.links.slice(0,100)){
        if(!l||!Number.isInteger(l.start)||!Number.isInteger(l.end)||l.start<cursor||l.end<=l.start||l.end>text.length||typeof l.href!=='string'||l.href.length>4096)continue;
        try{const u=new URL(l.href);if(!['http:','https:'].includes(u.protocol)||u.username||u.password)continue;
          links.push({start:l.start,end:l.end,href:u.href});cursor=l.end;
        }catch{}
      }
      if(links.length)cleanBlock.links=links;
    }
    if(block.kind==='li'&&block.list&&Number.isInteger(block.list.group)){
      cleanBlock.list={group:block.list.group,ordered:block.list.ordered===true};
      if(cleanBlock.list.ordered&&Number.isSafeInteger(block.list.value))cleanBlock.list.value=block.list.value;
    }
    blocks.push(cleanBlock);length+=text.length;
  }
  if(length<240)throw Error('No readable article was found on this page.');
  return {title:value.title.trim().slice(0,300)||url.hostname,url:url.href,lang:typeof value.lang==='string'?value.lang.slice(0,35):'',blocks};
}
export function wordCount(article){
  const text=article.blocks.map(b=>b.text).join(' ');
  if(typeof Intl.Segmenter==='function'){
    try{let n=0;for(const segment of new Intl.Segmenter(article.lang||undefined,{granularity:'word'}).segment(text))if(segment.isWordLike)n++;return n}catch{}
  }
  return text.trim().split(/\s+/).filter(Boolean).length;
}
export function createReaderController(api){
  async function open(tabId){
    if(!Number.isInteger(tabId))throw Error('Select a regular webpage first.');
    let result;
    try{[result]=await api.scripting.executeScript({target:{tabId},func:extractArticle})}catch{throw Error('Reader is not available on this page.')}
    const article=normalizeArticle(result?.result);
    const key=READER_PREFIX+crypto.randomUUID();
    const existing=await api.storage.session.get(null);
    const entries=Object.entries(existing).filter(([k])=>k.startsWith(READER_PREFIX));
    // Cap snapshots so long browsing sessions never retain an unbounded article history.
    const expired=entries.filter(([,v])=>Date.now()-v.created>24*60*60*1000);
    const oldest=entries.filter(([k])=>!expired.some(([e])=>e===k)).sort((a,b)=>a[1].created-b[1].created);
    const remove=[...expired,...oldest.slice(0,Math.max(0,oldest.length-4))].map(([k])=>k);
    if(remove.length)await api.storage.session.remove(remove);
    await api.storage.session.set({[key]:{article,created:Date.now(),sourceTab:tabId}});
    try{
      const tab=await api.tabs.create({url:api.runtime.getURL('reader.html')+'?id='+key.slice(READER_PREFIX.length),openerTabId:tabId});
      if(Number.isInteger(tab.id))await api.storage.session.set({[key]:{article,created:Date.now(),sourceTab:tabId,readerTab:tab.id}});
      return {ok:true};
    }catch(e){await api.storage.session.remove(key);throw e}
  }
  async function close(tabId){
    const values=await api.storage.session.get(null);
    const keys=Object.entries(values).filter(([k,v])=>k.startsWith(READER_PREFIX)&&v.readerTab===tabId).map(([k])=>k);
    if(keys.length)await api.storage.session.remove(keys);
  }
  return {open,close};
}
