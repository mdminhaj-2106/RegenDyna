import { build } from '../v3/node_modules/esbuild/lib/main.js';
await build({entryPoints:['src/main.js'],bundle:true,format:'iife',minify:true,outfile:'app.js',loader:{'.glb':'binary','.hdr':'binary','.txt':'text'},alias:{three:'../v3/node_modules/three'}});
