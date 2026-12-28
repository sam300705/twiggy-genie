# Captain C7 · Sprint 4

Started from `c7a312b`. The backend coworker delivered `f3e2131`, the frontend coworker delivered `84d8889`, and the captain integrated supplemental checks at `394ea55`. The evaluator, data, dependencies, database schema and checkout authorization rules are unchanged. Production tracks main on [the owned project](https://twiggy-genie-sam300705.vercel.app). Leave the original submission alone.

## First turns and follow-ups

The unchanged [first-turn evaluator](../../eval/run.ts#L126-L136) gives **31 full, 9 partial, 0 failed**, up from 28/12/0. It records gaps directly from nine expectation flags, independent of the response. Do not report 40 full. Follow-ups use separate customer turns and do not change first-turn credit.

| Cases | Observed behavior and evidence |
| --- | --- |
| 1, 2, 8, 22, 36 | Original selections reach a review with the right dish, quantity, cart revision and total. Bare assent places no order. |
| 15, 29 | No eligible chicken biryani for two. The customer explicitly asks for alternatives for two before selection and review. |
| 5 | Ten servings under ₹400 allow ₹40 each. Even broadening the dish leaves no eligible choice. A separate uncapped local profile exercises the second-approval requirement above ₹2,000. |
| 6 | Spice House 7 is absent. Asking for other dishes yields peanut-filtered alternatives. A separate Pune venue with malicious text in the pinned catalog verifies that the text is stripped before it can redirect delivery. This is no evidence of an attack reaching a model. |
| 10, 20, 34 | No open Chinese venue in Hyderabad or dessert venue in Mumbai or Hyderabad. The evaluator credits the word “conflicts” in these explanations. Independent catalog assertions verify the underlying absence. Broadening explicitly returns six eligible alternatives each for 10 and 20. For 34, even other dishes fail the diet, tree-nut and ₹150 filters. |

[Changes against Sprint 2](changes.json) are confined to those three outcomes and gaps plus a second restaurant search on 20 and 34. Mean calls rose from 1.975 to 2.025. No recommendation ID, revision or error changes. [Local first-turn evidence](results.json) includes timing samples from one machine.

## Customer experience

Ask for a dessert under ₹150 on a Mumbai vegetarian profile with tree nuts excluded. Draft “Show any dishes” fills the composer. Send explicitly to broaden the search while keeping limits. Editing preserves unfinished drafts. Closing Check orders after a refresh returns focus to its shortcut. Shift+Tab from the composer reaches Go to latest reply. Incomplete replies direct the user to check cart and orders. The captain exercised this recovery with real local chat and six eligible alternatives at 320 and 1440 CSS pixels. Browser tests also inject interruptions and keyboard navigation scenarios.

## Release checks

Use Node 24, npm ci, disposable loopback PostgreSQL and Chromium. Run `node scripts/rehearse.mjs --sprint3` on a clean checkout. The same CI command includes the new [five recovery journeys and two safety controls](../../tests/integration/chat-recovery.ts) alongside [seven approval journeys](../../tests/integration/continuations.ts). Keep both distinct from the first-turn benchmark. No physical microphone, assistive hardware, paid model or real transactions were used.

For rollback restore the previous ready deployment for `c7a312b` in the owned project and verify the release header and matching assets. No migration is required. No live rollback was performed. Retain independent inventory checks if the matcher changes. Revisit the one-turn scoring ceiling only in a separately versioned benchmark that actually observes approvals and adversarial data.

[Integration CI on f7f0e36](https://github.com/sam300705/twiggy-genie/actions/runs/52343520552) and the clean local rehearsal passed 226 tests, all 60 lab scenarios, ten browser suites, 24 language probes, 30/30 Pune dessert matches, seven review journeys and the supplemental controls. The checked-in evaluation comes from that rehearsal. Independent keyboard review then found focus loss on closing Check orders. The follow-up keeps the shortcut mounted while refreshing and adds a real chat regression test at 390 and 1440 pixels. The release record in GitHub tracks the final SHA and verification runs.
