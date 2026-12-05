# RuleLock final demo

This 1:51 cut uses browser recordings from the public RuleLock and Jupiter sites. It opens on the real $70.91 settlement example, then shows people how to find eligible markets, check their terms and verify a payout before continuing to Jupiter.

| Time | Scene and verification |
| --- | --- |
| 0:00–0:12 | RuleLock explains the payout question immediately. The original replay highlights the Binance candle used in the $75 threshold. |
| 0:12–0:28 | SOL, BTC, ETH and XRP each show their own populated markets and Binance settlement chart. |
| 0:28–0:40 | Inspect the active Dec 5 SOL threshold and change the candle range, boundary focus and inspection point. |
| 0:40–0:47 | Sort Settlement Radar by proximity to a payout boundary. |
| 0:47–0:58 | Enter and apply one hypothetical close in Comparison. The two compatible contracts show opposite payouts. |
| 0:58–1:11 | Apply 60.00 USDT and see NO. Edit to 60.01, apply again and see YES. Both inputs are hypothetical. |
| 1:11–1:22 | Click the save star and reopen the live watchlist monitor. |
| 1:22–1:35 | Review the two historical outcomes and expand the bracket rule. |
| 1:35–1:46 | Continue from the $60 contract workspace to the [Jupiter event](https://jup.ag/prediction/POLY-1473865), then inspect the strikes and published rule. |
| 1:46–1:51 | Open the public testing guide in a browser. |

## Editable source

Use Node.js 24 with the pinned dependencies in [the parent demo package](../package.json).

```sh
cd demo
npm ci
npx remotion studio final/video.tsx --public-dir=final/assets --no-open
node final/export.mjs
```

The `RuleLockFinal` Remotion composition keeps the product clips, title cards, caption cues, and two voices editable on the timeline. The export script renders the Remotion cards and assembles the browser clips, captions and measured audio cue timings with FFmpeg. Product clips are paced for legibility. The editable scenes and the export use the same genuine captures and speech. Audio can be regenerated with `node final/narrate.mjs` using FFmpeg built with Flite and FFprobe.

- [Narration script](dialogue.json) and [caption sidecar](RuleLock.en.vtt).
- [Production capture manifest](assets/capture.json) and [exact contract](assets/contract.json).
- [Previous MP4 and Remotion source](../README.md).

The source captures are browser compositor recordings with navigation and loading gaps omitted. Market quotes can change after capture. The narration uses locally generated Flite SLT and RMS voices. The brand mark and explanatory graphics are RuleLock originals. The production and Jupiter clips document the actual interfaces. OpenRail’s action-to-proof presentation informed the pacing and the use of visible evidence with each action. [Flite notices](https://github.com/festvox/flite/blob/master/COPYING) · [OpenRail walkthrough](https://github.com/deyoungjohn/openrail#try-it-do-x-see-y)

## Visual diagnosis and final verification

The original MP4 decoded and its images loaded. Frame review found held screenshots throughout the application demonstration. The handoff held a “Checking Binance settlement candles” state and the next clip held an empty Jupiter chart before its data arrived. The corrected cut uses recorded browser actions and waits for market rows and settlement candles before starting each RuleLock segment. A Jupiter recapture was required to get the loaded stylesheet, populated forecast and published rule into the exported footage.

The complete corrected [MP4](https://raw.githubusercontent.com/sopskistar/RuleLock/refs/heads/main/demo/RuleLock-Final-Demo.mp4) decoded without errors in FFmpeg. FFprobe measured 111.000 seconds, 3,330 frames, 1920×1080 H.264 at 30 fps and stereo AAC at 48 kHz. The narrated mix measured −16.4 LUFS and −3.7 dBTP. Cue timestamps derive from measured voice stems. Production footage was inspected across every chapter, including the exact-strike changes and the loaded Jupiter chart and rule. [Final cut contact sheet](../../qa/demo-final/contact-sheet.jpg)

SHA-256 `49e45265bacf337936a1dabc8725293b5bb2571a02f53f519b9a55b95c8331b6`.
