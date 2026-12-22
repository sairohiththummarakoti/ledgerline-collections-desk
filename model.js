/* FIN-1 • English ticket triage. The base set and checks are synthetic. Optional local fit uses solved history.
   No network or dependencies. The caller decides which tickets are still open.
   Only 'routine' clears this check. Never infer settlement from a ticket. */
(() => {
  'use strict';

  // Each string is one labelled training document, independent of the checks below.
  const corpus = {
    risk: [
      'We transferred the full amount last Friday and you still show a balance.',
      'Please check your bank. The wire left our account yesterday.',
      'The check was mailed before the due date. Stop chasing us.',
      'Our remittance advice is attached. Can you apply it to the right account?',
      'We already paid by ACH. Why another reminder?',
      'My payment went through but my account still says past due.',
      'These seats were removed. Why are they still on the bill?',
      'Our invoice is higher than the price we agreed in the contract.',
      'The totals do not add up. Please correct the invoice.',
      'We were charged twice for a single renewal.',
      'The tax amount on the latest bill looks off.',
      'We cancelled months ago and you keep charging our card.',
      'Please hold collections until the credit has been applied.',
      'The billing contact is no longer with the company. We never got this invoice.',
      'We need a refund and an explanation before we pay.',
      'Accounts payable will not release funds until the dispute is resolved.',
      'The payment link does not work. Our corporate card keeps getting declined.',
      'Our client invoices are showing the wrong amounts after the migration.',
      'The export is blank and our accountants are waiting for this report.',
      'Our invoice run failed again and now we are missing transactions.',
      'Everyone is locked out of the portal. Our entire office is blocked.',
      'We cannot log in since the last update and we have a deadline.',
      'This is the third time I have asked for help. Nobody has responded.',
      'We are still waiting for an answer and this is getting frustrating.',
      'I need a manager to call me about the service we received.',
      'This issue keeps coming back. We are considering switching providers.',
      'The dashboard is painfully slow. Staff lose hours every week.',
      'The integration stopped syncing. Records are missing from QuickBooks.',
      'The outage is holding up month end close. Please escalate.',
      'This is unacceptable. The team has been waiting for days.'
    ],
    routine: [
      'How do I export a report to Excel?',
      'Where do I download an invoice as a PDF?',
      'Can you send me a copy of the receipt for our records?',
      'How can I schedule a monthly report?',
      'Where can I see our current subscription plan?',
      'Is there a guide to importing client data?',
      'Can we arrange training for our new staff?',
      'Could you share a link to the onboarding webinar?',
      'How do I invite another user to our workspace?',
      'How can I add a colleague as an administrator?',
      'I would like to change a team member to read only access.',
      'Where do I reset my password?',
      'How do I set up two factor authentication?',
      'Can I update the logo on our invoice template?',
      'How do I customize the email footer?',
      'Where do we change the default time zone?',
      'What file formats are supported for data import?',
      'Do you have documentation for the API?',
      'Where can I generate a new API key?',
      'Is there an integration with QuickBooks?',
      'What are the differences between your plans?',
      'Could we book a demo of the new dashboard?',
      'How do we enable email notifications?',
      'How do I create a recurring invoice for a client?',
      'Can I filter the dashboard by project?',
      'Where can I find the audit log?',
      'Can we save a custom view of our projects?',
      'How do I archive an inactive client?',
      'Can I add a custom field to the customer profile?',
      'Which browsers do you support?'
    ]
  };

  // Explicit danger signals take precedence over a superficially similar FAQ.
  const guards = [
    ['Legal or regulatory escalation', /\b(?:legal|lawyer\w*|attorney\w*|counsel|proceedings|regulator\w*|litigation|sue|lawsuit\w*|ombudsman|solicitor\w*)\b/],
    ['Payment or credit mentioned', /\b(?:paid|settled|wire[ds]?|ach|remit\w*|refund\w*|chargeback\w*|credit (?:note|memo|owed|due)|sent (?:a |the )?(?:che(?:ck|que)|money|funds)|(?:payment|transfer|che(?:ck|que)) (?:was |has |is )?(?:sent|made|cleared|posted|processed|pending|on (?:its|the) way))\b/],
    ['Possible billing dispute', /\b(?:disput\w*|overcharg\w*|double[ -]?bill\w*|duplicate\w*|charged|billed|declined|(?:revised|corrected|void) (?:invoice|bill)|(?:fee|charge) (?:was |would be |should be )?waived|on hold|not paying|unexpected (?:bill|fee|amount)|incorrect|wrong|twice|past due|overdue|cancel\w*|do not (?:contact|chase)|stop (?:sending|emailing|call\w*|chas\w*))\b/],
    ['Unresolved service concern', /\b(?:complain\w*|escalat\w*|outage\w*|broken|unacceptable|frustrat\w*|urgent|blocked|locked out|fail\w*|unusable|still waiting|not working|down again|no (?:reply|response)|nobody (?:has )?(?:responded|replied))\b/]
  ];
  const normalize = text => String(text ?? '').normalize('NFKC').toLowerCase()
    .replace(/[’']/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
  const stop = new Set('a an and are as at be by can could did do does for from have how i if in is it me my of on or our please so that the there this to us we what where will with would you your'.split(' '));
  function features(text) {
    const words = text.split(' ').filter(w => w.length > 1 && !stop.has(w));
    const pairs = words.slice(1).map((w,i) => words[i] + ' ' + w);
    return new Set([...words,...pairs]);
  }

  // Binary term frequency × smoothed inverse document frequency, L2 normalized.
  const base = Object.entries(corpus).flatMap(([label,items]) =>
    items.map(text => ({label, text, terms:features(normalize(text))})));
  function train(docs) {
    const df = new Map();
    for (const d of docs) for (const t of d.terms) df.set(t, (df.get(t)||0)+1);
    function vector(terms) {
      const weights = new Map();
      let norm = 0;
      for (const t of terms) {
        // Unseen words also contribute to length. One known noun in a long,
        // unrelated narrative should not produce an easy pass.
        const w = (t.includes(' ') ? 0.6 : 1) * (1+Math.log((1+docs.length)/(1+(df.get(t)||0))));
        weights.set(t,w);
        norm += w*w;
      }
      for (const [t,w] of weights) weights.set(t,w/Math.sqrt(norm));
      return weights;
    }
    const index = docs.map(d => ({...d, v:vector(d.terms)}));
    function infer(input) {
      const text = normalize(input);
      const terms = features(text);
      const query = vector(terms);
      const neighbors = index.map(d => {
        let sim=0;
        for (const [t,w] of d.v) sim += w*(query.get(t)||0);
        return {d,sim};
      }).sort((a,b)=>b.sim-a.sim);
      // Distance-weighted 5-nearest-neighbor classification. The neutral prior
      // shrinks weak matches toward 0.5. Affinity is NOT a calibrated probability.
      const votes = {risk:0.035, routine:0.035};
      for (const {d,sim} of neighbors.slice(0,5)) votes[d.label] += sim*sim;
      let score = votes.risk/(votes.risk+votes.routine);
      const {d,sim} = neighbors[0];
      const example = sim>=0.20 ? d.text : '';
      let label='uncertain', why='Limited or conflicting evidence. Read the open ticket.';
      const guard = guards.find(([,pattern])=>pattern.test(text));
      if (guard) {
        label='risk';
        score=Math.max(0.90,score);
        why=guard[0]+' · explicit wording';
      } else if (score>=0.68 && sim>=0.23) {
        label='risk';
        why='Similar to tickets labeled as payment or service concerns.';
      } else if (/\b(?:not|no|never|unable|cannot|cant|wont|isnt|hasnt|havent|didnt|doesnt|dont|missing|still|again|error|problem|concern|attempt|payment|pay|balance|credit|billing|warning|urgent|delayed|complaint|trouble|defect|damages|discrepancy|unpaid|unresolved|help me resolve)\b/.test(text)) {
        why='Possible blocker or payment question. Verify before outreach.';
      } else if (score<=0.25 && sim>=0.36 && [...d.terms].filter(t => !t.includes(' ') && terms.has(t)).length>=2) {
        label='routine';
        why='Similar to tickets labeled as routine support questions.';
      }
      return {label, score: Math.round(score*1000)/1000, why, example};
    }
    return infer;
  }
  const synthetic = train(base);
  let model = synthetic;
  let count = base.length;
  const classify = text => model(text);
  // Agent tags are weak labels. Exclude the assessment cohort, unsolved tickets,
  // high priorities, missing tags and duplicates. Never display another firm's text.
  function fit(tickets=[],excludedCustomerIds=[]) {
    const excluded = new Set(excludedCustomerIds);
    const seen = new Set();
    const extras = [];
    for (const t of tickets) {
      if (!t.customer_id || excluded.has(t.customer_id) || t.status!=='solved' ||
          !t.resolved_at || !t.body || !['normal','low'].includes(t.priority)) continue;
      const label = ['How-to','Account change'].includes(t.category) ? 'routine' :
        ['Billing','Bug'].includes(t.category) ? 'risk' : null;
      const text = normalize(t.body);
      if (!label || !text || seen.has(text)) continue;
      if (label==='routine' && guards.some(([,guard]) => guard.test(text))) continue;
      seen.add(text);
      extras.push({label, text:'Solved ticket · '+t.category+' (weak label)', terms:features(text)});
    }
    count=base.length+extras.length;
    model=extras.length ? train([...base,...extras]) : synthetic;
    return count;
  }
  // Synthetic holdout. Do not use for training. 'missed' counts unsafe clearances.
  const holdout = {
    risk: [
      'Why has the invoice doubled since last month? We removed five seats.',
      'Our bank confirms that the wire was delivered on Wednesday.',
      'The payment cleared last week. Please update your records.',
      'We sent a cheque on the 15th. Can you confirm receipt?',
      'I have a dispute with the price on my renewal.',
      'Our entire staff is locked out just before close.',
      'How can I export a report? The download is broken again.',
      'This is our fourth attempt to get an answer from your team.',
      'We were promised a discount but the bill shows full price.',
      'Our books are missing transactions since the update.',
      'We need somebody to call back. We are considering switching.',
      'Please stop emailing us about this balance.',
      'The card was declined twice. Is there another way to pay?',
      'Accounts payable needs the tax corrected before releasing funds.',
      'We already settled this one on Tuesday.',
      'Since the migration the tax amount looks off on every bill.'
    ],
    routine: [
      'How can I export this report to Excel for my director?',
      'Can we get a copy of a receipt for the archive?',
      'Could you point me to the API documentation?',
      'Where can I find the password reset page?',
      'Is it possible to add our logo to the invoice template?',
      'Can we arrange training for the new team?',
      'Can I see a list of supported web browsers?',
      'Can we change the time zone for our office?',
      'How do I invite a new user?',
      'Can I get a tour of your analytics features?',
      'Where do we enable notifications by email?',
      'Is there a guide for creating our first project?',
      'How do I remove a duplicate template?',
      'What is the process to archive a client?',
      'We would like to book a dashboard demo.',
      'Does your platform handle French and English?'
    ]
  };
  function evaluate() {
    const rows=Object.entries(holdout).flatMap(([expected,items])=>items.map(text=>{
      const {label,score}=synthetic(text);
      return {text,expected,label,score};
    }));
    return {total:rows.length,correct:rows.filter(r=>r.expected===r.label).length,
      missed:rows.filter(r=>r.expected==='risk' && r.label==='routine').length,
      abstained:rows.filter(r=>r.label==='uncertain').length, rows};
  }
  globalThis.TicketAI=Object.freeze({classify,evaluate,fit,get examples(){return count;},baseExamples:base.length});
})();
