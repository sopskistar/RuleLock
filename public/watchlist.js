let feedbackTimer;
const feedback = document.createElement('span');
feedback.id = 'save-feedback';
feedback.setAttribute('role', 'status');
document.body.append(feedback);

function announce(message) {
  feedback.textContent = message;
  clearTimeout(feedbackTimer);
  feedbackTimer = setTimeout(() => { feedback.textContent = ''; }, 4500);
}

export const watchKey = 'rulelock.watchlist.v1';
export function watchItems() {
  try {
    const saved=JSON.parse(localStorage.getItem(watchKey) || '[]');
    return Array.isArray(saved) ? saved.filter(item => item &&
      /^(?:POLY|KALSHI|BISON)-[A-Za-z0-9-]{1,110}$/.test(item.eventId) &&
      /^(?:POLY|KALSHI|BISON)-[A-Za-z0-9-]{1,110}$/.test(item.marketId) &&
      typeof item.eventTitle==='string' && typeof item.title==='string').slice(0,50) : [];
  } catch { return []; }
}
function saveWatch(items) {
  try { localStorage.setItem(watchKey,JSON.stringify(items)); return true; }
  catch { return false; }
}
export function watchControl(market, title) {
  const button = document.createElement('button');
  button.className = 'button watch-toggle';
  button.type = 'button';
  const star = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  star.setAttribute('viewBox', '0 0 24 24');
  star.setAttribute('aria-hidden', 'true');
  const shape = document.createElementNS(star.namespaceURI, 'path');
  shape.setAttribute('d', 'M12 3l2.8 5.7 6.2.9-4.5 4.4 1.1 6.2-5.6-3-5.6 3 1.1-6.2L3 9.6l6.2-.9z');
  star.append(shape);
  const label = document.createElement('span');
  button.append(star, label);
  const matches = item => item.marketId === market.marketId && item.eventId === market.eventId;
  function sync() {
    const saved = watchItems().some(matches);
    label.textContent = saved ? 'Saved · Remove' : 'Save to watchlist';
    button.setAttribute('aria-label', (saved ? 'Remove from watchlist: ' : 'Save to watchlist: ') + title);
    button.setAttribute('aria-pressed', String(saved));
  }
  button.addEventListener('click', () => {
    const items = watchItems();
    const saved = items.some(matches);
    if (!saved && items.length >= 50) {
      announce('Watchlist holds up to 50 markets.');
      return;
    }
    const {eventId, marketId, eventTitle, title: contract, cutoff} = market;
    const next = saved ? items.filter(item => !matches(item)) :
      [...items, {eventId, marketId, eventTitle, title: contract, cutoff, displayTitle: title}];
    if (!saveWatch(next)) {
      announce('Unable to save changes in this browser.');
      return;
    }
    sync();
    announce(saved ? 'Removed from watchlist · ' + title : 'Saved to watchlist · ' + title);
  });
  sync();
  return button;
}
