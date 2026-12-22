# Trader U 3.0 launch checklist

Work top to bottom. Full Access can launch on its own (parts A, C1, C4 and F1). Starter needs everything.

**Never paste a key, token or secret into a chat, email or file.** Where one is needed you type it straight into your own terminal.

## A. Open decisions (see LAUNCH-STATUS.md)

- [ ] **Price buyers see.** Site: $299. Checkout: $299.99 + $15.00 service fee + tax ($348.22 in the test location).
- [ ] **Affiliate checkout price.** Open your affiliate checkout link in a private window and compare.
- [ ] **Workshop price.** Page: $149.99. Checkout: $97.99 + $4.90 fee.

## B. Already done 

- [x] Website redesign, mobile redesign, 3D cards and coin, FAQ, pricing, popup
- [x] Support form with four required fields
- [x] Separate on/off switches for Full Access and Starter checkout (Full Access on, Starter off)
- [x] Server-side support email (off until part E)
- [x] `/free-class` redemption page and `/starter-welcome` setup page
- [x] Starter automation (`automation/` folder), tested against stand-in Whop and Discord services. Not yet run against your accounts.
- [x] (Earlier launch) Affiliate rotation unchanged at that time; rotation since removed, /checkout always uses the affiliate checkout

## C. Inside Whop

### C1. Full Access: send buyers to their free class (after the site is deployed)
1. **Dashboard > Checkout links**.
2. Open the Full Access link, then its advanced options.
3. Set **Redirect after checkout** to `https://traderuinsider.com/free-class/` and save.
4. Repeat for the affiliate checkout if you control it.

To end the promotion later: tell me (I set `freeClassBonus: false`), and clear that redirect.

### C2. Starter: the two keys
The product and the $99.99 every-14-days plan exist (`plan_9wT9gL0CbnDAb`). Checkout showed $99.99 + $5.00 service fee + tax.
1. Go to `https://whop.com/dashboard/developer` > **Account API Keys** > **Create**. Make a key named **setup** with custom permission `developer:manage_webhook`. Delete it after part C4.
2. Create a second key named **starter-automation** with only: `member:basic:read`, `member:email:read`, `payment:basic:read`, `plan:basic:read`, `access_pass:basic:read`, `webhook_receive:payments`, `webhook_receive:memberships`, `webhook_receive:refunds`, `webhook_receive:disputes`.

### C3. Starter: do not share the purchase link yet
Anyone who buys through Whop before part G2 passes gets no automatic Discord access. Keep the plan unlisted in your Whop store until then.

### C4. Starter: connect the webhook (after part F2 has given you the automation's address)
```sh
read -s "KEY?Paste the setup key, then press Enter: "; echo
curl -X POST https://api.whop.com/api/v1/webhooks \
  -H "Authorization: Bearer $KEY" -H "Api-Version-Date: 2026-12-09-3" -H "Content-Type: application/json" \
  -d '{"title":"Starter automation","url":"https://YOUR-ADDRESS.workers.dev/whop/webhook","api_version_date":"2026-12-09-3","events":["payment.succeeded","payment.failed","membership.activated","membership.deactivated","membership.updated","membership.cancel_at_period_end_changed","refund.created","refund.updated","dispute.created","dispute.updated"]}'
```
The reply contains `webhook_secret` (starts `ws_`). Enter it in part F2 step 6. Then delete the setup key.

## D. Inside Discord

### D1. Create the bot
1. `https://discord.com/developers/applications` > **New Application** > name it **Trader U Access**.
2. **Bot** > **Reset Token**. Keep the page open; you paste the token in F2 step 6.
3. Copy the **Application ID** from **General Information**, then open this address with your ID in it and choose your server:
   `https://discord.com/oauth2/authorize?client_id=YOUR_APPLICATION_ID&scope=bot&permissions=268435456`

### D2. Create the roles
**Server Settings > Roles > Create Role**: `Starter Access`, then `Lesson 1`, `Lesson 2`, ... one per lesson. Give them no permissions. Drag the **Trader U Access** bot role **above** all of them.

### D3. Create the Starter channels
For each channel: right-click > **Edit Channel > Permissions**. Turn **View Channel** off for `@everyone`, then add the roles below with **View Channel** on.

| Channel | Who can view |
| --- | --- |
| Each calls channel | Starter Access, your Full Access role, staff |
| Student questions | Starter Access, your Full Access role, staff |
| `lesson-1` | Lesson 1, your Full Access role, staff |
| `lesson-2` (and so on) | Lesson 2, your Full Access role, staff |

Post each lesson in its channel.

### D4. Close the rest of the community to Starter members
Starter members can see anything `@everyone` can see. Do this in this order so nobody gets locked out:
1. List every role that should keep community access. Include the free-access role: your free access page promises community access.
2. On each community category: add those roles with **View Channel** on.
3. Check with **Server Settings > Roles > (role) > View Server As Role**.
4. Only then turn **View Channel** off for `@everyone` on that category.
5. In **Server Settings > Onboarding**, keep paid channels out of default channels and offer no paid roles as choices.

### D5. Copy the IDs
**User Settings > Advanced > Developer Mode** on. Then right-click and **Copy ID** / **Copy Role ID** for: the server, `Starter Access`, every lesson role **in order**, and **every Full Access and staff role**. The automation refuses to run without that last list, and never adds or removes those roles.

### D6. Check Whop's own Discord app
In Whop, open the Discord app settings for your existing Full Access product. If the cancellation action is **Remove all roles** or **Kick from server**, change it: it could strip a Full Access member who also held another membership.

### D7. Make a permanent invite
**Invite People > Edit invite link**: expire after **Never**, max uses **No limit**.

## E. Support email

### E1. Confirm where messages go today (needed for launch)
Search your inbox for the Web3Forms email containing an access key that starts `756759c3`. That inbox receives the support form. If nobody can find it, tell me.

### E2. Optional: check messages on our own server
1. Cloudflare dashboard > **Email Service > Email Sending > Onboard Domain** > `traderuinsider.com`. It adds records under `cf-bounce.` only and does not change where your mail is received.
2. **Email Routing > Destination addresses > Add destination address**: your support inbox. Click the link Cloudflare emails to it.
3. Tell me it is done. I uncomment the two lines in `wrangler.toml`. You then run, from the project folder:
   `npx wrangler secret put SUPPORT_TO` (the support inbox) and `npx wrangler secret put SUPPORT_FROM` (`support@traderuinsider.com`).

Until then the form works through Web3Forms. Menu names in Cloudflare may differ slightly.

## F. Deploy (nothing happens until you approve)

### F1. Website
Merged into `main`, which Cloudflare publishes automatically.

### F2. Starter automation (I can run these with you)
In Terminal, inside the `automation` folder:
1. `npx wrangler login`
2. `npx wrangler d1 create traderu-starter` and put the `database_id` it prints into `wrangler.toml`.
3. `npx wrangler d1 execute traderu-starter --remote --file schema.sql`
4. Fill the IDs in `wrangler.toml` (I do this once you send them).
5. `npx wrangler deploy`. It prints the address used in C4. `DRY_RUN` is `"true"`, so it changes nothing in Discord yet.
6. `npx wrangler secret put WHOP_API_KEY` (the starter-automation key), then `WHOP_WEBHOOK_SECRET`, then `DISCORD_BOT_TOKEN`.

### F3. Open Starter sales (only after G2 passes)
Send me your invite link and confirm the test passed. I set `starterFulfillmentVerified: true`, the invite link and `STARTER_CHECKOUT_OPEN = "true"`, rebuild, and deploy after your approval. The purchase link is already in `wrangler.toml`; do not also add it as a secret.

## What to send me (none of these are secret)

- [ ] Price answer and workshop price (A)
- [ ] Whop account id `biz_...`
- [ ] Discord server ID, `Starter Access` role ID, lesson role IDs in order, Full Access and staff role IDs
- [ ] Discord invite link
- [ ] The lesson list in order

## Policy decisions

The automation does the "now" column. Tell me anything to change.

| Question | Now |
| --- | --- |
| Renewal payment fails and Whop is retrying | Keeps what is unlocked, no new lesson |
| Member cancels | Keeps access until the paid 14 days end |
| Membership ends | Calls, questions and lessons are removed |
| Member comes back | Gets every lesson they ever paid for, plus the new one |
| Payment refunded | That lesson is taken back |
| Dispute open | All Starter access paused until decided |
| All lessons unlocked, still paying | Nothing new. **Decide:** keep charging, stop, or upgrade offer? |

Also open: refund processing time, what the free class is and when it expires, and whether Starter ($99.99) should get less community access than free members.

## G. Final testing on the live accounts

### G1. Full Access (right after F1)
- [ ] On an iPhone, open the site from a link in an Instagram bio or DM.
- [ ] Tap **Join** and confirm the price on Whop. Buy once, confirm Discord access and the redirect to the free class page, then refund it in Whop.
- [ ] Send one support message and one free class claim; confirm both arrive.
- [ ] Repeat the visit in TikTok, Discord and Safari, and on an Android phone.

### G2. Starter (before F3)
To see a renewal in one day instead of 14, create a second test plan on the Starter product with `billing_period` 1 and price 1.00, and add its id to `STARTER_PLAN_IDS` for the test. Use a test Discord account.
- [ ] With `DRY_RUN = "true"`: buy, then run `npx wrangler tail` and confirm it reports the right roles.
- [ ] Set `DRY_RUN = "false"`, deploy. Connect Discord in Whop, join with the invite: `Starter Access` and `Lesson 1` appear within 5 minutes.
- [ ] Confirm that account sees only calls, questions and lesson 1.
- [ ] Next day: the renewal adds `Lesson 2`.
- [ ] Cancel: access stays until the period ends, then goes.
- [ ] Refund a payment: that lesson goes.
- [ ] Repeat one purchase with an account that has the Full Access role: it keeps that role throughout.
- [ ] Remove the test plan id and delete the test plan.

To see every Starter member: `npx wrangler d1 execute traderu-starter --remote --command "SELECT * FROM members"`

### H. Whop Pixel and attribution
The official Whop Pixel (account `biz_3eVJUF2cOGYU3z`) is on every page we host. Its one source is `src/pixel.js`: `npm run build` in `site-src` puts it into every generated page and re-applies it to the older hand-written pages (it is replaced in place, never doubled), and the Worker adds it to its own "checkout isn't open yet" page.

- **Checkout buttons** are `<a href="/checkout" data-checkout>` in the source. While `FULL_CHECKOUT_OPEN` is `"true"`, the Worker serves `/`, `/?lang=es`, `/es/`, `/join/` and `/call-booked/` with those links pointing straight at the Full Access checkout (affiliate code included), because the pixel can only add a visitor to a normal link to whop.com. UTMs and ad click IDs in the page address are copied onto the link. While the switch is off the links stay on `/checkout`, which answers "not open yet". `/checkout` itself still redirects for old links and keeps the same ad IDs.
- **Events:** `page` on every page. `lead` only after the homepage support form is accepted (not for the cancel or free class topics). `schedule` only on `/call-booked/` when the address carries a Calendly booking (`invitee_uuid` and `invitee_email`); the event ID is `cal_<invitee_uuid>`. Purchases are recorded by Whop's own checkout, never by the pixel.
- **Calendly setting (needed for `schedule`):** event type > More options > Confirmation page > After booking: "Redirect to an external site" with `https://traderuinsider.com/call-booked/`, and turn on "Pass event details to your redirected page". Then make one test booking and look for the `schedule` event in Whop.
- Test it all, without sending anything to Whop: `npx wrangler dev --port 8790` and, in `site-src`, `node tools/pixel.mjs`.

### I. Full Access buy path, languages and bio links
- Every Full Access button (header, hero, pricing, bottom bar, final) is a normal link straight to the Whop checkout; "See what's included" is a plain text link under the hero button. Clicks are counted as `checkout_initiated` with `cta_location`, `language`, `plan` and `value` (our own analytics; Whop records its own checkout and purchase events).
- Language: `/` is English, `/?lang=es` is Spanish. A first visit to `/` is asked once (stored in `u-lang` / `u-lang-asked`); `/?lang=es` skips the question; a remembered Spanish choice sends `/` to `/?lang=es`. UTMs and ad IDs are kept when switching. The EN / ES switch is in the header on every screen size.
- Bio links (distinct UTMs per network and language):
  - Instagram EN `https://traderuinsider.com/?utm_source=instagram&utm_medium=bio&utm_campaign=full_access&utm_content=en`
  - Instagram ES `https://traderuinsider.com/?lang=es&utm_source=instagram&utm_medium=bio&utm_campaign=full_access&utm_content=es`
  - TikTok EN `https://traderuinsider.com/?utm_source=tiktok&utm_medium=bio&utm_campaign=full_access&utm_content=en`
  - TikTok ES `https://traderuinsider.com/?lang=es&utm_source=tiktok&utm_medium=bio&utm_campaign=full_access&utm_content=es`
- Tests (nothing reaches Whop): `node tools/pixel.mjs`, `node tools/lang.mjs`, `node tools/test.mjs <dir>`, `node tools/mobile.mjs` in `site-src` with `npx wrangler dev --port 8790` running.

### J. Checkout rotation (5 regular : 2 affiliate per 7 clicks) and /dcj
- **Main site:** every 7 checkout clicks follow the pattern regular, regular, affiliate, regular, regular, affiliate, regular (regular = `plan_ZGMrESSXs8qbw` with no affiliate code, affiliate = the same plan with `a=dotcomjay`), then repeat. Same plan and price either way. The position comes from the D1 counter `checkout_counter` (database `traderu-checkout`, binding `CHECKOUT_DB`), advanced once per click. Page loads never count.
- **How a click works:** buttons are `<a data-checkout href="/checkout">`. On a normal click a small script (in `src/pixel.js`) asks `POST /checkout/next` for the next link, then follows it as a normal anchor click, so the Whop Pixel adds its visitor tag. UTMs and ad IDs from the page address are copied onto the link. If the script or that request fails (or is slower than 2 seconds), or the click is a modified one (new tab), the browser goes to `/checkout`, which rotates the same way. Bots, prefetches and link previews take no slot and get the affiliate link; if the counter is unavailable the visitor gets the affiliate link.
- **/dcj:** the same homepage (`/dcj`, and `/dcj?lang=es` for Spanish) served from the same built files (`index.html`, `es/index.html`), so every site update applies to both. Every buy button is already the affiliate link (`a=dotcomjay`), outside the rotation and the counter. The language switch and first-visit picker stay on `/dcj`. `/dcj` is `noindex`. Visiting it sets the cookie `tu_aff=dcj` (30 days, whole site): that visitor gets the affiliate checkout on every page, including the English and Spanish homepages, `/join/` and `/call-booked/` (the booking funnel), and `/checkout`.
- **Limits:** if someone books a call in a different browser or app than the one they saw `/dcj` in, the cookie is not there and the main rotation applies. Reloading never changes a link now.
- **To change the mix:** edit `CHECKOUT_CYCLE` and `AFFILIATE_SLOTS` in `src/index.js`. See the count: `npx wrangler d1 execute traderu-checkout --remote --command "SELECT value FROM checkout_counter"` (counts clicks).
- **Tests:** `node tools/rotation.mjs` (local; resets the local counter), `BASE=https://traderuinsider.com node tools/rotation.mjs` (live sanity check, uses a few real slots).
