// Bundles src/ into dist/ for Netlify. Run with: npm run build
import {build} from 'esbuild';
import {mkdirSync,copyFileSync,writeFileSync} from 'node:fs';
mkdirSync('dist',{recursive:true});
await build({entryPoints:['src/app.js'],bundle:true,format:'esm',minify:true,sourcemap:true,target:'es2020',outfile:'dist/app.js'});
copyFileSync('src/index.html','dist/index.html');
writeFileSync('dist/robots.txt','User-agent: *\nAllow: /\n');
console.log('Built dist/');
