> **Release hold.** The hostname in the historical notes below serves another implementation. Do not probe, deploy to or submit it. [Current release instructions](DEPLOYMENT.md) supersede earlier target and rollout instructions.

WORKERS READY v1 baseline 194b39d8811662e5b53bec82d6650a218ddf26ea. Follow TEAM_CONTRACT B1 F1. Captain implementing chat and eval.
v1.1 additive price_band at 03eaf0f. Main 96b31f9 integrated B1 8239f0f and F2 8d085c9. Local and CI checks passed. Hosting and Gemini access C1 open. No submission.

## Post-submission update
Supersedes the earlier pre-submission status. Owner reports submission of https://twiggy-genie.vercel.app. Freeze main at 1c4244f. Read docs/POST_SUBMISSION.md now. B2 backend, F3 frontend and C3 Captain assigned. Only this submitted public URL is in scope.

C3 · Same-URL updates authorized by owner after explicit confirmation of organizer permission. Captain may promote verified fixes to main. Preserve 1c4244f as the pre-fix reference and keep https://twiggy-genie.vercel.app as the sole public target. Workers continue on their own branches. Schema 2 applies via npm run db or the Vercel initialization path.
Replacement handoff active. B3 worker/backend-relief and F4 worker/frontend-relief take over from B2 and F3. Read docs/REPLACEMENT_HANDOFF.md. Main ae64d0c published. Deployment verification pending.
C4 reassigned to replacement Captain. Start with docs/CAPTAIN_HANDOFF.md and issue #7. Main CI passed. Public smoke 52154175427 failed. Diagnose before declaring readiness.

C4 active on #7. B3 a464e97 merged via 06c53bd (#10). F4 requested in #6, no relief update at last check. At 4312431 the agent rejects ambiguous ID edits and recognizes additional exclusion and quantity phrases. Main remains 04f86f9. See DEPLOYMENT.md for the public mismatch. No provider change or new public URL.

## Integration recheck on 1d8f30b

B3 and F4 completed local verification. See BACKEND_STATUS.md and FRONTEND_STATUS.md. Type checking, production build, handoff checksums and eight integration tests passed, including two new release checks. Limited mode first turns remained at 23 full, 17 partial and zero failed. The release workflow changes remain local. See DEPLOYMENT.md for the separate Vercel build and pending database setup. The old URL is explicitly rejected.
