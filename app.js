const STORAGE_KEY = "sonoambiental_v1";
const ECA = {
  "Protección especial": { "Diurno": 50, "Nocturno": 40 },
  "Residencial": { "Diurno": 60, "Nocturno": 50 },
  "Comercial": { "Diurno": 70, "Nocturno": 60 },
  "Industrial": { "Diurno": 80, "Nocturno": 70 }
};
const GENERAL_FIELDS = ["projectName","studyArea","client","responsible","responsibleRole","responsibleId","reportDate","objective","sonBrand","sonModel","sonSerial","sonClass","sonCert","sonCalDate","sonValid","sonLab","calBrand","calModel","calSerial","calClass","calCert","calCalDate","calValid","calLab"];
let state = { general: {}, records: [] };
let toastTimer = null;

const $ = id => document.getElementById(id);
const num = v => v === "" || v === null || v === undefined ? null : Number(v);
const esc = v => String(v ?? "").replace(/[&<>"']/g, c => ({ "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;" }[c]));
const fmt = (v, digits=2) => Number.isFinite(v) ? v.toFixed(digits).replace(".", ",") : "—";
const today = () => new Date().toISOString().slice(0,10);

function loadState(){
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if(raw){ const parsed = JSON.parse(raw); if(parsed && Array.isArray(parsed.records)){ state = {general: parsed.general || {}, records: parsed.records || []}; } }
  } catch(e){ console.warn("No se pudo leer el almacenamiento local", e); }
  GENERAL_FIELDS.forEach(id => { if($(id)) $(id).value = state.general[id] ?? (id === "reportDate" ? today() : ""); });
  renderAll();
}
function saveState(){
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); }
  catch(e){ showToast("No se pudo guardar: almacenamiento del navegador lleno."); }
  updateCertificateStatuses();
}
function showToast(message){
  const el = $("toast"); el.textContent = message; el.classList.add("show");
  clearTimeout(toastTimer); toastTimer = setTimeout(()=>el.classList.remove("show"), 2800);
}
function collectGeneral(){
  const g = {};
  GENERAL_FIELDS.forEach(id => g[id] = $(id)?.value || "");
  return g;
}
function saveGeneral(){
  state.general = collectGeneral(); saveState(); showToast("Datos generales guardados.");
}
function certificateStatus(date){
  if(!date) return {text:"No se ha consignado fecha de vigencia del certificado.", cls:""};
  const d = new Date(date+"T23:59:59");
  const now = new Date();
  if(d < now) return {text:"Vigencia declarada vencida al día de hoy. Revisar antes de emitir el informe.", cls:"expired"};
  return {text:"Vigencia declarada vigente a la fecha. La autenticidad del certificado debe verificarse documentalmente.", cls:"valid"};
}
function updateCertificateStatuses(){
  [["sonValid","sonStatus"],["calValid","calStatus"]].forEach(([field,box])=>{
    const status = certificateStatus($(field)?.value || "");
    const el = $(box); if(el){el.textContent=status.text;el.className="certificate-status "+status.cls;}
  });
}
function ecaFor(zone,period){ return ECA[zone]?.[period] ?? null; }
function energyMean(records){
  let energy=0, total=0;
  records.forEach(r=>{ const t = Number(r.duration)||1; energy += t*Math.pow(10,Number(r.laeq)/10); total += t; });
  return total>0 ? 10*Math.log10(energy/total) : NaN;
}
function mean(arr){ return arr.length ? arr.reduce((a,b)=>a+b,0)/arr.length : NaN; }
function sd(arr){
  if(arr.length<2) return NaN;
  const m=mean(arr); return Math.sqrt(arr.reduce((s,x)=>s+(x-m)**2,0)/(arr.length-1));
}
function groupRecords(){
  const map = new Map();
  state.records.forEach(r=>{
    const key=[r.stationCode,r.zone,r.period].join("||");
    if(!map.has(key)) map.set(key,[]);
    map.get(key).push(r);
  });
  return [...map.entries()].map(([key,records])=>{
    const first=records[0], laeqs=records.map(r=>Number(r.laeq));
    const summary = {
      key, stationCode:first.stationCode, zone:first.zone, period:first.period, records,
      n:records.length, laeqEnergy:energyMean(records), laeqSd:sd(laeqs),
      lmax:mean(records.map(r=>Number(r.lmax))), lmin:mean(records.map(r=>Number(r.lmin))),
      l10:mean(records.map(r=>Number(r.l10))), l50:mean(records.map(r=>Number(r.l50))),
      l90:mean(records.map(r=>Number(r.l90))), background:mean(records.map(r=>Number(r.background))),
      eca:ecaFor(first.zone,first.period), utmE:first.utmE, utmN:first.utmN, utmZone:first.utmZone, datum:first.datum
    };
    summary.difference = summary.laeqEnergy-summary.eca;
    summary.compliant = summary.laeqEnergy <= summary.eca;
    return summary;
  });
}
function renderAll(){
  renderRecords(); renderDashboard(); renderAnalysis(); updateCertificateStatuses();
}
function renderRecords(){
  const body=$("recordsTbody");
  $("recordsCountLabel").textContent=`${state.records.length} registro${state.records.length===1?"":"s"}.`;
  if(!state.records.length){body.innerHTML='<tr><td colspan="12" class="empty-cell">Todavía no hay registros.</td></tr>';return;}
  body.innerHTML=state.records.map((r,i)=>`<tr>
    <td><b>${esc(r.stationCode)}</b></td><td>${esc(r.sampleDate)}<br>${esc(r.sampleTime)}</td><td>${esc(r.zone)}</td><td>${esc(r.period)}</td>
    <td><b>${fmt(Number(r.laeq),1)}</b></td><td>${fmt(Number(r.lmax),1)}</td><td>${fmt(Number(r.lmin),1)}</td>
    <td>${fmt(Number(r.l10),1)}</td><td>${fmt(Number(r.l50),1)}</td><td>${fmt(Number(r.l90),1)}</td><td>${fmt(Number(r.background),1)}</td>
    <td><button class="delete-btn" data-delete="${i}" title="Eliminar registro" aria-label="Eliminar registro">×</button></td></tr>`).join("");
  body.querySelectorAll("[data-delete]").forEach(btn=>btn.addEventListener("click",()=>{
    const i=Number(btn.dataset.delete);
    if(confirm(`¿Eliminar la medición ${state.records[i].stationCode} del ${state.records[i].sampleDate}?`)){
      state.records.splice(i,1);saveState();renderAll();showToast("Medición eliminada.");
    }
  }));
}
function renderDashboard(){
  const groups=groupRecords();
  $("metricRecords").textContent=state.records.length;
  $("metricStations").textContent=new Set(state.records.map(r=>r.stationCode)).size;
  $("metricExceed").textContent=groups.filter(g=>!g.compliant).length;
  $("metricGlobal").textContent=state.records.length?fmt(energyMean(state.records),1):"—";
  const box=$("dashboardStationList");
  if(!groups.length){box.className="empty-state";box.textContent="Aún no hay mediciones. Registra tu primer punto de muestreo.";return;}
  box.className="";
  const max=Math.max(...groups.map(g=>g.eca||0),...groups.map(g=>g.laeqEnergy),1);
  box.innerHTML=groups.map(g=>{
    const width=Math.min(100,Math.max(2,g.laeqEnergy/max*100));
    return `<div class="station-result"><div class="station-top"><b>${esc(g.stationCode)} · ${esc(g.zone)}</b><span>${fmt(g.laeqEnergy,1)} / ${g.eca} dBA</span></div>
    <div class="station-meta">${esc(g.period)} · n = ${g.n} · ${g.compliant?"Dentro del ECA":"Excede el ECA"}</div>
    <div class="bar-track"><div class="bar-fill ${g.compliant?"":"over"}" style="width:${width}%"></div></div>
    <div class="bar-caption"><span>${g.compliant?"Cumple el valor de referencia":"Supera el valor de referencia"}</span><b class="${g.compliant?"text-ok":"text-bad"}">${g.compliant?"−":"+"}${fmt(Math.abs(g.difference),1)} dB</b></div></div>`;
  }).join("");
}
function renderAnalysis(){
  const groups=groupRecords(), body=$("analysisTbody");
  if(!groups.length){body.innerHTML='<tr><td colspan="13" class="empty-cell">Registra mediciones para calcular los resultados.</td></tr>';$("inferentialResults").className="empty-state";$("inferentialResults").textContent="Se necesitan al menos dos estaciones con dos o más mediciones cada una.";return;}
  body.innerHTML=groups.map(g=>`<tr><td><b>${esc(g.stationCode)}</b></td><td>${esc(g.zone)}<br>${esc(g.period)}</td><td>${g.n}</td><td><b>${fmt(g.laeqEnergy,2)}</b></td><td>${fmt(g.laeqSd,2)}</td><td>${fmt(g.lmax,2)}</td><td>${fmt(g.lmin,2)}</td><td>${fmt(g.l10,2)}</td><td>${fmt(g.l50,2)}</td><td>${fmt(g.l90,2)}</td><td>${fmt(g.background,2)}</td><td>${g.eca}</td><td><span class="status ${g.compliant?"ok":"bad"}">${g.compliant?"CUMPLE":"EXCEDE"}</span></td></tr>`).join("");
  renderInferential(groups);
}

/* Funciones numéricas para las distribuciones F y chi-cuadrado. */
function gammaln(z){
  const p=[676.5203681218851,-1259.1392167224028,771.32342877765313,-176.61502916214059,12.507343278686905,-0.13857109526572012,9.9843695780195716e-6,1.5056327351493116e-7];
  if(z<0.5) return Math.log(Math.PI)-Math.log(Math.sin(Math.PI*z))-gammaln(1-z);
  z-=1;let x=0.99999999999980993;
  for(let i=0;i<p.length;i++) x+=p[i]/(z+i+1);
  const t=z+p.length-0.5;
  return 0.5*Math.log(2*Math.PI)+(z+0.5)*Math.log(t)-t+Math.log(x);
}
function gammaQ(a,x){
  if(x<0||a<=0)return NaN;if(x===0)return 1;
  const gl=gammaln(a), ITMAX=200, EPS=3e-14, FPMIN=1e-300;
  if(x<a+1){
    let ap=a,sum=1/a,del=sum;
    for(let n=1;n<=ITMAX;n++){ap++;del*=x/ap;sum+=del;if(Math.abs(del)<Math.abs(sum)*EPS)break;}
    const p=sum*Math.exp(-x+a*Math.log(x)-gl);
    return Math.max(0,Math.min(1,1-p));
  }else{
    let b=x+1-a,c=1/FPMIN,d=1/b,h=d;
    for(let i=1;i<=ITMAX;i++){let an=-i*(i-a);b+=2;d=an*d+b;if(Math.abs(d)<FPMIN)d=FPMIN;c=b+an/c;if(Math.abs(c)<FPMIN)c=FPMIN;d=1/d;let del=d*c;h*=del;if(Math.abs(del-1)<EPS)break;}
    return Math.max(0,Math.min(1,Math.exp(-x+a*Math.log(x)-gl)*h));
  }
}
function betacf(a,b,x){
  const MAX=200, EPS=3e-14, FPMIN=1e-300;
  const qab=a+b,qap=a+1,qam=a-1;
  let c=1,d=1-qab*x/qap;if(Math.abs(d)<FPMIN)d=FPMIN;d=1/d;let h=d;
  for(let m=1;m<=MAX;m++){
    let m2=2*m,aa=m*(b-m)*x/((qam+m2)*(a+m2));
    d=1+aa*d;if(Math.abs(d)<FPMIN)d=FPMIN;c=1+aa/c;if(Math.abs(c)<FPMIN)c=FPMIN;d=1/d;h*=d*c;
    aa=-(a+m)*(qab+m)*x/((a+m2)*(qap+m2));
    d=1+aa*d;if(Math.abs(d)<FPMIN)d=FPMIN;c=1+aa/c;if(Math.abs(c)<FPMIN)c=FPMIN;d=1/d;let del=d*c;h*=del;if(Math.abs(del-1)<EPS)break;
  }return h;
}
function betaI(x,a,b){
  if(x<=0)return 0;if(x>=1)return 1;
  const bt=Math.exp(gammaln(a+b)-gammaln(a)-gammaln(b)+a*Math.log(x)+b*Math.log(1-x));
  if(x<(a+1)/(a+b+2))return bt*betacf(a,b,x)/a;
  return 1-bt*betacf(b,a,1-x)/b;
}
function anova(groups){
  const vals=groups.map(g=>g.records.map(r=>Number(r.laeq))).filter(a=>a.length>=2);
  const k=vals.length,N=vals.reduce((s,a)=>s+a.length,0);
  if(k<2||N<=k)return null;
  const all=vals.flat(), grand=mean(all);
  const ssb=vals.reduce((s,a)=>s+a.length*(mean(a)-grand)**2,0);
  const ssw=vals.reduce((s,a)=>s+a.reduce((z,x)=>z+(x-mean(a))**2,0),0);
  const df1=k-1,df2=N-k,msb=ssb/df1,msw=ssw/df2;
  const F=msw===0?(msb===0?0:Infinity):msb/msw;
  const p=Number.isFinite(F)?betaI(df2/(df2+df1*F),df2/2,df1/2):0;
  return {F,p,df1,df2,N,k,eta:ssb/(ssb+ssw||1)};
}
function kruskal(groups){
  const vals=groups.map(g=>g.records.map(r=>Number(r.laeq))).filter(a=>a.length>=2);
  const k=vals.length,N=vals.reduce((s,a)=>s+a.length,0);
  if(k<2||N<=k)return null;
  const all=vals.flatMap((arr,group)=>arr.map(v=>({v,group,rank:0}))).sort((a,b)=>a.v-b.v);
  let ties=0;
  for(let i=0;i<all.length;){
    let j=i+1;while(j<all.length&&all[j].v===all[i].v)j++;
    const avg=(i+1+j)/2;for(let z=i;z<j;z++)all[z].rank=avg;
    const t=j-i;if(t>1)ties+=t*t*t-t;i=j;
  }
  const rankSums=Array(k).fill(0),counts=vals.map(a=>a.length);
  all.forEach(x=>rankSums[x.group]+=x.rank);
  const sum=rankSums.reduce((s,r,i)=>s+r*r/counts[i],0);
  let H=12/(N*(N+1))*sum-3*(N+1);
  const correction=1-ties/(N*N*N-N);if(correction>0)H/=correction;
  const df=k-1,p=gammaQ(df/2,Math.max(0,H)/2);
  return {H,p,df,N,k};
}
function pText(p){return p<0.001?"< 0,001":fmt(p,3);}
function renderInferential(groups){
  const eligible=groups.filter(g=>g.n>=2);
  const box=$("inferentialResults");
  if(eligible.length<2){box.className="empty-state";box.textContent="Se necesitan al menos dos grupos de estación con dos o más mediciones individuales de LAeqT cada uno. No se calcula una prueba inferencial con una sola estación o sin réplicas suficientes.";return;}
  box.className="";
  const a=anova(groups), k=kruskal(groups);
  if(!a||!k){box.className="empty-state";box.textContent="No hay grados de libertad suficientes para realizar los contrastes.";return;}
  const sigA=a.p<0.05, sigK=k.p<0.05;
  box.innerHTML=`
    <div class="inferential-card"><b>ANOVA de un factor (LAeqT individual, dB)</b><div class="p-value">p ${pText(a.p)}</div><p>F(${a.df1}, ${a.df2}) = ${fmt(a.F,3)} · η² = ${fmt(a.eta,3)} · grupos incluidos: ${a.k} · n = ${a.N}</p><p>${sigA?"Se observa evidencia de diferencias entre al menos dos medias de grupo (p < 0,05).":"No se observa evidencia suficiente de diferencias entre medias de grupo (p ≥ 0,05)."}</p></div>
    <div class="inferential-card"><b>Kruskal–Wallis (alternativa no paramétrica)</b><div class="p-value">p ${pText(k.p)}</div><p>H(${k.df}) = ${fmt(k.H,3)} · grupos incluidos: ${k.k} · n = ${k.N}</p><p>${sigK?"Se observa evidencia de diferencias en las distribuciones/rangos entre al menos dos grupos (p < 0,05).":"No se observa evidencia suficiente de diferencias en los rangos entre grupos (p ≥ 0,05)."}</p></div>
    <div class="notice"><b>Lectura conjunta:</b> ${sigA&&sigK?"Ambos contrastes detectan diferencias globales. Se recomienda un análisis post hoc planificado para identificar qué pares de estaciones difieren.":(!sigA&&!sigK)?"Ambos contrastes no detectan diferencias globales al nivel de 5 %. Esto no demuestra que las estaciones sean equivalentes.":"Los contrastes ofrecen señales distintas; interpreta el resultado con cautela y revisa distribución, varianzas, independencia y diseño de muestreo."} No se realizan comparaciones post hoc en esta versión.</div>`;
}
function readRecord(){
  const ids=["stationCode","zone","period","sampleDate","sampleTime","duration","utmE","utmN","utmZone","datum","laeq","lmax","lmin","l10","l50","l90","background","temperature","humidity","windSpeed","windDirection","rain","sky","fieldObs"];
  const r={};ids.forEach(id=>r[id]=$(id).value);
  r.stationCode=r.stationCode.trim().toUpperCase();
  ["duration","utmE","utmN","laeq","lmax","lmin","l10","l50","l90","background","temperature","humidity","windSpeed"].forEach(k=>r[k]=num(r[k]));
  r.id=crypto.randomUUID?crypto.randomUUID():String(Date.now())+Math.random();
  return r;
}
function validateRecord(r){
  if(!r.stationCode||!r.sampleDate||!r.sampleTime)return "Completa código, fecha y hora.";
  if(!(r.duration>0))return "La duración debe ser mayor que cero.";
  const acoustic=["laeq","lmax","lmin","l10","l50","l90","background"];
  if(acoustic.some(k=>!Number.isFinite(r[k])||r[k]<0||r[k]>200))return "Completa todos los parámetros acústicos con valores entre 0 y 200 dBA.";
  if(r.lmax<r.lmin)return "Lmax no puede ser menor que Lmin.";
  if(r.laeq>r.lmax||r.laeq<r.lmin)return "Revisa los valores: normalmente Lmax ≥ LAeqT ≥ Lmin.";
  if(!(r.l10>=r.l50&&r.l50>=r.l90))return "Revisa los percentiles: normalmente L10 ≥ L50 ≥ L90.";
  if(r.humidity!==null&&(r.humidity<0||r.humidity>100))return "La humedad debe estar entre 0 y 100 %.";
  return "";
}
function autoPeriod(){
  const t=$("sampleTime").value;if(!t)return;
  const p=(t>="07:01"&&t<="22:00")?"Diurno":"Nocturno";
  $("period").value=p;$("periodHint").textContent=`Sugerencia por hora: ${p.toLowerCase()}. Verifica el horario conforme al D.S. 085-2003-PCM.`;
}
function addRecord(e){
  e.preventDefault();
  const r=readRecord(), err=validateRecord(r);
  if(err){showToast(err);return;}
  state.records.push(r);saveState();renderAll();$("recordForm").reset();
  $("duration").value="15";$("rain").value="Sin precipitación";$("sampleDate").value=today();$("period").value="Diurno";$("periodHint").textContent="Se sugiere automáticamente a partir de la hora.";
  showToast("Medición guardada correctamente.");
}
function csvEscape(v){const s=String(v??"");return '"'+s.replace(/"/g,'""')+'"';}
function exportCSV(){
  if(!state.records.length){showToast("No hay mediciones para exportar.");return;}
  const keys=["stationCode","zone","period","sampleDate","sampleTime","duration","utmE","utmN","utmZone","datum","laeq","lmax","lmin","l10","l50","l90","background","temperature","humidity","windSpeed","windDirection","rain","sky","fieldObs"];
  const labels=["Codigo_estacion","Zonificacion","Horario","Fecha","Hora","Duracion_min","UTM_Este_m","UTM_Norte_m","Zona_UTM","Datum","LAeqT_dBA","Lmax_dBA","Lmin_dBA","L10_dBA","L50_dBA","L90_dBA","Ruido_fondo_dBA","Temperatura_C","Humedad_pct","Viento_m_s","Direccion_viento","Precipitacion","Nubosidad","Observaciones"];
  const lines=[labels.map(csvEscape).join(";"),...state.records.map(r=>keys.map(k=>csvEscape(r[k])).join(";"))];
  downloadBlob("\uFEFF"+lines.join("\r\n"),"sonoambiental_mediciones.csv","text/csv;charset=utf-8");
}
function downloadBlob(content,filename,type){
  const blob=new Blob([content],{type}),url=URL.createObjectURL(blob),a=document.createElement("a");
  a.href=url;a.download=filename;document.body.appendChild(a);a.click();a.remove();URL.revokeObjectURL(url);
}
function exportJSON(){
  const payload={application:"SONOAMBIENTAL",version:"1.0",exportedAt:new Date().toISOString(),...state};
  downloadBlob(JSON.stringify(payload,null,2),"sonoambiental_copia_seguridad.json","application/json");
  showToast("Copia de seguridad descargada.");
}
function importJSON(file){
  const reader=new FileReader();
  reader.onload=()=>{
    try{
      const parsed=JSON.parse(reader.result);
      if(!parsed||!Array.isArray(parsed.records)||typeof parsed.general!=="object")throw new Error("Formato no reconocido");
      if(!confirm(`Se importarán ${parsed.records.length} mediciones. Esta acción reemplazará los datos actuales. ¿Continuar?`))return;
      state={general:parsed.general||{},records:parsed.records||[]};
      GENERAL_FIELDS.forEach(id=>{if($(id))$(id).value=state.general[id]??"";});
      saveState();renderAll();showToast("Copia de seguridad importada.");
    }catch(e){showToast("No se pudo importar: archivo JSON inválido.");}
    $("importJsonInput").value="";
  };reader.readAsText(file);
}
function reportStyles(){
  return `<style>
  *{box-sizing:border-box}body{font-family:Arial,sans-serif;color:#202b27;font-size:10pt;line-height:1.45;margin:0}
  .report-page{background:#fff;max-width:1050px;margin:0 auto;padding:42px 48px;box-shadow:0 4px 25px #193e2a16}
  .report-kicker{font-size:8pt;letter-spacing:2px;color:#39745a;font-weight:bold}
  .report-title{font-size:24pt;color:#173f32;margin:8px 0 4px}.report-subtitle{font-size:11pt;color:#687b72;margin:0 0 24px}
  .report-band{height:5px;background:#1e7654;margin:18px 0 24px}
  h2{font-size:13pt;color:#1d5a42;border-bottom:1px solid #dbe7df;padding-bottom:6px;margin:25px 0 10px}
  h3{font-size:10pt;color:#315f4b;margin:15px 0 6px}
  p{margin:5px 0}.meta-grid{display:grid;grid-template-columns:1fr 1fr;gap:7px 20px;margin:12px 0}
  .meta-item{border-bottom:1px solid #e7eee9;padding:5px 0}.meta-item b{display:block;color:#60756a;font-size:8pt;margin-bottom:2px}
  table{width:100%;border-collapse:collapse;margin:10px 0 16px;font-size:8pt}
  th{background:#eaf3ed;color:#234b39;text-align:left;padding:7px 6px;border:1px solid #d9e5dc}
  td{padding:6px;border:1px solid #e1e8e3;vertical-align:top}
  .callout{background:#f0f6f2;border-left:3px solid #39835f;padding:10px 12px;margin:10px 0}
  .muted{color:#65776e;font-size:8pt}.ok{color:#20734a;font-weight:bold}.bad{color:#b3443b;font-weight:bold}
  .signature-grid{display:grid;grid-template-columns:1fr 1fr;gap:50px;margin-top:60px}
  .signature{border-top:1px solid #596a61;padding-top:8px;text-align:center;font-size:9pt}
  .page-break{break-before:page;margin-top:30px}
  .report-footer{border-top:1px solid #dfe8e2;margin-top:35px;padding-top:9px;color:#7c8b82;font-size:8pt;display:flex;justify-content:space-between}
  @media print{.report-page{box-shadow:none;padding:0;max-width:none}.page-break{break-before:page}}
  </style>`;
}
function buildReport(){
  const g=state.general, groups=groupRecords();
  const missing=state.records.length===0;
  const dateNow=new Date().toLocaleDateString("es-PE");
  const certS=certificateStatus(g.sonValid),certC=certificateStatus(g.calValid);
  const equipmentTable=(label,prefix)=>`<tr><th>${label}</th><td>${esc(g[prefix+"Brand"]||"No consignado")} ${esc(g[prefix+"Model"]||"")}</td><td>${esc(g[prefix+"Serial"]||"—")}</td><td>${esc(g[prefix+"Class"]||"—")}</td><td>${esc(g[prefix+"Cert"]||"—")}</td><td>${esc(g[prefix+"CalDate"]||"—")}</td><td>${esc(g[prefix+"Valid"]||"—")}</td><td>${esc(g[prefix+"Lab"]||"—")}</td></tr>`;
  const resultRows=groups.map(s=>`<tr><td>${esc(s.stationCode)}</td><td>${esc(s.zone)}</td><td>${esc(s.period)}</td><td>${s.n}</td><td><b>${fmt(s.laeqEnergy,2)}</b></td><td>${s.eca}</td><td>${fmt(s.difference,2)}</td><td class="${s.compliant?"ok":"bad"}">${s.compliant?"Dentro del ECA":"Excede el ECA"}</td><td>${fmt(s.lmax,1)}</td><td>${fmt(s.lmin,1)}</td><td>${fmt(s.l10,1)} / ${fmt(s.l50,1)} / ${fmt(s.l90,1)}</td><td>${fmt(s.background,1)}</td></tr>`).join("");
  const recordRows=state.records.map(r=>`<tr><td>${esc(r.stationCode)}</td><td>${esc(r.sampleDate)} ${esc(r.sampleTime)}</td><td>${esc(r.zone)}</td><td>${esc(r.period)}</td><td>${fmt(Number(r.laeq),1)}</td><td>${fmt(Number(r.lmax),1)}</td><td>${fmt(Number(r.lmin),1)}</td><td>${fmt(Number(r.l10),1)}</td><td>${fmt(Number(r.l50),1)}</td><td>${fmt(Number(r.l90),1)}</td><td>${fmt(Number(r.background),1)}</td><td>${fmt(Number(r.duration),1)}</td></tr>`).join("");
  const meteoRows=state.records.map(r=>`<tr><td>${esc(r.stationCode)}</td><td>${esc(r.sampleDate)} ${esc(r.sampleTime)}</td><td>${r.temperature===null?"—":fmt(r.temperature,1)}</td><td>${r.humidity===null?"—":fmt(r.humidity,1)}</td><td>${r.windSpeed===null?"—":fmt(r.windSpeed,1)}</td><td>${esc(r.windDirection||"—")}</td><td>${esc(r.rain||"—")}</td><td>${esc(r.sky||"—")}</td><td>${esc(r.fieldObs||"—")}</td></tr>`).join("");
  const eligible=groups.filter(x=>x.n>=2), a=anova(groups),k=kruskal(groups);
  let inference=`<p>No se pudo realizar un contraste inferencial: se requieren al menos dos estaciones con dos o más mediciones individuales de LAeqT por grupo.</p>`;
  if(a&&k){
    inference=`<p><b>ANOVA de un factor:</b> F(${a.df1}, ${a.df2}) = ${fmt(a.F,3)}, p = ${pText(a.p)}, η² = ${fmt(a.eta,3)}. ${a.p<.05?"Se detectan diferencias globales estadísticamente significativas entre al menos dos grupos.":"No se detectan diferencias globales estadísticamente significativas al nivel de 5 %."}</p>
    <p><b>Kruskal–Wallis:</b> H(${k.df}) = ${fmt(k.H,3)}, p = ${pText(k.p)}. ${k.p<.05?"Se detectan diferencias globales en rangos/distribuciones entre al menos dos grupos.":"No se detectan diferencias globales en rangos/distribuciones al nivel de 5 %."}</p>
    <p class="muted">Contrastes exploratorios sobre observaciones individuales de LAeqT en dB. Se incluyeron ${eligible.length} grupos con al menos dos mediciones. No se ejecutó análisis post hoc. ANOVA requiere independencia, normalidad aproximada y homogeneidad de varianzas; Kruskal–Wallis requiere independencia.</p>`;
  }
  const conclusions=groups.length?groups.map(s=>`<li>En la estación <b>${esc(s.stationCode)}</b> (${esc(s.zone)}, horario ${esc(s.period)}), el promedio energético de LAeqT fue ${fmt(s.laeqEnergy,2)} dBA frente a un ECA de ${s.eca} dBA; ${s.compliant?"se encuentra dentro del valor de referencia":"supera el valor de referencia en "+fmt(s.difference,2)+" dB"}.</li>`).join(""):"<li>No es posible formular conclusiones de cumplimiento porque no se han registrado mediciones.</li>";
  const certObservation=`Sonómetro: ${certS.text} Calibrador: ${certC.text} Los estados se determinan únicamente a partir de las fechas ingresadas por el usuario; el sistema no verifica autenticidad, trazabilidad ni alcance de los certificados.`;
  const allStations=groups.map(s=>s.stationCode).join(", ");
  const htmlReport=`<div class="report-page">
    <div class="report-kicker">INFORME TÉCNICO · MONITOREO AMBIENTAL</div>
    <div class="report-title">INFORME DE MONITOREO DE RUIDO AMBIENTAL</div>
    <div class="report-subtitle">${esc(g.projectName||"Proyecto / actividad no consignado")}</div><div class="report-band"></div>
    <div class="meta-grid">
      <div class="meta-item"><b>UBICACIÓN</b>${esc(g.studyArea||"No consignada")}</div>
      <div class="meta-item"><b>ENTIDAD / CLIENTE</b>${esc(g.client||"No consignado")}</div>
      <div class="meta-item"><b>ENCARGADO DEL MONITOREO</b>${esc(g.responsible||"No consignado")}</div>
      <div class="meta-item"><b>PROFESIÓN / CARGO</b>${esc(g.responsibleRole||"No consignado")}</div>
      <div class="meta-item"><b>DNI / IDENTIFICACIÓN</b>${esc(g.responsibleId||"No consignado")}</div>
      <div class="meta-item"><b>FECHA DE INFORME</b>${esc(g.reportDate||dateNow)}</div>
      <div class="meta-item"><b>ESTACIONES</b>${esc(allStations||"Sin registros")}</div>
      <div class="meta-item"><b>N.º DE MEDICIONES</b>${state.records.length}</div>
    </div>
    <h2>1. OBJETIVO</h2><p>${esc(g.objective||"Evaluar los niveles de presión sonora ambiental en las estaciones de monitoreo registradas y contrastar los resultados de LAeqT con los Estándares de Calidad Ambiental para Ruido establecidos en el D.S. N.º 085-2003-PCM.")}</p>
    <h2>2. MARCO LEGAL</h2>
    <p><b>Decreto Supremo N.º 085-2003-PCM:</b> Reglamento de Estándares Nacionales de Calidad Ambiental para Ruido. Establece como parámetro de evaluación el Nivel de Presión Sonora Continuo Equivalente con ponderación A (LAeqT), según zonificación y horario.</p>
    <table><thead><tr><th>Zona de aplicación</th><th>Diurno (dBA)</th><th>Nocturno (dBA)</th></tr></thead><tbody><tr><td>Protección especial</td><td>50</td><td>40</td></tr><tr><td>Residencial</td><td>60</td><td>50</td></tr><tr><td>Comercial</td><td>70</td><td>60</td></tr><tr><td>Industrial</td><td>80</td><td>70</td></tr></tbody></table>
    <p class="muted">Horario diurno: 07:01 a 22:00. Horario nocturno: 22:01 a 07:00 del día siguiente. La zonificación debe sustentarse en la clasificación aprobada por la municipalidad competente. Para zonas mixtas, revisar las reglas específicas del artículo 6 del reglamento; esta versión solicita una de las cuatro zonas principales.</p>
    <h2>3. EQUIPOS DE MEDICIÓN Y CALIBRACIÓN</h2>
    <table><thead><tr><th>Equipo</th><th>Marca / modelo</th><th>Serie</th><th>Clase</th><th>Certificado N.º</th><th>Fecha de calibración</th><th>Vigente hasta</th><th>Laboratorio</th></tr></thead><tbody>${equipmentTable("Sonómetro","son")}${equipmentTable("Calibrador acústico","cal")}</tbody></table>
    <div class="callout"><b>Observación sobre certificados:</b> ${esc(certObservation)}</div>
    <h2>4. METODOLOGÍA DE PROCESAMIENTO</h2>
    <p>Para cada estación, zonificación y horario se calculó el promedio energético de LAeqT, ponderado por la duración de cada medición: L̄Aeq = 10 log₁₀ [Σ(tᵢ × 10^(Lᵢ/10)) / Σtᵢ]. La comparación con el ECA se realizó utilizando este resultado. Los indicadores Lmax, Lmin, L10, L50, L90 y ruido de fondo se resumieron mediante media aritmética y se presentan como información complementaria.</p>
    <p>Para el análisis inferencial se utilizaron las observaciones individuales de LAeqT, agrupadas por estación. Se aplicaron ANOVA de un factor y Kruskal–Wallis como contraste no paramétrico. El nivel de significancia considerado fue α = 0,05.</p>
    <h2>5. ESTACIONES, FECHAS Y COORDENADAS</h2>
    <table><thead><tr><th>Estación</th><th>Zona</th><th>Horario</th><th>Fecha</th><th>Hora</th><th>Este UTM (m)</th><th>Norte UTM (m)</th><th>Zona UTM</th><th>Datum</th></tr></thead><tbody>${state.records.map(r=>`<tr><td>${esc(r.stationCode)}</td><td>${esc(r.zone)}</td><td>${esc(r.period)}</td><td>${esc(r.sampleDate)}</td><td>${esc(r.sampleTime)}</td><td>${r.utmE??"—"}</td><td>${r.utmN??"—"}</td><td>${esc(r.utmZone||"—")}</td><td>${esc(r.datum||"—")}</td></tr>`).join("")||'<tr><td colspan="9">Sin mediciones registradas.</td></tr>'}</tbody></table>
    <h2>6. CONDICIONES METEOROLÓGICAS</h2>
    <table><thead><tr><th>Estación</th><th>Fecha / hora</th><th>Temp. °C</th><th>HR %</th><th>Viento m/s</th><th>Dirección</th><th>Precipitación</th><th>Cielo</th><th>Observaciones</th></tr></thead><tbody>${meteoRows||'<tr><td colspan="9">Sin datos meteorológicos.</td></tr>'}</tbody></table>
    <div class="page-break"></div>
    <h2>7. RESULTADOS Y COMPARACIÓN CON EL ECA</h2>
    <table><thead><tr><th>Estación</th><th>Zona</th><th>Horario</th><th>n</th><th>LAeqT energético</th><th>ECA</th><th>Δ dB</th><th>Evaluación</th><th>Lmax</th><th>Lmin</th><th>L10 / L50 / L90</th><th>Fondo</th></tr></thead><tbody>${resultRows||'<tr><td colspan="12">Sin mediciones.</td></tr>'}</tbody></table>
    <p class="muted">Los valores LAeqT y ECA están expresados en dBA. Δ = LAeqT energético − ECA. Un valor positivo indica excedencia. Los indicadores distintos de LAeqT no se comparan directamente con los límites del Anexo 1 del D.S. 085-2003-PCM.</p>
    <h2>8. ANÁLISIS ESTADÍSTICO DESCRIPTIVO E INFERENCIAL</h2>
    ${inference}
    <h2>9. INTERPRETACIÓN</h2>
    ${groups.map(s=>`<p>La estación <b>${esc(s.stationCode)}</b>, clasificada como zona ${esc(s.zone.toLowerCase())} en horario ${esc(s.period.toLowerCase())}, presentó un promedio energético de ${fmt(s.laeqEnergy,2)} dBA. El valor ${s.compliant?"no supera":"supera"} el ECA aplicable de ${s.eca} dBA ${s.compliant?("por "+fmt(Math.abs(s.difference),2)+" dB") : ("en "+fmt(s.difference,2)+" dB")}.</p>`).join("")||"<p>No hay resultados para interpretar.</p>"}
    <h2>10. CONCLUSIONES</h2><ol>${conclusions}
    <li>Los resultados de Lmax, Lmin, L10, L50, L90 y ruido de fondo complementan la caracterización acústica, pero no constituyen por sí mismos el criterio de cumplimiento del ECA para Ruido del D.S. N.º 085-2003-PCM.</li>
    <li>Las conclusiones estadísticas deben interpretarse considerando el número de réplicas, la independencia de las observaciones y los supuestos de las pruebas aplicadas.</li></ol>
    <h2>11. OBSERVACIONES</h2><p>La validez técnica del informe depende de la trazabilidad de los datos de campo, la correcta identificación de la zonificación, la vigencia y autenticidad de los certificados, la verificación del sonómetro y calibrador, y el cumplimiento del procedimiento de medición aplicable. Completar o corregir cualquier dato no consignado antes de emitir la versión final.</p>
    <div class="signature-grid"><div class="signature"><b>${esc(g.responsible||"Nombre del encargado")}</b><br>${esc(g.responsibleRole||"Encargado del monitoreo")}<br>DNI: ${esc(g.responsibleId||"____________")}</div><div class="signature"><b>Firma y sello</b><br><br>Fecha: ____________________</div></div>
    <div class="report-footer"><span>SONOAMBIENTAL · Informe de monitoreo de ruido</span><span>Generado el ${dateNow}</span></div>
    </div>`;
  return reportStyles()+htmlReport;
}
function updateReport(){
  $("reportPreview").innerHTML=buildReport();
  showToast("Vista previa del informe actualizada.");
}
function printReport(){
  if(!state.records.length){showToast("Registra al menos una medición antes de generar el informe.");return;}
  const w=window.open("","_blank");
  if(!w){showToast("Permite las ventanas emergentes para imprimir el informe.");return;}
  const full=buildReport();
  const style=(full.match(/<style>[\s\S]*?<\/style>/)||[""])[0];
  const content=full.replace(style,"");
  w.document.open();w.document.write(`<!doctype html><html lang="es"><head><meta charset="utf-8"><title>Informe SONOAMBIENTAL</title>${style}</head><body>${content}<script>window.onload=()=>setTimeout(()=>window.print(),400);<\/script></body></html>`);
  w.document.close();
}
function navigate(view){
  document.querySelectorAll(".view").forEach(v=>v.classList.remove("active"));
  $("view-"+view).classList.add("active");
  document.querySelectorAll(".nav-link").forEach(b=>b.classList.toggle("active",b.dataset.view===view));
  const titles={dashboard:"Resumen del monitoreo",general:"Datos generales y equipos",records:"Registro de mediciones",analysis:"Análisis estadístico",report:"Informe técnico"};
  $("pageTitle").textContent=titles[view]||"SONOAMBIENTAL";
  if(view==="analysis")renderAnalysis();
  if(view==="report"&&state.records.length)updateReport();
  window.scrollTo({top:0,behavior:"smooth"});
}
document.querySelectorAll(".nav-link").forEach(b=>b.addEventListener("click",()=>navigate(b.dataset.view)));
document.querySelectorAll("[data-goto]").forEach(b=>b.addEventListener("click",()=>navigate(b.dataset.goto)));
$("saveGeneral").addEventListener("click",saveGeneral);
GENERAL_FIELDS.forEach(id=>$(id).addEventListener("change",()=>{state.general=collectGeneral();saveState();}));
$("recordForm").addEventListener("submit",addRecord);
$("sampleTime").addEventListener("change",autoPeriod);
$("exportCsvBtn").addEventListener("click",exportCSV);
$("exportJsonBtn").addEventListener("click",exportJSON);
$("importJsonInput").addEventListener("change",e=>{if(e.target.files[0])importJSON(e.target.files[0]);});
$("generateReportBtn").addEventListener("click",updateReport);
$("printReportBtn").addEventListener("click",printReport);
$("printReportTop").addEventListener("click",()=>{navigate("report");if(state.records.length)printReport();else showToast("Primero registra mediciones.");});
$("reportDate").value=today();$("sampleDate").value=today();
loadState();
