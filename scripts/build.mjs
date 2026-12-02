// usage: node scripts/build.mjs viewer|controller
import {build} from 'esbuild';
import fs from 'node:fs';

const mode=process.argv[2];
const APPS={
  viewer:    {appId:'com.collegecricket.live',       appName:'GCETTS Cricket'},
  controller:{appId:'com.collegecricket.controller', appName:'GCETTS Scorer'}
};
if(!APPS[mode]){console.error('usage: node scripts/build.mjs viewer|controller');process.exit(1)}

const out='www';
fs.rmSync(out,{recursive:true,force:true});fs.mkdirSync(out,{recursive:true});
await build({entryPoints:['src/bridge.js'],bundle:true,minify:true,format:'iife',target:'es2020',outfile:out+'/bridge.js',logLevel:'info'});
for(const f of ['index.html','style.css','app.js','firebase-config.js'])fs.copyFileSync('src/'+f,out+'/'+f);
fs.copyFileSync('node_modules/jspdf/dist/jspdf.umd.min.js',out+'/jspdf.umd.min.js');
fs.writeFileSync(out+'/mode.js',`window.APP_MODE='${mode}';`);
fs.writeFileSync('capacitor.config.json',JSON.stringify({...APPS[mode],webDir:out,server:{androidScheme:'https'}},null,2));
console.log(`Built ${mode} -> ${out}/  (${APPS[mode].appName}, ${APPS[mode].appId})`);
