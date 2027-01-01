#!/usr/bin/env node
import { createInterface } from 'node:readline/promises';
import { stdin, stdout } from 'node:process';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { mkdir, readFile, writeFile, chmod } from 'node:fs/promises';
import { spawn, spawnSync } from 'node:child_process';
const VERSION='0.4.5';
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
const commands={help:'Show command help',version:'Show Node version',pwd:'Show current directory',dir:'List current directory',date:'Show date',time:'Show current time',hostname:'Show computer name',whoami:'Show current Windows account',ver:'Show Windows version',systeminfo:'Show Windows system information',ipconfig:'Show network configuration',ipconfigall:'Show detailed network configuration',getmac:'Show network adapter addresses',arp:'Show ARP cache',route:'Show IP routing table',netstat:'Show active network connections',nslookup:'Look up a domain (defaults to example.com)',ping:'Ping a host (defaults to example.com)',tracert:'Trace route to example.com',pathping:'Network path statistics to example.com',tasklist:'List running processes',driverquery:'List installed drivers',services:'List Windows services',processes:'List process summary',disks:'Show disk volumes',memory:'Show memory summary',users:'Show local account names',groups:'Show local group names',env:'Show environment variable names only',os:'Show OS details',cpu:'Show processor details',uptime:'Show system boot time',eventlog:'Show recent System event summary',firewall:'Show Windows Firewall profiles',defender:'Show Microsoft Defender status',scheduledtasks:'List scheduled tasks',startup:'List startup commands',shares:'List shared resources',dns:'Show DNS cache summary',certs:'Show current-user certificate summary',netroutes:'Show IPv4 routes',netadapters:'Show network adapter summary',ports:'Show listening TCP ports',routes:'Show network routes',batterystatus:'Show battery status',bluetooth:'Show Bluetooth adapter status',usb:'Show connected USB devices',printers:'Show installed printers',apps:'Show installed application names',hotfixes:'Show installed Windows updates',timezone:'Show system time zone',locale:'Show system locale',dotnet:'Show installed .NET runtimes',nodeinfo:'Show Node.js runtime details',npmversion:'Show npm version',gitversion:'Show Git version',pythonversion:'Show Python version',javaVersion:'Show Java version',diskusage:'Show filesystem usage summary',volumes:'Show mounted volumes',computer:'Show computer system details',bios:'Show BIOS information',motherboard:'Show baseboard information',startupitems:'Show startup registry entries',powerplan:'Show active power plan',processports:'Show processes with network connections'};
async function setup(){console.log('\nNOT3METQ Terminal setup');const old=await cfg();const key=await askSecret('Gemini API key (input hidden): ');const clean=key.trim();if(!clean)return console.log('No key saved.');if(/\s/.test(clean))throw Error('API key contains whitespace. Copy it again without spaces or line breaks; the key was not saved.');if(!/^AIza[0-9A-Za-z_-]{20,}$/.test(clean))throw Error('This does not look like a Google AI Studio API key. Check the key format; the key was not saved.');await save({...old,geminiApiKey:clean});console.log('Saved locally in '+FILE);}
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
      const current=await cfg();await save({...current,pairedUid:state.uid,deviceToken:state.deviceToken,pairedAt:new Date().toISOString()});
      console.log('Device linked to your NOT3METQ account. The Gemini API key remains stored locally.');
      return;
    }
  }
  throw Error('Pairing timed out. Run not3 pair again.');
}
async function unpair(){
  const current=await cfg();
  if(!current.pairedUid)return console.log('This terminal is not paired.');
  const confirm=await ask('Remove the locally saved portal link? Type UNPAIR: ');
  if(confirm.trim()!=='UNPAIR')return console.log('Cancelled.');
  if(current.deviceToken){
    let response;
    try{response=await fetch('https://not3metq-official-portal.vercel.app/api/device/session',{method:'DELETE',headers:{'x-not3-device-token':current.deviceToken},signal:AbortSignal.timeout(12000)});}
    catch{throw Error('Could not reach the portal. Local pairing was kept so you can retry unpair; revoke it from Profile → Connected Devices if needed.');}
    if(!response.ok&&response.status!==401)throw Error('Server-side revocation failed (HTTP '+response.status+'). Local pairing was kept. Retry or revoke it in Profile → Connected Devices.');
  }
  const next={...current};delete next.pairedUid;delete next.deviceToken;delete next.pairedAt;
  await save(next);
  console.log('Terminal unpaired. Server-side device credential revoked (or already inactive). Your Gemini API key remains stored locally.');
}
async function askOnce(question){
  if(!question.trim())throw Error('Usage: not3 ask <your question>');
  await promptAI(question);
}
async function networkCheck(){
  console.log('Checking connection to the configured Gemini API host...');
  try{const r=await fetch('https://generativelanguage.googleapis.com/',{signal:AbortSignal.timeout(10000)});console.log('[OK] Google API host is reachable (HTTP '+r.status+'). A 404 at the root is normal; this only checks connectivity, not API-key validity.');}
  catch(e){console.log('[FAIL] Could not reach Google API host: '+e.message);}
}
async function domainCheck(){
  const base='https://not3metq-official-portal.vercel.app';
  console.log('NOT3METQ DOMAIN CHECK');
  console.log('Portal: '+base);
  for(const [label,path] of [['Portal API','/api/health'],['Database readiness','/api/health/ready']]){
    try{
      const response=await fetch(base+path,{headers:{'Accept':'application/json'},signal:AbortSignal.timeout(12000)});
      const body=await response.json().catch(()=>({}));
      const ok=response.ok && (path!=='/api/health/ready' || body.status==='ready');
      console.log((ok?'[OK] ':'[FAIL] ')+label+' — HTTP '+response.status+(body.status?' ('+body.status+')':''));
      if(!ok && body.error)console.log('      '+body.error);
    }catch(error){
      console.log('[FAIL] '+label+' — '+(error instanceof Error?error.message:'request failed'));
    }
  }
  console.log('This check verifies portal/API reachability and database readiness; it does not sign in or change account data.\n');
}
async function showStatus(){
  let c={};let configState='missing';
  try{c=JSON.parse(await readFile(FILE,'utf8'));configState='readable'}catch(e){if(e.code==='ENOENT')configState='missing';else configState='invalid JSON'}
  console.log('\nNOT3METQ STATUS');
  console.log('Version: '+VERSION);
  console.log('Node.js: '+process.version);
  console.log('Platform: '+process.platform);
  console.log('Config: '+configState);
  console.log('Gemini key: '+(typeof c.geminiApiKey==='string'&&c.geminiApiKey.trim()?'configured (hidden)':'not configured'));
  console.log('Portal pairing: '+(c.pairedUid?'linked':'not linked'));
  if(c.deviceToken){try{const check=await fetch('https://not3metq-official-portal.vercel.app/api/device/session',{method:'POST',headers:{'x-not3-device-token':c.deviceToken},signal:AbortSignal.timeout(10000)});console.log('Device credential: '+(check.ok?'active':'revoked or unavailable'));}catch{console.log('Device credential: could not verify (offline)');}}
  console.log('API key is stored locally and is not sent to the portal.\n');
}
async function doctor(){
  console.log('\nNOT3METQ DIAGNOSTICS');
  console.log((Number(process.versions.node.split('.')[0])>=20?'[OK]':'[FAIL]')+' Node.js 20+ requirement ('+process.version+')');
  console.log((process.platform==='win32'?'[OK]':'[INFO]')+' Platform: '+process.platform);
  try{const raw=await readFile(FILE,'utf8');const c=JSON.parse(raw);console.log('[OK] Config file is readable JSON');console.log((typeof c.geminiApiKey==='string'&&c.geminiApiKey.trim()?'[OK]':'[WARN]')+' Gemini API key '+(c.geminiApiKey?'is configured (value hidden)':'is not configured'));console.log((c.pairedUid?'[OK]':'[INFO]')+' Portal pairing '+(c.pairedUid?'is linked':'is not linked'));}catch(e){console.log((e.code==='ENOENT'?'[WARN]':'[FAIL]')+' Config '+(e.code==='ENOENT'?'not found — run not3 setup':'could not be parsed — check '+FILE));}
  console.log('\nDiagnostics never print your API key.\n');
}
async function update(){
  if(process.platform!=='win32')throw Error('Automatic update is currently supported on Windows only. Use the official installer in the README.');
  const ps='irm https://raw.githubusercontent.com/yathgamingh-lang/NOT3METQ/main/terminal/install.ps1 | iex';
  console.log('Updating NOT3METQ Terminal from the official NOTQSHO GitHub repository...');
  const result=spawnSync('powershell.exe',['-NoProfile','-ExecutionPolicy','Bypass','-Command',ps],{stdio:'inherit',windowsHide:false});
  if(result.error)throw result.error;
  if(result.status!==0)throw Error('Update installer failed with exit code '+result.status+'.');
  console.log('Update installer completed. Open a new terminal window if needed.');
}
async function executeAiTool(name,args){
  if(name==='get_weather'){
    const city=String(args.city||'').trim();
    if(!city||city.length>120)return {error:'Provide a city name up to 120 characters.'};
    const geo=await fetch('https://geocoding-api.open-meteo.com/v1/search?name='+encodeURIComponent(city)+'&count=1&language=en&format=json',{signal:AbortSignal.timeout(12000)});
    if(!geo.ok)throw Error('Weather location lookup failed (HTTP '+geo.status+').');
    const place=(await geo.json()).results?.[0];
    if(!place)return {error:'Location not found.'};
    const weather=await fetch('https://api.open-meteo.com/v1/forecast?latitude='+place.latitude+'&longitude='+place.longitude+'&current=temperature_2m,relative_humidity_2m,apparent_temperature,is_day,precipitation,weather_code,wind_speed_10m&timezone=auto',{signal:AbortSignal.timeout(12000)});
    if(!weather.ok)throw Error('Weather provider failed (HTTP '+weather.status+').');
    return {location:[place.name,place.admin1,place.country].filter(Boolean).join(', '),current:(await weather.json()).current,source:'Open-Meteo'};
  }
  if(name==='search_github'){
    const query=String(args.query||'').trim();
    if(!query||query.length>180)return {error:'Provide a GitHub search query up to 180 characters.'};
    const response=await fetch('https://api.github.com/search/repositories?q='+encodeURIComponent(query)+'&sort=stars&per_page=5',{headers:{Accept:'application/vnd.github+json','User-Agent':'NOT3METQ-Terminal' },signal:AbortSignal.timeout(12000)});
    if(!response.ok)throw Error('GitHub search failed (HTTP '+response.status+').');
    const body=await response.json();
    return {total_count:body.total_count,items:(body.items||[]).map(x=>({name:x.full_name,description:x.description,stars:x.stargazers_count,url:x.html_url,language:x.language}))};
  }
  if(name==='search_wikipedia'){
    const query=String(args.query||'').trim();
    if(!query||query.length>180)return {error:'Provide a Wikipedia search query up to 180 characters.'};
    const response=await fetch('https://en.wikipedia.org/w/api.php?action=query&list=search&srsearch='+encodeURIComponent(query)+'&srlimit=5&format=json&origin=*',{signal:AbortSignal.timeout(12000)});
    if(!response.ok)throw Error('Wikipedia search failed (HTTP '+response.status+').');
    const body=await response.json();
    return {items:(body.query?.search||[]).map(x=>({title:x.title,snippet:x.snippet.replace(/<[^>]*>/g,''),url:'https://en.wikipedia.org/wiki/'+encodeURIComponent(x.title.replace(/ /g,'_'))}))};
  }
  return {error:'Unknown tool.'};
}
async function promptAI(prompt){
  const c=await cfg();
  if(!c.geminiApiKey)return console.log('Run not3 setup first.');
  if(/\s/.test(c.geminiApiKey))throw Error('Saved API key contains whitespace. Run not3 setup and enter a clean key.');
  const model=c.model||'gemini-3.5-flash-lite';
  const declarations=[
    {name:'get_weather',description:'Get current weather conditions for a city using Open-Meteo.',parameters:{type:'OBJECT',properties:{city:{type:'STRING',description:'City and optionally region/country'}},required:['city']}},
    {name:'search_github',description:'Search public GitHub repositories by keywords.',parameters:{type:'OBJECT',properties:{query:{type:'STRING',description:'Repository search query'}},required:['query']}},
    {name:'search_wikipedia',description:'Search Wikipedia articles for background information.',parameters:{type:'OBJECT',properties:{query:{type:'STRING',description:'Article search terms'}},required:['query']}}
  ];
  const system='You are NOT3METQ AI, the assistant built into NOT3METQ Terminal. Organization: NOTQSHO. Developer: Yatharth Shrivastava. Your product identity is NOT3METQ AI. Be truthful: the configured foundation model is accessed through the Google Gemini API. You can call only the provided read-only tools for current weather, public GitHub repository search, and Wikipedia search. Use tools when relevant and clearly cite the returned source names/URLs in your answer. Never claim to access Instagram, Facebook, X, private accounts, YouTube account data, Google AI Studio UI, ChatGPT accounts, or local files unless a tool explicitly provides that access. Never claim a command ran unless it actually ran. Never automatically execute shell commands or perform social posting. Explain limitations and ask before any external write action.';
  let contents=[{role:'user',parts:[{text:prompt}]}];
  for(let turn=0;turn<5;turn++){
    let response;
    try{
      response=await fetch('https://generativelanguage.googleapis.com/v1beta/models/'+encodeURIComponent(model)+':generateContent',{method:'POST',headers:{'Content-Type':'application/json','x-goog-api-key':c.geminiApiKey},signal:AbortSignal.timeout(45000),body:JSON.stringify({systemInstruction:{parts:[{text:system}]},tools:[{functionDeclarations:declarations}],contents})});
    }catch(e){
      if(e.name==='TimeoutError'||e.name==='AbortError')throw Error('Gemini request timed out after 45 seconds. Check your connection and try again.');
      throw e;
    }
    const body=await response.json().catch(()=>({}));
    if(!response.ok){
      const message=body.error?.message||'Gemini request failed '+response.status;
      if(response.status===400&&/API_KEY_INVALID|API key not valid/i.test(message))throw Error('Google rejected the saved API key. Run not3 setup with a valid Google AI Studio key.');
      if(response.status===403)throw Error('Google denied this API request. Check API access and key restrictions in Google AI Studio.');
      if(response.status===429)throw Error('Gemini rate limit or quota reached. Wait or check your Google AI Studio quota.');
      throw Error(message);
    }
    const candidate=body.candidates?.[0];
    const parts=candidate?.content?.parts||[];
    const calls=parts.filter(part=>part.functionCall);
    if(calls.length){
      contents.push(candidate.content);
      const results=[];
      for(const part of calls){
        const call=part.functionCall;
        try{results.push({functionResponse:{name:call.name,response:await executeAiTool(call.name,call.args||{})}});}
        catch(error){results.push({functionResponse:{name:call.name,response:{error:error instanceof Error?error.message:'Tool request failed.'}}});}
      }
      contents.push({role:'user',parts:results});
      continue;
    }
    const answer=parts.map(x=>x.text||'').join('\n');
    if(!answer)throw Error('Gemini returned no text. Finish reason: '+(candidate?.finishReason||'unknown'));
    console.log('\n'+answer+'\n');
    return;
  }
  throw Error('AI tool-call limit reached. Please narrow the request and try again.');
}
async function run(name){const n=name.toLowerCase();if(!commands[n])return console.log('Not in the built-in safe command list. Arbitrary shell execution is disabled.');const yes=await ask('Run '+n+' — '+commands[n]+'? Type YES: ');if(yes.trim()!=='YES')return console.log('Cancelled.');const ps=(script)=>['powershell.exe',['-NoProfile','-NonInteractive','-Command',script]];const map={help:['cmd.exe',['/c','help']],version:[process.execPath,['--version']],pwd:['cmd.exe',['/c','cd']],dir:['cmd.exe',['/c','dir']],date:['cmd.exe',['/c','date','/t']],time:['cmd.exe',['/c','time','/t']],hostname:['hostname',[]],whoami:['whoami',[]],ver:['cmd.exe',['/c','ver']],systeminfo:['systeminfo',[]],ipconfig:['ipconfig',[]],ipconfigall:['ipconfig',['/all']],getmac:['getmac',['/v','/fo','list']],arp:['arp',['-a']],route:['route',['print']],netroutes:ps('Get-NetRoute -AddressFamily IPv4 | Format-Table -AutoSize'),netstat:['netstat',['-ano']],nslookup:['nslookup',['example.com']],ping:['ping',['-n','4','example.com']],tracert:['tracert',['-d','example.com']],pathping:['pathping',['-n','-q','1','-p','100','example.com']],tasklist:['tasklist',[]],driverquery:['driverquery',['/fo','table']],services:ps('Get-Service | Format-Table -AutoSize'),processes:ps('Get-Process | Select-Object -First 40 | Format-Table -AutoSize'),disks:ps('Get-Volume | Format-Table -AutoSize'),memory:ps('Get-CimInstance Win32_OperatingSystem | Select-Object TotalVisibleMemorySize,FreePhysicalMemory'),users:ps('Get-LocalUser | Select-Object Name,Enabled'),groups:ps('Get-LocalGroup | Select-Object Name'),env:ps('Get-ChildItem Env: | Select-Object -ExpandProperty Name'),os:ps('Get-CimInstance Win32_OperatingSystem | Select-Object Caption,Version,BuildNumber,OSArchitecture'),cpu:ps('Get-CimInstance Win32_Processor | Select-Object Name,NumberOfCores,NumberOfLogicalProcessors'),uptime:ps('(Get-CimInstance Win32_OperatingSystem).LastBootUpTime'),eventlog:ps('Get-WinEvent -LogName System -MaxEvents 12 | Select-Object TimeCreated,Id,LevelDisplayName,ProviderName'),firewall:ps('Get-NetFirewallProfile | Select-Object Name,Enabled,DefaultInboundAction,DefaultOutboundAction'),defender:ps('Get-MpComputerStatus | Select-Object AntivirusEnabled,RealTimeProtectionEnabled,AntivirusSignatureLastUpdated'),scheduledtasks:ps('Get-ScheduledTask | Select-Object -First 40 TaskName,TaskPath,State'),startup:ps('Get-CimInstance Win32_StartupCommand | Select-Object Name,Location,User'),shares:ps('Get-SmbShare | Select-Object Name,Path,Description'),dns:ps('Get-DnsClientCache | Select-Object -First 40 Entry,RecordType,Status'),certs:ps('Get-ChildItem Cert:\\CurrentUser\\My | Select-Object Subject,NotAfter,Thumbprint'),netadapters:ps('Get-NetAdapter | Select-Object Name,Status,LinkSpeed,MacAddress'),ports:ps('Get-NetTCPConnection -State Listen | Select-Object -First 100 LocalAddress,LocalPort,OwningProcess'),routes:ps('Get-NetRoute | Select-Object -First 100 DestinationPrefix,NextHop,RouteMetric,InterfaceAlias'),batterystatus:ps('Get-CimInstance Win32_Battery | Select-Object Name,BatteryStatus,EstimatedChargeRemaining'),bluetooth:ps('Get-PnpDevice -Class Bluetooth -ErrorAction SilentlyContinue | Select-Object FriendlyName,Status'),usb:ps("Get-PnpDevice -PresentOnly | Where-Object InstanceId -Like 'USB*' | Select-Object -First 60 FriendlyName,Status"),printers:ps('Get-Printer | Select-Object Name,DriverName,PortName'),apps:ps('Get-ItemProperty HKLM:\\Software\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\*,HKLM:\\Software\\WOW6432Node\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\* -ErrorAction SilentlyContinue | Where-Object DisplayName | Select-Object -ExpandProperty DisplayName -Unique'),hotfixes:ps('Get-HotFix | Select-Object -First 40 HotFixID,Description,InstalledOn'),timezone:ps('Get-TimeZone | Select-Object Id,DisplayName,BaseUtcOffset'),locale:ps('Get-Culture | Select-Object Name,DisplayName'),dotnet:['dotnet',['--list-runtimes']],nodeinfo:[process.execPath,['--version']],npmversion:['npm',['--version']],gitversion:['git',['--version']],pythonversion:['py',['--version']],javaVersion:['java',['-version']],diskusage:ps('Get-CimInstance Win32_LogicalDisk | Select-Object DeviceID,FileSystem,Size,FreeSpace'),volumes:ps('Get-Volume | Select-Object DriveLetter,FileSystemLabel,FileSystem,HealthStatus,SizeRemaining,Size'),computer:ps('Get-CimInstance Win32_ComputerSystem | Select-Object Manufacturer,Model,SystemType,TotalPhysicalMemory'),bios:ps('Get-CimInstance Win32_BIOS | Select-Object Manufacturer,SMBIOSBIOSVersion,ReleaseDate'),motherboard:ps('Get-CimInstance Win32_BaseBoard | Select-Object Manufacturer,Product,SerialNumber'),startupitems:ps('Get-CimInstance Win32_StartupCommand | Select-Object Name,Command,Location'),powerplan:ps('powercfg /getactivescheme'),processports:ps('Get-NetTCPConnection -ErrorAction SilentlyContinue | Select-Object -First 100 LocalPort,RemoteAddress,RemotePort,State,OwningProcess')};const [bin,args]=map[n];await new Promise(resolve=>{const p=spawn(bin,args,{stdio:'inherit',shell:false});p.on('error',e=>console.log(e.message));p.on('close',resolve)})}
async function main(){const a=process.argv.slice(2);if(a[0]==='domain')return domainCheck();if(a[0]==='setup'||a[0]==='config')return setup();if(a[0]==='pair')return pairDevice();if(a[0]==='unpair')return unpair();if(a[0]==='ask')return askOnce(a.slice(1).join(' '));if(a[0]==='tools'){console.log('NOT3METQ TERMINAL TOOLS (read-only)\n- Current weather: city lookup via Open-Meteo\n- Public GitHub repository search\n- Wikipedia article search\n\nGoogle/GitHub account OAuth and YouTube channel management are handled in the NOT3METQ Portal, not this CLI.\nChatGPT account access: not connected.\nChrome extension: not included in this CLI.\nArbitrary local shell execution: not connected. Arbitrary commands are not run; only the curated diagnostic catalogue is available.\n');return;}if(a[0]==='commands'){console.log('NOT3METQ SAFE COMMAND CATALOGUE ('+Object.keys(commands).length+')\n');for(const [name,description] of Object.entries(commands))console.log(name.padEnd(16)+' '+description);return;}if(a[0]==='status')return showStatus();if(a[0]==='doctor'){await doctor();if(a.includes('--network'))await networkCheck();return;}if(a[0]==='update')return update();if(a[0]==='version'||a[0]==='--version')return console.log('NOT3METQ Terminal '+VERSION);if(a[0]==='help'||a[0]==='--help')return console.log('not3 domain | not3 pair | not3 setup | not3 unpair | not3 ask <question> | not3 tools | not3 doctor [--network] | not3 commands | not3 status | not3 doctor | not3 update | not3 | not3 run <'+Object.keys(commands).join('|')+'>');if(a[0]==='run'&&a[1])return run(a[1]);console.log('\nNOT3METQ TERMINAL // NOTQSHO\nType a prompt. Use /help or /exit to quit. One-shot: not3 ask <question>. Run not3 pair to link your portal account. AI commands are suggestions, never auto-run.\n');while(true){const s=(await ask('not3> ')).trim();if(!s)continue;if(s==='/exit'||s==='/quit')break;if(s==='/help'){console.log('Ask naturally; built-in commands: '+Object.keys(commands).join(', '));continue}try{await promptAI(s)}catch(e){console.log('Error: '+e.message)}}}
main().catch(e=>{console.error(e);process.exitCode=1}).finally(()=>rl.close());
