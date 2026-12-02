import {renderPage} from '../src/page.ts';

export default {
  fetch(request: Request) {
    if (request.method !== 'GET') return new Response('Method not allowed', {status: 405, headers: {Allow: 'GET'}});
    const url = new URL(request.url);
    return new Response(renderPage(url.pathname === '/replay' || url.searchParams.get('replay') === '1'), {
      headers: {'Content-Type': 'text/html; charset=utf-8'},
    });
  },
};
