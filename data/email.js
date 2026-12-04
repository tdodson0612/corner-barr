// data/email.js
//
// Order emails, sent through Resend (resend.com). Turned OFF until
// RESEND_API_KEY is set on Render, so this file is harmless until then.
//
//   - Ashley gets an email for every new order.
//   - Customers (including guests) get an order confirmation, and a
//     "your order shipped" email with a tracking link.
//
// An email problem never stops an order or a save: every send is
// wrapped so failures are only logged.

const RESEND_API_KEY = process.env.RESEND_API_KEY || null;
const EMAIL_FROM = process.env.EMAIL_FROM || "Corner Barr <orders@cornerbarr.com>";
const OWNER_EMAIL = process.env.OWNER_EMAIL || "Ashley@cornerbarr.com";
const SITE_URL = "https://cornerbarr.com";

function escapeHtml(value) {
    return String(value ?? "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#39;");
}

function money(value) {
    return `$${Number(value || 0).toFixed(2)}`;
}

function looksLikeEmail(value) {
    return typeof value === "string" && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim());
}

function trackingUrl(carrier, trackingNumber) {

    if (!carrier || !trackingNumber) {
        return null;
    }

    const c = String(carrier).toLowerCase();
    const t = encodeURIComponent(String(trackingNumber).trim());

    if (c.includes("usps")) return `https://tools.usps.com/go/TrackConfirmAction?tLabels=${t}`;
    if (c.includes("ups")) return `https://www.ups.com/track?tracknum=${t}`;
    if (c.includes("fedex")) return `https://www.fedex.com/fedextrack/?trknbr=${t}`;

    return null;

}

function itemsHtml(order) {

    return (order.items || []).map(item => {

        const extras = [];

        if (item.engraving) extras.push(`Engraving: "${escapeHtml(item.engraving)}"`);
        if (item.engravingStyle) extras.push(`Style: ${escapeHtml(item.engravingStyle)}`);
        if (item.engravingPhotoPath) extras.push("Photo engraving included");
        if (item.giftMessage) extras.push(`Gift message: "${escapeHtml(item.giftMessage)}"`);

        return `
            <tr>
                <td style="padding:6px 0;">
                    ${escapeHtml(item.quantity)}× ${escapeHtml(item.name)}
                    ${extras.length ? `<br><span style="color:#666;font-size:13px;">${extras.join("<br>")}</span>` : ""}
                </td>
                <td style="padding:6px 0;text-align:right;vertical-align:top;">${money(item.lineTotal)}</td>
            </tr>
        `;

    }).join("");

}

function totalsHtml(order) {

    const shipping = Number(order.shipping_cost || 0);
    const total = Number(order.subtotal || 0) + shipping;
    const discount = Number(order.discount_amount || 0);

    // With a discount code: the items' regular total, then the discount.
    // (order.subtotal is what was paid for the items, after the discount.)
    const itemsRows = discount > 0
        ? `
        <tr><td style="padding-top:10px;border-top:1px solid #ddd;">Items</td><td style="padding-top:10px;border-top:1px solid #ddd;text-align:right;">${money(Number(order.subtotal || 0) + discount)}</td></tr>
        <tr><td>Discount${order.discount_code ? ` (${escapeHtml(order.discount_code)})` : ""}</td><td style="text-align:right;">-${money(discount)}</td></tr>`
        : `
        <tr><td style="padding-top:10px;border-top:1px solid #ddd;">Subtotal</td><td style="padding-top:10px;border-top:1px solid #ddd;text-align:right;">${money(order.subtotal)}</td></tr>`;

    return `${itemsRows}
        ${order.fulfillment === "pickup"
            ? `<tr><td>Local pickup</td><td style="text-align:right;">Free</td></tr>`
            : `<tr><td>Shipping${order.shipping_method_name ? ` (${escapeHtml(order.shipping_method_name)})` : ""}</td><td style="text-align:right;">${money(shipping)}</td></tr>`}
        <tr><td><strong>Total</strong></td><td style="text-align:right;"><strong>${money(total)}</strong></td></tr>
    `;

}

function addressHtml(order) {

    const lines = [
        order.customer_name,
        order.customer_address1,
        order.customer_address2,
        [order.customer_city, order.customer_state, order.customer_zip].filter(Boolean).join(", ")
    ].filter(Boolean);

    return lines.map(escapeHtml).join("<br>");

}

const { getPickupSettings } = require("./pickup");
const { receiptUrl, receiptNumber, SELLER } = require("./receipts");

// Receipt details at the top of order emails: number, date, payment, and
// a button to the printable receipt / invoice.
function receiptSummaryHtml(order) {

    const when = order.created_at
        ? new Date(order.created_at).toLocaleString("en-US", { timeZone: "America/Los_Angeles", dateStyle: "long", timeStyle: "short" })
        : "";

    return `
        <p style="margin:0 0 14px;padding:12px 14px;background:#f3efe7;font-size:14px;line-height:1.6;">
            <strong>Receipt #:</strong> ${escapeHtml(receiptNumber(order.id))}<br>
            ${when ? `<strong>Order date:</strong> ${escapeHtml(when)}<br>` : ""}
            <strong>Payment:</strong> Paid with PayPal${order.paypal_order_id ? ` (reference ${escapeHtml(order.paypal_order_id)})` : ""}
        </p>
    `;

}

function receiptButtonHtml(order) {
    return `
        <p style="margin-top:22px;"><a href="${escapeHtml(receiptUrl(order.id))}" style="background:#2f4a36;color:#fff;padding:10px 18px;text-decoration:none;display:inline-block;">View or print your receipt</a></p>
        <p style="color:#666;font-size:12px;">${escapeHtml(SELLER.name)} · ${escapeHtml(SELLER.street)}, ${escapeHtml(SELLER.cityLine)}</p>
    `;
}

// The pickup address is private (never on the website). It's only sent in
// the "ready for pickup" email.
function pickupAddressHtml(settings) {

    if (!settings || !String(settings.address || "").trim()) {
        return `<p>Please reply to this email and we'll send you the pickup details.</p>`;
    }

    const lines = String(settings.address).trim().split(/\r?\n/).map(escapeHtml).join("<br>");
    const instructions = String(settings.instructions || "").trim();

    return `
        <p><strong>Pickup address</strong><br>${lines}</p>
        ${instructions ? `<p>${escapeHtml(instructions).replace(/\r?\n/g, "<br>")}</p>` : ""}
    `;

}

function isPickup(order) {
    return order && order.fulfillment === "pickup";
}

function layout(title, bodyHtml) {

    return `
        <div style="font-family:Georgia,serif;max-width:560px;margin:0 auto;color:#222;">
            <h1 style="font-size:22px;letter-spacing:2px;margin-bottom:4px;">CORNER BARR</h1>
            <p style="margin-top:0;color:#666;font-size:13px;">Custom Made Gifts · Southern Oregon</p>
            <h2 style="font-size:18px;">${escapeHtml(title)}</h2>
            ${bodyHtml}
            <p style="color:#666;font-size:13px;margin-top:30px;">
                Questions? Just reply to this email.<br>
                <a href="${SITE_URL}" style="color:#2f4a36;">cornerbarr.com</a>
            </p>
        </div>
    `;

}

async function sendEmail({ to, subject, html }) {

    if (!RESEND_API_KEY) {
        return; // Email not set up yet.
    }

    if (!looksLikeEmail(to)) {
        return;
    }

    try {

        const response = await fetch("https://api.resend.com/emails", {
            method: "POST",
            headers: {
                Authorization: `Bearer ${RESEND_API_KEY}`,
                "Content-Type": "application/json"
            },
            body: JSON.stringify({
                from: EMAIL_FROM,
                to: [to.trim()],
                reply_to: OWNER_EMAIL,
                subject,
                html
            }),
            signal: AbortSignal.timeout(10000)
        });

        if (!response.ok) {
            const text = await response.text();
            console.error(`Email "${subject}" to ${to} failed:`, response.status, text);
        }

    } catch (err) {
        console.error(`Email "${subject}" to ${to} failed:`, err);
    }

}

async function emailOwnerNewOrder(order) {

    const html = layout(`New order from ${order.customer_name || order.customer_email || "a customer"}`, `
        ${receiptSummaryHtml(order)}
        <table style="width:100%;border-collapse:collapse;font-size:15px;">${itemsHtml(order)}${totalsHtml(order)}</table>
        ${isPickup(order)
            ? `<h3 style="font-size:15px;margin-top:20px;">LOCAL PICKUP</h3>
               <p>The customer will pick this up at the shop (no shipping). When it's ready, set the order to "Ready for pickup" in Manage Shop → Orders and they'll get an email.</p>
               <p>${escapeHtml(order.customer_name || "")}</p>`
            : `<h3 style="font-size:15px;margin-top:20px;">Ship to</h3>
               <p>${addressHtml(order)}</p>`}
        ${order.customer_phone ? `<p>Phone: ${escapeHtml(order.customer_phone)}</p>` : ""}
        ${order.customer_email ? `<p>Email: ${escapeHtml(order.customer_email)}</p>` : ""}
        ${order.customer_notes ? `<p>Notes: ${escapeHtml(order.customer_notes)}</p>` : ""}
        <p>Open <strong>Manage Shop → Orders</strong> on the website to see the order and any engraving photos.</p>
        <p><a href="${escapeHtml(receiptUrl(order.id))}" style="color:#2f4a36;">Customer's receipt (printable)</a></p>
    `);

    await sendEmail({
        to: OWNER_EMAIL,
        subject: `New ${isPickup(order) ? "PICKUP " : ""}order: ${money(Number(order.subtotal || 0) + Number(order.shipping_cost || 0))} from ${order.customer_name || "a customer"}`,
        html
    });

}

async function emailCustomerOrderReceived(order) {

    const html = isPickup(order)
        ? layout("Thanks for your order!", `
        <p>Hi ${escapeHtml(order.customer_name || "there")}, we've received your order and we're getting it ready. You chose local pickup: we'll email you the pickup address and instructions as soon as your order is ready.</p>
        ${receiptSummaryHtml(order)}
        <table style="width:100%;border-collapse:collapse;font-size:15px;">${itemsHtml(order)}${totalsHtml(order)}</table>
        ${receiptButtonHtml(order)}
    `)
        : layout("Thanks for your order!", `
        <p>Hi ${escapeHtml(order.customer_name || "there")}, we've received your order and we're getting it ready. We'll email you again when it ships.</p>
        ${receiptSummaryHtml(order)}
        <table style="width:100%;border-collapse:collapse;font-size:15px;">${itemsHtml(order)}${totalsHtml(order)}</table>
        <h3 style="font-size:15px;margin-top:20px;">Shipping to</h3>
        <p>${addressHtml(order)}</p>
        ${receiptButtonHtml(order)}
    `);

    await sendEmail({ to: order.customer_email, subject: `Your Corner Barr order is confirmed (receipt ${receiptNumber(order.id)})`, html });

}

async function emailCustomerShipped(order) {

    // Pickup orders: "shipped" means "ready for pickup".
    if (isPickup(order)) {

        const settings = await getPickupSettings();

        const pickupHtml = layout("Your order is ready for pickup!", `
            <p>Hi ${escapeHtml(order.customer_name || "there")}, good news: your Corner Barr order is ready to pick up.</p>
            ${pickupAddressHtml(settings)}
            <p style="font-size:14px;"><strong>Receipt #:</strong> ${escapeHtml(receiptNumber(order.id))}</p>
            <table style="width:100%;border-collapse:collapse;font-size:15px;">${itemsHtml(order)}</table>
            ${receiptButtonHtml(order)}
        `);

        await sendEmail({ to: order.customer_email, subject: "Your Corner Barr order is ready for pickup", html: pickupHtml });
        return;

    }

    const link = trackingUrl(order.carrier, order.tracking_number);

    const trackingHtml = order.tracking_number
        ? `<p>${escapeHtml(order.carrier || "Tracking")} number: <strong>${escapeHtml(order.tracking_number)}</strong></p>
           ${link ? `<p><a href="${escapeHtml(link)}" style="background:#2f4a36;color:#fff;padding:10px 18px;text-decoration:none;display:inline-block;">Track your package</a></p>` : ""}`
        : "";

    const html = layout("Your order is on its way!", `
        <p>Hi ${escapeHtml(order.customer_name || "there")}, good news: your Corner Barr order has shipped.</p>
        ${trackingHtml}
        <p style="font-size:14px;"><strong>Receipt #:</strong> ${escapeHtml(receiptNumber(order.id))}</p>
        <table style="width:100%;border-collapse:collapse;font-size:15px;">${itemsHtml(order)}</table>
        ${receiptButtonHtml(order)}
    `);

    await sendEmail({ to: order.customer_email, subject: "Your Corner Barr order has shipped", html });

}

// Ashley: a new website account (from data/signupAlerts.js).
async function emailOwnerNewSignup({ email, firstName, lastName, createdAt, wantsMarketing }) {

    const fullName = [firstName, lastName].filter(Boolean).join(" ");

    const when = createdAt
        ? new Date(createdAt).toLocaleString("en-US", { timeZone: "America/Los_Angeles", dateStyle: "medium", timeStyle: "short" })
        : "";

    const html = layout("New website account", `
        <p>Someone just created an account on cornerbarr.com.</p>
        <p><strong>Name:</strong> ${fullName ? escapeHtml(fullName) : "(not given)"}<br>
           <strong>Email:</strong> ${escapeHtml(email)}<br>
           ${when ? `<strong>Signed up:</strong> ${escapeHtml(when)}<br>` : ""}
           <strong>Wants deals and news emails:</strong> ${wantsMarketing ? "YES" : "NO"}</p>
        ${wantsMarketing
            ? `<p style="padding:12px;background:#e9f2ea;border-left:4px solid #26382d;"><strong>OK to add to Mailchimp.</strong> They checked "Email me about new items, sales and discount codes" when they signed up.</p>`
            : `<p style="padding:12px;background:#f6ece4;border-left:4px solid #a3392b;"><strong>Please DON'T add this one to Mailchimp.</strong> They didn't check the box to get emails. (Mailchimp can suspend accounts that email people who didn't sign up for emails.)</p>`}
    `);

    await sendEmail({
        to: OWNER_EMAIL,
        subject: `New account: ${fullName ? `${fullName} (${email})` : email}${wantsMarketing ? " (wants emails, add to Mailchimp)" : ""}`,
        html
    });

}

module.exports = { emailOwnerNewOrder, emailCustomerOrderReceived, emailCustomerShipped, emailOwnerNewSignup };
