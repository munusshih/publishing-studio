import { handle } from '../../../server/api.js';
export const prerender = false;
export const GET = ({ request }) => handle(request);
export const POST = ({ request }) => handle(request);
