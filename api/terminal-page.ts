import {terminalPage} from '../src/terminal-page.ts';
export default {
  fetch(request: Request) {
    const url = new URL(request.url);
    return new Response(terminalPage(url.searchParams.get('view') ?? url.pathname.slice(1)), {headers: {'Content-Type': 'text/html; charset=utf-8'}});
  },
};
