// Supabase Edge Function: submit-payment
// Allows verified guest customer (Order ID + matching phone) to submit manual payment details.
// Never auto-verifies payments; always sets status to 'Pending Verification'.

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

    const { orderCode, phone, paymentMethod, senderNumber, transactionId, proofPath } = await req.json();
    if (!orderCode || !phone || !paymentMethod) {
      return new Response(JSON.stringify({ error: "Order ID, phone, and payment method are required." }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const { data: order } = await supabase
      .from("orders")
      .select("id, total_amount, customers(phone)")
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
      return new Response(JSON.stringify({ error: "Verification failed." }), {
        status: 403,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    await supabase.from("payments").insert({
      order_id: order.id,
      payment_method: paymentMethod,
      sender_number: senderNumber || null,
      transaction_id: transactionId || null,
      amount: order.total_amount,
      proof_path: proofPath || null,
      status: "Pending Verification",
    });

    await supabase.from("orders").update({ payment_status: "Pending Verification" }).eq("id", order.id);

    return new Response(JSON.stringify({ ok: true, payment_status: "Pending Verification" }), {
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
