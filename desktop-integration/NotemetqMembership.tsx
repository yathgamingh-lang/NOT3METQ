import { useMemo, useState } from "react";
import { QRCodeSVG } from "qrcode.react";

const API = "https://notemetq-membership-api.onrender.com";
type Props = {
  getMemberToken: () => Promise<string | null>;
  saveMemberToken: (token: string) => Promise<void>;
  onContinueToZip: () => void;
};
type Member = { member_id: string; name: string; age: number; plan: string };
export default function NotemetqMembership({getMemberToken,saveMemberToken,onContinueToZip}:Props) {
  const [token,setToken]=useState("");
  const [member,setMember]=useState<Member|null>(null);
  const [name,setName]=useState(""); const [age,setAge]=useState("");
  const [activation,setActivation]=useState(""); const [work,setWork]=useState("");
  const [theme,setTheme]=useState("midnight"); const [photo,setPhoto]=useState("");
  const [signature,setSignature]=useState(""); const [cardName,setCardName]=useState("");
  const [cardAge,setCardAge]=useState(""); const [identity,setIdentity]=useState("");
  const [cardId,setCardId]=useState(""); const [error,setError]=useState(""); const [busy,setBusy]=useState(false);
  const headers=useMemo(()=>({"Content-Type":"application/json",...(token?{Authorization:"Bearer "+token}:{})}),[token]);
  async function request(path:string,body?:unknown,authToken=token){const res=await fetch(API+path,{method:body?"POST":"GET",headers:{"Content-Type":"application/json",...(authToken?{Authorization:"Bearer "+authToken}:{})},body:body?JSON.stringify(body):undefined});const data=await res.json().catch(()=>({}));if(!res.ok)throw new Error(data.detail||"Membership request failed ("+res.status+")");return data}
  async function run(fn:()=>Promise<void>){setBusy(true);setError("");try{await fn()}catch(e){setError(e instanceof Error?e.message:"Unexpected error")}finally{setBusy(false)}}
  async function fileData(file?:File){if(!file)return "";if(file.size>1024*1024)throw new Error("Each card image must be 1 MB or smaller.");if(!["image/png","image/jpeg","image/webp"].includes(file.type))throw new Error("Use PNG, JPEG or WebP images.");return await new Promise<string>((resolve,reject)=>{const r=new FileReader();r.onload=()=>resolve(String(r.result));r.onerror=()=>reject(new Error("Could not read image"));r.readAsDataURL(file)})}
  async function restore(){const saved=await getMemberToken();if(saved){setToken(saved);const m=await request("/v1/notemetq/membership",undefined,saved);setMember(m);setCardName(m.name);setCardAge(String(m.age));if(m.plan==="free")onContinueToZip()}}
  async function register(){await run(async()=>{const d=await request("/v1/notemetq/register",{name,age:Number(age)});await saveMemberToken(d.access_token);setToken(d.access_token);setMember(d);setCardName(d.name);setCardAge(String(d.age))})}
  async function chooseFree(){await run(async()=>{await request("/v1/notemetq/membership/select",{plan:"free"});onContinueToZip()})}
  async function activate(){await run(async()=>{await request("/v1/notemetq/membership/activate",{activation_code:activation});setMember(m=>m?{...m,plan:"premium"}:m)})}
  async function createCard(){await run(async()=>{const d=await request("/v1/notemetq/cards",{display_name:cardName,age:Number(cardAge),work,theme,photo_url:photo||null,signature_url:signature||null,background:""});setIdentity(d.identity_url);setCardId(d.card_id)})}
  return <section className="ntq-membership">
    <header><small>NOTQSHO / NOTEMETQ</small><h1>Membership & identity</h1><p>Developer Authority • Secure membership</p></header>
    {!member&&<div className="ntq-panel"><h2>Create membership</h2><label>Name<input value={name} onChange={e=>setName(e.target.value)} /></label><label>Age<input type="number" min="13" max="120" value={age} onChange={e=>setAge(e.target.value)} /></label><button disabled={busy} onClick={register}>Continue</button></div>}
    {member?.plan==="unselected"&&<div className="ntq-panel"><h2>Choose your plan</h2><div className="ntq-plans"><article><h3>FREE</h3><p>Continue to ZIP workflow.</p><button disabled={busy} onClick={chooseFree}>Choose FREE</button></article><article><h3>PREMIUM</h3><p>Unlock your Developer Authority Card.</p><input type="password" autoComplete="off" value={activation} onChange={e=>setActivation(e.target.value)} placeholder="Activation code"/><button disabled={busy} onClick={activate}>Activate</button></article></div></div>}
    {member?.plan==="free"&&<div className="ntq-panel"><h2>FREE membership active</h2><button onClick={onContinueToZip}>Continue to ZIP</button></div>}
    {member?.plan==="premium"&&!identity&&<div className="ntq-panel"><h2>Developer Authority Card</h2><div className="ntq-grid"><label>Card name<input value={cardName} onChange={e=>setCardName(e.target.value)}/></label><label>Age<input type="number" value={cardAge} onChange={e=>setCardAge(e.target.value)}/></label><label>Work / role<input value={work} onChange={e=>setWork(e.target.value)}/></label><label>Theme<select value={theme} onChange={e=>setTheme(e.target.value)}><option value="midnight">Midnight</option><option value="royal">Royal</option><option value="emerald">Emerald</option><option value="crimson">Crimson</option></select></label><label>Profile photo<input type="file" accept="image/png,image/jpeg,image/webp" onChange={async e=>{try{setPhoto(await fileData(e.target.files?.[0]))}catch(x){setError(String(x))}}}/></label><label>Signature<input type="file" accept="image/png,image/jpeg,image/webp" onChange={async e=>{try{setSignature(await fileData(e.target.files?.[0]))}catch(x){setError(String(x))}}}/></label></div><button disabled={busy} onClick={createCard}>Create authority card</button></div>}
    {identity&&<div className="ntq-panel ntq-card"><div><small>NOTQSHO • DEVELOPER AUTHORITY</small><h2>{cardName}</h2><p>{cardAge} • {work}</p>{photo&&<img src={photo} alt="Profile" width="100"/>}{signature&&<img src={signature} alt="Signature" width="140"/>}<small>{cardId}</small></div><QRCodeSVG value={identity} size={144}/><button onClick={()=>window.print()}>Print card</button><button onClick={onContinueToZip}>Continue to ZIP</button></div>}
    {error&&<p role="alert" className="ntq-error">{error}</p>}
  </section>
}
