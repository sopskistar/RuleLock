const get = id => document.getElementById(id);
const highlight = get('highlight');
highlight.hidden = false;
highlight.addEventListener('click', () => {
  const active = highlight.getAttribute('aria-pressed') !== 'true';
  highlight.setAttribute('aria-pressed', String(active));
  highlight.closest('figure').classList.toggle('highlighted', active);
  highlight.textContent = active ? 'Show all candles' : 'Highlight the final minute';
});

const live = get('live-market');
const status = get('live-status');
const refresh = get('refresh');
const link = get('venue-link');
const selection = get('venue-selection');
let expiry = 0;
let timer;
const errors = {
  unsupported: 'No open Jupiter market with this supported SOL rule was returned.',
  unavailable: 'Jupiter is unavailable. The recorded replay is available above.',
  'rate-limited': 'Jupiter is rate-limiting requests. Try again shortly.',
  malformed: 'Jupiter returned an unreadable market record.',
};

function clearLive() {
  expiry = 0;
  clearTimeout(timer);
  live.hidden = true;
  selection.hidden = true;
  link.hidden = true;
  link.removeAttribute('href');
}

function expire() {
  if (expiry && Date.now() >= expiry) {
    clearLive();
    status.textContent = 'The market check expired. Refresh availability to continue.';
  }
}

async function checkLive() {
  clearLive();
  refresh.disabled = true;
  status.textContent = 'Checking Jupiter…';
  try {
    const response = await fetch('/api/live', {cache: 'no-store', signal: AbortSignal.timeout(7000)});
    if (!response.ok) throw new Error('Live request failed');
    const market = await response.json();
    if (market.state !== 'live') {
      status.textContent = errors[market.state] ?? errors.malformed;
      return;
    }
    expiry = Math.min(market.fetchedAt + 30_000, market.cutoff);
    if (Date.now() >= expiry) {
      expire();
      return;
    }
    const time = new Intl.DateTimeFormat('en-US', {
      dateStyle: 'medium', timeStyle: 'short', timeZone: 'America/New_York',
    }).format(market.cutoff);
    status.textContent = 'Open on Jupiter · checked ' + new Date(market.fetchedAt).toISOString().slice(11, 19) + ' UTC';
    get('live-headline').textContent = market.title;
    get('live-id').textContent = 'Polymarket · ' + market.marketId;
    get('live-yes').textContent = 'Close > $' + market.strike;
    get('live-no').textContent = 'Close ≤ $' + market.strike;
    get('live-cutoff').textContent = 'Binance SOL/USDT, 1m close ending ' + time + ' ET';
    get('live-rules').textContent = market.rules;
    get('live-source').href = market.source;
    selection.textContent = 'In Jupiter, select the $' + market.strike + ' strike. Expand More Markets if needed.';
    get('venue-label').textContent = 'Open Jupiter and select $' + market.strike;
    link.href = market.venue;
    live.hidden = selection.hidden = link.hidden = false;
    timer = setTimeout(expire, expiry - Date.now());
  } catch {
    status.textContent = navigator.onLine ? errors.unavailable : 'You’re offline. The recorded replay is available above.';
  } finally {
    refresh.disabled = false;
    refresh.textContent = 'Refresh availability';
  }
}

link.addEventListener('click', event => {
  expire();
  if (link.hidden) event.preventDefault();
});
document.addEventListener('visibilitychange', expire);
window.addEventListener('offline', () => {
  clearLive();
  status.textContent = 'You’re offline. The recorded replay is available above.';
});
refresh.hidden = false;
refresh.addEventListener('click', checkLive);
