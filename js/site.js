"use strict";
// team marks: hide initials once loaded, fall back to initials if the CDN fails
document.addEventListener("load",e=>{ if(e.target.classList&&e.target.classList.contains("team-logo-img"))e.target.parentElement.classList.add("loaded"); },true);
document.addEventListener("error",e=>{ if(e.target.classList&&e.target.classList.contains("team-logo-img"))e.target.remove(); },true);
document.querySelectorAll("img.team-logo-img").forEach(i=>{ if(i.complete&&i.naturalWidth)i.parentElement.classList.add("loaded"); else if(i.complete)i.remove(); });
// Opening the folder from disk: point folder links at their index.html
if(location.protocol==="file:") document.querySelectorAll("a[href]").forEach(a=>{
  const h=a.getAttribute("href"); if(/^\.{1,2}\//.test(h)&&h.endsWith("/")) a.setAttribute("href",h+"index.html");
});
document.querySelectorAll(".share").forEach(box=>{
  const url=()=>location.href.split("#")[0], msg=box.querySelector("[role=status]");
  box.querySelector("[data-copy-page]").addEventListener("click",async()=>{
    try{ await navigator.clipboard.writeText(url()); msg.textContent="Link copied."; }catch(e){ msg.textContent="Copy this address: "+url(); }
  });
  const s=box.querySelector("[data-share-page]");
  if(navigator.share){ s.hidden=false; s.addEventListener("click",()=>navigator.share({title:document.title,url:url()}).catch(()=>{})); }
});
window.addEventListener("beforeprint",()=>document.querySelectorAll("details").forEach(d=>d.open=true));
// the app script did not run at all
if(["home","share"].includes(document.body.dataset.page)&&document.documentElement.dataset.app!=="ready"){
  const f=document.getElementById("fatal"), s=document.getElementById("setup");
  if(f){ f.hidden=false; f.textContent="Sorry, the simulator could not load. Reload the page to try again."; } if(s)s.hidden=true;
}
// menu disclosure
(()=>{ const b=document.getElementById("menuBtn"), list=document.getElementById("navlist"); if(!b)return;
  const set=o=>{ b.setAttribute("aria-expanded",o); list.classList.toggle("open",o); };
  b.addEventListener("click",()=>set(b.getAttribute("aria-expanded")!=="true"));
  document.addEventListener("keydown",e=>{ if(e.key==="Escape"&&list.classList.contains("open")){ set(false); b.focus(); } });
  document.addEventListener("click",e=>{ if(!e.target.closest("header.site"))set(false); });
})();
// data tables: find box, column toggle, sideways cue
document.querySelectorAll(".tbl").forEach(t=>{
  const sc=t.querySelector(".scroll"), rows=[...t.querySelectorAll("tbody tr")], tools=document.createElement("div"); tools.className="row tools";
  const col=[...t.querySelectorAll("thead th")].findIndex(h=>h.textContent==="Position"); let pos="", apply=()=>{};
  if(t.dataset.find){ const l=document.createElement("label"), i=document.createElement("input"), n=document.createElement("span");
    l.className="find"; l.textContent=t.dataset.find+" "; i.type="search"; i.maxLength=40; n.setAttribute("role","status"); n.className="help"; l.append(i); tools.append(l,n);
    const chart=sc.getAttribute("aria-label")==="Pick values";
    apply=()=>{ const q=i.value.trim().toLowerCase(); let k=0;
      rows.forEach(r=>{ const c=[...r.cells]; const hit=(!pos||c[col].textContent===pos)&&(!q||(chart?c.some((x,j)=>j%2===0&&x.textContent===q):r.textContent.toLowerCase().includes(q))); r.hidden=!hit; if(hit)k++; });
      n.textContent=q||pos?(k?"Showing "+k+" of "+rows.length+" rows.":"No rows match. Clear the box and choose All to see everything."):""; };
    i.addEventListener("input",apply);
  }
  if(t.querySelector("th.opt")){ const b=document.createElement("button"); b.type="button"; b.className="cols-btn"; b.textContent="Show all columns"; b.setAttribute("aria-pressed","false");
    b.addEventListener("click",()=>{ const on=t.classList.toggle("all"); b.setAttribute("aria-pressed",on); b.textContent=on?"Show fewer columns":"Show all columns"; cue(); }); tools.append(b); }
  const hint=document.createElement("p"); hint.className="help hint"; hint.textContent="Swipe or scroll sideways for more columns.";
  t.prepend(tools,hint);
  if(col>=0){ const bar=document.createElement("div"); bar.className="posbar"; bar.setAttribute("role","group"); bar.setAttribute("aria-label","Position");
    ["All",..."QB RB WR TE OT IOL EDGE IDL LB CB S K P LS".split(" ").filter(p=>rows.some(r=>r.cells[col].textContent===p))].forEach((p,i)=>{ const b=document.createElement("button"); b.type="button"; b.textContent=p; b.setAttribute("aria-pressed",!i);
      b.addEventListener("click",()=>{ pos=i?p:""; [...bar.children].forEach(x=>x.setAttribute("aria-pressed",x===b)); apply(); }); bar.append(b); });
    tools.after(bar); }
  const cue=()=>{ const more=sc.scrollWidth-sc.clientWidth>1; hint.hidden=!more; t.classList.toggle("more",more&&sc.scrollLeft+sc.clientWidth<sc.scrollWidth-1); };
  sc.addEventListener("scroll",cue); window.addEventListener("resize",cue); cue();
});
