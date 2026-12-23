#!/usr/bin/env node
// How often does search find a place? A random sample of names, in every language, typed in lower case and
// without accents, on an English page. Needs raw/chosen.ndjson (npm run build).   node tools/recall.mjs [seed]
import { createReadStream } from 'node:fs'; import { createInterface } from 'node:readline'; import { open, distance } from '../lib/exonym.js'; import { DATA, disk } from '../test/disk.mjs';
let seed; const start=+process.argv[2]||7, rnd=()=>(seed=(seed*1103515245+12345)%2147483648)/2147483648;
const pick=[]; for await(const l of createInterface({input:createReadStream(new URL('../raw/chosen.ndjson', import.meta.url))})){ seed=(+/\d+/.exec(l)[0]*2654435761+start*7919)%2147483648; rnd(); if(rnd()>0.012)continue; /* by its id, so that a place more or less leaves the rest of the sample as it was */ const p=JSON.parse(l),n=[...Object.entries(p.names).map(([t,x])=>[t,x[0]]),...p.local.map(([a,b])=>[b||'local',a])]; if(!n.length)continue; const [t,name]=n[Math.floor(rnd()*n.length)]; pick.push([p,t,name]); }
const x=await open({base:process.env.DATA??DATA,lang:'en',fetch:disk().get}); const bare=s=>s.normalize('NFD').replace(/\p{Script=Latin}\p{M}+/gu,m=>m[0]).normalize('NFC').toLowerCase();
let hit=0,first=0,ms=0; const miss=[];
for(const [p,t,name] of pick){const q=bare(name),t0=performance.now(),r=await x.search(q);ms+=performance.now()-t0;const i=r.findIndex(o=>o.id===p.id||distance(o.lat,o.lon,p.lat,p.lon)<15);if(i>=0){hit++;if(!i)first++}else miss.push([t,q,p.name,p.cc,p.pop,r.length])}
console.log(pick.length,'names; found',(hit/pick.length*100).toFixed(1)+'%','first',(first/pick.length*100).toFixed(1)+'%',(ms/pick.length).toFixed(1),'ms each');
const none=miss.filter(m=>m[5]===0);console.log('missed',miss.length,'of which nothing at all',none.length);console.log(none.slice(0,15).map(m=>m.join(' ')).join('\n'));console.log('--');console.log(miss.filter(m=>m[5]>0&&m[4]>20000).slice(0,20).map(m=>m.join(' ')).join('\n'));
