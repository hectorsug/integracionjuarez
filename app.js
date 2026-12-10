{
const ADMIN=document.body.dataset.mode==="admin";
const CUOTA={lider:155,team:35};
const PRESUPUESTO_COMIDA=660;
const TRAGOS=[["Trago (por elegir)",39],["Chilcano",34],["Bloody Mary",35],["Tamarindo Tónic",35],["Paloma",38],["Shot Don Julio",38],["Carajillo",38],["Sublime Colada",38],["Cuba Libre",39],["Moscow Mule",39],["Batanga",39],["Vodka Tónic",39],["Vodka Soda",39],["Screwdriver",39],["Sevilla Tónic",39],["Margarita clásica",39],["Margarita al Pastor",39],["Royal Rita",39],["Jamaizcal",39],["Dulce Frida",39],["Paloma Punch",39],["Whisky JW Black",39],["Gintonic",40],["Royal Tonic",40],["Fernet con Coca Cola",40],["Marg. Maracumango",40],["Negroni DF",40],["Mayinka",40],["Paloma al Vermouth",40]];
const BEB=[["Corona",19],["Agua",10],["Gaseosa",10]];
const PRICE=Object.fromEntries([...TRAGOS,...BEB]);
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const soles=n=>"S/ "+n.toLocaleString("es-PE",{minimumFractionDigits:0,maximumFractionDigits:2});
const slotsFor=o=>o==="A"?[{k:"beb",t:"Corona",s:"pend"},{k:"trago",t:"Trago (por elegir)",s:"pend"}]:o==="B"?[0,1,2].map(()=>({k:"beb",t:"Corona",s:"pend"})):o==="C"?[0,1,2].map(()=>({k:"beb",t:"Agua",s:"pend"})):[];
const isDone=s=>s.s==="pedido"||s.s==="entregado";
let people=[],food=[],loaded=false,tab="bebidas",filter="todos",q="",meId="",pending=0;
const $=id=>document.getElementById(id);
try{meId=localStorage.getItem("me")||""}catch(_){}

// ---------- clave de admin (viene en el link: admin.html#k=CLAVE) ----------
let KEY="";
if(ADMIN){
  const m=location.hash.match(/k=([^&]+)/);
  if(m){KEY=decodeURIComponent(m[1]);try{localStorage.setItem("adminKey",KEY)}catch(_){}history.replaceState(null,"",location.pathname);}
  else{try{KEY=localStorage.getItem("adminKey")||""}catch(_){}}
}
async function api(path,body){
  const r=await fetch("/api/"+path,{method:body?"POST":"GET",headers:{"content-type":"application/json",...(KEY?{"x-admin-key":KEY}:{})},body:body?JSON.stringify(body):undefined,cache:"no-store"});
  const j=await r.json().catch(()=>({}));
  if(!r.ok) throw Object.assign(new Error(j.error||"Error"),{status:r.status});
  return j;
}
function showMsg(t){const m=$("msg");m.textContent=t;m.hidden=!t;}
async function refresh(){
  if(pending) return;
  try{
    const st=await api("state");
    if(pending) return;
    people=Object.entries(st.people||{}).map(([id,p])=>({id,...p}));
    food=Object.entries(st.food||{}).map(([id,f])=>({id,...f}));
    loaded=true;showMsg("");render();
  }catch(e){if(!loaded)showMsg("No se pudo cargar la lista. Revisa tu conexión.");}
}
async function send(path,body){
  pending++;
  try{await api(path,body);}catch(e){showMsg(e.message==="Error"?"No se pudo guardar. Intenta de nuevo.":e.message);setTimeout(()=>showMsg(""),3500);}
  finally{pending--;if(!pending)refresh();}
}
function patch(p,data){Object.assign(p,data);render();send("admin/person",{id:p.id,patch:data});}
function patchFood(f,n){f.ordered=n;render();send("admin/food",{id:f.id,ordered:n});}

const groupName=p=>p.role==="lider"?"Líderes":(p.group>6?"Otros":"Equipo "+p.group);
function groups(list){const g=new Map();list.forEach(p=>{const k=groupName(p);if(!g.has(k))g.set(k,[]);g.get(k).push(p);});return [...g.entries()];}
const sorted=()=>[...people].sort((a,b)=>(a.order??999)-(b.order??999)||a.name.localeCompare(b.name));
const byId=id=>people.find(p=>p.id===id);
const payTag=p=>`<span class="tag ${p.paid?"paid":"pend"}">${p.paid?"Pagado":"Pendiente"}</span>`;
function optTag(p){
  if(!p.option) return `<select class="optsel" data-opt="${esc(p.id)}" aria-label="Elegir opción"><option value="">Sin opción</option><option>A</option><option>B</option><option>C</option></select>`;
  return `<span class="tag t${esc(p.option)}">Opción ${esc(p.option)}</span>`;
}
function slotHtml(p,i,s){
  const opts=(s.k==="trago"?TRAGOS:BEB).map(([n])=>`<option${n===s.t?" selected":""}>${esc(n)}</option>`).join("");
  const d=isDone(s);
  return `<div class="slot${d?" done":""}"><select data-lab="${esc(p.id)}:${i}" aria-label="Bebida">${opts}</select><button data-slot="${esc(p.id)}:${i}" aria-pressed="${d}">${d?"Pedido ✓":"Por pedir"}</button></div>`;
}

// ---------- vista pública: Mi pedido ----------
function renderYo(){
  const me=meId&&byId(meId);
  if(!me||me.attending===false){
    const ql=q.trim().toLowerCase();
    const list=sorted().filter(p=>p.attending!==false&&(!ql||p.name.toLowerCase().includes(ql)));
    $("yo").innerHTML=`<div class="me"><div class="big">¿Quién eres?</div><p class="hint">Busca tu nombre para ver y elegir tus bebidas.</p><div class="bar"><input id="q" type="search" placeholder="Tu nombre" value="${esc(q)}" autocomplete="off"></div><div class="pick">${list.map(p=>`<button data-me="${esc(p.id)}"><span>${esc(p.name)}</span>${p.option?`<span class="tag t${esc(p.option)}">Opción ${esc(p.option)}</span>`:""}</button>`).join("")||`<p class="hint">No encontramos ese nombre.</p>`}</div></div>`;
    return;
  }
  const sl=me.slots||[];const done=sl.filter(isDone).length;
  let h=`<div class="me"><div class="row"><div class="big" style="margin-right:auto">Hola, ${esc(me.name.split(" ")[0])}</div><button class="linkb" data-me="">No soy yo</button></div>`;
  h+=`<div class="row" style="margin-top:8px">${me.option?`<span class="tag t${esc(me.option)}">Opción ${esc(me.option)}</span>`:""}<span class="tag ${me.paid?"paid":"pend"}">Cuota ${me.paid?"pagada":"pendiente"}</span></div>`;
  if(!me.paid) h+=`<p class="hint">Si aún no pagas tu cuota, hazlo por Plin al 943410800.</p>`;
  if(!me.option){
    h+=`<p style="font-weight:700;margin:16px 0 0">Elige tu opción</p><div class="optbtns"><button data-myopt="A">A<span>1 chela (o agua / gaseosa) + 1 trago</span></button><button data-myopt="B">B<span>3 chelas</span></button><button data-myopt="C">C<span>3 aguas o gaseosas</span></button></div>`;
  }else{
    h+=`<div class="count"><b>${done}</b><span>de ${sl.length} bebidas pedidas</span></div>`;
    h+=`<div class="mine">${sl.map((s,i)=>{const d=isDone(s);const opts=(s.k==="trago"?TRAGOS:BEB).map(([n])=>`<option${n===s.t?" selected":""}>${esc(n)}</option>`).join("");return `<div class="slot${d?" done":""}">${d?`<span class="lock">${esc(s.t)}</span>`:`<select data-mylab="${i}" aria-label="Elige tu bebida">${opts}</select>`}<span class="st">${d?"Pedido ✓":"Por pedir"}</span></div>`;}).join("")}</div>`;
    h+=`<p class="hint">Elige tu trago y los líderes lo pedirán al mozo. Cuando lo pidan, aquí verás "Pedido ✓".</p>`;
  }
  h+=`</div><p class="hint" style="margin-top:14px">Los piqueos van por nuestra cuenta para los que llegaron temprano.</p>`;
  $("yo").innerHTML=h;
}

// ---------- vistas de admin ----------
function renderBebidas(){
  const ql=q.trim().toLowerCase();
  let list=sorted().filter(p=>p.attending!==false);
  if(ql) list=list.filter(p=>p.name.toLowerCase().includes(ql));
  if(filter==="porpedir") list=list.filter(p=>(p.slots||[]).some(s=>!isDone(s)));
  if(filter==="pendiente") list=list.filter(p=>!p.paid);
  if(filter==="sinopcion") list=list.filter(p=>!p.option);
  const F=[["todos","Todos"],["porpedir","Por pedir"],["pendiente","Pago pendiente"],["sinopcion","Sin opción"]];
  const all=[];people.filter(p=>p.attending!==false).forEach(p=>(p.slots||[]).forEach(s=>all.push(s)));
  const done=all.filter(isDone).length;
  let h=`<div class="bar"><input id="q" type="search" placeholder="Buscar persona" value="${esc(q)}" autocomplete="off"><div class="chips">${F.map(([k,l])=>`<button class="chip" data-f="${k}" aria-pressed="${filter===k}">${l}</button>`).join("")}</div></div>`;
  h+=`<p class="hint">Elige el trago en cada persona y toca <b>Por pedir</b> cuando ya lo pediste al mozo. ${done} de ${all.length} bebidas pedidas.</p>`;
  if(!list.length) h+=`<div class="state">No hay personas con este filtro.</div>`;
  for(const [g,ps] of groups(list)){
    h+=`<h2><span>${esc(g)}</span><span>${ps.length}</span></h2>`;
    h+=ps.map(p=>`<div class="card"><div class="row"><span class="nm">${esc(p.name)}</span>${optTag(p)}${payTag(p)}</div>${p.option?`<div class="slots">${(p.slots||[]).map((s,i)=>slotHtml(p,i,s)).join("")}</div>`:`<p class="hint">Elige su opción para ver sus bebidas.</p>`}</div>`).join("");
  }
  $("bebidas").innerHTML=h;
}
function renderComida(){
  const items=[...food].sort((a,b)=>(a.order??99)-(b.order??99));
  const totalPlan=items.reduce((a,f)=>a+f.price*f.qty,0);
  const pedido=items.reduce((a,f)=>a+f.price*Math.min(f.ordered||0,f.qty),0);
  const platos=items.reduce((a,f)=>a+f.qty,0),hechos=items.reduce((a,f)=>a+Math.min(f.ordered||0,f.qty),0);
  let h=`<div class="figs"><div class="fig red"><span>Pedido hasta ahora</span><b>${soles(pedido)}</b></div><div class="fig"><span>Plan de comida</span><b>${soles(totalPlan)}</b></div><div class="fig"><span>Cuota RIMAC</span><b>${soles(PRESUPUESTO_COMIDA)}</b></div></div>`;
  h+=`<p class="hint">${hechos} de ${platos} platos pedidos. Usa + cada vez que pidas un plato al mozo. Pide la comida en una cuenta aparte para la factura de RIMAC.</p>`;
  h+=`<h2><span>Platos</span><span>Pedidos</span></h2>`;
  h+=items.map(f=>{const o=Math.min(f.ordered||0,f.qty);return `<div class="card dish"><div><div class="nm">${esc(f.name)}</div><div class="pr">${soles(f.price)} c/u · ${f.qty} en el plan</div></div><div class="step"><button data-fd="${esc(f.id)}:-1" aria-label="Quitar uno" ${o>0?"":"disabled"}>−</button><b>${o} / ${f.qty}</b><button data-fd="${esc(f.id)}:1" aria-label="Pedir uno" ${o<f.qty?"":"disabled"}>+</button></div><div class="dots">${Array.from({length:f.qty},(_,i)=>`<i class="${i<o?"on":""}"></i>`).join("")}</div></div>`;}).join("");
  const left=PRESUPUESTO_COMIDA-totalPlan;
  h+=`<p class="hint">${left>=0?`Quedan ${soles(left)} de margen en la cuota RIMAC.`:`El plan pasa la cuota RIMAC por ${soles(-left)}.`}</p>`;
  $("comida").innerHTML=h;
}
function seg(label,attr,id,a,b,valA,clsA,clsB){
  return `<span class="seg"><span class="l">${label}</span><span class="opts"><button data-${attr}="${esc(id)}:1" class="${valA?"on "+clsA:""}" aria-pressed="${valA}">${a}</button><button data-${attr}="${esc(id)}:0" class="${!valA?"on "+clsB:""}" aria-pressed="${!valA}">${b}</button></span></span>`;
}
function renderPagos(){
  let h=`<div class="bar"><input id="q" type="search" placeholder="Buscar persona" value="${esc(q)}" autocomplete="off"></div>`;
  const ql=q.trim().toLowerCase();
  const list=sorted().filter(p=>!ql||p.name.toLowerCase().includes(ql));
  for(const [g,ps] of groups(list)){
    const paid=ps.filter(p=>p.paid&&p.attending!==false).length,att=ps.filter(p=>p.attending!==false).length;
    h+=`<h2><span>${esc(g)}</span><span>${paid} de ${att} pagados</span></h2>`;
    h+=ps.map(p=>`<div class="card${p.attending===false?" off":""}"><div class="row"><span class="nm">${esc(p.name)}</span><span class="amt">${soles(CUOTA[p.role])}</span></div><div class="ctl">${seg("Pago","pay",p.id,"Pagado","Pendiente",!!p.paid,"g","w")}${seg("¿Asiste?","att",p.id,"Sí","No",p.attending!==false,"g","k")}</div></div>`).join("");
  }
  h+=`<h2><span>Agregar persona</span></h2><form class="add" id="addF"><input id="newName" placeholder="Nombre y inicial" required maxlength="40"><select id="newRole"><option value="team">Team member</option><option value="lider">Líder</option></select><button class="btn">Agregar</button></form>`;
  $("pagos").innerHTML=h;
}
function renderResumen(){
  const att=people.filter(p=>p.attending!==false);
  const esperado=att.reduce((a,p)=>a+CUOTA[p.role],0);
  const cobrado=att.filter(p=>p.paid).reduce((a,p)=>a+CUOTA[p.role],0);
  const pend=esperado-cobrado;
  const pct=esperado?Math.round(cobrado/esperado*100):0;
  let gasto=0,cons={},previsto=0;
  att.forEach(p=>(p.slots||[]).forEach(s=>{previsto+=PRICE[s.t]||0;if(isDone(s)){gasto+=PRICE[s.t]||0;cons[s.t]=(cons[s.t]||0)+1;}}));
  let h=`<div class="figs"><div class="fig red"><span>Recaudado</span><b>${soles(cobrado)}</b></div><div class="fig"><span>Esperado</span><b>${soles(esperado)}</b></div><div class="fig"><span>Por cobrar</span><b>${soles(pend)}</b></div></div><div class="meter" aria-label="${pct}% cobrado"><i style="width:${pct}%"></i></div><p class="hint">${pct}% cobrado · ${att.filter(p=>p.paid).length} de ${att.length} personas pagaron</p>`;
  const unpaid=sorted().filter(p=>p.attending!==false&&!p.paid);
  h+=`<h2><span>Pagos pendientes</span><span>${unpaid.length}</span></h2>`;
  h+=unpaid.length?`<div class="scroll"><table><thead><tr><th>Persona</th><th>Grupo</th><th class="n">Monto</th></tr></thead><tbody>${unpaid.map(p=>`<tr><td>${esc(p.name)}</td><td>${esc(groupName(p))}</td><td class="n">${soles(CUOTA[p.role])}</td></tr>`).join("")}<tr><td><b>Total</b></td><td></td><td class="n"><b>${soles(pend)}</b></td></tr></tbody></table></div>`:`<p class="hint">Todos pagaron.</p>`;
  const rows=Object.entries(cons).sort((a,b)=>b[1]-a[1]);
  h+=`<h2><span>Bebidas pedidas</span><span>${soles(gasto)}</span></h2>`;
  h+=rows.length?`<div class="scroll"><table><thead><tr><th>Bebida</th><th class="n">Cant.</th><th class="n">Precio</th><th class="n">Subtotal</th></tr></thead><tbody>${rows.map(([t,n])=>`<tr><td>${esc(t)}</td><td class="n">${n}</td><td class="n">${soles(PRICE[t]||0)}</td><td class="n">${soles(n*(PRICE[t]||0))}</td></tr>`).join("")}</tbody></table></div>`:`<p class="hint">Aún no se ha pedido nada.</p>`;
  h+=`<div class="figs"><div class="fig"><span>Gastado en bebidas</span><b>${soles(gasto)}</b></div><div class="fig"><span>Si todos piden todo</span><b>${soles(previsto)}</b></div><div class="fig ${cobrado-previsto<0?"red":""}"><span>Recaudado − previsto</span><b>${soles(cobrado-previsto)}</b></div></div><p class="hint">Precios de la carta; un trago sin elegir se calcula a S/ 39. La comida va aparte, con la cuota RIMAC.</p>`;
  const o={A:0,B:0,C:0,"":0};att.forEach(p=>o[p.option||""]++);
  h+=`<h2><span>Opciones elegidas</span></h2><div class="scroll"><table><tbody><tr><td>Opción A · chela + trago</td><td class="n">${o.A}</td></tr><tr><td>Opción B · 3 chelas</td><td class="n">${o.B}</td></tr><tr><td>Opción C · 3 aguas o gaseosas</td><td class="n">${o.C}</td></tr><tr><td>Sin opción</td><td class="n">${o[""]}</td></tr></tbody></table></div>`;
  $("resumen").innerHTML=h;
}
function render(){
  if(!loaded) return;
  const active=document.activeElement&&document.activeElement.id==="q";const pos=active?document.activeElement.selectionStart:null;
  // no redibujar mientras alguien tiene un menú abierto
  if(document.activeElement&&document.activeElement.tagName==="SELECT") return;
  if(!ADMIN){ $("yo").hidden=false; renderYo(); }
  else{
    const att=people.filter(p=>p.attending!==false);
    $("hdrCash").textContent=soles(att.filter(p=>p.paid).reduce((a,p)=>a+CUOTA[p.role],0));
    for(const t of ["bebidas","comida","pagos","resumen"]) $(t).hidden=t!==tab;
    ({bebidas:renderBebidas,comida:renderComida,pagos:renderPagos,resumen:renderResumen})[tab]();
  }
  if(active){const i=$("q");if(i){i.focus();try{i.setSelectionRange(pos,pos)}catch(e){}}}
}

document.addEventListener("click",e=>{
  const t=e.target.closest("button");if(!t)return;
  if(t.dataset.me!==undefined){meId=t.dataset.me;q="";try{localStorage.setItem("me",meId)}catch(_){}render();window.scrollTo(0,0);return;}
  if(t.dataset.myopt){const p=byId(meId);if(p&&!p.option){p.option=t.dataset.myopt;p.slots=slotsFor(p.option);render();send("choose",{id:p.id,option:p.option});}return;}
  if(!ADMIN) return;
  if(t.dataset.tab){tab=t.dataset.tab;document.querySelectorAll("nav button").forEach(b=>b.setAttribute("aria-selected",b===t));try{localStorage.setItem("tab",tab)}catch(_){}render();window.scrollTo(0,0);return;}
  if(t.dataset.f){filter=t.dataset.f;render();return;}
  if(t.dataset.slot){const [id,i]=t.dataset.slot.split(":");const p=byId(id);if(!p)return;const sl=p.slots.map(s=>({...s}));sl[+i].s=isDone(sl[+i])?"pend":"pedido";patch(p,{slots:sl});return;}
  if(t.dataset.pay){const [id,v]=t.dataset.pay.split(":");const p=byId(id);if(p&&p.paid!==(v==="1"))patch(p,{paid:v==="1"});return;}
  if(t.dataset.att){const [id,v]=t.dataset.att.split(":");const p=byId(id);const now=p&&p.attending!==false;if(p&&now!==(v==="1"))patch(p,{attending:v==="1"});return;}
  if(t.dataset.fd){const [id,d]=t.dataset.fd.split(":");const f=food.find(x=>x.id===id);if(!f)return;const n=Math.max(0,Math.min(f.qty,(f.ordered||0)+(+d)));if(n!==(f.ordered||0))patchFood(f,n);return;}
});
document.addEventListener("change",e=>{
  const t=e.target;
  if(t.dataset.mylab!==undefined){const p=byId(meId);if(!p)return;const i=+t.dataset.mylab;p.slots[i].t=t.value;t.blur();send("choose",{id:p.id,slot:i,t:t.value});return;}
  if(!ADMIN) return;
  if(t.dataset.lab){const [id,i]=t.dataset.lab.split(":");const p=byId(id);if(!p)return;const sl=p.slots.map(s=>({...s}));sl[+i].t=t.value;t.blur();patch(p,{slots:sl});}
  if(t.dataset.opt){const p=byId(t.dataset.opt);t.blur();if(p&&t.value)patch(p,{option:t.value,slots:slotsFor(t.value)});}
});
document.addEventListener("input",e=>{if(e.target.id==="q"){q=e.target.value;render();}});
document.addEventListener("submit",e=>{
  if(e.target.id!=="addF")return;e.preventDefault();
  const name=$("newName").value.trim();const role=$("newRole").value;if(!name)return;
  $("newName").value="";send("admin/add",{name,role});
});

(async()=>{
  if(ADMIN){
    try{const t=localStorage.getItem("tab");if(t&&["bebidas","comida","pagos","resumen"].includes(t)){tab=t;document.querySelectorAll("nav button").forEach(b=>b.setAttribute("aria-selected",b.dataset.tab===t));}}catch(_){}
    if(!KEY){showMsg("Esta página es solo para los líderes. Abre el link de administrador que te compartieron.");return;}
    try{await api("admin/check");}catch(e){showMsg(e.status===401?"El link de administrador no es válido. Pide el link correcto.":"No se pudo conectar. Revisa tu conexión.");try{localStorage.removeItem("adminKey")}catch(_){}return;}
  }
  await refresh();
  setInterval(()=>{if(!document.hidden)refresh();},ADMIN?5000:12000);
  document.addEventListener("visibilitychange",()=>{if(!document.hidden)refresh();});
})();
}
