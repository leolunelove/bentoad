import {build} from 'esbuild';
import {readFile,writeFile} from 'node:fs/promises';
const config=JSON.parse(await readFile(new URL('./services.config.json',import.meta.url),'utf8'));
if(config.ads.enabled&&!config.ads.testing&&Object.entries(config.ads).some(([k,v])=>k.endsWith('Id')&&(!v||v.includes('3940256099942544'))))throw Error('Production ads require your real application and ad-unit IDs.');
if(config.purchases.enabled&&(!config.purchases.iosPublicKey||!config.purchases.androidPublicKey))throw Error('Configure store public SDK keys before enabling purchases.');
await build({entryPoints:[new URL('./services.js',import.meta.url).pathname],bundle:true,format:'iife',outfile:new URL('./www/native-services.js',import.meta.url).pathname,minify:true,target:'es2022'});
console.log('Bundled native services; ads use '+(config.ads.testing?'Google test units':'production units')+'. Purchases '+(config.purchases.enabled?'configured':'disabled')+'.');
