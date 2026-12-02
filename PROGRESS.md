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
