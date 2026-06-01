/* app.js — Full application logic for ServiceNow L1 ITSM Practice Portal */

/* ── STATE ── */
let curView='dashboard', curDetail=null, curDPTab='details';
let iView='list', tCat='All', kbCat='All', kbCatEl=null;
let sortCol='opened', sortAsc=false, curPage=1;
const PAGE=8, doneTasks=new Set();

/* ── CLOCK ── */
function updateClock(){
  const el=document.getElementById('live-time'); if(!el) return;
  const n=new Date();
  el.textContent=n.toLocaleTimeString('en-GB',{hour:'2-digit',minute:'2-digit',second:'2-digit'})+' — '+n.toLocaleDateString('en-GB',{weekday:'long',day:'numeric',month:'long',year:'numeric'});
}
setInterval(updateClock,1000); updateClock();

/* ── INIT ── */
window.addEventListener('DOMContentLoaded',()=>{
  renderNotifs(); renderDash(); renderQuickFilters(); renderInc();
  updateTaskProg(); updateSbProgress();
});

/* ══ NAVIGATION ══ */
function nav(v,el){
  document.querySelectorAll('.view').forEach(x=>x.classList.remove('show'));
  const target=document.getElementById('v-'+v);
  if(target) target.classList.add('show');
  curView=v;
  document.querySelectorAll('.tnav,.sbl').forEach(n=>n.classList.remove('active'));
  document.querySelectorAll('[data-v="'+v+'"]').forEach(n=>n.classList.add('active'));
  closeDP(); closeDrops();
  const renders={dashboard:renderDash,incidents:renderInc,tasks:renderTasks,changes:renderChanges,problems:renderProblems,assets:renderAssets,cmdb:renderCMDB,catalog:renderCatalog,kb:renderKB,sla:renderSLA,reports:renderReports,perf:renderPerf};
  if(renders[v]) renders[v]();
}
function toggleSidebar(){ document.getElementById('sidebar')?.classList.toggle('collapsed'); }

/* ══ DROPDOWNS ══ */
function toggleUMenu(){ document.getElementById('udropdown').classList.toggle('show'); document.getElementById('notif-panel').classList.remove('show'); }
function toggleNotif(){ document.getElementById('notif-panel').classList.toggle('show'); document.getElementById('udropdown').classList.remove('show'); }
function closeDrops(){ document.getElementById('udropdown')?.classList.remove('show'); document.getElementById('notif-panel')?.classList.remove('show'); document.getElementById('search-results')?.classList.remove('show'); }
function clearNotifs(){ document.querySelectorAll('.notif-item').forEach(n=>n.classList.remove('unread')); document.getElementById('nb-dot')?.remove(); toast('All notifications cleared','success'); }
document.addEventListener('click',e=>{ if(!e.target.closest('.user-pill')&&!e.target.closest('#udropdown')) document.getElementById('udropdown')?.classList.remove('show'); if(!e.target.closest('.tb-icon-btn')&&!e.target.closest('#notif-panel')) document.getElementById('notif-panel')?.classList.remove('show'); if(!e.target.closest('.global-search')&&!e.target.closest('#search-results')) document.getElementById('search-results')?.classList.remove('show'); });

function renderNotifs(){
  const el=document.getElementById('notif-list'); if(!el) return;
  el.innerHTML=NOTIFS.map(n=>`<div class="notif-item ${n.unread?'unread':''}"><div class="notif-ico" style="background:${n.ibg}"><i class="ti ${n.icon}" style="color:${n.ic};font-size:15px"></i></div><div><div class="notif-title">${n.title}</div><div class="notif-sub">${n.sub}</div></div></div>`).join('');
}

/* ══ TOAST ══ */
function toast(msg,type='info',ms=3500){
  const icons={success:'ti-check',error:'ti-x',info:'ti-info-circle',warning:'ti-alert-triangle'};
  const rack=document.getElementById('toast-rack');
  const t=document.createElement('div');
  t.className='toast-msg '+type;
  t.innerHTML=`<i class="ti ${icons[type]||'ti-info-circle'}"></i><span>${msg}</span>`;
  rack.appendChild(t);
  setTimeout(()=>{ t.style.opacity='0'; t.style.transform='translateX(30px)'; t.style.transition='all .3s'; setTimeout(()=>t.remove(),320); },ms);
}

/* ══ BADGE HELPERS ══ */
function priB(p){ const m={Critical:'bc-crit',High:'bc-high',Medium:'bc-med',Low:'bc-low'}; return `<span class="badge-chip ${m[p]||'bc-med'}">${p}</span>`; }
function statB(s){ const m={open:'bc-open',inprogress:'bc-inp',pending:'bc-pend',resolved:'bc-res',closed:'bc-cls',Approved:'bc-res','Pending CAB':'bc-pend',Implementing:'bc-inp','In Review':'bc-inp','In Use':'bc-res',Active:'bc-res',Fault:'bc-open',Available:'bc-pend','In Repair':'bc-inp','Root Cause Analysis':'bc-pend','Known Error':'bc-inp',Investigation:'bc-open'}; const lbl=s==='inprogress'?'In Progress':s; return `<span class="badge-chip ${m[s]||'bc-cls'}">${lbl}</span>`; }
function catB(c){ const m={Network:'bc-net',Hardware:'bc-hw',Software:'bc-sw',Access:'bc-acc',Security:'bc-sec',Email:'bc-email',Telephony:'bc-tel',Printing:'bc-print'}; return `<span class="badge-chip ${m[c]||'bc-acc'}">${c}</span>`; }
function lvlB(l){ const m={Beginner:'bc-beg',Intermediate:'bc-int',Advanced:'bc-adv'}; return `<span class="badge-chip ${m[l]||'bc-int'}">${l}</span>`; }
function slaW(sla,slaC){ const cls=slaC==='br'?'sla-br':slaC==='warn'?'sla-warn':'sla-ok'; return `<div class="sla-wrap ${cls}"><div class="sla-bar"><div class="sla-fill" style="width:${Math.min(sla,100)}%"></div></div><span class="sla-num">${sla}%</span></div>`; }
function avW(a,av){ if(!a) return '<span style="font-size:11px;color:var(--txt3)">—</span>'; return `<div class="av-wrap"><div class="av ${av}">${a}</div><span style="font-size:12px;color:var(--txt2)">${a}</span></div>`; }

/* ══ DASHBOARD ══ */
function renderDash(){
  const open=INCIDENTS.filter(i=>i.status==='open').length;
  const inp=INCIDENTS.filter(i=>i.status==='inprogress').length;
  const brk=INCIDENTS.filter(i=>i.slaC==='br').length;
  const res=INCIDENTS.filter(i=>i.status==='resolved').length;
  const kpi=document.getElementById('dash-kpi'); if(!kpi) return;
  kpi.innerHTML=`
    <div class="kpi-card red"><div class="kpi-top"><div class="kpi-icon" style="background:var(--red-l)"><i class="ti ti-flame" style="color:var(--red)"></i></div><span class="kpi-trend dn">⚠ ${brk} breached</span></div><div class="kpi-val">${brk}</div><div class="kpi-lbl">SLA Breaches</div></div>
    <div class="kpi-card orange"><div class="kpi-top"><div class="kpi-icon" style="background:var(--orange-l)"><i class="ti ti-ticket" style="color:var(--orange)"></i></div><span class="kpi-trend dn">↑ ${open+inp}</span></div><div class="kpi-val">${open+inp}</div><div class="kpi-lbl">Open Incidents</div></div>
    <div class="kpi-card blue"><div class="kpi-top"><div class="kpi-icon" style="background:var(--blue-l)"><i class="ti ti-clock" style="color:var(--blue)"></i></div><span class="kpi-trend neu">→</span></div><div class="kpi-val">4.2h</div><div class="kpi-lbl">Avg Resolution</div></div>
    <div class="kpi-card green"><div class="kpi-top"><div class="kpi-icon" style="background:var(--green-l)"><i class="ti ti-check" style="color:var(--green)"></i></div><span class="kpi-trend up">↑ ${res}</span></div><div class="kpi-val">${res}</div><div class="kpi-lbl">Resolved Today</div></div>`;
  const days=['Mon','Tue','Wed','Thu','Fri','Sat','Sun'],vols=[18,24,19,31,22,8,14],maxV=Math.max(...vols);
  const vc=document.getElementById('vol-chart');
  if(vc) vc.innerHTML=`<div class="col-chart">${days.map((d,i)=>`<div class="col-wrap"><div class="col-bar" style="height:${Math.round((vols[i]/maxV)*160)}px;background:${i===3?'var(--blue)':'var(--blue-m)'}"></div><span class="col-lbl">${d}</span></div>`).join('')}</div>`;
  const cats=[{l:'Network',v:32,c:'#1b6ef3'},{l:'Software',v:28,c:'#6d28d9'},{l:'Hardware',v:18,c:'#b45309'},{l:'Access',v:14,c:'#137333'},{l:'Security',v:8,c:'#c0392b'}];
  const cc=document.getElementById('cat-chart');
  if(cc) cc.innerHTML=`<div class="bar-chart-v">${cats.map(c=>`<div class="bcv-row"><span class="bcv-label">${c.l}</span><div class="bcv-track"><div class="bcv-fill" style="width:${c.v*3.8}px;background:${c.c}"></div></div><span class="bcv-val">${c.v}</span></div>`).join('')}</div>`;
  const dm=document.getElementById('dash-mine');
  if(dm) dm.innerHTML=INCIDENTS.filter(i=>i.status!=='resolved'&&i.status!=='closed').slice(0,5).map(t=>`<div class="mini-row" onclick="openDP('${t.id}')"><span class="mini-row-id">${t.id}</span><span class="mini-row-title">${t.title}</span>${priB(t.priority)}</div>`).join('');
  const ds=document.getElementById('dash-sla');
  const atRisk=INCIDENTS.filter(i=>i.slaC!=='ok'&&i.status!=='resolved'&&i.status!=='closed');
  document.getElementById('sla-risk-count').textContent=atRisk.length;
  if(ds) ds.innerHTML=atRisk.length?atRisk.map(t=>`<div class="mini-row" onclick="openDP('${t.id}')"><span class="mini-row-id">${t.id}</span><span class="mini-row-title">${t.title}</span>${slaW(t.sla,t.slaC)}</div>`).join(''):'<p style="font-size:13px;color:var(--txt3);padding:12px 16px">No SLA risks. ✓</p>';
  const da=document.getElementById('dash-activity');
  const acts=[{ico:'ti-check',c:'#137333',bg:'#e6f4ea',txt:'INC2044 resolved by You — account unlocked',t:'35 min ago'},{ico:'ti-arrow-up',c:'#6d28d9',bg:'#ede9fe',txt:'INC2048 escalated to Network Tier 2',t:'1h ago'},{ico:'ti-ticket',c:'#1b6ef3',bg:'#e8f0fe',txt:'INC2041 opened — BSOD on Dell Precision',t:'8h ago'},{ico:'ti-book-2',c:'#b45309',bg:'#fef3c7',txt:'KB0418 updated — Ransomware runbook',t:'2h ago'}];
  if(da) da.innerHTML=acts.map(a=>`<div class="mini-row"><div class="av" style="background:${a.bg};color:${a.c};width:24px;height:24px;flex-shrink:0"><i class="ti ${a.ico}" style="font-size:13px"></i></div><span class="mini-row-title">${a.txt}</span><span class="mini-row-time">${a.t}</span></div>`).join('');
}

/* ══ INCIDENTS ══ */
function renderQuickFilters(){
  const el=document.getElementById('inc-quick-filters'); if(!el) return;
  const open=INCIDENTS.filter(i=>i.status==='open').length;
  const p1=INCIDENTS.filter(i=>i.priority==='Critical').length;
  const p2=INCIDENTS.filter(i=>i.priority==='High').length;
  const unassigned=INCIDENTS.filter(i=>!i.assignee).length;
  const breach=INCIDENTS.filter(i=>i.slaC==='br').length;
  const filters=[{id:'qf-all',lbl:'All',count:INCIDENTS.length},{id:'qf-open',lbl:'Open',count:open},{id:'qf-p1',lbl:'P1 Critical',count:p1},{id:'qf-p2',lbl:'P2 High',count:p2},{id:'qf-unassigned',lbl:'Unassigned',count:unassigned},{id:'qf-breach',lbl:'SLA Breach',count:breach}];
  el.innerHTML=filters.map((f,i)=>`<div class="qf-pill ${i===0?'active':''}" id="${f.id}" onclick="applyQF(this,'${f.id}')">${f.lbl}<span class="qf-count">${f.count}</span></div>`).join('');
}
function applyQF(el,id){
  document.querySelectorAll('.qf-pill').forEach(p=>p.classList.remove('active'));
  el.classList.add('active');
  const s=document.getElementById('fstat'), p=document.getElementById('fpri');
  if(s) s.value=''; if(p) p.value='';
  if(id==='qf-p1'&&p) p.value='Critical';
  else if(id==='qf-p2'&&p) p.value='High';
  else if(id==='qf-open'&&s) s.value='open';
  filterInc();
}
function filterInc(){
  const q=(document.getElementById('isearch')?.value||'').toLowerCase();
  const pri=document.getElementById('fpri')?.value||'';
  const stat=document.getElementById('fstat')?.value||'';
  const cat=document.getElementById('fcat')?.value||'';
  const assign=document.getElementById('fassign')?.value||'';
  let list=INCIDENTS.filter(i=>(!q||i.id.toLowerCase().includes(q)||i.title.toLowerCase().includes(q)||(i.user||'').toLowerCase().includes(q))&&(!pri||i.priority===pri)&&(!stat||i.status===stat)&&(!cat||i.cat===cat)&&(!assign||i.assignee===assign));
  document.getElementById('inc-count').textContent=list.length+' results';
  curPage=1;
  renderIncTable(list); renderIncCards(list); renderKanban(list);
  return list;
}
function renderInc(){ filterInc(); }

function renderIncTable(list){
  const tbody=document.getElementById('inc-tbody'); if(!tbody) return;
  const start=(curPage-1)*PAGE, page=list.slice(start,start+PAGE);
  tbody.innerHTML=page.map(t=>`
    <tr onclick="openDP('${t.id}')" class="${curDetail&&curDetail.id===t.id?'sel':''}">
      <td><input type="checkbox" onclick="event.stopPropagation()"/></td>
      <td><span class="tid">${t.id}</span></td>
      <td class="t-title-cell"><div class="ttitle">${t.title.length>52?t.title.slice(0,52)+'…':t.title}</div><div class="tsub">${t.dept||''} · ${t.user||''}</div></td>
      <td>${priB(t.priority)}</td><td>${catB(t.cat)}</td><td>${statB(t.status)}</td>
      <td>${avW(t.assignee,t.av)}</td><td>${slaW(t.sla,t.slaC)}</td>
      <td style="font-size:11px;color:var(--txt3);font-family:var(--mono)">${t.opened}</td>
      <td><div class="act-btns">
        <button class="btn btn-xs btn-outline" onclick="event.stopPropagation();openDP('${t.id}')"><i class="ti ti-eye"></i></button>
        <button class="btn btn-xs btn-success" onclick="event.stopPropagation();resolveInc('${t.id}')"><i class="ti ti-check"></i></button>
        <button class="btn btn-xs btn-danger" onclick="event.stopPropagation();openModal('escalate','${t.id}')"><i class="ti ti-arrow-up"></i></button>
      </div></td>
    </tr>`).join('');
  const sh=document.getElementById('tbl-showing');
  if(sh) sh.textContent=list.length?`Showing ${start+1}–${Math.min(start+PAGE,list.length)} of ${list.length}`:'No results';
  renderPages(list.length);
}
function renderIncCards(list){
  const g=document.getElementById('inc-cgrid'); if(!g) return;
  g.innerHTML=list.map(t=>`
    <div class="inc-card ${t.priority}" onclick="openDP('${t.id}')">
      <div class="inc-card-id">${t.id}</div>
      <div class="inc-card-title">${t.title}</div>
      <div style="display:flex;gap:5px;flex-wrap:wrap;margin-bottom:10px">${priB(t.priority)}${catB(t.cat)}${statB(t.status)}</div>
      ${slaW(t.sla,t.slaC)}
      <div class="inc-card-footer">${avW(t.assignee,t.av)}<span style="font-size:11px;color:var(--txt3);font-family:var(--mono)">${t.opened}</span></div>
    </div>`).join('');
}
function renderKanban(list){
  const board=document.getElementById('kanban-board'); if(!board) return;
  const cols=['open','inprogress','pending','resolved','closed'];
  const labels={open:'Open',inprogress:'In Progress',pending:'Pending',resolved:'Resolved',closed:'Closed'};
  const colors={open:'var(--red)',inprogress:'var(--orange)',pending:'var(--purple)',resolved:'var(--green)',closed:'var(--txt3)'};
  board.innerHTML=cols.map(s=>{
    const cards=list.filter(t=>t.status===s);
    return `<div class="kanban-col">
      <div class="kanban-col-hdr"><span class="kanban-col-title" style="color:${colors[s]}">${labels[s]}</span><span class="kanban-count">${cards.length}</span></div>
      ${cards.map(t=>`<div class="kanban-card" onclick="openDP('${t.id}')"><div class="kanban-card-id">${t.id}</div><div class="kanban-card-title">${t.title}</div><div style="display:flex;gap:4px;flex-wrap:wrap">${priB(t.priority)}${slaW(t.sla,t.slaC)}</div></div>`).join('')}
      ${!cards.length?'<p style="font-size:12px;color:var(--txt4);text-align:center;padding:16px">Empty</p>':''}
    </div>`;
  }).join('');
}
function renderPages(total){
  const pages=Math.ceil(total/PAGE), pg=document.getElementById('pages');
  if(!pg) return;
  if(pages<=1){pg.innerHTML='';return;}
  pg.innerHTML='';
  for(let i=1;i<=pages;i++){
    const b=document.createElement('button');
    b.className='pbn'+(i===curPage?' active':'');
    b.textContent=i; b.onclick=()=>{ curPage=i; filterInc(); };
    pg.appendChild(b);
  }
}
function setIV(v){
  iView=v;
  document.getElementById('inc-list-view').style.display=v==='list'?'block':'none';
  document.getElementById('inc-card-view').style.display=v==='cards'?'block':'none';
  document.getElementById('inc-kanban-view').style.display=v==='kanban'?'block':'none';
  ['vl-btn','vc-btn','vk-btn'].forEach(id=>document.getElementById(id)?.classList.remove('active'));
  const map={list:'vl-btn',cards:'vc-btn',kanban:'vk-btn'};
  document.getElementById(map[v])?.classList.add('active');
}
function sortBy(col){ if(sortCol===col) sortAsc=!sortAsc; else{sortCol=col;sortAsc=true;} INCIDENTS.sort((a,b)=>{ let va=a[col]||'',vb=b[col]||''; return (va<vb?-1:va>vb?1:0)*(sortAsc?1:-1); }); filterInc(); }
function selectAll(cb){ document.querySelectorAll('#inc-tbody input[type=checkbox]').forEach(c=>c.checked=cb.checked); }
function exportCSV(){ toast('Exporting incident data to CSV…','info'); setTimeout(()=>toast('Export complete — check your Downloads folder','success'),1800); }
function resolveInc(id){ const t=INCIDENTS.find(x=>x.id===id); if(!t) return; t.status='resolved'; t.sla=100; t.slaC='ok'; closeDP(); filterInc(); renderDash(); toast(id+' marked resolved — CSAT survey sent to user.','success'); }

/* ══ DETAIL PANEL ══ */
function openDP(id){
  const t=INCIDENTS.find(x=>x.id===id); if(!t) return;
  curDetail=t;
  document.getElementById('detail-panel').classList.add('open');
  document.getElementById('dp-head').innerHTML=`
    <div class="dp-id-row"><span class="tid">${t.id}</span><button class="dp-close-btn" onclick="closeDP()"><i class="ti ti-x"></i></button></div>
    <div class="dp-title">${t.title}</div>
    <div class="dp-badge-row">${priB(t.priority)}${catB(t.cat)}${statB(t.status)}</div>`;
  showDPTab('details',document.querySelector('.dp-tab'));
}
function closeDP(){ document.getElementById('detail-panel')?.classList.remove('open'); curDetail=null; }
function showDPTab(tab,el){
  curDPTab=tab;
  document.querySelectorAll('.dp-tab').forEach(t=>t.classList.remove('active'));
  if(el) el.classList.add('active');
  else{ const tabs=document.querySelectorAll('.dp-tab'); const idx={details:0,steps:1,timeline:2,related:3}; if(tabs[idx[tab]]) tabs[idx[tab]].classList.add('active'); }
  const t=curDetail; if(!t) return;
  const body=document.getElementById('dp-body'); if(!body) return;
  if(tab==='details') body.innerHTML=`
    <div class="dp-sec"><div class="dp-sec-label">Ticket Details</div>
      ${[['Opened',t.opened],['User',t.user||'N/A'],['Department',t.dept||'N/A'],['Assignee',t.assignee||'Unassigned'],['Impact',t.impact||'N/A']].map(([l,v])=>`<div class="dp-meta"><span class="dp-meta-lbl">${l}</span><span class="dp-meta-val">${v}</span></div>`).join('')}
      <div class="dp-meta"><span class="dp-meta-lbl">SLA Status</span><span class="dp-meta-val">${slaW(t.sla,t.slaC)}</span></div>
    </div>
    <div class="dp-sec"><div class="dp-sec-label">Description</div><div class="dp-desc-box">${t.desc}</div></div>`;
  else if(tab==='steps') body.innerHTML=`
    <div class="dp-sec"><div class="dp-sec-label">Resolution Steps</div>
      <ul class="dp-step-list">${t.steps.map((s,i)=>`<li class="dp-step"><span class="dp-sn">${i+1}</span><span>${s}</span></li>`).join('')}</ul>
    </div>`;
  else if(tab==='timeline') body.innerHTML=`
    <div class="dp-sec"><div class="dp-sec-label">Activity Timeline</div>
      <div class="tl-wrap">${t.events.map((e,i)=>`
        <div class="tl-row"><div class="tl-col">
          <div class="tl-dot" style="border-color:${e.c};background:${e.c}33"></div>
          ${i<t.events.length-1?'<div class="tl-line"></div>':''}
        </div><div class="tl-content"><div class="tl-event">${e.e}</div><div class="tl-time">${e.t}</div></div></div>`).join('')}
      </div>
    </div>`;
  else if(tab==='related') body.innerHTML=`
    <div class="dp-sec"><div class="dp-sec-label">Related Articles</div>
      ${KB_ARTS.slice(0,3).map(a=>`<div class="kb-article" onclick="openKBart('${a.id}')" style="padding:11px 14px;margin-bottom:8px"><div class="kb-art-title"><i class="ti ti-file-text" style="color:var(--blue);font-size:15px"></i>${a.title}</div><div class="kb-art-meta"><span>${a.cat}</span><span>👁 ${a.views}</span></div></div>`).join('')}
    </div>`;
}
function dpSave(){ const v=document.getElementById('dp-reply')?.value.trim(); if(!v){toast('Please enter a note first.','warning');return;} toast('Work note saved to ticket.','success'); document.getElementById('dp-reply').value=''; }
function dpSend(){ const v=document.getElementById('dp-reply')?.value.trim(); if(!v){toast('Please enter a reply first.','warning');return;} const type=document.querySelector('input[name="reply-type"]:checked')?.value||'note'; const msgs={note:'Work note saved.',reply:'Reply sent — user notified by email.',diagnostic:'Diagnostic log recorded.'}; toast(msgs[type]||'Sent.','success'); document.getElementById('dp-reply').value=''; }
function closeInc(id){ const t=INCIDENTS.find(x=>x.id===id); if(t) t.status='closed'; closeDP(); filterInc(); renderDash(); toast(id+' closed.','info'); }

/* ══ TASKS ══ */
function filterTasks(){
  const diff=document.getElementById('tdiff')?.value||'';
  const show=document.getElementById('tshow-filter')?.value||'';
  const list=TASKS.filter(t=>(tCat==='All'||t.cat===tCat)&&(!diff||t.level===diff)&&(!show||(show==='done'?doneTasks.has(t.id):!doneTasks.has(t.id))));
  renderTaskList(list); updateTaskProg();
}
function renderTasks(){
  const cats=['All',...new Set(TASKS.map(t=>t.cat))];
  const cf=document.getElementById('tcat-chips');
  if(cf) cf.innerHTML=cats.map(c=>`<div class="chip ${c===tCat?'active':''}" onclick="setTCat('${c}',this)">${c==='All'?'<i class="ti ti-apps" style="font-size:13px"></i>':''} ${c}</div>`).join('');
  filterTasks();
}
function setTCat(cat,el){ tCat=cat; document.querySelectorAll('#tcat-chips .chip').forEach(c=>c.classList.remove('active')); el.classList.add('active'); filterTasks(); }
function renderTaskList(list){
  const wrap=document.getElementById('tasks-container'); if(!wrap) return;
  if(!list.length){ wrap.innerHTML='<div class="card" style="padding:40px;text-align:center;color:var(--txt3)"><i class="ti ti-search" style="font-size:32px;display:block;margin-bottom:10px"></i>No tasks match your filters.</div>'; return; }
  wrap.innerHTML=list.map(t=>{
    const done=doneTasks.has(t.id);
    const open=t._open||false;
    const pct=done?100:0;
    return `<div class="task-card ${done?'done':''} ${open?'open':''}" id="tc-${t.id}">
      <div class="task-prog-strip"><div class="task-prog-bar" style="width:${pct}%;background:${done?'#22c55e':'var(--blue)'}"></div></div>
      <div class="task-head" onclick="toggleTask('${t.id}')">
        <div class="task-ico" style="background:${t.ibg}"><i class="ti ${t.icon}" style="color:${t.ic};font-size:22px"></i></div>
        <div class="task-info">
          <div class="task-name">${t.name}${done?` <span class="badge-chip bc-res" style="font-size:10px">✓ Done</span>`:''}</div>
          <div class="task-desc-short">${t.desc}</div>
          <div class="task-meta">${lvlB(t.level)}<span class="task-est"><i class="ti ti-clock" style="font-size:12px"></i>${t.est}</span><span style="font-size:11px;color:var(--txt3)">${t.steps.length} steps</span>${catB(t.cat)}</div>
        </div>
        <i class="ti ti-chevron-down task-chevron" id="chev-${t.id}"></i>
      </div>
      <div class="task-body" id="tb-${t.id}">
        <div class="tip-box"><i class="ti ti-bulb"></i><div>${t.tip}</div></div>
        ${t.warn?`<div class="warn-box"><i class="ti ti-alert-triangle"></i><div>${t.warn}</div></div>`:''}
        <div class="task-sec">Step-by-Step Procedure (${t.steps.length} steps)</div>
        <ul class="task-steps">${t.steps.map((s,i)=>`<li class="task-step ${done?'done-step':''}" id="st-${t.id}-${i}"><span class="step-num">${done?'✓':(i+1)}</span><span class="step-txt">${s}</span></li>`).join('')}</ul>
        <div class="task-sec">Tools & Systems (${t.tools.length})</div>
        <div class="tools-grid">${t.tools.map(x=>`<div class="tool-item"><i class="ti ${x.icon}" style="color:var(--blue);font-size:16px"></i><div><div class="tool-item-name">${x.name}</div><div class="tool-item-desc">${x.desc}</div>${x.cmd?`<div style="font-family:var(--mono);font-size:10px;color:var(--txt3);margin-top:2px">${x.cmd}</div>`:''}</div></div>`).join('')}</div>
        <div class="task-sec">Learning Outcomes</div>
        <ul class="outcomes-list">${t.outcomes.map(o=>`<li class="outcome-item"><i class="ti ti-circle-check"></i><span>${o}</span></li>`).join('')}</ul>
        <div class="task-act-row">
          <button class="btn btn-primary btn-sm" onclick="openPractice('${t.id}')"><i class="ti ti-player-play"></i>Practice Scenario</button>
          ${!done?`<button class="btn btn-success btn-sm" onclick="markDone('${t.id}')"><i class="ti ti-check"></i>Mark Complete</button>`:`<button class="btn btn-outline btn-sm" disabled><i class="ti ti-check-circle"></i>Completed</button>`}
          <button class="btn btn-outline btn-sm" onclick="toast('Opening related KB articles for: ${t.cat.replace(/'/g,'`')}','info')"><i class="ti ti-book-2"></i>Related KB</button>
          <button class="btn btn-outline btn-sm" onclick="toast('Practice ticket created for: ${t.name.replace(/'/g,'`').replace(/"/g,'`')}','info')"><i class="ti ti-ticket"></i>Create Ticket</button>
        </div>
      </div>
    </div>`;}).join('');
}
function toggleTask(id){
  const t=TASKS.find(x=>x.id===id); if(!t) return;
  t._open=!t._open;
  document.getElementById('tc-'+id)?.classList.toggle('open',t._open);
  document.getElementById('chev-'+id)?.classList.toggle('open',t._open);
  document.getElementById('tb-'+id)?.style && (document.getElementById('tb-'+id).style.display = t._open ? 'block' : '');
}
function markDone(id){
  doneTasks.add(id);
  const t=TASKS.find(x=>x.id===id); if(t) t._open=false;
  renderTasks(); updateTaskProg(); updateSbProgress();
  toast('Task "'+TASKS.find(x=>x.id===id)?.name+'" completed! Great work 🎉','success');
}
function updateTaskProg(){
  const pct=Math.round((doneTasks.size/TASKS.length)*100);
  const fill=document.getElementById('tprog-fill');
  const lbl=document.getElementById('tprog-lbl');
  const pctEl=document.getElementById('tprog-pct');
  if(fill) fill.style.width=pct+'%';
  if(lbl) lbl.textContent=doneTasks.size+' of '+TASKS.length+' complete';
  if(pctEl) pctEl.textContent=pct+'%';
}
function updateSbProgress(){
  const pct=Math.round((doneTasks.size/TASKS.length)*100);
  const fill=document.getElementById('sb-prog-fill');
  const txt=document.getElementById('sb-prog-txt');
  if(fill) fill.style.width=pct+'%';
  if(txt) txt.textContent=doneTasks.size+'/'+TASKS.length;
}
function expandAllTasks(){ TASKS.forEach(t=>{ t._open=true; }); filterTasks(); }
function collapseAllTasks(){ TASKS.forEach(t=>{ t._open=false; }); filterTasks(); }

/* ══ PRACTICE DRAWER ══ */
function openPractice(id){
  const t=TASKS.find(x=>x.id===id); if(!t) return;
  document.getElementById('pd-hdr').innerHTML=`
    <div class="pd-hdr-top"><div><span class="badge-chip bc-acc" style="font-size:10px;margin-bottom:8px">${t.cat}</span>${lvlB(t.level)}<h2 class="pd-title" style="margin-top:8px">Practice: ${t.name}</h2><p style="font-size:13px;color:var(--txt3)">${t.est} · ${t.steps.length} steps · ${t.tools.length} tools</p></div><button class="pd-close" onclick="closePractice()"><i class="ti ti-x"></i></button></div>`;
  document.getElementById('pd-body').innerHTML=`
    <div class="scenario-box"><strong>Scenario:</strong> A user contacts the service desk: "<em>${t.desc}</em>"<br><br><strong>Context:</strong> Monday 9am, you already have 6 open tickets. User sounds stressed. No priority assigned yet.</div>
    <div class="pd-section"><div class="pd-section-title">Step 1 — Initial Response & Triage</div>
      <div class="pd-fgrp"><label class="flbl">What is your FIRST action? Be specific and detailed.</label><textarea class="pd-ftarea" id="pd-ans1" placeholder="Describe exactly what you would do first and why. Include: what you say to the user, what system you open, what information you gather…"></textarea></div>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:12px">
        <div class="pd-fgrp"><label class="flbl">Priority you would assign</label><select class="pd-fselect" id="pd-pri"><option value="">Select priority…</option><option>Critical — P1</option><option>High — P2</option><option>Medium — P3</option><option>Low — P4</option></select></div>
        <div class="pd-fgrp"><label class="flbl">Category</label><select class="pd-fselect" id="pd-cat"><option value="">Select category…</option><option>Network</option><option>Hardware</option><option>Software</option><option>Access</option><option>Security</option><option>Email</option><option>Telephony</option><option>Printing</option></select></div>
      </div>
    </div>
    <div class="pd-section"><div class="pd-section-title">Step 2 — Tools & Diagnostic Steps</div>
      <div class="pd-fgrp"><label class="flbl">Which tools would you open first? (tick all that apply)</label>
        <div class="pd-check-row" id="pd-tools-row">${t.tools.map(x=>`<div class="pd-chk-item" onclick="this.classList.toggle('checked')" data-tool="${x.name}"><i class="ti ${x.icon}" style="font-size:13px"></i>${x.name}</div>`).join('')}</div>
      </div>
      <div class="pd-fgrp"><label class="flbl">Write out your diagnostic commands / steps</label><textarea class="pd-ftarea" id="pd-ans2" placeholder="List the specific commands you would run, steps you would take, and what you would look for in the output…"></textarea></div>
    </div>
    <div class="pd-section"><div class="pd-section-title">Step 3 — Resolution & Documentation</div>
      <div class="pd-fgrp"><label class="flbl">How would you resolve this? What would you tell the user?</label><textarea class="pd-ftarea" id="pd-ans3" placeholder="Describe your resolution steps and the exact message you would send to the user to close the ticket…"></textarea></div>
    </div>
    <div class="pd-fb" id="pd-fb"></div>
    <div class="pd-act-row">
      <button class="btn btn-primary" onclick="checkPractice('${id}')"><i class="ti ti-check"></i>Check My Answer</button>
      <button class="btn btn-outline" onclick="markDone('${id}');closePractice()"><i class="ti ti-trophy"></i>Mark Complete & Close</button>
      <button class="btn btn-outline" onclick="closePractice()"><i class="ti ti-x"></i>Close</button>
    </div>`;
  document.getElementById('practice-overlay').classList.add('show');
}
function closePractice(e){ if(!e||e.target===document.getElementById('practice-overlay')) document.getElementById('practice-overlay').classList.remove('show'); }
function checkPractice(id){
  const t=TASKS.find(x=>x.id===id);
  const a1=document.getElementById('pd-ans1')?.value.trim()||'';
  const a2=document.getElementById('pd-ans2')?.value.trim()||'';
  const a3=document.getElementById('pd-ans3')?.value.trim()||'';
  const fb=document.getElementById('pd-fb'); if(!fb) return;
  if(a1.length<30){ fb.className='pd-fb pd-fb-err show'; fb.innerHTML='<strong>⚠ More detail needed.</strong> Your first response answer needs more detail (at least 30 characters). Describe exactly what you say to the user, what you open, and what information you collect.'; return; }
  const totalLen=a1.length+a2.length+a3.length;
  const score=totalLen>200?'Excellent':'Good';
  const selectedTools=document.querySelectorAll('#pd-tools-row .pd-chk-item.checked').length;
  fb.className='pd-fb pd-fb-ok show';
  fb.innerHTML=`<strong>✓ ${score} answer!</strong><br><br>
    <strong>Expected first step:</strong> <em>${t.steps[0]}</em><br><br>
    <strong>Key tip for this task:</strong> ${t.tip}<br><br>
    <strong>Tools identified:</strong> ${selectedTools} of ${t.tools.length} — ${selectedTools>=Math.floor(t.tools.length/2)?'Good tool selection!':'Try identifying more relevant tools.'}<br><br>
    <strong>Next:</strong> Click "Mark Complete" to record this task as finished and earn your progress credit.`;
}

/* ══ CHANGES ══ */
function renderChanges(){
  const stages=['Drafting','Submitted','CAB Review','Approved','Implementing','Complete'];
  const counts=[1,2,1,3,1,14];
  const icons=['ti-pencil','ti-send','ti-users','ti-check','ti-player-play','ti-circle-check'];
  const bgs=['#e8f0fe','#fef3c7','#ede9fe','#e6f4ea','#e0f2fe','#e6f4ea'];
  const ics=['#1b6ef3','#b45309','#6d28d9','#137333','#0e7490','#137333'];
  const pipe=document.getElementById('chg-pipeline');
  if(pipe) pipe.innerHTML=`<div class="pipeline">${stages.map((s,i)=>`<div class="pipe-stage"><div class="pipe-dot" style="background:${bgs[i]}"><i class="ti ${icons[i]}" style="color:${ics[i]};font-size:16px"></i></div><div class="pipe-label">${s}</div><div class="pipe-count">${counts[i]}</div></div>`).join('')}</div>`;
  const tbody=document.getElementById('chg-tbody'); if(!tbody) return;
  tbody.innerHTML=CHANGES.map(c=>`
    <tr><td><span class="tid">${c.id}</span></td>
      <td><div style="font-weight:500;max-width:250px">${c.title}</div><div style="font-size:11px;color:var(--txt3)">${c.impact}</div></td>
      <td><span class="badge-chip bc-acc">${c.type}</span></td>
      <td>${priB(c.risk)}</td><td>${statB(c.status)}</td>
      <td style="font-size:12px;color:var(--txt2)">${c.by}</td>
      <td style="font-family:var(--mono);font-size:11px;color:var(--txt2)">${c.window}</td>
      <td style="font-size:11px;color:var(--txt2);max-width:160px">${c.impact}</td>
      <td><div class="act-btns">
        <button class="btn btn-xs btn-outline" onclick="toast('Opening RFC ${c.id}','info')"><i class="ti ti-eye"></i>View</button>
        <button class="btn btn-xs btn-primary" onclick="toast('CAB schedule request sent for ${c.id}','success')"><i class="ti ti-calendar"></i>CAB</button>
      </div></td>
    </tr>`).join('');
}

/* ══ PROBLEMS ══ */
function renderProblems(){
  const tbody=document.getElementById('prb-tbody'); if(!tbody) return;
  tbody.innerHTML=PROBLEMS.map(p=>`
    <tr><td><span class="tid">${p.id}</span></td>
      <td style="font-weight:500">${p.title}</td>
      <td>${priB(p.priority)}</td>
      <td><span class="badge-chip bc-open">${p.incidents} linked</span></td>
      <td>${statB(p.status)}</td>
      <td style="font-size:12px;color:var(--txt2)">${p.group}</td>
      <td style="font-size:12px;color:var(--txt2);max-width:220px">${p.rc}</td>
      <td><button class="btn btn-xs btn-primary" onclick="toast('Opening ${p.id}','info')"><i class="ti ti-eye"></i>View</button></td>
    </tr>`).join('');
}

/* ══ ASSETS ══ */
function renderAssets(){
  const kpi=document.getElementById('ast-kpi');
  if(kpi) kpi.innerHTML=`
    <div class="kpi-card blue"><div class="kpi-top"><div class="kpi-icon" style="background:var(--blue-l)"><i class="ti ti-device-laptop" style="color:var(--blue)"></i></div></div><div class="kpi-val">248</div><div class="kpi-lbl">Total Assets</div></div>
    <div class="kpi-card green"><div class="kpi-top"><div class="kpi-icon" style="background:var(--green-l)"><i class="ti ti-check" style="color:var(--green)"></i></div></div><div class="kpi-val">214</div><div class="kpi-lbl">Active / In Use</div></div>
    <div class="kpi-card red"><div class="kpi-top"><div class="kpi-icon" style="background:var(--red-l)"><i class="ti ti-alert-circle" style="color:var(--red)"></i></div></div><div class="kpi-val">8</div><div class="kpi-lbl">Fault / In Repair</div></div>
    <div class="kpi-card orange"><div class="kpi-top"><div class="kpi-icon" style="background:var(--orange-l)"><i class="ti ti-clock" style="color:var(--orange)"></i></div></div><div class="kpi-val">12</div><div class="kpi-lbl">Warranty Expiring</div></div>`;
  const tbody=document.getElementById('ast-tbody'); if(!tbody) return;
  tbody.innerHTML=ASSETS.map(a=>`
    <tr onclick="toast('Asset ${a.tag}: ${a.name}','info')">
      <td><span class="tid">${a.tag}</span></td>
      <td style="font-weight:500">${a.name}</td>
      <td><span class="badge-chip bc-acc">${a.type}</span></td>
      <td>${statB(a.status)}</td>
      <td style="font-size:12px">${a.user}</td>
      <td style="font-size:12px;color:var(--txt2)">${a.dept}</td>
      <td style="font-size:11px;color:var(--txt3);font-family:var(--mono)">${a.purchased}</td>
      <td style="font-size:11px;color:var(--txt3);font-family:var(--mono)">${a.seen}</td>
      <td style="font-size:12px;color:${a.warranty.includes('Out')?'var(--red)':'var(--txt2)'};font-weight:${a.warranty.includes('Out')?'600':'400'}">${a.warranty}</td>
    </tr>`).join('');
}
function filterAssets(v){ document.querySelectorAll('#ast-tbody tr').forEach(r=>{ r.style.display=!v||r.textContent.toLowerCase().includes((v||'').toLowerCase())?'':'none'; }); }

/* ══ CMDB ══ */
function renderCMDB(){
  const tbody=document.getElementById('cmdb-tbody'); if(!tbody) return;
  tbody.innerHTML=CMDB.map(c=>`
    <tr><td style="font-family:var(--mono);font-weight:600;font-size:13px">${c.name}</td>
      <td><span class="badge-chip bc-acc">${c.type}</span></td>
      <td><span class="badge-chip ${c.env==='Production'?'bc-res':'bc-pend'}">${c.env}</span></td>
      <td>${statB(c.status)}</td>
      <td style="font-size:12px;color:var(--txt2)">${c.owner}</td>
      <td style="font-family:var(--mono);font-size:12px;color:var(--blue)">${c.ip}</td>
      <td style="font-size:12px;color:var(--txt2)">${c.os}</td>
      <td><span class="badge-chip ${c.crit==='Critical'?'bc-crit':c.crit==='High'?'bc-high':'bc-med'}">${c.crit}</span></td>
      <td style="font-size:11px;color:var(--txt3)">${c.rel}</td>
    </tr>`).join('');
}
function filterCMDB(v){ document.querySelectorAll('#cmdb-tbody tr').forEach(r=>{ r.style.display=!v||r.textContent.toLowerCase().includes(v.toLowerCase())?'':'none'; }); }

/* ══ SERVICE CATALOG ══ */
function renderCatalog(){
  const g=document.getElementById('catalog-grid'); if(!g) return;
  g.innerHTML=CATALOG.map(c=>`
    <div class="cat-card" onclick="toast('Opening request: ${c.name.replace(/'/g,'`')}','info')">
      <div class="cat-ico" style="background:${c.ibg}"><i class="ti ${c.icon}" style="color:${c.ic};font-size:24px"></i></div>
      <div class="cat-name">${c.name}</div>
      <div class="cat-desc">${c.desc}</div>
      <div class="cat-footer"><span class="cat-sla"><i class="ti ti-clock" style="font-size:11px"></i>${c.sla}</span>
        <button class="btn btn-xs btn-primary" onclick="event.stopPropagation();toast('Request submitted: ${c.name.replace(/'/g,'`')}','success')"><i class="ti ti-plus"></i>Request</button>
      </div>
    </div>`).join('');
}
function filterCatalog(v){ document.querySelectorAll('.cat-card').forEach(c=>{ c.style.display=!v||c.textContent.toLowerCase().includes(v.toLowerCase())?'':'none'; }); }

/* ══ KNOWLEDGE BASE ══ */
function renderKB(){
  const sb=document.getElementById('kb-sidebar');
  if(sb) sb.innerHTML=`<div class="kb-cat-btn ${kbCat==='All'?'active':''}" onclick="setKBCat('All',this)"><i class="ti ti-apps"></i>All Articles<span class="kb-cat-count">${KB_ARTS.length}</span></div>
    ${KB_CATS.map(c=>`<div class="kb-cat-btn ${kbCat===c.name?'active':''}" onclick="setKBCat('${c.name}',this)"><i class="ti ${c.icon}"></i>${c.name}<span class="kb-cat-count">${c.count}</span></div>`).join('')}`;
  renderKBArts();
}
function setKBCat(cat,el){ kbCat=cat; document.querySelectorAll('.kb-cat-btn').forEach(c=>c.classList.remove('active')); el.classList.add('active'); renderKBArts(); }
function renderKBArts(){
  const q=(document.getElementById('kb-search')?.value||'').toLowerCase();
  const list=KB_ARTS.filter(a=>(kbCat==='All'||a.cat===kbCat)&&(!q||a.title.toLowerCase().includes(q)||a.excerpt.toLowerCase().includes(q)||a.tags.some(t=>t.toLowerCase().includes(q))));
  const el=document.getElementById('kb-arts'); if(!el) return;
  el.innerHTML=list.length?list.map(a=>`
    <div class="kb-article" onclick="openKBart('${a.id}')">
      <div class="kb-art-title"><i class="ti ti-file-text"></i>${a.title}</div>
      <div class="kb-art-excerpt">${a.excerpt}</div>
      <div class="kb-art-meta"><span>${a.cat}</span><span>👁 ${a.views}</span><span>Updated ${a.updated}</span></div>
      <div class="kb-tags">${a.tags.map(t=>`<span class="kb-tag">${t}</span>`).join('')}</div>
    </div>`).join(''):'<p style="color:var(--txt3);font-size:13px;padding:16px 0">No articles match your search.</p>';
}
function searchKB(){ renderKBArts(); }
function openKBart(id){
  const a=KB_ARTS.find(x=>x.id===id); if(!a) return;
  openModal('custom','',a.title,a.cat+' · Updated '+a.updated,`
    <div style="margin-bottom:12px">${a.tags.map(t=>`<span class="kb-tag" style="margin-right:4px">${t}</span>`).join('')}</div>
    <p style="font-size:13px;color:var(--txt2);line-height:1.8;margin-bottom:14px">${a.excerpt}</p>
    <div class="tip-box"><i class="ti ti-bulb"></i><div>For the complete procedure including all commands, checklists, and worked examples — refer to the related Practice Task or the linked incidents below.</div></div>
    <p style="font-size:12px;color:var(--txt3);margin-top:12px">Views: ${a.views} · Last updated: ${a.updated}</p>`,[{lbl:'View Related Task',cls:'btn btn-primary',fn:`nav('tasks',document.querySelector('[data-v=tasks]'));closeModal()`},{lbl:'Close',cls:'btn btn-outline',fn:'closeModal()'}]);
}

/* ══ SLA ══ */
function renderSLA(){
  const kpi=document.getElementById('sla-kpi');
  if(kpi) kpi.innerHTML=`
    <div class="kpi-card green"><div class="kpi-top"><div class="kpi-icon" style="background:var(--green-l)"><i class="ti ti-check" style="color:var(--green)"></i></div><span class="kpi-trend up">+5%</span></div><div class="kpi-val">87%</div><div class="kpi-lbl">SLA Compliance</div></div>
    <div class="kpi-card red"><div class="kpi-top"><div class="kpi-icon" style="background:var(--red-l)"><i class="ti ti-alert-circle" style="color:var(--red)"></i></div><span class="kpi-trend dn">↑ 2</span></div><div class="kpi-val">3</div><div class="kpi-lbl">Active Breaches</div></div>
    <div class="kpi-card orange"><div class="kpi-top"><div class="kpi-icon" style="background:var(--orange-l)"><i class="ti ti-clock" style="color:var(--orange)"></i></div></div><div class="kpi-val">5</div><div class="kpi-lbl">At Risk (&lt;30 min)</div></div>
    <div class="kpi-card blue"><div class="kpi-top"><div class="kpi-icon" style="background:var(--blue-l)"><i class="ti ti-chart-line" style="color:var(--blue)"></i></div><span class="kpi-trend up">+3%</span></div><div class="kpi-val">93%</div><div class="kpi-lbl">P3/P4 Compliance</div></div>`;
  const pris=[{l:'Critical P1',v:75,c:'var(--red)'},{l:'High P2',v:84,c:'var(--orange)'},{l:'Medium P3',v:93,c:'var(--blue)'},{l:'Low P4',v:98,c:'var(--green)'}];
  const sc=document.getElementById('sla-bar-chart');
  if(sc) sc.innerHTML=`<div class="bar-chart-v">${pris.map(p=>`<div class="bcv-row"><span class="bcv-label">${p.l}</span><div class="bcv-track"><div class="bcv-fill" style="width:${p.v*1.45}px;background:${p.c}"></div></div><span class="bcv-val">${p.v}%</span></div>`).join('')}</div>`;
  const days=['Mon','Tue','Wed','Thu','Fri','Sat','Sun'],trend=[82,85,84,89,91,94,87];
  const tc=document.getElementById('sla-trend-chart');
  if(tc) tc.innerHTML=`<div class="col-chart">${days.map((d,i)=>`<div class="col-wrap"><div class="col-bar" style="height:${Math.round((trend[i]/100)*160)}px;background:${trend[i]>=90?'var(--green)':trend[i]>=80?'var(--orange)':'var(--red)'}"></div><span class="col-lbl">${d}</span></div>`).join('')}</div>`;
  const atRisk=INCIDENTS.filter(i=>i.slaC!=='ok'&&i.status!=='resolved'&&i.status!=='closed');
  document.getElementById('breach-count').textContent=atRisk.length;
  const tbody=document.getElementById('sla-tbody'); if(!tbody) return;
  tbody.innerHTML=atRisk.map(t=>`
    <tr><td><span class="tid">${t.id}</span></td>
      <td style="font-size:13px;max-width:190px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${t.title}</td>
      <td>${priB(t.priority)}</td><td>${statB(t.status)}</td>
      <td style="font-size:12px;color:${t.slaC==='br'?'var(--red)':'var(--orange)'};font-weight:700">${t.slaC==='br'?'⚠ BREACHED':'~8-30 min'}</td>
      <td>${slaW(t.sla,t.slaC)}</td>
      <td>${avW(t.assignee,t.av)}</td>
      <td><button class="btn btn-xs btn-danger" onclick="openDP('${t.id}')"><i class="ti ti-eye"></i>Act Now</button></td>
    </tr>`).join('');
}

/* ══ REPORTS ══ */
function renderReports(){
  const kpi=document.getElementById('rep-kpi');
  if(kpi) kpi.innerHTML=`
    <div class="kpi-card green"><div class="kpi-top"><div class="kpi-icon" style="background:var(--green-l)"><i class="ti ti-check" style="color:var(--green)"></i></div><span class="kpi-trend up">+5%</span></div><div class="kpi-val">87%</div><div class="kpi-lbl">SLA Compliance</div></div>
    <div class="kpi-card blue"><div class="kpi-top"><div class="kpi-icon" style="background:var(--blue-l)"><i class="ti ti-phone-call" style="color:var(--blue)"></i></div><span class="kpi-trend dn">-3%</span></div><div class="kpi-val">72%</div><div class="kpi-lbl">First Call Resolution</div></div>
    <div class="kpi-card orange"><div class="kpi-top"><div class="kpi-icon" style="background:var(--orange-l)"><i class="ti ti-clock" style="color:var(--orange)"></i></div><span class="kpi-trend dn">+2m</span></div><div class="kpi-val">18m</div><div class="kpi-lbl">Avg Handle Time</div></div>
    <div class="kpi-card purple" style="--purple:var(--purple)"><div class="kpi-top"><div class="kpi-icon" style="background:var(--purple-l)"><i class="ti ti-star" style="color:var(--purple)"></i></div><span class="kpi-trend up">+0.2</span></div><div class="kpi-val">4.6</div><div class="kpi-lbl">CSAT Score</div></div>`;
  const days=['Mon','Tue','Wed','Thu','Fri','Sat','Sun'],times=[4.8,5.1,3.9,4.2,3.7,2.1,3.4],maxT=Math.max(...times);
  const rc=document.getElementById('res-chart');
  if(rc) rc.innerHTML=`<div class="col-chart">${days.map((d,i)=>`<div class="col-wrap"><div class="col-bar" style="height:${Math.round((times[i]/maxT)*160)}px;background:var(--blue)"></div><span class="col-lbl">${d}</span></div>`).join('')}</div>`;
  const stats=[{l:'Open',v:8,c:'var(--red)'},{l:'In Progress',v:6,c:'var(--orange)'},{l:'Pending',v:4,c:'var(--purple)'},{l:'Resolved',v:18,c:'var(--green)'},{l:'Closed',v:44,c:'var(--txt3)'}];
  const st=document.getElementById('status-chart');
  if(st) st.innerHTML=`<div class="dl-list">${stats.map(s=>`<div class="dl-row"><div class="dl-dot" style="background:${s.c}"></div><span class="dl-name">${s.l}</span><span class="dl-val">${s.v}</span></div>`).join('')}</div>`;
  const top=[{l:'Network',v:32,c:'var(--teal)'},{l:'Software',v:28,c:'var(--purple)'},{l:'Hardware',v:18,c:'var(--orange)'},{l:'Access',v:14,c:'var(--blue)'},{l:'Security',v:8,c:'var(--red)'}];
  const ti=document.getElementById('top-issues-chart');
  if(ti) ti.innerHTML=`<div class="bar-chart-v">${top.map(t=>`<div class="bcv-row"><span class="bcv-label">${t.l}</span><div class="bcv-track"><div class="bcv-fill" style="width:${t.v*4}px;background:${t.c}"></div></div><span class="bcv-val">${t.v}</span></div>`).join('')}</div>`;
  const lb=document.getElementById('leaderboard');
  if(lb) lb.innerHTML=AGENTS.map((a,i)=>`<div class="lboard-row"><span class="lb-rank">${['🥇','🥈','🥉','4.','5.'][i]}</span><div class="lb-av ${a.av}">${a.init}</div><span class="lb-name">${a.name}</span><span class="lb-stat">${a.tickets} tickets</span><span class="lb-stat">FCR ${a.fcr}%</span><span class="lb-stat">${a.handle}</span><span class="lb-csat">★ ${a.csat}</span></div>`).join('');
}

/* ══ PERFORMANCE ══ */
function renderPerf(){
  const kpi=document.getElementById('perf-kpi');
  if(kpi) kpi.innerHTML=`
    <div class="kpi-card blue"><div class="kpi-top"><div class="kpi-icon" style="background:var(--blue-l)"><i class="ti ti-ticket" style="color:var(--blue)"></i></div></div><div class="kpi-val">32</div><div class="kpi-lbl">Tickets This Month</div></div>
    <div class="kpi-card green"><div class="kpi-top"><div class="kpi-icon" style="background:var(--green-l)"><i class="ti ti-phone-call" style="color:var(--green)"></i></div></div><div class="kpi-val">75%</div><div class="kpi-lbl">My FCR Rate</div></div>
    <div class="kpi-card purple"><div class="kpi-top"><div class="kpi-icon" style="background:var(--purple-l)"><i class="ti ti-star" style="color:var(--purple)"></i></div></div><div class="kpi-val">4.6</div><div class="kpi-lbl">My CSAT Score</div></div>
    <div class="kpi-card orange"><div class="kpi-top"><div class="kpi-icon" style="background:var(--orange-l)"><i class="ti ti-trophy" style="color:var(--orange)"></i></div></div><div class="kpi-val">${doneTasks.size}/${TASKS.length}</div><div class="kpi-lbl">Tasks Completed</div></div>`;
  const skills=[{n:'Network & Connectivity',p:65},{n:'Hardware & Peripherals',p:80},{n:'Software & M365',p:75},{n:'Security & Compliance',p:50},{n:'Access & Identity',p:90},{n:'ITIL Process',p:70},{n:'Endpoint Management',p:60},{n:'Service Desk Skills',p:85}];
  const sc=document.getElementById('skill-chart');
  if(sc) sc.innerHTML=skills.map(s=>`<div class="skill-row"><span class="sk-name">${s.n}</span><div class="sk-bar"><div class="sk-fill" style="width:${s.p}%"></div></div><span class="sk-pct">${s.p}%</span></div>`).join('');
  const achievs=[
    {ico:'🎯',n:'First Ticket',d:'Logged your first incident',e:true},
    {ico:'🔑',n:'Password Pro',d:'Reset 10+ accounts',e:true},
    {ico:'🌐',n:'Network Hero',d:'Resolved 5 network issues',e:true},
    {ico:'🛡️',n:'Security Guard',d:'Handled first security incident',e:false},
    {ico:'⚡',n:'SLA Champion',d:'Zero SLA breaches in a week',e:false},
    {ico:'🏆',n:'L1 Master',d:'Complete all 30 practice tasks',e:doneTasks.size===30},
    {ico:'📚',n:'Knowledge Keeper',d:'Created 5 KB articles',e:false},
    {ico:'⭐',n:'CSAT Star',d:'Achieve 4.8+ CSAT score',e:false},
  ];
  const ac=document.getElementById('achievements');
  if(ac) ac.innerHTML=`<div class="ach-grid">${achievs.map(a=>`<div class="ach-card ${a.e?'earned':''}"><span class="ach-ico">${a.ico}</span><div><div class="ach-name">${a.n}</div><div class="ach-desc">${a.d}</div></div></div>`).join('')}</div>`;
  const th=document.getElementById('task-history');
  if(th) th.innerHTML=doneTasks.size?[...doneTasks].map(id=>{ const t=TASKS.find(x=>x.id===id); return t?`<div class="mini-row"><div class="av av-g" style="width:24px;height:24px;flex-shrink:0"><i class="ti ti-check" style="font-size:12px"></i></div><span class="mini-row-title">${t.name}</span><span class="badge-chip bc-res" style="font-size:10px">Done</span></div>`:''}).join(''):'<p style="font-size:13px;color:var(--txt3);padding:12px 0">No tasks completed yet. Go to L1 Tasks to get started!</p>';
}
function changeStatus(v){ const ind=document.querySelector('.status-indicator'); if(!ind) return; const cls={available:'green',busy:'orange',break:'orange',offline:'gray'}; ind.className='status-indicator '+(cls[v]||'green'); toast('Status changed to: '+v,'info'); }

/* ══ MODAL ══ */
function openModal(type,id,title,sub,body,btns){
  const t=INCIDENTS.find(x=>x.id===id)||null;
  const titles={'new-ticket':'Create New Incident','new-change':'Submit Request for Change (RFC)','new-problem':'Create Problem Record','new-asset':'Register New Asset','escalate':'Escalate Incident'+(id?' — '+id:'')};
  const subs={'new-ticket':'Log a new incident or service request with full required details.','new-change':'All infrastructure changes must follow the CAB process.','new-problem':'Identify a recurring issue and begin root cause analysis.','escalate':'Write a complete professional escalation note for the Tier 2 team.'};
  document.getElementById('modal-hdr').innerHTML=`<div><div class="modal-title">${title||titles[type]||'Dialog'}</div>${(sub||subs[type])?`<div class="modal-sub">${sub||subs[type]}</div>`:''}</div><button class="modal-close" onclick="closeModal()"><i class="ti ti-x"></i></button>`;
  const mb=document.getElementById('modal-body');
  if(body) mb.innerHTML=body;
  else if(type==='new-ticket') mb.innerHTML=`<div class="fgrp"><label class="flbl">Title / Summary</label><input class="finput" placeholder="Brief description of the issue…"/></div><div class="frow2"><div class="fgrp"><label class="flbl">Priority</label><select class="fselect" style="width:100%"><option>Medium</option><option>Low</option><option>High</option><option>Critical</option></select></div><div class="fgrp"><label class="flbl">Category</label><select class="fselect" style="width:100%"><option>Network</option><option>Hardware</option><option>Software</option><option>Access</option><option>Security</option><option>Email</option></select></div></div><div class="fgrp"><label class="flbl">Description</label><textarea class="ftarea" placeholder="Affected user(s), device, exact error message, when it started, business impact…"></textarea></div><div class="frow2"><div class="fgrp"><label class="flbl">Affected User</label><input class="finput" placeholder="Name or email…"/></div><div class="fgrp"><label class="flbl">Assign To</label><select class="fselect" style="width:100%"><option>Unassigned</option><option>Me</option><option>R. Kumar</option><option>A. Das</option></select></div></div>`;
  else if(type==='new-change') mb.innerHTML=`<div class="fgrp"><label class="flbl">Change Title</label><input class="finput" placeholder="Describe the change…"/></div><div class="frow2"><div class="fgrp"><label class="flbl">Type</label><select class="fselect" style="width:100%"><option>Standard</option><option>Normal</option><option>Emergency</option></select></div><div class="fgrp"><label class="flbl">Risk Level</label><select class="fselect" style="width:100%"><option>Low</option><option>Medium</option><option>High</option><option>Critical</option></select></div></div><div class="fgrp"><label class="flbl">Business Justification</label><textarea class="ftarea" placeholder="Why is this change needed? What happens if not done?"></textarea></div><div class="fgrp"><label class="flbl">Rollback Plan</label><textarea class="ftarea" style="min-height:70px" placeholder="How exactly will you undo this change if something goes wrong?"></textarea></div><div class="frow2"><div class="fgrp"><label class="flbl">Maintenance Window</label><input class="finput" placeholder="e.g., Sat 01:00-03:00"/></div><div class="fgrp"><label class="flbl">Affected CIs</label><input class="finput" placeholder="e.g., EXCH-PROD-01, DC-PROD-01"/></div></div>`;
  else if(type==='new-problem') mb.innerHTML=`<div class="fgrp"><label class="flbl">Problem Title</label><input class="finput" placeholder="Describe the recurring issue or unknown root cause…"/></div><div class="frow2"><div class="fgrp"><label class="flbl">Priority</label><select class="fselect" style="width:100%"><option>Medium</option><option>Low</option><option>High</option><option>Critical</option></select></div><div class="fgrp"><label class="flbl">Assigned Group</label><select class="fselect" style="width:100%"><option>Infrastructure</option><option>Networks</option><option>Desktop Support</option><option>Security</option></select></div></div><div class="fgrp"><label class="flbl">Related Incidents</label><input class="finput" placeholder="e.g., INC2037, INC2039…"/></div><div class="fgrp"><label class="flbl">Description</label><textarea class="ftarea" placeholder="Symptoms, patterns observed, what is already known…"></textarea></div>`;
  else if(type==='new-asset') mb.innerHTML=`<div class="frow2"><div class="fgrp"><label class="flbl">Asset Tag</label><input class="finput" placeholder="e.g., AST-001843"/></div><div class="fgrp"><label class="flbl">Serial Number</label><input class="finput" placeholder="Device serial number"/></div></div><div class="fgrp"><label class="flbl">Name / Model</label><input class="finput" placeholder="e.g., Dell XPS 13 9315"/></div><div class="frow2"><div class="fgrp"><label class="flbl">Type</label><select class="fselect" style="width:100%"><option>Laptop</option><option>Desktop</option><option>Printer</option><option>Network Device</option><option>Server</option></select></div><div class="fgrp"><label class="flbl">Status</label><select class="fselect" style="width:100%"><option>Available</option><option>In Use</option><option>In Repair</option><option>Retired</option></select></div></div>`;
  else if(type==='escalate') mb.innerHTML=`${t?`<div class="scenario-box"><strong>${t.id}:</strong> ${t.title}<br><span style="font-size:12px;color:var(--txt3);font-family:var(--mono)">Priority: ${t.priority} · SLA: ${t.sla}% · Assignee: ${t.assignee||'Unassigned'}</span></div>`:''}
    <div class="fgrp"><label class="flbl">Escalate To</label><select class="fselect" style="width:100%"><option>Network Operations (Tier 2)</option><option>Systems Engineering</option><option>Security Team</option><option>Applications Support</option><option>Vendor Support</option></select></div>
    <div class="fgrp"><label class="flbl">Escalation Note — Include: scope, business impact, steps already tried, specific ask</label><textarea class="ftarea" id="esc-note" style="min-height:130px" placeholder="Write a complete escalation note: How many users are affected? What is the business impact? What diagnostic steps have you already tried and what were the results? What specific action are you asking Tier 2 to take?"></textarea></div>
    <div class="fb" id="esc-fb"></div>`;
  const mf=document.getElementById('modal-ftr');
  if(btns) mf.innerHTML=btns.map(b=>`<button class="${b.cls}" onclick="${b.fn}">${b.lbl}</button>`).join('');
  else if(type==='escalate') mf.innerHTML=`<button class="btn btn-outline" onclick="closeModal()">Cancel</button><button class="btn btn-primary" onclick="submitEsc()"><i class="ti ti-arrow-up"></i>Submit Escalation</button>`;
  else mf.innerHTML=`<button class="btn btn-outline" onclick="closeModal()">Cancel</button><button class="btn btn-primary" onclick="submitModal('${type}')"><i class="ti ti-check"></i>Submit</button>`;
  document.getElementById('modal-overlay').classList.add('show');
}
function submitModal(type){ const labels={'new-ticket':'Incident created and auto-assigned.','new-change':'RFC submitted to Change Manager for scheduling.','new-problem':'Problem record created — root cause analysis initiated.','new-asset':'Asset registered in CMDB successfully.'}; closeModal(); toast(labels[type]||'Submitted.','success'); }
function submitEsc(){
  const note=document.getElementById('esc-note')?.value.trim()||'';
  const fb=document.getElementById('esc-fb'); if(!fb) return;
  if(note.length<40){ fb.className='fb fb-err show'; fb.innerHTML='<strong>⚠ Incomplete escalation note.</strong> Your note needs more detail — include: scope, business impact, steps already tried with results, and your specific ask for Tier 2.'; return; }
  fb.className='fb fb-ok show';
  fb.innerHTML='<strong>✓ Escalation note accepted.</strong> Well-structured note. Remember: for P1/P2, also call or Teams-message the Tier 2 engineer directly — do not rely on ticket notifications alone.';
  setTimeout(()=>{ closeModal(); toast('Escalation submitted — Tier 2 engineer notified.','success'); },1900);
}
function closeModal(){ document.getElementById('modal-overlay').classList.remove('show'); }
function closeMO(e){ if(e.target===document.getElementById('modal-overlay')) closeModal(); }

/* ══ GLOBAL SEARCH ══ */
function globalSearch(force){
  const q=(document.getElementById('gsearch')?.value||'').trim();
  const sr=document.getElementById('search-results'); if(!sr) return;
  if(!q||q.length<2){sr.classList.remove('show');return;}
  const incResults=INCIDENTS.filter(i=>i.id.toLowerCase().includes(q.toLowerCase())||i.title.toLowerCase().includes(q.toLowerCase())).slice(0,4);
  const taskResults=TASKS.filter(t=>t.name.toLowerCase().includes(q.toLowerCase())||t.cat.toLowerCase().includes(q.toLowerCase())).slice(0,3);
  const kbResults=KB_ARTS.filter(a=>a.title.toLowerCase().includes(q.toLowerCase())||a.tags.some(t=>t.toLowerCase().includes(q.toLowerCase()))).slice(0,3);
  if(!incResults.length&&!taskResults.length&&!kbResults.length){sr.innerHTML='<div style="padding:20px;text-align:center;color:var(--txt3);font-size:13px">No results found for "'+q+'"</div>';sr.classList.add('show');return;}
  let html='';
  if(incResults.length){ html+=`<div class="sr-section">Incidents</div>${incResults.map(t=>`<div class="sr-item" onclick="nav('incidents',document.querySelector('[data-v=incidents]'));closeDrops();setTimeout(()=>openDP('${t.id}'),120)"><div class="sr-ico" style="background:var(--red-l)"><i class="ti ti-alert-circle" style="color:var(--red)"></i></div><div><div class="sr-title">${t.id} — ${t.title}</div><div class="sr-sub">${t.priority} · ${t.cat}</div></div></div>`).join('')}`; }
  if(taskResults.length){ html+=`<div class="sr-section">L1 Tasks</div>${taskResults.map(t=>`<div class="sr-item" onclick="nav('tasks',document.querySelector('[data-v=tasks]'));closeDrops();setTimeout(()=>{ let el=document.getElementById('tc-${t.id}'); if(el){el.scrollIntoView({behavior:'smooth'});toggleTask('${t.id}');} },200)"><div class="sr-ico" style="background:${t.ibg}"><i class="ti ${t.icon}" style="color:${t.ic}"></i></div><div><div class="sr-title">${t.name}</div><div class="sr-sub">${t.cat} · ${t.level}</div></div></div>`).join('')}`; }
  if(kbResults.length){ html+=`<div class="sr-section">Knowledge Base</div>${kbResults.map(a=>`<div class="sr-item" onclick="nav('kb',document.querySelector('[data-v=kb]'));closeDrops();setTimeout(()=>openKBart('${a.id}'),120)"><div class="sr-ico" style="background:var(--blue-l)"><i class="ti ti-file-text" style="color:var(--blue)"></i></div><div><div class="sr-title">${a.title}</div><div class="sr-sub">${a.cat}</div></div></div>`).join('')}`; }
  sr.innerHTML=html; sr.classList.add('show');
}
