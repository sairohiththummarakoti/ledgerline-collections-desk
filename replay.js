/* Guided replay. Computes every route, batch and log count in an isolated AR session.
   Stories and voiced narration refer to the supplied October 2026 snapshot only. */
(() => {
'use strict';
function replay(source) {
  const data=JSON.parse(JSON.stringify(source)), state=AR.initial(), results=[];
  const {money,fmt,policy,total}=AR;
  const rows=AR.view(data,state), late=rows.filter(r=>r.d>0), ready=late.filter(r=>r.route==='ready');
  const get=(id,arr=rows)=>arr.find(r=>r.id==='INV-'+id), ticket=n=>data.tx.find(t=>t.ticket_id==='T'+n);
  if(![25469,25852,25811,25787,25750,25906,25907,25708,25848,25539].every(id=>get(id))||
     ![880957,880886,880453,880856,880302,880987].every(id=>ticket(id))||
     late.length!==54||total(late)!==63324500||ready.length!==25||!get(25469).cash.length||
     ![25906,25907,25708,25848].every(id=>get(id).route==='ready')) return [];
  const navy='#152537', muted='#51647a', pale='#dfe6ea', jade='#00775e', amber='#995306', indigo='#5147a5',gray='#54667a';
  const tint=c=>({[jade]:'#e2f5ed',[amber]:'#fff1dc',[indigo]:'#eeecff'}[c]||'#eef2f6');
  const clean=x=>String(x).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
  const rect=(x,y,w,h,fill,rx=12,stroke='none')=>'<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" rx="'+rx+'" fill="'+fill+'" stroke="'+stroke+'"/>';
  const line=(x,y,w)=>rect(x,y,w,1,pale,0);
  const txt=(x,y,v,size=24,color=navy,b=400,anchor='start')=>'<text x="'+x+'" y="'+y+'" fill="'+color+'" font-size="'+size+'" font-weight="'+b+'" text-anchor="'+anchor+'">'+clean(v)+'</text>';
  const tag=(x,y,v,c=jade,w=195)=>rect(x,y,w,41,tint(c),20)+txt(x+w/2,y+28,v,19,c,700,'middle');
  function block(x,y,v,chars=62,size=24,dy=35,max=8,col=navy) {
    const lines=[];
    for(const p of v.split('\n')) {
      let s='';
      for(const word of p.split(/\s+/)){
        if((s+' '+word).length>chars&&s){lines.push(s);s=''}
        s+=(s?' ':'')+word;
      } lines.push(s);
    }
    return lines.slice(0,max).map((l,i)=>txt(x,y+i*dy,l+(i===max-1&&lines.length>max?'…':''),size,col)).join('');
  }
  const cleanText=t=>t.body.trim().replace(/\s+/g,' ');
  const field=(x,y,k,v,col=navy,sz=28)=>txt(x,y,k.toUpperCase(),17,muted,700)+txt(x,y+40,v,sz,col,700);
  function panel(label,heading,body,items,c=jade) {
    return rect(1002,229,534,556,'#ffffff',20,pale)+tag(1036,263,label,c,Math.max(160,label.length*12+45))+
      txt(1036,358,heading,30,navy,700)+block(1036,404,body,36,23,32,6,muted)+
      line(1036,585,466)+items.map(([l,v],i)=>txt(1036,635+i*53,l,21,muted)+txt(1501,635+i*53,v,21,navy,700,'end')).join('');
  }
  const base=(title,tagText,color=jade)=>rect(64,229,912,556,'#ffffff',20,pale)+txt(100,292,title,27,navy,700)+
    tag(936-Math.max(144,tagText.length*12+34),257,tagText,color,Math.max(144,tagText.length*12+34))+line(100,324,836);
  function list(cols,lines,highlight=-1,c=jade,y=375,dy=66){
    return cols.map(([x,l,right])=>txt(x,y,l.toUpperCase(),17,muted,700,right?'end':'start')).join('')+
      lines.map((v,i)=>((i===highlight)?rect(86,y+21+dy*i,864,dy-3,tint(c),10):'')+
        v.map((a,j)=>txt(cols[j][0],y+dy*i+dy*.53+27,a,22,i===highlight?c:navy,i===highlight||j===0?700:400,cols[j][2]?'end':'start')).join('')+
        (i!==highlight&&i<lines.length-1?line(100,y+dy*(i+1)+19,836):'')).join('');
  }
  const four=[ [100,'Customer'],[457,'Invoice'],[655,'Days late',1],[930,'Balance',1] ];
  const standard=(r)=>[r.name,r.id,r.d,money(r.balance)];
  const quote=(t,y=409,max=6,chars=59)=>block(105,y,'“'+cleanText(t)+'”',chars,23,34,max);
  const stamp=(t,y=368)=>txt(102,y,t.ticket_id+'   /   '+(t.category||'No category')+'   /   '+t.status,21,muted,700);
  const note=(y,msg,c=jade)=>rect(99,y,839,65,tint(c),10)+txt(121,y+41,msg,21,c,700);
  const add=(section,title,main,side,hint,script)=>results.push({section,title,main,side,hint,script});
  const privateRows=late.filter(r=>r.top), accounts=new Set(late.map(r=>r.cid)).size;
  const eligible=AR.batches(rows,'ready'),lateB=AR.batches(late,'ready');
  const actions=['support','ready','cash','review','wait'].map(route=>({route,rs:late.filter(x=>x.route===route)}));
  const moneyOf=rs=>money(total(rs));
  const receipt=actions[2].rs,support=actions[0].rs;
  const live=data.tx.filter(t=>t.live);
  const cited=late.filter(r=>r.support.some(t=>t.cited.includes(r.id)));
  const solved=cited.filter(r=>r.support.some(t=>!t.live&&t.cited.includes(r.id)));
  const pending=cited.filter(r=>r.support.some(t=>t.live&&t.cited.includes(r.id)));
  const sumField=(k,v,x,y,c=navy)=>field(x,y,k,v,c,42);
  add('Worklist','Which customers need attention today?',
    base('Accounts receivable','Oct 31, 2026')+sumField('Open balance',moneyOf(rows),101,386)+sumField('Past due',moneyOf(late),570,386,jade)+
    rect(102,475,832,24,'#e9eef2')+rect(102,475,Math.round(832*total(late)/total(rows)),24,jade)+
    txt(102,540,'Past due  ·  '+late.length+' invoices',22,jade,700)+txt(931,540,'Current  ·  '+(rows.length-late.length)+' invoices',22,muted,700,'end')+
    line(102,579,830)+field(103,644,'Invoices in aging',rows.length,navy,37)+field(403,644,'Late accounts',accounts,navy,37)+field(698,644,'Weekly work','16 hours',navy,37),
    panel('FIN-1','Priya’s daily review','Use the aging report to identify due items. Check receipts, tickets and account restrictions before drafting a reminder.',[['Owner','Priya Nair'],['Scope','Collections'],['Mode','Local replay']]),
    'Company snapshot  /  QuickBooks aging report  /  US dollars',
    'Open the collections desk on October thirty first, twenty twenty six. Priya’s team spends about sixteen hours a week on collections. One of the two people covering the work goes on leave in March. The report lists a hundred and seventeen unpaid invoices. Only fifty four are overdue. The first job is to separate those from everything still current.');
  add('Worklist','Route each overdue invoice exactly once',
    base('Overdue worklist',late.length+' invoices')+
    list([[100,'Primary route'],[445,'Invoices',1],[670,'Balance',1],[935,'Share of dollars',1]],
      actions.map(({route,rs})=>[policy[route],rs.length,moneyOf(rs),(100*total(rs)/total(late)).toFixed(1)+'%']),0,indigo,378,59)+
    note(700,accounts+' late accounts   ·   '+late.length+' invoices   ·   '+moneyOf(late)+' overdue'),
    panel('First pass','Follow the money','Most overdue dollars need support review. The desk preserves every warning, but totals use one primary route per invoice.',[['Eligible',moneyOf(ready)],['Other routes',money(total(late)-total(ready))],['Cash applied','$0']],indigo),
    'Primary route counts exclude courtesy notices and other invoices that are current.',
    'Here is the first run. Twenty five invoices are eligible for a draft, worth just under a hundred and eighty four thousand dollars. Six need a receipt check. Nineteen have a support hold. Three go to Finance, and one is too early. The biggest opportunity is hiding in those nineteen support holds. Let’s check the most dangerous error first.');
  const k=get(25469),pay=k.cash[0],ks=rows.filter(r=>r.cid===k.cid);
  add('Receipts','One payment matches two invoices',
    base(k.name,pay.payment_id,amber)+field(101,380,'Unapplied receipt',money(Math.round(Number(pay.amount)*100)),amber,36)+
    field(440,380,'Received',fmt(pay.received_date))+field(755,380,'Memo',pay.memo||'Blank')+
    list([[100,'Invoice'],[408,'Due'],[710,'Days late',1],[932,'Balance',1]],ks.map(r=>[r.id,fmt(r.i.due_date),r.d,money(r.balance)]),-1,amber,501,69)+
    note(697,'Match evidence   /   '+pay.reason+'   /   '+pay.ids.length+' competing invoices',amber),
    panel('Receipt check','Stop both reminders','The payer and amount match twice. Marcus must confirm the allocation. The tool applies no payment and keeps the support warning.',[['Owner','Marcus Bell'],['Rows on hold',ks.length],['Allocated','$0']],amber),
    'Linked evidence  /  Bank receipts, invoice balances and customer identity',
    'This is Kingsway. A single bank payment of fifty one hundred dollars arrived on October twenty ninth with a blank memo. Two invoices match the payer and the amount. Picking the oldest one would be a guess. The desk blocks both reminders and asks Marcus to check the remittance. Neither invoice is marked paid.');
  const receipts=[...new Map(receipt.flatMap(r=>r.cash.map(p=>[p.payment_id,p]))).values()];
  const receiptSum=receipts.reduce((n,p)=>n+Math.round(+p.amount*100),0);
  add('Receipts','Count the receipt only once',
    base('Unapplied receipts','Past due only',amber)+
    list([[100,'Receipt'],[307,'Name on receipt'],[750,'Matches',1],[931,'Amount',1]],
    receipts.map(p=>[p.payment_id,p.payer_name,p.ids.length,money(Math.round(+p.amount*100))]),0,amber,377,59)+
    note(700,receipts.length+' receipts   ·   '+money(receiptSum)+' potentially related to late invoices',amber),
    panel('Reconciliation','Keep totals separate','One ambiguous payment affects two invoices. Each invoice stays open until the accounting system confirms the allocation.',[['Held invoices',receipt.length],['Held balance',moneyOf(receipt)],['Unique receipts',money(receiptSum)]],amber),
    'Only receipts linked to overdue invoices are included in this view.',
    'This distinction changes the numbers. Six late invoices worth eighty three thousand, four hundred and forty eight dollars are blocked for cash review. The five unique receipts are worth five thousand one hundred dollars less. Counting the Kingsway receipt twice would overstate cash. Priya can give Marcus the exact list to reconcile.');
  const w=get(25811),wt=ticket(880957);
  add('Support','Read the complaint behind the support tag',
    base(w.name,w.id,indigo)+stamp(wt)+quote(wt)+
    note(653,'Local classification   /   '+wt.ai.label+'   /   '+wt.ai.why,indigo)+txt(101,757,'Direct invoice reference   ·   '+wt.cited.join(', '),21,muted),
    panel('Support hold','Check the discount','The ticket is filed under Account change. The customer challenges the price and requests a new invoice. A category filter would miss it.',[['Manager',w.c.account_manager],['Days overdue',w.d],['Open invoice',money(w.balance)]],indigo),
    'Local analysis uses ticket text. Pricing decisions stay with Finance.',
    'Now open Wexler Media. The agent tagged this as an account change. The text says a promised fifteen percent discount is missing. The customer cannot process the invoice. A wording safeguard flags a possible dispute and the invoice number confirms the connection. Hannah needs to verify the discount before any reminder can go out.');
  const tx1=ticket(880302),tx2=ticket(880987);
  const half=(t,y,c)=>txt(104,y,t.ticket_id+'   /   '+(t.category||'No category'),20,muted,700)+tag(751,y-27,t.ai.label.toUpperCase(),c,175)+
     quote(t,y+47,3,65)+txt(105,y+158,t.ai.example||t.ai.why,20,c,700);
  add('Support','Test the local model on two untagged tickets',
    base('Ticket comparison',data.trained+' examples',indigo)+half(tx1,371,indigo)+line(102,552,830)+half(tx2,595,jade),
    panel('Local model','Five similar examples','The model compares terms and word pairs with earlier examples. It weights close matches more heavily. An uncertain result goes to review.',[['Unresolved',live.length],['Flagged',live.filter(t=>t.ai.label==='risk').length],['Uncertain',live.filter(t=>t.ai.label==='uncertain').length]],indigo),
    'The model learns from synthetic examples and resolved tickets outside the aging cohort.',
    'Here is where machine learning helps. Neither ticket has a category. A local text model looks at the five most similar examples. Negative hours affecting a project total resemble a bug. Replacing a departing employee without changing the seat count resembles routine administration. Historical tags can be wrong. Fourteen of twenty three unresolved tickets need clarification.');
  const fp=ticket(880453),tax=ticket(880856),taxRow=get(25750);
  add('Support','Inspect a false alarm before clearing a hold',
    base(taxRow.name,'Review required',amber)+stamp(fp)+txt(100,416,'Subject   /   '+fp.subject,25,amber,700)+quote(fp,465,3)+
    note(557,'Classifier   /   '+fp.ai.label+'   /   '+fp.ai.why,amber)+stamp(tax,678)+txt(103,728,tax.subject+'   ·   '+tax.cited.join(', '),24,navy,700),
    panel('False alarm','Read both tickets','The device question is harmless. A different ticket disputes tax on the actual invoice. The account still needs review.',[['Invoice',taxRow.id],['Balance',money(taxRow.balance)],['Decision',policy[taxRow.route]]],amber),
    'A single bad prediction can waste time. Review the full account before lifting a hold.',
    'Here is a mistake. The subject says urgent, which triggers the wording rule. Read the body. This customer only wants the computer to remember a login. That should be routine. But a separate ticket disputes tax on the invoice. Correcting the first classification alone should never release this account. This is why Priya can inspect the evidence.');
  const solvedTop=[...solved].sort((a,b)=>b.balance-a.balance);
  add('Support','Find disputes hiding in solved tickets',
    base('Largest solved disputes',solved.length+' invoices',indigo)+list(four,solvedTop.slice(0,5).map(standard),0,indigo,375,59)+
    note(699,'All '+solved.length+' solved references   ·   '+moneyOf(solved)+' awaiting confirmation',indigo),
    panel('Clearance sweep','Check with the owner','A solved ticket can mean a reply was sent. The export does not confirm that the customer accepted the charge.',[['Cited invoices',cited.length],['Open or pending',pending.length],['All cited balances',moneyOf(cited)]],indigo),
    'Only a ticket that names the invoice and belongs to the same customer counts as a direct reference.',
    'Filter for tickets that name an unpaid invoice. Fourteen overdue invoices have direct references. Eleven are marked solved in support. Those eleven alone represent two hundred and thirty three thousand, seven hundred and sixty dollars. There is no proof the customers accepted the corrections. Start with the largest balances and ask the account managers to confirm.');
  const riv=get(25787),rt=ticket(880886);
  add('Support','A solved case still needs a personal read',
    base(riv.name,riv.id,indigo)+stamp(rt)+quote(rt,421,7)+note(688,'Top 50 by recurring revenue   ·   '+money(data.cutoff)+' cutoff',indigo),
    panel('Protected account','Verify the seat count','Check for a corrected invoice or a credit before any follow-up. Even after clearance, a person must read the message.',[['Owner',riv.c.account_manager],['Days late',riv.d],['Invoice',money(riv.balance)]],indigo),
    'Protected accounts stay outside automatic outreach even when the dispute is resolved.',
    'Riverside Partners is first. The customer reported sixty two seats for thirty eight people and paused payment. Even though support closed the ticket, the account manager needs to check the correction. A second rule still applies. Riverside is one of the fifty largest accounts, so a person must read the message before contact.');
  const scenario=AR.initial();
  for(const r of solved)AR.change(data,scenario,r.cid,'clear','Illustrative scenario only. All account concerns assumed resolved.','',r.c.account_manager);
  const alt=AR.view(data,scenario).filter(r=>solved.some(x=>x.id===r.id)), advanced=alt.filter(r=>r.route==='ready');
  const outcomes=['ready','personal','review'].map(key=>[policy[key],alt.filter(r=>r.route===key)]);
  add('Scenario','Recalculate after hypothetical clearances',
    base('Separate simulation','No records changed',indigo)+
    list([[100,'Route after clearance'],[638,'Invoices',1],[928,'Balance',1]],outcomes.map(([k,rs])=>[k,rs.length,moneyOf(rs)]),0,jade,380,64)+
    field(102,661,'Eligible before',ready.length+' of '+late.length,navy,40)+field(483,661,'Best case after',ready.length+advanced.length+' of '+late.length,jade,40),
    panel('What if','An upper bound','Assume every manager clears every concern on the eleven accounts. Large customers still require review. The 92-day case goes to Dana.',[['Newly eligible',advanced.length],['Added balance',moneyOf(advanced)],['Cash recovered','$0']],indigo),
    'This replay uses a separate copy. No actual account manager approval is implied.',
    'Run the clearance sweep in a separate simulation. Assume that managers clear every concern on those eleven accounts. Seven more invoices qualify, bringing the total to thirty two. Three still need a personal read. One is ninety two days late and goes to Dana. This is an upper bound. No one has approved those accounts or recovered that money.');
  function messageCard(m,title){
    const lines=m.body.split('\n').filter(Boolean);
    const text=lines.slice(0,4).join('\n')+'\n'+lines.slice(4).join(' ').replace('Thank you,','\nThank you,');
    return base(title,'Draft only')+txt(103,371,'To   /   '+m.to,20,muted)+txt(103,414,m.subject,24,navy,700)+
      line(102,441,834)+block(104,482,text,69,21,30,10);
  }
  const msg=n=>eligible.find(x=>x.batch.some(r=>r.id==='INV-'+n)), ros=msg(25906),card=msg(25708);
  add('Drafts','Prepare one message for two invoices',
    messageCard(ros,ros.batch[0].name),
    panel('Standard reminder','Consolidate by account','Both invoices follow the same reminder schedule. One message goes to the active billing contact. The amounts come from the ledger.',[['Invoices',ros.batch.length],['Combined value',moneyOf(ros.batch)],['Days late',ros.batch[0].d]]),
    'Draft text comes from controlled templates. The classifier cannot invent balances or authorize discounts.',
    'Go back to the original worklist. Here is the exact draft for Rosales Engineering. Both invoices are seven days late. The tool combines them into one note for Quentin, the active billing contact. Each amount and due date comes directly from the ledger. The message asks for a payment reference if money is already on the way.');
  add('Drafts','Handle a failed card without a threat',
    messageCard(card,card.batch[0].name),
    panel('Card update','Respect the retry period','The draft asks the customer to update the card securely. Financial concessions and account restrictions require a person.',[['Invoices',card.batch.length],['Combined value',moneyOf(card.batch)],['Card drafts',lateB.filter(b=>b.batch[0].card).length]]),
    'No payment links are fabricated. The real pilot needs current Stripe retry and email history.',
    'A failed card gets a different message. Both charges are beyond the seven day retry period. The note asks Emma to update the card through billing settings. It never asks for card details over email. Real deployment would check the latest Stripe retries and messages to avoid sending a second request.');
  const noticed=AR.cycle(data,state,'ready'),windowRows=AR.view(data,state),pendingB=AR.batches(windowRows,'notice');
  const next=()=>get(25848,AR.view(data,state)),example=next();
  const compact=(rs,index,c)=>list([[100,'Customer'],[495,'Manager'],[930,'Status',1]],rs.map(r=>[r.name,r.c.account_manager,policy[r.route]]),index,c,377,60);
  const examples=arr=>[25848,25906,25708,25858,25952].map(id=>get(id,arr));
  add('Outbox','Simulate the account manager notices',
    base('Notification queue',noticed+' notices')+compact(examples(windowRows),0,jade)+note(698,'Hold window   /   Through close of business on Monday, Nov 2'),
    panel('Simulation','Allow one business day','Managers can pause follow-up before the outbox is prepared. The simulated notices have been recorded locally.',[['Late drafts',lateB.length],['Courtesy drafts',noticed-lateB.length],['Queued notices',pendingB.length]]),
    'Simulated account manager activity only. No email, Slack message or ticket has been sent.',
    'Run the first batch. Twenty five overdue invoices become twenty three messages because two pairs were combined. Four courtesy notes for upcoming invoices are separate. That creates twenty seven simulated notices to account managers. They have one business day to stop an inappropriate reminder. Watch the first row, Okafor Legal.');
  const stopReason='Demo only. Customer reports a transfer in progress. Verify with Marcus.';
  AR.change(data,state,example.cid,'hold',stopReason);
  const held=AR.view(data,state),holdLog=state.log[0];
  add('Outbox','Stop a reminder after the notice',
    base('Notification queue','Hold recorded',amber)+compact(examples(held),0,amber)+note(698,holdLog.ids.join(', ')+'   /   '+holdLog.description,amber),
    panel('Demo input','Test a late change',stopReason,[['Account',example.name],['Pending notices',AR.batches(held,'notice').length],['Manual holds',held.filter(r=>r.route==='blocked').length]],amber),
    'The transfer report is an invented test event. The customer and invoice come from the data room.',
    'Now add a test event. Imagine the account manager says Okafor Legal has a bank transfer in progress. This information is invented for the test. Record a hold with a reason. Watch the status change. The desk removes the invoice from the pending batch and preserves the decision in the log.');
  const staged=AR.cycle(data,state,'notice'),end=AR.view(data,state),out=AR.batches(end,'staged');
  const again=AR.cycle(data,state,'notice'), found=out.some(m=>m.batch.some(r=>r.id===example.id));
  const readyLate=end.filter(r=>r.route==='staged'&&r.d>0);
  add('Outbox','Advance the clock and run the batch twice',
    base('Simulated outbox',staged+' drafts')+compact(examples(end),0,amber)+
    note(698,'Second run   /   '+again+' additional drafts   ·   '+(found?'Review failed hold':'Manual hold respected')),
    panel('Result','Verify before release','The outbox contains only eligible drafts. The customer under manual review stays out. Repeating the same step creates no duplicate drafts.',[['Late messages',out.filter(m=>m.batch[0].d>0).length],['Courtesy messages',out.filter(m=>m.batch[0].d<0).length],['External sends','0']]),
    'Simulated November 3  /  The dated export does not update itself during the replay.',
    'Advance the simulation past the hold window. Twenty six drafts remain, including four courtesy messages. The first customer is still blocked. Run the same step again. Zero new drafts appear. This verifies that rerunning the batch in the same session does not create duplicates. No customer has been contacted.');
  const events=state.log.filter(x=>x.ids.includes(example.id)||x.ids.includes('INV-25906')).reverse();
  add('Audit','Trace each decision back to its invoice',
    base('Activity log','Selected records')+
    list([[100,'Invoice group'],[464,'Action recorded']],events.map(x=>[x.ids.join(' / '),x.description]),1,indigo,386,62)+
    note(697,'Local action count   /   '+state.log.length+' events in this isolated run',indigo),
    panel('Audit trail','Check the history','Compare the paused account with Rosales. Both entered the notice queue. Only Rosales reached the simulated outbox.',[['Notices',noticed],['Changes',1],['Drafts staged',staged]],indigo),
    'This activity log records simulation actions. It is not a payment ledger.',
    'Check the log for the two accounts. The first two entries record the simulated notices. Next comes the manual hold. Only Rosales reaches the outbox. A finance reviewer can trace the decision without reverse engineering a score. The record of customer commitments should travel with the account in the real system.');
  add('Pilot','Measure collections after the replay',
    base('Pilot scorecard','External sends off')+
    field(104,381,'Late invoices in outbox',readyLate.length+' of '+late.length,jade,38)+field(568,381,'Draft balance',moneyOf(readyLate),jade,38)+
    list([[100,'Weekly check'],[553,'Baseline',1],[930,'Target',1]],
      [['Team workload','~16 hours','Under 5 hours'],['Overdue balance',moneyOf(late),'Down one third'],['Incorrect outreach','Unmeasured','Zero']],-1,gray,511,61),
    panel('Pilot only','What Priya needs next','Refresh the bank, Stripe and support records. Add previous reminders and the strategic account list. Track handling time and applied cash.',[['Owner','Priya Nair'],['Backup','Dana Ruiz'],['Live connections','None']]),
    'Targets are Maya’s goals for the pilot. This snapshot cannot prove hours saved or dollars collected.',
    'The result is a working local rehearsal. Priya and Dana can run it without an external model service. Before going live, connect fresh receipts, support records, the strategic account list and previous reminders. Track actual minutes, mistakes and cash applied. Maya wants under five hours a week and a third less overdue within two quarters. Those are targets. A draft alone cannot prove either one.');
  return results.map(({section,title,main,side,hint,script},i)=>{
    const progress=results.map((_,j)=>rect(64+j*(1472/results.length),854,1472/results.length-6,6,j<=i?jade:'#d4dfe5',3)).join('');
    const svg='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 900" width="1600" height="900" style="width:100%;height:auto;display:block;font-family:Inter,Arial,sans-serif">'+
      rect(0,0,1600,900,'#f5f7f9',0)+rect(0,0,1600,94,'#ffffff',0)+line(0,94,1600)+rect(64,23,48,48,jade,11)+
      rect(77,35,6,23,'white',2)+rect(77,54,23,6,'#fff',2)+rect(88,35,12,6,'#96e5c1',2)+rect(88,45,12,5,'#96e5c1',2)+
      txt(128,58,'Ledgerline',29,navy,700)+txt(308,57,'/   Collections desk',24,muted)+
      txt(1166,56,'GUIDED REPLAY',18,muted,700,'end')+tag(1198,27,section,indigo,182)+
      txt(1535,57,String(i+1).padStart(2,'0')+'  /  '+results.length,22,muted,700,'end')+
      txt(64,179,title,44,navy,700)+main+side+txt(65,828,hint,20,muted)+progress+'</svg>';
    return {svg,script};
  });
}
globalThis.replay=replay;
})();
