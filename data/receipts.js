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

// Gift card purchases have their own receipt (a different key, so an order
// receipt link can never open a gift card receipt or the other way round).
function giftReceiptKey(cardId) {
    return crypto
        .createHmac("sha256", secret())
        .update(`gift-receipt:${String(cardId).toLowerCase()}`)
        .digest("base64url")
        .slice(0, 32);
}

function giftReceiptUrl(cardId) {
    return `${SITE_URL}/gift-receipt/${encodeURIComponent(cardId)}?key=${giftReceiptKey(cardId)}`;
}

function giftKeyMatches(cardId, given) {
    const expected = Buffer.from(giftReceiptKey(cardId));
    const actual = Buffer.from(String(given || ""));
    return actual.length === expected.length && crypto.timingSafeEqual(actual, expected);
}

// "GIFT-ABCD-EF12" -> "GIFT-••••-EF12"
function maskCode(code) {
    const text = String(code || "");
    return text.length >= 4 ? `GIFT-••••-${text.slice(-4)}` : "";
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
    // Part of it may have been paid with a gift card. Refunds can go back
    // to PayPal (refunded_amount) and/or onto the gift card (gift_card_refunded).
    const giftCents = Math.min(cents(order.gift_card_amount), paidCents);
    const refundedCents = cents(order.refunded_amount) + cents(order.gift_card_refunded);

    return {
        items: itemsCents / 100,
        discount: discountCents / 100,
        shipping: shippingCents / 100,
        tax: 0,
        total: paidCents / 100,
        giftCard: giftCents / 100,
        paypalPaid: (paidCents - giftCents) / 100,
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
        ${t.giftCard > 0 ? `<tr><td>Paid with gift card${order.gift_card_code ? ` (${escapeHtml(maskCode(order.gift_card_code))})` : ""}</td><td class="num">${money(t.giftCard)}</td></tr>${t.paypalPaid > 0 ? `<tr><td>Paid with PayPal</td><td class="num">${money(t.paypalPaid)}</td></tr>` : ""}` : ""}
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
            ${t.giftCard > 0
                ? (t.paypalPaid > 0 ? "Paid with gift card + PayPal" : "Paid with gift card")
                : `Paid with PayPal${isSubscription ? " (subscription)" : ""}`}<br>
            ${t.giftCard > 0 && order.gift_card_code ? `<span class="muted">Gift card: ${escapeHtml(maskCode(order.gift_card_code))}</span><br>` : ""}
            ${order.paypal_order_id || order.subscription_payment_id || !(t.giftCard > 0)
                ? `<span class="muted">PayPal reference:<br>${escapeHtml(order.paypal_order_id || order.subscription_payment_id || "—")}</span>`
                : ""}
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

function giftDate(value) {
    return new Date(value).toLocaleString("en-US", {
        timeZone: "America/Los_Angeles",
        dateStyle: "long",
        timeStyle: "short"
    });
}

function renderGiftReceiptPage(card) {

    const number = `GC-${String(card.id || "").replace(/-/g, "").slice(0, 8).toUpperCase()}`;
    const bonus = Number(card.bonus_amount || 0);
    const deliveredTo = card.send_to === "recipient"
        ? `${escapeHtml(card.recipient_name || "")}<br>${escapeHtml(card.recipient_email || "")}`
        : `${escapeHtml(card.buyer_name || "")} (the buyer)<br>${escapeHtml(card.buyer_email || "")}`;

    const sendLine = card.sent_at
        ? `Emailed ${escapeHtml(giftDate(card.sent_at))}`
        : (card.send_on ? `Scheduled for ${escapeHtml(card.send_on)} (about 8am Pacific)` : "Being sent");

    return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex, nofollow">
<title>Gift card receipt ${escapeHtml(number)} | Corner Barr</title>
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
                <strong>Date:</strong> ${escapeHtml(giftDate(card.created_at))}
            </div>
            <span class="badge">Paid</span>
        </div>
    </div>

    <div class="grid">
        <div>
            <h3>Bill to</h3>
            ${escapeHtml(card.buyer_name || "")}<br>${escapeHtml(card.buyer_email || "")}
        </div>
        <div>
            <h3>Delivered by email to</h3>
            ${deliveredTo}<br>
            <span class="muted">${sendLine}</span>
        </div>
        <div>
            <h3>Payment</h3>
            Paid with PayPal<br>
            <span class="muted">PayPal reference:<br>${escapeHtml(card.paypal_order_id || "—")}</span>
        </div>
    </div>

    <table class="items">
        <thead>
            <tr><th>Item</th><th class="num">Qty</th><th class="num">Price</th><th class="num">Amount</th></tr>
        </thead>
        <tbody>
            <tr>
                <td>Corner Barr digital gift card<div class="sub">Card ${escapeHtml(maskCode(card.code))}${bonus > 0 ? ` · includes a free ${money(bonus)} bonus (card value ${money(card.initial_balance)})` : ""}</div></td>
                <td class="num">1</td>
                <td class="num">${money(card.amount_paid)}</td>
                <td class="num">${money(card.amount_paid)}</td>
            </tr>
        </tbody>
    </table>

    <table class="totals"><tbody>
        <tr><td>Subtotal</td><td class="num">${money(card.amount_paid)}</td></tr>
        <tr><td>Sales tax</td><td class="num">${money(0)}</td></tr>
        <tr class="grand"><td>Total paid</td><td class="num">${money(card.amount_paid)}</td></tr>
        ${bonus > 0 ? `<tr><td>Gift card value</td><td class="num">${money(card.initial_balance)}</td></tr>` : ""}
    </tbody></table>

    <div class="foot muted">
        Thank you for supporting a small, handmade Southern Oregon business!<br>
        Gift cards never expire and have no fees. Gift card sales are final.<br>
        Questions? Email ${escapeHtml(SELLER.email)} and mention receipt ${escapeHtml(number)}.<br>
        All amounts in US dollars.
    </div>
</div>
<div class="actions">
    <button type="button" onclick="window.print()">Print or save as PDF</button>
</div>
</body>
</html>`;

}

function registerGiftReceiptRoute(app) {

    app.get("/gift-receipt/:id", async (req, res) => {

        res.set("Cache-Control", "private, no-store");
        res.set("X-Robots-Tag", "noindex, nofollow");
        res.set("Referrer-Policy", "no-referrer");

        const id = String(req.params.id || "");

        if (!UUID_PATTERN.test(id) || !giftKeyMatches(id, req.query.key)) {
            return res.status(404).type("html").send(notFoundPage());
        }

        const { data: card, error } = await supabaseAdmin
            .from("gift_cards")
            .select("id, code, amount_paid, bonus_amount, initial_balance, buyer_name, buyer_email, send_to, recipient_name, recipient_email, send_on, sent_at, paypal_order_id, created_at")
            .eq("id", id)
            .maybeSingle();

        if (error) {
            console.error("Gift receipt lookup failed:", error);
            return res.status(502).type("html").send(notFoundPage());
        }

        if (!card) {
            return res.status(404).type("html").send(notFoundPage());
        }

        res.type("html").send(renderGiftReceiptPage(card));

    });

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

module.exports = {
    registerReceiptRoutes,
    receiptUrl,
    receiptNumber,
    receiptTotals,
    renderReceiptPage,
    keyMatches,
    receiptKey,
    SELLER,
    giftReceiptUrl,
    giftKeyMatches,
    renderGiftReceiptPage,
    registerGiftReceiptRoute,
    maskCode
};
