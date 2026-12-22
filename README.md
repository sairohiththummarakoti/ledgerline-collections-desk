# Ledgerline Collections Desk

[Open the app](https://sairohiththummarakoti.github.io/ledgerline-collections-desk/) · [ChatGPT Sites mirror](https://ledgerline-collections-sai26.sairohith-thummarako.chatgpt.site) · [Watch the narrated demo (5 min 54 sec)](https://ledgerline-collections-sai26.sairohith-thummarako.chatgpt.site/demo) · [Read the walkthrough](Demo-Script.md)

Which customers can Finance safely contact today? This browser app checks overdue invoices against unapplied receipts, support tickets and billing contacts, then groups eligible invoices into draft reminders. It uses a local text classifier and fixed collection rules. It never sends email or applies payments.

The fictional Ledgerline snapshot for October 31, 2026 contains **54 overdue invoices totaling $633,245**. Of these, **25 invoices worth $183,631** qualify for simulated follow-up. These figures describe the queue and do not represent cash collected.

## Run in under a minute

Choose **Code → Download ZIP** on GitHub, extract the project, then open **index.html** in a recent Chrome or Edge browser. The page embeds all six necessary CSVs, the source policy, and the original templates. No setup, server, account or key is needed. If local storage is disabled, export your decisions before closing. For a consistent localhost origin you can instead run `python -m http.server 8080 --bind 127.0.0.1` here and open http://127.0.0.1:8080/.

**Optional data import.** The app includes a compact fictional snapshot. The complete assessment data room is excluded. If you already have the original Ledgerline ZIP, choose Data & rules → Import data to load it locally. Both versions give the same initial results. Use Activity → Reset pilot to erase the local trial after exporting its history. Changing any required input starts a separate state. Work on a single browser and tab. The pilot date stays fixed, including during the simulated notice window.

## Try the decision path

1. Open Kingsway. PAY-65805 could apply to two $5,100 invoices. Marcus must reconcile the one receipt. Neither invoice can advance on an account-manager override.
2. Search Wexler Media. T880957 is tagged Account change but disputes a missing discount. Account-manager review comes before collections. Look at Checks to inspect the T880453 false alarm or test alternate wording.
3. Choose Solved disputes and filter by account manager. For a hypothetical test, choose Riverside Partners and Record decision. Only simulate a clearance if the manager has verified all listed concerns. Type a reason, leave the agreement field empty, check the named clearance, then save. The case still needs a personal read. A promise or adjustment entered in the agreement field keeps the account blocked. Revert to source rules via Record decision to undo a test.
4. Open Ready and inspect Rosales Engineering. Two invoices share one draft. Stage manager notices for the full queue. Simulate a hold on Okafor Legal. Advance through Monday's veto window to Tuesday, November 3. The simulated outbox should have 26 messages, including four courtesy notes. No sends occur.
5. Export visible tasks as CSV for a handoff to Finance or import mapping in HubSpot. Outbox exports only simulated released drafts. Activity exports a JSON action log. Guided demo steps run on an isolated copy.

## Baseline and limits

The aging export has 117 unpaid invoices. Signed days from the due date distinguish future invoices from those due today. The October snapshot has 54 past-due invoices on 51 accounts, totaling $633,245. The disjoint primary decisions are 6 possible receipts ($83,448), 19 support holds ($359,641), 3 Finance escalations ($1,833), 1 before its first reminder ($4,692), and 25 ready for simulation ($183,631). Five receipts tied to overdue items total $78,348. There are seven unapplied receipts across the whole export. A receipt is evidence to investigate, never a posting.

Amounts use integer cents. Invoice and customer IDs join the source tables. Receipt matching considers direct IDs, memo references, normalized payer and amount. Ambiguity stays with the accountant. A fallback based on amount alone can overblock unrelated accounts. Any unassigned, unmatched payment stops routine processing pending reconciliation. In production a fresh transaction feed and atomic recheck are essential.

Top 50 means the 50 largest active accounts by current ARR, including ties at the cutoff. The specific strategic-account file was unavailable. Priya can flag one manually. Only the single active billing contact is used. The export has no contact history, Stripe retry events, customer promises or AM approvals. Latest applicable reminders use the -5, +7, +21, +45 day cadence. Failed cards have a separate path after the seven-day retry window. Aging of 90 days routes to Finance. This prototype cannot authorize a plan, write-off, or dispute resolution. Payment terms over 90 days require CEO approval. No automated suspension threats are permitted.

The model uses weighted five-neighbor classification of TF-IDF word and word-pair features, with risk wording safeguards and an abstention region. It learns locally from 60 synthetic examples and 409 weakly labeled solved tickets excluding all aging customers. No LLM or remote inference is used. Ticket text never becomes an instruction or email. A separate AI read of 23 unresolved tickets is in labels.json for qualitative comparison only. It is not human ground truth. Synthetic examples and tests are development inputs. The main queue retains raw evidence so the team can find false positives.

Reviewers self-attest names. Clearances cover the displayed account, invoices and tickets, and expire after 30 replay days or on an input refresh. Browser state is local, not an immutable multiuser control. History outside this snapshot is unknown. A production service needs an authenticated ledger of approvers, role-based access, expiring rights, a maintained exception list, a durable deduplication key, live payment and dispute refresh, the actual notice deadline and a check for new activity immediately before sending. Use only approved systems. Never import real customer data into this exercise.

## Proposed production design

The production proposal would give one collections agent four read-only tools for invoices, payments, disputes and contact history. A rules engine would check eligibility, route exceptions to Finance, and recheck payments before delivery. This repository implements the browser prototype. Contact history, live API connections, an LLM agent and email delivery remain future work.

## Rebuild and verify

Use Python 3 and Node 22.2+ for optional development. The deployed page itself needs neither.

```sh
python build.py
node test_import.js
node test_model.js
node test_engine.js
node run.js
```

Pass a path to the full data-room ZIP after test_import.js or test_engine.js to verify it directly. The former skips the full-archive check when the original file is absent. The source has no third-party runtime dependencies.

- build.py assembles index.template, the scripts, labels and snapshot into a single standalone file.
- import.js reads the ZIP or flat CSVs without extracting files to disk.
- engine.js controls money, customer holds, receipt checks, manager notices and draft composition.
- model.js holds training examples, classification, explanations and synthetic checks.
- ui.js implements filters, logs, adjustments, exports and the workload scenario.
- replay.js produces the guided walkthrough programmatically. Demo-Script.md contains the editable narration.

No elapsed-time or cash improvement is inferred from the replay. Check actual handling time with Priya, monitor incorrect reminders and cleared exceptions, and reconcile changes in overdue balances to payments, credits and write-offs separately.
