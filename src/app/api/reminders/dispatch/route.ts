import { pushRpc, pushSigner, sendWake, validWorker } from '../../../../lib/reminder-push-server';

export async function POST(request: Request) {
  const secret = process.env.ROOM_PUSH_WORKER_SECRET;
  if (!validWorker(request.headers.get('authorization'), secret)) return new Response(null, { status: 401 });
  try {
    const authorize = pushSigner(process.env.ROOM_PUSH_PRIVATE_JWK || '',
      process.env.NEXT_PUBLIC_ROOM_PUSH_KEY || '', process.env.ROOM_PUSH_CONTACT || '');
    const devices: { device_id: string; lease_id: string; endpoint: string }[] =
      await pushRpc('room_push_claim', { p_secret: secret });
    await Promise.all(devices.map(async device => {
      const result = await sendWake(device.endpoint, authorize);
      await pushRpc('room_push_finish', { p_secret: secret, p_device: device.device_id, p_lease: device.lease_id,
        p_code: result.code, p_retry: result.retry });
    }));
    return Response.json({ devices: devices.length });
  } catch {
    return new Response(null, { status: 503 });
  }
}
