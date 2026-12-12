const $=id=>document.getElementById(id);
const norm=s=>(s||"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase();
const esc=s=>s.replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
let DATA=[];
// Bezpečný formátovač: nejdřív vše escapuje, pak povolí jen **tučně**, seznamy a rámečky.
function md(t){
  let out="",inList=false;
  for(const raw of t.split("\n")){
    const ln=esc(raw).replace(/\*\*(.+?)\*\*/g,"<strong>$1</strong>");
    const li=ln.startsWith("- ");
    if(inList&&!li){out+="</ul>";inList=false}
    if(li){if(!inList){out+='<ul class="l">';inList=true}out+="<li>"+ln.slice(2)+"</li>"}
    else if(ln.startsWith("!! "))out+='<p class="box warn">'+ln.slice(3)+"</p>";
    else if(ln.startsWith("XX "))out+='<p class="box bad">'+ln.slice(3)+"</p>";
    else if(ln.startsWith("TIP "))out+='<p class="box tip">'+ln.slice(4)+"</p>";
    else if(ln.trim())out+="<p>"+ln+"</p>";
  }
  return out+(inList?"</ul>":"");
}
function renderGrid(q=""){
  const n=norm(q),g=$("grid");g.textContent="";let c=0;
  for(const s of DATA){
    const hay=norm(s.title+" "+s.desc+" "+s.topics.map(t=>t.name+" "+t.steps.map(x=>x.title+" "+x.text).join(" ")).join(" "));
    if(n&&!hay.includes(n))continue;c++;
    const li=document.createElement("li"),b=document.createElement("button"),sm=document.createElement("small");
    b.textContent=s.title;sm.textContent=s.desc;b.append(sm);
    b.onclick=()=>{location.hash=s.id};li.append(b);g.append(li);
  }
  $("empty").hidden=c>0;
}
function show(){
  const s=DATA.find(x=>x.id===location.hash.slice(1));
  $("v-list").hidden=!!s;$("v-guide").hidden=!s;
  if(!s)return;
  $("gt").textContent=s.title;const b=$("gb");b.textContent="";
  s.topics.forEach((t,i)=>{
    const d=document.createElement("details"),sm=document.createElement("summary"),w=document.createElement("div");
    d.open=i===0;sm.textContent=t.name;d.append(sm);
    for(const st of t.steps){
      const h=document.createElement("h3"),p=document.createElement("div");
      h.textContent=st.title;p.innerHTML=md(st.text);w.append(h,p);
      for(const src of st.images||[]){if(!/^[A-Za-z0-9_-][\w.\-]*\.(png|jpe?g|webp)$/.test(src))continue;
        const im=document.createElement("img");im.src=src;im.loading="lazy";im.alt=st.title;w.append(im)}
    }
    d.append(w);b.append(d);
  });
  window.scrollTo(0,0);
}
async function load(){
  try{const r=await fetch("guides.json",{cache:"no-cache"});DATA=await r.json();
    localStorage.setItem("guid_cache",JSON.stringify(DATA))}
  catch{try{DATA=JSON.parse(localStorage.getItem("guid_cache")||"[]")}catch{DATA=[]}}
  renderGrid();show();
}
$("q").oninput=e=>renderGrid(e.target.value);
$("back").onclick=()=>{location.hash=""};
addEventListener("hashchange",show);
// Hlášení: fronta v zařízení, odeslání do Firestore přes REST.
const getQ=()=>{try{return JSON.parse(localStorage.getItem("guid_q")||"[]")}catch{return []}};
const setQ=q=>localStorage.setItem("guid_q",JSON.stringify(q.slice(-20)));
let busy=false;
async function flush(){
  const c=window.GUID_FB;if(busy||!c.projectId||!navigator.onLine)return;busy=true;
  try{for(const r of getQ()){
    try{const res=await fetch(`https://firestore.googleapis.com/v1/projects/${c.projectId}/databases/(default)/documents/reports?key=${c.apiKey}`,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({fields:{name:{stringValue:r.name},message:{stringValue:r.message},ts:{integerValue:String(r.ts)}}})});
      if(res.ok)setQ(getQ().filter(x=>x.ts!==r.ts))}catch{break}
  }}finally{busy=false}
}
$("rf").onsubmit=e=>{
  e.preventDefault();const s=$("rs"),m=$("rm").value.trim();
  if($("rh").value)return;
  if(!m){s.textContent="Napiš prosím zprávu.";return}
  if(Date.now()-(+localStorage.getItem("guid_last")||0)<60000){s.textContent="Další námět můžeš poslat za chvíli.";return}
  const q=getQ();q.push({name:$("rn").value.trim().slice(0,40),message:m.slice(0,800),ts:Date.now()});setQ(q);localStorage.setItem("guid_last",Date.now());
  $("rm").value="";
  s.textContent=window.GUID_FB.projectId&&navigator.onLine?"Námět odeslán, díky.":"Námět je uložený a odešle se, až budeš online.";
  flush();
};
const net=()=>{$("net").textContent=navigator.onLine?"online":"offline";if(navigator.onLine)flush()};
addEventListener("online",net);addEventListener("offline",net);net();
if("serviceWorker"in navigator)navigator.serviceWorker.register("sw.js");
load();
