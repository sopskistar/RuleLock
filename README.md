# RuleLock

**SOL went up. This contract still paid NO. Here’s why.**

SOL rose from $70.84 to $70.91 in the final five minutes before noon ET. The contract paid YES only if the final Binance SOL/USDT one-minute close exceeded $75. Jupiter reported NO, and RuleLock independently reproduces that result from the original candle.

RuleLock shows what makes a Solana prediction pay before you trade. In March 2026, Reuters reported that traders sued Kalshi over how a leader-leaving-office market treated death. Kalshi said its rules were clear and that it reimbursed fees and net losses. That dispute is why RuleLock puts the payout condition beside the trade handoff. [Reuters reporting](https://hk.news.yahoo.com/kalshi-sued-over-ouster-iran-181642531.html)

[Open the deployed app](https://rulelock-six.vercel.app) · [Replay the case](https://rulelock-six.vercel.app/replay#case)

## Run

Requires Node.js 24. Jupiter reads were verified keyless. An optional `JUPITER_API_KEY` belongs in the server environment or local `.env`, as shown in [.env.example](.env.example).

```sh
npm ci
npm run dev
```

Open `http://localhost:3000`. For the production-mode equivalent, run `npm run build && npm start`. To force offline behavior, set `RULELOCK_OFFLINE=1`. The recorded case works without upstream access or a wallet.

## Market evidence

| Check | Jupiter event | Market | Result |
| --- | --- | --- | --- |
| Nov 30 recorded $75 threshold | `POLY-1448503` | `POLY-7288637` | Settled NO, reproduced from a $70.91 close |
| Dec 7 open $75 capture | `POLY-1484736` | `POLY-7477785` | Open with both sides priced at capture |
| Dec 5 browser-verified $75 handoff | `POLY-1473865` | `POLY-7425176` | Open at verification. Strike visible in Jupiter. |

The daily threshold contract uses the Binance SOL/USDT one-minute close ending at noon in New York. YES requires a close strictly above the strike. Equality pays NO. Prices retain the source precision through decimal-to-integer comparison. The settled example ended at 17:00 UTC on Nov 30, represented in Binance’s API as close timestamp 16:59:59.999 UTC. The published rule specifies source precision and no averaging or separate void procedure.

- [Captured records and candles](evidence/sol-noon.json)
- [Jupiter API and Solana order lifecycle](https://developers.jup.ag/docs/prediction)
- [Original Polymarket event](https://polymarket.com/event/solana-above-on-november-30-2026)
- [Binance minute bars](https://data-api.binance.vision/api/v3/klines?symbol=SOLUSDT&interval=1m&endTime=1796057999999&limit=20)
- [Phantom’s separate Solana venue guidance on green candles and TWAP](https://help.phantom.com/articles/trade-predictions-in-phantom-47187740851731)

## Live continuation and evidence limits

RuleLock checks Jupiter server-side and supports the single daily SOL noon threshold rule. An open response with both sides priced unlocks the event-specific Jupiter link for up to 30 seconds. In Jupiter select the shown strike, expanding **More Markets** if needed. The app does not generate an order, quote a price, sign, or broadcast. Current market IDs can change as contracts close.

Jupiter did not provide a settlement-account reference for the replay market. The website reports the Jupiter result separately from the exact Binance reconstruction. Chainlink-specific Up/Down markets require different evidence and are outside the supported family.

## Hackathon work and checks

The cloned starting point contained a README, license and ignore file. The hackathon build added the settlement evaluator, replay UI, server-side Jupiter market check, handoff, brand, and production deployment. Entry targets the Solana Foundation main track.

```sh
npm run typecheck
npm test
npm run build
npx playwright install chromium
RULELOCK_URL=https://rulelock-six.vercel.app REQUIRE_LIVE=1 REQUIRE_VENUE=1 npm run smoke
```

See the [release progress](PROGRESS.md).

For first-time trader and judge sessions, use the [user-testing checklist](USER-TESTING.md).
