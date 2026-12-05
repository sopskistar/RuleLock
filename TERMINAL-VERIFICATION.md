# Terminal verification

## Phase 1 · Upstream evidence

- Jupiter's [API guide](https://developers.jup.ag/docs/prediction) and [events documentation](https://developers.jup.ag/docs/prediction/events-and-markets) identify discovery, search, market detail, order book and forecast routes. Keyless probes returned 200 for `/events`, `/events/search?query=solana&includeMarkets=true`, `/events/POLY-1448503/markets/POLY-7288637`, `/orderbook/POLY-3215008` and `/forecast?marketId=POLY-3215008`. The forecast returned 1,914 timestamped numeric points for the exact market. `/trades?marketId=…` returned records for other markets and was rejected as a chart source. `/history` is wallet-specific and returned 400 without an owner.
- Jupiter documents 0.5 requests/second keyless and 1 request/second with a free key. The app must handle 429s and geographic restrictions; it does not place orders. The previously verified Jupiter event URL requires manual strike selection.
- Jupiter settled `POLY-7288640` as YES for the $70–$80 bracket. Polymarket's original event also reported YES. The rule uses the Binance one-minute SOL/USDT close at noon ET and awards exact boundaries to the higher bracket. The original case already records the qualifying $70.91 candle. Binance also returned recent real candles via its public market data API.
- World’s public help documents TWAP, but fresh probes for the World catalog and OpenAPI schema returned 403. The prior signed-out verification prompt and missing report-to-market mapping still block a reproducible World case.

## Phase 2 · Explorer

Production-mode Chromium verified a populated Jupiter catalog, a Solana search and a direct market detail route. Search is upstream; status and evaluator support filter the current returned page. Markets without a validated evaluator remain discoverable.

## Phase 3 · Workspace

Production-mode workspace endpoints returned 1,600 validated Jupiter forecast points for `POLY-7372293`, the exact settled Binance candle ($70.91, independently NO for `POLY-7288637`), and a timestamped completed Binance candle for the live threshold. Workspace renders published rules and any secondary conditions, separates forecasts and observations, and suppresses stale handoffs.

## Phase 4 · Simulator

Nine tests passed after adding verified bracket and scenario tests. $75 pays NO in the strict threshold, $70 pays YES in the $70–$80 bracket, and $80 pays NO in that bracket. A candle one minute earlier or later cannot decide either contract. The original published text and market shape must match before enabling the simulator.

## Phase 5 · Library and watchlist

Production-mode Chromium opened the independently verified $70–$80 bracket and ran lower-bound, upper-bound and out-of-window scenarios through the UI. Saving a contract, reloading the watchlist and removing the entry all passed. The library preserves the original replay and renders the published rule and exact observation for the second real contract.

## Phase 6 · Responsive design

Reviewed the initial public-data screens at 1440, 768 and 390 pixels in Chromium. Refined the mobile table into labeled rows, improved tablet expiry width, substituted the exact strike into workspace headlines, and kept the RuleLock navy, paper and chartreuse. Added keyboard forecast inspection and respected reduced motion.

## Phase 7 · Coverage and limits

The first 60 catalog events returned for Jupiter's SOL subcategory (2026-12-03 07:21 UTC) contained 289 distinct returned contracts, including 118 open evaluator-supported contracts with future cutoffs. The supported set comprised 55 strict thresholds and 63 finite brackets. 105 of the 118 offered both buy sides in that snapshot. The catalog had additional pages, and these counts are a measured sample. The case library contains two independently checked contracts and the evaluator implements two rule types.

World, Chainlink market evaluation, trading, account sync and notifications remain outside this release. Forecasts can be sparse or unavailable depending on the market. The watchlist stores deadlines locally and the app requires a fresh market check before continuing to Jupiter. The published app uses the documented event URL with manual contract selection.

Production Chromium passed the full explorer, both recorded cases, simulator, persistent watchlist, accessible forecast and real Binance observation on desktop, tablet and mobile. Desktop and mobile both verified the $75 strike in the Dec 5 Jupiter event `POLY-1473865` for market `POLY-7425176`. An early navigation race in the smoke test was corrected by waiting for the saved entry before reloading. At verification, the public API returned 1,340 forecast points and the latest completed Binance candle independently. No trade was initiated. The narrow workspace prioritizes payout above the forecast.

## Premium product review

The homepage now leads into discovery while retaining the sourced settlement dispute and original replay. The workspace separates provider quotes, probability history, the actual Binance candle and hypothetical inputs. The event rail enables switching contracts without losing the workspace pattern. Prices refresh every 25 seconds while the page is visible and open. If terms change, existing quotes and the handoff are withdrawn until the workspace is reloaded.

Against the [official judging criteria](https://hackathons.solana.com/hackathons/perps-and-prediction-markets#judging), the target user is a prediction-market trader checking the payout rule before continuing. The browser journey demonstrates discovery, two independently verified settlements, scenario analysis, repeat visits and a Jupiter handoff. Jupiter supplies real Solana market data and trading continuation. The recorded case and rule comparisons show the product's distinct usefulness. This is a product walkthrough, and participant comprehension and adoption have not been measured.

Research, the approved identity, motion choices and visual-audit notes are in [DESIGN.md](DESIGN.md). The user-facing workflow and scope remain in [PRODUCT.md](PRODUCT.md).

Fresh local desktop, tablet and phone Chromium sessions completed discovery, replay, both bracket boundaries, an out-of-window scenario, watchlist save and reload, pointer and keyboard forecast inspection, reduced motion, a real Binance observation, and an injected provider error. A separate controlled-clock regression verified periodic refresh in place and suppression of quotes and handoff with a stale timestamp. All nine settlement tests and the production build passed. Hallmark found zero failures, reflexes and warnings. Impeccable flagged the search placeholder contrast, which was corrected using the terminal's muted text token.

Production browser walkthroughs passed on desktop, tablet and mobile. Separate desktop and mobile sessions opened Jupiter event `POLY-1473865`, found the exact $75 strike for `POLY-7425176` and checked the Binance rule without placing a trade. Public checks exercised the visual simulator, market navigation, genuine source observations and watchlist persistence. Browser navigation retries handle intermittent Chromium network changes. The forecast regression checks point indices because adjacent samples can share the same displayed price and minute. Production JavaScript, CSS and the 1200×630 preview graphic were compared byte-for-byte with the published runtime.

## Settlement intelligence audit

At checkpoint `77dd102`, discovery, published rules and source inspection, single-contract simulation, historical verification and Jupiter continuation were implemented. Comparing contracts was limited to the two verified recorded cases. Monitoring showed saved cutoffs with no observation or resolution updates. Live probes returned 60 SOL catalog events with additional pages and 121 Binance bars. The new tools reuse the exact threshold and bracket evaluator. Radar movement uses consecutive completed Binance minute closes, not intraminute highs or lows.

### Radar, Comparison and Monitor release

| Phase | Proof |
| --- | --- |
| Radar | Live `/api/terminal?view=radar` returned 120 supported contracts and a completed Binance SOL/USDT close. The initial window contained no qualifying crossings for those contracts. Regression tests exercise both directions, strict equality and missing-minute protection. |
| Comparison | `POLY-7397572` and `POLY-7397588` used the same source and cutoff. The API returned YES and NO respectively for a hypothetical $70.91 and 120 actual completed source observations. |
| Monitor | Jupiter reported YES for `POLY-1448504/POLY-7288640`. Binance returned the exact $70.91 decisive close and the monitor reported an independent match. Unit tests cover awaiting an observation, awaiting an outcome, missing evidence, non-binary results and mismatches. |
| Trader journey | Production-mode Chromium passed discovery through verification at desktop, tablet and mobile widths. The external handoff check on desktop and mobile found the matching contract `POLY-7397587` and Binance rule on Jupiter. No trade was initiated. |
| UX | Screenshots were inspected at 1440, 820 and 390 pixels. The comparison selector was collapsed to bring results and analysis higher on mobile. Hallmark token findings were corrected. The chart works through pointer inspection and a keyboard range input, and the workspaces respect reduced motion. |
| Coverage | At 2026-12-04 01:06:49 UTC, the first 60 general Jupiter events returned 1,053 distinct discoverable contracts. The first 60 SOL events returned 120 open evaluator-supported contracts with future cutoffs: 66 strict thresholds and 54 finite brackets. Both catalog responses had additional pages. |
| Judging and feedback | RuleLock targets a trader checking payout conditions before going to Jupiter. Radar and Monitor give the trader a reason to return as prices and cutoffs change. Comparison shows different payout outcomes from one shared observation. Judges can independently check the original rule, Binance candle, Jupiter result and venue handoff. No new trader feedback or adoption data was collected. |

Radar and Comparison sample the first 60 SOL events. The explorer also supports paginated discovery and upstream search. Radar scans about two hours of completed observations and reports the most recent observed crossing per boundary. Watchlist monitoring refreshes only on the visible page, stores saved contracts in the browser and sends no notifications. The two verified cases share the $70.91 close, with official and independent NO for `POLY-7288637` and YES for `POLY-7288640`.

## Frontend reconstruction

The updated terminal reuses the verified evaluator in the browser and on the server through one exact-decimal calculation. Comparison reacts to hypothetical inputs without waiting for a request. The workspace and Comparison use completed Binance SOL/USDT one-minute OHLC observations, with thresholds or bracket bands. Jupiter forecast points, contract buy prices, and Binance observations remain separate. Observations close at the exact source timestamp, and hypothetical outcomes are explicitly labeled.

Jupiter returned genuine YES and NO order-book bids for `POLY-7397587`. Workspace displays the highest returned bid levels using exact decimal-dollar fields and provider quantities. Expired snapshots are cleared. The [Jupiter order book documentation](https://developers.jup.ag/docs/prediction/events-and-markets#get-orderbook-data) specifies the units. The [Prediction Market API](https://developers.jup.ag/docs/prediction) documents wallet positions, order history and unsigned transaction construction. Wallet-bound data and unsigned order construction were outside the verified workflow. An available outcome-account address is attributed to Jupiter, and the verified Binance calculation is independent of Jupiter’s reported outcome. This release adds no independent Solana account decoding or transaction verification.

The [event judging criteria](https://hackathons.solana.com/hackathons/perps-and-prediction-markets#judging) favor a clear product, working implementation and a fit with Solana. RuleLock demonstrates those through before-trade settlement analysis on real Jupiter contracts and verifiable case evidence. No trader feedback or adoption is claimed.

Production browser acceptance passed at 1440, 820 and 390 pixels on `4924149`. The acceptance script exercises the live Binance candle range, Jupiter forecast, Radar boundary graphics, immediate comparison outcomes, single-market scenario, order book, saved monitor after reload, and both recorded outcomes. It also checks a keyboard chart interaction, the main landmark, heading count, reduced motion, horizontal overflow, and browser exceptions. Six measured dark-theme foreground/background pairs had contrast ratios from 7.23:1 to 16.81:1. These checks do not constitute a full accessibility conformance audit.

Fresh desktop and mobile browser sessions verified the exact $75 Jupiter strike and published Binance rule for `POLY-1468891/POLY-7397587`. No trade was placed. Production’s order-book request returned one YES bid level and five NO bid levels for that contract at 07:05:27 UTC on Dec 4, 2026. All six changed runtime assets matched the published Git commit byte for byte. Type checking, all 14 automated tests and the production build passed. Hallmark reported zero findings on the new styles. Impeccable’s opening-column issue was corrected and the detector exited cleanly on the rebuilt market page.

The before-and-after review captured the terminal, workspace, Radar, Comparison, simulator, Watchlist and cases on desktop, tablet and mobile.

## Owner acceptance corrections

The first-time path starts from the homepage’s open supported contracts and [browser testing guide](https://rulelock-six.vercel.app/#testing-guide). Jupiter buy prices expire after 30 seconds or at cutoff, whichever comes first. Binance shows its completed one-minute close, observation time and freshness. A delayed source cannot provide a current boundary distance.

The live market workspace now checks Binance every 15 seconds and Jupiter forecast history every 60 seconds in the visible tab. The exchange supplies one completed candle per minute. The chart defaults to Price focus and calls out levels beyond the visible price range. Boundary focus includes the contract’s relevant levels and any active hypothetical. Use the range menu to zoom and Earlier/Later to pan through returned history. Resolved-market charts stay at their historical cutoff.

The primary catalog offers SOL rule and proximity filters. Other categories retain the separate Jupiter search experience. Recently settled starts at the latest noon ET cutoff and checks at most two dates. The public Polymarket event-by-slug lookup supplies event IDs only. RuleLock checks the corresponding Jupiter event, exact supported rule, cutoff and binary outcome before listing anything.

For the on-chain investigation, the [Jupiter market API](https://developers.jup.ag/docs/api-reference/prediction/get-event-market) documented the nullable result account. Fresh market records for `POLY-7288637` and `POLY-7288640` returned NO and YES respectively with a blank `marketResultPubkey` and no settlement transaction signature. The Dec 4 threshold event also returned no result account for any of its 11 outcomes. Without a market-bound address or signature, a [Solana account lookup](https://solana.com/developers/docs/rpc/http/getaccountinfo) cannot establish the corresponding settlement. The app continues to label Jupiter’s outcome separately from the independently reproduced Binance payout.

## Continuation baseline and asset evidence

GitHub main matched `cbb8b7e` on Dec 4. The clean local branch held two separate video commits from the earlier release and was preserved. Chromium confirmed that typing 75 on production Comparison changed the result to YES and NO before Apply, and that clicking Apply left the result unchanged without feedback. The listing had zero watch buttons. The original production walkthrough also verified fresh completed Binance candles advancing automatically on both desktop and mobile.

RuleLock now uses the same exact-decimal evaluator for SOL, BTC, ETH and XRP. It accepts the exact verified Binance 1-minute close text for the named trading pair, numeric strikes or finite brackets, no secondary terms, and the noon New York cutoff corresponding to the date in the event slug. Threshold equality pays NO. Brackets include their lower endpoint and exclude their upper endpoint. Comparison requires a shared pair, source and cutoff.

| Asset | Dec 4 Binance noon close | Threshold matches | Finite bracket matches | Open catalog sample |
| --- | ---: | ---: | ---: | ---: |
| SOL | Original replay uses $70.91 on Nov 30 | Original replay | Original bracket | 113 |
| BTC | 50,698.72000000 | 11 | 9 | 140 |
| ETH | 1,555.81000000 | 11 | 9 | 140 |
| XRP | 0.80120000 | 11 | 9 | 109 |

The open catalog figures sampled the first 60 Jupiter events per asset near 23:43 UTC on Dec 4. Counts change with the market catalog. For each new asset, all 20 eligible Dec 4 contracts checked against Jupiter matched the exact Binance candle with a close timestamp of 16:59:59.999 UTC. Six examples, original rules and links are [recorded in the fixture](evidence/asset-noon-2026-12-04.json) and can be inspected in Verified Cases. The two original SOL records remain intact.

Sampled DOGE and BNB contracts used window-wide Binance High/Low or Chainlink spot and 60-second TWAP at both endpoints. Those observations and rules require a different evaluation and verification path. The sample did not establish compatible noon threshold or bracket events for DOGE and BNB. Open-ended ranges, High/Low markets, alternative sources, and uninspected rules remain discovery-only. Jupiter reports the official result separately from the independent Binance calculation.

### Production acceptance

The production release follows GitHub commit `e5d7e40`. The continuation build passed type checking, all 15 tests and the production build. Five changed runtime files matched `e5d7e40` byte for byte on Vercel. A returned runtime hash was also checked by the demo capture script.

Production Chromium exercised BTC at 1440×960, ETH at 820×1024, and XRP at 390×844 with synthesized touch. Checks covered the initial asset switch, asset-specific Binance chart, keyboard/range focus, invalid and out-of-window scenarios, immediate applied results, compatible comparison, Radar, saved monitor after refresh and browser-context reopen, removal feedback, both original SOL outcomes and the new recorded cases. A phone startup race was corrected by enabling the asset selector after attaching its change handler. Some test runs encountered connection timeouts. Repeated browser checks used public Vercel responses fetched through Node, with no fixtures or response substitutions.

The visible production SOL chart advanced from the completed candle at 2026-12-05 00:03:59.999 UTC to the one at 00:04:59.999 UTC. A follow-up public sample around 00:07 UTC returned 122 SOL, 140 BTC, 140 ETH and 109 XRP supported open contracts in the first 60 events per asset, for 511 in that sample. Each chart endpoint returned the expected pair and last completed minute. The Jupiter handoff opened the Dec 5 event with the live $60 strike and the published Binance SOL/USDT rule. No order was entered.

Production screenshots are available for [desktop markets](qa/continuation/desktop-markets.png), [tablet Comparison](qa/continuation/tablet-comparison.png), [mobile scenario](qa/continuation/mobile-scenario.png), [mobile chart](qa/continuation/mobile-workspace.png), [Watchlist](qa/continuation/desktop-watchlist.png), [Verified Cases](qa/continuation/desktop-verified-cases.png), [testing guide](qa/continuation/mobile-testing-guide.png), and [Jupiter](qa/continuation/jupiter-handoff.png).
