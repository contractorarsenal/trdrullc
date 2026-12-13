# Internal notes (not published)

`.assetsignore` keeps `docs/`, `automation/` and `site-src/` off the website.

## Warnings
- Starter lesson unlocking has never run against real Whop or Discord. Keep `STARTER_CHECKOUT_OPEN` off until checklist G2 passes.
- Full Access checkout is off by default. Deploying it that way stops sales.
- The site says $299; the regular checkout showed $299.99 + $15 fee + tax when last read.
- The workshops and free-access pages link straight to Whop, so the switches do not cover them.
- The bottom bar and hero buttons always link to `/checkout`; the Worker decides whether it opens.
- Web3Forms validation is in the browser only. Server validation applies once `send_email` is configured. Web3Forms' docs say server-side use needs a paid plan with an IP allow list, which is why the server path uses Cloudflare email.
- Legal review still needed: EULA "No Financial Advice" section, footer disclaimers, revised refund policy (effective date unchanged).
- `workshops/after-purchase` has its own Web3Forms form that still asks for a Whop or order email.

## Starter automation design
- Separate Worker (`traderu-starter`) with its own D1. The website Worker and its visit counter are not involved.
- A webhook only says which user to look at. Access is recalculated from Whop's membership and payment lists, so duplicate, late or missing events cannot miscount. A 5 minute cron retries failures, finds missed buyers and rechecks everyone every 6 hours.
- Discord user comes from the membership's `external_accounts`.
- It only ever adds or removes the Starter and lesson roles, one at a time, and refuses to start if one of them is also listed as protected.
- An empty answer from Whop never removes roles.
- Free plan limits: about 8 members rechecked per run, roughly 2,000 a day. Past about 500 Starter members, revisit the schedule.
- If Whop disables the webhook after days of failures, events are not resent; the cron still catches up.

## Sources
Whop: docs.whop.com (webhooks, OAuth, checkout links) and api.whop.com/api/v1/openapi.json. Discord: docs.discord.com/developers. Cloudflare: developers.cloudflare.com (email service, limits). Read on 2026-12-12.
