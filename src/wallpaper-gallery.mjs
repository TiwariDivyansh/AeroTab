import {ALL_WORLDS,getWorld} from './worlds.mjs';
import {listArtwork,importArtwork,deleteArtwork,PERSONAL_LIMIT} from './wallpaper-library.mjs';
// Gallery element lifetimes own the thumbnail object URLs.
export function mountArtworkGallery({state,select,clear,notify}){
  const $=id=>document.getElementById(id),grid=$('personal-grid'),input=$('wallpaper-input'),mood=$('personal-mood'),status=$('personal-status');
  let urls=[],generation=0,busy=false;
  for(const world of ALL_WORLDS){
    const opt=document.createElement('option');opt.value=world.id;opt.textContent=world.genre+' — '+world.name;mood.append(opt);
  }
  function message(value){status.textContent=value}
  async function refresh(){
    const token=++generation;
    try{
      const items=await listArtwork();if(token!==generation)return;
      urls.forEach(url=>URL.revokeObjectURL(url));urls=[];grid.replaceChildren();
      $('personal-count').textContent=items.length+'/'+PERSONAL_LIMIT;
      $('personal-empty').hidden=items.length>0;
      for(const item of items){
        const card=document.createElement('div');card.className='personal-card';
        const pick=document.createElement('button');pick.type='button';pick.className='theme-card';pick.dataset.personal=item.id;
        pick.setAttribute('aria-pressed',String(state().wallpaperId===item.id));
        pick.classList.toggle('active',state().wallpaperId===item.id);
        const img=document.createElement('img');img.alt='';img.loading='lazy';const url=URL.createObjectURL(item.thumb);urls.push(url);img.src=url;
        const text=document.createElement('div'),name=document.createElement('strong'),genre=document.createElement('small');
        name.textContent=item.name;genre.textContent=getWorld(item.theme).genre;text.append(name,genre);pick.append(img,text);
        pick.onclick=async()=>{try{await select(item);await refresh()}catch(e){message(e.message)}};
        const remove=document.createElement('button');remove.type='button';remove.className='personal-remove';remove.textContent='×';remove.title='Remove '+item.name;remove.setAttribute('aria-label','Remove '+item.name);
        remove.onclick=async()=>{try{await deleteArtwork(item.id);if(state().wallpaperId===item.id)await clear();await refresh();notify('Artwork removed')}catch(e){message(e.message)}};
        card.append(pick,remove);grid.append(card);
      }
      $('remove-wallpaper').hidden=!state().wallpaperId;
    }catch(e){message(e.message)}
  }
  input.onchange=async()=>{
    if(busy||!input.files.length)return;
    const files=[...input.files].slice(0,PERSONAL_LIMIT);
    busy=true;input.disabled=true;let count=0,last,failed=0,error='';
    try{
      for(const file of files){try{last=await importArtwork(file,mood.value);count++}catch(e){failed++;error=e.message}}
      if(last)await select(last);
      await refresh();
      message(count+' artwork'+(count===1?'':'s')+' saved locally.'+(failed?' '+failed+' skipped: '+error:''));
      if(count)notify('Personal artwork saved');
    }finally{busy=false;input.disabled=false;input.value=''}
  };
  $('personal-jump').onclick=()=>{$('personal-collection').scrollIntoView({block:'start'});mood.focus({preventScroll:true})};
  $('remove-wallpaper').onclick=async()=>{try{await clear();await refresh()}catch(e){message(e.message)}};
  return {refresh,open(){mood.value=state().theme;return refresh()},updateSelection(){for(const card of grid.querySelectorAll('[data-personal]')){const selected=card.dataset.personal===state().wallpaperId;card.classList.toggle('active',selected);card.setAttribute('aria-pressed',String(selected))}$('remove-wallpaper').hidden=!state().wallpaperId}};
}
