import {terminalApi} from '../src/terminal.ts';

export default {
  fetch(request: Request) {
    if (request.method !== 'GET') return new Response('Method not allowed', {status: 405});
    return terminalApi(new URL(request.url));
  },
};
