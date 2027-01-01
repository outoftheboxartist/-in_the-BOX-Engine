import {cp,mkdir,rm,writeFile} from 'node:fs/promises';
await rm('dist',{recursive:true,force:true});
await mkdir('dist',{recursive:true});
await cp('web','dist/client',{recursive:true});
await mkdir('dist/server',{recursive:true});
await cp('worker/index.mjs','dist/server/index.js');
await writeFile('dist/server/wrangler.json',JSON.stringify({main:'index.js',compatibility_date:'2026-05-15',assets:{directory:'../client',binding:'ASSETS',run_worker_first:['/api/project-cloud','/api/project-cloud/*']}}));
