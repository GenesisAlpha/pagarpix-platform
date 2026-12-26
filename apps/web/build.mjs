import {mkdir,copyFile,rm,cp,readFile,writeFile} from 'node:fs/promises';
const assets = ["index.html", "experience.css", "experience.js", "brand-config.js", "motion.js", "amount.js", "REACT-BITS-LICENSE.txt"];
await rm('dist',{recursive:true,force:true});
await mkdir('dist');
for(const name of assets) await copyFile(name,'dist/'+name);
await cp('assets','dist/assets',{recursive:true});
const html=await readFile('index.html','utf8');
for (const route of ['login','registo','recuperar','app']){
 await mkdir('dist/'+route,{recursive:true});await writeFile('dist/'+route+'/index.html',html);
}
await writeFile('dist/robots.txt','User-agent: *\nDisallow: /\n');

await mkdir('dist/acesso',{recursive:true});
await copyFile('access.html','dist/acesso/index.html');
for(const name of ['access.css','access.js','access-bridge.js']) await copyFile(name,'dist/'+name);

// Product application PWA: app-only scope and no authenticated data cache.
for (const f of ['app-v2.js','app-v2.css','app-model.mjs','signal-orb.js']) await copyFile(f,'dist/'+f);
await mkdir('dist/app',{recursive:true});
await copyFile('app.html','dist/app/index.html');
for(const f of ['manifest.webmanifest','sw.js','offline.html']) await copyFile(f,'dist/app/'+f);
await cp('shared','dist/shared',{recursive:true});

// Developer portal files
for(const f of ['developers.html','developers.css','developers.js','llms.txt','llms-full.txt','openapi.json']) await copyFile(f,'dist/'+f);
await mkdir('dist/developers',{recursive:true});
await copyFile('developers.html','dist/developers/index.html');
