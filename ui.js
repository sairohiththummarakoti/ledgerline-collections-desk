'use strict';
const $=id=>document.getElementById(id);
const {money,total,policy,fmt}=AR;
const esc=x=>String(x??'').replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
const iconPaths={
 cash:'M4 9h16M5 12v6m5-6v6m4-6v6m5-6v6M3 21h18M2 7l10-5 10 5z',
 support:'M4 5h16v12h-9l-5 4v-4H4z M8 9h8m-8 4h5',
 ready:'M3 12l6 6L21 5',notice:'M12 2v3M4 16h16l-2-3V9a6 6 0 0 0-12 0v4zm6 4h4',
 play:'M6 4v16l13-8z',wait:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M12 7v5l4 2',
 mail:'M3 5h18v14H3zM3 6l9 7 9-7',search:'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0m-2 5 6 6',
 review:'M12 3 2 21h20zM12 10v4m0 3v.1',out:'M4 15v5h16v-5M12 3v12m-4-4 4 4 4-4',
 personal:'M16 8a4 4 0 1 1-8 0 4 4 0 1 1 8 0M4 21a8 8 0 0 1 16 0',
 file:'M5 3h10l4 4v14H5z M14 3v5h5 M9 12h6m-6 4h6',x:'M6 6l12 12M18 6 6 18',
 block:'M6 7h12v12H6z M9 7V5a3 3 0 0 1 6 0v2',
};
const icon=k=>'<span class="glyph" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="'+(iconPaths[k]||iconPaths.file)+'"/></svg></span>';
const btn=(text,act,cl='',ic='')=>'<button class="'+cl+'" data-do="'+esc(act)+'">'+(ic?icon(ic):'')+esc(text)+'</button>';
const chip=(s,t)=>'<span class="tag '+s+'">'+(iconPaths[s]?icon(s):'')+esc(t||policy[s]||s)+'</span>';
const opt=(v,t,selected)=>'<option value="'+esc(v)+'" '+(v===selected?'selected':'')+'>'+esc(t)+'</option>';
const csv=(file,rs)=>{
 const q=s=>{let v=String(s??'');if(/^[\s]*[=+@-]/.test(v))v="'"+v;return '"'+v.replace(/"/g,'""')+'"'};
 download(file,'text/csv;charset=utf-8','\ufeff'+rs.map(a=>a.map(q).join(',')).join('\r\n'));
};
function download(file,type,v){const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([v],{type}));a.download=file;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),3000)}
let room,data,state,rows,key,source,tab='Queue',filter='Overdue',owner='',query='',sort='priority',sel='INV-25469',step=0,frames,noticeTimer,canSave=true;
const isSweep=r=>r.blockers.some(t=>!t.live&&t.cited.includes(r.id));
const isDispute=r=>r.blockers.some(t=>t.cited.includes(r.id));
const current=()=>rows.find(r=>r.id===sel);
const late=()=>rows.filter(r=>r.d>0);
const ready=()=>rows.filter(r=>r.route==='ready');
const jobs=k=>AR.batches(rows,k);
const pending=r=>['cash','support','review','personal','blocked'].includes(r.route);
const person=r=>({cash:'Marcus Bell',support:r.c.account_manager,review:'Dana Ruiz',blocked:'Priya Nair',personal:'Priya Nair'})[r.route]||'Priya Nair';
const next=r=>({cash:'Confirm bank allocation. Keep outreach blocked until Finance refreshes the ledger.',support:'Ask '+r.c.account_manager+' to verify all open issues and record any customer agreement.',review:r.faults.join(' • ')||(r.d>=150&&r.card?'Verify automatic write-off in billing. Do not collect.':'Dana reviews the balance and calls about a plan. Terms over 90 days need CEO approval.'),personal:'Read the complete message and call the customer to confirm a payment date.',blocked:'Keep on hold pending a fresh decision.',closed:'Exclude from this run.',ready:'Notify the account manager and allow one full business day for a hold.',notice:'Wait through Monday, Nov 2. A hold removes the draft from this batch.',staged:'Inspect the simulated outbox. No external email was sent.',wait:r.card?'Allow the seven-day retry window.':'No outreach now. Next milestone '+fmt(new Date(Date.parse(r.i.due_date)+(r.d< -5?-5:7)*86400000))+'.'})[r.route];
function toast(s){$('toast').textContent=s;clearTimeout(noticeTimer);noticeTimer=setTimeout(()=>$('toast').textContent='',4800)}
function sync(){
 rows=AR.view(data,state);
 try{localStorage.setItem(key,JSON.stringify(state));canSave=true}catch{canSave=false}
}
function hash(s){let h=2166136261;for(let i=0;i<s.length;i++)h=Math.imul(h^s.charCodeAt(i),16777619);return (h>>>0).toString(16)}
async function load(files){
 const box=await RoomIO.read(files||[new File([Uint8Array.from(atob(seed),c=>c.charCodeAt(0))],'snapshot.zip')]);
 const result=AR.analyze(box);
 const newkey='ll-ar-v3-'+hash(JSON.stringify(['ar_aging','customers','invoices','contacts','tickets','payments'].map(k=>box[k])));
 let remembered;
 try{remembered=JSON.parse(localStorage.getItem(newkey))}catch{}
 room=box;data=result;key=newkey;state=remembered?.jobs&&remembered?.case&&Array.isArray(remembered.log)?remembered:AR.initial();
 source=files?'Imported data':'Bundled snapshot';frames=null;step=0;resetFilters();sync();$('loading').hidden=true;render();
}
function resetFilters(){tab='Queue';filter='Overdue';owner=query='';sort='priority';sel='INV-25469'}
const tabs=['Queue','Outbox','Checks','Activity','Guided demo'];
function render(){
 const msg=jobs('ready').length,notify=jobs('notice').length;
 $('root').innerHTML='<header><div class="wrap bar"><div class="brand"><svg width="31" height="31" viewBox="0 0 32 32" aria-hidden="true"><rect width="32" height="32" rx="9" fill="#00775e"/><path d="M7 8v16h17M13 8v10h11" stroke="white" stroke-width="3" fill="none"/><path d="M19 8v4h5" stroke="#9de9ca" stroke-width="3" fill="none"/></svg>Ledgerline</div><nav>'+tabs.filter(k=>k!=='Guided demo'||typeof replay==='function').map(k=>btn(k,'tab:'+k,tab===k?'active':'')).join('')+'</nav><div class="row">'+btn('Data & rules','data','ghost','file')+'<div class="user" title="Priya Nair · AR Specialist">PN</div></div></div></header>'+
 '<main class="wrap"><div class="line hero"><div><h1>'+({Queue:'Collections desk',Outbox:'Simulated outbox',Checks:'Decision checks',Activity:'Activity log','Guided demo':'Guided replay'})[tab]+'</h1><div class="sub">Oct 31, 2026 &nbsp; / &nbsp; '+source+' &nbsp; / &nbsp; Simulation only · No email sent</div></div><div class="tools">'+
 (tab==='Queue'?btn('Export tasks','tasks','','out')+(msg?btn('Stage manager notices ('+msg+')','batch:ready','main','notice'):notify?btn('Advance to Nov 3','batch:notice','main','wait'):btn('Review outbox','tab:Outbox','main','mail')):tab==='Activity'?btn('Export log','log','','out')+btn('Reset pilot','reset'):tab==='Outbox'?(notify?btn('Advance to Nov 3','batch:notice','main','wait'):'')+btn('Export drafts','drafts','','out'):tab==='Checks'?btn('Review solved disputes','filter:Sweep','main'):'')+
 '</div></div>'+(!canSave?'<div class="banner">Local storage is unavailable. Export your log before closing.</div>':'')+
 '<div id="content"></div><div class="foot">Ledgerline &nbsp; / &nbsp; Finance &nbsp; / &nbsp; FIN-1 &nbsp; · &nbsp; Runs locally in this browser &nbsp; · &nbsp; Fictional records</div></main>';
 if(tab==='Queue')queue();else if(tab==='Outbox')outbox();else if(tab==='Checks')checks();else if(tab==='Activity')historyView();else tour();
}
const metric=(label,val,sub,ic)=>'<div class="kpi"><div class="row">'+icon(ic)+esc(label)+'</div><strong>'+esc(val)+'</strong><small>'+esc(sub)+'</small></div>';
const filters={Overdue:r=>r.d>0,Exceptions:r=>r.d>0&&pending(r),Ready:r=>r.route==='ready',Sweep:isSweep,All:r=>true};
function queue(){
 const l=late(),cash=l.filter(r=>r.route==='cash'),su=l.filter(r=>r.route==='support'),ok=l.filter(r=>['ready','notice','staged'].includes(r.route));
 $('content').innerHTML='<div class="kpis">'+metric('Overdue balance',money(total(l)),l.length+' invoices · '+new Set(l.map(x=>x.cid)).size+' accounts','cash')+
 metric('Receipt checks',money(total(cash)),cash.length+' late invoices on hold','search')+
 metric('Support holds',money(total(su)),su.length+' late invoices to verify','support')+
 metric('Eligible follow-up',money(total(ok)),ok.length+' of '+l.length+' late invoices','ready')+'</div>'+
 '<div class="split"><section class="panel"><div class="tabs">'+Object.keys(filters).map(k=>'<button data-do="filter:'+k+'" class="'+(filter===k?'active':'')+'">'+(k==='Sweep'?'Solved disputes':k)+' <span>'+rows.filter(filters[k]).length+'</span></button>').join('')+'</div>'+
 '<div class="fields"><label class="search">'+icon('search')+'<input id="query" type="search" aria-label="Search accounts, invoices or tickets" placeholder="Find customer, invoice, ticket…" value="'+esc(query)+'"></label>'+
 '<select id="owner" aria-label="Account manager">'+opt('','All managers',owner)+[...new Set(rows.map(r=>r.c.account_manager))].sort().map(x=>opt(x,x,owner)).join('')+'</select>'+
 '<select id="sort" aria-label="Sort rows">'+[['priority','Priority'],['balance','Largest first'],['days','Oldest first'],['name','A to Z']].map(([a,b])=>opt(a,b,sort)).join('')+'</select></div><div class="scroll desk" id="list"></div><div id="count" class="foot"></div></section>'+
 '<section id="detail" class="panel pad detail"></section></div>';
 $('query').oninput=e=>{query=e.target.value;sel='';list()};$('owner').onchange=e=>{owner=e.target.value;sel='';list()};$('sort').onchange=e=>{sort=e.target.value;sel='';list()};list();
}
function visible(){
 const rank=r=>r.cash.some(x=>x.ambiguous)?0:r.route==='cash'?1:r.route==='support'?2:r.route==='review'?3:r.route==='personal'?4:5;
 return rows.filter(r=>filters[filter](r)&&(!owner||owner===r.c.account_manager)&&[r.name,r.id,r.cid,r.step,policy[r.route],...r.support.map(t=>t.ticket_id),...r.cash.map(p=>p.payment_id)].join(' ').toLowerCase().includes(query.trim().toLowerCase())).sort((a,b)=>sort==='days'?b.d-a.d:sort==='balance'?b.balance-a.balance:sort==='name'?a.name.localeCompare(b.name):rank(a)-rank(b)||b.balance-a.balance||b.d-a.d);
}
function list(){
 const rs=visible();
 if(!rs.some(x=>x.id===sel))sel=rs[0]?.id;
 $('list').innerHTML=rs.length?'<table><thead><tr><th>Account / invoice</th><th class="amt">Balance</th><th class="amt">Age</th><th>Decision</th></tr></thead><tbody>'+rs.map(r=>'<tr class="click '+(r.id===sel?'selected':'')+'" data-do="row:'+r.id+'"><td>'+btn(r.name,'row:'+r.id,'link')+'<small>'+esc(r.id)+' · '+esc(r.step)+'</small></td><td class="amt"><b>'+money(r.balance)+'</b></td><td class="amt">'+(r.d>0?r.d+'d':r.d<0?'In '+(-r.d)+'d':'Today')+'</td><td>'+chip(r.route)+'</td></tr>').join('')+'</tbody></table>':'<div class="empty">No matching invoices. '+btn('Show all','filter:All','link')+'</div>';
 $('count').textContent=rs.length+' invoices · '+money(total(rs))+' shown'+(filter==='Ready'?' · Includes courtesy notes':'');
 $('detail').innerHTML=sel?detail(current()):'<div class="empty">Choose an invoice to inspect the decision.</div>';
}
function message(m){return '<div class="box"><small>To &nbsp; '+esc(m.to)+'</small><h3 class="mt">'+esc(m.subject)+'</h3><pre>'+esc(m.body)+'</pre></div>'}
function detail(r){
 const note=state.case[r.cid]||{},owner=person(r),m=jobs(r.route).find(b=>b.batch.some(x=>x.id===r.id));
 const issue=r.sibling?'Sibling invoice '+r.sibling+' requires review.':r.route==='cash'?(r.cash.some(x=>x.ambiguous)?'One receipt fits multiple invoices':'Potential payment found'):r.route==='support'?(isSweep(r)?'Solved ticket needs clearance':'Check before contacting'):r.route==='review'?'Finance decision required':r.route==='ready'?'Draft prepared':policy[r.route];
 let html='<div class="line"><span class="tiny">'+r.id+' &nbsp; / &nbsp; '+r.cid+'</span>'+chip(r.route)+'</div><h2>'+esc(r.name)+'</h2>'+
 '<div class="line"><span class="big">'+money(r.balance)+'</span><small>'+(r.d>0?r.d+' days overdue':'Due '+fmt(r.i.due_date))+'</small></div>'+
 '<div class="box '+(pending(r)?'callout':'good')+'"><h3>'+esc(issue)+'</h3><p>'+esc(next(r))+'</p><b>'+esc(owner)+'</b> · '+(r.route==='wait'?'Scheduled':'Mon, Nov 2')+'</div>';
 for(let p of r.cash)html+='<div class="box"><div class="line"><b>'+esc(p.payment_id)+'</b><b>'+money(Math.round(+p.amount*100))+'</b></div><div class="sub">'+fmt(p.received_date)+' · '+esc(p.method.toUpperCase())+' · '+esc(p.reason)+'</div><p>'+esc(p.payer_name)+' · '+esc(p.memo||'No memo')+'</p>'+p.ids.map(id=>btn(id,'open:'+id,'link')).join(' &nbsp; / &nbsp; ')+'</div>';
 if(r.support.length){
 html+='<div class="eyebrow">Support evidence · '+r.support.length+'</div>';
 html+=[...r.support].sort((a,b)=>b.cited.length-a.cited.length).map((t,k)=>'<details '+(k===0&&r.route==='support'?'open':'')+'><summary>'+esc(t.ticket_id)+' · '+esc(t.status)+' · '+esc(t.category||'Untagged')+'</summary><div class="box"><b>'+esc(t.subject)+'</b><pre>'+esc(t.body)+'</pre><div class="rule"></div>'+chip(t.ai.label,'AI · '+t.ai.label)+' <small>Risk score '+t.ai.score.toFixed(2)+'</small><p>'+esc(t.ai.why)+'</p><b>'+esc(t.flags.join(' / ')||'No hold signal')+'</b></div></details>').join('');
 }
 if(note.clear||note.read||note.hold||note.strategic||note.sent)html+='<div class="box">'+Object.entries(note).filter(([k])=>k!=='release').map(([k,v])=>'<b>'+esc(k)+'</b> · '+esc(v)).join('<br>')+(note.release?'<br>Expires Nov 30 or on a new ticket.':'')+'</div>';
 if(r.top||note.strategic)html+='<div class="box callout">'+(r.top?'Top 50 by ARR':'Strategic account')+' · Personal review required'+(note.read?' · Recorded':'')+'</div>';
 if(m&&['ready','notice','staged','personal'].includes(r.route))html+='<details '+(r.route==='personal'||r.route==='ready'?'open':'')+'><summary>Reminder preview · '+m.batch.length+' invoice'+(m.batch.length!==1?'s':'')+'</summary>'+message(m)+'</details>';
 html+='<div class="meta"><div><small>Account manager</small>'+esc(r.c.account_manager)+'</div><div><small>Annual recurring revenue</small>'+money(Math.round(+r.c.current_arr*100))+'</div><div><small>Due date</small>'+fmt(r.i.due_date)+'</div><div><small>Method</small>'+esc(r.i.payment_method.toUpperCase())+'</div></div>'+
 '<div class="small" style="overflow-wrap:anywhere">Billing · '+esc(r.contact?.email||'Missing or ambiguous')+(r.stale?'<br>Departed billing contact excluded.':'')+'</div>';
 if(r.card)html+='<div class="box">Check Stripe retry history first. No card information or unverified links in email.'+(r.d>=140?' Verify the automatic 150-day write-off before further contact.':'')+'</div>';
 return html+'<div class="row sideActions">'+btn('Record decision','decision','main')+btn('Account history','account')+'</div>';
}
function outbox(){
 const a=jobs('notice'),b=jobs('staged');
 $('content').innerHTML='<div class="banner">One full business day for manager holds. The replay advances from Oct 31 through Monday, Nov 2 to Tuesday, Nov 3 on frozen data. No customer messages leave this device.</div>'+
 (!a.length&&!b.length?'<div class="panel empty">Stage manager notices from the queue to begin. '+btn('Open queue','tab:Queue','link')+'</div>':'')+
 [['Manager notice window',a],['Simulated customer drafts',b]].map(([title,ms])=>!ms.length?'':'<h2 class="gap">'+title+' · '+ms.length+'</h2><div class="cards">'+ms.map(m=>{
 const r=m.batch[0];return '<section class="panel pad"><div class="line"><h3>'+esc(r.name)+'</h3>'+chip(r.route)+'</div><p class="small">To '+esc(r.c.account_manager)+' • Finance plans to contact '+esc(r.name)+' about '+m.batch.map(x=>x.id).join(', ')+'. Flag any reason to pause by close of Nov 2.</p>'+message(m)+'<div class="row">'+btn('View evidence','open:'+r.id)+btn('Hold account','veto:'+r.id)+'</div></section>'}).join('')+'</div>').join('');
}
function checks(){
 const live=data.tx.filter(t=>t.live),d=late(),c=d.filter(r=>r.base==='cash'),s=d.filter(isSweep),t=d.filter(isDispute),unit=TicketAI.evaluate();
 const sums=rs=>rs.length+' · '+money(total(rs)), flagged=live.filter(t=>t.ai.label==='risk').length,unsure=live.filter(t=>t.ai.label==='uncertain').length;
 const pay=new Map(c.flatMap(r=>r.cash.map(p=>[p.payment_id,Math.round(+p.amount*100)])));
 const base=AR.view(data,AR.initial()).filter(x=>x.d>0&&x.route==='ready');
 $('content').innerHTML='<p class="intro">The source baseline below stays fixed as you work. The queue and activity log show your changes. Compare actual receipts with drafts separately.</p><div class="cards">'+
 '<section class="panel pad"><div class="eyebrow">Bank vs ledger</div><div class="num">'+sums(c)+'</div><p>Late invoices with possible payments. '+pay.size+' distinct receipts total '+money([...pay.values()].reduce((a,b)=>a+b,0))+'. Never count one receipt twice. The full export contains '+data.unapplied.length+' unapplied receipts.</p>'+btn('Open receipt checks','search:Receipt check','link')+'</section>'+
 '<section class="panel pad"><div class="eyebrow">Unpaid invoices cited in tickets</div><div class="num">'+sums(t)+'</div><p>Of these, '+s.length+' invoices totaling '+money(total(s))+' have a solved ticket. Closing a support ticket does not prove the customer accepts the balance.</p>'+btn('Review by manager','filter:Sweep','link')+'</section>'+
 '<section class="panel pad"><div class="eyebrow">Draft eligibility · initial pass</div><div class="num">'+base.length+' of '+d.length+' overdue</div><p>'+money(total(base))+' eligible for simulated follow-up. '+money(total(d)-total(base))+' remains outside that group. This is a routing decision. Cash recovered and actual time saved are unknown.</p>'+btn('Inspect the policy','data','link')+'</section>'+
 '<section class="panel pad"><div class="eyebrow">Local model · open or pending</div><div class="num">'+flagged+' risk · '+unsure+' uncertain</div><p>'+live.length+' tickets on aging accounts, including '+(live.length-flagged-unsure)+' routine. A category can be wrong. High priority, bugs and direct invoice references add independent holds.</p>'+btn('Try a ticket','try','link')+'</section></div>'+
 '<section class="panel pad gap"><h2>Can Finance get under five hours?</h2><p class="intro">A planning scenario, not a measured saving. Assume one weekly review per late exception account, five daily checks and a separate follow-up allowance. Adjust the inputs to stress-test the target.</p><div class="fields" style="padding-left:0"><label class="small">Accounts / week<br><input aria-label="Accounts per week" id="accts" type="number" min="0" max="500" value="'+new Set(late().filter(pending).map(r=>r.cid)).size+'"></label><label class="small">Minutes / review<br><input id="mins" type="number" min="0" max="120" value="10"></label><label class="small">Minutes / day<br><input id="daymins" type="number" min="0" max="600" value="12"></label><label class="small">Other minutes / week<br><input id="other" type="number" min="0" max="3000" value="39"></label></div><div class="box" role="status" id="estimate"></div><p class="small">The reported baseline is 16 team hours weekly. Record actual work under Record decision and verify payment application in QuickBooks. Hosted AI fees for this local model are $0. Staffing and integration still cost time.</p></section>'+
 '<section class="panel pad"><h2>Where the model needs help</h2><p class="intro">Local TF-IDF similarity and five weighted neighbors use '+TicketAI.baseExamples+' synthetic examples plus '+(data.trained-TicketAI.baseExamples)+' weak labels from solved tickets outside the aging cohort. Explicit danger phrases take precedence. Scores indicate similarity to risk examples, not probability. The comparison labels are a separate AI reading of these tickets, not verified outcomes.</p>'+
 '<div class="box callout">Example · T880453 says “URGENT” about remembering a device. This triggers a false alarm. Another ticket on the same account disputes an invoice, so clearing the device issue alone would be unsafe.</div>'+
 '<div class="scroll"><table><thead><tr><th>Ticket</th><th>Model</th><th>Comparison</th><th>Reason for comparison label</th></tr></thead><tbody>'+live.map(t=>{const v=source==='Bundled snapshot'?labels.find(x=>x.id===t.ticket_id):null;return '<tr><td>'+btn(t.ticket_id,'open:'+rows.find(r=>r.cid===t.customer_id).id,'link')+'</td><td>'+chip(t.ai.label)+'</td><td>'+esc(v?.label||'Unlabeled')+'</td><td>'+esc(v?.reason)+'</td></tr>'}).join('')+'</tbody></table></div>'+
 '<details><summary>Separate synthetic baseline · '+unit.correct+' exact labels out of '+unit.total+'</summary><p>Uses the synthetic model only. '+unit.abstained+' abstentions and '+unit.missed+' risky cases classified routine. These are development fixtures, not a production accuracy estimate.</p>'+unit.rows.map(r=>'<p>'+esc(r.text)+' · <b>'+esc(r.expected)+' / '+esc(r.label)+'</b> (expected / returned)</p>').join('')+'</details></section>';
 const estimate=()=>{
 const inputs=['accts','mins','daymins','other'].map($);
 if(inputs.some(e=>!e.value||!e.checkValidity())){$('estimate').textContent='Enter a valid whole number for each input.';return}
 const [n,m,t,o]=inputs.map(x=>Number(x.value)),v=n*m+t*5+o;
 $('estimate').textContent=Math.floor(v/60)+'h '+v%60+'m projected per week · '+(v<300?'Under target':(v-299)+' minutes to cut for a sub-five-hour week')+' · '+(v<960?((960-v)/60).toFixed(1)+' hours below baseline':'At or above baseline');
 };
 ['accts','mins','daymins','other'].forEach(k=>$(k).oninput=estimate);estimate();
}
function entries(log){return log.length?'<div class="scroll"><table><thead><tr><th>Recorded</th><th>Action</th><th>Invoice / support</th><th>Note</th></tr></thead><tbody>'+log.map(e=>'<tr><td>'+esc(new Date(e.time).toLocaleString())+'<small>'+esc(e.actor||'Simulator')+'</small></td><td>'+esc(e.description)+'</td><td>'+e.ids.map(i=>btn(i,'open:'+i,'link')).join(' ')+'<small>'+esc((e.tickets||[]).join(', '))+'</small></td><td>'+esc([e.note,e.agreement,e.expires?'Expires '+e.expires:'',e.minutes?e.minutes+' min':''].filter(Boolean).join(' · '))+'</td></tr>').join('')+'</tbody></table></div>':'<div class="empty">No decisions on record yet.</div>'}
function historyView(){
 $('content').innerHTML='<div class="panel pad"><h2>'+state.log.length+' events · '+state.log.reduce((a,e)=>a+(e.minutes||0),0)+' minutes logged</h2><p class="intro">Timestamps reflect your device. Pilot dates use Ledgerline’s October 31 snapshot. Export the log before clearing browser storage. This is a local simulation with self-reported reviewers.</p>'+entries(state.log)+'</div>';
}
function tour(){
 if(!frames)frames=replay(data);
 if(!frames.length){$('content').innerHTML='<div class="panel empty">The guided replay needs the original October snapshot. '+btn('Use bundled data','seed','link')+'</div>';return}
 const f=frames[step];
 $('content').innerHTML='<div class="long"><div class="line gap"><div class="small">Step '+(step+1)+' of '+frames.length+' · Runs on an isolated copy</div><div class="row">'+btn('Previous','prev')+btn(step===frames.length-1?'Restart':'Next step','next','main')+'</div></div><div class="panel frame"><img style="width:100%;display:block;border-radius:12px" alt="Guided demonstration, step '+(step+1)+'" src="data:image/svg+xml;charset=utf-8,'+encodeURIComponent(f.svg)+'"></div><p class="gap">'+esc(f.script)+'</p></div>';
}
function modal(title,html){
 $('modal').innerHTML='<div class="line"><h2>'+esc(title)+'</h2>'+btn('Close','close','ghost','x')+'</div>'+html+'<p id="error" role="alert" style="color:#9a3025"></p>';
 if(!$('modal').open)$('modal').showModal();
}
function decisions(force){
 const r=current();const opts=[['hold','Hold this account'],['sent','Already contacted · suppress'],['strategic','Flag for personal review']];
 if(r.route==='support')opts.unshift(['clear','Record account manager clearance']);
 if(r.route==='personal')opts.unshift(['read','Confirm personal read by Finance']);
 if(state.case[r.cid]&&Object.keys(state.case[r.cid]).length)opts.push(['reset','Revert to source rules']);
 const ids=rows.filter(x=>x.cid===r.cid).map(x=>x.id).join(', ');
 modal('Record a decision','<p><b>'+esc(r.name)+'</b><br>'+ids+'</p><div class="box">Applies to this account in the replay. An edit cancels pending drafts. Bank holds and Finance escalation cannot be overridden.</div><label>Action<select id="decision">'+opts.map(([k,v])=>opt(k,v,force||opts[0][0])).join('')+'</select></label><div id="sign"></div><label>Reason or source reference<textarea id="why" maxlength="400" placeholder="Explain what changed and how you verified it."></textarea></label><label>Handling minutes, optional<input id="minutes" type="number" min="0" max="1440" step="1"></label><div class="tools">'+btn('Cancel','close')+btn('Save decision','save','main')+'</div>');
 $('decision').onchange=()=>{
 const act=$('decision').value;
 $('sign').innerHTML=act==='clear'?'<div class="box">Covers '+esc(r.support.map(t=>t.ticket_id).join(', '))+'. Expires Nov 30 or on refreshed data. Outstanding promises, credits or discounts keep the hold.</div><label><input type="checkbox" id="confirm"> '+esc(r.c.account_manager)+' cleared all listed concerns for these invoices</label><label>Customer agreement, if any<input id="agreement" placeholder="Leave blank only if none" maxlength="180"></label>':act==='read'?'<label>Personal reviewer<select id="actor">'+opt('Priya Nair','Priya Nair','')+opt('Dana Ruiz','Dana Ruiz','')+'</select></label><label><input type="checkbox" id="confirm"> Reviewer read the complete draft and checked the customer’s terms.</label>':'';
 };$('decision').onchange();
}
function save(){
 const r=current(),act=$('decision').value,mins=Number($('minutes').value);
 if($('confirm')&&!$('confirm').checked)throw Error('Confirm the named review first.');
 if(!Number.isInteger(mins)||mins<0||mins>1440)throw Error('Enter minutes from 0 to 1,440.');
 AR.change(data,state,r.cid,act,$('why').value,$('agreement')?.value||'',act==='clear'?r.c.account_manager:$('actor')?.value||'Priya Nair',mins);
 sync();$('modal').close();render();toast('Recorded for '+r.name+'. The queue was recalculated.');
}
function taskCSV(){
 const rs=visible();
 csv('Collections-tasks.csv',[['Customer ID','Company','Invoice','Due','USD','Stage','Route','Next owner','Account manager','Review by','Next action','Tickets','Receipts','Notes for HubSpot'],...rs.map(r=>[r.cid,r.name,r.id,r.i.due_date,(r.balance/100).toFixed(2),r.step,policy[r.route],person(r),r.c.account_manager,r.route==='wait'?'':'2026-11-02',next(r),r.support.map(x=>x.ticket_id).join(' '),r.cash.map(x=>x.payment_id).join(' '),state.log.filter(e=>e.ids.includes(r.id)).map(e=>[e.time,e.actor,e.description,e.note,e.agreement,e.expires].filter(Boolean).join(' / ')).join('\n')])]);toast(rs.length+' visible invoice tasks exported.');
}
function showData(){
 modal('Data & rules','<p>Bundled records come from the fictional Ledgerline export. All processing runs locally. Import the original ZIP or the six CSVs together for the same Oct 31 replay.</p><div class="box">'+['ar_aging','invoices','payments','customers','contacts','tickets'].map(k=>'<div class="line"><span>'+k+'.csv</span><b>'+room[k].length.toLocaleString('en-US')+'</b></div>').join('')+'</div><div class="tools">'+btn('Use bundled snapshot','seed')+btn('Import data','import','main')+'</div><p class="small">Decisions are saved per input on this device. A changed input starts a new run without inherited approvals. Verify any prior contacts and holds before using new data.</p><details open><summary>Pilot safeguards</summary><p>Top 50 active accounts by ARR (cutoff '+money(data.cutoff)+', ties included) and strategic flags require a personal read. AM means account manager. Clean drafts wait one full business day. The simulation cannot email, charge, write off, edit a ledger or authorize a plan.</p><p>Use the latest applicable milestone. Failed cards have a separate update request after seven days. At 90 days, route to Dana. A credit or promise pauses contact. Never copy the threatening legacy template.</p><p>Before live use, reconcile Priya’s reminder history, Stripe retries, current receipts, customer terms, the strategic list and any account-manager holds. No provider receives ticket text from this app.</p></details><details><summary>Collections policy</summary><pre>'+esc(room.collections_policy||'No policy supplied. This replay uses the original Ledgerline policy.')+'</pre></details>');
}
async function act(s){
 const [a,v]=s.split(':');
 if(a==='close')return $('modal').close();
 if(a==='data')return showData();
 if(a==='import')return $('upload').click();
 if(a==='seed'){$('modal').close();return load()}
 if(a==='tab'){tab=v;render();return window.scrollTo(0,0)}
 if(a==='filter'||a==='search'){resetFilters();filter=a==='search'?'Overdue':v;query=a==='search'?v:'';sel='';render();return}
 if(a==='row'||a==='open'||a==='veto'){
   $('modal').close();sel=v;
   if(a!=='row'){resetFilters();sel=v;filter='All';query=v;render()}else{const pos=$('list').scrollTop;list();$('list').scrollTop=pos}
   if(a==='veto')return decisions('hold');
   if(innerWidth<=970)$('detail').scrollIntoView({behavior:'smooth'});return;
 }
 if(a==='decision')return decisions();
 if(a==='save')return save();
 if(a==='account')return modal('Account history',entries(state.log.filter(e=>e.ids.some(id=>rows.some(r=>r.cid===current().cid&&r.id===id)))));
 if(a==='batch'){
 const ms=jobs(v); if(!ms.length)return;
 return modal(v==='ready'?'Simulate manager notices':'Advance to November 3', '<p>'+ms.length+' messages cover '+ms.flatMap(m=>m.batch).length+' invoices across the entire queue, including any eligible courtesy notes. Filters do not limit the run.</p><div class="box">'+(v==='ready'?'Managers have through the end of Monday, Nov 2 to intervene. Use Hold account in the outbox to remove a draft.':'Recheck the remaining queue against the same frozen records and simulate the close of the hold window. No new bank data is available.')+'</div><p>No email is sent. Only the local log changes.</p><div class="tools">'+btn('Cancel','close')+btn(v==='ready'?'Stage notices':'Simulate release','go:'+v,'main')+'</div>');
 }
 if(a==='go'){const n=AR.cycle(data,state,v);sync();$('modal').close();tab='Outbox';render();toast(n+' simulated '+(v==='ready'?'notices':'drafts')+' recorded.');window.scrollTo(0,0);return}
 if(a==='tasks')return taskCSV();
 if(a==='drafts'){const ms=jobs('staged');if(!ms.length)return toast('Advance through the manager window before exporting.');return csv('Simulated-outbox.csv',[['Status','To','Subject','Body','Invoices'],...ms.map(m=>['SIMULATION ONLY',m.to,m.subject,m.body,m.batch.map(x=>x.id).join(' ')])])}
 if(a==='log')return download('Review-log.json','application/json',JSON.stringify({asOf:AR.asOf,source,events:state.log},null,2));
 if(a==='reset')return modal('Reset this local pilot?','<p>This removes all decisions and simulated messages for this snapshot from this browser. Export the log first if needed.</p><div class="tools">'+btn('Cancel','close')+btn('Clear pilot','clear','main')+'</div>');
 if(a==='clear'){state=AR.initial();sync();$('modal').close();resetFilters();return render()}
 if(a==='next'||a==='prev'){step=a==='next'?(step+1)%frames.length:Math.max(0,step-1);return tour()}
 if(a==='try'){
 modal('Test ticket wording','<p>Paste a fictional ticket. This test changes no decisions.</p><textarea id="sample" maxlength="2000">We sent a wire yesterday. Please stop the reminders.</textarea><div id="answer"></div>');
 $('sample').oninput=()=>{const z=TicketAI.classify($('sample').value);$('answer').innerHTML=chip(z.label)+' <small>Risk score '+z.score.toFixed(2)+'</small><p>'+esc(z.why)+'</p>'};$('sample').oninput();return;
 }
}
document.addEventListener('click',e=>{const el=e.target.closest('[data-do]');if(el)act(el.dataset.do).catch(err=>{if($('modal').open)$('error').textContent=err.message;else toast(err.message)})});
$('upload').onchange=async e=>{const fs=Array.from(e.target.files);e.target.value='';if(!fs.length)return;try{await load(fs);$('modal').close();toast('Loaded '+data.rows.length+' aging rows.')}catch(err){$('error').textContent=err.message}};
load().catch(e=>{$('loading').textContent='Cannot load the snapshot. Use a current Chrome, Edge or Firefox browser. '+e.message});
