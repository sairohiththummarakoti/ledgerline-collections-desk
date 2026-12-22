# Ledgerline collections desk

Guided replay · FIN-1 · 31 October 2026  
A rehearsal on fictional records with synthetic narration. Each scene runs in an isolated copy of the application.

## 00:00  ·  Which customers need attention today?

Open the collections desk on October thirty first, twenty twenty six. Priya’s team spends about sixteen hours a week on collections. One of the two people covering the work goes on leave in March. The report lists a hundred and seventeen unpaid invoices. Only fifty four are overdue. The first job is to separate those from everything still current.

## 00:22  ·  Route each overdue invoice exactly once

Here is the first run. Twenty five invoices are eligible for a draft, worth just under a hundred and eighty four thousand dollars. Six need a receipt check. Nineteen have a support hold. Three go to Finance, and one is too early. The biggest opportunity is hiding in those nineteen support holds. Let’s check the most dangerous error first.

## 00:42  ·  One payment matches two invoices

This is Kingsway. A single bank payment of fifty one hundred dollars arrived on October twenty ninth with a blank memo. Two invoices match the payer and the amount. Picking the oldest one would be a guess. The desk blocks both reminders and asks Marcus to check the remittance. Neither invoice is marked paid.

## 01:01  ·  Count the receipt only once

This distinction changes the numbers. Six late invoices worth eighty three thousand, four hundred and forty eight dollars are blocked for cash review. The five unique receipts are worth five thousand one hundred dollars less. Counting the Kingsway receipt twice would overstate cash. Priya can give Marcus the exact list to reconcile.

## 01:22  ·  Read the complaint behind the support tag

Now open Wexler Media. The agent tagged this as an account change. The text says a promised fifteen percent discount is missing. The customer cannot process the invoice. A wording safeguard flags a possible dispute and the invoice number confirms the connection. Hannah needs to verify the discount before any reminder can go out.

## 01:42  ·  Test the local model on two untagged tickets

Here is where machine learning helps. Neither ticket has a category. A local text model looks at the five most similar examples. Negative hours affecting a project total resemble a bug. Replacing a departing employee without changing the seat count resembles routine administration. Historical tags can be wrong. Fourteen of twenty three unresolved tickets need clarification.

## 02:06  ·  Inspect a false alarm before clearing a hold

Here is a mistake. The subject says urgent, which triggers the wording rule. Read the body. This customer only wants the computer to remember a login. That should be routine. But a separate ticket disputes tax on the invoice. Correcting the first classification alone should never release this account. This is why Priya can inspect the evidence.

## 02:27  ·  Find disputes hiding in solved tickets

Filter for tickets that name an unpaid invoice. Fourteen overdue invoices have direct references. Eleven are marked solved in support. Those eleven alone represent two hundred and thirty three thousand, seven hundred and sixty dollars. There is no proof the customers accepted the corrections. Start with the largest balances and ask the account managers to confirm.

## 02:50  ·  A solved case still needs a personal read

Riverside Partners is first. The customer reported sixty two seats for thirty eight people and paused payment. Even though support closed the ticket, the account manager needs to check the correction. A second rule still applies. Riverside is one of the fifty largest accounts, so a person must read the message before contact.

## 03:11  ·  Recalculate after hypothetical clearances

Run the clearance sweep in a separate simulation. Assume that managers clear every concern on those eleven accounts. Seven more invoices qualify, bringing the total to thirty two. Three still need a personal read. One is ninety two days late and goes to Dana. This is an upper bound. No one has approved those accounts or recovered that money.

## 03:32  ·  Prepare one message for two invoices

Go back to the original worklist. Here is the exact draft for Rosales Engineering. Both invoices are seven days late. The tool combines them into one note for Quentin, the active billing contact. Each amount and due date comes directly from the ledger. The message asks for a payment reference if money is already on the way.

## 03:53  ·  Handle a failed card without a threat

A failed card gets a different message. Both charges are beyond the seven day retry period. The note asks Emma to update the card through billing settings. It never asks for card details over email. Real deployment would check the latest Stripe retries and messages to avoid sending a second request.

## 04:10  ·  Simulate the account manager notices

Run the first batch. Twenty five overdue invoices become twenty three messages because two pairs were combined. Four courtesy notes for upcoming invoices are separate. That creates twenty seven simulated notices to account managers. They have one business day to stop an inappropriate reminder. Watch the first row, Okafor Legal.

## 04:32  ·  Stop a reminder after the notice

Now add a test event. Imagine the account manager says Okafor Legal has a bank transfer in progress. This information is invented for the test. Record a hold with a reason. Watch the status change. The desk removes the invoice from the pending batch and preserves the decision in the log.

## 04:49  ·  Advance the clock and run the batch twice

Advance the simulation past the hold window. Twenty six drafts remain, including four courtesy messages. The first customer is still blocked. Run the same step again. Zero new drafts appear. This verifies that rerunning the batch in the same session does not create duplicates. No customer has been contacted.

## 05:09  ·  Trace each decision back to its invoice

Check the log for the two accounts. The first two entries record the simulated notices. Next comes the manual hold. Only Rosales reaches the outbox. A finance reviewer can trace the decision without reverse engineering a score. The record of customer commitments should travel with the account in the real system.

## 05:29  ·  Measure collections after the replay

The result is a working local rehearsal. Priya and Dana can run it without an external model service. Before going live, connect fresh receipts, support records, the strategic account list and previous reminders. Track actual minutes, mistakes and cash applied. Maya wants under five hours a week and a third less overdue within two quarters. Those are targets. A draft alone cannot prove either one.

