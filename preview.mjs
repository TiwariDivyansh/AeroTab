// A convenience preview for file://, retaining the repository's assets.
import {readFile,writeFile} from 'node:fs/promises';
const read=path=>readFile(new URL(path,import.meta.url),'utf8');
const modules=['edition','worlds','state','audio','session-audio','services','lens','lens-settings','wallpaper-library','wallpaper-gallery','app'];
const js=(await Promise.all(modules.map(async name=>(await read('src/'+name+'.mjs')).replace(/^import .*?;\s*$/gm,'').replace(/^export /gm,'')))).join('\n');
const html=(await read('newtab.html')).replace('href="newtab.html"','href="preview.html"').replace('<link rel="stylesheet" href="src/aero.css"><script type="module" src="src/app.mjs"></script>',
  '<style>'+await read('src/aero.css')+'</style><script type="module">'+js.replace(/<\/script/gi,'<\\/script')+'</script>');
await writeFile(new URL('preview.html',import.meta.url),html);
console.log('Open preview.html in your browser (no server required).');
