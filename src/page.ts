import {assetOptions} from './terminal-page.ts';
import evidence from '../evidence/sol-noon.json' with {type: 'json'};
import {evaluate} from './rule.ts';

const {settled, observations} = evidence;
const cutoff = settled.closeTime * 1000;
const result = evaluate(observations.candles, cutoff, settled.title, settled.result);
const reuters = 'https://hk.news.yahoo.com/kalshi-sued-over-ouster-iran-181642531.html';
const phantom = 'https://help.phantom.com/articles/trade-predictions-in-phantom-47187740851731';

function safe(value: string) {
  return value.replace(/[&<>"']/g, character => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'})[character]!);
}

function chart() {
  const values = observations.candles;
  const x = (index: number) => 42 + index * 22;
  const y = (price: string) => 178 - (Number(price) - 70.5) * 250;
  const render = values.map((candle, index) => {
    const top = Math.min(y(candle.open), y(candle.close));
    const height = Math.max(2, Math.abs(y(candle.open) - y(candle.close)));
    return `<g class="${Number(candle.close) >= Number(candle.open) ? 'up' : 'down'}"><path d="M${x(index)} ${y(candle.high)}V${y(candle.low)}"/><rect x="${x(index) - 4}" y="${top}" width="8" height="${height}"/></g>`;
  }).join('');
  return `<svg class="chart" viewBox="0 0 555 208" role="img" aria-labelledby="chart-title chart-desc">
    <title id="chart-title">Binance SOL/USDT one-minute candles before noon ET</title>
    <desc id="chart-desc">The final five minutes rose from 70.84 to 70.91. The highlighted candle closed at 70.91, below the 75 strike.</desc>
    <path class="grid" d="M28 53H475M28 103H475M28 153H475"/>
    <rect class="window" x="448" y="28" width="24" height="148" rx="4"/>
    ${render}
    <path class="marker" d="M460 22V176"/>
    <text x="548" y="57" text-anchor="end">71.00</text><text x="548" y="107" text-anchor="end">70.80</text><text x="548" y="157" text-anchor="end">70.60</text><text x="28" y="199">11:40 ET</text><text x="524" y="199" text-anchor="end">12:00 ET</text>
  </svg>`;
}

export function renderPage(replay: boolean) {
  const origin = process.env.PUBLIC_ORIGIN || '';
  const share = safe(origin.replace(/\/$/, '') + '/brand/share.png');
  const report = settled.result.toUpperCase();
  const independent = result.result?.toUpperCase() ?? 'Unavailable';
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${replay ? 'SOL evidence replay | RuleLock' : 'RuleLock | Know what pays'}</title>
<meta name="description" content="See what makes a Solana prediction pay before you trade.">
<meta property="og:title" content="RuleLock | Know what pays"><meta property="og:description" content="Read the payout rule before you trade on Solana.">
<meta property="og:image" content="${share}"><meta name="twitter:card" content="summary_large_image">
<link rel="icon" href="/favicon.svg"><link rel="apple-touch-icon" href="/brand/app-180.png">
<link rel="stylesheet" href="/style.css"><link rel="stylesheet" href="/home-proof.css"><link rel="stylesheet" href="/acceptance.css"><script type="module" src="/intelligence.js"></script><script defer src="/client.js"></script></head>
<body class="${replay ? '' : 'home'}"><a class="skip" href="#content">Skip to content</a>
<div class="mast"><header class="shell"><a class="brand" href="/"><img src="/brand/icon-dark.svg" width="36" height="36" alt="">RuleLock</a><nav aria-label="Main"><a href="/markets">Markets</a><a href="/cases">Verified Cases</a><a href="/#live-markets">Live markets</a><a href="/#testing-guide">Testing guide</a></nav></header>
${replay ? '' : `<section class="hero shell" aria-labelledby="headline">
<div><h1 id="headline">SOL went up. This contract still paid NO. Here’s why.</h1><p class="lead">See what pays before you trade on Jupiter.</p>
<div class="link-row"><a class="button primary" href="/markets">Explore markets <span aria-hidden="true">→</span></a><a class="hero-secondary" href="/replay#case">Replay a real SOL market</a></div><div class="link-row terminal-shortcuts"><a href="/radar">Settlement Radar</a><a href="/compare">Contract Comparison</a></div></div>
<aside class="hero-proof" aria-label="Two verified settlements"><p>Binance SOL/USDT · Nov 30, noon ET</p><strong>$70.91</strong>
<div><span>Strict $75 threshold</span><b class="hero-no">NO</b></div>
<div><span>$70–$80 bracket</span><b class="hero-yes">YES</b></div>
<a href="/cases">Open Verified Cases <span aria-hidden="true">↗</span></a></aside>
<aside class="dispatch"><p class="tag">Why RuleLock exists</p><p>Reuters reported that traders sued Kalshi after a leader-leaving-office market’s treatment of death was disputed. Kalshi said its rules were clear and that it reimbursed fees and net losses.</p><a href="${reuters}">Reuters, March 2026</a></aside>
</section>`}
</div>
<main id="content" class="shell">
${replay ? '' : `<section id="live-markets" class="home-live" aria-labelledby="home-live-title">
<div class="live-heading"><div><h2 id="home-live-title">Live prediction markets</h2><p>Open a contract to see its decisive Binance minute and payout rule.</p></div><a class="button" href="/markets">All supported markets</a></div>
<label class="home-asset">Settlement asset<select id="settlement-asset" disabled>${assetOptions()}</select></label>
<p id="home-live-status" role="status">Checking Jupiter and Binance…</p><div id="home-live-rows"></div>
</section>
<section id="testing-guide" class="tester-guide" aria-labelledby="test-title"><h2 id="test-title">Test RuleLock in your browser</h2>
<p>You can complete this walkthrough with a browser. It takes about five minutes. No account, wallet, funds, or installation are needed.</p>
<ol><li><a href="#live-markets">Open a live contract</a> and read what makes YES and NO pay. Choose <strong>Try a scenario</strong>, enter a close, and select <strong>Apply scenario</strong>.</li><li><a href="/compare">Compare two contracts</a> with the same cutoff and change the hypothetical close.</li><li>Choose <strong>Save to watchlist</strong> on a listing or contract, then <a href="/watchlist">reopen your Watchlist</a>.</li><li><a href="/radar">Open Settlement Radar</a> to find contracts near their payout boundaries.</li><li><a href="/cases">Verify the recorded outcomes</a> using the original market rules and Binance candle.</li></ol>
<p>You can open Jupiter to confirm the contract title and strike. Stop at the market screen.</p>
</section>`}

<section id="case" class="case" aria-labelledby="case-title">
<div class="section-head"><div><p class="recorded">Recorded market <span>Nov 30, 2026</span></p><h${replay ? '1' : '2'} id="case-title">Solana above $75?</h${replay ? '1' : '2'}></div><p class="provider">Jupiter Prediction<br><span>Polymarket · ${settled.marketId}</span></p></div>
<div class="comparison">

<div class="reading"><h${replay ? '2' : '3'} class="comparison-heading">What the contract measured</h${replay ? '2' : '3'}><p class="formula"><span>$70.91</span> <b aria-label="is less than">&lt;</b> <span>$75</span></p><p>The Binance SOL/USDT close for the minute ending at noon ET. YES pays only above $75.</p>
<dl class="results"><div><dt>Jupiter-reported result</dt><dd>${report}</dd></div><div><dt>RuleLock calculation</dt><dd>${independent}</dd></div></dl>
<p class="result-note">${result.state === 'match' ? 'Results agree' : result.state === 'mismatch' ? 'Results disagree. Review the evidence.' : 'Settlement evidence unavailable'}</p></div>
<figure class="tape"><figcaption>What the chart showed <strong>+$0.07</strong></figcaption>${chart()}<p>Five minutes before noon, SOL rose from $70.84 to $70.91.</p><button id="highlight" type="button" aria-pressed="false" hidden>Highlight the final minute</button></figure>
</div>
<div class="details"><dl class="facts"><div><dt>Settlement source</dt><dd>Binance SOL/USDT · 1m close</dd></div><div><dt>Decisive minute</dt><dd>11:59–12:00 ET / 16:59–17:00 UTC</dd></div><div><dt>Equality</dt><dd>$75.00 pays NO</dd></div></dl>
<details><summary>Original rules and evidence</summary><blockquote>${safe(settled.rulesPrimary)}</blockquote><p>The market specifies source precision and a single candle close. The published text gives no separate void or missing-data procedure.</p><div class="link-row"><a href="${settled.api}">Jupiter market record</a><a href="${settled.original}">Original Polymarket event</a><a href="${safe(observations.url)}">Binance observations</a></div></details></div>
<p class="context">Other Solana contracts can measure differently. Phantom documents markets that use time-weighted averages. <a href="${phantom}">Phantom settlement guide</a></p>
</section>
<section id="live" class="live" aria-labelledby="live-title"><div class="section-head"><div><h2 id="live-title">Check a live SOL market.</h2><p>Review the rule before opening the Jupiter trade screen.</p></div></div>
<div class="live-sheet"><div id="live-data" aria-live="polite"><p id="live-status">Check Jupiter for an open SOL threshold market.</p><div id="live-market" hidden><h3 id="live-headline"></h3><p id="live-id" class="meta"></p><dl class="facts payouts"><div><dt>YES pays</dt><dd id="live-yes"></dd></div><div><dt>NO pays</dt><dd id="live-no"></dd></div><div><dt>Source and cutoff</dt><dd id="live-cutoff"></dd></div></dl><details><summary>Original rules</summary><blockquote id="live-rules"></blockquote><a id="live-source">Jupiter market record</a></details></div></div>
<aside class="handoff"><h3>Venue handoff</h3><p>No order created. Any trade is reviewed and placed in Jupiter.</p><p id="venue-selection" hidden></p><a id="venue-link" class="button primary" hidden target="_blank" rel="noopener"><span id="venue-label"></span> <span aria-hidden="true">↗</span></a><button id="refresh" type="button" class="button" hidden>Check live market</button><noscript><p>Enable JavaScript to check live availability.</p></noscript></aside></div>
</section></main>
<footer class="shell"><a class="brand" href="/"><img src="/brand/icon-dark.svg" width="30" height="30" alt="">RuleLock</a><a href="https://github.com/sopskistar/RuleLock">Source code</a></footer></body></html>`;
}
