// A local-only IndexedDB gallery. Imported artwork is never uploaded or synced.
import {getWorld} from './worlds.mjs';
export const PERSONAL_LIMIT=40;
const PERSONAL_BYTES=50*1024*1024;
const IMAGE_TYPES=new Set(['image/jpeg','image/png','image/webp','image/avif']);
let galleryDb;
function database(){
  if(galleryDb)return galleryDb;
  galleryDb=new Promise((resolve,reject)=>{
    if(!globalThis.indexedDB){reject(Error('Local artwork storage is unavailable.'));return}
    const request=indexedDB.open('aerotab-artwork',1);
    request.onupgradeneeded=()=>{if(!request.result.objectStoreNames.contains('artwork'))request.result.createObjectStore('artwork',{keyPath:'id'})};
    request.onsuccess=()=>resolve(request.result);request.onerror=()=>reject(request.error||Error('Could not open artwork storage'));
  });
  galleryDb.catch(()=>{galleryDb=null});return galleryDb;
}
async function transaction(mode,operation){
  const db=await database();
  return new Promise((resolve,reject)=>{
    const tx=db.transaction('artwork',mode),store=tx.objectStore('artwork');
    let request;try{request=operation(store)}catch(e){reject(e);return}
    tx.oncomplete=()=>resolve(request?.result);tx.onabort=()=>reject(tx.error||Error('Artwork storage transaction aborted'));tx.onerror=()=>reject(tx.error||Error('Artwork storage error'));
  });
}
export function cleanArtworkName(value){return String(value||'Personal scenery').replace(/\.[a-z0-9]{2,5}$/i,'').replace(/[\x00-\x1f]/g,' ').trim().slice(0,80)||'Personal scenery'}
export function validateArtworkFile(file){
  if(!file||!IMAGE_TYPES.has(file.type)||!Number.isFinite(file.size)||file.size<1||file.size>20*1024*1024)throw Error('Choose a JPEG, PNG, WebP or AVIF image under 20 MB.');
}
export const listArtwork=async()=>((await transaction('readonly',s=>s.getAll()))||[]).sort((a,b)=>b.created-a.created);
export const getArtwork=async id=>id?await transaction('readonly',s=>s.get(id)):null;
export const deleteArtwork=async id=>await transaction('readwrite',s=>s.delete(id));
function canvasBlob(canvas,quality){
  return new Promise((resolve,reject)=>canvas.toBlob(blob=>blob?resolve(blob):reject(Error('Could not encode the image.')),'image/webp',quality));
}
async function resizeArtwork(bitmap,maxWidth,maxHeight,quality){
  const ratio=Math.min(1,maxWidth/bitmap.width,maxHeight/bitmap.height),canvas=document.createElement('canvas');
  canvas.width=Math.max(1,Math.round(bitmap.width*ratio));canvas.height=Math.max(1,Math.round(bitmap.height*ratio));
  const ctx=canvas.getContext('2d',{alpha:false});ctx.fillStyle='#e8f7fb';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(bitmap,0,0,canvas.width,canvas.height);
  return canvasBlob(canvas,quality);
}
export async function importArtwork(file,theme,name){
  validateArtworkFile(file);
  const bitmap=await createImageBitmap(file);
  let image,thumb;
  try{
    if(bitmap.width*bitmap.height>80_000_000)throw Error('This image is too large to decode safely.');
    [image,thumb]=await Promise.all([resizeArtwork(bitmap,2560,1600,.89),resizeArtwork(bitmap,440,280,.79)]);
  }finally{bitmap.close()}
  const record={id:crypto.randomUUID(),name:cleanArtworkName(name||file.name),theme:getWorld(theme).id,created:Date.now(),image,thumb};
  const db=await database();
  return new Promise((resolve,reject)=>{
    const tx=db.transaction('artwork','readwrite'),store=tx.objectStore('artwork'),request=store.getAll();
    let failure;
    request.onsuccess=()=>{
      const items=request.result||[];
      if(items.length>=PERSONAL_LIMIT||items.reduce((n,x)=>n+(x.image?.size||0)+(x.thumb?.size||0),image.size+thumb.size)>PERSONAL_BYTES){
        failure=Error('Your artwork library is full (40 images or 50 MB). Remove an image first.');tx.abort();return;
      }
      store.put(record);
    };
    tx.oncomplete=()=>resolve(record);tx.onabort=()=>reject(failure||tx.error||Error('Could not save artwork'));tx.onerror=()=>reject(tx.error||Error('Could not save artwork'));
  });
}
