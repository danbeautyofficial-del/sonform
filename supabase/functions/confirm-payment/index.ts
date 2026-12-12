// ============================================================================
// SONFORM Edge Function: confirm-payment
// Verifies ownership & exact amount against DB `orders`, calls Toss Payments
// Confirm API using server-only TOSS_SECRET_KEY, and records verified payment.
// ============================================================================

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.49.1';
import { buildCorsHeaders, jsonResponse } from '../_shared/cors.ts';

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: buildCorsHeaders(req) });
  }

  if (req.method !== 'POST') {
    return jsonResponse(req, { error: 'Method not allowed' }, 405);
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL');
    const supabaseAnonKey = Deno.env.get('SUPABASE_ANON_KEY');
    const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
    const tossSecretKey = Deno.env.get('TOSS_SECRET_KEY');

    if (!supabaseUrl || !supabaseAnonKey || !supabaseServiceKey || !tossSecretKey) {
      return jsonResponse(req, { error: '결제 서버 환경변수가 설정되지 않았습니다.' }, 500);
    }

    // 1. Verify authenticated user JWT
    const authHeader = req.headers.get('Authorization');
    if (!authHeader) {
      return jsonResponse(req, { error: '로그인이 필요합니다.' }, 401);
    }

    const userClient = createClient(supabaseUrl, supabaseAnonKey, {
      global: { headers: { Authorization: authHeader } },
    });

    const {
      data: { user },
      error: authError,
    } = await userClient.auth.getUser();

    if (authError || !user) {
      return jsonResponse(req, { error: '인증 세션이 만료되었습니다. 다시 로그인해 주세요.' }, 401);
    }

    // 2. Validate request body
    const body = await req.json().catch(() => ({}));
    const paymentKey = typeof body.paymentKey === 'string' ? body.paymentKey.trim() : '';
    const orderId = typeof body.orderId === 'string' ? body.orderId.trim() : '';
    const amount = Number(body.amount);

    if (!paymentKey || !orderId || !Number.isInteger(amount) || amount <= 0) {
      return jsonResponse(req, { error: '결제 검증 파라미터가 올바르지 않습니다.' }, 400);
    }

    // 3. Look up authoritative server order & verify ownership + amount
    const adminClient = createClient(supabaseUrl, supabaseServiceKey);

    const { data: order, error: orderErr } = await adminClient
      .from('orders')
      .select('*')
      .eq('order_id', orderId)
      .single();

    if (orderErr || !order) {
      return jsonResponse(req, { error: '주문 정보를 찾을 수 없습니다.' }, 404);
    }

    if (order.user_id !== user.id) {
      return jsonResponse(req, { error: '본인의 주문만 결제 승인할 수 있습니다.' }, 403);
    }

    // Idempotent handling: already confirmed
    if (order.status === 'paid') {
      const { data: existingPay } = await adminClient
        .from('payments')
        .select('order_id, total_amount, method, receipt_url, approved_at')
        .eq('order_id', orderId)
        .single();

      return jsonResponse(req, {
        status: 'DONE',
        orderId: order.order_id,
        orderName: order.order_name,
        amount: order.amount_krw,
        method: existingPay?.method || '',
        receiptUrl: existingPay?.receipt_url || '',
        approvedAt: existingPay?.approved_at || order.paid_at,
      });
    }

    if (order.status !== 'pending') {
      return jsonResponse(req, { error: `결제 승인할 수 없는 주문 상태입니다 (${order.status}).` }, 409);
    }

    // CRITICAL ANTI-TAMPERING CHECK
    if (order.amount_krw !== amount) {
      console.error('AMOUNT TAMPERING DETECTED:', {
        orderId,
        expected: order.amount_krw,
        received: amount,
        userId: user.id,
      });
      await adminClient
        .from('orders')
        .update({ status: 'failed', updated_at: new Date().toISOString() })
        .eq('order_id', orderId);
      return jsonResponse(
        req,
        { error: '결제 금액이 서버 주문 금액과 일치하지 않아 보안상 차단되었습니다.' },
        400
      );
    }

    // 4. Call Toss Payments Server-to-Server Confirm API
    // Basic Auth: Base64("<TOSS_SECRET_KEY>:")
    const encodedAuth = btoa(`${tossSecretKey}:`);

    const tossRes = await fetch('https://api.tosspayments.com/v1/payments/confirm', {
      method: 'POST',
      headers: {
        Authorization: `Basic ${encodedAuth}`,
        'Content-Type': 'application/json',
        'Idempotency-Key': orderId,
      },
      body: JSON.stringify({
        paymentKey,
        orderId,
        amount: order.amount_krw, // ALWAYS send DB authoritative amount
      }),
    });

    const tossData = await tossRes.json().catch(() => ({}));

    if (!tossRes.ok) {
      console.error('Toss confirm rejected:', tossRes.status, tossData);
      await adminClient
        .from('orders')
        .update({ status: 'failed', updated_at: new Date().toISOString() })
        .eq('order_id', orderId);

      return jsonResponse(
        req,
        {
          error: tossData.message || '결제 승인에 실패했습니다.',
          code: tossData.code || 'CONFIRM_FAILED',
        },
        400
      );
    }

    // 5. Double-check Toss response matches DB order
    if (tossData.totalAmount !== order.amount_krw || tossData.orderId !== order.order_id) {
      console.error('Toss response mismatch:', { tossData, expected: order.amount_krw });
      return jsonResponse(req, { error: '결제 승인 응답 검증에 실패했습니다.' }, 500);
    }

    const approvedAt = tossData.approvedAt || new Date().toISOString();
    const receiptUrl = tossData.receipt?.url || '';
    const method = tossData.method || '';

    // 6. Persist verified payment & mark order paid
    const { error: payInsertErr } = await adminClient.from('payments').insert({
      order_id: order.order_id,
      user_id: user.id,
      payment_key: tossData.paymentKey,
      method,
      status: tossData.status || 'DONE',
      total_amount: tossData.totalAmount,
      receipt_url: receiptUrl,
      approved_at: approvedAt,
      raw_summary: {
        orderName: tossData.orderName,
        currency: tossData.currency,
        easyPay: tossData.easyPay?.provider || null,
        cardCompany: tossData.card?.issuerCode || null,
      },
    });

    if (payInsertErr) {
      console.error('Payment log insert error:', payInsertErr);
    }

    await adminClient
      .from('orders')
      .update({
        status: 'paid',
        paid_at: approvedAt,
        updated_at: new Date().toISOString(),
      })
      .eq('order_id', order.order_id);

    return jsonResponse(req, {
      status: 'DONE',
      orderId: order.order_id,
      orderName: order.order_name,
      amount: tossData.totalAmount,
      method,
      receiptUrl,
      approvedAt,
    });
  } catch (err) {
    console.error('confirm-payment error:', err);
    return jsonResponse(req, { error: '결제 승인 처리 중 서버 오류가 발생했습니다.' }, 500);
  }
});
