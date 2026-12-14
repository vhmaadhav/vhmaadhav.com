const COOL=[[59,76,192],[98,130,234],[141,176,254],[184,208,249],[221,221,221],[245,196,173],[244,154,123],[222,96,77],[180,4,38]];
const MAG=[[0,0,4],[40,11,84],[101,21,110],[159,42,99],[212,72,66],[245,125,21],[250,193,39],[252,255,164]];
function cmap(stops,t){t=Math.min(1,Math.max(0,t));const x=t*(stops.length-1),i=Math.min(stops.length-2,Math.floor(x)),f=x-i;return stops[i].map((v,k)=>Math.round(v+(stops[i+1][k]-v)*f));}
const COLORS=["#1f77b4","#ff7f0e","#2ca02c","#d62728","#9467bd","#8c564b","#e377c2","#7f7f7f"];
let idx=[],cur=null,mode="c",phase=0,timer=null,cache={};
const $=id=>document.getElementById(id);
function b64(s){const b=atob(s),u=new Uint8Array(b.length);for(let i=0;i<b.length;i++)u[i]=b.charCodeAt(i);return u;}
async function load(id){if(!cache[id]){const r=await fetch("data/"+id+".json");const d=await r.json();d._c=b64(d.c);d._s=b64(d.speed);cache[id]=d;}return cache[id];}
function css(v){return getComputedStyle(document.documentElement).getPropertyValue(v).trim();}
function drawField(){const d=cur;if(!d)return;const nx=d.nx,nz=d.nz,cv=$("field"),ext=d.extent;
  const W=nx,H=nz,arr=mode==="c"?d._c:d._s,off=phase*nx*nz;const img=new ImageData(W,H);
  for(let ix=0;ix<nx;ix++)for(let iz=0;iz<nz;iz++){const v=arr[off+ix*nz+iz];const p=((H-1-iz)*W+ix)*4;
    if(v===0){img.data[p+3]=0;continue;}const col=cmap(mode==="c"?COOL:MAG,(v-1)/254);img.data[p]=col[0];img.data[p+1]=col[1];img.data[p+2]=col[2];img.data[p+3]=255;}
  const tmp=document.createElement("canvas");tmp.width=W;tmp.height=H;tmp.getContext("2d").putImageData(img,0,0);
  const physW=ext[1]-ext[0],physH=ext[3]-ext[2];
  cv.width=Math.round(physW*18);cv.height=Math.round(physH*18);const g=cv.getContext("2d");g.imageSmoothingEnabled=true;g.clearRect(0,0,cv.width,cv.height);g.drawImage(tmp,0,0,cv.width,cv.height);
  $("phl").textContent=`phase ${phase+1}/24 · t=${d.phase_time_s[phase].toFixed(3)} s`;
  drawCbar();drawWS();drawBranches();drawLine("qplot");drawLine("pplot");}
function drawCbar(){const c=$("cbar"),g=c.getContext("2d");for(let i=0;i<300;i++){const col=cmap(mode==="c"?COOL:MAG,i/299);g.fillStyle=`rgb(${col})`;g.fillRect(i,0,1,10);}
  $("cbl").innerHTML=mode==="c"?"<span>heart blood</span><span>mixed</span><span>ECMO blood</span>":`<span>0</span><span>cm/s</span><span>${Math.round(cur.speed_max_cm_s)}</span>`;}
function axes(cv){const r=cv.getBoundingClientRect(),dpr=window.devicePixelRatio||1;cv.width=r.width*dpr;cv.height=r.height*dpr;const g=cv.getContext("2d");g.scale(dpr,dpr);g.font="11px system-ui";return [g,r.width,r.height];}
function plotSeries(cv,xs,series,opts){const [g,W,H]=axes(cv),L=42,R=8,T=8,B=22;let ymin=Infinity,ymax=-Infinity;
  series.forEach(s=>s.y.forEach(v=>{if(v==null)return;ymin=Math.min(ymin,v);ymax=Math.max(ymax,v);}));if(opts.invert){}const pad=(ymax-ymin)*0.08||1;ymin-=pad;ymax+=pad;
  const X=v=>L+(v-xs[0])/(xs[xs.length-1]-xs[0])*(W-L-R),Y=v=>opts.invert?T+(v-ymin)/(ymax-ymin)*(H-T-B):H-B-(v-ymin)/(ymax-ymin)*(H-T-B);
  g.strokeStyle=css("--line");g.fillStyle=css("--muted");g.lineWidth=1;g.beginPath();g.moveTo(L,T);g.lineTo(L,H-B);g.lineTo(W-R,H-B);g.stroke();
  for(let k=0;k<=4;k++){const v=ymin+(ymax-ymin)*k/4;g.fillText(v.toFixed(Math.abs(ymax-ymin)<10?1:0),2,Y(v)+4);}
  g.fillText(opts.xlabel||"",W/2-40,H-4);
  series.forEach((s,i)=>{g.strokeStyle=s.color||COLORS[i%8];g.setLineDash(s.dash?[4,3]:[]);g.lineWidth=1.4;g.beginPath();let st=false;s.y.forEach((v,j)=>{if(v==null)return;const x=X(xs[j]),y=Y(v);st?g.lineTo(x,y):g.moveTo(x,y);st=true;});g.stroke();});
  g.setLineDash([]);let lx=L+6;series.forEach((s,i)=>{if(!s.name)return;g.fillStyle=s.color||COLORS[i%8];g.fillRect(lx,T+2,10,3);g.fillStyle=css("--ink");g.fillText(s.name,lx+13,T+8);lx+=g.measureText(s.name).width+26;});
  if(opts.marker!=null){const x=X(opts.marker);g.strokeStyle=css("--accent");g.setLineDash([2,2]);g.beginPath();g.moveTo(x,T);g.lineTo(x,H-B);g.stroke();g.setLineDash([]);}
  return {X,Y,g};}
function drawWS(){const d=cur,xs=d.watershed_cm.map((_,i)=>i/24);const p=plotSeries($("ws"),xs,[{y:d.watershed_cm,color:css("--accent"),name:"mixing zone (cm)"}],{invert:true,xlabel:"fraction of heartbeat",marker:phase/24});
  p.g.fillStyle=css("--accent");p.g.beginPath();p.g.arc(p.X(phase/24),p.Y(d.watershed_cm[phase]),4,0,7);p.g.fill();}
const BN={bca:"Brachiocephalic (right brain, right arm)",lcca:"Left carotid (left brain)",lsa:"Left subclavian (left arm)",visceral:"Visceral (gut, kidneys)",r_iliac:"Right iliac (right leg)",l_iliac:"Left iliac (left leg)"};
function drawBranches(){const d=cur,rows=["<tr><th>Branch</th><th>ECMO blood</th><th></th></tr>"];
  for(const k of ["bca","lcca","lsa","visceral","r_iliac","l_iliac"]){const a=d.branch_ecmo[k];if(!a)continue;const v=a[phase];if(v==null){rows.push(`<tr><td>${BN[k]}</td><td colspan=2 class="note">ECMO inflow (cannula)</td></tr>`);continue;}
    const pc=Math.max(0,Math.min(1,v))*100;rows.push(`<tr><td>${BN[k]}</td><td>${pc.toFixed(0)}%</td><td style="width:35%"><div class="bar"><i style="width:${pc}%"></i></div></td></tr>`);}
  $("br").innerHTML=rows.join("");}
function drawLine(id){const w=cur.wave,xs=w.t;let ser;
  if(id==="qplot"){ser=["LV root","L iliac","BCA","LCCA","LSA","visceral","R iliac"].map((k,i)=>({y:w[k],name:k,color:COLORS[i]}));const sum=w.t.map((_,j)=>ser.reduce((a,s)=>a+(s.y[j]||0),0));ser.push({y:sum,name:"total",color:css("--ink"),dash:true});}
  else{ser=Object.keys(w).filter(k=>k.startsWith("P_")).map((k,i)=>({y:w[k],name:k.slice(2),color:COLORS[(i+2)%8]}));}
  plotSeries($(id),xs,ser,{xlabel:"fraction of heartbeat",marker:phase/24});}
function chk(){const c=cur.checks,f=(v,d=1)=>v==null?"–":(+v).toFixed(d);const P=Object.values(c.outlet_mean_pressure_mmHg);
  const rows=[["Mass conservation (max imbalance / inflow)",f(100*c.mass_error_max_rel,2)+"%",c.mass_error_max_rel<0.01],
   ["Mean outlet pressure (target "+c.map_target_mmHg+" mmHg)",f(Math.min(...P))+"–"+f(Math.max(...P))+" mmHg",Math.abs(Math.max(...P)-c.map_target_mmHg)<5],
   ["Beat-to-beat flow change",c.flow_periodic_rel==null?"n/a (single new cycle)":f(100*c.flow_periodic_rel,2)+"%",c.flow_periodic_rel==null?null:c.flow_periodic_rel<0.01],
   ["Mixing-zone drift vs previous beat",c.watershed_drift_vs_prev_cycle_cm==null?"n/a":f(c.watershed_drift_vs_prev_cycle_cm)+" cm",c.watershed_drift_vs_prev_cycle_cm==null?null:c.watershed_drift_vs_prev_cycle_cm<0.1],
   ["Peak Reynolds number at aortic root",f(c.Re_peak_root,0),null],["Womersley number",f(c.Womersley),null],
   ["Heartbeats simulated",f(c.cycles_simulated,2),null],["Peak local velocity (last beat)",f(c.umax_last_cycle_cm_s,0)+" cm/s",null]];
  $("chk").innerHTML="<tr><th>Check</th><th>Value</th><th></th></tr>"+rows.map(r=>`<tr><td>${r[0]}</td><td>${r[1]}</td><td>${r[2]===true?'<span class="ok">ok</span>':r[2]===false?'<span class="warn">not yet</span>':''}</td></tr>`).join("");
  $("kpi").innerHTML=`<div><b>${Math.round(100*c.ecmo_fraction)}%</b><span>ECMO share of flow</span></div><div><b>${f(c.q_total_L_min)} L/min</b><span>total flow</span></div><div><b>${f(60/c.period_s,0)} /min</b><span>heart rate</span></div><div><b>${f(c.watershed_mean_cm)} cm</b><span>mean mixing-zone position</span></div><div><b>${c.ecmo_site==="carotid"?"neck (carotid)":"femoral"}</b><span>cannulation</span></div>`;}
async function select(id){document.querySelectorAll(".cases button").forEach(b=>b.classList.toggle("on",b.dataset.id===id));cur=await load(id);$("ph").max=cur.nphase-1;chk();drawField();}
async function init(){idx=await (await fetch("data/index.json")).json();const box=$("cases");idx.forEach(c=>{const b=document.createElement("button");b.textContent=c.label;b.dataset.id=c.id;b.onclick=()=>select(c.id);box.appendChild(b);});
  const n=document.createElement("p");n.className="note";n.textContent="Cases marked “extended” continue the run above them for more heartbeats.";box.appendChild(n);
  $("ph").oninput=e=>{phase=+e.target.value;drawField();};
  $("play").onclick=()=>{if(timer){clearInterval(timer);timer=null;$("play").textContent="▶";}else{timer=setInterval(()=>{phase=(phase+1)%cur.nphase;$("ph").value=phase;drawField();},180);$("play").textContent="❚❚";}};
  document.querySelectorAll("#mode button").forEach(b=>b.onclick=()=>{mode=b.dataset.m;document.querySelectorAll("#mode button").forEach(x=>x.classList.toggle("on",x===b));drawField();});
  window.addEventListener("resize",()=>cur&&drawField());select("a75");}
init();
