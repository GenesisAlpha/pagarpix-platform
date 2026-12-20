import {mkdir,copyFile,rm,cp,readFile,writeFile} from 'node:fs/promises';
const assets = ["index.html", "experience.css", "experience.js", "brand-config.js", "motion.js", "amount.js"];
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
