// Supabase Edge Function: create-order
// Validates pricing server-side from blanket_sizes, generates non-sequential Order ID,
// and executes create_guest_order_atomic.

import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

function generateNonSequentialOrderCode(): string {
  const alphabet = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ";
  const bytes = new Uint8Array(7);
  crypto.getRandomValues(bytes);
  let code = "BM-";
  for (let i = 0; i < 7; i++) {
    code += alphabet[bytes[i] % alphabet.length];
  }
  return code;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, serviceRoleKey);

    const body = await req.json();
    const { customer, items, customDesign, payment, deliveryZone, couponCode, customerNotes, courierInstructionsAck, termsAccepted, idempotencyKey } = body;

    if (!customer?.full_name || !customer?.phone || !customer?.full_address || !customer?.district || !customer?.area) {
      return new Response(JSON.stringify({ error: "Missing required customer delivery fields." }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    if (!Array.isArray(items) || items.length === 0) {
      return new Response(JSON.stringify({ error: "Cart items cannot be empty." }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const { data: settings } = await supabase
      .from("site_settings")
      .select("currency, delivery_charge_inside, delivery_charge_outside")
      .eq("setting_key", "default")
      .single();

    let subtotal = 0;
    let totalCustomizationFee = 0;
    const validatedItems = [];

    for (const item of items) {
      const { data: sizeRow, error: sizeErr } = await supabase
        .from("blanket_sizes")
        .select("id, product_id, label, dimensions, price, is_available, products(title, base_embroidery_fee, is_available)")
        .eq("id", item.blanketSizeId)
        .single();

      if (sizeErr || !sizeRow || !sizeRow.is_available) {
        return new Response(JSON.stringify({ error: `Selected blanket size is unavailable.` }), {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      const qty = Math.max(1, Math.min(20, Number(item.quantity) || 1));
      const unitPrice = Number(sizeRow.price);
      const productInfo = sizeRow.products as unknown as { title: string; base_embroidery_fee: number };
      const embroideryFee = item.includeEmbroidery ? Number(productInfo?.base_embroidery_fee || 0) : 0;
      const lineTotal = (unitPrice + embroideryFee) * qty;

      subtotal += unitPrice * qty;
      totalCustomizationFee += embroideryFee * qty;

      validatedItems.push({
        product_id: sizeRow.product_id,
        blanket_size_id: sizeRow.id,
        product_title: productInfo?.title || "Memory Blanket",
        size_label: sizeRow.label,
        dimensions: sizeRow.dimensions,
        quantity: qty,
        unit_price: unitPrice,
        customization_fee: embroideryFee,
        line_total: lineTotal,
      });
    }

    const deliveryCharge = deliveryZone === "outside"
      ? Number(settings?.delivery_charge_outside || 0)
      : Number(settings?.delivery_charge_inside || 0);

    let discountAmount = 0;
    let couponId = null;
    if (couponCode) {
      const { data: coupon } = await supabase
        .from("coupons")
        .select("*")
        .eq("code", String(couponCode).trim().toUpperCase())
        .eq("is_active", true)
        .maybeSingle();
      if (coupon && subtotal >= Number(coupon.min_order_amount)) {
        couponId = coupon.id;
        discountAmount = coupon.discount_type === "percentage"
          ? Math.round((subtotal * Number(coupon.discount_value)) / 100)
          : Number(coupon.discount_value);
      }
    }

    const totalAmount = Math.max(0, subtotal + totalCustomizationFee + deliveryCharge - discountAmount);
    const orderCode = generateNonSequentialOrderCode();

    const { data, error } = await supabase.rpc("create_guest_order_atomic", {
      p_order_code: orderCode,
      p_idempotency_key: idempotencyKey || null,
      p_customer: customer,
      p_items: validatedItems,
      p_custom_design: customDesign || null,
      p_payment: payment || null,
      p_subtotal: subtotal,
      p_customization_fee: totalCustomizationFee,
      p_delivery_charge: deliveryCharge,
      p_discount_amount: discountAmount,
      p_total_amount: totalAmount,
      p_currency: settings?.currency || "BDT",
      p_customer_notes: customerNotes || null,
      p_courier_instructions_ack: Boolean(courierInstructionsAck),
      p_terms_accepted: Boolean(termsAccepted),
      p_coupon_id: couponId,
    });

    if (error) {
      return new Response(JSON.stringify({ error: error.message }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    return new Response(JSON.stringify({ ...data, total_amount: totalAmount, currency: settings?.currency || "BDT" }), {
      status: 200,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (err) {
    return new Response(JSON.stringify({ error: (err as Error).message }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
