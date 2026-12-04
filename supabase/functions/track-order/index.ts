// Supabase Edge Function: track-order
// Requires BOTH Order ID and matching customer phone number; returns strictly limited non-sensitive tracking data.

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

    const { orderCode, phone } = await req.json();
    if (!orderCode || !phone) {
      return new Response(JSON.stringify({ error: "Both Order ID and phone number are required." }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const { data: order, error } = await supabase
      .from("orders")
      .select(`
        id, order_code, status, payment_status, total_amount, currency, created_at, updated_at,
        customers(full_name, phone, district),
        order_items(product_title, size_label, dimensions, quantity),
        fabric_submissions(status, courier_company, tracking_number, dispatched_at, received_at),
        courier_records(direction, courier_company, tracking_number, delivery_status, dispatch_date),
        order_status_history(status, note, created_at)
      `)
      .eq("order_code", String(orderCode).trim().toUpperCase())
      .single();

    if (error || !order) {
      return new Response(JSON.stringify({ error: "No matching order found." }), {
        status: 404,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const customer = order.customers as unknown as { full_name: string; phone: string; district: string };
    if (normalizePhone(customer.phone) !== normalizePhone(String(phone))) {
      return new Response(JSON.stringify({ error: "Order ID and phone number do not match." }), {
        status: 403,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    return new Response(JSON.stringify({
      order_code: order.order_code,
      status: order.status,
      payment_status: order.payment_status,
      total_amount: order.total_amount,
      currency: order.currency,
      created_at: order.created_at,
      customer_first_name: customer.full_name.split(" ")[0],
      district: customer.district,
      items: order.order_items,
      fabric_submission: order.fabric_submissions,
      courier_records: order.courier_records,
      timeline: order.order_status_history,
    }), {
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
