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
