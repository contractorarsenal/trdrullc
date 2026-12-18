// Central switches for the site. Change a value, then run: npm run build
// (The two checkout switches are in ../wrangler.toml.)
export default {
  // Limited-time offer: one free class with Full Access.
  // false removes every mention from the page and turns /free-class into an "offer ended" page.
  freeClassBonus: true,
  // false hides Starter Access from the homepage: its card, comparison, FAQs, menu link, popup and hero card.
  showStarter: false,
  // Set true only once a paid renewal has been tested to unlock the next lesson end to end
  // (see ../docs/LAUNCH-CHECKLIST.md). The build refuses to open Starter sales while this is false.
  starterFulfillmentVerified: false,
  // Permanent invite link to the Discord server, shown to Starter buyers on /starter-welcome.
  discordInvite: '',
};
