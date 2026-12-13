# Starter Access: what is needed to unlock lessons automatically

Status: **not built.** The website describes the offer and marks lesson unlocking as "not live yet". Nothing in this repository unlocks a lesson.

## The rule

- First successful $99.99 payment: lesson 1.
- Each later successful renewal: the next lesson.
- A failed or pending payment unlocks nothing.
- Unlocking follows payments, never the number of days since joining.

## Why Whop's built-in drip is not enough

Whop course lessons can be released a set number of days after a student starts the course (`days_from_course_start_until_unlock`). That is elapsed time, so a student whose renewal failed would still receive the next lesson. No Whop API for unlocking a lesson for one user was found in the public docs.

These notes come from reading docs.whop.com, not from the Trader U Whop account. Confirm them in the account before building.

## Proposed design

1. A new Worker route receives Whop webhooks.
   - Verify the signature (Standard Webhooks) before reading anything.
   - Ignore repeat deliveries of the same event id. Whop delivers at least once and retries.
   - Reply within 5 seconds.
2. A new D1 table (separate from `checkout_counter`) stores, per membership: Whop user id, Discord user id, number of successful Starter payments, status.
3. A Discord bot grants a role per unlocked lesson ("Lesson 1", "Lesson 2" ...). Each lesson lives in a channel only that role can see. Sending lessons by bot DM is the alternative.

| Event | Action |
| --- | --- |
| `payment.succeeded` on the Starter plan | add 1 to the count, grant that lesson's role |
| `payment.failed`, `payment.requires_action` | no change |
| `membership.updated` (cancel at period end) | no change until access ends |
| membership deactivated | remove lesson, calls and student question access |
| `refund.created` | remove the lesson that payment unlocked |
| Starter member buys Full Access | give full access, stop counting |

## What is needed from the business

- Approval to create a Whop API key and webhook, and the signing secret stored as a Worker secret.
- The Starter plan id in Whop.
- A Discord bot with Manage Roles, placed above the lesson roles.
- A way to link each buyer's Whop account to their Discord account.
- Starter's Discord permissions: calls channels, lesson channels, student questions. No general chat, Yap, giveaways or other community channels.
- The lesson list, in order.

## Questions to answer

- Is Starter delivered through Whop's Discord app, this bot, or both? They must not fight over the same roles.
- After cancelling, does access last to the end of the paid 14 days? Do unlocked lessons stay?
- While a renewal is past due (Whop retries for about five days), does the member keep access?
- What happens after the last lesson while payments continue?
- Does a returning member continue where they left off?

## Before the "not live yet" label is removed

Test a first payment, a renewal, a failed renewal, a cancellation and a refund against real Whop events. Then set `starterLessonsVerified: true` in `config.mjs` and run `npm run build`.

## Manual fallback

If Starter sales open before this is built, someone has to check each renewal in Whop and grant the next lesson role by hand. The label should stay until that process is agreed and running.
