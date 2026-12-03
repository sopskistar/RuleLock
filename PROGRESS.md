# Release progress

## Phase 1 · Market proof

- Jupiter returned market detail records for `POLY-1448503 / POLY-7288637` (closed, NO) and `POLY-1484736 / POLY-7477785` (open, $75 strike). The requests, timestamps and limited fields are in [the evidence fixture](evidence/sol-noon.json). Jupiter returned an empty result-account reference for the settled case. Polymarket's original event API independently reported NO for the same strike.
- Up/Down probes `POLY-109971` and `POLY-1487592` returned different Chainlink rules: endpoint-to-endpoint versus TWAP versus opening price. The public archive probe returned HTTP 400 and the official Data Streams report API requires HMAC credentials. No Chainlink credentials were present. The simpler Jupiter daily threshold family has exact public Binance observations, so a second venue was unnecessary.
- Binance SOL/USDT minute bars show a five-minute rise ($70.84 to $70.91). The minute ending at noon ET on Nov 30 had a $70.91 close, below $75. Only that Close field counts. Equality pays NO, no averaging or additional rounding is stated, and the published market text specifies no separate missing-data or void procedure. Binance represents the last instant as 16:59:59.999 UTC.
- Jupiter returned HTTP 200 and a matching event title for the Dec 7 trade destination. The $75 contract is one strike in that event. No wallet or order action was used.
- Reuters' original URL was inaccessible to the web reader. [Reuters syndication](https://hk.news.yahoo.com/kalshi-sued-over-ouster-iran-181642531.html) confirmed the allegations and Kalshi's response. [Phantom](https://help.phantom.com/articles/trade-predictions-in-phantom-47187740851731) documents green candles and TWAP in its World integration.
- [Official event](https://hackathons.solana.com/hackathons/perps-and-prediction-markets) confirms Dec 8 and judges on user and problem, end-to-end demo, reason to use Solana and execution quality. [Submit](https://hackathons.solana.com/hackathons/perps-and-prediction-markets/submit) requires authentication. The public brief states no video cap and does not confirm the registered brief's 4 p.m. ET time. Target Dec 7 using the registered deadline supplied by the user. Both requested Colosseum winner pages were opened for reference.

## Phase 2 · Identity and design

[Design decisions](DESIGN.md) document the reference review, original mark, palette, responsive hierarchy and data states. Brand exports live in `public/brand`. The existing name and product sentence are preserved.

## Phase 3 · Working flows

`npm run build` and `PORT=3040 npm start` serve the historical replay and the live API. A fresh local production GET to `/api/live` returned `POLY-7425176` with the exact rule and Jupiter's Dec 5 event URL. The Jupiter event identifies the date and family, with the $75 strike selected manually at the venue. RuleLock exposes no quote or order submission.

## Phase 4 · Production verification

- `npm run typecheck && npm test && npm run build` passed with 6 named tests. Production smoke with `REQUIRE_LIVE=1 REQUIRE_VENUE=1` passed in fresh Chromium at [the public deployment](https://rulelock-six.vercel.app). It opened `POLY-1473865`, expanded **More Markets**, and located the $75 strike `POLY-7425176`. No order controls were used. Earlier capture attempts encountered venue hydration and the final retry confirmed the strike.
- Inspected [desktop](qa/desktop.png), [tablet](qa/tablet.png), [mobile](qa/mobile.png), [live rule](qa/live.png), and [venue](qa/venue.png) captures. Keyboard link, replay toggle, original rules disclosure, reduced motion, expired response and 429 recovery passed. The replay is server-rendered and is independent of Jupiter availability.
- Hallmark lint ended with zero failures, reflexes or warnings. Its render tier could not locate Puppeteer; Chromium screenshots provided the separate visual check. Impeccable browser and design reviews led to earlier payout placement on narrow screens, larger chart labels, corrected replay heading levels, a separate skip-link position and better wrapping. The warm paper palette was retained as an explicit identity choice.
- Deployed to the authenticated Vercel account using `vercel deploy --prod`. Deployment ID `dpl_DAWmd56hhxHyZErHkotmfpxaQ4ri`. Local browser tooling reused cached Chromium. No Jupiter credential was needed for verification.

## Public release

The homepage and README lead with the recorded SOL payout. The live handoff names the selected strike and directs the judge to **More Markets** in Jupiter if needed. The public release branch was cut before the local video milestone.

## Competitive validation

- The [official judging rubric](https://hackathons.solana.com/hackathons/perps-and-prediction-markets#judging) asks for a real user and problem, a working end-to-end demo, a reason to build on Solana, and execution quality. RuleLock's clearest demonstration is the trader moving from headline to exact payout rule, original observation, and live Jupiter continuation in one flow.
- World’s [TWAP help page](https://world.xyz/support/what-is-a-twap) was readable in signed-out Chromium. It confirms some Up/Down contracts use a Chainlink average over a window. [Phantom’s guidance](https://help.phantom.com/articles/trade-predictions-in-phantom-47187740851731) also explains why a green candle is insufficient. This establishes the general settlement method for some markets.
- The [World crypto catalog](https://world.xyz/markets/crypto) showed a security verification prompt in signed-out Chromium. A direct GET to the catalog endpoint surfaced by independent research and a GET to `api.world.xyz/openapi.json` both returned HTTP 403. A historical outcome mint cited in the [research index](https://github.com/chainstacklabs/world-xyz-research/blob/main/ADDRESSES.md) returned HTTP 404 from World’s metadata host. That example is a sports mint and provides no crypto replay evidence.
- [Chainlink’s report API](https://docs.chain.link/data-streams/reference/data-streams-api/authentication) requires authentication. [Its TWAP specification](https://docs.chain.link/data-streams/concepts/twap-streams) explains the calculation but cannot identify which reports settled a specific World market. No supported public World developer interface was verified. The missing evidence is a canonical settled market record that links the exact rule, feed and observation timestamps to the official result, plus access to the corresponding reports. Retain the verified Jupiter release and use the [user-testing checklist](USER-TESTING.md) to assess the existing flow.
