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
    const giftCard = Math.min(Number(order.gift_card_amount || 0), total);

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
        ${giftCard > 0
            ? `<tr><td>Paid with gift card${order.gift_card_code ? ` (${escapeHtml(maskCode(order.gift_card_code))})` : ""}</td><td style="text-align:right;">-${money(giftCard)}</td></tr>
               <tr><td><strong>Paid with PayPal</strong></td><td style="text-align:right;"><strong>${money(total - giftCard)}</strong></td></tr>`
            : ""}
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
const { receiptUrl, receiptNumber, SELLER, maskCode } = require("./receipts");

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
            <strong>Payment:</strong> ${paymentText(order)}
        </p>
    `;

}

// How the order was paid: PayPal, gift card, or both.
function paymentText(order) {

    const total = Number(order.subtotal || 0) + Number(order.shipping_cost || 0);
    const gift = Math.min(Number(order.gift_card_amount || 0), total);
    const paypalRef = order.paypal_order_id ? ` (reference ${escapeHtml(order.paypal_order_id)})` : "";

    if (gift > 0 && Math.round((total - gift) * 100) > 0) {
        return `${money(gift)} gift card + ${money(total - gift)} PayPal${paypalRef}`;
    }

    if (gift > 0) {
        return "Paid with gift card";
    }

    return `Paid with PayPal${paypalRef}`;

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

    // Returns true if the email was accepted for delivery, false if not
    // (existing callers ignore this; gift cards use it to retry later).

    if (!RESEND_API_KEY) {
        return false; // Email not set up yet.
    }

    if (!looksLikeEmail(to)) {
        return false;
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
            return false;
        }

        return true;

    } catch (err) {
        console.error(`Email "${subject}" to ${to} failed:`, err);
        return false;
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

// A subscription was cancelled: tells the customer and Ashley.
// by = "customer" or "owner".
async function emailSubscriptionCancelled(sub, { by }) {

    const what = `${escapeHtml(sub.plan_name || "subscription box")}${sub.option_label ? ` (${escapeHtml(sub.option_label)})` : ""}`;

    if (sub.customer_email) {

        const html = layout("Your subscription is cancelled", `
            <p>Hi ${escapeHtml(String(sub.customer_name || "there").split(" ")[0])},</p>
            <p>Your <strong>${what}</strong> subscription has been cancelled${by === "owner" ? " by Corner Barr" : ""}. You won't be charged again.</p>
            <p>Any box you've already paid for will still ship. Thank you for being a subscriber! 💚</p>
            <p style="color:#666;font-size:13px;">Didn't mean to cancel, or have a question? Just reply to this email.</p>
        `);

        await sendEmail({ to: sub.customer_email, subject: "Your Corner Barr subscription is cancelled", html });

    }

    const ownerHtml = layout("Subscription cancelled", `
        <p>${by === "owner" ? "You cancelled" : `<strong>${escapeHtml(sub.customer_name || "A subscriber")}</strong> cancelled`} the <strong>${what}</strong> subscription${sub.customer_email ? ` (${escapeHtml(sub.customer_email)})` : ""}.</p>
        <p>PayPal won't charge them again. Any box they already paid for still needs to ship (check Manage Shop → Orders).</p>
    `);

    await sendEmail({ to: OWNER_EMAIL, subject: `Subscription cancelled: ${sub.customer_name || sub.customer_email || "a subscriber"}`, html: ownerHtml });

}

// Ashley: someone typed their email in the signup box on the website.
async function emailOwnerNewsletterSignup({ email, name }) {

    const html = layout("New email signup", `
        <p>Someone signed up for emails in the box at the bottom of cornerbarr.com.</p>
        <p><strong>Email:</strong> ${escapeHtml(email)}<br>
           <strong>Name:</strong> ${name ? escapeHtml(name) : "(not given)"}</p>
        <p style="padding:12px;background:#e9f2ea;border-left:4px solid #26382d;"><strong>OK to add to Mailchimp.</strong> They asked for emails.</p>
        <p>Everyone is also in <strong>Manage Shop → Customers</strong>, where you can download the list for Mailchimp.</p>
    `);

    await sendEmail({ to: OWNER_EMAIL, subject: `New email signup: ${email} (add to Mailchimp)`, html });

}

// The customer: welcome to Corner Barr (sent once, when their new account's
// email is confirmed). welcome = { code, offer, minOrder } or null if
// Ashley has no welcome code switched on.
async function emailCustomerWelcome({ email, firstName, welcome }) {

    const html = layout("Welcome to Corner Barr!", `
        <p>Hi ${escapeHtml(firstName || "there")}, thanks for creating an account! 🎉</p>
        <p>Corner Barr is a small, handmade gift shop in Central Point, Oregon: candles, soaps, home decor and more, all made with love.</p>
        ${welcome
            ? `<div style="border:2px dashed #2f4a36;padding:18px;margin:18px 0;text-align:center;background:#f3efe7;">
                   <p style="margin:0 0 6px;">Here's <strong>${escapeHtml(welcome.offer)}</strong> your first order${Number(welcome.minOrder) > 0 ? ` of ${money(welcome.minOrder)} or more` : ""}:</p>
                   <p style="margin:0;font:bold 24px/1.3 'Courier New',monospace;letter-spacing:3px;">${escapeHtml(welcome.code)}</p>
                   <p style="margin:8px 0 0;color:#666;font-size:13px;">Type it in the Discount code box at checkout (log in first and we'll fill it in for you).</p>
               </div>`
            : ""}
        <p>With your account you can see your orders and receipts, track shipping, and save a wishlist.</p>
        <p><a href="${SITE_URL}/shop.html" style="background:#2f4a36;color:#fff;padding:10px 18px;text-decoration:none;display:inline-block;">Start shopping</a></p>
        <p style="color:#666;font-size:13px;">Questions? Just reply to this email.</p>
    `);

    return sendEmail({
        to: email,
        subject: welcome ? `Welcome to Corner Barr! Here's ${welcome.offer} your first order` : "Welcome to Corner Barr!",
        html
    });

}

/* =========================================
   GIFT CARDS
========================================= */

// "2026-12-25" -> "December 25, 2026"
function prettyDate(ymd) {
    const parts = String(ymd || "").split("-").map(Number);
    if (parts.length !== 3 || parts.some(n => !Number.isFinite(n))) return String(ymd || "");
    return new Date(Date.UTC(parts[0], parts[1] - 1, parts[2]))
        .toLocaleDateString("en-US", { timeZone: "UTC", month: "long", day: "numeric", year: "numeric" });
}

// The gift card itself: amount, code, message, and how to use it.
function giftCardBoxHtml(card) {

    const forName = card.send_to === "recipient" ? card.recipient_name : card.buyer_name;

    return `
        <div style="border:2px solid #2f4a36;border-radius:8px;padding:22px;margin:18px 0;text-align:center;background:#f3efe7;">
            <p style="margin:0;font-size:13px;letter-spacing:3px;color:#2f4a36;">CORNER BARR GIFT CARD</p>
            <p style="margin:10px 0 2px;font-size:34px;font-weight:bold;">${money(card.initial_balance)}</p>
            ${forName ? `<p style="margin:4px 0;">For ${escapeHtml(forName)}</p>` : ""}
            ${card.send_to === "recipient" && card.buyer_name ? `<p style="margin:4px 0;color:#666;">From ${escapeHtml(card.buyer_name)}</p>` : ""}
            <p style="margin:16px 0 4px;font-size:12px;letter-spacing:2px;color:#666;">YOUR CODE</p>
            <p style="margin:0;font:bold 26px/1.3 'Courier New',monospace;letter-spacing:3px;">${escapeHtml(card.code)}</p>
        </div>
        ${card.message ? `<p style="font-style:italic;font-size:16px;border-left:3px solid #2f4a36;padding-left:12px;">"${escapeHtml(card.message).replace(/\r?\n/g, "<br>")}"</p>` : ""}
        <h3 style="font-size:15px;margin-top:20px;">How to use it</h3>
        <ol style="padding-left:20px;line-height:1.6;">
            <li>Shop at <a href="${SITE_URL}" style="color:#2f4a36;">cornerbarr.com</a> and add what you love to your cart.</li>
            <li>At checkout, type the code above in the <strong>Gift card</strong> box and tap Apply.</li>
            <li>Anything left over stays on the card for next time.</li>
        </ol>
        <p style="color:#666;font-size:13px;">This gift card never expires and has no fees. It can be used on cornerbarr.com (not on subscription boxes, and not in the shop).</p>
        <p><a href="${SITE_URL}/shop.html" style="background:#2f4a36;color:#fff;padding:10px 18px;text-decoration:none;display:inline-block;">Start shopping</a></p>
    `;

}

// Sends the gift card. "to" is "recipient" or "buyer". When it goes to the
// recipient, the buyer gets a copy (marked as a copy).
async function emailGiftCard(card, { to }) {

    // A free giveaway card (earned with a $50+ order).
    if (card.source === "giveaway") {

        const html = layout("A thank-you gift for you!", `
            <p>Hi ${escapeHtml(card.buyer_name || "there")}, 🎁</p>
            ${card.message ? `<p style="font-size:16px;">${escapeHtml(card.message).replace(/\r?\n/g, "<br>")}</p>` : ""}
            ${giftCardBoxHtml({ ...card, message: "" })}
        `);

        return sendEmail({
            to: card.buyer_email,
            subject: `Thank you! Here's a ${money(card.initial_balance)} Corner Barr gift card`,
            html
        });

    }

    if (to === "recipient") {

        const html = layout("You've received a gift card!", `
            <p>Hi ${escapeHtml(card.recipient_name || "there")}, ${escapeHtml(card.buyer_name || "someone special")} sent you a Corner Barr gift card for handmade gifts from Southern Oregon. 🎁</p>
            ${giftCardBoxHtml(card)}
        `);

        return sendEmail({
            to: card.recipient_email,
            subject: `${card.buyer_name || "Someone"} sent you a ${money(card.initial_balance)} Corner Barr gift card!`,
            html
        });

    }

    const html = layout("Your Corner Barr gift card", `
        <p>Hi ${escapeHtml(card.buyer_name || "there")}, here's your gift card. Print this email or forward it, or keep the code to use yourself.</p>
        ${giftCardBoxHtml(card)}
    `);

    return sendEmail({ to: card.buyer_email, subject: `Your ${money(card.initial_balance)} Corner Barr gift card`, html });

}

// The buyer's receipt (always sent right away, even when the gift card
// itself is scheduled for later).
async function emailGiftCardPurchaseReceipt(card, receiptLink) {

    const sendingNote = card.send_to === "recipient"
        ? (card.send_on && !card.sent_at
            ? `We'll email the gift card to ${escapeHtml(card.recipient_name || card.recipient_email)} (${escapeHtml(card.recipient_email)}) on <strong>${escapeHtml(prettyDate(card.send_on))}</strong> at about 8am.`
            : `We emailed the gift card to ${escapeHtml(card.recipient_name || card.recipient_email)} (${escapeHtml(card.recipient_email)}).`)
        : (card.send_on && !card.sent_at
            ? `We'll email the gift card to you on <strong>${escapeHtml(prettyDate(card.send_on))}</strong> at about 8am.`
            : "We emailed the gift card to you in a separate email.");

    const html = layout("Thanks for buying a gift card!", `
        <p>Hi ${escapeHtml(card.buyer_name || "there")}, thank you! ${sendingNote}</p>
        <table style="width:100%;border-collapse:collapse;font-size:15px;">
            <tr><td style="padding:6px 0;">Corner Barr gift card</td><td style="padding:6px 0;text-align:right;">${money(card.amount_paid)}</td></tr>
            ${Number(card.bonus_amount) > 0 ? `<tr><td style="padding:6px 0;">Bonus (free!)</td><td style="padding:6px 0;text-align:right;">+${money(card.bonus_amount)}</td></tr>` : ""}
            <tr><td style="padding-top:10px;border-top:1px solid #ddd;"><strong>Gift card value</strong></td><td style="padding-top:10px;border-top:1px solid #ddd;text-align:right;"><strong>${money(card.initial_balance)}</strong></td></tr>
            <tr><td><strong>Total paid</strong></td><td style="text-align:right;"><strong>${money(card.amount_paid)}</strong></td></tr>
        </table>
        <p style="margin-top:16px;">Gift card code: <strong style="font-family:'Courier New',monospace;letter-spacing:2px;">${escapeHtml(card.code)}</strong><br>
        <span style="color:#666;font-size:13px;">Keep this email. If the gift card ever gets lost, reply and we'll send it again.</span></p>
        ${receiptLink ? `<p><a href="${escapeHtml(receiptLink)}" style="background:#2f4a36;color:#fff;padding:10px 18px;text-decoration:none;display:inline-block;">View or print your receipt</a></p>` : ""}
        <p style="color:#666;font-size:13px;">Gift card sales are final. Gift cards never expire and have no fees.</p>
    `);

    await sendEmail({ to: card.buyer_email, subject: `Your Corner Barr gift card receipt (${money(card.amount_paid)})`, html });

}

// Ashley: a gift card was sold.
async function emailOwnerGiftCardSold(card) {

    const html = layout("New gift card sold", `
        <p><strong>${money(card.amount_paid)}</strong> gift card${Number(card.bonus_amount) > 0 ? ` (+${money(card.bonus_amount)} bonus = ${money(card.initial_balance)} value)` : ""}</p>
        <p>Bought by: ${escapeHtml(card.buyer_name || "")} (${escapeHtml(card.buyer_email)})<br>
           For: ${card.send_to === "recipient" ? `${escapeHtml(card.recipient_name || "")} (${escapeHtml(card.recipient_email || "")})` : "themselves"}<br>
           ${card.send_on ? `Scheduled to send: ${escapeHtml(prettyDate(card.send_on))}<br>` : ""}
           Code: ${escapeHtml(card.code)}</p>
        <p>Nothing to ship. See all gift cards in <strong>Manage Shop → Gift Cards</strong>.</p>
    `);

    await sendEmail({ to: OWNER_EMAIL, subject: `Gift card sold: ${money(card.amount_paid)} from ${card.buyer_name || card.buyer_email}`, html });

}

// Ashley: a giveaway card went out.
async function emailOwnerGiveawayCard(card, givenCount, maxCards) {

    const html = layout("Giveaway gift card sent", `
        <p>A free <strong>${money(card.initial_balance)}</strong> gift card was emailed to
           <strong>${escapeHtml(card.buyer_name || "")}</strong> (${escapeHtml(card.buyer_email || "")}) for their $50+ order.</p>
        <p>That's <strong>${givenCount} of ${maxCards}</strong> given out.${givenCount >= maxCards ? " That was the last one, so the giveaway has ended." : ""}</p>
        <p>Code: ${escapeHtml(card.code)}<br>
           See them all in <strong>Manage Shop → Gift Cards</strong>.</p>
    `);

    await sendEmail({
        to: OWNER_EMAIL,
        subject: `Giveaway gift card ${givenCount} of ${maxCards} sent to ${card.buyer_name || card.buyer_email}`,
        html
    });

}

module.exports = {
    emailSubscriptionCancelled,
    emailOwnerNewsletterSignup,
    emailCustomerWelcome,
    emailOwnerGiveawayCard,
    emailOwnerNewOrder,
    emailCustomerOrderReceived,
    emailCustomerShipped,
    emailOwnerNewSignup,
    emailGiftCard,
    emailGiftCardPurchaseReceipt,
    emailOwnerGiftCardSold
};
