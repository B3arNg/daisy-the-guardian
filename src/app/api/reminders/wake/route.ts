import { coalesce, deliverDue, pushSigner } from '../../../../lib/reminder-push-server';

// Public, credential-free wake for the minute scheduler. The request's body, query and headers are
// never read; a forged, replayed or redirected wake can only make the server run its own claim.
// The response is empty so request logs readable by other database roles learn nothing.
export async function POST() {
  try {
    await coalesce(() => deliverDue(process.env.ROOM_PUSH_WORKER_SECRET, pushSigner(process.env.ROOM_PUSH_PRIVATE_JWK || '',
      process.env.NEXT_PUBLIC_ROOM_PUSH_KEY || '', process.env.ROOM_PUSH_CONTACT || '')));
    return new Response(null, { status: 204, headers: { 'Cache-Control': 'no-store' } });
  } catch {
    return new Response(null, { status: 503, headers: { 'Cache-Control': 'no-store' } });
  }
}
