import {getLive} from '../src/jupiter.ts';

export default {
  async fetch(request: Request) {
    if (request.method !== 'GET') return new Response('Method not allowed', {status: 405, headers: {Allow: 'GET'}});
    return Response.json(await getLive(), {headers: {'Cache-Control': 'no-store'}});
  },
};
