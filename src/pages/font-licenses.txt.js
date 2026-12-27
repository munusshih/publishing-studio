// Include the original copyright and license notices with both distributions.
import { fontNotices } from '../../server/font-notices.mjs';
export const prerender = true;
export function GET() {
  return new Response(fontNotices(), {
    headers: { 'Content-Type': 'text/plain; charset=utf-8' },
  });
}
