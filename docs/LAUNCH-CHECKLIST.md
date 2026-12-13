# Trader U 3.0 launch checklist

Work top to bottom. Full Access can launch on its own (parts A, C1, C4 and F1). Starter needs everything.

**Never paste a key, token or secret into a chat, email or file.** Where one is needed you type it straight into your own terminal.

## A. Decide these first (they block the Full Access launch)

- [ ] **The price buyers actually see.** The site says $299. The regular checkout shows **$299.99 + $15.00 service fee + tax = $348.22** (tax varies by location).
  - Recommended: in Whop, open **Checkout links**, open the Full Trading System link, change the price to **299.00**, and check whether the service fee and tax can be included in the price.
  - If you keep $299.99, tell me and I will change the site to match.
- [ ] **The affiliate checkout price.** Open your affiliate checkout link in a private window and confirm it shows the same price. I cannot see that link.
- [ ] **Workshop price.** The workshops page says **$149.99**; its checkout shows **$97.99** + fee. Which is right?

## B. Already done (built and tested on your preview, not deployed)

- [x] Website redesign, mobile redesign, 3D cards and coin, FAQ, pricing, popup
- [x] Support form with four required fields
- [x] Separate on/off switches for Full Access and Starter checkout (both currently off)
- [x] Server-side support email (off until part E)
- [x] `/free-class` redemption page and `/starter-welcome` setup page
- [x] Starter automation (`automation/` folder), tested against stand-in Whop and Discord services. Not yet run against your accounts.
- [x] Affiliate rotation unchanged; the live visit counter was not touched

## C. Inside Whop

### C1. Full Access: send buyers to their free class (after the site is deployed)
1. **Dashboard > Checkout links**.
2. Open the Full Access link, then its advanced options.
3. Set **Redirect after checkout** to `https://traderuinsider.com/free-class/` and save.
4. Repeat for the affiliate checkout if you control it.

To end the promotion later: tell me (I set `freeClassBonus: false`), and clear that redirect.

### C2. Starter: create the product and the two keys
1. **Dashboard > Products**: create a new product named **Trader U Starter Access**. Keep it separate from Full Access.
2. Go to `https://whop.com/dashboard/developer` > **Account API Keys** > **Create**. Make a key named **setup** with custom permissions: `plan:create`, `developer:manage_webhook`. Delete it after part C4.
3. Create a second key named **starter-automation** with only: `member:basic:read`, `member:email:read`, `payment:basic:read`, `plan:basic:read`, `access_pass:basic:read`, `webhook_receive:payments`, `webhook_receive:memberships`, `webhook_receive:refunds`, `webhook_receive:disputes`.

### C3. Starter: create the $99.99 every-14-days plan
First try **Checkout links > + Create checkout link > Recurring** on the Starter product: price **99.99**, billing period **14 days**, initial fee **0**. If the dashboard only offers weekly, monthly or yearly, run this in Terminal (your account id is the `biz_...` in the dashboard's address bar; the product id starts `prod_`):

```sh
read -s "KEY?Paste the setup key, then press Enter: "; echo
curl -X POST https://api.whop.com/api/v1/variants \
  -H "Authorization: Bearer $KEY" -H "Api-Version-Date: 2026-12-09-3" -H "Content-Type: application/json" \
  -d '{"account_id":"biz_XXXX","product_id":"prod_XXXX","billing_type":"renewal","billing_period":14,"renewal_price":99.99,"initial_price":0,"currency":"usd"}'
```
Note the `id` (`plan_...`) and `purchase_url` in the reply.

- [ ] Open the purchase link and confirm it shows **$99.99 due today** and renewal every 14 days.
- [ ] Set **Redirect after checkout** on it to `https://traderuinsider.com/starter-welcome/`.
- [ ] Do **not** attach this product to Whop's own Discord app (see D6).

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

### F1. Website (Full Access)
1. Finish part A.
2. Tell me to open Full Access. I set `FULL_CHECKOUT_OPEN = "true"`. **If the site is deployed while it is "false", Full Access sales stop.**
3. Approve the deploy. I merge into `main` and push; Cloudflare publishes it.

### F2. Starter automation (I can run these with you)
In Terminal, inside the `automation` folder:
1. `npx wrangler login`
2. `npx wrangler d1 create traderu-starter` and put the `database_id` it prints into `wrangler.toml`.
3. `npx wrangler d1 execute traderu-starter --remote --file schema.sql`
4. Fill the IDs in `wrangler.toml` (I do this once you send them).
5. `npx wrangler deploy`. It prints the address used in C4. `DRY_RUN` is `"true"`, so it changes nothing in Discord yet.
6. `npx wrangler secret put WHOP_API_KEY` (the starter-automation key), then `WHOP_WEBHOOK_SECRET`, then `DISCORD_BOT_TOKEN`.

### F3. Open Starter sales (only after G2 passes)
1. From the project folder: `npx wrangler secret put CHECKOUT_URL_CALLS` and paste the Starter purchase link.
2. Tell me. I set `starterFulfillmentVerified: true`, your invite link, and `STARTER_CHECKOUT_OPEN = "true"`, rebuild, and deploy after your approval.

## What to send me (none of these are secret)

- [ ] Price answer and workshop price (A)
- [ ] Whop account id `biz_...`, Starter plan id `plan_...`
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
