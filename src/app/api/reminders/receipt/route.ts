import { pushRpc } from '../../../../lib/reminder-push-server';

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function POST(request: Request) {
  if (!request.headers.get('content-type')?.startsWith('application/json')) return new Response(null, { status: 415 });
  let input;
  try { input = await request.json(); } catch { return new Response(null, { status: 400 }); }
  const token = input?.token, shown = input?.shown ?? null;
  if (typeof token !== 'string' || !uuid.test(token) || (shown !== null &&
    (!Array.isArray(shown) || shown.length > 8 || shown.some(id => typeof id !== 'string' || !uuid.test(id))))) {
    return new Response(null, { status: 400 });
  }
  try {
    return Response.json(await pushRpc('room_push_receipt', { p_token: token, p_shown: shown }),
      { headers: { 'Cache-Control': 'no-store' } });
  } catch {
    return new Response(null, { status: 503 });
  }
}
