/* Run with node test_model.js. No external packages or data required. */
'use strict';
const assert = require('node:assert/strict');
require('./model.js');
const ai = globalThis.TicketAI;
const label = text => ai.classify(text).label;
const baseScore = ai.evaluate();
assert.equal(ai.examples, 60);
assert.equal(label('How do I reset my password?'), 'routine');
assert.equal(label('How do I update our logo on the invoice template?'), 'routine');
assert.equal(label('I need your API documentation. Also, our account was charged twice.'), 'risk');
assert.equal(label('The new law firm will contact our attorney.'), 'risk');
assert.equal(label('Our ACH transfer cleared. Please confirm.'), 'risk');
assert.equal(label('This is a disputed charge.'), 'risk');
assert.equal(label('Please find the remittance details in your inbox.'), 'risk');
assert.equal(label('We are considering switching providers.'), 'risk'); // Learned similarity
assert.notEqual(label('How do I invite another user to our workspace? This is my second attempt.'), 'routine');
for (const text of [null, '', ' ', 'XYZ', 'Hello?', '🕮', 'Can someone help?', 'Cómo puedo cambiar']) {
  assert.equal(label(text),'uncertain');
}
assert.equal(baseScore.total, 32);
assert.equal(baseScore.missed, 0);
assert.ok(baseScore.abstained > 0);
assert.ok(baseScore.correct >= 20);
for (const row of baseScore.rows) {
  assert.ok(row.score >= 0 && row.score <= 1);
  assert.equal(label(row.text), row.label);
}
const solved = {customer_id:'C1',status:'solved',resolved_at:'2026-07-01',priority:'normal',
  category:'How-to',body:'Could we arrange training for the new team at Acme Example?'};
const history = [
  solved, {...solved}, {...solved,customer_id:'C2',body:'Excluded account'},
  {...solved,status:'pending',body:'Open case'},
  {...solved,resolved_at:'',body:'No close date'},
  {...solved,priority:'high',body:'Urgent matter'},
  {...solved,category:'',body:'No category'},
  {...solved,body:'Mislabeled. We already paid.'}
];
assert.equal(ai.fit(history,['C2']), ai.baseExamples+1);
assert.equal(label(solved.body), 'routine');
assert.doesNotMatch(ai.classify(solved.body).example,/Acme/);
assert.deepEqual(ai.evaluate(),baseScore); // Baseline is independent of local history.
assert.equal(ai.fit(history,['C1','C2']), ai.baseExamples);
assert.equal(ai.fit([]), ai.baseExamples);
const {rows,...stats}=baseScore;
console.log('Model checks passed. Synthetic base-model holdout:',stats);
