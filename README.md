<p align="center"><img src="public/brand/share.png" alt="RuleLock — one price, different payouts" width="760"></p>

# RuleLock

**Know what makes a prediction pay before you trade.**

Live settlement intelligence for Solana prediction markets, built for the [Solana Perps and Prediction Markets Hackathon](https://hackathons.solana.com/hackathons/perps-and-prediction-markets).

[Live application](https://rulelock-six.vercel.app/) · [Try it in your browser](https://rulelock-six.vercel.app/#testing-guide) · [Verified cases](https://rulelock-six.vercel.app/cases) · [Technical evidence](TERMINAL-VERIFICATION.md)

## The problem

A trader can understand the direction of a market and still misunderstand the contract's payout condition. In March 2026, Reuters reported a lawsuit over how a Kalshi leader-leaving-office contract treated death. Kalshi said the rules were clear and that it reimbursed fees and net losses. [Read the reporting](https://hk.news.yahoo.com/kalshi-sued-over-ouster-iran-181642531.html).

RuleLock puts the decisive observation, exact payout boundaries and original rules beside the market a trader is researching.

On November 30, SOL rose from $70.84 to $70.91 in the final five minutes before noon ET. Two real contracts used that same closing price:

| Contract | Exact condition | Jupiter result | RuleLock calculation |
|---|---|---|---|
| SOL above $75 | Close > $75 | NO | NO |
| SOL $70–$80 | $70 ≤ close < $80 | YES | YES |

Inspect the [threshold evidence](evidence/sol-noon.json), [bracket evidence](evidence/sol-noon-bracket.json) and [original event](https://polymarket.com/event/solana-above-on-november-30-2026).

## Try RuleLock in five minutes

No registration, wallet, payment or installation is required.

1. [Discover](https://rulelock-six.vercel.app/markets) — Choose SOL, BTC, ETH or XRP and open an eligible market. Inspect its YES/NO buy prices and cutoff.
2. **Understand** — Read its original payout rule and the source candle. Inspect the live chart using its price or boundary focus.
3. [Compare and simulate](https://rulelock-six.vercel.app/compare) — Select compatible contracts with a common asset and cutoff. Enter a hypothetical close and apply it. Each contract shows its calculated outcome.
4. [Monitor](https://rulelock-six.vercel.app/radar) — Sort by distance to a boundary or cutoff. Save a market with its labeled star and reopen the [watchlist](https://rulelock-six.vercel.app/watchlist). Refresh to check persistence.
5. [Verify](https://rulelock-six.vercel.app/cases) — Inspect the two SOL results above and additional BTC, ETH and XRP evidence.
6. **Continue** — Follow the market-specific Jupiter event link, select the matching strike or bracket, and inspect the original rule. Stop before placing an order when testing.

![RuleLock markets](qa/continuation/desktop-markets.png)

## What's working today

| Capability | Evidence |
|---|---|
| Market discovery, live quotes and asset selection | Jupiter catalog, market detail and order-book reads |
| Settlement-source charts | Completed Binance one-minute OHLC candles with timestamps, price/boundary focus, keyboard and touch inspection |
| Exact payout evaluator | Strict thresholds and finite brackets for SOL, BTC, ETH and XRP |
| Contract comparison | Up to eight compatible contracts; shared exact-decimal calculation |
| Settlement Radar | Cutoff, boundary distance and crossings from consecutive completed observations |
| Browser-local watchlist | Save/remove, persistence and monitoring while visible |
| Historical verification | Independent calculation compared with Jupiter's reported outcome |
| Trading continuation | Verified event handoff to Jupiter with manual contract selection |

[Comparison screenshot](qa/continuation/tablet-comparison.png) · [Mobile scenario](qa/continuation/mobile-scenario.png) · [Watchlist screenshot](qa/continuation/desktop-watchlist.png)

## Why Solana

RuleLock uses Jupiter Prediction Markets as its Solana trading venue. Jupiter exposes real contract identifiers, market rules, quotes, order books, forecast history and reported outcomes. RuleLock combines these with the price feed explicitly named in the contract, so a trader can inspect the decisive data before continuing to Jupiter.

```mermaid
flowchart TD
  J[Jupiter Prediction API] --> R[RuleLock terminal]
  B[Binance settlement observations] --> E[Exact decimal evaluator]
  E --> R
  R --> C[Compare and simulate]
  R --> W[Watchlist and Radar]
  R --> H[Historical verification]
  R --> T[Jupiter event handoff]
```

[Official Jupiter integration documentation](https://developers.jup.ag/docs/prediction)

## Check the evidence

The Dec 5 production snapshot sampled the first 60 Jupiter events per asset and returned **511 eligible open contracts**. Counts change as markets open and settle.

| Asset | Eligible open contracts in sample | Dec 4 historical matches |
|---|---:|---:|
| SOL | 122 | Original Nov 30 replay and bracket verified |
| BTC | 140 | 20/20 |
| ETH | 140 | 20/20 |
| XRP | 109 | 20/20 |

All 60 checked BTC, ETH and XRP settlements matched Jupiter's reported outcomes. The exact Binance observations, selected market records and source links are available in the [multi-asset fixture](evidence/asset-noon-2026-12-04.json). The [verification log](TERMINAL-VERIFICATION.md) records coverage, browser checks and their limitations.

For supported contracts the named Binance pair's completed one-minute candle ending at noon New York time decides the outcome. Equality pays NO on strict thresholds. Finite brackets include the lower endpoint and exclude the upper endpoint. The evaluator checks the actual published rule, pair, date and cutoff before enabling independent evaluation.

## Current limitations

RuleLock currently operates as a read-only prediction market intelligence platform. Users can discover live markets, evaluate settlement conditions and compare contracts, but trade execution takes place on Jupiter.

- Independent evaluation covers the verified Binance noon rules for SOL, BTC, ETH and XRP. Chainlink TWAP, window-wide highs/lows, open-ended brackets and unverified rules remain discovery-only.
- Jupiter returned no usable settlement-account address or transaction signature for the recorded cases. The independently reproduced payout calculation and Jupiter-reported result are distinct evidence. RuleLock does not independently verify the on-chain settlement transaction.
- The World catalog and schema were inaccessible during research, so World integration was excluded.
- Live quote and forecast availability depends on upstream APIs. Catalog counts are samples, and stale or missing observations are identified.
- Watchlists are stored in the browser. Monitoring runs while the relevant page is visible. Account sync and background notifications are unavailable.
- Jupiter continuation opens the event and requires selecting the matching contract. RuleLock does not create, sign or broadcast orders. A fresh mobile venue retest encountered intermittent navigation failure; the public workspace and handoff API remained reachable.
- Automated and developer browser validation are recorded. Two independent feedback responses have been received; additional feedback and adoption metrics are pending.

## Future development

Future development may include direct trading integrations, authenticated position management and more advanced monitoring, subject to funding, security reviews and protocol capabilities.

These are potential future capabilities, not features of the current release.

## Run locally

Requires Node.js 24.

```sh
git clone https://github.com/sopskistar/RuleLock.git
cd RuleLock
npm ci
npm run dev
```

Open http://localhost:3000. Optional server-side `JUPITER_API_KEY` configuration is described in [.env.example](.env.example). Set `RULELOCK_OFFLINE=1` to use the recorded offline case. Keep credentials out of Git.

```sh
npm run typecheck
npm test
npm run build
npx playwright install chromium
RULELOCK_URL=http://localhost:3000 node scripts/terminal-smoke.mjs
node scripts/intelligence-smoke.mjs http://localhost:3000 mobile
node scripts/continuation-acceptance.mjs http://localhost:3000
```

Start the app before browser checks. The latest reported acceptance passed all **15 automated tests**, type checking, production build, and desktop/tablet/touch browser journeys. Production assets matched runtime commit `e5d7e40`.

## User testing and feedback

Follow the [public testing guide](https://rulelock-six.vercel.app/#testing-guide). Send feedback to the project maintainer or open a [GitHub issue](https://github.com/sopskistar/RuleLock/issues/new) with your device/browser, task, expected result, actual result and optional screenshot. Avoid sharing wallet secrets or personal information.

The [testing checklist](USER-TESTING.md) defines pass signals.

### Early participant feedback — December 8, 2026

Two independent feedback responses have been received. The following summarizes their reported experiences anonymously; further responses are pending.

| Area | Participant 1 | Participant 2 |
|---|---|---|
| Product understanding | Understood the value of explaining prediction market payout conditions and outcomes. | Understood the product after a brief review. |
| Usability | Reported smooth navigation without lag and no confusing UI. | Reported successful feature use and mobile compatibility, with little confusion. |
| Most useful capability | Monitoring proximity to payout boundaries and understanding why outcomes occur. | Settlement Radar. |
| Willingness to use | Would use it provided appropriate security checks and verification are in place. | Expressed strong willingness to use it. |
| Suggested improvements | More granular chart zoom and inspection of intrahour price movements. | No further improvements suggested at this stage. |

**Follow-up priorities:** Evaluate finer chart zoom and short-window price inspection; make the live, read-only status and scope of security verification clearer. The application is publicly deployed, but does not execute trades. The first participant's comment about it not yet being live highlights a possible distinction to clarify between live market intelligence and live trading.

These are qualitative, self-reported observations from two participants, not independently measured performance, security certification, or evidence of adoption. No new feature or fix is claimed on the basis of this feedback. Additional responses will be documented as received.

## Hackathon deliverables

The starting repository contained a README, license and ignore file. During the hackathon RuleLock added the evaluator, live integration, evidence library, Radar, comparison, simulator, monitoring, responsive terminal and deployment.

- [Product scope](PRODUCT.md) · [Design](DESIGN.md) · [Progress](PROGRESS.md)
- [Technical verification](TERMINAL-VERIFICATION.md)
- [Demo source, storyboard and narration](demo/final/README.md)
- [Main-track submission draft](SUBMISSION.md)

[Watch or download the corrected 1:51 demo](https://raw.githubusercontent.com/sopskistar/RuleLock/refs/heads/main/demo/RuleLock-Final-Demo.mp4). The revised cut shows live browser recordings with populated settlement charts and visible actions. [Final-cut footage and playback checks](demo/final/README.md)

