/* FIN-1. Offline replay of a single dated export. No send or write-back capability. */
(() => {
'use strict';
const asOf='2026-10-31', day=86400000;
const money=n=>new Intl.NumberFormat('en-US',{style:'currency',currency:'USD',minimumFractionDigits:n%100?2:0}).format(n/100);
function cents(v){
  if(!/^\d+(\.\d{1,2})?$/.test(String(v)) || +v>1e10) throw Error('Bad USD amount: '+v);
  return Math.round(Number(v)*100);
}
const total=rs=>rs.reduce((s,r)=>s+r.balance,0);
function days(d){
  if (!/^\d{4}-\d\d-\d\d$/.test(d)||!Number.isFinite(Date.parse(d))||new Date(d).toISOString().slice(0,10)!==d) throw Error('Invalid date '+d);
  return (Date.parse(asOf)-Date.parse(d))/day;
}
const fmt=d=>new Date(d).toLocaleString('en-US',{month:'short',day:'numeric',year:'numeric',timeZone:'UTC'});
const norm=s=>String(s).toLowerCase().normalize('NFKD').replace(/[^a-z0-9]/g,'');
function group(rs,key){const m=new Map();for(const r of rs){const k=r[key];if(!m.has(k))m.set(k,[]);m.get(k).push(r)}return m}
function index(rs,key){const m=new Map(rs.map(x=>[x[key],x]));if(m.size!==rs.length||m.has('')||m.has(undefined))throw Error('Missing or duplicate '+key);return m}
const policy={cash:'Receipt check',support:'Support hold',personal:'Personal review',review:'Finance review',ready:'Ready',wait:'Scheduled',blocked:'Manual hold',closed:'Suppressed',notice:'AM notified',staged:'In outbox'};
function refs(s){return [...String(s).matchAll(/\b(?:inv(?:oice)?[ #:-]*)?(\d{5,})\b/ig)].map(m=>'INV-'+m[1])}
function matchCash(open,receipts){
  const hits=new Map(open.map(a=>[a.invoice_id,[]])),orphans=[];
  for (const p of receipts) {
    const applied=p.invoice_id&&p.applied_date, ids=refs(p.memo), payer=norm(p.payer_name);
    if(applied&&!hits.has(p.invoice_id))continue;
    let cand=open.filter(a=>a.invoice_id===p.invoice_id||ids.includes(a.invoice_id));
    const named=open.filter(a=>payer&&payer===norm(a.customer_name));
    if(!cand.length) {
      const exact=named.filter(a=>cents(a.amount)===cents(p.amount));
      cand=exact.length?exact:named;
    }else if(named.length&&!cand.some(a=>named.includes(a)))cand=[...cand,...named];
    if(!cand.length){
      cand=open.filter(a=>cents(a.amount)===cents(p.amount));
      if(!cand.length)orphans.push(p.payment_id);
    }
    for(const a of cand){
      const ref=ids.includes(a.invoice_id)||a.invoice_id===p.invoice_id;
      const exact=cents(p.amount)===cents(a.amount), same=named.includes(a);
      const reason=[ref&&'invoice ID',same&&'payer',exact&&'amount'].filter(Boolean).join(' + ')||'conflicting signals';
      hits.get(a.invoice_id).push({...p,reason,ambiguous:cand.length>1,ids:cand.map(x=>x.invoice_id),applied:!!applied});
    }
  }
  return {hits,orphans};
}
function stage(d,card){
  if(card)return d>=150?'Write-off check':d>=90?'VP review':d>7?'Card update':'Retry window';
  return d>=90?'VP review':d>=45?'45-day check-in':d>=21?'21-day reminder':d>=7?'7-day reminder':d===-5?'Courtesy':'Wait';
}
function analyze(room){
 const schema={
  invoices:'invoice_id customer_id status paid_date payment_method amount due_date currency',
  ar_aging:'invoice_id customer_id customer_name due_date days_past_due amount status',
  customers:'customer_id name status account_manager current_arr',
  tickets:'ticket_id customer_id subject body status priority category resolved_at',
  contacts:'contact_id customer_id email role first_name status',
  payments:'payment_id received_date amount payer_name memo applied_date invoice_id'
 };
 for(const [k,keys] of Object.entries(schema)){
   if(!room[k]?.length||keys.split(' ').some(v=>!(v in room[k][0])))throw Error('Missing file, rows or required columns in '+k+'.csv');
   index(room[k],keys.split(' ')[0]);
 }
 const {invoices,ar_aging:age,customers,tickets,contacts,payments}=room;
 const inv=index(invoices,'invoice_id'),cust=index(customers,'customer_id'),cts=group(contacts,'customer_id'), ag=group(age,'customer_id');
 const active=customers.filter(c=>c.status==='active').sort((a,b)=>cents(b.current_arr)-cents(a.current_arr));
 if(active.length<50)throw Error('Need at least 50 active billing accounts to establish the protected group.');
 const cutoff=cents(active[49].current_arr);
 const openIDs=new Set(age.map(a=>a.invoice_id));
 if(invoices.some(i=>['open','overdue','payment_failed'].includes(i.status)&&!openIDs.has(i.invoice_id)))throw Error('Unpaid invoice missing from AR aging. Refresh both exports.');
 if(payments.some(p=>days(p.received_date)<0||p.applied_date&&days(p.applied_date)<0))throw Error('Payment outside this replay date. Use the October 31 snapshot.');
 if(tickets.some(t=>!t.customer_id&&t.status!=='solved'))throw Error('Unknown customer on an open support ticket. Resolve before staging.');
 const {hits,orphans}=matchCash(age,payments);
 TicketAI.fit(tickets,[...ag.keys()]);
 const tx=tickets.filter(t=>ag.has(t.customer_id)).map(t=>{
   const text=t.subject+' '+t.body;
   const cited=refs(text).filter(id=>ag.get(t.customer_id).some(a=>a.invoice_id===id));
   const live=!['solved','closed','resolved'].includes(t.status)||!t.resolved_at;
   if(!live&&!cited.length)return null;
   const ai=TicketAI.classify(text);
   const flags=[];
   if(cited.length)flags.push('Invoice cited • '+cited.join(', '));
   if(live&&['urgent','high'].includes(t.priority))flags.push('Elevated priority');
   if(live&&t.category==='Bug')flags.push('Live bug tag');
   if(live&&ai.label!=='routine')flags.push(ai.label==='risk'?'Possible complaint':'Meaning unclear');
   if(live&&/chargeback|regulator|counsel|legal action|proceedings|cancel(lation)?\b/i.test(text))flags.push('Head of Support review');
   return {...t,live,cited,ai,flags};
 }).filter(Boolean);
 const tk=group(tx,'customer_id');
 const rows=age.map(a=>{
   const id=a.invoice_id,cid=a.customer_id,i=inv.get(id),c=cust.get(cid);
   if(!i||!c||i.customer_id!==cid||!/^INV-\d+$/.test(id)||!/^C\d+$/.test(cid))throw Error('Cannot verify customer or invoice ID for '+id);
   const d=days(a.due_date),balance=cents(a.amount), card=i.status==='payment_failed'||i.payment_method==='card';
   const top=cents(c.current_arr)>=cutoff;
   const contacts=cts.get(cid)||[],bill=contacts.filter(p=>/billing/i.test(p.role)&&p.status==='active');
   const contact=bill.length===1?bill[0]:null;
   const cash=hits.get(id), support=tk.get(cid)||[], blockers=support.filter(t=>t.flags.length);
   const faults=[];
   if(!contact||!/^\S+@[^@\s]+\.\w+$/.test(contact.email)||!contact.first_name)faults.push('Verify a single active billing contact');
   if(!c.account_manager||c.status!=='active'||norm(c.name)!==norm(a.customer_name))faults.push('Check account and owner');
   if(i.due_date!==a.due_date||i.currency!=='USD'||cents(i.amount)!==balance||i.status!==a.status||!balance||+a.days_past_due!==Math.max(d,0)||!['open','overdue','payment_failed'].includes(i.status))faults.push('Ledger and aging need reconciliation');
   if(orphans.length)faults.push('Unidentified cash • '+orphans.join(', '));
   const step=stage(d,card);
   const paid=i.paid_date||i.status==='paid'||i.status==='written_off'||cash.some(x=>x.applied&&cents(x.amount)>=balance);
   const base=paid?'closed':cash.length?'cash':blockers.length?'support':faults.length?'review':['Wait','Retry window'].includes(step)?'wait':d>=90?'review':top?'personal':'ready';
   return {id,cid,name:c.name,c,top,contact,stale:contacts.filter(p=>p.status!=='active'&&/billing/i.test(p.role)).length,
   i,d,balance,card,step,cash,support,blockers,faults,base};
 });
 return {rows,tx,cutoff,orphans,unapplied:payments.filter(p=>!p.invoice_id||!p.applied_date),trained:TicketAI.examples};
}
function decision(r,state){
 const hist=state.case?.[r.cid]||{};
 const ev=state.jobs?.[r.id];
 if(r.base==='closed')return 'closed';
 if(hist.hold)return 'blocked';
 if(hist.sent)return 'closed';
 if(r.cash.length)return 'cash';
 if(r.blockers.length&&(!hist.clear||!hist.release||!hist.release.invoices.includes(r.id)||hist.release.until<=asOf||r.support.some(t=>!hist.release.tickets.includes(t.ticket_id))))return 'support';
 if(r.faults.length||r.d>=90)return 'review';
 if(['Wait','Retry window'].includes(r.step))return 'wait';
 if((r.top||hist.strategic)&&!hist.read)return 'personal';
 return ev||'ready';
}
function view(data,state){
 const rows=data.rows.map(r=>({...r,route:decision(r,state)}));
 // Never let a clean sibling invoice bypass an account-level exception.
 for(const siblings of group(rows,'cid').values()){
   const hold=siblings.find(r=>['cash','support','review','personal','blocked'].includes(r.route));
   for(const r of siblings)if(hold&&['ready','notice','staged'].includes(r.route)){r.route=hold.route;r.sibling=hold.id}
 }
 return rows;
}
function draft(batch){
 const r=batch[0],card=r.card,early=r.d<0;
 const ids=batch.map(x=>x.id).join(', '),items=batch.map(x=>x.id+' · '+money(x.balance)+' · due '+fmt(x.i.due_date)).join('\n');
 const subject=card?'Updating your Ledgerline payment method':early?'Upcoming Ledgerline invoice '+ids:'A quick check on '+ids;
 const intro=card?'We couldn’t complete the card payment for the following item'+(batch.length>1?'s':'')+'.':early?'A quick heads-up about an upcoming payment.':'Could you check whether the following '+(batch.length===1?'invoice is':'invoices are')+' scheduled for payment?';
 const request=card?'Please update the card through your secure Ledgerline billing settings. Please don’t email card details.':early?'If payment is scheduled, there’s nothing else to do.':'If payment is on its way, thank you. A payment reference would help us match it.';
 const close=r.d>=45?'If timing is difficult or a charge looks wrong, please reply so we can discuss options.':'If anything looks wrong, please reply and we’ll check it with you.';
 return {to:r.contact?.email||'',subject,body:'Hi '+(r.contact?.first_name||'there')+',\n\n'+intro+'\n\n'+items+'\n\n'+request+' '+close+'\n\nThank you,\nPriya Nair\nLedgerline Billing'};
}
function batches(rows,route){
 const out=[];
 for(const groupRows of group(rows.filter(r=>r.route===route),'cid').values()){
   for(const part of ['card','late','early']){
     const batch=groupRows.filter(r=>(r.card?'card':r.d>0?'late':'early')===part).sort((a,b)=>b.d-a.d||a.id.localeCompare(b.id));
     if(batch.length)out.push({batch,...draft(batch)});
   }
 }
 return out;
}
function record(state,description,ids,note=''){
 state.log.unshift({time:new Date().toISOString(),description,ids,note});
}
function cycle(data,state,phase){
 if(!['ready','notice'].includes(phase))throw Error('Invalid phase');
 const all=batches(view(data,state),phase);
 for(const b of all){
  const r=b.batch[0],ids=b.batch.map(x=>x.id);
  for(const id of ids)state.jobs[id]=phase==='ready'?'notice':'staged';
  record(state,phase==='ready'?'Simulated notice · '+r.c.account_manager:'Staged after AM window · '+r.name,ids,phase==='ready'?'Hold by close of Mon, Nov 2. No external mail.':'Simulated Nov 3 • '+b.subject);
 }
 return all.length;
}
function change(data,state,cid,action,note,agreement="",actor="",minutes=0){
 const scope=data.rows.filter(r=>r.cid===cid);
 if(!scope.length||!['hold','clear','read','strategic','sent','reset'].includes(action)||note.trim().length<3)throw Error('Add a short reason for this decision.');
 let c=state.case[cid]||{};
 const tickets=[...new Set(scope.flatMap(r=>r.support.map(t=>t.ticket_id)))];
 if(action==='clear'){
   if(!actor||actor!==scope[0].c.account_manager)throw Error('Record the named account manager.');
   c.release={invoices:scope.map(r=>r.id),tickets,actor,until:'2026-11-30'};
   if(agreement.trim())c.hold=agreement.trim();
 }
 if(action==='reset')c={};
 else {c[action]=note.trim();if(action==='strategic')delete c.read}
 state.case[cid]=c;
 for(const r of scope)delete state.jobs[r.id];
 record(state,({hold:'Manual hold',clear:'AM clearance recorded',read:'Personal read recorded',strategic:'Strategic review',sent:'Prior outreach • suppress',reset:'Restored source rules'})[action]+' · '+scope[0].name,scope.map(r=>r.id),note.trim());
 Object.assign(state.log[0],{actor:actor||'Priya Nair',tickets,agreement,minutes:+minutes||0,expires:action==='clear'?c.release.until:'',asOf});
}
globalThis.AR={analyze,view,decision,batches,cycle,change,draft,policy,fmt,money,total,asOf,initial:()=>({case:{},jobs:{},log:[]})};
})();
