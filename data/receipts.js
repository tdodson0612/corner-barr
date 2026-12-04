// data/receipts.js
//
// RECEIPTS / INVOICES
//
// Every order has a printable receipt page at
//   https://cornerbarr.com/receipt/<order id>?key=<secret key>
// The key is made from the order id and a server secret, so only someone
// who was given the link (the customer in their email or My Orders, or
// Ashley in Manage Shop) can open it. Nobody can guess another order's
// receipt.
//
// A receipt shows: seller name and address, receipt number, order date,
// payment method and status, PayPal reference, bill-to and ship-to,
// every item (with options, engraving and gift message), unit price,
// quantity and amount, items subtotal, discount, shipping, sales tax,
// total paid, and any refund.

const crypto = require("crypto");
const { supabaseAdmin } = require("./supabase");

const SITE_URL = "https://cornerbarr.com";

const SELLER = {
    name: "Corner Barr, LLC",
    street: "211 N Front St",
    cityLine: "Central Point, OR 97502",
    email: "Ashley@cornerbarr.com",
    website: "cornerbarr.com"
};

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function secret() {
    // The service role key is already a long private secret that only the
    // server has, so it's used (with a label) instead of adding a new one.
    return `corner-barr-receipts:${process.env.SUPABASE_SERVICE_ROLE_KEY || ""}`;
}

function receiptKey(orderId) {
    return crypto
        .createHmac("sha256", secret())
        .update(`receipt:${String(orderId).toLowerCase()}`)
        .digest("base64url")
        .slice(0, 32);
}

function receiptUrl(orderId) {
    return `${SITE_URL}/receipt/${encodeURIComponent(orderId)}?key=${receiptKey(orderId)}`;
}

// A short, readable receipt / order number, e.g. "CB-1A2B3C4D".
function receiptNumber(orderId) {
    return `CB-${String(orderId || "").replace(/-/g, "").slice(0, 8).toUpperCase()}`;
}

function keyMatches(orderId, given) {
    const expected = Buffer.from(receiptKey(orderId));
    const actual = Buffer.from(String(given || ""));
    return actual.length === expected.length && crypto.timingSafeEqual(actual, expected);
}

function escapeHtml(value) {
    return String(value ?? "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#39;");
}

function money(value) {
    return `$${(Math.round(Number(value || 0) * 100) / 100).toFixed(2)}`;
}

function orderDate(order) {
    return new Date(order.created_at).toLocaleString("en-US", {
        timeZone: "America/Los_Angeles",
        dateStyle: "long",
        timeStyle: "short"
    });
}

function cents(value) {
    return Math.round(Number(value || 0) * 100);
}

// All the numbers on a receipt, worked out the same way everywhere.
function receiptTotals(order) {

    const items = Array.isArray(order.items) ? order.items : [];
    const itemsCents = items.reduce((sum, item) => sum + cents(item.lineTotal), 0);
    const discountCents = cents(order.discount_amount);
    const shippingCents = cents(order.shipping_cost);
    // order.subtotal is what was paid for the items (after any discount).
    const paidCents = cents(order.subtotal) + shippingCents;
    const refundedCents = cents(order.refunded_amount);

    return {
        items: itemsCents / 100,
        discount: discountCents / 100,
        shipping: shippingCents / 100,
        tax: 0,
        total: paidCents / 100,
        refunded: refundedCents / 100,
        net: Math.max(0, paidCents - refundedCents) / 100
    };

}

function paymentStatus(order, totals) {
    if (order.shipping_status === "canceled" && totals.refunded <= 0) return "Canceled";
    if (totals.refunded > 0 && totals.refunded >= totals.total) return "Refunded";
    if (totals.refunded > 0) return "Partially refunded";
    return "Paid";
}

function itemDetailLines(item) {
    const extras = [];
    if (item.engraving) extras.push(`Engraving: "${escapeHtml(item.engraving)}"`);
    if (item.engravingStyle) extras.push(`Style: ${escapeHtml(item.engravingStyle)}`);
    if (item.engravingPhotoPath) extras.push("Photo engraving included");
    if (item.giftMessage) extras.push(`Gift message: "${escapeHtml(item.giftMessage)}"`);
    return extras;
}

function renderReceiptPage(order) {

    const t = receiptTotals(order);
    const status = paymentStatus(order, t);
    const isPickup = order.fulfillment === "pickup";
    const number = receiptNumber(order.id);
    const isSubscription = Boolean(order.subscription_id);

    const rows = (Array.isArray(order.items) ? order.items : []).map(item => {
        const qty = Number(item.quantity || 1);
        const unit = item.unitPrice !== undefined ? Number(item.unitPrice) : Number(item.lineTotal || 0) / qty;
        const extras = itemDetailLines(item);
        return `
            <tr>
                <td>${escapeHtml(item.name)}${extras.length ? `<div class="sub">${extras.join("<br>")}</div>` : ""}</td>
                <td class="num">${escapeHtml(qty)}</td>
                <td class="num">${money(unit)}</td>
                <td class="num">${money(item.lineTotal)}</td>
            </tr>
        `;
    }).join("");

    const shipTo = isPickup
        ? `<strong>Local pickup</strong><br>No shipping. Pickup details are emailed when the order is ready.`
        : [
            order.customer_name,
            order.customer_address1,
            order.customer_address2,
            [order.customer_city, order.customer_state, order.customer_zip].filter(Boolean).join(", ")
        ].filter(Boolean).map(escapeHtml).join("<br>") || "—";

    const billTo = [
        order.customer_name,
        order.customer_email,
        order.customer_phone
    ].filter(Boolean).map(escapeHtml).join("<br>") || "—";

    const totalsRows = `
        <tr><td>Items subtotal</td><td class="num">${money(t.items)}</td></tr>
        ${t.discount > 0 ? `<tr><td>Discount${order.discount_code ? ` (${escapeHtml(order.discount_code)})` : ""}</td><td class="num">-${money(t.discount)}</td></tr>` : ""}
        <tr><td>${isPickup ? "Local pickup" : `Shipping${order.shipping_method_name ? ` (${escapeHtml(order.shipping_method_name)})` : ""}`}</td><td class="num">${isPickup ? "Free" : money(t.shipping)}</td></tr>
        <tr><td>Sales tax</td><td class="num">${money(t.tax)}</td></tr>
        <tr class="grand"><td>Total paid</td><td class="num">${money(t.total)}</td></tr>
        ${t.refunded > 0 ? `<tr><td>Refunded</td><td class="num">-${money(t.refunded)}</td></tr><tr class="grand"><td>Net paid</td><td class="num">${money(t.net)}</td></tr>` : ""}
    `;

    return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex, nofollow">
<title>Receipt ${escapeHtml(number)} | Corner Barr</title>
<style>
    * { box-sizing: border-box; }
    body { margin: 0; background: #f3efe7; color: #1f1b14; font: 15px/1.5 Georgia, "Times New Roman", serif; }
    .page { max-width: 760px; margin: 30px auto; padding: 44px 48px; background: #fff; box-shadow: 0 8px 30px rgba(0,0,0,.08); }
    .top { display: flex; justify-content: space-between; gap: 24px; flex-wrap: wrap; border-bottom: 2px solid #26382d; padding-bottom: 18px; }
    .brand { font-size: 28px; letter-spacing: 3px; font-weight: bold; }
    .muted { color: #6b6357; font-size: 13px; }
    .doc { text-align: right; }
    .doc h1 { margin: 0; font-size: 22px; letter-spacing: 2px; }
    .badge { display: inline-block; margin-top: 6px; padding: 3px 10px; border: 2px solid #26382d; color: #26382d; font: bold 12px/1.4 Arial, sans-serif; letter-spacing: 2px; text-transform: uppercase; }
    .badge.refund { border-color: #a3392b; color: #a3392b; }
    .grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 20px; margin: 24px 0; }
    .grid h3 { margin: 0 0 6px; font: bold 11px/1.4 Arial, sans-serif; letter-spacing: 1.5px; text-transform: uppercase; color: #6b6357; }
    table { width: 100%; border-collapse: collapse; }
    .items th { text-align: left; font: bold 11px/1.4 Arial, sans-serif; letter-spacing: 1.5px; text-transform: uppercase; color: #6b6357; border-bottom: 1px solid #d8d0c2; padding: 8px 6px; }
    .items td { border-bottom: 1px solid #eee6d8; padding: 10px 6px; vertical-align: top; }
    .num { text-align: right; white-space: nowrap; }
    .items th.num { text-align: right; }
    .sub { color: #6b6357; font-size: 13px; margin-top: 3px; }
    .totals { width: 320px; margin: 18px 0 0 auto; }
    .totals td { padding: 5px 6px; }
    .totals .grand td { border-top: 2px solid #26382d; font-weight: bold; font-size: 17px; padding-top: 9px; }
    .foot { margin-top: 34px; border-top: 1px solid #d8d0c2; padding-top: 16px; }
    .actions { max-width: 760px; margin: 0 auto 40px; text-align: center; }
    button { padding: 12px 26px; border: 0; background: #26382d; color: #fff; font: bold 12px Arial, sans-serif; letter-spacing: 2px; text-transform: uppercase; cursor: pointer; }
    @media (max-width: 640px) {
        .page { margin: 0; padding: 26px 18px; box-shadow: none; }
        .grid { grid-template-columns: 1fr; }
        .doc { text-align: left; }
        .totals { width: 100%; }
    }
    @media print {
        body { background: #fff; }
        .page { margin: 0; box-shadow: none; padding: 0; max-width: none; }
        .actions { display: none; }
    }
</style>
</head>
<body>
<div class="page">
    <div class="top">
        <div>
            <div class="brand">CORNER BARR</div>
            <div class="muted">Custom Made Gifts · Southern Oregon</div>
            <div style="margin-top:10px;">
                ${escapeHtml(SELLER.name)}<br>
                ${escapeHtml(SELLER.street)}<br>
                ${escapeHtml(SELLER.cityLine)}<br>
                ${escapeHtml(SELLER.email)} · ${escapeHtml(SELLER.website)}
            </div>
        </div>
        <div class="doc">
            <h1>RECEIPT / INVOICE</h1>
            <div style="margin-top:6px;">
                <strong>Receipt #:</strong> ${escapeHtml(number)}<br>
                <strong>Order date:</strong> ${escapeHtml(orderDate(order))}
            </div>
            <span class="badge ${status === "Paid" ? "" : "refund"}">${escapeHtml(status)}</span>
        </div>
    </div>

    <div class="grid">
        <div>
            <h3>Bill to</h3>
            ${billTo}
        </div>
        <div>
            <h3>${isPickup ? "Delivery" : "Ship to"}</h3>
            ${shipTo}
        </div>
        <div>
            <h3>Payment</h3>
            Paid with PayPal${isSubscription ? " (subscription)" : ""}<br>
            <span class="muted">PayPal reference:<br>${escapeHtml(order.paypal_order_id || order.subscription_payment_id || "—")}</span>
        </div>
    </div>

    <table class="items">
        <thead>
            <tr><th>Item</th><th class="num">Qty</th><th class="num">Price</th><th class="num">Amount</th></tr>
        </thead>
        <tbody>${rows}</tbody>
    </table>

    <table class="totals"><tbody>${totalsRows}</tbody></table>

    <div class="foot muted">
        Thank you for supporting a small, handmade Southern Oregon business!<br>
        Questions about this order? Email ${escapeHtml(SELLER.email)} and mention receipt ${escapeHtml(number)}.<br>
        All amounts in US dollars.
    </div>
</div>
<div class="actions">
    <button type="button" onclick="window.print()">Print or save as PDF</button>
</div>
</body>
</html>`;

}

function notFoundPage() {
    return `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex"><title>Receipt not found | Corner Barr</title></head>
<body style="font:16px/1.5 Georgia,serif;background:#f3efe7;color:#1f1b14;text-align:center;padding:60px 20px;">
<h1 style="letter-spacing:3px;">CORNER BARR</h1>
<p>Sorry, we couldn't find that receipt. Please use the link in your order email, or email ${SELLER.email} for help.</p>
<p><a href="${SITE_URL}" style="color:#26382d;">Back to cornerbarr.com</a></p>
</body></html>`;
}

function registerReceiptRoutes(app) {

    app.get("/receipt/:id", async (req, res) => {

        res.set("Cache-Control", "private, no-store");
        res.set("X-Robots-Tag", "noindex, nofollow");
        res.set("Referrer-Policy", "no-referrer");

        const id = String(req.params.id || "");

        if (!UUID_PATTERN.test(id) || !keyMatches(id, req.query.key)) {
            return res.status(404).type("html").send(notFoundPage());
        }

        const { data: order, error } = await supabaseAdmin
            .from("orders")
            .select("*")
            .eq("id", id)
            .maybeSingle();

        if (error) {
            console.error("Receipt lookup failed:", error);
            return res.status(502).type("html").send(notFoundPage());
        }

        if (!order) {
            return res.status(404).type("html").send(notFoundPage());
        }

        res.type("html").send(renderReceiptPage(order));

    });

}

module.exports = { registerReceiptRoutes, receiptUrl, receiptNumber, receiptTotals, renderReceiptPage, keyMatches, receiptKey, SELLER };
