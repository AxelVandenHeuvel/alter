# Roadmap

What's next for Alter, in the order we plan to do it.
Each item says why it matters, what we'd build, and how we'd know it worked.

## Where things stand

The real-site eval (`npm run eval`, see the README) passes 12 of 17 cases.
The baseline report is `eval-results/2026-10-12T23-58-17/report.html`.
The two X cases are tested by hand, not by the eval.

These cases still fail:

| Case | What goes wrong | Fixed by |
|---|---|---|
| wikipedia-reading | Alter says the column got narrower, but it didn't. | 1 |
| hn-modern | Vote arrows and titles end up misaligned, and the design quality varies between runs. | 1 |
| amazon-unit-price | Alter sometimes adds a unit price next to the one Amazon already shows. | 1 |
| mdn-light | The "Try it" demo is in a frame and stays dark. | 2 (1 makes Alter say so) |
| guardian-reader | An ad in a frame stays on the page. | 2 (1 makes Alter say so) |

Results vary between runs, so compare with `npm run eval -- --repeat 3` rather than a single run.

## 1. Let Alter see its own result

**Why.**
Today Alter works from text only.
It writes a change, applies the preview, and gets back the visual check report as text: contrast problems, text that disappeared, graphics that disappeared.
It never sees the page.
So it can't notice problems the report doesn't measure, and it describes what it meant to do rather than what happened.
Four of the five failing cases come from this.

**What we'd build.**

1. Send the screenshot with the report.
   The panel already takes a screenshot after each preview, for the logo check (`src/entrypoints/panel/pixel-check.ts`).
   That screenshot goes to the model with the text report, scaled down to about 1280px wide.
   On the first preview, the "before" screenshot goes too, so the model can compare.
2. Check before replying.
   The instructions ask Alter to look at the screenshot and confirm each thing it's about to say.
   If something it changed isn't visible, it fixes it.
   If it can't confirm something, for example because it's below what's on screen, it says so plainly.
   If the page looks wrong in a way the report missed (misalignment, a duplicate, a black box), it fixes it or mentions it.
3. A way to look further down.
   A small tool lets Alter scroll the page, take a screenshot, and scroll back.
   It uses the same capture code, and Chrome's limit of two screenshots per second still applies.

**Details that matter.**

- When capture fails (the tab isn't showing, or the permission is missing), Alter works as it does today, and the instructions tell it that it hasn't seen the page.
- Alter's own widget covers part of the page, so we hide it during the capture.
- A screenshot can show more than the page text Alter already sends, so the privacy policy has to say this, and a setting turns it off.
- Each screenshot is about 1,500 tokens, a fraction of a cent on Haiku (roughly half a cent on Sonnet).
  Prompt caching keeps earlier screenshots cheap.
  A typical request has 2-3 screenshots, so well under a cent more on Haiku, and about a second more per round.

**How we'd know it worked.**

1. Run the 5 failing cases 3 times each on the current code, as a baseline.
2. Build the change with unit and E2E tests.
   The fake agent checks that a screenshot arrives, and a test covers a claim being fixed after looking.
3. Run the same 15 runs again, then one full run to catch anything that now fails.
4. The bar: wikipedia-reading and amazon-unit-price pass most runs, hn-modern improves, and mdn-light and guardian-reader stop claiming more than they did.

Expected eval spend is $4-6.

**What it won't fix.**
It can't change frames (that's item 2).
It can't see parts of the page it hasn't scrolled to.
Design quality on "make it modern" requests improves but still varies, because seeing a problem doesn't guarantee a good fix.

## 2. Reach into embedded frames

**Why.**
MDN's demos, embedded players, comment widgets and ads live in frames that Alter's changes don't touch.
A light or dark theme that leaves a black box on the page looks broken.

**What we'd build.**
Inject changes into frames too (`allFrames` for CSS and scripts, where Chrome allows it).
Where a frame can't be reached, the visual check reports it so Alter can tell the user.

**How we'd know it worked.**
mdn-light and guardian-reader pass.

## 3. Grow the eval from real use

**Why.**
The 17 cases are guesses at what people ask.

**What we'd do.**
Whenever Alter does something badly, note the site and the request, and add it to `scripts/eval/cases.mjs`.
After a few weeks the score reflects real use, and every fix is checked against all of it.

## 4. Chrome Web Store

Alter ships as open source: people install a release zip with Developer mode, and Settings says when a newer release is out.
The store would reach people who won't do that, and update them automatically.
It's worth it once people outside developer circles ask for it.

- A privacy policy at a public URL.
  The README's Privacy section is the starting point: page outlines and screenshots go to Anthropic, copies of site data stay in the tab, and the exchange rate and update checks carry nothing about the user's pages.
- The listing: descriptions, 1280x800 screenshots, a 440x280 promo tile, and a reason for each permission.
  The review for user scripts is slow.
- A 128px icon drawn at 96px with transparent padding, readable on the store's white page.
- The update check (`src/lib/updates.ts`) turned off for store installs, since the store updates them.

## Ideas to set Alter apart

From research in December 2026 into competing tools, what people ask to change on websites, new browser features, and who Alter could serve best.
None of this is scheduled yet; it's the list to pick the next items from, in rough order of impact for the effort.

**Where Alter stands.**
The "describe a change" category is crowded but shallow: a dozen or more extensions, most with a few hundred users or fewer.
The real competitor is [Tweeks](https://hn.svelte.dev/item/45916525) (YC W25), and Sider has a similar feature in its paid plan.
Their users' main complaints are ones Alter already answers:

| Complaint about competitors | Alter today |
|---|---|
| Changes silently break when the site updates | The health report shows when a saved change no longer matches |
| Generated changes often fail or look wrong | The visual check measures contrast and layout and has Claude fix problems |
| Broad permissions, required sign-ups, prompt injection | Your own key, no account, scripts can't reach the network, sensitive sites blocked |
| Slow (Tweeks takes 60-180 seconds) | Built-in dark mode and reader view, CSS before scripts |

That suggests a pitch: the one that keeps working and doesn't break your page.
Arc [stops working on December 22, 2026](https://9to5mac.com/2026/10/22/arc-browser-gets-a-sunset-date-and-users-have-two-months-to-move-on/), so people who used its Boosts to restyle sites are looking for something else.

**Do first.**

1. **Presets for the most-changed sites.**
   Written and tested once, applied in one click, with no request to the model.
   YouTube (Shorts, feed, end screens, autoplay), X (Following feed only, hide counts), LinkedIn (promoted posts), Google (AI Overviews and extra panels), Reddit (keyword filters).
   This is where demand is strongest: Unhook alone has about 1M users, and a dozen or more extensions hide Google's AI Overviews.
   They also work without an API key, so they're the core of a free version.
   **Started December 2026:** YouTube (Shorts, home feed, recommended videos, end screens, comments) and Google (AI Overviews, "People also ask") are in, and the panel now works without a key, offering presets plus the built-in dark mode and reader view.
   X (ads, trends and news, "Who to follow", Grok, Premium prompts) followed.
   Still to do: Reddit, which blocks automated browsers, so its markup has to be read in a normal browser first; LinkedIn, whose scrambled class names would break often; then presets that need a script (YouTube autoplay, X's Following tab, Reddit keyword filters).
2. **Self-repairing saved changes.**
   When a site changes and a saved change stops matching (the health report already sees selectors matching nothing), re-run the original request and offer the new version.
   The eval can replay this.
   Breakage is the most common complaint about Tweeks and Sider, and Sider only has detecting it planned, so this is the hardest advantage to copy.
3. **Rules across sites.**
   Defaults that can be turned on everywhere: "dark mode everywhere", "never autoplay video", "on every news site, hide comments".
   The type of page can come from the schema.org data most pages carry (NewsArticle, Recipe, Product) or from Readability.
   Competitors work one site at a time.
   **Started December 2026:** Settings has a rule builder: "On [kind of page], [action]", each rule with the sites it's turned off on.
   The kinds are every page, articles, recipes, product pages, video pages, search results, and forums; the actions are dark mode (skipping sites that are dark already), the reader and recipe views, larger text, reduced motion, stopping autoplay, and hiding comments or pop-ups.
   They're built in, so they need no key and no model call per site.
   Still to do: rules Claude writes for a kind of page from your own words ("hide the related videos on news sites"), which need a change made per site and watched for breakage; stopping autoplay in embedded players, which run in frames Alter doesn't reach yet (see "Reach into embedded frames").
4. **A reading profile that follows you.**
   Set text size, spacing, line length, a minimum contrast, and larger click targets once; Alter applies them on every site and the visual check confirms each site meets them.
   This is the honest version of accessibility overlays, which the FTC fined accessiBe $1M over: the user controls it, and it never claims to make a site compliant.
   Offer spacing presets based on [WCAG's text-spacing values](https://www.w3.org/WAI/WCAG22/Understanding/text-spacing) rather than a "dyslexia font", which [studies don't support](https://www.ncbi.nlm.nih.gov/pmc/articles/PMC5629233/).
5. **Calm mode.**
   Stop animation, autoplay, carousels, and sticky popups, and hide feeds and like counts.
   Optionally, a short wait before it can be turned off, and schedules such as work hours only.
   Feed blockers like News Feed Eradicator and Unhook cover a handful of sites; Alter can do it on any.

**Next.**

6. **Version history for each change.**
   Every saved revision with its date, undo, and when it stopped matching the page.
   It's cheap, and gives self-repair a known-good version to start from.
7. **Import and export in Stylus and Tampermonkey formats.**
   CSS as `.user.css`, scripts as `.user.js`, and imported scripts approved again before they run.
   People moving from those tools, or from Arc, can bring their changes, and nobody is locked in.
8. **Safe sharing.**
   Share CSS and settings freely, as a link or a file pinned to its exact content, with no automatic updates.
   Scripts travel as source only and must be read and approved again.
   Design around what went wrong elsewhere: [Stylish sold its users' browsing history](https://robertheaton.com/2018/08/16/stylish-is-back-and-you-still-shouldnt-use-it/), a [compromised Greasy Fork account pushed card-skimming code](https://www.waze.com/discuss/t/urgent-two-scripts-were-compromised-on-feb-1-please-read-if-you-use-scripts/365499), and Arc gave up on sharing Boosts.
9. **New since your last visit.**
   Use the data Alter already captures to mark new comments, new listings, or a price that dropped since the last visit.
10. **Click to hide, without the model.**
    uBlock Origin Lite on Chrome lost its element picker, and Alter's area selection is most of what's needed.
    Another feature that works without a key.

**Watch, don't build yet.**
WebMCP, which lets a site offer tools to AI agents in the browser, is an early experiment.

**Out of bounds**, though people ask for them a lot: getting around ads and paywalls, bulk downloading, auto-clicking, and auto-dismissing cookie banners.
Hiding a cookie banner with CSS is fine.

## Later

- **Firefox build.**
  Firefox has `userScripts` as an optional permission and a sidebar instead of a side panel.
- **Models on the user's computer.**
  An Ollama version was built and removed: it was too slow to be worth it while Claude is this cheap.
  Chrome's built-in Gemini Nano needs no download from Alter and has been available to extensions since Chrome 138, but its context window is small, it needs a capable desktop (22 GB free, more than 4 GB of video memory or 16 GB of RAM), and models that small can't write good changes on their own.
  It could still handle narrow choices, like picking a preset or which of a few elements to hide.
  Worth another look if local models get much better.
- **MCP.**
  Discussed and put off.
  Revisit once the core is shipped.

## Open questions

- **Your own key, or a hosted option?**
  Today everyone brings their own Anthropic key.
  A hosted free tier, or a shared library of changes for popular sites, would make Alter usable without a key.
  It also means running a server, paying for usage, and handling accounts.
  Decide before the store listing, since it changes the onboarding and the privacy policy.
  Two shapes that could work: free users get what needs no model (presets, dark mode, reader view, click to hide, calm mode) and add a key for anything else; or a hosted Haiku tier with a monthly cap, at roughly $0.20 per user for 50 requests (an estimate, not measured).
