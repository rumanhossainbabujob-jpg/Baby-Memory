import nodemailer from 'nodemailer';

export interface EmailConfigRecord {
  is_enabled: boolean;
  smtp_host: string;
  smtp_port: number;
  smtp_secure: boolean;
  smtp_user: string;
  smtp_pass: string;
  from_name: string;
  from_email: string;
  reply_to_email: string;
  website_url: string;
}

export interface OrderEmailPayload {
  orderCode: string;
  createdAtIso?: string;
  currency: string;
  subtotal: number;
  customizationFee: number;
  deliveryCharge: number;
  discountAmount: number;
  totalAmount: number;
  paymentMethod: string;
  paymentStatus: string;
  codAdvancePercent?: number;
  codAdvanceAmount?: number;
  codRemainingAmount?: number;
  codAdvanceChannel?: string;
  customer: {
    full_name: string;
    phone: string;
    alt_phone?: string;
    email: string;
    full_address: string;
    district: string;
    area: string;
    postal_code?: string;
  };
  items: Array<{
    product_title: string;
    size_label: string;
    dimensions: string;
    quantity: number;
    unit_price: number;
    customization_fee: number;
    line_total: number;
  }>;
  customDesign?: {
    blanket_size_label?: string;
    baby_name?: string;
    baby_dob?: string;
    preferred_color?: string;
    design_preference?: string;
    special_message?: string;
    clothes_count?: number;
    clothes_types?: string;
    additional_instructions?: string;
  } | null;
  customerNotes?: string;
  studio: {
    brandName: string;
    tagline: string;
    courierRecipient: string;
    courierPhone: string;
    courierAddress: string;
    courierInstructions: string;
    supportEmail: string;
    whatsappNumber: string;
  };
  websiteBaseUrl: string;
}

function escapeHtml(value: unknown): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function sanitizeHttpUrl(rawUrl: string, fallback = 'https://babymemory.studio'): string {
  const trimmed = String(rawUrl || '').trim().replace(/\/+$/, '');
  if (!trimmed) return fallback;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.toString().replace(/\/+$/, '');
    }
  } catch {
    // Ignore invalid URL and return fallback
  }
  return fallback;
}

function formatAmount(amount: number, currency: string): string {
  const num = Number(amount || 0).toLocaleString('en-US', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  });
  return `${escapeHtml(currency || 'BDT')} ${num}`;
}

export function buildOrderConfirmationEmailHtml(data: OrderEmailPayload): {
  subject: string;
  html: string;
  text: string;
} {
  const baseUrl = sanitizeHttpUrl(data.websiteBaseUrl);
  const trackUrl = `${baseUrl}/track-order?orderId=${encodeURIComponent(data.orderCode)}&phone=${encodeURIComponent(data.customer.phone)}`;
  const brandName = escapeHtml(data.studio.brandName || 'Baby Memory');
  const tagline = escapeHtml(data.studio.tagline || 'Every Stitch Holds a Memory.');
  const orderDate = data.createdAtIso
    ? new Date(data.createdAtIso).toLocaleDateString('en-US', {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
      })
    : new Date().toLocaleDateString('en-US', {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
      });

  const itemRowsHtml = data.items
    .map(
      (item) => `
      <tr>
        <td style="padding:12px 10px;border-bottom:1px solid #F0DDE3;color:#3C3035;font-size:13px;vertical-align:top;">
          <strong style="display:block;font-size:14px;color:#3C3035;">${escapeHtml(item.product_title)}</strong>
          <span style="color:#8D7C83;font-size:12px;">Size: ${escapeHtml(item.size_label)} (${escapeHtml(item.dimensions)})</span>
          ${
            Number(item.customization_fee) > 0
              ? `<br/><span style="color:#C97891;font-size:11px;">+ Embroidery Customization (${formatAmount(item.customization_fee, data.currency)})</span>`
              : ''
          }
        </td>
        <td style="padding:12px 8px;border-bottom:1px solid #F0DDE3;color:#3C3035;font-size:13px;text-align:center;vertical-align:top;">
          ${Number(item.quantity)}
        </td>
        <td style="padding:12px 10px;border-bottom:1px solid #F0DDE3;color:#3C3035;font-size:13px;font-weight:600;text-align:right;vertical-align:top;white-space:nowrap;">
          ${formatAmount(item.line_total, data.currency)}
        </td>
      </tr>`
    )
    .join('');

  const custom = data.customDesign;
  const hasCustom =
    custom &&
    (custom.baby_name ||
      custom.baby_dob ||
      custom.preferred_color ||
      custom.design_preference ||
      custom.special_message ||
      custom.clothes_types ||
      (custom.clothes_count && custom.clothes_count > 0));

  const customBlockHtml = hasCustom
    ? `
    <div style="margin-top:22px;background:#FFF8FA;border:1px solid #F0DDE3;border-radius:14px;padding:18px;">
      <p style="margin:0 0 10px 0;font-size:12px;font-weight:700;letter-spacing:0.04em;text-transform:uppercase;color:#C97891;">
        Custom Blanket Details
      </p>
      <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="font-size:13px;color:#3C3035;line-height:1.6;">
        ${custom?.baby_name ? `<tr><td style="width:155px;color:#8D7C83;padding:2px 0;">Baby&apos;s Name:</td><td style="font-weight:600;">${escapeHtml(custom.baby_name)}</td></tr>` : ''}
        ${custom?.baby_dob ? `<tr><td style="color:#8D7C83;padding:2px 0;">Date of Birth:</td><td>${escapeHtml(custom.baby_dob)}</td></tr>` : ''}
        ${custom?.preferred_color ? `<tr><td style="color:#8D7C83;padding:2px 0;">Backing / Trim Tone:</td><td>${escapeHtml(custom.preferred_color)}</td></tr>` : ''}
        ${custom?.design_preference ? `<tr><td style="color:#8D7C83;padding:2px 0;">Layout Style:</td><td>${escapeHtml(custom.design_preference)}</td></tr>` : ''}
        ${custom?.special_message ? `<tr><td style="color:#8D7C83;padding:2px 0;">Embroidered Message:</td><td>&ldquo;${escapeHtml(custom.special_message)}&rdquo;</td></tr>` : ''}
        ${custom?.clothes_count ? `<tr><td style="color:#8D7C83;padding:2px 0;">Planned Clothes Qty:</td><td>${Number(custom.clothes_count)} pieces</td></tr>` : ''}
        ${custom?.clothes_types ? `<tr><td style="color:#8D7C83;padding:2px 0;">Clothes Description:</td><td>${escapeHtml(custom.clothes_types)}</td></tr>` : ''}
        ${custom?.additional_instructions ? `<tr><td style="color:#8D7C83;padding:2px 0;">Tailoring Notes:</td><td>${escapeHtml(custom.additional_instructions)}</td></tr>` : ''}
      </table>
    </div>`
    : '';

  const html = `<!doctype html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${brandName} Order Confirmation - ${escapeHtml(data.orderCode)}</title>
</head>
<body style="margin:0;padding:0;background-color:#FFF8FA;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#3C3035;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#FFF8FA;padding:28px 14px;">
    <tr>
      <td align="center">
        <table role="presentation" width="600" cellspacing="0" cellpadding="0" style="max-width:600px;width:100%;background-color:#FFFFFF;border:1px solid #F0DDE3;border-radius:20px;overflow:hidden;">
          <!-- Header -->
          <tr>
            <td style="background:linear-gradient(135deg,#F7DDE5 0%,#FFF8FA 100%);padding:30px 28px;text-align:center;border-bottom:1px solid #F0DDE3;">
              <p style="margin:0;font-family:Georgia,'Times New Roman',serif;font-size:30px;font-weight:700;color:#3C3035;letter-spacing:-0.01em;">
                ${brandName}
              </p>
              <p style="margin:6px 0 0 0;font-size:13px;color:#8D7C83;">
                ${tagline}
              </p>
            </td>
          </tr>

          <!-- Main Body -->
          <tr>
            <td style="padding:30px 28px;">
              <p style="margin:0 0 6px 0;font-size:12px;font-weight:700;letter-spacing:0.04em;text-transform:uppercase;color:#C97891;">
                Order Confirmed · Awaiting Baby Clothes
              </p>
              <h1 style="margin:0 0 12px 0;font-family:Georgia,'Times New Roman',serif;font-size:24px;font-weight:600;color:#3C3035;">
                Thank you, ${escapeHtml(data.customer.full_name)}!
              </h1>
              <p style="margin:0 0 22px 0;font-size:14px;line-height:1.65;color:#8D7C83;">
                We have received your memory blanket order. Keep your Order ID and phone number handy to track every step and submit your baby&apos;s clothes courier tracking number.
              </p>

              <!-- Order ID & Phone Highlight Card -->
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#FFF8FA;border:1px solid #E8A6B7;border-radius:14px;padding:18px;margin-bottom:22px;">
                <tr>
                  <td style="padding:4px 8px;width:50%;vertical-align:top;">
                    <span style="display:block;font-size:11px;color:#8D7C83;text-transform:uppercase;letter-spacing:0.04em;">Order ID</span>
                    <strong style="display:block;margin-top:4px;font-family:monospace;font-size:18px;color:#3C3035;">${escapeHtml(data.orderCode)}</strong>
                  </td>
                  <td style="padding:4px 8px;width:50%;vertical-align:top;">
                    <span style="display:block;font-size:11px;color:#8D7C83;text-transform:uppercase;letter-spacing:0.04em;">Phone Number</span>
                    <strong style="display:block;margin-top:4px;font-family:monospace;font-size:16px;color:#3C3035;">${escapeHtml(data.customer.phone)}</strong>
                  </td>
                </tr>
                <tr>
                  <td style="padding:10px 8px 4px 8px;vertical-align:top;">
                    <span style="display:block;font-size:11px;color:#8D7C83;">Order Date</span>
                    <span style="display:block;margin-top:2px;font-size:13px;font-weight:600;color:#3C3035;">${escapeHtml(orderDate)}</span>
                  </td>
                  <td style="padding:10px 8px 4px 8px;vertical-align:top;">
                    <span style="display:block;font-size:11px;color:#8D7C83;">Payment</span>
                    <span style="display:block;margin-top:2px;font-size:13px;font-weight:600;color:#3C3035;">${escapeHtml(data.paymentMethod)} (${escapeHtml(data.paymentStatus)})</span>
                  </td>
                </tr>
              </table>

              <!-- Track Order Now CTA -->
              <div style="text-align:center;margin:26px 0;">
                <a href="${escapeHtml(trackUrl)}"
                   style="display:inline-block;background-color:#3C3035;color:#FFFFFF;text-decoration:none;font-size:14px;font-weight:600;padding:14px 30px;border-radius:999px;">
                  Track Order Now
                </a>
                <p style="margin:10px 0 0 0;font-size:12px;color:#8D7C83;">
                  Our Website: <a href="${escapeHtml(baseUrl)}" style="color:#C97891;text-decoration:underline;">${escapeHtml(baseUrl)}</a>
                </p>
              </div>

              <!-- Full Order Items -->
              <p style="margin:24px 0 10px 0;font-size:13px;font-weight:700;color:#3C3035;text-transform:uppercase;letter-spacing:0.03em;">
                Full Order Summary
              </p>
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="border-top:1px solid #F0DDE3;border-collapse:collapse;">
                <thead>
                  <tr style="background-color:#FFF8FA;">
                    <th align="left" style="padding:10px;font-size:11px;color:#8D7C83;text-transform:uppercase;border-bottom:1px solid #F0DDE3;">Blanket</th>
                    <th align="center" style="padding:10px 8px;font-size:11px;color:#8D7C83;text-transform:uppercase;border-bottom:1px solid #F0DDE3;">Qty</th>
                    <th align="right" style="padding:10px;font-size:11px;color:#8D7C83;text-transform:uppercase;border-bottom:1px solid #F0DDE3;">Total</th>
                  </tr>
                </thead>
                <tbody>
                  ${itemRowsHtml}
                </tbody>
              </table>

              <!-- Totals -->
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin-top:14px;font-size:13px;color:#3C3035;">
                <tr>
                  <td style="padding:4px 10px;color:#8D7C83;">Blanket Subtotal</td>
                  <td align="right" style="padding:4px 10px;">${formatAmount(data.subtotal, data.currency)}</td>
                </tr>
                ${
                  data.customizationFee > 0
                    ? `<tr><td style="padding:4px 10px;color:#8D7C83;">Embroidery &amp; Custom</td><td align="right" style="padding:4px 10px;">${formatAmount(data.customizationFee, data.currency)}</td></tr>`
                    : ''
                }
                <tr>
                  <td style="padding:4px 10px;color:#8D7C83;">Delivery Charge</td>
                  <td align="right" style="padding:4px 10px;">${formatAmount(data.deliveryCharge, data.currency)}</td>
                </tr>
                ${
                  data.discountAmount > 0
                    ? `<tr><td style="padding:4px 10px;color:#C97891;">Discount</td><td align="right" style="padding:4px 10px;color:#C97891;">-${formatAmount(data.discountAmount, data.currency)}</td></tr>`
                    : ''
                }
                <tr>
                  <td style="padding:10px 10px 4px 10px;border-top:1px solid #F0DDE3;font-size:15px;font-weight:700;color:#3C3035;">Total Payable</td>
                  <td align="right" style="padding:10px 10px 4px 10px;border-top:1px solid #F0DDE3;font-size:16px;font-weight:700;color:#C97891;">${formatAmount(data.totalAmount, data.currency)}</td>
                </tr>
                ${
                  data.codAdvanceAmount && data.codAdvanceAmount > 0
                    ? `<tr>
                        <td style="padding:4px 10px;color:#5E4F56;">COD Advance (${Number(data.codAdvancePercent || 0)}% via ${escapeHtml(data.codAdvanceChannel || 'bKash/Nagad')})</td>
                        <td align="right" style="padding:4px 10px;font-weight:600;color:#3C3035;">${formatAmount(data.codAdvanceAmount, data.currency)}</td>
                      </tr>
                      <tr>
                        <td style="padding:4px 10px;color:#5E4F56;">Remaining Due on Delivery</td>
                        <td align="right" style="padding:4px 10px;font-weight:700;color:#C97891;">${formatAmount(Number(data.codRemainingAmount ?? Math.max(0, data.totalAmount - data.codAdvanceAmount)), data.currency)}</td>
                      </tr>`
                    : ''
                }
              </table>

              ${customBlockHtml}

              <!-- Delivery Details -->
              <div style="margin-top:20px;background:#FFFFFF;border:1px solid #F0DDE3;border-radius:14px;padding:18px;">
                <p style="margin:0 0 8px 0;font-size:12px;font-weight:700;letter-spacing:0.04em;text-transform:uppercase;color:#C97891;">
                  Customer &amp; Delivery Address
                </p>
                <p style="margin:0;font-size:13px;line-height:1.65;color:#3C3035;">
                  <strong>${escapeHtml(data.customer.full_name)}</strong><br/>
                  Phone: ${escapeHtml(data.customer.phone)}${data.customer.alt_phone ? ` · Alt: ${escapeHtml(data.customer.alt_phone)}` : ''}<br/>
                  Email: ${escapeHtml(data.customer.email)}<br/>
                  Address: ${escapeHtml(data.customer.full_address)}, ${escapeHtml(data.customer.area)}, ${escapeHtml(data.customer.district)}${data.customer.postal_code ? ` - ${escapeHtml(data.customer.postal_code)}` : ''}
                  ${data.customerNotes ? `<br/>Order Notes: ${escapeHtml(data.customerNotes)}` : ''}
                </p>
              </div>

              <!-- Next Step: Mail Your Baby Clothes -->
              <div style="margin-top:20px;background:#F7DDE5;border:1px solid #E8A6B7;border-radius:14px;padding:18px;">
                <p style="margin:0 0 6px 0;font-size:13px;font-weight:700;color:#3C3035;">
                  Next Step: Mail Your Baby&apos;s Clothes
                </p>
                <p style="margin:0 0 10px 0;font-size:13px;line-height:1.6;color:#3C3035;">
                  Please write your Order ID (<strong style="font-family:monospace;">${escapeHtml(data.orderCode)}</strong>) clearly on your parcel and courier your baby&apos;s outfits to:
                </p>
                <p style="margin:0;font-size:13px;line-height:1.6;color:#3C3035;background:#FFFFFF;padding:12px;border-radius:10px;border:1px solid #F0DDE3;">
                  <strong>${escapeHtml(data.studio.courierRecipient)}</strong><br/>
                  ${escapeHtml(data.studio.courierAddress)}<br/>
                  ${data.studio.courierPhone ? `Phone: ${escapeHtml(data.studio.courierPhone)}<br/>` : ''}
                  <span style="font-size:12px;color:#8D7C83;">${escapeHtml(data.studio.courierInstructions)}</span>
                </p>
              </div>
            </td>
          </tr>

          <!-- Footer -->
          <tr>
            <td style="background-color:#FFF8FA;border-top:1px solid #F0DDE3;padding:20px 28px;text-align:center;font-size:12px;color:#8D7C83;">
              <p style="margin:0 0 6px 0;font-weight:600;color:#3C3035;">${brandName} · ${tagline}</p>
              <p style="margin:0;">
                Website: <a href="${escapeHtml(baseUrl)}" style="color:#C97891;text-decoration:none;">${escapeHtml(baseUrl)}</a>
                ${data.studio.supportEmail ? ` · Email: <a href="mailto:${escapeHtml(data.studio.supportEmail)}" style="color:#C97891;text-decoration:none;">${escapeHtml(data.studio.supportEmail)}</a>` : ''}
                ${data.studio.whatsappNumber ? ` · WhatsApp: ${escapeHtml(data.studio.whatsappNumber)}` : ''}
              </p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;

  const text = [
    `${data.studio.brandName || 'Baby Memory'} — Order Confirmed`,
    `Order ID: ${data.orderCode}`,
    `Phone Number: ${data.customer.phone}`,
    `Total: ${data.currency} ${data.totalAmount}`,
    `Payment: ${data.paymentMethod} (${data.paymentStatus})`,
    ``,
    `Track Order Now: ${trackUrl}`,
    `Our Website: ${baseUrl}`,
    ``,
    `Items:`,
    ...data.items.map(
      (i) => `- ${i.product_title} (${i.size_label}) x${i.quantity} = ${data.currency} ${i.line_total}`
    ),
    ``,
    `Mail your baby clothes with Order ID (${data.orderCode}) to:`,
    `${data.studio.courierRecipient}`,
    `${data.studio.courierAddress}`,
    `${data.studio.courierPhone || ''}`,
  ].join('\n');

  return {
    subject: `${data.studio.brandName || 'Baby Memory'} — Order Confirmed (${data.orderCode})`,
    html,
    text,
  };
}

export async function sendOrderConfirmationEmail(
  config: EmailConfigRecord,
  payload: OrderEmailPayload
): Promise<{ sent: boolean; error?: string }> {
  const host = String(config.smtp_host || '').trim();
  const port = Number(config.smtp_port || 587);
  const user = String(config.smtp_user || '').trim();
  const pass = String(config.smtp_pass || '');
  const to = String(payload.customer.email || '').trim();

  if (!host || !user || !pass || !to) {
    return { sent: false, error: 'Missing SMTP credentials or recipient email.' };
  }

  const transporter = nodemailer.createTransport({
    host,
    port,
    secure: Boolean(config.smtp_secure) || port === 465,
    auth: {
      user,
      pass,
    },
  });

  const fromName = (config.from_name || payload.studio.brandName || 'Baby Memory').replace(/[\r\n"]/g, '');
  const fromEmail = String(config.from_email || user).trim();
  const replyTo = String(config.reply_to_email || fromEmail).trim();
  const rendered = buildOrderConfirmationEmailHtml(payload);

  await transporter.sendMail({
    from: `"${fromName}" <${fromEmail}>`,
    to,
    replyTo,
    subject: rendered.subject,
    html: rendered.html,
    text: rendered.text,
  });

  return { sent: true };
}
