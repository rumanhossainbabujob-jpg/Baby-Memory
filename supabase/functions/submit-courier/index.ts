// Supabase Edge Function: submit-courier
// Allows verified guest customer (Order ID + matching phone) to submit their baby-clothes courier tracking number.

import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

function normalizePhone(phone: string): string {
  return phone.replace(/[^\d]/g, "").slice(-10);
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    );

    const { orderCode, phone, courierCompany, trackingNumber, clothesQty, notes } = await req.json();
    if (!orderCode || !phone || !courierCompany || !trackingNumber) {
      return new Response(JSON.stringify({ error: "Order ID, phone, courier company, and tracking number are required." }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const { data: order } = await supabase
      .from("orders")
      .select("id, status, customers(phone)")
      .eq("order_code", String(orderCode).trim().toUpperCase())
      .single();

    if (!order) {
      return new Response(JSON.stringify({ error: "Order not found." }), {
        status: 404,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const customerPhone = (order.customers as unknown as { phone: string }).phone;
    if (normalizePhone(customerPhone) !== normalizePhone(String(phone))) {
      return new Response(JSON.stringify({ error: "Phone number does not match this Order ID." }), {
        status: 403,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const now = new Date().toISOString();

    await supabase
      .from("fabric_submissions")
      .update({
        courier_company: courierCompany,
        tracking_number: trackingNumber,
        customer_declared_qty: Number(clothesQty) || 0,
        customer_notes: notes || null,
        dispatched_at: now,
        status: "Clothes Dispatched",
      })
      .eq("order_id", order.id);

    await supabase.from("courier_records").insert({
      order_id: order.id,
      direction: "customer_to_studio",
      courier_company: courierCompany,
      tracking_number: trackingNumber,
      dispatch_date: now,
      delivery_status: "Dispatched",
      notes: notes || null,
    });

    await supabase.from("orders").update({ status: "Clothes Dispatched" }).eq("id", order.id);
    await supabase.from("order_status_history").insert({
      order_id: order.id,
      status: "Clothes Dispatched",
      note: `Customer submitted ${courierCompany} tracking #${trackingNumber}. Studio receipt pending inspection.`,
    });

    return new Response(JSON.stringify({ ok: true }), {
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
