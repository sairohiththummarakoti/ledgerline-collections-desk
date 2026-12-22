'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const read=require('./run.js');require('./replay.js');
let data,room;
test.before(async()=>{({data,room}=await read(process.argv[2]))});
const route=(rs,k)=>rs.filter(r=>r.route===k);
const row=(id,s=AR.initial(),d=data)=>AR.view(d,s).find(x=>x.id==='INV-'+id);
const late=(s=AR.initial())=>AR.view(data,s).filter(r=>r.d>0);
const clear=(s,r,agreement='')=>AR.change(data,s,r.cid,'clear','Simulated resolution',agreement,r.c.account_manager,5);
test('all late rows have exactly one disposition',()=>{
 const rs=late();assert.equal(data.rows.length,117);assert.equal(rs.length,54);assert.equal(AR.total(rs),63324500);
 const expected={cash:[6,8344800],support:[19,35964100],review:[3,183300],ready:[25,18363100],wait:[1,469200]};
 for(const [k,v] of Object.entries(expected))assert.deepEqual([route(rs,k).length,AR.total(route(rs,k))],v);
 assert.equal(rs.filter(x=>x.top).length,6);assert.equal(data.cutoff,4368000);
 assert.ok(!rs.some(r=>r.top&&r.route==='ready'));
});
test('seven unapplied receipts, one ambiguous with two affected invoices',()=>{
 assert.equal(data.unapplied.length,7);assert.deepEqual(data.orphans,[]);
 assert.equal(new Set(route(late(),'cash').flatMap(r=>r.cash.map(p=>p.payment_id))).size,5);
 for(const id of [25469,25852]){
  const r=row(id);assert.equal(r.route,'cash');assert.deepEqual(r.cash[0].ids,['INV-25469','INV-25852']);
  const s=AR.initial();clear(s,r);assert.equal(row(id,s).route,'cash');
 }
 assert.equal(row(25867).cash[0].payment_id,'PAY-65808');
 assert.equal(row(26000).cash.length,0);
});
test('overrides require AM evidence and respect personal and finance review',()=>{
 let s=AR.initial(),r=row(25787);
 assert.equal(r.route,'support');assert.ok(r.blockers.some(t=>t.status==='solved'));
 assert.throws(()=>AR.change(data,s,r.cid,'clear','Needs evidence'),/manager/);
 clear(s,r);assert.equal(row(25787,s).route,'personal');
 AR.change(data,s,r.cid,'read','Read by Priya');assert.equal(row(25787,s).route,'ready');
 clear(s,row(25539));assert.equal(row(25539,s).route,'review');
 clear(s,row(25712),'Payment promised November 4');assert.equal(row(25712,s).route,'blocked');
 assert.ok(s.log[0].tickets.includes('T880757'));assert.equal(s.log[0].minutes,5);
});
test('new ticket or expiry invalidates release; no cross-account clearances',()=>{
 const s=AR.initial(),r=row(25712);clear(s,r);assert.equal(row(25712,s).route,'ready');
 const changed=structuredClone(room);
 changed.tickets.push({...room.tickets.find(t=>t.ticket_id==='T880957'),ticket_id:'T990022',customer_id:r.cid,body:'We have already paid by wire.'});
 assert.equal(row(25712,s,AR.analyze(changed)).route,'support');
 s.case[r.cid].release.until='2026-10-30';assert.equal(row(25712,s).route,'support');
});
test('hypothetical sweep leaves 3 personal reads and 1 VP escalation',()=>{
 const s=AR.initial();const picks=late().filter(r=>r.blockers.some(t=>!t.live&&t.cited.includes(r.id)));
 assert.equal(picks.length,11);assert.equal(AR.total(picks),23376000);
 for(const r of picks)clear(s,r);
 assert.equal(route(late(s),'ready').length,32);assert.equal(AR.total(route(late(s),'ready')),26325100);
 assert.equal(route(late(s),'personal').length,3);assert.equal(route(late(s),'review').length,4);
});
test('stage twice, hold a pair, release twice. Never generate duplicate or threatening mail',()=>{
 const s=AR.initial(),rs=AR.view(data,s),drafts=AR.batches(rs,'ready');
 assert.equal(drafts.length,27);assert.equal(drafts.filter(m=>m.batch[0].d<0).length,4);
 assert.equal(AR.batches(late(s),'ready').length,23);
 assert.equal(drafts.filter(m=>m.batch.length===2).length,2);
 for(const m of drafts){assert.ok(m.batch.every(r=>r.contact.status==='active'));assert.doesNotMatch(m.body,/suspend|legal action|collection agency|https?:|\{\{/i)}
 assert.equal(AR.cycle(data,s,'notice'),0);assert.equal(AR.cycle(data,s,'ready'),27);assert.equal(AR.cycle(data,s,'ready'),0);
 AR.change(data,s,'C1341','hold','Simulated pending transfer');assert.equal(AR.cycle(data,s,'notice'),26);
 assert.equal(AR.cycle(data,s,'notice'),0);assert.equal(s.log.length,54);
 assert.ok([25708,25975].every(id=>row(id,s).route==='blocked'));
});
test('restrict new strategic flag, suppress prior contact, and revert with an audit trail',()=>{
 const s=AR.initial(),r=row(25848);
 AR.change(data,s,r.cid,'strategic','Named by Finance');assert.equal(row(25848,s).route,'personal');
 AR.change(data,s,r.cid,'sent','Existing prior reminder');assert.equal(row(25848,s).route,'closed');
 AR.change(data,s,r.cid,'reset','Prior entry incorrect');assert.equal(row(25848,s).route,'ready');assert.equal(s.log.length,3);
});
test('reject missing source files, paid conflicts, stale contact and incomplete AR',()=>{
 assert.throws(()=>AR.analyze({...room,payments:[]}));
 assert.throws(()=>AR.analyze({...room,ar_aging:room.ar_aging.slice(1)}));
 const x=structuredClone(room);
 x.invoices.find(i=>i.invoice_id==='INV-25848').status='paid';
 x.contacts=x.contacts.filter(c=>c.customer_id!=='C1504');
 const result=AR.analyze(x);assert.equal(row(25848,AR.initial(),result).route,'closed');
 assert.equal(row(25906,AR.initial(),result).route,'review');
});
test('real open tickets, known false alarm and cross-tag invoice dispute',()=>{
 const open=data.tx.filter(t=>t.live);assert.equal(open.length,23);
 assert.deepEqual(['risk','routine','uncertain'].map(label=>open.filter(t=>t.ai.label===label).length),[8,1,14]);
 assert.equal(open.find(t=>t.ticket_id==='T880453').ai.label,'risk');
 assert.equal(row(25811).route,'support');assert.equal(row(25811).blockers[0].category,'Account change');
});
test('guided replay executes and never changes source state',()=>{
 let before=JSON.stringify(data);
 assert.equal(replay(data).length,17);assert.equal(JSON.stringify(data),before);
});
