# Zero-cost research and operating workflow

Date: 2026-12-14

## Decision

WORLD OF EXCHANGE research must not depend on a paid TinyFish wallet or any other metered research agent. TinyFish dataset/search workflows are excluded from the default workflow unless the owner separately chooses to pay for them. No credit top-up is required for the workflow below.

## Free research workflow

1. Use ChatGPT web search available on the current Free/Go experience, subject to its normal usage limits, to locate official operator terms, API/developer documentation, open-data portals, and partner pages.
2. Verify each claim against the operator's own website or official government documentation. Search snippets and third-party API vendors are leads only, not proof of permission.
3. Record source URL, exact terms URL, API/feed URL, evidence date, access classification, and a short quotation/paraphrase in the source verification register.
4. Use the connected GitHub repository contents API to commit the research register and read it back. No paid research agent is needed for GitHub file edits.
5. For public data, prefer official open-data downloads, documented public APIs, and feeds whose terms expressly permit the intended use. Otherwise request permission or provide an outbound link to the original listing.
6. Keep direct bidding disabled unless a written partner agreement and technical authorization exist. Keep commissions disabled until a signed referral/affiliate agreement exists.

## Existing hosting constraints

The project already uses Cloudflare Pages, Workers, and D1. Cloudflare documents a Free Workers allowance of 100,000 requests/day and a 10 ms CPU limit per invocation; D1 free-tier daily row read/write limits are enforced. These limits make a small pilot plausible, not unlimited or guaranteed free at every scale. Monitor usage and stop/limit jobs before any paid upgrade is triggered. Do not enable paid billing or paid services without the owner's explicit approval.

GitHub Actions is free for standard runners in public repositories. Keep workflows lightweight and public-repository compatible; avoid third-party metered actions and never store credentials in source files.

## First official-source findings (initial 15 research pass)

These are preliminary findings from official-source search results, not a complete legal review:

| Source | Official evidence | Current safe classification |
|---|---|---|
| Arai Auction / AI-NET | Official auction rules and membership agreements are published at https://www.araiaa.jp/en/kiyaku. The page lists auction terms, AI-NET membership agreement, bid-agency agreement, and overseas proxy bidding terms. | Partner/member terms exist; no general public listing-import permission established. |
| Mudah.my | Official terms at https://www.mudah.my/about/terms-of-service/ state content is copyrighted and prohibit reproduction, commercial exploitation, framing, spidering, scraping, or providing access on another site without prior written permission. | Do not scrape or republish; written permission required. |
| Carlist.my | Official terms at https://www.carlist.my/terms-and-conditions-of-use/ prohibit automated spiders/robots/crawlers/data-mining, copying content, and commercial exploitation without express written consent. | Do not scrape or republish; written permission required. |
| Lelong.my | Official API integration guide at https://help.lelong.my/api/ describes a seller-side inventory/order integration requiring a completed request form, an active Lelong web store/NetPay, feed registration, and an issued application key. It concerns syncing a merchant's own products to Lelong, not permission to import Lelong listings into WOE. | A documented API exists for approved seller integration; not evidence of WOE listing-import rights. |
| IBID Indonesia | Official API developer terms at https://developer.ibid.astra.co.id/syarat-penggunaan describe API registration and sandbox use, limits, monitoring, and restrictions including transfer of API use without written consent and collecting/copying data in ways that disrupt operations. | Developer API exists; registration and IBID authorization/terms required. No WOE import permission established. |
| Encar | Search results found third-party API vendors, not official Encar API documentation. Third-party vendor claims are not accepted as official authorization. | Unclear; no official public API/permission established in this pass. |

## Rules for classifications

- **Verified public API/feed**: official operator documentation identifies the interface and the intended use permits WOE's exact use.
- **Partner-only/permission required**: official documentation shows registration, membership, approval, or written authorization is required.
- **Manual/public browsing only**: only when official terms permit manual linking/browsing but do not permit automated reuse.
- **Unclear**: official evidence is missing or inconclusive.
- "Not authorized" in the database is a conservative operational control, not a claim that the operator has prohibited all possible integrations.
- A public homepage is not evidence of an API, scraping permission, bidding integration, or commission entitlement.

## Cost safeguards

- Do not top up TinyFish.
- Do not add paid APIs, proxies, scraping services, browser automation credits, or paid Cloudflare products.
- Do not change Cloudflare billing settings or enable paid plans.
- Use existing connected GitHub and Cloudflare access only within their free allowances.
- If a free-tier quota is reached, pause and resume after reset or reduce workload. Do not incur charges.
- Any future paid service requires explicit owner approval.

## Remaining work

- Continue reviewing all 50 Asia-Pacific candidate sources in batches using official-source web research.
- Record only evidence-backed terms/API/feed/affiliate URLs and dates.
- Do not activate imports, direct bidding, or commission collection merely because a site is publicly accessible.
- After the review, update the source registry and verify the public API count remains 335.
