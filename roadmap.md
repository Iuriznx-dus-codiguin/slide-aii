# Plans: EDU, PRO and Enterprise
- [x] Single source of plan data in `supabase/functions/_shared/plans.ts`; parity tests against the database.
- [x] Database: idempotent payments (`plan_payments`), immediate upgrade, downgrade at period end, cancel, failure, refund, Enterprise contracts.
- [x] Webhook rewritten on top of the database functions; failed events can be redelivered.
- [x] Landing, plan modal, account, FAQ, Terms, e-mails, help center, SEO and support assistant on the new table.
- [x] Corporate chat in `/suporte/corporativo` and contract management in `/admin/suporte`.
- [ ] Create the three EDU offers in Cakto and paste the links in `CHECKOUT_URLS` (blocked: Cakto account owner).
- [ ] Apply migrations 0021 and 0022, then deploy the edge functions and publish.

# Presentation hosting retention (cost reduction)
- [x] Database: hosting rules, offline marking, restore on purchase, purge after 30 days, access checks (shared link, portfolio, slides, views).
- [x] Payment events: refund takes decks offline now; credit purchase restores; renewal failure / cancel end-of-period / pause follow the rule.
- [x] Hourly maintenance: mark offline, schedule notices, delete expired decks and their images.
- [x] Edge functions: block AI edit, speech regeneration and link previews for offline decks.
- [x] App: locked cards and restore banner in the dashboard, unavailable screen in viewer/editor, account notice.
- [x] Emails: new offline / deletion-soon notices; fix copy that promised decks stay forever.
- [x] Terms of Use, Privacy Policy (new versions), help articles, pricing/FAQ copy.
- [x] Tests for the rules; deploy functions; verify.

# Landing page adjustments
- [x] Keep both pricing ribbons moving on mobile, tablet and desktop without a pause button; verify six viewport widths, pointer interaction, seamless copies and reduced motion.
- [x] Add dependable automatic rotation and gradual transitions to hero examples, use cases and billing periods.
- [x] Verify automatic rotation, pause and reduced-motion behavior: 586 tests passed; desktop/mobile browser confirmed all cycles, manual selection and no horizontal overflow or runtime errors.
- [x] Update badge and monthly PRO estimate; simplify MAX qualification.
- [x] Move FAQ to the end and tighten mobile/desktop layout and motion.
- [x] Verify pricing, navigation, FAQ and layout in the browser (360, 390, 768 and 1280px; no horizontal overflow or runtime errors; reduced-motion preference honored).

# Audit continuation
- [x] Confirm refund guard, feedback/cache/salt tables, cookie article and upload limits (Step 0).
- [x] Audit and update dependencies and verify MCP bundle parity (Step 2; bun.lockb removed per user request).
- [x] Align MCP credit balance with application entitlement and test it (Step 3).
- [x] Deploy the ten requested functions (Step 4; mcp withheld until next publish, platform behavior).
- [x] Run unit tests and verify authenticated generation, sharing, editing, exports, feedback and team metrics (Step 5).

# Prepared pricing updates
- [x] Check live quotas and balance impact (8 accounts, all balances zero).
- [x] Apply prepared updates 0017 then 0018 unchanged; verify recorded hashes and live quotas.
- [x] Compare all 84 published help articles with prepared content and run 64 pricing/payment/entitlement tests.

# Search plan execution and credit validation
- [x] Associate existing favicon and preserve the chosen homepage title.
- [x] Improve the existing creation guide and its homepage link.
- [x] Enrich academic and business template examples with review/export guidance.
- [x] Prepare directory outreach without sending; check advertising connection availability.
- [x] Validate code/live credit rules and authenticated modal; 456 unit tests and 11 integration checks passed, 2 skipped.
- [x] Update the saved marketing plan with verified outcomes and external blockers.
- [ ] Align Cakto offers (EDU and PRO) and confirm service fee (blocked: external Cakto offer management access).
- [ ] Verify real customer payment, debit, renewal and refund (blocked: corrected offers and authorized transaction/test account).
- [ ] Publish frontend and request guide indexing (blocked: publishing approval and manual Search Console indexing request).
- [ ] Send editorial pitch / review ads (blocked: sending approval / advertising account connection).

# Enterprise onboarding and pricing copy
- [x] Simplify plan-card copy without changing prices or credit rules.
- [x] Show corporate onboarding before chat and keep the existing saved-answer/contact delivery flow.
- [x] Verify 39 focused tests and desktop/mobile behavior (1280/393px); browser submissions mocked, no real request or email sent.

# Enterprise form email notifications
- [x] Send completed Enterprise forms with all answers and contact details through the existing Resend integration, without duplicate notifications.
- [x] Verify 34 focused tests, successful build check and deploy support-chat.
- [x] Confirm recipient iuri.ads.money.gm@gmail.com, submit a real form in the browser, verify email_log sent and Resend delivered with the full summary; remove only the test conversation and alert, retaining email proof.
