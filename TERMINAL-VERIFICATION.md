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
