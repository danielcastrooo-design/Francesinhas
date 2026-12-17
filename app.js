const C=window.CONFIG||{};
const OK=!!C.SUPABASE_URL&&!!C.SUPABASE_ANON_KEY&&!/SEU-PROJETO|A_TUA/.test(C.SUPABASE_URL+C.SUPABASE_ANON_KEY);
let sb=null;
try{if(OK&&window.supabase)sb=window.supabase.createClient(C.SUPABASE_URL,C.SUPABASE_ANON_KEY)}catch(e){}

const KEYS=["Molho","Carne","Queijo","Pão","Custo-benefício"];
const CH=[["all","Geral"],[0,"Molho"],[1,"Carne"],[2,"Queijo"],[3,"Pão"],[4,"Custo-benefício"]];
const S={tab:"top",key:"all",onlyOpen:false,open:null,saved:null,draft:{},houses:[],top:{},mine:{},favs:[],user:null,
 loading:false,err:"",msg:"",em:"",status:"A mostrar casas à volta do centro do Porto."};
let U={lat:41.1496,lon:-8.611};
const ctl=document.getElementById("ctl"),lst=document.getElementById("list");

const esc=s=>String(s==null?"":s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const n1=v=>Number(v).toFixed(1).replace(".",",");
function fd(k){return k<1?(Math.round(k*100)*10)+" m":n1(k)+" km"}

function rows(){
 return S.houses.map(h=>{
  const t=S.top[h.id],x={h:h,t:t||null,n:t?t.n:0,sc:{},d:h.distancia_km,open:h.aberto_agora};
  if(t){const f=v=>(t.n*v+3*3.5)/(t.n+3);x.sc.all=f(t.media);for(let i=0;i<5;i++)x.sc[i]=f(t.r[i])}
  return x;
 });
}
function bar(label,v,hl){return `<div class="br${hl?" hl":""}"><span>${label}</span><i><b style="width:${(v/5*100).toFixed(0)}%"></b></i><em>${n1(v)}</em></div>`}

function radar(list){
 const D=Math.max(2,Math.ceil(Math.max.apply(null,list.map(x=>x.d)))),c=Math.cos(U.lat*Math.PI/180);
 const rg=[1/3,2/3,1].map(f=>`<circle cx="150" cy="150" r="${f*130}" class="rg"/><text x="150" y="${150-f*130-3}" class="rt" text-anchor="middle">${fd(D*f)}</text>`).join("");
 const dots=list.map((x,i)=>{
  const px=(150+(x.h.lon-U.lon)*111*c/D*130).toFixed(1),py=(150-(x.h.lat-U.lat)*111/D*130).toFixed(1);
  return `<circle cx="${px}" cy="${py}" r="9" class="dot${x.open?" on":""}"/><text x="${px}" y="${(Number(py)+3.5).toFixed(1)}" class="dn">${i+1}</text>`;
 }).join("");
 return `<div class="rad"><svg viewBox="0 0 300 300" role="img" aria-label="Mapa esquemático das casas à tua volta">${rg}<circle cx="150" cy="150" r="5" class="me"/><text x="150" y="168" class="rt" text-anchor="middle">Tu</text>${dots}</svg></div>`;
}

function card(x,pos,key){
 const h=x.h,o=S.open===h.id,fav=S.favs.indexOf(h.id)>-1,mine=S.mine[h.id],dr=S.draft[h.id]||mine||[4,4,4,4,4];
 const sc=x.n?`<span class="sc">${n1(x.sc[key])}</span>`:(h.nota_google!=null?`<span class="sc g">★ ${n1(h.nota_google)}</span>`:"");
 let d="";
 if(o){
  d=`<div class="dt"><p class="mt">${esc(h.morada||"")}</p>`
  +(x.t?KEYS.map((k,i)=>bar(k,x.t.r[i],key===i)).join("")+`<p class="mt">${x.n} ${x.n===1?"avaliação":"avaliações"} da comunidade.</p>`:`<p class="mt">Ainda sem avaliações da comunidade. Dá tu a primeira nota.</p>`)
  +(h.nota_google!=null?`<p class="mt">Google Maps: ${n1(h.nota_google)} estrelas em ${Number(h.avaliacoes_google||0).toLocaleString("pt-PT")} avaliações.${h.preco>=1?" Preço "+"€".repeat(h.preco)+".":""}</p>`:"")
  +(h.horario_texto?`<p class="mt">${h.horario_texto.map(esc).join("<br>")}</p>`:"");
  if(S.user){
   d+=`<div class="rate"><h3>${mine?"A tua avaliação":"Avalia esta francesinha"}</h3>`
   +KEYS.map((k,i)=>`<label>${k}<input type="range" min="1" max="5" step="0.5" value="${dr[i]}" data-id="${esc(h.id)}" data-i="${i}"><output>${n1(dr[i])}</output></label>`).join("")
   +`<div class="row"><button class="btn" data-act="rate" data-id="${esc(h.id)}">Guardar avaliação</button><button class="chip" data-act="fav" data-id="${esc(h.id)}" aria-pressed="${fav}">${fav?"♥ Favorita":"♡ Favorita"}</button></div>`
   +(S.saved===h.id?`<p class="ok">Avaliação guardada. O Top foi atualizado.</p>`:"")+`</div>`;
  }else{
   d+=`<div class="rate"><p class="mt">Entra na tua conta para avaliar e guardar favoritas.</p><div class="row"><button class="btn" data-act="goacc">Entrar</button></div></div>`;
  }
  if(S.err)d+=`<p class="er">${esc(S.err)}</p>`;
  d+=`</div>`;
 }
 const st=x.open===true?`<span class="op">Aberto</span>`:(x.open===false?`<span class="cl">Fechado</span>`:"");
 return `<article class="card${o?" open":""}"><button class="head" data-act="toggle" data-id="${esc(h.id)}" aria-expanded="${o}"><span class="pos">${pos}</span><span class="nm"><strong>${esc(h.nome)}</strong><small><span>${fd(x.d)}</span>${st}${fav?"<span>♥ Favorita</span>":""}</small></span>${sc}</button>${d}</article>`;
}

function accountHtml(){
 if(!OK)return `<p class="er">Falta configurar o Supabase no ficheiro config.js.</p>`;
 if(S.user)return `<div class="card"><div class="dt" style="padding-top:12px"><p>Sessão iniciada como <strong>${esc(S.user.email)}</strong>.</p><p class="mt">O teu nome público é automático e o teu email nunca aparece aos outros.</p><div class="row"><button class="btn" data-act="out">Sair</button></div></div></div>`;
 return `<div class="card"><div class="dt" style="padding-top:12px"><h3>Entrar ou criar conta</h3><input class="fld" id="em" type="email" autocomplete="email" placeholder="Email" value="${esc(S.em)}"><input class="fld" id="pw" type="password" autocomplete="current-password" placeholder="Palavra-passe (mínimo 6 caracteres)"><div class="row"><button class="btn" data-act="in">Entrar</button><button class="chip" data-act="up">Criar conta</button></div>${S.msg?`<p class="mt">${esc(S.msg)}</p>`:""}</div></div>`;
}

function render(){
 document.querySelectorAll(".tabs button").forEach(b=>b.setAttribute("aria-selected",String(b.dataset.t===S.tab)));
 if(S.tab==="acc"){ctl.innerHTML="";lst.innerHTML=accountHtml();return}
 const e=rows(),warn=OK?"":`<p class="er">Falta configurar o Supabase no ficheiro config.js.</p>`;
 if(S.tab==="top"){
  const key=S.key;
  const a=e.filter(x=>x.n).sort((p,q)=>q.sc[key]-p.sc[key]);
  const b=e.filter(x=>!x.n).sort((p,q)=>(q.h.nota_google||0)-(p.h.nota_google||0)||(q.h.avaliacoes_google||0)-(p.h.avaliacoes_google||0));
  ctl.innerHTML=warn+`<div class="chips">`+CH.map(c=>`<button class="chip" data-act="key" data-k="${c[0]}" aria-pressed="${String(c[0])===String(S.key)}">${c[1]}</button>`).join("")+`</div>`;
  lst.innerHTML=S.loading?`<p class="st">A carregar casas…</p>`:(e.length?a.map((x,i)=>card(x,i+1,key)).join("")
   +`<p class="sep">${a.length?"Ainda sem avaliações da comunidade, ordenadas pela nota do Google Maps.":"Ainda ninguém avaliou nesta zona. As casas abaixo estão ordenadas pela nota do Google Maps."}</p>`
   +b.map((x,i)=>card(x,a.length+i+1,key)).join(""):`<p class="empty">${esc(S.status)}</p>`);
 }else{
  const list=e.filter(x=>!S.onlyOpen||x.open===true).sort((p,q)=>p.d-q.d);
  const near=e.length?Math.min.apply(null,e.map(x=>x.d)):0,far=near>50;
  ctl.innerHTML=warn+`<div class="chips"><button class="chip" data-act="loc">Usar a minha localização</button><button class="chip" data-act="open" aria-pressed="${S.onlyOpen}">Aberto agora</button></div><p class="st">${esc(S.status)}${far?` A casa mais próxima fica a ${fd(near)}.`:""}</p>`+(list.length&&!far?radar(list):"");
  lst.innerHTML=S.loading?`<p class="st">A carregar casas…</p>`:(list.length?list.map((x,i)=>card(x,i+1,"all")).join(""):`<p class="empty">Nenhuma casa para mostrar. Desativa o filtro Aberto agora ou tenta outra localização.</p>`);
 }
}

async function userData(){
 S.top={};S.mine={};S.favs=[];
 const ids=S.houses.map(h=>h.id);
 if(!sb||!ids.length)return;
 const t=await sb.from("top_casas").select("*").in("casa_id",ids);
 if(t.error){S.err="Não consegui ler as avaliações: "+t.error.message}
 else t.data.forEach(r=>{S.top[r.casa_id]={n:r.n,media:+r.media,r:[+r.molho,+r.carne,+r.queijo,+r.pao,+r.custo_beneficio]}});
 if(S.user){
  const a=await sb.from("avaliacoes").select("casa_id,molho,carne,queijo,pao,custo_beneficio").eq("utilizador_id",S.user.id).in("casa_id",ids);
  if(!a.error)a.data.forEach(r=>{S.mine[r.casa_id]=[+r.molho,+r.carne,+r.queijo,+r.pao,+r.custo_beneficio]});
  const f=await sb.from("favoritas").select("casa_id").eq("utilizador_id",S.user.id).in("casa_id",ids);
  if(!f.error)S.favs=f.data.map(r=>r.casa_id);
 }
}

async function loadHouses(){
 if(!OK){render();return}
 S.loading=true;S.err="";render();
 try{
  const r=await fetch(`${C.SUPABASE_URL}/functions/v1/casas?lat=${U.lat}&lon=${U.lon}&raio=8000`,{headers:{apikey:C.SUPABASE_ANON_KEY,Authorization:"Bearer "+C.SUPABASE_ANON_KEY}});
  if(!r.ok)throw new Error("estado "+r.status);
  const d=await r.json();
  S.houses=d.casas||[];
  await userData();
 }catch(e){S.houses=[];S.status="Não consegui carregar as casas ("+e.message+"). Verifica a ligação e a função no Supabase."}
 S.loading=false;render();
}

function locate(){
 if(!navigator.geolocation){S.status="A localização não está disponível neste navegador.";render();return}
 S.status="A procurar a tua localização…";render();
 try{
  navigator.geolocation.getCurrentPosition(
   p=>{U={lat:p.coords.latitude,lon:p.coords.longitude};S.status="Localização obtida. Casas à tua volta.";loadHouses()},
   ()=>{S.status="Não consegui obter a localização (permissão negada ou indisponível). Mantém-se o centro do Porto.";render()},
   {timeout:10000});
 }catch(e){S.status="Não consegui obter a localização.";render()}
}

async function ensureCasa(id){return sb.from("casas").upsert({id:id},{onConflict:"id",ignoreDuplicates:true})}

async function rate(id){
 S.err="";const v=S.draft[id]||S.mine[id]||[4,4,4,4,4];
 const a=await ensureCasa(id);
 if(a.error){S.err="Não consegui guardar: "+a.error.message;render();return}
 const b=await sb.from("avaliacoes").upsert({casa_id:id,utilizador_id:S.user.id,molho:v[0],carne:v[1],queijo:v[2],pao:v[3],custo_beneficio:v[4]},{onConflict:"casa_id,utilizador_id"});
 if(b.error){S.err="Não consegui guardar: "+b.error.message;render();return}
 delete S.draft[id];S.saved=id;await userData();render();
}

async function toggleFav(id){
 S.err="";const has=S.favs.indexOf(id)>-1;let r;
 if(has)r=await sb.from("favoritas").delete().eq("utilizador_id",S.user.id).eq("casa_id",id);
 else{const a=await ensureCasa(id);r=a.error?a:await sb.from("favoritas").insert({utilizador_id:S.user.id,casa_id:id})}
 if(r.error){S.err="Não consegui atualizar as favoritas: "+r.error.message;render();return}
 S.favs=has?S.favs.filter(x=>x!==id):S.favs.concat(id);render();
}

async function auth(kind){
 if(!sb)return;
 const em=document.getElementById("em"),pw=document.getElementById("pw");
 const email=em?em.value.trim():"",pass=pw?pw.value:"";
 S.em=email;
 if(!email||pass.length<6){S.msg="Indica o email e uma palavra-passe com pelo menos 6 caracteres.";render();return}
 S.msg="A processar…";render();
 const r=kind==="up"?await sb.auth.signUp({email:email,password:pass}):await sb.auth.signInWithPassword({email:email,password:pass});
 if(r.error){S.msg="Não foi possível concluir: "+r.error.message}
 else if(kind==="up"&&!r.data.session){S.msg="Conta criada. Confirma o email que enviámos e depois entra."}
 else{S.msg="";S.tab="top"}
 render();
}

document.addEventListener("click",ev=>{
 const b=ev.target.closest("[data-act]");if(!b)return;
 const a=b.dataset.act,id=b.dataset.id;
 if(a==="tab"){S.tab=b.dataset.t;S.open=null;S.saved=null;S.err="";render()}
 else if(a==="key"){S.key=b.dataset.k==="all"?"all":Number(b.dataset.k);render()}
 else if(a==="open"){S.onlyOpen=!S.onlyOpen;render()}
 else if(a==="loc"){locate()}
 else if(a==="toggle"){S.open=S.open===id?null:id;S.saved=null;S.err="";render()}
 else if(a==="fav"){toggleFav(id)}
 else if(a==="rate"){rate(id)}
 else if(a==="goacc"){S.tab="acc";render()}
 else if(a==="in"){auth("in")}
 else if(a==="up"){auth("up")}
 else if(a==="out"){sb.auth.signOut()}
});
document.addEventListener("input",ev=>{
 const t=ev.target;if(!t.matches||!t.matches('input[type="range"]'))return;
 const id=t.dataset.id,i=Number(t.dataset.i);
 const d=S.draft[id]||(S.draft[id]=(S.mine[id]||[4,4,4,4,4]).slice());
 d[i]=parseFloat(t.value);t.nextElementSibling.textContent=n1(d[i]);
});

if(sb){
 sb.auth.onAuthStateChange((ev,ses)=>{
  S.user=ses?ses.user:null;
  setTimeout(async()=>{await userData();render()},0);
 });
}
if("serviceWorker" in navigator)window.addEventListener("load",()=>{navigator.serviceWorker.register("sw.js").catch(()=>{})});
loadHouses();
