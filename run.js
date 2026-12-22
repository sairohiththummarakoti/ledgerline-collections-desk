const fs=require('node:fs');
require('./import.js'); require('./model.js'); require('./engine.js');
async function read(path='snapshot.zip'){
 const file=new File([fs.readFileSync(path)],'room.zip');
 const room=await RoomIO.read([file]);
 const data=AR.analyze(room);
 return {data,room};
}
module.exports=read;
if(require.main===module)read(process.argv[2]).then(({data})=>{
 const rows=AR.view(data,AR.initial());
 const late=rows.filter(r=>r.d>0);
 const tally=rs=>[rs.length,AR.money(AR.total(rs)),new Set(rs.map(r=>r.cid)).size];
 for(const k in AR.policy)console.log(k,tally(late.filter(x=>x.route===k)),tally(rows.filter(x=>x.route===k)));
 console.log('ready',rows.filter(x=>x.route==='ready').map(r=>[r.id,r.name,r.step]));
 console.log('support',rows.filter(x=>x.route==='support').map(r=>[r.id,r.name,r.blockers.map(t=>t.ticket_id)]));
 console.log('cash',rows.filter(x=>x.cash.length).map(x=>[x.id,x.name,x.cash[0].payment_id]));
 console.log('tickets',data.tx.map(t=>[t.ticket_id,t.ai.label,t.flags.join('/')]));
 console.log('faults',rows.filter(r=>r.faults.length).map(r=>r.faults),'training',data.trained);
});
