"use strict";
const screens=[["landing","Landing"],["discovery","Find a device"],["assessment","Assessment"],["components","Explore components"],["inventory","Recovery inventory"],["compatibility","Compatibility canvas"],["optimizer","Recovery simulation"],["report","Recovery report"]];
const paths={
  loop:"M6 8a7 7 0 0 1 11-2l3 3m0-5v5h-5M18 16a7 7 0 0 1-11 2l-3-3m0 5v-5h5",arrow:"M4 12h15m-6-6 6 6-6 6",back:"M20 12H5m6 6-6-6 6-6",search:"m21 21-4.5-4.5m1.5-5A6.5 6.5 0 1 1 5 11.5a6.5 6.5 0 0 1 13 0Z",laptop:"M4 17V6a1 1 0 0 1 1-1h14a1 1 0 0 1 1 1v11m-18 0h20v1a1 1 0 0 1-1 1H3a1 1 0 0 1-1-1v-1Z",
  battery:"M22 10v4M3 6h15v12H3zM8 12h5",display:"M3 5h18v12H3zm5 16h8m-4-4v4",heat:"M9 15a4 4 0 1 0 6 0V5a3 3 0 0 0-6 0Zm3-9v11",clock:"M12 8v4l3 2m6-2a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z",keyboard:"M2 6h20v12H2zm4 4h1m3 0h1m3 0h1m3 0h1M7 14h10",check:"m5 12 4 4L19 6",
  help:"M9 9a3 3 0 1 1 4.5 2.6c-1 .5-1.5 1.1-1.5 2.4m0 3h.01m9-5a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z",play:"m8 5 12 7-12 7z",plus:"M12 5v14M5 12h14",minus:"M5 12h14",close:"m6 6 12 12M6 18 18 6",grid:"M3 3h7v7H3zm11 0h7v7h-7zM3 14h7v7H3zm11 0h7v7h-7z",list:"M4 6h16M4 12h16M4 18h16",
  nodes:"M5 7h14m-14 10h14M5 4v6m14-6v6M5 14v6m14-6v6",download:"M12 3v12m-4-4 4 4 4-4M4 16v5h16v-5",shield:"M12 22s7-3.2 7-10V5l-7-3-7 3v7c0 6.8 7 10 7 10Zm-3-10 2 2 4-4",info:"M12 11v6m0-10v.01m9 5a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z"
};
const icon=(name,size=20)=>'<svg width="'+size+'" height="'+size+'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+paths[name]+'"/></svg>';
const img=(name,alt)=>'<img src="assets/'+name+'.png" alt="'+alt+'">';
const photo=()=>img("device","Illustrative view of a black business laptop");
const link=(to,title,kind="primary")=>'<a class="button '+kind+'" href="#'+to+'">'+title+icon("arrow",17)+'</a>';
const badge=(label,tone="green")=>'<span class="badge '+tone+'"><i></i>'+label+'</span>';
const esc=(s)=>String(s).replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;").replaceAll('"',"&quot;");
const btn=(attr,v,content,cls="")=>'<button class="'+cls+'" data-'+attr+'="'+esc(v)+'">'+content+'</button>';
const pick=(attr,v,content,active,more="")=>'<button data-'+attr+'="'+esc(v)+'" aria-pressed="'+active+'" '+more+'>'+content+'</button>';
const state={variant:"20L5",maker:"all",query:"",symptom:"Charging and battery",step:"symptom",hazard:"",part:"battery",role:"all",asset:"DEMO-07",invQuery:"",layout:"grid",filter:"all",edge:"keyboard",inspector:true,fullCanvas:false,zoom:1,strategy:"optimized",playing:false,voice:false,reply:""};
const app=document.querySelector("#studio");
const titleFor=(id)=>screens.find(([s])=>s===id)?.[1];
const getPage=()=>titleFor(location.hash.slice(1))?location.hash.slice(1):"landing";
let page=getPage(), replayTimer;
function header(){
  const consumer=["discovery","assessment","components"].includes(page), lab=["inventory","compatibility","optimizer","report"].includes(page);
  const tabs=consumer?[["discovery","Find device"],["assessment","Assessment"],["components","Components"]]:lab?[["inventory","Inventory"],["compatibility","Compatibility"],["optimizer","Optimizer"],["report","Report"]]:[];
  return '<header class="top"><div class="top-inner"><a class="logo" href="#landing">'+icon("loop",20)+'<span>PartLoop<span class="dot">.</span></span></a><nav class="modes" aria-label="Modes"><a href="#discovery" '+(consumer?'aria-current="true"':'')+'>SecondLife</a><a href="#inventory" '+(lab?'aria-current="true"':'')+'>Recovery Lab</a></nav><a class="prototype" href="gallery.html">Design references '+icon("arrow",13)+'</a></div>'+(tabs.length?'<nav class="tabs" aria-label="Workspace">'+tabs.map(([id,t])=>'<a href="#'+id+'" '+(page===id?'aria-current="page"':'')+'>'+t+'</a>').join("")+'</nav>':'')+'</header>';
}
function heading(kicker,title,copy,action=""){
  return '<div class="page-title"><div><p class="eyebrow">'+kicker+'</p><h1>'+title+'</h1><p class="lead">'+copy+'</p></div>'+action+'</div>';
}
function voice(){
  if(page==="landing")return "";
  const short=["discovery","assessment","components"].includes(page)?[["assessment","Start assessment"],["components","Show parts"]]:[["compatibility","Show evidence"],["optimizer","Explain demo result"]];
  return '<div class="copilot"><button class="voice-launch" data-toggle="voice" aria-expanded="'+state.voice+'">'+icon("help",19)+' Copilot</button>'+
    (state.voice?'<section class="voice-panel" aria-label="PartLoop Copilot"><div class="voice-head"><strong>PartLoop Copilot</strong><button class="icon-btn" data-toggle="voice" aria-label="Close Copilot">'+icon("close",17)+'</button></div><p>Try a shortcut or type a question for this design preview.</p><div class="voice-shortcuts">'+short.map(([id,t])=>link(id,t,"secondary")).join("")+'</div><form id="voice-form"><label class="sr" for="voice-input">Type a question</label><input id="voice-input" placeholder="Ask about this screen"><button class="icon-btn" aria-label="Send question">'+icon("arrow",18)+'</button></form><p role="status">'+esc(state.reply)+'</p></section>':'')+'</div>';
}
const views={landing,discovery,assessment,components,inventory,compatibility,optimizer,report};
function render(keep=false){
  const active=document.activeElement, input=keep&&active?.dataset.input, scroll=window.scrollY;
  const cursor=input&&active.tagName==="INPUT"?active.selectionStart:null;
  document.title=titleFor(page)+" · PartLoop Phase 4";
  app.innerHTML=header()+'<main id="content" tabindex="-1" class="screen screen-'+page+'">'+views[page]()+'</main>'+voice()+'<footer class="footer"><a class="logo" href="#landing">'+icon("loop",18)+'<span>PartLoop<span class="dot">.</span></span></a><span>Design reference · Generated hardware imagery</span><a href="gallery.html">All eight screens '+icon("arrow",14)+'</a></footer>';
  if(input){
    const next=app.querySelector('[data-input="'+input+'"]');
    next?.focus({preventScroll:true});
    if(cursor!==null)next.setSelectionRange(cursor,cursor);
  }
  document.body.classList.toggle("canvas-open",state.fullCanvas);
  if(keep)window.scrollTo(0,scroll);
}
app.addEventListener("click",(event)=>{
  const button=event.target.closest("button");
  const [key,value]=Object.entries(button?.dataset??{})[0]??[];
  if(key==="toggle") state[value]=!state[value];
  else if(key==="action"){
    if(value==="safety"||value==="symptom")state.step=value;
    else if(value==="zoom-in")state.zoom=Math.min(1.5,state.zoom+.15);
    else if(value==="zoom-out")state.zoom=Math.max(.65,state.zoom-.15);
    else if(value==="zoom-reset")state.zoom=1;
    else if(value==="print"){window.print();return;}
    else if(value==="replay"){
      clearTimeout(replayTimer);
      state.playing=true;
      replayTimer=setTimeout(()=>{state.playing=false;document.querySelector(".transfer-list")?.classList.remove("playing");},2000);
    }
  } else if(key&&Object.hasOwn(state,key)){
    state[key]=value;
    if(key==="edge")state.inspector=true;
    if(key==="filter")state.edge=value==="unknown"?"unknown":"keyboard";
    if(key==="strategy")state.playing=false;
  } else return;
  render(true);
  if(value==="safety"||value==="symptom"){
    const question=document.querySelector(".question h1");
    question.tabIndex=-1;question.focus({preventScroll:true});
  } else [...app.querySelectorAll("button")].find(el=>el.dataset[key]===value)?.focus({preventScroll:true});
});
app.addEventListener("input",(event)=>{
  const input=event.target;
  if(input.tagName==="INPUT"&&input.dataset.input){state[input.dataset.input]=input.value;render(true);}
});
app.addEventListener("change",(event)=>{
  const input=event.target;
  if(input.tagName==="SELECT"&&input.dataset.input){state[input.dataset.input]=input.value;render(true);}
});
app.addEventListener("submit",(event)=>{
  if(event.target.id!=="voice-form")return;
  event.preventDefault();
  const command=document.querySelector("#voice-input").value.toLowerCase();
  state.reply=command.includes("budget")?"The synthetic comparison uses ₹400 for both strategies.":command.includes("part")?"Select a part in the explorer to read its purpose and evidence.":"Use a shortcut above to explore this prototype.";
  render(true);
  document.querySelector("#voice-input").focus();
});
window.addEventListener("keydown",(event)=>{
  if(event.key!=="Escape"||(!state.voice&&!state.fullCanvas))return;
  const closed=state.voice?"voice":"fullCanvas";
  state[closed]=false;
  render(true);
  app.querySelector('[data-toggle="'+closed+'"]')?.focus({preventScroll:true});
});
window.addEventListener("hashchange",()=>{
  if(!titleFor(location.hash.slice(1)))return;
  page=getPage();state.voice=false;state.fullCanvas=false;state.playing=false;render();window.scrollTo(0,0);document.querySelector("#content").focus();
});
render();