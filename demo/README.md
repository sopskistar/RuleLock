# RuleLock demo source

The earlier composition and export are archived here. The [corrected final cut and editable source](final/README.md) use active browser recordings.

The 111-second cut uses the public RuleLock release and the genuine Dec 5 SOL threshold in Jupiter. The [storyboard](STORYBOARD.md), [narration script](NARRATION.md), [caption sidecar](RuleLock.en.vtt), and [capture manifest](assets/capture.json) identify what is shown and when.

Open the editable `RuleLock` composition in Remotion Studio from this directory. Use Node.js 24 and install the versions pinned in the lockfile.

```sh
npm ci
npm run studio
```

The picture shots, title cards and narration stems are separate timeline items. Edit the narration in `dialogue.json`. The composition consumes the measured cue timings in `captions.json` and `stems.json`. Existing rendered voice stems let you edit and render the project without regenerating speech.

`npm run render` renders the full composition. `node export.mjs` uses the same Remotion composition to sample its authored animation and caption states, holds those states for their specified frame counts, then encodes the timed picture and narration together with FFmpeg. Keep `cuts.json` in sync with any edits to shot timing when using the sampled export.

## Asset ledger

| Material | Source |
| --- | --- |
| Brand mark and title graphics | Original RuleLock mark and composition. |
| RuleLock and Jupiter screenshots | Captured on the public production sites. The manifest lists URLs, UTC timestamps, browser actions and the verified runtime hash. Jupiter's interface and marks identify the venue. |
| Market facts and rules | Recorded [SOL evidence](../evidence/sol-noon.json), [bracket evidence](../evidence/sol-noon-bracket.json), and [multi-asset evidence](../evidence/asset-noon-2026-12-04.json). |
| Narration | Original script, synthesized locally with the SLT and RMS voices in Flite. [Flite license and notices](https://github.com/festvox/flite/blob/master/COPYING) |
| Type | Local system sans and DejaVu Sans Mono. Font binaries are supplied by the render environment. |
| Reference | OpenRail’s action-to-proof structure. No OpenRail media or source was included in the film. [OpenRail walkthrough](https://github.com/deyoungjohn/openrail#try-it-do-x-see-y) |

To regenerate the voice stems with the same local voices, run `node narrate.mjs` with FFmpeg built with the Flite filter and FFprobe available. Capturing new footage additionally requires the RuleLock root Playwright installation and active compatible contracts.

## Export verification

The final MP4 played in Chromium and successfully sought to the opening, scenario, Jupiter handoff, and closing. FFmpeg decoded both streams without errors. FFprobe measured 111.000 seconds, 3,330 H.264 frames at 1920×1080 and 30 fps, and 48 kHz stereo AAC. The measured program audio was −17.41 LUFS with a −5.06 dBTP true peak.

`SHA-256 dc088cda0b1ec56b5c3291f9a3cab0b8dfd08e89397d07191262a76452a70d23`
