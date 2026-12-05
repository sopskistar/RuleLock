# RuleLock

**Solana Perps and Prediction Markets Hackathon · Main track**

RuleLock is a settlement intelligence terminal for Jupiter prediction markets on Solana. It shows the exact observation that determines payout, lets a trader compare and simulate contracts before trading, and independently checks eligible settled contracts from the source named in their rules.

## Problem

A market title and a price chart can leave out the details that decide which side pays. The result may depend on a specific exchange, an exact minute, or whether equality counts. Reuters’ reporting on a disputed Kalshi settlement illustrated what happens when traders and the venue read payout terms differently. [Reuters coverage](https://hk.news.yahoo.com/kalshi-sued-over-ouster-iran-181642531.html)

## Solution

Open a live market to check its YES and NO conditions, named source, and cutoff. Inspect completed Binance candles and current Jupiter buy prices, compare compatible contracts, apply a hypothetical close, and save a contract to monitor it in the same browser. Settlement Radar highlights proximity to payout boundaries. Continue to the corresponding Jupiter event when ready.

Verified Cases shows why the same Binance SOL/USDT close of **$70.91** paid **NO** for a strict $75 threshold and **YES** for the $70–$80 bracket. The trader can inspect the original rules, source candle, Jupiter-reported outcomes, and the independent calculations. [Verified Cases](https://rulelock-six.vercel.app/cases)

## Technical integration

RuleLock reads Jupiter’s Prediction Market API server-side for Solana market discovery, live YES and NO buy prices, forecasts, and official outcomes. A fresh market check enables the event-specific Jupiter handoff. The user selects the exact strike in Jupiter and handles any trading there. [Jupiter Prediction Market API](https://developers.jup.ag/docs/prediction)

The evaluator verifies the market’s published rule and cutoff, takes the exact completed Binance one-minute candle, and calculates settlement with fixed-precision integer arithmetic. It supports strict thresholds and finite brackets on **SOL, BTC, ETH, and XRP** for Binance noon ET contracts. Comparison requires a shared pair, source, and cutoff. The interface identifies Jupiter’s reported outcome separately from the Binance calculation. Chainlink TWAP, window-wide highs and lows, and open-ended brackets remain available through general discovery where Jupiter provides them.

## Work built during the hackathon

The starting repository contained a README, license, and ignore file. The hackathon build delivered the rule evaluator, original replay, live Jupiter integration, and the seven-part trader workflow covering discovery, payout inspection, comparison, scenarios, monitoring, verification, and venue continuation. The final release added verified BTC, ETH, and XRP coverage alongside SOL, clearer scenario feedback, and labeled watchlist controls throughout discovery.

## Try it and verify it

- [Live app](https://rulelock-six.vercel.app/)
- [Browser testing guide](https://rulelock-six.vercel.app/#testing-guide)
- [Public GitHub repository](https://github.com/sopskistar/RuleLock)
- [Corrected demo MP4, 1:51](https://raw.githubusercontent.com/sopskistar/RuleLock/refs/heads/main/demo/RuleLock-Final-Demo.mp4)
- [Verification record and screenshots](https://github.com/sopskistar/RuleLock/blob/main/TERMINAL-VERIFICATION.md#production-acceptance)

The production sample returned 511 eligible open contracts across the first 60 Jupiter events per asset. RuleLock matched all 60 eligible Dec 4 BTC, ETH, and XRP results checked against the exact source candles, alongside the two original SOL cases. Chromium checks covered desktop, tablet, and a touch phone viewport. The walkthrough is browser-only and requires no account, wallet, funds, or local setup.

[Final-cut storyboard and visual verification](https://github.com/sopskistar/RuleLock/blob/main/demo/final/README.md)

## Participant feedback

*[Reserved for owner-supplied results from genuine participant sessions.]*

- Session count and devices
- Tasks completed without help
- Friction points and participant comments
- Product changes made in response

[Official event requirements and judging](https://hackathons.solana.com/hackathons/perps-and-prediction-markets#judging)
