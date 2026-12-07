# Publication integrity incident — 2026-12-07

Evidence: Pages run 47724554557 built/deployed but all eight verification attempts failed on index.html. Cloudflare proxies aison.hk to GitHub Pages; email obfuscation is enabled, Rocket Loader and minification off. The homepage contains mailto links and a visible contact address. Email rewriting is the leading hypothesis, not a confirmed raw byte comparison. The independent watchdog's old reminder interval was six hours.

## Release gate — after explicit approval only

1. Retrieve the exact Pages artifact and matching public receipt. Compare SHA-256 of raw bytes for all four receipt artifacts and canonical /, with and without a fresh query. Record HTTP status, effective URL, CF-Cache-Status, Age, ETag, expected/actual hash and email-rewrite markers. If origin bytes disagree, investigate deployment race or artifact assembly first.
2. If edge email rewriting is confirmed, append the reviewed cloudflare-integrity-rule.json to Cloudflare Configuration Rules (http_config_settings), preserving all other rules. This turns email obfuscation off only on /, /index.html and /daily.html at aison.hk. Public contact addresses on these routes become easier to scrape; no global setting change. See https://developers.cloudflare.com/rules/configuration-rules/settings/ and https://developers.cloudflare.com/waf/tools/scrape-shield/email-address-obfuscation/.
3. Purge only affected public URLs if stale. If mismatch persists, inspect cache rules and origin headers; do not weaken SHA-256 gates.
4. Merge only with all existing checks green. Verify deployed receipt date, source hashes, rank/IDs, all four raw artifact hashes plus canonical /, and full LIVE source equality. The independent monitor must also check active/verified LIVE age <=24h. Do not label a failed check healthy.
5. Separately redeploy aison-publication-watchdog from worker.mjs after approval; preserve MONITOR_STATE KV, cron, email bindings, recipients and observability. Read back deployed code and state. Test initial alert, 5/10/15 minute hash retries, 12h reminder and single recovery using isolated fixtures, not a fabricated production outage. KV remains eventually consistent, not exactly-once.
6. Rollback: revert feature PR; restore prior Worker version and bindings; remove only the added configuration rule and purge affected URLs if necessary. Keep existing WAF and monitoring active.

Pages now pins the built receipt date for post-deploy verification and allows 5/10/15 minute retries; sentinel avoids dispatching while Pages is in progress, and DAILY failure no longer prevents LIVE check. No editorial data, recipients, DNS, production route, merge policy or required checks are changed.

Tests: python -m unittest discover -s tests -p 'test_publication.py'; node --test ops/independent-monitor/worker.test.mjs. Production acceptance is separate from PR CI.


## V2 review evidence and release requirements

Artifact 16019146144 (run 47724554557, commit 8626d28ee285403d5b1a7dd2b9c2090e5027c8e4) was downloaded and unpacked. All four actual bytes match the built receipt exactly:
- data/latest.js: 96781 bytes, 1562602ba9c58f8dd974c1cede6765677946de56a099e1686bf4cb1fe52af4ac
- data/editorial.js: 2741 bytes, 64878ae72414df04d8ac84f9af13dea2b40d1262f242f480feb793ed836cf7c9
- index.html: 34734 bytes, 4a634fc889ec78277f34f7e027234051d86e6e837592d34103018e592b768ef9
- daily.html: 40578 bytes, a7580115c2fe7cb0a5f55376fdc2d4414d8ec741d11d4e6c9be8b4783bdb8b16

Artifact index.html contains two mailto links and three occurrences of the public email address; zero data-cfemail, /cdn-cgi/l/email-protection or email-decode.min.js markers. Public raw response unavailable from the review environment (DNS resolution failed; web fetch failed). This confirms internal artifact consistency, not origin-to-CDN equivalence. Do not apply a Cloudflare rule until edge bytes/headers are compared against a matching receipt.

V2 tracks incident scope separately, preserves old delivered-state migration, prevents alternate error categories from suppressing the 15-minute overall escalation, and only reports scoped recovery after positive verification. Network failure/skipped checks do not imply recovery. A grouped notification lists affected scopes. Normal public routes and query-busted routes must both verify. The sentinel reads durable Actions run IDs instead of waiting 900 seconds, preserves the two-dispatch cap, marks in-flight builds pending (no issue close or false verified label), and escalates an active deployment older than 70 minutes without overlapping dispatch. Review remaining eventual consistency: KV delivery cannot guarantee exactly once; GitHub run-list visibility is eventually consistent. No runtime configuration change before approval.

The branch-only `publication-evidence.yml` collects raw comparison evidence from a GitHub runner using the original Pages tar and public read-only requests, including a TLS-verified direct GitHub Pages IP request. Its success means collection ran, not publication passed. A changed receipt makes historical comparison inconclusive. The workflow never runs on main; remove the incident-specific trigger once review evidence is recorded. Pages now also pins the expected commit SHA; ordinary and fresh checks must match the same receipt commit. LIVE source freshness is evaluated separately from public LIVE equality.

## Confirmed origin versus edge evidence (2026-12-07)

[Read-only run 47734626489](https://github.com/palyuepal/aison-news/actions/runs/47734626489) and [repeat run 47734817254](https://github.com/palyuepal/aison-news/actions/runs/47734817254) matched the original receipt commit `8626d28ee285403d5b1a7dd2b9c2090e5027c8e4`, with a stable receipt before/after each mode. Direct GitHub Pages origin verified all four artifact hashes plus `/`. Cloudflare edge verified both JavaScript payloads, but `/` and `/index.html` were 35,532 bytes vs 34,734, with 1 data-cfemail, 2 email-protection URLs, 1 email-decode.min.js and no mailto links (original has two). This confirms email obfuscation is a cause of the homepage mismatch, including cache-busted requests. `/daily.html` was 41,034 bytes vs 40,578 (456 extra), SHA-256 `9c7630efee6ae97c0b99e3fc883d674862bf8128c4788b5ecd660ed9f804a0f8`, without email protection, beacon or challenge markers. This is a separate unresolved edge transform. Do not mark the incident resolved or assume the email rule is sufficient. Do not disable broad Cloudflare security/analytics settings. Require exact explanation and a narrow reviewed fix for both HTML routes, then all raw hashes must match on ordinary, fresh and origin requests.
