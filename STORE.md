# Chrome Web Store review notes

## Single purpose

Alter lets people customize how websites look and read in their own browser.
Users select built-in changes or ask Claude to adapt the active page, inspect the result, and optionally save it for future visits.
Changes include styles, distraction removal, reader views and user-approved scripts that transform page content for reading or export.
Only the user’s local view changes.
Cross-site rules apply the same built-in changes to matching pages.

## Build and distribution

Run `npm run check`, `npm run test:e2e`, then `npm run zip:store`.
Use only the resulting `.output/alter-store-<version>.zip` for store review.
The store build omits GitHub release checks and relies on Chrome for updates.
The ordinary `npm run zip` still produces the manual GitHub release.

## Listing assets

Use [the listing draft](store/listing.md) and [the artwork](store/artwork/).
Run `node scripts/store-assets.mjs` to render both promotional tiles and three screenshots from the original demo recordings.
Use `public/icon/128.png` for the store icon.

## Permission audit

The build uses activeTab and site grants instead of requesting the tabs permission.
It uses Chrome’s standard local storage quota.
The fresh-profile toolbar and capture check is `npm run verify:widget` after building.
The automated browser suite separately pre-grants site access.

| Permission | Current use | Source |
| --- | --- | --- |
| activeTab | Open the panel after a user gesture and capture the visible tab for selections and preview checks. | src/lib/launcher.ts, src/entrypoints/panel/attachments.ts |
| storage | Keep site changes, settings, spending and per-tab conversations in Chrome. | src/lib/patches.ts, src/lib/tab-session.ts |
| scripting | Inject the page agent and register saved changes and rules for future visits. | src/lib/page-client.ts, src/lib/registration.ts |
| userScripts | Preview user-approved scripts, run approved one-time actions and replay saved scripts on matching sites. | src/lib/userscripts.ts |
| contextMenus | Let users open Alter from the page context menu. | src/lib/launcher.ts |
| webNavigation | Clear per-document conversations and previews on top-level navigation, including same-site reloads. | src/entrypoints/background.ts |
| Optional HTTP and HTTPS hosts | Request individual sites for persistent access and all sites for cross-site rules. | src/entrypoints/panel/App.tsx, src/entrypoints/panel/components/SettingsView.tsx |

## Privacy disclosures

Link to [Alter’s policy](https://alterextension.com/privacy/).
Disclose the Anthropic key as authentication information and page URLs as browsing activity.
Explain that website content, screenshots, prompts, and excerpts of site-loaded data can contain personal information and communications.
Describe local storage separately from transmission to Anthropic.
Check the live dashboard categories against the final build and the [program policies](https://developer.chrome.com/docs/webstore/program-policies/policies).

## Reviewer steps

1. With no key, open a Wikipedia article, enable reader view, reload, then disable the change.
2. With an Anthropic API key, ask for a wider article column, preview the result, and discard it.
3. On a Wikipedia article, ask to download the article as Markdown.
   Review the generated script and decline it to confirm it does not run.
   Repeat with Allow User Scripts enabled and approve to test the download.

## Before submission

- Check the privacy URL and homepage over HTTPS and verify the extension link from Settings.
- Explain the generated JavaScript flow explicitly in reviewer notes.
  Anthropic returns code in response to a user request.
  Alter checks the code and requires approval before running it through chrome.userScripts.
  Saved scripts can run again without another prompt.
  The [Manifest V3 requirements](https://developer.chrome.com/docs/webstore/program-policies/mv3-requirements) allow remote execution through the User Scripts API only within its documented purpose.
  Approval of this use case remains subject to review.
- Prepare a limited reviewer access method for paid AI features and keep credentials out of the repository and package.

## Remote code declaration

Select **Yes** for remote code on the current script-capable build.
Use the following explanation with the [dashboard privacy fields](https://developer.chrome.com/docs/webstore/cws-dashboard-privacy).

> Alter sends a user’s customization request to Anthropic using that user’s API key.
> Claude can return JavaScript for a page change or one-time action that cannot be expressed with built-in options or CSS.
> The code depends on the user’s instructions and page, so we cannot bundle it in advance.
> Alter displays the generated code, site and capabilities before execution.
> Chrome’s Allow User Scripts switch and the user’s explicit approval are required.
> Only chrome.userScripts runs generated JavaScript, in an isolated user script world with a restrictive content security policy and messaging disabled.
> A separate Save decision allows a change to run again on that site.
> Users can disable or delete it.
> One-time actions are not registered for future visits.
> Alter bundles its UI, checks, script runtime, presets and rules.

The [API documentation](https://developer.chrome.com/docs/extensions/reference/api/userScripts) describes user-provided scripts.
It does not explicitly classify model-written code approved by a user.
Describe that distinction to the reviewer and do not claim prior approval.
If Google rejects this interpretation, review the decision before offering a narrower store build.

## Ten-point launch check

| Google recommendation | Evidence or action |
| --- | --- |
| 1. Read policies | Review the [program policies](https://developer.chrome.com/docs/webstore/program-policies/policies) and [developer agreement](https://developer.chrome.com/docs/webstore/program-policies/terms) at submission and after policy notices. |
| 2. Provide value | Demonstrate free presets, automatic rules, reader mode, per-site persistence and custom previews. |
| 3. Honest behavior | Use actual demo frames and disclose AI-generated scripts, external charges and permissions. Never solicit incentivized reviews. |
| 4. Data and consent | Confirm Save is blocked until the Anthropic disclosure is accepted. Verify Use site data starts off. Turn it on for a saved site, reload, then turn it off and check that response capture stops. |
| 5. Accurate metadata | Compare the uploaded manifest and listing. Select the closest customization category in the current dashboard. Explain that built-ins are free and AI requires a separately billed Anthropic key. |
| 6. Test | Run the build and browser checks above plus a live AI smoke test with non-sensitive public content. Record the ZIP version and test result before submission. |
| 7. Contact | Verify the developer account email and public support address in the dashboard. Send a test inquiry and confirm receipt before publishing. |
| 8. Single purpose | Use the description at the top of this file. Describe exports as a way to adapt the current page for reading offline. |
| 9. Support | Monitor the [issue tracker](https://github.com/AxelVandenHeuvel/alter/issues) and developer inbox. Direct private reports to the verified contact. Never ask for keys. |
| 10. Updates | Keep Google policy notices enabled, monitor the developer inbox and repeat this check before each release. |

The developer agreement specifies three business days for support and 24 hours for urgent Google concerns for paid products or in-app transactions.
Use these as internal support targets even though Alter sells no in-app purchases.

### Dashboard data review

- Disclose authentication information (Anthropic API key), web history (active site and page address), and website content (text, images, inspection results and optional JSON excerpts).
- Review personally identifiable information, communications, financial, health and other sensitive categories against actual supported inputs, including prompts, images and arbitrary page content.
  Filtering the page outline does not guarantee sensitive content is absent.
- Explain that local automatic preview screenshots differ from images the user selects for Anthropic.
  No developer analytics or advertising service receives these requests.
- Review the Limited Use certifications and Anthropic account terms before signing.
  Check the live privacy policy reflects this build.
- Use the private [test instructions](https://developer.chrome.com/docs/webstore/cws-dashboard-test-instructions) field for reviewer access arrangements.
  Never share a personal or unrestricted API key.
