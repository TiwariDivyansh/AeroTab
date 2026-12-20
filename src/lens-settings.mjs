import {ALL_WEB_ORIGINS,normalizeLens} from './lens.mjs';
export function mountLensSettings(){
  const root=document.getElementById('lens-manager');
  if(!root)return {refresh:()=>{}};
  const find=id=>document.getElementById(id),enabled=find('lens-manage-global'),disable=find('lens-disable-all'),status=find('lens-manager-status');
  const installed=Boolean(globalThis.chrome?.runtime?.id&&globalThis.chrome?.storage?.local);
  let current=normalizeLens(),busy=false;
  async function request(type,extra={}){
    const r=await chrome.runtime.sendMessage({type,...extra});
    if(!r||r.error)throw Error(r?.error||'Lens is unavailable.');return normalizeLens(r);
  }
  function render(){
    enabled.checked=current.global;enabled.disabled=busy||!installed;
    disable.disabled=busy||!installed||(!current.global&&!current.sites.length);
    function renderList(id,patterns,action,empty,label){
      const parent=find(id);parent.replaceChildren();
      if(!patterns.length){const p=document.createElement('p');p.className='field-hint';p.textContent=empty;parent.append(p);return}
      for(const pattern of [...patterns].sort()){
        const row=document.createElement('div');row.className='lens-managed-row';
        const text=document.createElement('span');text.textContent=pattern.replace(/\/\*$/,'');text.title=pattern;
        const button=document.createElement('button');button.type='button';button.className='gel';button.textContent=label;button.disabled=busy;button.setAttribute('aria-label',label+' '+text.textContent);
        button.onclick=()=>change(action,{pattern});row.append(text,button);parent.append(row);
      }
    }
    renderList('lens-managed-sites',current.sites,'remove-site','No individually enabled websites.','Remove');
    renderList('lens-managed-exceptions',current.excluded,'remove-exception','No exceptions.','Remove');
    renderList('lens-managed-looks',Object.keys(current.overrides),'reset-site-appearance','No custom site appearances.','Reset');
    find('lens-global-note').textContent=current.global?'All-site mode is active; individually listed sites may remain styled until it is turned off.':'Site access is granted only to the websites you select.';
  }
  async function change(action,extra={}){
    if(!installed||busy)return;
    busy=true;render();
    try{
      if(action==='global'&&extra.value&&!await chrome.permissions.request({origins:ALL_WEB_ORIGINS}))throw Error('Site access was not granted.');
      current=await request('lens-change',{action,...extra});
      status.textContent=action==='disable-all'?'Lens is off everywhere.':'Website settings updated.';
    }catch(e){status.textContent=e.message}finally{busy=false;render()}
  }
  enabled.onchange=e=>{const value=e.target.checked;change('global',{value})};
  disable.onclick=()=>change('disable-all');
  async function refresh(){
    if(!installed){status.textContent='Available when AeroTab is installed as an extension.';render();return}
    if(busy)return;
    try{current=await request('lens-status');render()}catch(e){status.textContent=e.message}
  }
  if(installed)chrome.storage.onChanged.addListener((changes,area)=>{if(area==='local'&&changes['aerotab.lens']&&!busy){current=normalizeLens(changes['aerotab.lens'].newValue);render()}});
  render();return {refresh};
}
