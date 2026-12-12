// ============================================================================
// SONFORM Edge Function: create-order
// Creates a pending payment order strictly from DB product prices.
// NEVER trusts any amount sent from the client browser.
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

    if (!supabaseUrl || !supabaseAnonKey || !supabaseServiceKey) {
      return jsonResponse(req, { error: 'Server environment is not configured' }, 500);
    }

    // 1. Verify authenticated user via JWT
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
      return jsonResponse(req, { error: '유효하지 않은 인증 세션입니다. 다시 로그인해 주세요.' }, 401);
    }

    // 2. Parse only productCode (ignore any client-provided price!)
    const payload = await req.json().catch(() => ({}));
    const productCode = typeof payload.productCode === 'string' ? payload.productCode.trim() : '';

    if (!productCode || !/^[a-z0-9_-]{2,32}$/i.test(productCode)) {
      return jsonResponse(req, { error: '올바른 상품 코드가 아닙니다.' }, 400);
    }

    // 3. Use Service Role client to read authoritative price & write order
    const adminClient = createClient(supabaseUrl, supabaseServiceKey);

    const { data: product, error: prodErr } = await adminClient
      .from('products')
      .select('code, name, price_krw, payable_online, is_active')
      .eq('code', productCode)
      .single();

    if (prodErr || !product || !product.is_active) {
      return jsonResponse(req, { error: '존재하지 않거나 판매 중지된 상품입니다.' }, 404);
    }

    if (!product.payable_online || product.price_krw <= 0) {
      return jsonResponse(req, { error: '해당 상품은 무료 신청 또는 상담 후 진행 상품입니다.' }, 400);
    }

    const { data: profile } = await adminClient
      .from('profiles')
      .select('name, email, phone')
      .eq('id', user.id)
      .single();

    const customerName = profile?.name || user.user_metadata?.name || '손폼 고객';
    const customerEmail = profile?.email || user.email || '';
    const customerPhone = (profile?.phone || user.user_metadata?.phone || '').replace(/\D/g, '');

    // Generate cryptographically random orderId (Toss requires 6~64 chars, [A-Za-z0-9-_])
    const randomPart = crypto.randomUUID().replace(/-/g, '').slice(0, 16);
    const orderId = `SF_${Date.now()}_${randomPart}`;
    const orderName = `손폼 ${product.name}`;

    // 4. Insert immutable server-side pending order
    const { error: insertErr } = await adminClient.from('orders').insert({
      order_id: orderId,
      user_id: user.id,
      product_code: product.code,
      order_name: orderName,
      amount_krw: product.price_krw,
      status: 'pending',
      customer_name: customerName,
      customer_email: customerEmail,
      customer_phone: customerPhone || '01000000000',
    });

    if (insertErr) {
      console.error('Order insert failed:', insertErr);
      return jsonResponse(req, { error: '주문 생성 중 오류가 발생했습니다.' }, 500);
    }

    return jsonResponse(req, {
      orderId,
      orderName,
      amount: product.price_krw,
      customerName,
      customerEmail,
      customerMobilePhone: customerPhone,
      customerKey: user.id,
    });
  } catch (err) {
    console.error('create-order error:', err);
    return jsonResponse(req, { error: '서버 처리 중 오류가 발생했습니다.' }, 500);
  }
});
