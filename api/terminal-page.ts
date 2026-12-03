import {terminalPage} from '../src/terminal-page.ts';
export default {
  fetch(request: Request) {
    const url = new URL(request.url);
    return new Response(terminalPage(url.pathname === '/cases' || url.searchParams.get('view') === 'cases' ? 'cases' : ''), {headers: {'Content-Type': 'text/html; charset=utf-8'}});
  },
};
