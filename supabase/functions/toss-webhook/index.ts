// ============================================================================
// SONFORM Edge Function: toss-webhook
// Synchronizes asynchronous payment status updates (e.g. CANCELED) from Toss.
// Re-verifies every event directly against Toss API using TOSS_SECRET_KEY
// so forged webhook payloads cannot alter DB state.
// ============================================================================

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.49.1';

Deno.serve(async (req: Request) => {
  if (req.method !== 'POST') {
    return new Response('Method Not Allowed', { status: 405 });
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL');
    const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
    const tossSecretKey = Deno.env.get('TOSS_SECRET_KEY');
    const webhookSecret = Deno.env.get('TOSS_WEBHOOK_SECRET');

    if (!supabaseUrl || !supabaseServiceKey || !tossSecretKey) {
      return new Response('Server misconfigured', { status: 500 });
    }

    const payload = await req.json().catch(() => null);
    if (!payload || !payload.data) {
      return new Response('Bad Request', { status: 400 });
    }

    // Optional shared secret check (if configured in Toss Developer Center)
    if (webhookSecret && payload.data.secret && payload.data.secret !== webhookSecret) {
      return new Response('Unauthorized', { status: 401 });
    }

    const paymentKey = typeof payload.data.paymentKey === 'string' ? payload.data.paymentKey : '';
    const orderId = typeof payload.data.orderId === 'string' ? payload.data.orderId : '';

    if (!paymentKey || !orderId) {
      return new Response('Ignored', { status: 200 });
    }

    // Zero-Trust: Always re-fetch authoritative payment state from Toss API
    const encodedAuth = btoa(`${tossSecretKey}:`);
    const verifyRes = await fetch(
      `https://api.tosspayments.com/v1/payments/${encodeURIComponent(paymentKey)}`,
      {
        method: 'GET',
        headers: { Authorization: `Basic ${encodedAuth}` },
      }
    );

    if (!verifyRes.ok) {
      console.error('Webhook verification failed against Toss API:', verifyRes.status);
      return new Response('Verification failed', { status: 400 });
    }

    const verified = await verifyRes.json();
    const adminClient = createClient(supabaseUrl, supabaseServiceKey);

    if (verified.status === 'CANCELED' || verified.status === 'PARTIAL_CANCELED') {
      await adminClient
        .from('orders')
        .update({ status: 'canceled', updated_at: new Date().toISOString() })
        .eq('order_id', verified.orderId);

      await adminClient
        .from('payments')
        .update({ status: verified.status })
        .eq('payment_key', verified.paymentKey);
    }

    return new Response('OK', { status: 200 });
  } catch (err) {
    console.error('toss-webhook error:', err);
    return new Response('Internal Error', { status: 500 });
  }
});
