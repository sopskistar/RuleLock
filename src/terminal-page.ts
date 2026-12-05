import replay from '../evidence/sol-noon.json' with {type:'json'};
import bracket from '../evidence/sol-noon-bracket.json' with {type:'json'};
import assetEvidence from '../evidence/asset-noon-2026-12-04.json' with {type:'json'};
import {evaluateRule, type SettlementRule} from './rule.ts';
import {categories, settlementAssets} from './terminal.ts';

const escapeText = (value: string) => value.replace(/[&<>"']/g, c =>
  ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]!);

export function assetOptions() {
  return Object.keys(settlementAssets).map(asset=>`<option value="${asset}">${asset}</option>`).join('');
}

export function terminalPage(view = '') {
  const bracketResult = evaluateRule(replay.observations.candles, bracket.closeTime * 1000,
    {type:'bracket',lower:'70',upper:'80'},bracket.result);
  const additionalCases = assetEvidence.map(({asset,cutoff,candle,source,cases})=>`
    <article class="terminal-section"><h3>${asset}/USDT · ${Number(candle.close).toLocaleString('en-US',{maximumFractionDigits:8})} USDT</h3>
    <p>Dec 4, 2026 · Binance 1m candle ending at noon ET</p>
    ${cases.map(example=>{
      const independent=evaluateRule([candle],cutoff,example.model as SettlementRule,example.result);
      const condition=example.model.type==='threshold'
        ? 'Close > $'+example.title : '$'+example.title.split('-')[0]+' ≤ close < $'+example.title.split('-')[1];
      return `<details><summary>${condition} · ${independent.result?.toUpperCase() ?? 'Unavailable'}</summary>
        <p>Jupiter reported ${example.result.toUpperCase()}. RuleLock independently calculates ${independent.result?.toUpperCase() ?? 'unavailable'}.</p>
        <blockquote>${escapeText(example.rules)}</blockquote>
        <div class="link-row"><a href="/markets/${example.eventId}/${example.marketId}">Contract workspace</a>
        <a href="${escapeText(example.primary)}">Jupiter outcome</a><a href="${escapeText(example.original)}">Original contract</a></div></details>`;
    }).join('')}
    <p><a href="${escapeText(source)}">Binance observation</a></p></article>`).join('');
  const library = `<section class="case-library">
  <div class="terminal-lead"><h1>Verified Cases</h1><p>One Binance close, two payout rules. $70.91 fell short of the strict $75 threshold (NO) and landed inside the $70–$80 bracket (YES).</p><p class="shared-close"><strong>$70.91</strong> <span>Shared Binance close / noon ET</span></p></div>
  <div class="library-grid">
  <article class="terminal-section"><p class="case-label">Nov 30, 2026 / strict threshold</p><h2>Was SOL above $75?</h2>
  <p class="case-equation">$70.91 &lt; $75</p><p>SOL rose in the final five minutes. The noon close was below the strike, so NO paid.</p>
  <p>Jupiter reported NO. RuleLock independently calculates NO.</p><a class="button primary" href="/replay#case">Open the original replay</a></article>
  <article class="terminal-section" id="bracket"><p class="case-label">Nov 30, 2026 / price bracket</p><h2>Was SOL in the $70–$80 bracket?</h2>
  <p class="case-equation">$70 ≤ $70.91 &lt; $80</p><p>The same close paid YES for this contract. At exactly $80, the published tie rule awards the next bracket.</p>
  <p>Jupiter reported ${escapeText(bracket.result.toUpperCase())}. RuleLock independently calculates ${bracketResult.result?.toUpperCase() ?? 'unavailable'}.</p>
  <a class="button primary" href="/markets/${bracket.eventId}/${bracket.marketId}">Open the bracket workspace</a></article>
  </div>
  <section class="terminal-section"><h2>Bracket evidence</h2><p>Binance SOL/USDT · 11:59 a.m. to noon ET · one-minute close</p>
  <details><summary>Read the original bracket rule</summary><blockquote>${escapeText(bracket.rulesPrimary)}</blockquote></details>
  <div class="link-row"><a href="${escapeText(bracket.officialSource)}">Jupiter outcome</a>
  <a href="${escapeText(bracket.original)}">Original Polymarket contract</a>
  <a href="${escapeText(replay.observations.url)}">Binance observations</a></div></section>
  <section id="asset-cases"><h2>BTC, ETH and XRP verification</h2><div class="library-grid">${additionalCases}</div></section></section>`;
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${view === 'cases' ? 'Verified Cases' : view === 'watchlist' ? 'Watchlist' : view === 'radar' ? 'Settlement Radar' : view === 'compare' ? 'Contract Comparison' : 'Markets'} | RuleLock</title><meta name="description" content="Find Jupiter prediction markets and check what determines the payout.">
<link rel="icon" href="/favicon.svg"><link rel="stylesheet" href="/style.css"><link rel="stylesheet" href="/terminal.css">
<link rel="stylesheet" href="/intelligence.css"><link rel="stylesheet" href="/workspace.css"><link rel="stylesheet" href="/acceptance.css"><script type="module" src="/terminal.js"></script><script type="module" src="/intelligence.js"></script></head>
<body class="terminal"><a class="skip" href="#terminal-content">Skip to content</a>
<aside class="workspace-nav">
<a class="brand" href="/"><img src="/brand/icon-dark.svg" width="34" height="34" alt="">RuleLock</a>
<nav aria-label="Main">
<a href="/markets"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 4h6v6H4zm10 0h6v6h-6zM4 14h6v6H4zm10 0h6v6h-6z"/></svg>Markets</a>
<a href="/radar"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><path d="m12 12 7-7"/></svg>Radar</a>
<a href="/compare"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h15m-4-4 4 4-4 4M20 17H5m4-4-4 4 4 4"/></svg>Compare</a>
<a href="/watchlist"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 4h12v16l-6-4-6 4z"/></svg>Watchlist</a>
<a href="/cases"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 4h12v16H6zM9 9h6m-6 4h6m-6 4h3"/></svg>Verified Cases</a>
</nav>
<a class="nav-proof" href="/replay#case">Why RuleLock exists <span aria-hidden="true">↗</span></a>
</aside>
<div class="workspace-frame"><div class="workspace-top"><span>Settlement research</span><span>Jupiter <span aria-hidden="true">/</span> Solana</span></div>
<main id="terminal-content" class="shell terminal-main">
${view === 'cases' ? library : ''}
${view === 'radar' ? `<section id="intel" data-view="radar">
  <div class="intel-heading"><div><h1>Settlement Radar</h1><p>Find live contracts near their payout boundaries.</p></div><a class="button" href="/compare">Compare contracts</a></div>
  <div id="intel-observation" class="intel-observation"></div>
  <p class="intel-explain">The current source price gives context. The contract’s decisive Binance minute determines settlement. Crossings compare consecutive completed minute closes.</p>
  <form class="intel-toolbar" id="radar-controls">
    <label>Asset<select id="settlement-asset" disabled>${assetOptions()}</select></label>
    <label>Sort by<select name="sort"><option value="cutoff">Soonest cutoff</option><option value="distance">Nearest boundary</option><option value="crossing">Latest observed crossing</option></select></label>
    <label>Show<select name="mode"><option value="all">All supported contracts</option><option value="soon">Cutoff within 24 hours</option><option value="near">Within 1% of boundary</option><option value="inside">Inside bracket</option><option value="outside">Outside bracket</option><option value="crossing">Observed crossing</option><option value="fresh">Fresh source only</option><option value="unavailable">Stale or unavailable source</option></select></label>
    <button class="button" id="radar-refresh" type="button">Refresh</button>
  </form>
  <p id="intel-status" class="market-status" role="status"></p>
  <div id="radar-results" class="intel-rows"></div>
  <button class="button" id="radar-more" type="button" hidden>Show more contracts</button>
</section>` : ''}
${view === 'compare' ? `<section id="intel" data-view="compare">
<div class="intel-heading"><div><h1>Contract Comparison</h1><p>Apply the same hypothetical close to contracts with a shared asset, source and settlement window.</p></div><a class="button" href="/cases">Compare recorded outcomes</a></div>
<div id="intel-observation" class="intel-observation"></div>
<div class="comparison-controls"><div class="intel-toolbar"><label>Asset<select id="settlement-asset" disabled>${assetOptions()}</select></label><label>Decisive cutoff<select id="compare-cutoff"></select></label><button id="compare-refresh" class="button" type="button">Refresh</button></div>
<details class="compare-selection"><summary id="compare-selection-count">Choose contracts</summary><fieldset id="compare-contracts"><legend>Choose two to eight contracts</legend></fieldset></details>
<form id="compare-scenario" class="intel-toolbar"><label>Hypothetical close (USDT)<input id="compare-price" aria-describedby="compare-feedback" inputmode="decimal" maxlength="21" autocomplete="off"></label><button class="button primary">Apply scenario</button></form>
<p id="compare-feedback" class="scenario-result" role="status">Enter a close for the decisive minute.</p></div>
<p id="intel-status" role="status" class="market-status"></p>
<div class="comparison-work"><div id="compare-chart"></div><div id="compare-results" class="intel-rows"></div></div>
</section>` : ''}
<section id="watchlist" hidden><div class="terminal-lead"><h1>Watchlist</h1><p>Saved in this browser. Settlement data refreshes while this page is visible.</p></div>
<div class="intel-toolbar"><button class="button" id="watch-refresh" type="button">Refresh monitor</button><span id="watch-status" role="status"></span></div><div id="watch-items"></div></section>
<section id="explorer" hidden>
<div class="terminal-lead"><h1>Prediction markets</h1><p>Know which observation decides your payout before you trade.</p><div class="link-row discovery-actions"><a href="/radar">Settlement Radar</a><a href="/compare">Contract Comparison</a><a href="/#testing-guide">Testing guide</a></div></div>
<div class="intel-toolbar asset-toolbar"><label>Settlement asset<select id="settlement-asset" disabled>${assetOptions()}</select></label></div>
<div class="market-desk"><div class="source-board"><h2 id="desk-source-title">Settlement feed</h2><div id="desk-feed" role="status">Checking Binance observations…</div><div id="desk-mini-chart"></div></div>
<aside class="market-insight" aria-label="Settlement intelligence">

<section><h2>Near a payout boundary</h2><div id="desk-near"></div><a href="/radar">Open Settlement Radar <span aria-hidden="true">↗</span></a></section>

</aside></div>
<div class="market-book">
<div id="supported-filters" class="supported-filters" hidden>
<label for="market-lens">Market filter</label>
<select id="market-lens"><option value="all">All supported markets</option><option value="threshold">Price thresholds</option><option value="bracket">Price brackets</option><option value="soon">Near settlement</option><option value="near">Near payout boundary</option><option value="recent">Recently settled markets</option></select>
<a href="/markets?scope=all">Explore all Jupiter markets</a>
</div>
<a id="supported-return" href="/markets" hidden>Back to supported markets</a>
<form id="market-filters" class="market-filters"><label>Search markets<input name="q" type="search" placeholder="Try Solana" maxlength="90"></label>
<label>Category<select name="category"><option value="">All categories</option>${categories.map(c => `<option value="${c}">${c[0].toUpperCase() + c.slice(1)}</option>`).join('')}</select></label>
<label>Status<select name="status"><option value="">Any status</option><option value="open">Open</option><option value="closed">Closed</option></select></label>
<label class="check-label"><input name="supported" type="checkbox"> Evaluator supported</label><button class="button primary">Search</button></form>
<p id="explorer-status" class="market-status" role="status"></p>
<div class="market-table"><table role="table"><thead role="rowgroup"><tr role="row"><th scope="col" role="columnheader">Contract</th><th scope="col" role="columnheader">YES / NO</th><th scope="col" role="columnheader">Expiry</th><th scope="col" role="columnheader">Provider volume</th></tr></thead><tbody role="rowgroup" id="market-rows"></tbody></table></div>
<div class="pagination"><button id="previous" class="button" type="button" hidden>Previous page</button><button id="next" class="button" type="button" hidden>Next page</button></div></div>

</section>
<section id="workspace" hidden><a href="/markets">Market explorer</a><p id="workspace-status" class="market-status" role="status"></p><div id="market-detail"></div></section>
<noscript><p>Enable JavaScript to browse live markets. <a href="/replay#case">Open the recorded replay</a>.</p></noscript>
</main><footer class="shell"><a class="brand" href="/"><img src="/brand/icon-dark.svg" width="30" height="30" alt="">RuleLock</a><a href="https://github.com/sopskistar/RuleLock">Source code</a></footer></div>
</body></html>`;
}
