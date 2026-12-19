// SaveSmart — smooth 2-year tracker
const TOTAL = 730, KEY = 'mysavings_pro_v1', THEME='savesmart_theme';
let state = load() || { startDate: todayISO(), entries: {}, goal: 0 };
let shownTotal = 0;

const $ = id => document.getElementById(id);
const els = { start:$('startDate'), date:$('entryDate'), amt:$('entryAmount'), note:$('entryNote'),
 total:$('statTotal'), days:$('statDays'), pct:$('statPct'), avg:$('statAvg'), streak:$('statStreak'),
 proj:$('statProject'), remain:$('statRemain'), bar:$('progressBar'), ptext:$('progressText'),
 grid:$('grid'), body:$('tableBody'), empty:$('empty'), months:$('monthList'), range:$('rangeLabel'),
 goal:$('goalInput'), goalText:$('goalText'), search:$('search'), fmonth:$('filterMonth'),
 chart:$('chart'), dayLabel:$('dayLabel'), dayHint:$('dayHint'), motivate:$('motivate'), best:$('bestMonth') };

function todayISO(){ const d=new Date(); return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0'); }
function load(){ try{ return JSON.parse(localStorage.getItem(KEY)); }catch{ return null; } }
function save(){ localStorage.setItem(KEY, JSON.stringify(state)); }
function fmt(n){ return '৳'+Number(Math.round(n||0)).toLocaleString('en-IN'); }
function pDate(s){ return new Date(s+'T00:00:00'); }
function dISO(d){ return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0'); }
function addDays(iso,n){ const d=pDate(iso); d.setDate(d.getDate()+n); return dISO(d); }
function idx(d){ return Math.round((pDate(d)-pDate(state.startDate))/86400000)+1; }

function toast(msg, type=''){
  const t=document.createElement('div'); t.className='toast '+type; t.textContent=msg;
  $('toasts').appendChild(t); setTimeout(()=>{t.style.opacity='0'; setTimeout(()=>t.remove(),300);},2600);
}
function shake(el){ el.classList.remove('shake'); void el.offsetWidth; el.classList.add('shake'); }

function init(){
  document.documentElement.dataset.theme = localStorage.getItem(THEME)||'light';
  $('themeBtn').textContent = document.documentElement.dataset.theme==='dark'?'☀️':'🌙';
  els.start.value=state.startDate; els.date.value=todayISO(); els.goal.value=state.goal||'';
  buildMonths(); bind(); updateHint(); render(true);
}
function bind(){
  $('themeBtn').onclick=()=>{ const n=document.documentElement.dataset.theme==='dark'?'light':'dark';
    document.documentElement.dataset.theme=n; localStorage.setItem(THEME,n); $('themeBtn').textContent=n==='dark'?'☀️':'🌙'; drawChart(); };
  $('btnAdd').onclick=add; els.amt.onkeydown=e=>{ if(e.key==='Enter') add(); }; els.note.onkeydown=e=>{ if(e.key==='Enter') add(); };
  $('btnToday').onclick=()=>{ els.date.value=todayISO(); updateHint(); };
  els.date.onchange=updateHint; els.start.onchange=()=>{ if(!els.start.value) return; state.startDate=els.start.value; save(); buildMonths(); updateHint(); render(); toast('Day 1 updated 📅','ok'); };
  els.amt.onfocus=()=>els.amt.select();
  $('amtMinus').onclick=()=>{ els.amt.value=Math.max(0,(Number(els.amt.value||0)-10)); };
  $('amtPlus').onclick=()=>{ els.amt.value=(Number(els.amt.value||0)+10); };
  document.querySelectorAll('.pills button').forEach(b=>b.onclick=()=>{ els.amt.value=(Number(els.amt.value||0)+Number(b.dataset.amt));
    b.classList.add('active'); setTimeout(()=>b.classList.remove('active'),300); els.amt.focus(); });
  $('btnGoal').onclick=()=>{ state.goal=Number(els.goal.value||0); save(); render(); toast(state.goal?'Goal set! You can do it 🎯':'Goal cleared','ok'); };
  $('btnReset').onclick=()=>{ if(confirm('Delete all data and start fresh?')){ state={startDate:todayISO(),entries:{},goal:0}; shownTotal=0; save(); init(); toast('Fresh start 🌱'); } };
  $('btnCSV').onclick=exportCSV; $('btnExport').onclick=exportCSV; $('btnTXT').onclick=exportTXT; $('btnJSON').onclick=exportJSON;
  $('fileRestore').onchange=restore;
  els.search.oninput=renderTable; els.fmonth.onchange=renderTable;
}
function updateHint(){
  const d = els.date.value; if(!d) return;
  const i = idx(d), e = state.entries[d];
  els.dayHint.textContent = (i>=1&&i<=TOTAL)
    ? `→ Day ${i} of 730` + (e? ` • already ৳${e.amount.toLocaleString('en-IN')} saved` : ` • new day ✨`)
    : `→ Pick between ${state.startDate} and ${addDays(state.startDate,729)}`;
}
function add(){
  const d=els.date.value, a=Number(els.amt.value);
  if(!d){ shake(els.date); return toast('Pick a date first 📅','err'); }
  if(!a||a<=0){ shake(els.amt); return toast('Enter amount more than ৳0 💰','err'); }
  const i=idx(d);
  if(i<1||i>TOTAL){ shake(els.date); return toast(`Only Day 1 to Day 730 allowed`,'err'); }
  const prev=state.entries[d]?.amount||0;
  state.entries[d]={amount:prev+a, note:els.note.value||state.entries[d]?.note||''};
  els.amt.value=''; els.note.value=''; save(); updateHint(); render();
  els.amt.focus();
  toast(`Day ${i} saved: ${fmt(a)} 🎉`,'ok');
}
function stats(){
  const e=Object.entries(state.entries);
  const total=e.reduce((s,[,v])=>s+v.amount,0), days=e.length, avg=days?total/days:0;
  let streak=0, cur=todayISO();
  if(!state.entries[cur]){ const past=e.map(([k])=>k).filter(k=>k<=cur).sort(); cur=past[past.length-1]; }
  while(cur&&state.entries[cur]){ streak++; cur=addDays(cur,-1); }
  return {total,days,avg,streak,proj:avg*TOTAL};
}
function countUp(to){
  const from=shownTotal, t0=performance.now(), dur=700;
  function f(t){ const p=Math.min(1,(t-t0)/dur), e2=1-Math.pow(1-p,3);
    els.total.textContent=fmt(from+(to-from)*e2); if(p<1) requestAnimationFrame(f); else shownTotal=to; }
  requestAnimationFrame(f);
}
function render(first){
  const s=stats();
  if(first){ shownTotal=0; }
  countUp(s.total);
  const todayIdx=Math.min(Math.max(idx(todayISO()),1),TOTAL);
  els.dayLabel.textContent=`Day ${todayIdx} of 730`;
  els.range.textContent=`${state.startDate} → ${addDays(state.startDate,729)}`;
  els.days.textContent=`${s.days} / ${TOTAL}`;
  els.pct.textContent=`${Math.round(s.days/TOTAL*100)}% done`;
  els.avg.textContent=fmt(s.avg); els.streak.textContent=`🔥 ${s.streak} day streak`;
  els.proj.textContent=fmt(s.proj);
  const g=Number(state.goal||0);
  if(g>0){ const p=Math.min(100,s.total/g*100);
    requestAnimationFrame(()=>els.bar.style.width=p+'%');
    els.ptext.textContent=`${p.toFixed(1)}% of ${fmt(g)}`;
    els.remain.textContent=`Left: ${fmt(Math.max(0,g-s.total))}`;
    const left=Math.max(1,TOTAL-s.days);
    els.goalText.textContent=`Need ${fmt(Math.ceil(Math.max(0,g-s.total)/left))}/day for ${left} days left.`;
  } else { els.bar.style.width='0%'; els.ptext.textContent='Set a goal below to see your progress 💛';
    els.remain.textContent='Set a goal 🎯'; els.goalText.textContent='Tip: ৳1,00,000 in 730 days = only ৳137/day.'; }
  els.motivate.textContent = s.days===0? 'Start with ৳10 today — small steps, big future 🌱'
    : s.streak>=7? `Amazing! ${s.streak}-day streak — you're unstoppable 🔥`
    : s.total>=(g&&g*0.5)? 'Halfway hero! Keep going 💪' : 'Every taka counts. Keep the chain going ✨';
  renderGrid(); renderMonths(); renderTable(); drawChart();
}
function renderGrid(){
  els.grid.innerHTML=''; const t=todayISO(), frag=document.createDocumentFragment();
  for(let i=1;i<=TOTAL;i++){ const d=addDays(state.startDate,i-1), e=state.entries[d];
    const b=document.createElement('button'); b.className='day'+(e?' filled':'')+(d===t?' today':'');
    b.textContent=i; b.title=`Day ${i} • ${d} • ${e?fmt(e.amount):'— tap to add'}`;
    b.onclick=()=>{ els.date.value=d; updateHint(); els.amt.focus(); document.querySelector('.add-card').scrollIntoView({behavior:'smooth',block:'center'}); };
    frag.appendChild(b); }
  els.grid.appendChild(frag);
}
function renderMonths(){
  let best='',bestV=0,html='';
  const ref=pDate(state.startDate);
  for(let m=0;m<24;m++){ const d=new Date(ref); d.setMonth(d.getMonth()+m);
    const key=`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}`;
    let tot=0,cnt=0; for(const [dt,v] of Object.entries(state.entries)) if(dt.startsWith(key)){tot+=v.amount;cnt++;}
    if(tot>0){ html+=`<div class="mchip">📅 ${key}<b>${fmt(tot)}</b></div>`; if(tot>bestV){bestV=tot;best=key;} } }
  els.months.innerHTML=html||'<p class="muted small">Monthly totals will slide in here…</p>';
  els.best.textContent=best?`⭐ Best: ${best} (${fmt(bestV)})`:'';
}
function buildMonths(){
  els.fmonth.innerHTML='<option value="">All months</option>';
  const ref=pDate(state.startDate);
  for(let m=0;m<24;m++){ const d=new Date(ref); d.setMonth(d.getMonth()+m);
    const key=`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}`;
    const o=document.createElement('option'); o.value=key; o.textContent=key; els.fmonth.appendChild(o); }
}
function renderTable(){
  const q=(els.search.value||'').toLowerCase(), fm=els.fmonth.value;
  const rows=Object.entries(state.entries)
    .filter(([d,v])=>(!fm||d.startsWith(fm))&&(!q||String(v.amount).includes(q)||(v.note||'').toLowerCase().includes(q)||d.includes(q)))
    .sort((a,b)=>a[0]<b[0]?1:-1);
  els.body.innerHTML='';
  const frag=document.createDocumentFragment();
  rows.slice(0,300).forEach(([d,v])=>{ const tr=document.createElement('tr');
    const safe=(v.note||'').replace(/</g,'&lt;');
    tr.innerHTML=`<td><b>${idx(d)}</b></td><td>${d}</td><td><b>${fmt(v.amount)}</b></td><td>${safe}</td>`;
    const td=document.createElement('td'), del=document.createElement('button');
    del.className='del'; del.textContent='✕'; del.title='Delete';
    del.onclick=()=>{ if(confirm(`Delete Day ${idx(d)} (${fmt(v.amount)})?`)){ delete state.entries[d]; save(); render(); toast('Deleted','ok'); } };
    td.appendChild(del); tr.appendChild(td); frag.appendChild(tr); });
  els.body.appendChild(frag);
  els.empty.style.display=rows.length?'none':'block';
}
function drawChart(){
  const c=els.chart, ctx=c.getContext('2d'), dpr=window.devicePixelRatio||1;
  const W=c.clientWidth*dpr, H=220*dpr; c.width=W; c.height=H;
  ctx.clearRect(0,0,W,H);
  let cum=0; const pts=[];
  for(let i=1;i<=TOTAL;i++){ const d=addDays(state.startDate,i-1); if(state.entries[d]) cum+=state.entries[d].amount; pts.push(cum); }
  const max=Math.max(...pts,Number(state.goal||0),1), padL=14*dpr, padB=18*dpr, padT=16*dpr;
  const X=i=>padL+(i/(TOTAL-1))*(W-padL-10*dpr), Y=v=>H-padB-(v/max)*(H-padB-padT);
  ctx.strokeStyle=getComputedStyle(document.documentElement).getPropertyValue('--line')||'#eee';
  for(let g=0;g<=4;g++){ const y=padT+(H-padB-padT)*g/4; ctx.beginPath(); ctx.moveTo(padL,y); ctx.lineTo(W-6,y); ctx.lineWidth=1; ctx.stroke(); }
  if(state.goal>0){ ctx.setLineDash([7,6]); ctx.strokeStyle='#f59e0b'; ctx.lineWidth=2*dpr;
    ctx.beginPath(); ctx.moveTo(padL,Y(state.goal)); ctx.lineTo(W-6,Y(state.goal)); ctx.stroke(); ctx.setLineDash([]);
    ctx.fillStyle='#b45309'; ctx.font=`${11*dpr}px sans-serif`; ctx.fillText('GOAL '+fmt(state.goal),padL+4,Y(state.goal)-6*dpr); }
  const grad=ctx.createLinearGradient(0,padT,0,H-padB);
  grad.addColorStop(0,'rgba(108,92,231,.35)'); grad.addColorStop(1,'rgba(108,92,231,0)');
  ctx.beginPath(); pts.forEach((v,i)=>i?ctx.lineTo(X(i),Y(v)):ctx.moveTo(X(i),Y(v)));
  ctx.lineTo(X(TOTAL-1),H-padB); ctx.lineTo(X(0),H-padB); ctx.closePath(); ctx.fillStyle=grad; ctx.fill();
  ctx.beginPath(); pts.forEach((v,i)=>i?ctx.lineTo(X(i),Y(v)):ctx.moveTo(X(i),Y(v)));
  ctx.strokeStyle='#6c5ce7'; ctx.lineWidth=2.5*dpr; ctx.lineJoin='round'; ctx.stroke();
  if(cum>0){ ctx.beginPath(); ctx.arc(X(TOTAL-1),Y(cum),5*dpr,0,7); ctx.fillStyle='#6c5ce7'; ctx.fill();
    ctx.beginPath(); ctx.arc(X(TOTAL-1),Y(cum),9*dpr,0,7); ctx.strokeStyle='rgba(108,92,231,.3)'; ctx.lineWidth=3*dpr; ctx.stroke(); }
}
function download(name,content,type){ const a=document.createElement('a');
  a.href=URL.createObjectURL(new Blob([content],{type})); a.download=name; a.click(); setTimeout(()=>URL.revokeObjectURL(a.href),2000); }
function exportCSV(){ const s=stats(); let csv='Day,Date,Amount,Note,Total\n',cum=0;
  for(let i=1;i<=TOTAL;i++){ const d=addDays(state.startDate,i-1),e=state.entries[d]; if(e)cum+=e.amount;
    csv+=`${i},${d},${e?e.amount:0},"${(e?.note||'').replace(/"/g,'""')}",${cum}\n`; }
  csv+=`\nTotal,${s.total}\nDays,${s.days}\nGoal,${state.goal||0}\n`; download('savesmart-2year.csv',csv,'text/csv'); toast('Excel file downloaded 📗','ok'); }
function exportTXT(){ const s=stats();
  download('savesmart-report.txt',`SAVESMART — 2 YEAR REPORT\n${state.startDate} to ${addDays(state.startDate,729)}\n--------------------------\nTotal: ${fmt(s.total)}\nDays: ${s.days}/${TOTAL}\nAvg: ${fmt(s.avg)}\nProjected: ${fmt(s.proj)}\nGoal: ${fmt(state.goal||0)}\n--------------------------\n`+Object.entries(state.entries).sort().map(([d,v])=>`Day ${idx(d)} | ${d} | ${fmt(v.amount)} | ${v.note||''}`).join('\n'),'text/plain'); toast('Report downloaded 📝','ok'); }
function exportJSON(){ download('savesmart-backup.json',localStorage.getItem(KEY)||'{}','application/json'); toast('Backup saved 💾','ok'); }
function restore(e){ const f=e.target.files[0]; if(!f)return; const r=new FileReader();
  r.onload=()=>{ try{ state=JSON.parse(r.result); save(); init(); toast('Backup restored ✅','ok'); }catch{ toast('Invalid backup file','err'); } }; r.readAsText(f); }
window.addEventListener('resize',()=>drawChart());
init();
