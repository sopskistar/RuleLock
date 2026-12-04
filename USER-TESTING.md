# RuleLock user-testing checklist

Open the [public browser testing guide](https://rulelock-six.vercel.app/#testing-guide) in a fresh browser on desktop or mobile. Ask a first-time prediction-market trader to think aloud. Leave order and wallet controls untouched. Record their first answer, time to complete each task, and any point where you had to help.

| Task | Pass signal |
| --- | --- |
| Start on the homepage and explain the headline using the recorded case. | The trader explains why a rising five-minute chart still led to NO. The contract uses the last Binance SOL/USDT one-minute close ending at noon ET. $70.91 is below $75, and equality also pays NO. |
| Open Verified Cases and explain both outcomes from $70.91. | They explain why the strict $75 threshold pays NO and the $70–$80 bracket pays YES. |
| Verify the replay from original evidence. | They find the market rule and the final Binance observation, then identify Jupiter's reported NO and RuleLock's independently calculated NO. |
| Check a fresh market and describe both payouts before leaving RuleLock. | They state the current strike, cutoff, and source, then explain which values pay YES and NO. |
| Change the settlement asset and apply a hypothetical close. | They identify the new Binance pair and see the result immediately after Apply scenario. |
| Compare two compatible contracts and look for the nearest boundary. | They use Comparison with a common asset and cutoff and find a boundary in Radar. |
| Save a market from the listing and reopen Watchlist. | They can find the labeled star, see confirmation, reload and remove the saved entry. |
| Continue to Jupiter and find the reviewed contract. | They match date, strike, and rule to RuleLock, expand **More Markets** if needed, and stop before an order. |

For the judge walkthrough, show the replay first, then the live handoff. Ask what the rule and evidence would change about the trader's decision. RuleLock's value proposition is testable here. It puts the payout condition beside continuation to a Solana venue and lets the user independently check the decisive observation. This checklist is a protocol for future participant sessions.
