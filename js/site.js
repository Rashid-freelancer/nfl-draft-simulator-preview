"use strict";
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
if(["home","share"].includes(document.body.dataset.page)&&!window.MDS){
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
if(matchMedia("(min-width:900px)").matches) document.querySelectorAll(".toc details").forEach(d=>d.open=true);
// data tables: find box, column toggle, sideways cue
document.querySelectorAll(".tbl").forEach(t=>{
  const sc=t.querySelector(".scroll"), rows=[...t.querySelectorAll("tbody tr")], tools=document.createElement("div"); tools.className="row tools";
  if(t.dataset.find){ const l=document.createElement("label"), i=document.createElement("input"), n=document.createElement("span");
    l.className="find"; l.textContent=t.dataset.find+" "; i.type="search"; i.maxLength=40; n.setAttribute("role","status"); n.className="help"; l.append(i); tools.append(l,n);
    const chart=sc.getAttribute("aria-label")==="Pick values";
    i.addEventListener("input",()=>{ const q=i.value.trim().toLowerCase(); let k=0;
      rows.forEach(r=>{ const c=[...r.cells]; const hit=!q||(chart?c.some((x,j)=>j%2===0&&x.textContent===q):r.textContent.toLowerCase().includes(q)); r.hidden=!hit; if(hit)k++; });
      n.textContent=q?(k?"Showing "+k+" of "+rows.length+" rows.":"No rows match. Clear the box to see all."):""; });
  }
  if(t.querySelector("th.opt")){ const b=document.createElement("button"); b.type="button"; b.className="cols-btn"; b.textContent="Show all columns"; b.setAttribute("aria-pressed","false");
    b.addEventListener("click",()=>{ const on=t.classList.toggle("all"); b.setAttribute("aria-pressed",on); b.textContent=on?"Show fewer columns":"Show all columns"; cue(); }); tools.append(b); }
  const hint=document.createElement("p"); hint.className="help hint"; hint.textContent="Swipe or scroll sideways for more columns.";
  t.prepend(tools,hint);
  const cue=()=>{ const more=sc.scrollWidth-sc.clientWidth>1; hint.hidden=!more; t.classList.toggle("more",more&&sc.scrollLeft+sc.clientWidth<sc.scrollWidth-1); };
  sc.addEventListener("scroll",cue); window.addEventListener("resize",cue); cue();
});
