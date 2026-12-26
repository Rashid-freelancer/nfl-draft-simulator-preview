"use strict";
const ENGINE=1, KEY="mds.v1";
const POS=["QB","RB","WR","TE","OT","IOL","EDGE","IDL","LB","CB","S","K","P","LS"];
const GROUPS={All:POS,QB:["QB"],Skill:["RB","WR","TE"],OL:["OT","IOL"],DL:["EDGE","IDL"],LB:["LB"],DB:["CB","S"],Special:["K","P","LS"]};
const LV=["None","Low","Medium","High"];
const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)];
const DB=window.DRAFT_DATA, BRAND=()=>document.body.dataset.brand, PAGE=document.body.dataset.page;
let R, P, G=null, ui={mode:"one",teams:[],rounds:1,speed:"normal",cpu:true}, filter="All", timer=null, storageOK=true, shared=false;

function validate(r){
const e=[], ids=new Set(), ranks=new Set();
r.prospects.forEach(p=>{ if(ids.has(p[0]))e.push("duplicate id "+p[0]); if(ranks.has(p[4]))e.push("duplicate rank "+p[4]); ids.add(p[0]); ranks.add(p[4]); if(!POS.includes(p[2]))e.push("unknown position "+p[2]); });
if(r.prospects.length<150)e.push("fewer than 150 prospects");
if(r.teams.length!==32||r.needs.length!==32)e.push("team without needs");
r.order.forEach(o=>{ if(o[2]!==o[3]&&!o[4])e.push("traded pick without source "+o[0]); });
Object.entries(r.future||{}).forEach(([a,v])=>{ if(!/^f([0-9]|[12]\d|3[01])-[1-7]$/.test(a)||!(v[0]>=0&&v[0]<32)||!v[1])e.push("bad 2028 pick entry "+a); });
for(const k in r.versions) if(r.meta[k][0]!==r.versions[k]) e.push("version mismatch: "+k);
if(r.meta.maxRounds!==maxRounds(r))e.push("maxRounds does not match board coverage");
if(r.order.length>r.prospects.length&&r.meta.maxRounds===7)e.push("board shorter than order");
return e;
}
const maxRounds=r=>r.prospects.length>=320?7:3;
function useRelease(id){
const r=DB.releases.find(x=>x.meta.releaseId===id); if(!r) return false;
R=r; P=new Map(r.prospects.map(p=>[p[0],{id:p[0],name:p[1],pos:p[2],school:p[3],rank:p[4],status:p[5]}]));
R.byRank=[...P.values()].sort((a,b)=>a.rank-b.rank); return true;
}
const val=slot=>{const c=R.chart; return slot<=c.values.length?c.values[slot-1]:Math.round(c.scale*Math.pow((slot+c.offset)/c.div,-c.exp));};
function assetValue(a){ if(a[0]==="p") return val(+a.slice(1)); const rd=+a.split("-")[1]; return rd<7?val(32*rd+16):val(R.order.length); }
const origin=(slot,team)=>{ const o=R.order[slot-1][3]; return team===o?"":" (original team: "+R.teams[o]+")"; };
function assetName(a){ if(a[0]==="p"){const s=+a.slice(1), o=R.order[s-1]; return "2027 round "+o[1]+", pick "+s+origin(s,G?ownerOf(a):o[2]);} const [t,rd]=a.slice(1).split("-"); return "2028 round "+rd+" ("+R.teams[t]+" original)"; }
const sum=list=>list.reduce((n,a)=>n+assetValue(a),0);
const line95=total=>Math.ceil(total*95/100);

function total(){ return R.order.filter(o=>o[1]<=G.rounds).length; }
function baseOwner(a){ if(a[0]==="p") return R.order[+a.slice(1)-1][2]; return R.future&&R.future[a]?R.future[a][0]:+a.slice(1).split("-")[0]; }
function ownerOf(a){ let o=baseOwner(a); for(const t of G.trades){ if(t.ga.includes(a))o=t.b; if(t.gb.includes(a))o=t.a; } return o; }
const moved=a=>G.trades.some(t=>t.ga.includes(a)||t.gb.includes(a));
const usable=a=>a[0]!=="p"||+a.slice(1)>G.picks.length;
function assetsOf(team){
const out=[]; R.order.forEach(o=>out.push("p"+o[0])); for(let t=0;t<32;t++)for(let r=1;r<=7;r++)out.push("f"+t+"-"+r);
return out.filter(a=>usable(a)&&ownerOf(a)===team);
}
const tradeable=team=>assetsOf(team).filter(a=>!moved(a));
const mine=t=>G.teams.includes(t);
function replay(){
const needs=R.needs.map(n=>({...n})), qb=new Array(32).fill(0), rows=[];
G.picks.forEach((id,i)=>{
const slot=i+1, p=P.get(id); let team=R.order[i][2]; for(const t of G.trades){ if(t.after<slot){ if(t.ga.includes("p"+slot))team=t.b; if(t.gb.includes("p"+slot))team=t.a; } }
const lvl=needs[team][p.pos]||0; rows.push({slot,round:R.order[i][1],team,p,need:lvl});
if(lvl)needs[team][p.pos]=lvl-1; if(p.pos==="QB")qb[team]++;
});
return {needs,qb,rows};
}
function available(){ const used=new Set(G.picks); return R.byRank.filter(p=>!used.has(p.id)); }
function rand(seed,a,b){ let h=seed^0x9e3779b9; for(const x of [a,b]){ h=Math.imul(h^x,0x85ebca6b); h^=h>>>13; h=Math.imul(h,0xc2b2ae35); h^=h>>>16; } return (h>>>0)/4294967296; }

function cpuChoose(slot,team,state){
const E=R.engine, av=available(), n=E.reach.find(x=>slot<=x[0])[1], win=av.slice(0,n), needs=state.needs[team], round=R.order[slot-1][1];
let c=win.filter(p=>!(p.pos==="QB"&&(!needs.QB||state.qb[team]>0)) && !(["K","P","LS"].includes(p.pos)&&round<6));
if(!c.length)c=win;
let best=null,top=-1e9;
for(const p of c){
const i=win.indexOf(p), s=Math.max(0,100-4*i)+E.need[needs[p.pos]||0]+(E.pos[p.pos]||0)+rand(G.seed,slot,p.id)*E.chance;
if(s>top){top=s;best=p;}
}
return best;
}
function combo(pool,must,lo,hi){
const base=sum(must); if(base>=lo&&base<=hi&&must.length)return must;
const rest=pool.filter(a=>!must.includes(a)).sort((a,b)=>assetValue(b)-assetValue(a)), room=3-must.length;
if(room>=1)for(const a of rest){ const v=base+assetValue(a); if(v>=lo&&v<=hi)return [...must,a]; }
if(room>=2)for(let i=0;i<rest.length;i++)for(let j=i+1;j<rest.length;j++){ const v=base+assetValue(rest[i])+assetValue(rest[j]); if(v>=lo&&v<=hi)return [...must,rest[i],rest[j]]; }
if(room>=3)for(let i=0;i<rest.length;i++)for(let j=i+1;j<rest.length;j++)for(let k=j+1;k<rest.length;k++){ const v=base+assetValue(rest[i])+assetValue(rest[j])+assetValue(rest[k]); if(v>=lo&&v<=hi)return [...must,rest[i],rest[j],rest[k]]; }
return null;
}
function cpuTrade(slot){
const E=R.engine, a="p"+slot, holder=ownerOf(a), round=R.order[slot-1][1];
if(!G.cpu||mine(holder)||moved(a)||rand(G.seed,slot,-1)>=E.cpuTradeChance)return null;
if(G.trades.filter(t=>t.kind==="cpu"&&t.round===round).length>=E.cpuPerRound)return null;
const later=[]; for(let s=slot+1;s<=Math.min(slot+20,total());s++){ const o=ownerOf("p"+s); if(!mine(o)&&o!==holder&&!moved("p"+s))later.push([s,o]); }
if(!later.length)return null;
const start=Math.floor(rand(G.seed,slot,-2)*later.length);
for(let k=0;k<later.length;k++){
const [s,mover]=later[(start+k)%later.length], v=val(slot), gave=combo(tradeable(mover),["p"+s],v,Math.floor(v*E.cpuTradeMax));
if(gave) return {after:slot-1,a:mover,ga:gave,b:holder,gb:[a],kind:"cpu",round};
}
return null;
}
function cpuOffer(){
if(!G||G.done)return null; const slot=G.picks.length+1, a="p"+slot, me=ownerOf(a), E=R.engine;
if(!mine(me)||G.teams.length===32||moved(a)||G.declined.includes(slot)||rand(G.seed,slot,-3)>=E.offerChance)return null;
const cpus=[...Array(32).keys()].filter(t=>!mine(t)), start=Math.floor(rand(G.seed,slot,-4)*cpus.length), v=val(slot);
for(let k=0;k<cpus.length;k++){
const t=cpus[(start+k)%cpus.length], gave=combo(tradeable(t).filter(x=>x[0]==="f"||+x.slice(1)>slot),[],v,Math.floor(v*E.offerMax));
if(gave) return {a:me,ga:[a],b:t,gb:gave};
}
return null;
}
function makePick(id){ G.picks.push(id); if(G.picks.length>=total())G.done=true; }
function cpuStep(){
const slot=G.picks.length+1, t=cpuTrade(slot);
if(t){ G.trades.push(t); say("Trade completed: "+R.teams[t.a]+" and "+R.teams[t.b]+"."); if(mine(ownerOf("p"+slot)))return false; }
const team=ownerOf("p"+slot), p=cpuChoose(slot,team,replay()); makePick(p.id); return {slot,team,p};
}
const userTurn=()=>!G.done&&mine(ownerOf("p"+(G.picks.length+1)));
function stop(){ clearTimeout(timer); timer=null; }
function roundNote(before){ const a=R.order[before-1], b=R.order[G.picks.length-1]; if(before&&b&&a[1]!==b[1]) say("Round "+a[1]+" complete."); }
function advance(){
stop(); if(shared)return;
if(G.speed==="instant"&&!G.paused){
let n=0; while(!G.done&&!userTurn()){ if(cpuStep())n++; }
if(n){ const m=n+(n===1?" pick":" picks")+" made. "+(G.done?"Draft complete.":"You are on the clock."); say(m); $("#instantNote").textContent=m; }
}
save(); render();
if(G.done){ showResults(); return; }
if(!userTurn()&&!G.paused) timer=setTimeout(()=>{ const before=G.picks.length, x=cpuStep(); if(x){ say("Pick "+x.slot+": "+R.teams[x.team]+" select "+x.p.name+", "+x.p.pos+"."); roundNote(before); } advance(); },R.engine.delayMs);
}

function mark(){ G.history.push([G.picks.length,G.trades.length]); }
function draft(id){
if($("#instantNote"))$("#instantNote").textContent="";
if(!userTurn()||G.picks.includes(id)||!P.has(id))return false;
stop(); mark(); const slot=G.picks.length+1, team=ownerOf("p"+slot); makePick(id); say("Pick "+slot+": "+R.teams[team]+" select "+P.get(id).name+", "+P.get(id).pos+"."); roundNote(slot-1); advance(); return true;
}
function checkTrade(a,ga,b,gb){
if(a===b)return {ok:false,error:"Both sides must be different teams."};
if(!ga.length||!gb.length)return {ok:false,error:"Each side needs at least one pick."};
if(ga.length>3||gb.length>3)return {ok:false,error:"Each side holds at most 3 picks."};
for(const [t,list] of [[a,ga],[b,gb]]) for(const x of list){
if(moved(x))return {ok:false,error:assetName(x)+" has already been traded. A pick changes hands only once per draft."};
if(!usable(x)||ownerOf(x)!==t)return {ok:false,error:R.teams[t]+" does not own "+assetName(x)+"."};
}
if(!mine(a))return {ok:false,error:"You can only trade from a team you control."};
if(mine(b))return {ok:true,own:true};
const give=sum(ga), line=line95(sum(gb)); if(give>=line)return {ok:true};
const short=line-give;
const c=ga.length<3?tradeable(a).filter(x=>!ga.includes(x)&&assetValue(x)>=short).sort((x,y)=>assetValue(x)-assetValue(y))[0]:null;
return {ok:false,short,counter:c||null};
}
function doTrade(a,ga,b,gb){
if(G.done||!(userTurn()||G.paused))return {ok:false,error:"Trade when you are on the clock or paused."};
let res=checkTrade(a,ga,b,gb); const o=cpuOffer(), same=(x,y)=>x.length===y.length&&x.every(v=>y.includes(v));
if(!res.ok&&res.short&&o&&o.a===a&&o.b===b&&same(o.ga,ga)&&same(o.gb,gb))res={ok:true}; /* the CPU made this offer, so it stands */
if(!res.ok)return res;
stop(); mark(); G.trades.push({after:G.picks.length,a,ga:[...ga],b,gb:[...gb],kind:"user"}); say("Trade completed: "+R.teams[a]+" get "+gb.map(assetName).join("; ")+". "+R.teams[b]+" get "+ga.map(assetName).join("; ")+"."); advance(); return res;
}
function undo(){
if(!G||!G.history.length||shared)return false;
stop(); const [p,t]=G.history.pop(); G.picks.length=p; G.trades.length=t; G.done=false; $("#results").hidden=true; $("#room").hidden=false;
say("Undone. CPU picks made after it were removed."); advance(); return true;
}

const half=x=>Math.floor(x+0.5+1e-9);
const letter=s=>R.rubric.bands.find(b=>s>=b[0])[1];
function gradePick(slot,p,need){
const ru=R.rubric, d=slot-p.rank, w=Math.max(6,Math.round(slot*0.2)), v=Math.max(0,Math.min(100,75+25*d/w)), n=ru.need[need], ps=ru.pos[p.pos];
const score=half(ru.weights[0]*v+ru.weights[1]*n+ru.weights[2]*ps), label=d>=w?"Value pick":d<=-w?"Reach":"On board";
const tier=ps>=90?"premium":ps>=70?"mid value":"lower value";
const why=(d>=w?"Value":d<=-w?"Reach":"Fair slot")+": ranked "+p.rank+", taken at "+slot+"; "+(need?"fills a "+LV[need]+" need":"does not fill a listed need")+" at a "+tier+" position.";
return {d,w,value:v,need:n,pos:ps,score,letter:letter(score),label,why,ratio:d/w};
}
const tradeAdj=(given,recv)=>given?Math.max(-5,Math.min(5,50*(recv-given)/given)):0;
function classGrade(picks,given,recv){
if(!picks.length)return null; const wsum=picks.reduce((n,x)=>n+val(x.slot),0), avg=picks.reduce((n,x)=>n+x.g.score*val(x.slot),0)/wsum, adj=tradeAdj(given,recv), score=half(Math.max(0,Math.min(100,avg+adj)));
return {avg,adj,score,letter:letter(score)};
}
function teamReport(team,state=replay()){
const picks=state.rows.filter(r=>r.team===team).map(r=>({...r,g:gradePick(r.slot,r.p,r.need)}));
let given=0,recv=0,n=0; G.trades.forEach(t=>{ if(t.a===team){given+=sum(t.ga);recv+=sum(t.gb);n++;} if(t.b===team){given+=sum(t.gb);recv+=sum(t.ga);n++;} });
const start=R.needs[team], got=new Set(picks.map(x=>x.p.pos));
return {team,picks,trades:n,cls:classGrade(picks,given,recv),
best:[...picks].filter(x=>x.g.label==="Value pick").sort((a,b)=>b.g.ratio-a.g.ratio)[0],
reach:[...picks].filter(x=>x.g.label==="Reach").sort((a,b)=>a.g.ratio-b.g.ratio)[0],
filled:Object.keys(start).filter(k=>start[k]>=2&&got.has(k)), missed:Object.keys(start).filter(k=>start[k]===3&&!got.has(k))};
}

function storeFail(){ storageOK=false; const m=$("#storemsg"); m.hidden=false; m.textContent="Error: this browser cannot save your draft. Keep this tab open, or download the CSV when you finish."; }
function save(){ if(!G||shared)return; try{ localStorage.setItem(KEY,JSON.stringify(G)); }catch(e){ storeFail(); } }
const MAX_TRADES=224, MAX_SAVE=200000, MAX_LINK=20000;
const isInt=(x,lo,hi)=>Number.isInteger(x)&&x>=lo&&x<=hi, isList=(x,max)=>Array.isArray(x)&&x.length<=max;
const unique=list=>new Set(list).size===list.length;
const teamList=t=>isList(t,32)&&t.length>0&&t.every(x=>isInt(x,0,31))&&unique(t);
function cleanTrades(r,list,made){
if(!isList(list,MAX_TRADES))return null;
const seen=new Set(), out=[];
const owner=x=>{ const p=/^p([1-9]\d{0,2})$/.exec(x); if(p)return +p[1]<=r.order.length?r.order[+p[1]-1][2]:-1;
const f=/^f([0-9]|[12]\d|3[01])-[1-7]$/.exec(x); if(!f)return -1; return r.future&&Object.hasOwn(r.future,x)?r.future[x][0]:+f[1]; };
for(const t of list){
if(!t||!isInt(t.a,0,31)||!isInt(t.b,0,31)||t.a===t.b||!isInt(t.after,0,made)||!["user","cpu"].includes(t.kind))return null;
for(const [team,side] of [[t.a,t.ga],[t.b,t.gb]]){
if(!isList(side,3)||!side.length)return null;
for(const x of side){ if(typeof x!=="string"||seen.has(x)||owner(x)!==team||(x[0]==="p"&&+x.slice(1)<=t.after))return null; seen.add(x); }
}
out.push({after:t.after,a:t.a,ga:[...t.ga],b:t.b,gb:[...t.gb],kind:t.kind,round:(r.order[t.after]||r.order[r.order.length-1])[1]});
}
return out;
}
function cleanState(s){
if(!s||typeof s!=="object")return null;
const r=DB.releases.find(x=>x.meta.releaseId===s.release); if(!r)return null;
if(!isInt(s.seed,0,4294967295)||!isInt(s.rounds,1,r.meta.maxRounds)||!["normal","instant"].includes(s.speed)||typeof s.cpu!=="boolean"||typeof s.done!=="boolean"||!teamList(s.teams))return null;
const slots=r.order.filter(o=>o[1]<=s.rounds).length, ids=new Set(r.prospects.map(p=>p[0]));
if(!isList(s.picks,slots)||!s.picks.every(i=>ids.has(i))||!unique(s.picks)||s.done!==(s.picks.length===slots))return null;
const trades=cleanTrades(r,s.trades,s.picks.length); if(!trades)return null;
if(!isList(s.declined,2000)||!s.declined.every(n=>isInt(n,1,r.order.length)))return null;
if(!isList(s.history,2000)||!s.history.every(h=>isList(h,2)&&isInt(h[0],0,s.picks.length)&&isInt(h[1],0,trades.length)))return null;
return {release:r.meta.releaseId,engine:Number.isInteger(s.engine)?s.engine:ENGINE,seed:s.seed,teams:[...s.teams],mode:["one","several","all"].includes(s.mode)?s.mode:"several",rounds:s.rounds,speed:s.speed,cpu:s.cpu,
picks:[...s.picks],trades,history:s.history.map(h=>[h[0],h[1]]),declined:[...s.declined],paused:false,done:s.done};
}
function loadSaved(){
let raw; try{ raw=localStorage.getItem(KEY); }catch(e){ storeFail(); return null; }
if(!raw)return null;
try{ const s=raw.length<=MAX_SAVE&&cleanState(JSON.parse(raw)); return s||{bad:true}; }catch(e){ return {bad:true}; }
}
function showResume(){
const s=loadSaved(), box=$("#resume"), btns=$("#resumeBtns"); box.hidden=!s; btns.textContent=""; document.documentElement.classList.remove("saved"); if(!s)return;
if(s.bad){ $("#resumeText").textContent="Your saved draft could not be read. Remove it, or start a new draft."; btns.append(btn("Remove saved draft",()=>{ try{localStorage.removeItem(KEY);}catch(e){} box.hidden=true; $("#start").focus(); })); return; }
const newer=s.release!==DB.current;
$("#resumeText").textContent=(s.done?"You have a finished draft saved.":"You have a draft in progress: round "+DB.releases.find(x=>x.meta.releaseId===s.release).order[s.picks.length][1]+", pick "+(s.picks.length+1)+".")+(newer?" Newer draft data is available ("+nice(DB.releases.find(x=>x.meta.releaseId===DB.current).meta.publishDate)+").":"");
btns.append(btn(newer?"Finish this draft":s.done?"View results":"Resume draft",()=>resume(s),"primary"), btn(newer?"Start with new data":"Start over",()=>confirmReplace(()=>{ try{localStorage.removeItem(KEY);}catch(e){} box.hidden=true; useRelease(DB.current); fillMeta(); renderSetup(); $("#start").focus(); })));
}
function confirmReplace(go){
const body=openDlg("Start over?"), row=el("div",null,"row"), keep=btn("Keep saved draft",closeDlg,"primary");
body.append(el("p","Your saved draft, with its picks and trades, will be deleted from this browser. This cannot be undone."));
row.append(keep,btn("Start over",()=>{ closeDlg(); go(); })); body.append(row); keep.focus();
}
function resume(s){ G=s; G.paused=false; useRelease(s.release); fillMeta(); enterRoom(); advance(); scrollTo(0,$(G.done?"#results":"#room").getBoundingClientRect().top+scrollY-(G.done?70:0)); }

const b64=s=>btoa(s).replace(/\+/g,"-").replace(/\//g,"_").replace(/=+$/,"");
function encodeShare(){
return b64(JSON.stringify([2,G.release,G.engine,G.seed,G.teams,G.rounds,G.picks.map(i=>i.toString(36).padStart(2,"0")).join(""),G.trades.map(t=>[t.after,t.a,t.ga.join(","),t.b,t.gb.join(","),t.kind==="cpu"?1:0])]));
}
function decodeShare(str){
if(str.length>MAX_LINK||!/^[A-Za-z0-9_-]+$/.test(str))throw 0;
const data=JSON.parse(atob(str.replace(/-/g,"+").replace(/_/g,"/")));
if(!isList(data,8))throw 0;
const [v,rel,eng,seed,teams,rounds,pk,tr]=data;
if(![1,2].includes(v)||!useRelease(rel)||!isInt(seed,0,4294967295)||!isInt(rounds,1,R.meta.maxRounds)||!teamList(teams)||typeof pk!=="string"||!isList(tr,MAX_TRADES))throw 0;
if(v===1?!/^[0-9a-z]+(\.[0-9a-z]+)*$/.test(pk):!/^([0-9a-z]{2})+$/.test(pk))throw 0;
const picks=v===1?pk.split(".").map(x=>parseInt(x,36)):pk.match(/../g).map(x=>parseInt(x,36));
G={release:R.meta.releaseId,engine:Number.isInteger(eng)?eng:ENGINE,seed,teams:[...teams],rounds,picks,trades:[],history:[],declined:[],speed:"normal",cpu:false,paused:true,done:true,mode:"one"};
if(picks.length!==total()||!unique(picks)||!picks.every(i=>P.has(i)))throw 0;
const trades=cleanTrades(R,tr.map(t=>{ if(!isList(t,6)||typeof t[2]!=="string"||typeof t[4]!=="string")throw 0; return {after:t[0],a:t[1],ga:t[2].split(","),b:t[3],gb:t[4].split(","),kind:t[5]?"cpu":"user"}; }),picks.length);
if(!trades)throw 0;
G.trades=trades;
}
const shareURL=()=>new URL(location.protocol==="file:"?"share/index.html":"share/",location.href.split("#")[0]).href+"#d="+encodeShare();
const cell=v=>{ let s=String(v); if(typeof v==="string"&&/^(\s*[=+\-@\uFF1D\uFF0B\uFF0D\uFF20]|[\t\r\n])/.test(s))s="'"+s; return /[",\r\n\t]/.test(s)?'"'+s.replace(/"/g,'""')+'"':s; };
function csv(){
const rows=[["overall_pick","round","team","original_team","player","position","school","board_rank","need_level","pick_score","letter","label","controlled_by_you","trade_id","data_release"]];
replay().rows.forEach(r=>{ const g=gradePick(r.slot,r.p,r.need), ti=G.trades.findIndex(t=>t.ga.includes("p"+r.slot)||t.gb.includes("p"+r.slot));
rows.push([r.slot,r.round,R.teams[r.team],R.teams[R.order[r.slot-1][3]],r.p.name,r.p.pos,r.p.school,r.p.rank,LV[r.need],g.score,g.letter,g.label,mine(r.team)?"yes":"no",ti<0?"":"T"+(ti+1),G.release.replace(/^[A-Z]+-/,"")]); });
rows.push([],["trade_id","after_pick","team_a","gives_a","team_b","gives_b","value_a","value_b"]);
G.trades.forEach((t,i)=>rows.push(["T"+(i+1),t.after,R.teams[t.a],t.ga.map(assetName).join("; "),R.teams[t.b],t.gb.map(assetName).join("; "),sum(t.ga),sum(t.gb)]));
return rows.map(r=>r.map(cell).join(",")).join("\r\n");
}
function download(blob,name){ const a=document.createElement("a"); a.href=URL.createObjectURL(blob); a.download=name; document.body.append(a); a.click(); a.remove(); setTimeout(()=>URL.revokeObjectURL(a.href),60000); }
function card(){
const c=document.createElement("canvas"); c.width=1080; c.height=1350; const x=c.getContext("2d");
const text=(s,px,y,size,w,col,disp)=>{ x.fillStyle=col||"#1c1b1f"; x.font=(disp?800:w||400)+" "+size+"px "+(disp?"DraftCond,":"")+"system-ui,sans-serif"; x.fillText(s,px,y,1080-px-40); };
x.fillStyle="#fcf8fe"; x.fillRect(0,0,1080,1350); x.fillStyle="#1b0070"; x.fillRect(0,0,1080,215);
text(BRAND(),60,75,32,700,"#c7bfff"); text("2027 mock draft",60,165,80,800,"#f6f1ff",true);
const state=replay(), reps=G.teams.map(t=>teamReport(t,state));
if(reps.length===1){ const r=reps[0]; text(R.teams[r.team],60,310,44,800,null,true); text(r.cls?r.cls.letter+"  "+r.cls.score+"/100":"No picks to grade",60,420,104,800,"#5a49ca",true);
r.picks.slice(0,7).forEach((q,i)=>{ const y=500+i*78; text(q.slot+".  "+q.p.name+", "+q.p.pos,60,y,34,600); text("Grade "+q.g.letter+" ("+q.g.score+")",800,y,34); }); }
else{ text(reps.length===32?"All 32 teams":reps.length+" teams",60,305,44,800,null,true); const two=reps.length>16;
reps.forEach((r,i)=>{ const col=two?Math.floor(i/16):0, y=360+(two?i%16:i)*48, px=60+col*500; x.fillStyle="#14181F"; x.font="26px system-ui,sans-serif"; x.fillText(R.teams[r.team]+": "+(r.cls?r.cls.letter+" "+r.cls.score:"no picks"),px,y,470); }); }
text("Trades: "+G.trades.length,60,1180,30); text("Board "+lab("board")+" · Order "+lab("order"),60,1225,26);
text("Independent site, not affiliated with the NFL or any team.",60,1270,26); text(document.body.dataset.domain,60,1310,26);
return c;
}
function exportPNG(){
const fail=()=>{ const m=$("#expmsg"); if(m)m.textContent="The image could not be made. Use Download CSV instead."; say("The image could not be made."); };
try{ const c=card(); c.toBlob(async b=>{ c.width=c.height=0; if(!b)return fail(); const f=new File([b],"mock-draft.png",{type:"image/png"});
if(matchMedia("(pointer:coarse)").matches&&navigator.canShare&&navigator.canShare({files:[f]})){ try{ await navigator.share({files:[f]}); return; }catch(e){ if(e.name==="AbortError"||e.name==="InvalidStateError")return; } }
download(b,"mock-draft.png"); },"image/png"); }catch(e){ fail(); }
}

function el(tag,text,cls){ const e=document.createElement(tag); if(text!=null)e.textContent=text; if(cls)e.className=cls; return e; }
function btn(text,fn,cls){ const b=el("button",text,cls); b.type="button"; b.addEventListener("click",fn); return b; }
const TEAM_ABBR={"Arizona Cardinals":"ARI","Atlanta Falcons":"ATL","Baltimore Ravens":"BAL","Buffalo Bills":"BUF","Carolina Panthers":"CAR","Chicago Bears":"CHI","Cincinnati Bengals":"CIN","Cleveland Browns":"CLE","Dallas Cowboys":"DAL","Denver Broncos":"DEN","Detroit Lions":"DET","Green Bay Packers":"GB","Houston Texans":"HOU","Indianapolis Colts":"IND","Jacksonville Jaguars":"JAX","Kansas City Chiefs":"KC","Las Vegas Raiders":"LV","Los Angeles Chargers":"LAC","Los Angeles Rams":"LAR","Miami Dolphins":"MIA","Minnesota Vikings":"MIN","New England Patriots":"NE","New Orleans Saints":"NO","New York Giants":"NYG","New York Jets":"NYJ","Philadelphia Eagles":"PHI","Pittsburgh Steelers":"PIT","San Francisco 49ers":"SF","Seattle Seahawks":"SEA","Tampa Bay Buccaneers":"TB","Tennessee Titans":"TEN","Washington Commanders":"WSH"};
function teamLogo(i,cls=""){
const name=R.teams[i], a=TEAM_ABBR[name]||"", wrap=el("span",null,"team-logo"+(cls?" "+cls:"")), size=cls==="logo-lg"?56:cls==="logo-sm"?28:40;
wrap.append(el("span",a,"initials")); wrap.firstChild.setAttribute("aria-hidden","true");
if(a){ const img=document.createElement("img"); img.className="team-logo-img";
img.src="https://a.espncdn.com/combiner/i?img=/i/teamlogos/nfl/500/"+a.toLowerCase()+".png&w=96&h=96";
img.alt=name+" logo"; img.width=size; img.height=size; img.loading="lazy"; img.decoding="async"; img.referrerPolicy="no-referrer"; wrap.append(img); }
return wrap;
}
document.addEventListener("load",e=>{ if(e.target.classList&&e.target.classList.contains("team-logo-img"))e.target.parentElement.classList.add("loaded"); },true);
document.addEventListener("error",e=>{ if(e.target.classList&&e.target.classList.contains("team-logo-img"))e.target.remove(); },true);
function say(m){ const l=$("#live"); l.textContent=l.textContent&&l.dataset.t==="1"?l.textContent+" "+m:m; l.dataset.t="1"; clearTimeout(say.t); say.t=setTimeout(()=>l.dataset.t="0",100); }
const nice=d=>/^\d{4}-\d\d-\d\d$/.test(d)?new Date(d+"T00:00:00Z").toLocaleDateString("en-US",{day:"numeric",month:"long",year:"numeric",timeZone:"UTC"}):d;
const lab=k=>{ const [v,d]=R.meta[k]; return R.meta.sample&&!/^\d/.test(v)?nice(d):v+", "+nice(d); };
function fillMeta(){
const m=R.meta, f={maxr:m.maxRounds};
["board","order","chart","rubric","needs"].forEach(k=>f[k]=lab(k));
$$("[data-t]").forEach(e=>{ if(e.dataset.t in f)e.textContent=f[e.dataset.t]; });
$("#coverage").textContent=(m.maxRounds===7?"Big board: "+R.prospects.length+" prospects, deep enough for all seven rounds.":"Early coverage: "+R.prospects.length+" prospects for rounds 1 to "+m.maxRounds+".");
}
const firstPick=t=>{ const o=R.order.find(x=>x[2]===t); return o?o[0]:"none"; };
const DIVS={"AFC East":"Bills Dolphins Patriots Jets","AFC North":"Ravens Bengals Browns Steelers","AFC South":"Texans Colts Jaguars Titans","AFC West":"Broncos Chiefs Raiders Chargers","NFC East":"Cowboys Giants Eagles Commanders","NFC North":"Bears Lions Packers Vikings","NFC South":"Falcons Panthers Saints Buccaneers","NFC West":"Cardinals Rams 49ers Seahawks"};
const nick=n=>n.split(" ").pop(), teamBtn=i=>$('#teams [data-team="'+i+'"]');
function setupSummary(){
const n=ui.mode==="all"?32:ui.teams.length;
$("#pickSum").textContent=!n?"No team chosen yet":n===32?"All 32 teams, you make every pick":n===1?R.teams[ui.teams[0]]+", first pick "+firstPick(ui.teams[0]):n+" teams chosen";
document.body.classList.toggle("picked",n>0);
$("#moreSum").textContent="More settings: "+(ui.speed==="instant"?"Instant":"Normal")+" speed, CPU trades "+(n===32||!ui.cpu?"off":"on");
}
function renderSetup(){
$$("#modes button").forEach(b=>b.setAttribute("aria-pressed",b.dataset.mode===ui.mode));
$("#bulk").hidden=ui.mode!=="several"; const g=$("#teams"), keep=document.activeElement&&document.activeElement.dataset.team; g.textContent="";
Object.entries(DIVS).forEach(([div,names])=>{ const box=el("div",null,"div"); box.setAttribute("role","group"); box.setAttribute("aria-label",div); box.append(el("span",div,"divname"));
names.split(" ").forEach(name=>{ const i=R.teams.findIndex(t=>nick(t)===name); if(i<0)return; const on=ui.mode==="all"||ui.teams.includes(i), b=btn(null,()=>{
if(ui.mode==="all"){ui.mode="several";ui.teams=[...Array(32).keys()].filter(x=>x!==i);}
else if(ui.mode==="one")ui.teams=[i]; else ui.teams=ui.teams.includes(i)?ui.teams.filter(x=>x!==i):[...ui.teams,i];
renderSetup(); });
b.append(teamLogo(i)," ",el("span",name,"nm")," ",el("span","Pick "+firstPick(i),"no")); b.dataset.team=i; b.setAttribute("aria-pressed",on); b.setAttribute("aria-label",firstPick(i)+" "+name+", first pick, "+R.teams[i].slice(0,-name.length-1)); box.append(b); }); g.append(box); });
if(keep!=null)teamBtn(keep).focus({preventScroll:true});
const s=$("#rounds"); s.textContent=""; for(let r=1;r<=R.meta.maxRounds;r++){ const o=el("option",String(r)); s.append(o); } ui.rounds=Math.min(ui.rounds,R.meta.maxRounds); s.value=ui.rounds;
$("#start").textContent=ui.mode==="all"||ui.teams.length?"Start mock draft":"Choose a team to start";
renderToggles(); setupSummary();
}
function renderToggles(){
const st=G&&!$("#room").hidden?G:ui, all=st===G?G.teams.length===32:ui.mode==="all"||ui.teams.length===32;
$$("[data-speed]").forEach(b=>b.setAttribute("aria-pressed",b.dataset.speed===st.speed));
$$(".cpuT").forEach(b=>{ b.disabled=all; b.setAttribute("aria-checked",!all&&st.cpu); b.setAttribute("aria-pressed",!all&&st.cpu); b.textContent=(b.closest("#room")?"CPU trades: ":"CPU teams can trade with each other: ")+(all||!st.cpu?"Off":"On"); });
$(".cpuNote").textContent=all?"No CPU teams in this draft.":"CPU teams sometimes swap picks, at a low rate. Turn off to keep the order steady.";
}
function start(seed){
if(ui.mode!=="all"&&!ui.teams.length){ say("Choose a team to start."); $("#pickSum").textContent="Choose a team first"; $("#teams button").focus(); return false; }
const teams=ui.mode==="all"?[...Array(32).keys()]:[...ui.teams].sort((a,b)=>a-b);
G={release:R.meta.releaseId,engine:ENGINE,seed:seed??(crypto.getRandomValues(new Uint32Array(1))[0]),teams,mode:ui.mode,rounds:ui.rounds,speed:ui.speed,cpu:ui.cpu&&teams.length<32,picks:[],trades:[],history:[],declined:[],paused:false,done:false};
shared=false; enterRoom(); advance(); $("#clockMain").focus({preventScroll:true}); scrollTo(0,$("#room").getBoundingClientRect().top+scrollY); return true;
}
function enterRoom(){ $("#instantNote").textContent=""; $("#setup").hidden=true; $("#resume").hidden=true; $("#results").hidden=true; $("#room").hidden=false; $("#q").value=""; filter="All"; document.body.classList.remove("results"); document.body.classList.add("drafting"); }
function toSetup(){ stop(); document.body.classList.remove("drafting","results"); G=null; shared=false; if(location.hash)history.replaceState(null,"",location.pathname+location.search); useRelease(DB.current); fillMeta(); $("#room").hidden=true; $("#results").hidden=true; $("#setup").hidden=false; showResume(); renderSetup(); }
function render(){
if($("#room").hidden)return;
const slot=Math.min(G.picks.length+1,total()), team=ownerOf("p"+slot), turn=userTurn(), state=replay();
$("#clockLogo").replaceChildren(teamLogo(team,"logo-lg")); $("#clockMain").textContent=G.done?"Draft complete":"Pick "+slot+" · "+(turn?"Your turn":"CPU");
$("#clockSub").textContent=G.done?"":"Round "+R.order[slot-1][1]+" · "+R.teams[team]+origin(slot,team)+(G.paused?" (paused)":"");
$("#room").classList.toggle("done",!!G.done); $("#room").classList.toggle("turn",turn);
document.body.classList.toggle("results",!!G.done);
const prog=$("#prog"); prog.max=total(); prog.value=G.picks.length;
const rail=$("#rail"); rail.textContent=""; for(let s=slot;s<=Math.min(slot+7,total());s++){ const t=ownerOf("p"+s), li=el("li",null,(mine(t)?"mine":"")+(s===slot?" now":"")); li.append(el("b",String(s)),teamLogo(t,"logo-sm"),el("span",nick(R.teams[t]))); if(mine(t))li.append(el("span","your pick","sr")); rail.append(li); }
const u=$("#undo"); u.disabled=!G.history.length; u.setAttribute("aria-label",G.history.length?"Undo your last move":"Nothing to undo yet");
const last=state.rows[state.rows.length-1]; let next=0; for(let s=slot+1;s<=total();s++){ if(mine(ownerOf("p"+s))){next=s;break;} }
$("#now").textContent=G.done?"Draft complete. Your grades are below.":(last?"Last: "+nick(R.teams[last.team])+" took "+last.p.name+". ":"")+(G.paused?"Paused. Trade, browse or resume. ":turn?"Tap Draft next to a player. ":"CPU is picking. Pause to trade. ")+(next?"Your next pick after this: "+next+".":"");
const nd=$("#needs"); nd.textContent=""; nd.append(teamLogo(team,"logo-sm"),el("strong",nick(R.teams[team])+" needs"));
Object.entries(state.needs[team]).sort((a,b)=>b[1]-a[1]).filter(e=>e[1]).forEach(([p,l])=>nd.append(el("span",p+" "+LV[l],"chip")));
const fw=$("#filters"); if(!fw.children.length)Object.keys(GROUPS).forEach(k=>{ const b=btn(k,()=>{filter=k;render();}); b.dataset.f=k; fw.append(b); });
[...fw.children].forEach(b=>b.setAttribute("aria-pressed",b.dataset.f===filter));
renderList(); renderTrack(state);
$("#pause").textContent=G.paused?"Resume":"Pause"; $("#tradeBtn").disabled=G.done||!(turn||G.paused); renderToggles();
const o=cpuOffer(), box=$("#offer"); box.hidden=!o; box.textContent="";
if(o){ const oh=el("div",null,"teamline"); oh.append(teamLogo(o.b),el("span","Trade offer from "+R.teams[o.b])); box.append(oh,el("div","You give "+o.ga.map(assetName).join("; ")+" ("+sum(o.ga)+"). You get "+o.gb.map(assetName).join("; ")+" ("+sum(o.gb)+").")); const row=el("div",null,"row");
row.append(btn("Accept offer",()=>{ const r=doTrade(o.a,o.ga,o.b,o.gb); if(!r.ok)say(r.error||"That offer is no longer valid. Use Trade pick to make a new one."); }),btn("Edit offer",()=>openTrade(o)),btn("Decline offer",()=>{G.declined.push(G.picks.length+1);save();render();})); box.append(row); }
}
const rowCache=new Map();
function listRow(p){
const k=R.meta.releaseId+"/"+p.id; let x=rowCache.get(k); if(x)return x;
const li=el("li"), i=btn(null,()=>openDetail(p),"info"), need=el("span",null,"need"); i.dataset.key="i"+p.id;
i.append(el("span",p.rank+".","rk")," ",el("span",p.name,"nm")," ",el("span",p.pos+" · "+p.school,"meta")," ",need);
const d=btn("Draft",()=>draft(p.id)); d.dataset.key="d"+p.id; d.setAttribute("aria-label","Draft "+p.name); li.append(i,d);
rowCache.set(k,x={li,d,need}); return x;
}
function renderList(){
const list=$("#list"), top=list.scrollTop, fk=document.activeElement&&document.activeElement.dataset.key, q=$("#q").value.trim().toLowerCase(), turn=userTurn();
const frag=document.createDocumentFragment(), needs=turn?replay().needs[ownerOf("p"+(G.picks.length+1))]:{};
available().filter(p=>GROUPS[filter].includes(p.pos)&&(!q||(p.name+" "+p.school).toLowerCase().includes(q))).forEach(p=>{ const x=listRow(p); x.d.disabled=!turn; const lv=needs[p.pos]; x.need.textContent=lv?LV[lv]+" need":""; frag.append(x.li); });
if(!frag.childNodes.length){ const li=el("li","No prospects match. Check the spelling or clear the filters. "); li.append(btn("Clear search and filters",()=>{ $("#q").value=""; filter="All"; render(); $("#q").focus(); })); frag.append(li); }
list.replaceChildren(frag); list.scrollTop=top; if(fk){ const f=list.querySelector('[data-key="'+fk+'"]'); if(f&&!f.disabled)f.focus({preventScroll:true}); }
}
function gradeDetails(slot,p,need){
const g=gradePick(slot,p,need), w=R.rubric.weights, d=el("details"); d.append(el("summary","Grade "+g.letter+" · Why this grade"));
const tb=el("table",null,"receipt"), line=(a,b,c)=>{ const tr=el("tr",null,c); tr.append(el("th",a),el("td",b)); tb.append(tr); };
[["Board value",g.value,0],["Team need",g.need,1],["Position",g.pos,2]].forEach(([n,v,i])=>line(n+" "+(+v.toFixed(2))+" × "+Math.round(w[i]*100)+"%",(v*w[i]).toFixed(2)));
line("Score, rounded",String(g.score),"sum");
d.append(el("p",g.why+" "+g.label+"."),tb,el("p","d = "+g.d+", window "+g.w+". Rubric "+R.meta.rubric[0]+".","help"));
return d;
}
function renderTrack(state){
const t=$("#track"), open=new Set([...t.querySelectorAll("details[open]")].map(d=>d.dataset.k)); t.textContent="";
const items=[]; let round=0;
state.rows.forEach((r,i)=>{ G.trades.forEach((x,n)=>{ if(x.after===i)items.push(tradeRow(x,n)); });
if(r.round!==round){ if(round)items.push(el("div","Round "+round+" complete","round")); round=r.round; }
const row=el("div",null,"pickrow"+(mine(r.team)?" mine":"")), line=el("div",null,"teamline"); line.append(teamLogo(r.team,"logo-sm"),el("span",r.slot+". "+R.teams[r.team]+origin(r.slot,r.team)+": "+r.p.name+", "+r.p.pos)); row.append(line);
let d; if(mine(r.team))d=gradeDetails(r.slot,r.p,r.need); else{ d=el("details"); d.append(el("summary","Why this pick"),el("p","Board rank "+r.p.rank+", need "+LV[r.need]+", position value "+(R.engine.pos[r.p.pos]||0)+", plus a little chance.")); }
d.dataset.k=r.slot; d.open=open.has(String(r.slot)); row.append(d); items.push(row); });
G.trades.forEach((x,n)=>{ if(x.after>=state.rows.length)items.push(tradeRow(x,n)); });
if(!items.length)items.push(el("p","No picks yet. Each pick appears here as it is made."));
items.reverse().forEach(e=>t.append(e));
}
const tradeRow=(x,n)=>{ const d=el("div",null,"pickrow ok"), line=el("div",null,"teamline");
line.append(teamLogo(x.a,"logo-sm"),el("span","Trade T"+(n+1)+(x.kind==="cpu"?" (CPU)":"")+": "+R.teams[x.a]+" give "+x.ga.map(assetName).join("; ")+"."),teamLogo(x.b,"logo-sm"),el("span",R.teams[x.b]+" give "+x.gb.map(assetName).join("; ")+"."));
d.append(line); return d; };
let opener=null, openerKey=null;
function openDlg(title,cls){ opener=document.activeElement; openerKey=opener&&opener.dataset.key; const d=$("#dlg"); d.className=cls||""; $("#dlgTitle").textContent=title; $("#dlgBody").textContent=""; if(!d.open)d.showModal(); return $("#dlgBody"); }
function closeDlg(){ $("#dlg").close(); }
$("#dlg").addEventListener("close",()=>{ const f=openerKey?$('[data-key="'+openerKey+'"]'):opener; if(f&&f.isConnected)f.focus(); });
function openDetail(p){
const b=openDlg(p.name), slot=G.picks.length+1, team=ownerOf("p"+Math.min(slot,total())), need=replay().needs[team][p.pos]||0;
[["Board rank",p.rank],["Position",p.pos],["School",p.school],...(R.meta.sample?[]:[["Declaration status",p.status+", "+R.meta.board[1]]])].forEach(([k,v])=>b.append(el("p",k+": "+v)));
const np=el("p",null,"teamline"); np.append(teamLogo(team,"logo-sm"),el("span","Need for "+R.teams[team]+": "+LV[need])); b.append(np);
const d=btn("Draft",()=>{closeDlg();draft(p.id);},"primary"); d.disabled=!userTurn(); b.append(d);
}
function openTrade(preset){
const turnTeam=ownerOf("p"+(G.picks.length+1));
const s={a:preset?preset.a:(mine(turnTeam)?turnTeam:G.teams[0]),b:preset?preset.b:null,ga:preset?[...preset.ga]:[],gb:preset?[...preset.gb]:[],msg:"",res:null};
if(s.b==null)s.b=[...Array(32).keys()].find(t=>t!==s.a);
const body=openDlg("Trade picks","trade");
const draw=()=>{
const keep=document.activeElement&&document.activeElement.dataset.k; body.textContent="";
const sel=(label,k,opts)=>{ const w=el("label",label+" "), x=el("select"); x.dataset.k=k; opts.forEach(t=>{ const o=el("option",R.teams[t]); o.value=t; x.append(o); }); x.value=s[k]; x.onchange=()=>{ s[k]=+x.value; s[k==="a"?"ga":"gb"]=[]; if(s.a===s.b){s.b=[...Array(32).keys()].find(t=>t!==s.a); s.gb=[];} s.res=null; draw(); }; w.append(x); return w; };
const side=(title,team,key)=>{ const w=el("div"), h=el("h3"); h.append(teamLogo(team,"logo-sm"),title+" · "+R.teams[team]+" (total "+sum(s[key])+")"); w.append(h); const l=el("div",null,"assets");
assetsOf(team).forEach(a=>{ const used=moved(a), on=s[key].includes(a), c=btn(assetName(a)+" · "+assetValue(a)+(a[0]==="p"&&+a.slice(1)>total()?" · not drafted in this mock":"")+(used?" · already traded once":""),()=>{
if(on)s[key]=s[key].filter(x=>x!==a); else if(s[key].length<3)s[key]=[...s[key],a]; else{ s.res={ok:false,error:"Each side holds at most 3 picks."}; draw(); return; }
s.res=null; draw(); }); c.dataset.k=key+a; c.disabled=used; c.setAttribute("aria-pressed",on); l.append(c); }); w.append(l); return w; };
const row=el("div",null,"row"); row.append(sel("Your team","a",G.teams),sel("Trade with","b",[...Array(32).keys()].filter(t=>t!==s.a))); body.append(row);
const give=sum(s.ga), get=sum(s.gb), line=line95(get), own=mine(s.b), gap=give-get, meets=get>0&&give>=line;
const tabs=el("div",null,"ttabs"); [["ga","You give"],["gb","You get"]].forEach(([k,t])=>{ const x=btn(t+" ("+s[k].length+")",()=>{ s.tab=k; draw(); }); x.dataset.k="tab"+k; x.setAttribute("aria-pressed",(s.tab||"ga")===k); tabs.append(x); }); body.append(tabs);
const pr=el("div",null,"pair"), l1=side("You give",s.a,"ga"), l2=side("You get",s.b,"gb"); ((s.tab||"ga")==="ga"?l2:l1).classList.add("tab-off"); pr.append(l1,l2); body.append(pr);
const foot=el("div",null,"tradefoot");
const sums=el("p",null,"sums"); sums.append("You give ",el("b",String(give))," · You get ",el("b",String(get))," · Gap "+(gap>0?"+":"")+gap+(get&&give?(gap>0?" (you give more)":gap<0?" (you get more)":" (even)"):"")); foot.append(sums);
const verdict=own?"Both teams are yours: the trade goes through when you confirm.":!get?"Choose the picks you want.":meets?"Meets the 95 percent line ("+line+"). The CPU will accept.":"Short by "+(line-give)+" of the 95 percent line ("+line+"). The CPU will reject.";
foot.append(el("p",verdict,own||meets?"ok":"err"));
const sc=el("div",null,"scale"), max=Math.max(give,get,1); sc.setAttribute("aria-hidden","true"); const fill=el("i"), mk=el("b"); fill.style.width=(100*give/max)+"%"; mk.style.left="calc("+(100*line/max)+"% - 3px)"; sc.append(fill,mk); foot.append(sc);
if(s.res&&!s.res.ok){ const m=el("p",s.res.error||("The CPU rejected the offer. Add at least "+s.res.short+" more chart points."),"err"); m.setAttribute("role","alert"); foot.append(m);
if(s.res.short){ if(s.res.counter){ foot.append(el("p","Counter: add "+assetName(s.res.counter)+" ("+assetValue(s.res.counter)+") and it is a deal.")); foot.append(btn("Accept counter",()=>{ s.ga=[...s.ga,s.res.counter]; send(); })); } else foot.append(el("p","No single pick of yours closes the gap.")); } }
const act=el("div",null,"row"); const go=btn(own?"Confirm trade":"Send offer",send,"primary"); go.dataset.k="send"; act.append(go,btn("Cancel",closeDlg)); foot.append(act); body.append(foot);
if(get&&s.said!==verdict){ s.said=verdict; say(verdict); }
if(keep){ const f=body.querySelector('[data-k="'+keep+'"]'); if(f)f.focus(); }
};
const send=()=>{ const res=doTrade(s.a,s.ga,s.b,s.gb); if(res.ok)closeDlg(); else{ s.res=res; draw(); } };
draw();
}
function showResults(){
$("#room").hidden=shared; $("#setup").hidden=true; $("#results").hidden=false; const b=$("#resBody"); b.textContent="";
if(shared){ b.append(el("p","Shared draft (read only). Board "+lab("board")+". Order "+lab("order")+".")); const a=el("a","Run this setup yourself"); a.href=(location.protocol==="file:"?"../index.html":"../")+"#setup="+G.rounds+"."+G.teams.join("."); a.className="button"; b.append(a); }
const row=el("div",null,"row"), link=el("input"); link.readOnly=true; link.hidden=true; link.setAttribute("aria-label","Share link");
if(!shared)row.append(btn("Copy share link",async()=>{ const u=shareURL(); try{ await navigator.clipboard.writeText(u); say("Link copied."); copied.textContent="Link copied."; }catch(e){ link.hidden=false; link.value=u; link.select(); copied.textContent="Copy the link from the field below."; } },"primary"));
row.append(btn("Download PNG",exportPNG),btn("Download CSV",()=>download(new Blob(["\uFEFF"+csv()],{type:"text/csv;charset=utf-8"}),"mock-draft.csv")));
if(!shared){ const u=btn("Undo",undo); u.disabled=!G.history.length; row.append(u,btn("New draft",toSetup)); }
const copied=el("span"); copied.id="expmsg"; copied.setAttribute("role","status"); row.append(copied); b.append(row,link);
const how=el("p","Grades come from board rank, team need and position value. "), hl=el("a","How grades work");
hl.href=(shared?"../":"")+"draft-grades-methodology/"+(location.protocol==="file:"?"index.html":""); how.append(hl); b.append(how);
const state=replay();
G.teams.forEach(t=>{ const r=teamReport(t,state), sec=el("section"), h=el("h3"); h.append(teamLogo(t,"logo-lg"),el("span",R.teams[t])); sec.append(h);
if(!r.cls){ sec.append(el("p","No picks in these rounds, so there is no grade. Add rounds in a new draft.")); b.append(sec); return; }
const card=el("div",null,"scorecard"), facts=el("div",null,"facts");
card.append(el("p",r.cls.letter,"grade"),el("p","Class score "+r.cls.score+" of 100. Pick average "+r.cls.avg.toFixed(1)+", trade adjustment "+(r.cls.adj>0?"+":"")+r.cls.adj.toFixed(1)+"."));
facts.append(el("p","Best value: "+(r.best?r.best.p.name+" at "+r.best.slot:"none")+". Biggest reach: "+(r.reach?r.reach.p.name+" at "+r.reach.slot:"none")+"."),
el("p","Needs filled: "+(r.filled.join(", ")||"none")+". Missed: "+(r.missed.join(", ")||"none")+"."));
sec.append(card,facts);
r.picks.forEach(q=>{ const d=el("div",null,"pickrow"), line=el("div",null,"teamline"); line.append(teamLogo(r.team,"logo-sm"),el("span",q.slot+". "+q.p.name+", "+q.p.pos+origin(q.slot,r.team)+". "+q.g.why)); d.append(line,gradeDetails(q.slot,q.p,q.need)); sec.append(d); }); b.append(sec); });
if(G.trades.length){ b.append(el("h3","Trades")); G.trades.forEach((x,n)=>b.append(tradeRow(x,n))); }
document.body.classList.add("results"); say("Draft complete. Grades are ready."); $("#h-res").focus();
}

$$("#modes button").forEach(b=>b.onclick=()=>{ ui.mode=b.dataset.mode; if(ui.mode==="one")ui.teams=ui.teams.slice(0,1); renderSetup(); });
$("#selAll").onclick=()=>{ ui.teams=[...Array(32).keys()]; renderSetup(); };
$("#clrAll").onclick=()=>{ ui.teams=[]; renderSetup(); };
$("#rounds").onchange=e=>ui.rounds=+e.target.value;
$$("[data-speed]").forEach(b=>b.onclick=()=>{ if(G&&!$("#room").hidden){ G.speed=b.dataset.speed; advance(); } else ui.speed=b.dataset.speed; renderToggles(); setupSummary(); });
$$(".cpuT").forEach(b=>b.onclick=()=>{ if(G&&!$("#room").hidden){ G.cpu=!G.cpu; save(); } else ui.cpu=!ui.cpu; renderToggles(); setupSummary(); });
$("#start").onclick=()=>{
const s=loadSaved(); if(s&&!s.bad&&(s.picks.length||s.trades.length)&&(ui.mode==="all"||ui.teams.length))confirmReplace(()=>start()); else start();
};
$("#undo").onclick=undo;
$("#pause").onclick=()=>{ G.paused=!G.paused; advance(); };
$("#tradeBtn").onclick=()=>openTrade();
$("#quit").onclick=toSetup;
$("#dlgClose").onclick=closeDlg;
$("#q").oninput=renderList;
$("#skip").onclick=()=>($("#tradeBtn").disabled?$("#pause"):$("#tradeBtn")).focus();
$$(".tabs button").forEach(b=>b.onclick=()=>{ $$(".tabs button").forEach(x=>x.setAttribute("aria-pressed",x===b)); $("#colList").classList.toggle("tab-off",b.dataset.tab!=="list"); $("#colTrack").classList.toggle("tab-off",b.dataset.tab!=="track"); });
$("#teams").addEventListener("keydown",e=>{ const k={ArrowRight:1,ArrowDown:4,ArrowLeft:-1,ArrowUp:-4}[e.key]; if(!k)return; const all=$$("#teams button"), i=all.indexOf(document.activeElement); if(i<0)return; e.preventDefault(); all[(i+k+32)%32].focus(); });
document.addEventListener("visibilitychange",()=>{ if(document.hidden&&G&&!G.done&&!G.paused&&!shared&&!$("#room").hidden){ G.paused=true; stop(); save(); render(); } });
function presetFromHash(){
const m=/^#setup=([1-7])((?:\.(?:[0-9]|[12]\d|3[01])){1,32})$/.exec(location.hash); if(!m)return;
ui.teams=[...new Set(m[2].slice(1).split(".").map(Number))]; ui.rounds=+m[1]; ui.mode=ui.teams.length===32?"all":ui.teams.length===1?"one":"several";
}
function fatal(msg){ const f=$("#fatal"); f.hidden=false; f.textContent=msg; }
function broken(msg){
fatal("Sorry, the simulator could not load. "+msg); $("#setup").hidden=true; $("#resume").hidden=true;
$("#fatal").after(btn("Try again",()=>location.reload(),"primary")," ",btn("Start fresh (clears the saved draft)",()=>{ try{localStorage.removeItem(KEY);}catch(e){} location.replace(location.pathname); }));
}
function boot(){
document.documentElement.classList.add("js"); // in case head.js did not load
if(!DB){ broken("The draft data did not load. Check your connection, then try again."); return; }
useRelease(DB.current);
const errs=DB.releases.flatMap(validate);
if(errs.length){ console.warn(errs.slice(0,10)); fatal("Error: the draft data failed its checks, so the simulator is turned off. Try reloading the page."); $("#setup").hidden=true; return; }
fillMeta();
const hasShare=location.hash.startsWith("#d=");
if(PAGE==="share"){ $("#setup").hidden=true; if(!hasShare){ fatal("Open a share link to see a draft here."); return; }
try{ decodeShare(location.hash.slice(3)); shared=true; fillMeta(); showResults(); }catch(e){ G=null; fatal("This share link is incomplete or damaged. Ask for a new link, or run your own mock draft."); } return; }
if(hasShare){ location.replace((location.protocol==="file:"?"share/index.html":"share/")+location.hash); return; }
presetFromHash(); showResume(); renderSetup();
}
window.addEventListener("hashchange",()=>location.reload());
document.documentElement.dataset.app="ready";
if(location.protocol==="file:"||["localhost","127.0.0.1"].includes(location.hostname))window.MDS={broken,get G(){return G},get R(){return R},ui,DB,validate,val,assetValue,gradePick,classGrade,tradeAdj,line95,checkTrade,doTrade,draft,undo,start,available,ownerOf,replay,tradeable,cpuOffer,cpuChoose,csv,card,shareURL,teamReport,renderSetup,advance,sum};
try{ boot(); }catch(e){ console.warn(e); broken("Something went wrong while starting."); }
