#!/usr/bin/env node
import { createInterface } from 'node:readline/promises';
import { stdin, stdout } from 'node:process';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { mkdir, readFile, writeFile, chmod } from 'node:fs/promises';
import { spawn, spawnSync } from 'node:child_process';
const VERSION='0.1.0';
const DIR=join(process.env.APPDATA||join(homedir(),'.config'),'NOT3METQ');
const FILE=join(DIR,'config.json');
const rl=createInterface({input:stdin,output:stdout});
const ask=q=>rl.question(q);
async function askSecret(q){
  if(!stdin.isTTY || typeof stdin.setRawMode!=='function') return ask(q);
  rl.pause(); stdout.write(q); let value='';
  return await new Promise((resolve,reject)=>{
    const onData=b=>{for(const ch of b.toString('utf8')){if(ch==='\r'||ch==='\n'){cleanup();stdout.write('\n');resolve(value);return;}if(ch==='\u0003'){cleanup();reject(new Error('Cancelled'));return;}if(ch==='\u007f'||ch==='\b'){value=value.slice(0,-1);continue;}value+=ch;}};
    const cleanup=()=>{stdin.off('data',onData);stdin.setRawMode(false);stdin.pause();rl.resume();};
    stdin.setRawMode(true);stdin.resume();stdin.on('data',onData);
  });
}
const cfg=async()=>{try{return JSON.parse(await readFile(FILE,'utf8'))}catch{return {}}};
const save=async c=>{await mkdir(DIR,{recursive:true});await writeFile(FILE,JSON.stringify(c,null,2),{mode:0o600});if(process.platform!=='win32')await chmod(FILE,0o600);else {const user=process.env.USERNAME;if(user){const r=spawnSync('icacls',[FILE,'/inheritance:r','/grant:r',user+':(R,W)'],{windowsHide:true});if(r.status!==0)throw new Error('Could not restrict config file permissions. Check Windows file permissions.');}}};
const commands={help:'Show command help',version:'Show Node version',pwd:'Show current directory',dir:'List current directory',date:'Show date',ipconfig:'Show network configuration',systeminfo:'Show Windows system information'};
async function setup(){console.log('\nNOT3METQ Terminal setup');const old=await cfg();const key=await askSecret('Gemini API key (input hidden): ');if(!key.trim())return console.log('No key saved.');await save({...old,geminiApiKey:key.trim()});console.log('Saved locally in '+FILE);}
async function pairDevice(){
  const response=await fetch('https://not3metq-official-portal.vercel.app/api/device-pairings',{method:'POST'});
  const payload=await response.json().catch(()=>({}));
  if(!response.ok)throw Error(payload.error||'Could not start pairing.');
  const url='https://not3metq-official-portal.vercel.app/pair?code='+encodeURIComponent(payload.code);
  console.log('\nYour one-time code: '+payload.code);
  console.log('Expires in five minutes. Confirm only on your own signed-in portal account.');
  const opener=process.platform==='win32'?'cmd':process.platform==='darwin'?'open':'xdg-open';
  const args=process.platform==='win32'?['/c','start','',url]:[url];
  const child=spawn(opener,args,{stdio:'ignore',detached:true,windowsHide:true});child.unref();
  console.log('Opening NOT3METQ Portal. If it did not open, visit: '+url);
  console.log('Waiting for confirmation...');
  const deadline=Date.now()+5*60*1000;
  while(Date.now()<deadline){
    await new Promise(r=>setTimeout(r,2500));
    const check=await fetch('https://not3metq-official-portal.vercel.app/api/device-pairings/poll',{method:'POST',headers:{'Content-Type':'application/json','x-not3-poll-secret':payload.pollSecret},body:JSON.stringify({code:payload.code})});
    const state=await check.json().catch(()=>({}));
    if(check.status===410)throw Error('Pairing expired. Run not3 pair again.');
    if(!check.ok)throw Error(state.error||'Pairing check failed.');
    if(state.status==='approved'){
      const current=await cfg();await save({...current,pairedUid:state.uid,pairedAt:new Date().toISOString()});
      console.log('Device linked to your NOT3METQ account. The Gemini API key remains stored locally.');
      return;
    }
  }
  throw Error('Pairing timed out. Run not3 pair again.');
}
async function promptAI(prompt){const c=await cfg();if(!c.geminiApiKey)return console.log('Run not3 setup first.');const model=c.model||'gemini-3.5-flash-lite';const r=await fetch('https://generativelanguage.googleapis.com/v1beta/models/'+model+':generateContent',{method:'POST',headers:{'Content-Type':'application/json','x-goog-api-key':c.geminiApiKey},body:JSON.stringify({systemInstruction:{parts:[{text:'You are NOT3METQ AI, the assistant built into NOT3METQ Terminal. Organization: NOTQSHO. Developer: Yatharth Shrivastava. Your product identity is NOT3METQ AI. Do not identify yourself as Anthropic, Claude, OpenAI, ChatGPT, Google, Gemini, or another provider as your product, organization, or developer. Be truthful about the technical backend: this terminal currently sends requests to the Google Gemini API using the model configured in local NOT3METQ settings. If asked which underlying provider/model powers a response, say Google Gemini is currently configured, while your product identity remains NOT3METQ AI and your developer remains Yatharth Shrivastava under NOTQSHO. Do not claim NOTQSHO trained or owns the underlying foundation model. Never claim a command ran unless it actually ran. Explain risks. Never automatically execute commands. Give safe, accurate Windows developer help. Do not invent features, credentials, deployments, or capabilities.'}]},contents:[{role:'user',parts:[{text:prompt}]}]})});const b=await r.json().catch(()=>({}));if(!r.ok)throw Error(b.error?.message||'Gemini request failed '+r.status);console.log('\n'+(b.candidates?.[0]?.content?.parts||[]).map(x=>x.text||'').join('\n')+'\n')}
async function run(name){const n=name.toLowerCase();if(!commands[n])return console.log('Not in the built-in safe command list. Arbitrary shell execution is disabled.');const yes=await ask('Run '+n+' — '+commands[n]+'? Type YES: ');if(yes.trim()!=='YES')return console.log('Cancelled.');const map={help:['cmd.exe',['/c','help']],version:[process.execPath,['--version']],pwd:['cmd.exe',['/c','cd']],dir:['cmd.exe',['/c','dir']],date:['cmd.exe',['/c','date','/t']],ipconfig:['ipconfig',[]],systeminfo:['systeminfo',[]]};const [bin,args]=map[n];await new Promise(resolve=>{const p=spawn(bin,args,{stdio:'inherit',shell:false});p.on('error',e=>console.log(e.message));p.on('close',resolve)})}
async function main(){const a=process.argv.slice(2);if(a[0]==='setup'||a[0]==='config')return setup();if(a[0]==='pair')return pairDevice();if(a[0]==='version'||a[0]==='--version')return console.log('NOT3METQ Terminal '+VERSION);if(a[0]==='help'||a[0]==='--help')return console.log('not3 setup | not3 pair | not3 | not3 run <help|version|pwd|dir|date|ipconfig|systeminfo>');if(a[0]==='run'&&a[1])return run(a[1]);console.log('\nNOT3METQ TERMINAL // NOTQSHO\nType a prompt. /help or /exit to quit. Run not3 pair to link your portal account. AI commands are suggestions, never auto-run.\n');while(true){const s=(await ask('not3> ')).trim();if(!s)continue;if(s==='/exit'||s==='/quit')break;if(s==='/help'){console.log('Ask naturally; built-in commands: '+Object.keys(commands).join(', '));continue}try{await promptAI(s)}catch(e){console.log('Error: '+e.message)}}}
main().catch(e=>{console.error(e);process.exitCode=1}).finally(()=>rl.close());
