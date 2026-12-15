// data/giftCards.js
//
// GIFT CARDS
//
// Digital gift cards, bought on cornerbarr.com (giftcards.html) and used at
// checkout on cornerbarr.com.
//
//   - Any amount from $10 to $500 (Ashley can change these in Manage Shop).
//   - The buyer chooses: send it to me, or email it to someone else (with an
//     optional message and an optional day to send it).
//   - Paid with PayPal. No discount codes or gift cards on gift card purchases.
//   - Bonus deal (Ashley can switch it on/off and change it): buy $100 or
//     more, get $20 extra added to the same card.
//   - Oregon law (ORS 646A.276): no expiration date, no fees, and a balance
//     under $5 can be paid out in cash (Manage Shop > Gift Cards > Cash out).
//   - Gift card sales are final (no refunds). Not usable on subscriptions.
//
// Balances only ever change inside the database (gift_card_redeem /
// gift_card_credit / gift_card_cashout), in one step, so the same money can
// never be spent twice. Every change is written to gift_card_transactions.

const crypto = require("crypto");
const { supabaseAdmin } = require("./supabase");
const { emailGiftCard, emailGiftCardPurchaseReceipt, emailOwnerGiftCardSold, emailOwnerGiveawayCard } = require("./email");
const { giftReceiptUrl, registerGiftReceiptRoute } = require("./receipts");

const ALPHABET = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ"; // no 0/O, 1/I
const CODE_PATTERN = /^GIFT-[2-9A-HJ-NP-Z]{4}-[2-9A-HJ-NP-Z]{4}$/;
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const OWNER_ADDRESS = process.env.OWNER_EMAIL || "Ashley@cornerbarr.com";

const DEFAULT_SETTINGS = {
    min_amount: 10,
    max_amount: 500,
    promo_enabled: true,
    promo_threshold: 100,
    promo_bonus: 20
};

const CARD_COLUMNS = "id, code, source, giveaway_order_id, amount_paid, bonus_amount, initial_balance, balance, status, buyer_name, buyer_email, buyer_user_id, send_to, recipient_name, recipient_email, message, send_on, sent_at, paypal_order_id, paypal_capture_id, created_at, updated_at";

// A customer-facing problem with a gift card. The message is safe to show.
class GiftCardError extends Error {
    constructor(message) {
        super(message);
        this.name = "GiftCardError";
        this.isGiftCardError = true;
    }
}

function toCents(value) {
    return Math.round(Number(value) * 100);
}

function centsToDollars(cents) {
    return Math.round(cents) / 100;
}

function moneyText(value) {
    return `$${(Math.round(Number(value || 0) * 100) / 100).toFixed(2)}`;
}

// "gift abcd efgh", "GIFTABCDEFGH", "gift-abcd-efgh" -> "GIFT-ABCD-EFGH"
function normalizeGiftCode(value) {

    if (typeof value !== "string") {
        return "";
    }

    let raw = value.toUpperCase().replace(/[^A-Z0-9]/g, "");

    if (!raw) {
        return "";
    }

    if (raw.startsWith("GIFT")) {
        raw = raw.slice(4);
    }

    return raw.length === 8 ? `GIFT-${raw.slice(0, 4)}-${raw.slice(4)}` : `GIFT-${raw}`;

}

// Only the last 4 characters, e.g. "GIFT-••••-AB12" (for receipts and lists).
function maskGiftCode(code) {
    const text = String(code || "");
    return text.length >= 4 ? `GIFT-••••-${text.slice(-4)}` : "";
}

function generateGiftCode() {
    const bytes = crypto.randomBytes(8);
    const chars = Array.from(bytes, b => ALPHABET[b % 32]).join(""); // 256 / 32 = no bias
    return `GIFT-${chars.slice(0, 4)}-${chars.slice(4)}`;
}

// Today's date in Oregon, "YYYY-MM-DD".
function todayInOregon(now = new Date()) {
    return new Intl.DateTimeFormat("en-CA", {
        timeZone: "America/Los_Angeles",
        year: "numeric",
        month: "2-digit",
        day: "2-digit"
    }).format(now);
}

// The hour (0-23) right now in Oregon.
function hourInOregon(now = new Date()) {
    return Number(new Intl.DateTimeFormat("en-US", {
        timeZone: "America/Los_Angeles",
        hour: "numeric",
        hourCycle: "h23"
    }).format(now));
}

function addDays(ymd, days) {
    const [y, m, d] = ymd.split("-").map(Number);
    const date = new Date(Date.UTC(y, m - 1, d + days));
    return date.toISOString().slice(0, 10);
}

function isRealDate(ymd) {
    if (!DATE_PATTERN.test(ymd)) return false;
    const [y, m, d] = ymd.split("-").map(Number);
    const date = new Date(Date.UTC(y, m - 1, d));
    return date.getUTCFullYear() === y && date.getUTCMonth() === m - 1 && date.getUTCDate() === d;
}

function cleanText(value, max) {
    return typeof value === "string" ? value.trim().substring(0, max) : "";
}


/* =========================================
   SETTINGS
========================================= */

async function getGiftCardSettings() {

    const { data, error } = await supabaseAdmin
        .from("gift_card_settings")
        .select("min_amount, max_amount, promo_enabled, promo_threshold, promo_bonus")
        .eq("id", 1)
        .maybeSingle();

    if (error || !data) {
        if (error) console.error("Gift card settings lookup failed (using defaults):", error);
        return { ...DEFAULT_SETTINGS };
    }

    return {
        min_amount: Number(data.min_amount),
        max_amount: Number(data.max_amount),
        promo_enabled: Boolean(data.promo_enabled),
        promo_threshold: Number(data.promo_threshold),
        promo_bonus: Number(data.promo_bonus)
    };

}

// The free bonus for a purchase amount (0 if the deal is off or too small).
function bonusFor(amount, settings) {
    if (!settings.promo_enabled || settings.promo_bonus <= 0) return 0;
    return toCents(amount) >= toCents(settings.promo_threshold) ? centsToDollars(toCents(settings.promo_bonus)) : 0;
}


/* =========================================
   CHECKING THE GIFT CARD FORM (purchase)
========================================= */

function validatePurchase(body, settings) {

    const errors = [];
    const clean = {};

    const amount = Number(body.amount);

    if (!Number.isFinite(amount) || toCents(amount) <= 0) {
        errors.push("Please enter a gift card amount.");
    } else if (Math.abs(amount * 100 - toCents(amount)) > 1e-6) {
        errors.push("Please use dollars and cents only (like 25 or 25.50).");
    } else if (toCents(amount) < toCents(settings.min_amount) || toCents(amount) > toCents(settings.max_amount)) {
        errors.push(`Gift cards can be ${moneyText(settings.min_amount)} to ${moneyText(settings.max_amount)}.`);
    } else {
        clean.amount = centsToDollars(toCents(amount));
    }

    clean.buyer_name = cleanText(body.buyerName, 100);
    clean.buyer_email = cleanText(body.buyerEmail, 200).toLowerCase();

    if (!clean.buyer_name) {
        errors.push("Please enter your name.");
    }

    if (!EMAIL_PATTERN.test(clean.buyer_email)) {
        errors.push("Please enter your email address.");
    }

    clean.send_to = body.sendTo === "recipient" ? "recipient" : "buyer";

    if (clean.send_to === "recipient") {

        clean.recipient_name = cleanText(body.recipientName, 100);
        clean.recipient_email = cleanText(body.recipientEmail, 200).toLowerCase();

        if (!clean.recipient_name) {
            errors.push("Please enter the name of the person you're sending it to.");
        }

        if (!EMAIL_PATTERN.test(clean.recipient_email)) {
            errors.push("Please enter their email address.");
        }

    } else {
        clean.recipient_name = "";
        clean.recipient_email = null;
    }

    clean.message = cleanText(body.message, 500);

    const sendOn = cleanText(body.sendOn, 10);
    const today = todayInOregon();

    if (!sendOn || sendOn === today) {
        clean.send_on = null; // send right away
    } else if (!isRealDate(sendOn)) {
        errors.push("Please choose a valid date to send it.");
    } else if (sendOn < today) {
        errors.push("The send date can't be in the past.");
    } else if (sendOn > addDays(today, 366)) {
        errors.push("The send date must be within the next year.");
    } else {
        clean.send_on = sendOn;
    }

    return { errors, clean };

}


/* =========================================
   USING A GIFT CARD AT CHECKOUT
========================================= */

async function findGiftCardByCode(code) {

    const { data, error } = await supabaseAdmin
        .from("gift_cards")
        .select("id, code, balance, status")
        .eq("code", code)
        .maybeSingle();

    if (error) {
        console.error("Gift card lookup failed:", error);
        throw new Error("Could not check that gift card right now. Please try again.");
    }

    return data;

}

/**
 * Looks up a gift card typed at checkout.
 * Returns null if no code was typed, otherwise
 *   { id, code, balance, amount }   (amount = what it pays on this order)
 * Throws a GiftCardError (safe to show) if it can't be used.
 */
async function resolveGiftCard({ rawCode, orderTotal }) {

    const code = normalizeGiftCode(rawCode);

    if (!code) {
        return null;
    }

    if (!CODE_PATTERN.test(code)) {
        throw new GiftCardError("That gift card code isn't valid. It looks like GIFT-XXXX-XXXX.");
    }

    const card = await findGiftCardByCode(code);

    if (!card) {
        throw new GiftCardError("That gift card code isn't valid. It looks like GIFT-XXXX-XXXX.");
    }

    if (card.status !== "active") {
        throw new GiftCardError("That gift card can't be used right now. Please contact us at Ashley@cornerbarr.com.");
    }

    const balanceCents = toCents(card.balance);

    if (balanceCents <= 0) {
        throw new GiftCardError("That gift card has no balance left.");
    }

    const amountCents = Math.max(0, Math.min(balanceCents, toCents(orderTotal)));

    return {
        id: card.id,
        code: card.code,
        balance: centsToDollars(balanceCents),
        amount: centsToDollars(amountCents)
    };

}

function rpcErrorText(error) {
    return String(error?.message || error?.details || error || "");
}

// Takes money off a card. Throws a GiftCardError if the balance isn't there
// any more (another order used it in the meantime) or the card is off.
async function redeemGiftCard(cardId, amount, note) {

    const { data, error } = await supabaseAdmin.rpc("gift_card_redeem", {
        p_card_id: cardId,
        p_amount: centsToDollars(toCents(amount)),
        p_note: note || ""
    });

    if (error) {

        if (rpcErrorText(error).includes("GIFT_CARD_INSUFFICIENT")) {
            throw new GiftCardError("Your gift card balance changed. You haven't been charged. Please re-apply the gift card and try again.");
        }

        console.error("Gift card redeem failed:", error);
        throw new Error("Could not use the gift card right now. You haven't been charged. Please try again.");

    }

    return data; // { balance, transaction_id }

}

// Puts money back on a card ("restore" when a payment didn't go through,
// "refund" when Ashley refunds an order).
async function creditGiftCard(cardId, amount, kind, orderId, note) {

    const { data, error } = await supabaseAdmin.rpc("gift_card_credit", {
        p_card_id: cardId,
        p_amount: centsToDollars(toCents(amount)),
        p_kind: kind,
        p_order_id: orderId || null,
        p_note: note || ""
    });

    if (error) {
        throw new Error(`Gift card credit failed: ${rpcErrorText(error)}`);
    }

    return data;

}

// Puts money back after a failed checkout. Never throws: if it can't, it
// logs loudly so Ashley/Terry can fix the balance by hand.
async function restoreGiftCard(cardId, amount, note) {
    try {
        await creditGiftCard(cardId, amount, "restore", null, note);
        return true;
    } catch (err) {
        console.error("CRITICAL — could not put money back on gift card", cardId, "amount", amount, note, err);
        return false;
    }
}

// After the order is saved, link the "redeem" line to it.
async function linkRedeemToOrder(transactionId, orderId) {
    if (!transactionId || !orderId) return;
    const { error } = await supabaseAdmin
        .from("gift_card_transactions")
        .update({ order_id: orderId })
        .eq("id", transactionId);
    if (error) console.error("Could not link gift card use to order", orderId, error);
}


/* =========================================
   SENDING THE GIFT CARD EMAIL
========================================= */

// Is it time to send this card? (Right away, or 8am Oregon time or later on
// the chosen day.)
function isDue(card, now = new Date()) {
    if (!card.send_on) return true;
    const today = todayInOregon(now);
    if (card.send_on < today) return true;
    return card.send_on === today && hourInOregon(now) >= 8;
}

// Sends one card if it hasn't been sent yet. "Claims" it first (sets
// sent_at only if it's still empty), so it can never be emailed twice by
// accident. If the email fails, the claim is undone so it's tried again.
async function sendGiftCardIfUnsent(cardId) {

    const { data: claimed, error } = await supabaseAdmin
        .from("gift_cards")
        .update({ sent_at: new Date().toISOString() })
        .eq("id", cardId)
        .is("sent_at", null)
        .eq("status", "active")
        .select(CARD_COLUMNS);

    if (error) {
        console.error("Could not claim gift card for sending:", cardId, error);
        return false;
    }

    const card = claimed && claimed[0];

    if (!card) {
        return false; // already sent (or switched off)
    }

    const ok = await emailGiftCard(card, { to: card.send_to });

    if (!ok) {
        await supabaseAdmin.from("gift_cards").update({ sent_at: null }).eq("id", cardId);
        console.error("Gift card email failed; will try again later:", cardId);
        return false;
    }

    return true;

}

// Every 10 minutes: send any gift cards whose day has come.
async function sendDueGiftCards() {

    const today = todayInOregon();

    const { data, error } = await supabaseAdmin
        .from("gift_cards")
        .select("id, send_on, created_at")
        .is("sent_at", null)
        .eq("status", "active")
        .or(`send_on.is.null,send_on.lte.${today}`)
        .limit(100);

    if (error) {
        console.error("Scheduled gift card check failed:", error);
        return;
    }

    const now = new Date();

    for (const card of data || []) {

        // A card meant to go right away is sent by the purchase itself;
        // only pick it up here if that didn't work (wait 5 minutes).
        if (!card.send_on && now - new Date(card.created_at) < 5 * 60 * 1000) {
            continue;
        }

        if (isDue(card, now)) {
            await sendGiftCardIfUnsent(card.id);
        }

    }

}

/* =========================================
   GIVEAWAY (update 34)
   "The first 10 people who spend $50+ in one order (after discounts,
   not counting shipping, signed in to an account) get a free $20 gift
   card." Ashley's mother-in-law paid for these 10 cards by Venmo.
========================================= */

const GIVEAWAY_COLUMNS = "enabled, card_amount, min_spend, max_cards, message";

async function getGiveaway() {

    const { data, error } = await supabaseAdmin
        .from("gift_card_giveaway")
        .select(GIVEAWAY_COLUMNS)
        .eq("id", 1)
        .maybeSingle();

    if (error || !data) {
        if (error) console.error("Giveaway settings lookup failed:", error);
        return null;
    }

    const { count, error: countError } = await supabaseAdmin
        .from("gift_cards")
        .select("id", { count: "exact", head: true })
        .eq("source", "giveaway");

    if (countError) {
        console.error("Giveaway count failed:", countError);
        return null;
    }

    const given = count || 0;
    const max = Number(data.max_cards);

    return {
        enabled: Boolean(data.enabled),
        card_amount: Number(data.card_amount),
        min_spend: Number(data.min_spend),
        max_cards: max,
        message: data.message || "",
        given,
        remaining: Math.max(0, max - given)
    };

}

/**
 * Called after every website order is saved. If the order earns a
 * giveaway card, makes it, emails it to the customer and tells Ashley.
 * Never throws (an order must never fail because of the giveaway).
 * Returns { amount } if a card was given, otherwise null.
 */
async function awardGiveawayIfEarned(order) {

    try {

        if (!order || !order.id || !order.user_id) {
            return null; // must be signed in to an account
        }

        // What they paid for items after any discount (shipping not included).
        const itemsPaid = centsToDollars(toCents(order.subtotal));

        let cardId = null;

        for (let attempt = 0; attempt < 5; attempt++) {

            const { data, error } = await supabaseAdmin.rpc("gift_card_giveaway_award", {
                p_order_id: order.id,
                p_user_id: order.user_id,
                p_email: order.customer_email || "",
                p_name: order.customer_name || "",
                p_items_paid: itemsPaid,
                p_code: generateGiftCode()
            });

            if (!error) {
                cardId = data || null;
                break;
            }

            // A code clash (very rare): try again with a new code.
            if (error.code === "23505" && /code/i.test(rpcErrorText(error))) {
                continue;
            }

            console.error("Giveaway award failed for order", order.id, error);
            return null;

        }

        if (!cardId) {
            return null; // not earned (too small, all given, already got one, or off)
        }

        await sendGiftCardIfUnsent(cardId);

        const { data: card } = await supabaseAdmin.from("gift_cards").select(CARD_COLUMNS).eq("id", cardId).maybeSingle();
        const giveaway = await getGiveaway();

        if (card && giveaway) {
            emailOwnerGiveawayCard(card, giveaway.given, giveaway.max_cards)
                .catch(err => console.error("Giveaway owner email failed:", err));
        }

        return { amount: card ? Number(card.initial_balance) : null };

    } catch (err) {
        console.error("Giveaway check failed for order", order && order.id, err);
        return null;
    }

}

let senderStarted = false;

function startGiftCardSender() {

    if (senderStarted) return;
    senderStarted = true;

    const run = () => sendDueGiftCards().catch(err => console.error("Scheduled gift card send failed:", err));

    setTimeout(run, 60 * 1000);
    setInterval(run, 10 * 60 * 1000);

}


/* =========================================
   ROUTES
========================================= */

function registerGiftCardRoutes(app, deps) {

    const {
        requireOwner,
        getAuthContext,
        getPayPalAccessToken,
        PAYPAL_API_BASE,
        PAYEE_EMAIL,
        extractCaptureId,
        refundCapture
    } = deps;

    registerGiftReceiptRoute(app);

    // Simple per-visitor limit on code checks (stops code guessing).
    const attempts = new Map();
    const WINDOW = 15 * 60 * 1000;
    const LIMIT = 30;

    function visitorKey(req) {
        const forwarded = String(req.headers["x-forwarded-for"] || "").split(",")[0].trim();
        return forwarded || req.ip || "unknown";
    }

    function tooManyChecks(req) {

        const key = visitorKey(req);
        const now = Date.now();
        const recent = (attempts.get(key) || []).filter(t => now - t < WINDOW);

        recent.push(now);
        attempts.set(key, recent);

        if (attempts.size > 5000) {
            for (const [k, times] of attempts) {
                if (times.every(t => now - t >= WINDOW)) attempts.delete(k);
            }
        }

        return recent.length > LIMIT;

    }

    /* ---------- Public ---------- */

    // The gift card page: allowed amounts and the bonus deal.
    app.get("/api/gift-cards/settings", async (req, res) => {
        const s = await getGiftCardSettings();
        res.json({
            minAmount: s.min_amount,
            maxAmount: s.max_amount,
            promoEnabled: s.promo_enabled && s.promo_bonus > 0,
            promoThreshold: s.promo_threshold,
            promoBonus: s.promo_bonus
        });
    });

    // Checkout: check a gift card and see its balance.
    app.post("/api/gift-cards/check", async (req, res) => {

        try {

            if (tooManyChecks(req)) {
                return res.status(429).json({ error: "Too many tries. Please wait a few minutes and try again." });
            }

            const card = await resolveGiftCard({ rawCode: req.body?.code, orderTotal: 0 });

            if (!card) {
                return res.status(400).json({ error: "Please type your gift card code." });
            }

            res.json({ code: card.code, balance: card.balance });

        } catch (err) {

            if (err.isGiftCardError) {
                return res.status(400).json({ error: err.message });
            }

            console.error("Gift card check failed:", err);
            res.status(400).json({ error: err.message || "Could not check that gift card." });

        }

    });

    // Buying a gift card, step 1: make the PayPal order.
    app.post("/api/gift-cards/order", async (req, res) => {

        try {

            const settings = await getGiftCardSettings();
            const { errors, clean } = validatePurchase(req.body || {}, settings);

            if (errors.length > 0) {
                return res.status(400).json({ error: errors.join(" ") });
            }

            const accessToken = await getPayPalAccessToken();
            const value = clean.amount.toFixed(2);

            const response = await fetch(`${PAYPAL_API_BASE}/v2/checkout/orders`, {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                    Authorization: `Bearer ${accessToken}`
                },
                body: JSON.stringify({
                    intent: "CAPTURE",
                    purchase_units: [
                        {
                            amount: {
                                currency_code: "USD",
                                value,
                                breakdown: { item_total: { currency_code: "USD", value } }
                            },
                            items: [
                                {
                                    name: "Corner Barr gift card",
                                    unit_amount: { currency_code: "USD", value },
                                    quantity: "1",
                                    category: "DIGITAL_GOODS"
                                }
                            ],
                            description: "Corner Barr gift card",
                            ...(PAYEE_EMAIL ? { payee: { email_address: PAYEE_EMAIL } } : {})
                        }
                    ],
                    application_context: {
                        brand_name: "Corner Barr",
                        shipping_preference: "NO_SHIPPING"
                    }
                })
            });

            const order = await response.json();

            if (!response.ok) {
                console.error("PayPal create order error (gift card):", order);
                return res.status(502).json({ error: "Could not start the PayPal payment. Please try again." });
            }

            res.json({ id: order.id });

        } catch (err) {
            console.error("Gift card order failed:", err);
            res.status(400).json({ error: "Could not start the payment. Please try again." });
        }

    });

    // Buying a gift card, step 2: take the payment and make the card.
    app.post("/api/gift-cards/order/:orderID/capture", async (req, res) => {

        const { orderID } = req.params;

        try {

            if (!/^[A-Z0-9]{5,40}$/i.test(String(orderID || ""))) {
                return res.status(400).json({ error: "Invalid payment." });
            }

            const settings = await getGiftCardSettings();
            const { errors, clean } = validatePurchase(req.body || {}, settings);

            if (errors.length > 0) {
                return res.status(400).json({ error: errors.join(" ") });
            }

            const accessToken = await getPayPalAccessToken();

            // Make sure PayPal approved exactly this amount before taking it.
            const lookup = await fetch(`${PAYPAL_API_BASE}/v2/checkout/orders/${orderID}`, {
                headers: { Authorization: `Bearer ${accessToken}` }
            });

            const approved = await lookup.json();

            if (!lookup.ok) {
                console.error("Gift card: could not look up PayPal order:", orderID, approved);
                return res.status(502).json({ error: "Could not confirm the payment with PayPal. You haven't been charged. Please try again." });
            }

            const approvedValue = approved?.purchase_units?.[0]?.amount?.value;

            if (toCents(approvedValue) !== toCents(clean.amount) || approved?.purchase_units?.[0]?.description !== "Corner Barr gift card") {
                console.error("Gift card capture stopped: amount mismatch.", orderID, approvedValue, clean.amount);
                return res.status(409).json({ error: "The gift card amount changed while you were paying. You haven't been charged. Please try again." });
            }

            const captureResponse = await fetch(`${PAYPAL_API_BASE}/v2/checkout/orders/${orderID}/capture`, {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                    Authorization: `Bearer ${accessToken}`
                }
            });

            const capture = await captureResponse.json();

            if (!captureResponse.ok) {
                console.error("PayPal capture error (gift card):", capture);
                return res.status(502).json({ error: "PayPal couldn't complete the payment. You haven't been charged." });
            }

            const captureId = extractCaptureId(capture);
            const bonus = bonusFor(clean.amount, settings);
            const initial = centsToDollars(toCents(clean.amount) + toCents(bonus));
            const auth = await getAuthContext(req).catch(() => null);

            // Save the card (a new random code each try, in case of a clash).
            let card = null;
            let lastError = null;

            for (let attempt = 0; attempt < 5 && !card; attempt++) {

                const { data, error } = await supabaseAdmin
                    .from("gift_cards")
                    .insert({
                        code: generateGiftCode(),
                        amount_paid: clean.amount,
                        bonus_amount: bonus,
                        initial_balance: initial,
                        balance: initial,
                        buyer_name: clean.buyer_name,
                        buyer_email: clean.buyer_email,
                        buyer_user_id: auth ? auth.user.id : null,
                        send_to: clean.send_to,
                        recipient_name: clean.recipient_name,
                        recipient_email: clean.recipient_email,
                        message: clean.message,
                        send_on: clean.send_on,
                        paypal_order_id: orderID,
                        paypal_capture_id: captureId
                    })
                    .select(CARD_COLUMNS)
                    .single();

                if (!error) {
                    card = data;
                } else {
                    lastError = error;
                    // Only a code clash is worth retrying.
                    if (!/code/i.test(rpcErrorText(error)) || error.code !== "23505") break;
                }

            }

            if (!card) {

                console.error("CRITICAL — gift card paid but NOT saved. Refunding. PayPal order:", orderID, lastError);

                let refunded = false;

                if (captureId) {
                    try {
                        await refundCapture(captureId, accessToken);
                        refunded = true;
                    } catch (refundErr) {
                        console.error("CRITICAL — gift card refund ALSO failed. Refund by hand in PayPal:", captureId, refundErr);
                    }
                }

                return res.status(500).json({
                    error: refunded
                        ? "Something went wrong making your gift card, so your payment was refunded. Please try again."
                        : "Something went wrong making your gift card. Please email Ashley@cornerbarr.com and we'll fix it right away."
                });

            }

            // The history lines: what was bought, and any bonus.
            const history = [{ gift_card_id: card.id, kind: "purchase", amount: clean.amount, balance_after: clean.amount, note: `PayPal ${orderID}` }];

            if (bonus > 0) {
                history.push({ gift_card_id: card.id, kind: "bonus", amount: bonus, balance_after: initial, note: `Buy ${moneyText(settings.promo_threshold)}+, get ${moneyText(bonus)} free` });
            }

            const { error: historyError } = await supabaseAdmin.from("gift_card_transactions").insert(history);

            if (historyError) {
                console.error("Gift card history not saved (card is fine):", card.id, historyError);
            }

            // Send it now (unless it's scheduled for later), then the receipt.
            if (!card.send_on) {
                await sendGiftCardIfUnsent(card.id);
            }

            const { data: fresh } = await supabaseAdmin.from("gift_cards").select(CARD_COLUMNS).eq("id", card.id).maybeSingle();
            const latest = fresh || card;
            const receiptLink = giftReceiptUrl(card.id);

            emailGiftCardPurchaseReceipt(latest, receiptLink).catch(err => console.error("Gift card receipt email failed:", err));
            emailOwnerGiftCardSold(latest).catch(err => console.error("Gift card sold email failed:", err));

            res.json({
                ok: true,
                amountPaid: latest.amount_paid,
                bonus: Number(latest.bonus_amount),
                value: Number(latest.initial_balance),
                sendTo: latest.send_to,
                recipientName: latest.recipient_name,
                recipientEmail: latest.recipient_email,
                buyerEmail: latest.buyer_email,
                sendOn: latest.send_on,
                sent: Boolean(latest.sent_at),
                receiptUrl: receiptLink
            });

        } catch (err) {
            console.error("Gift card capture failed:", orderID, err);
            res.status(500).json({ error: "Something went wrong. If you were charged, please email Ashley@cornerbarr.com and we'll fix it right away." });
        }

    });

    // Checkout: is there a giveaway running, and how many are left?
    app.get("/api/gift-cards/giveaway", async (req, res) => {

        const g = await getGiveaway();

        if (!g || !g.enabled || g.remaining <= 0) {
            return res.json({ active: false });
        }

        res.json({ active: true, amount: g.card_amount, minSpend: g.min_spend, remaining: g.remaining });

    });

    /* ---------- Manage Shop > Gift Cards (owner only) ---------- */

    app.get("/api/admin/gift-card-giveaway", requireOwner, async (req, res) => {

        const g = await getGiveaway();

        if (!g) {
            return res.status(502).json({ error: "Could not load the giveaway." });
        }

        res.json(g);

    });

    app.put("/api/admin/gift-card-giveaway", requireOwner, async (req, res) => {

        const b = req.body || {};
        const amount = Number(b.card_amount);
        const minSpend = Number(b.min_spend);
        const maxCards = Number(b.max_cards);
        const message = cleanText(b.message, 500);
        const errors = [];

        if (!Number.isFinite(amount) || amount <= 0 || amount > 500) errors.push("Gift card amount must be $1 to $500.");
        if (!Number.isFinite(minSpend) || minSpend <= 0) errors.push("The order amount must be more than $0.");
        if (!Number.isInteger(maxCards) || maxCards < 0 || maxCards > 1000) errors.push("Number of cards must be a whole number from 0 to 1000.");

        if (errors.length > 0) {
            return res.status(400).json({ error: errors.join(" ") });
        }

        const { error } = await supabaseAdmin
            .from("gift_card_giveaway")
            .upsert({
                id: 1,
                enabled: Boolean(b.enabled),
                card_amount: centsToDollars(toCents(amount)),
                min_spend: centsToDollars(toCents(minSpend)),
                max_cards: maxCards,
                message,
                updated_at: new Date().toISOString()
            });

        if (error) {
            console.error("Giveaway save failed:", error);
            return res.status(502).json({ error: "Could not save the giveaway." });
        }

        res.json(await getGiveaway());

    });

    app.get("/api/admin/gift-card-settings", requireOwner, async (req, res) => {
        res.json(await getGiftCardSettings());
    });

    app.put("/api/admin/gift-card-settings", requireOwner, async (req, res) => {

        const b = req.body || {};
        const min = Number(b.min_amount);
        const max = Number(b.max_amount);
        const threshold = Number(b.promo_threshold);
        const bonus = Number(b.promo_bonus);

        const errors = [];

        if (!Number.isFinite(min) || min < 1) errors.push("Smallest amount must be at least $1.");
        if (!Number.isFinite(max) || max < min) errors.push("Largest amount must be at least the smallest amount.");
        if (Number.isFinite(max) && max > 10000) errors.push("Largest amount can't be over $10,000.");
        if (!Number.isFinite(threshold) || threshold <= 0) errors.push("The deal's \"buy\" amount must be more than $0.");
        if (!Number.isFinite(bonus) || bonus < 0) errors.push("The bonus can't be negative.");
        if (Number.isFinite(bonus) && Number.isFinite(threshold) && bonus > threshold) errors.push("The bonus can't be bigger than the amount they buy.");

        if (errors.length > 0) {
            return res.status(400).json({ error: errors.join(" ") });
        }

        const round = n => centsToDollars(toCents(n));

        const { data, error } = await supabaseAdmin
            .from("gift_card_settings")
            .upsert({
                id: 1,
                min_amount: round(min),
                max_amount: round(max),
                promo_enabled: Boolean(b.promo_enabled),
                promo_threshold: round(threshold),
                promo_bonus: round(bonus),
                updated_at: new Date().toISOString()
            })
            .select()
            .single();

        if (error) {
            console.error("Gift card settings save failed:", error);
            return res.status(502).json({ error: "Could not save the gift card settings." });
        }

        res.json(data);

    });

    app.get("/api/admin/gift-cards", requireOwner, async (req, res) => {

        const { data, error } = await supabaseAdmin
            .from("gift_cards")
            .select(CARD_COLUMNS)
            .order("created_at", { ascending: false })
            .limit(1000);

        if (error) {
            console.error("Gift card list failed:", error);
            return res.status(502).json({ error: "Could not load gift cards." });
        }

        res.json((data || []).map(card => ({ ...card, receiptUrl: card.source === "purchase" ? giftReceiptUrl(card.id) : null })));

    });

    app.get("/api/admin/gift-cards/:id/history", requireOwner, async (req, res) => {

        if (!UUID_PATTERN.test(req.params.id)) {
            return res.status(404).json({ error: "Gift card not found." });
        }

        const { data, error } = await supabaseAdmin
            .from("gift_card_transactions")
            .select("id, order_id, kind, amount, balance_after, note, created_at")
            .eq("gift_card_id", req.params.id)
            .order("created_at", { ascending: true });

        if (error) {
            console.error("Gift card history failed:", error);
            return res.status(502).json({ error: "Could not load the history." });
        }

        res.json(data || []);

    });

    async function loadCard(id) {
        if (!UUID_PATTERN.test(String(id || ""))) return null;
        const { data } = await supabaseAdmin.from("gift_cards").select(CARD_COLUMNS).eq("id", id).maybeSingle();
        return data || null;
    }

    // Email the gift card again (or send a scheduled one now). An optional
    // different email address can be given (e.g. the customer typed it wrong).
    app.post("/api/admin/gift-cards/:id/resend", requireOwner, async (req, res) => {

        const card = await loadCard(req.params.id);

        if (!card) {
            return res.status(404).json({ error: "Gift card not found." });
        }

        if (card.status !== "active") {
            return res.status(400).json({ error: "This gift card is turned off. Turn it back on first." });
        }

        const newEmail = cleanText(req.body?.email, 200).toLowerCase();

        if (newEmail && !EMAIL_PATTERN.test(newEmail)) {
            return res.status(400).json({ error: "That email address doesn't look right." });
        }

        const updates = {};

        if (newEmail) {
            if (card.send_to === "recipient") {
                updates.recipient_email = newEmail;
            } else {
                updates.buyer_email = newEmail;
            }
        }

        const target = { ...card, ...updates };
        const targetEmail = target.send_to === "recipient" ? target.recipient_email : target.buyer_email;

        if (!targetEmail || !EMAIL_PATTERN.test(String(targetEmail))) {
            return res.status(400).json({ error: "Please type the email address to send it to." });
        }

        const ok = await emailGiftCard(target, { to: target.send_to });

        if (!ok) {
            return res.status(502).json({ error: "The email couldn't be sent. Please try again in a few minutes." });
        }

        updates.sent_at = card.sent_at || new Date().toISOString();
        updates.updated_at = new Date().toISOString();

        const { data, error } = await supabaseAdmin
            .from("gift_cards")
            .update(updates)
            .eq("id", card.id)
            .select(CARD_COLUMNS)
            .single();

        if (error) {
            console.error("Gift card resend saved email but update failed:", card.id, error);
        }

        res.json({ ...(data || target), receiptUrl: giftReceiptUrl(card.id), sentTo: target.send_to === "recipient" ? target.recipient_email : target.buyer_email });

    });

    // Ashley makes a free gift card by hand (paid in cash or Venmo, a prize,
    // a gift...). She can email it now, on a day she picks, or not at all
    // (she gives the code out herself).
    app.post("/api/admin/gift-cards", requireOwner, async (req, res) => {

        const b = req.body || {};
        const errors = [];

        const amount = Number(b.amount);
        const recipientName = cleanText(b.recipientName, 100);
        const recipientEmail = cleanText(b.recipientEmail, 200).toLowerCase();
        const fromName = cleanText(b.fromName, 100) || "Corner Barr";
        const message = cleanText(b.message, 500);
        const sendWhen = ["now", "date", "none"].includes(b.sendWhen) ? b.sendWhen : "none";
        const note = cleanText(b.note, 200);
        let sendOn = null;

        if (!Number.isFinite(amount) || toCents(amount) <= 0 || toCents(amount) > 100000) {
            errors.push("Amount must be $0.01 to $1,000.");
        } else if (Math.abs(amount * 100 - toCents(amount)) > 1e-6) {
            errors.push("Please use dollars and cents only (like 25 or 25.50).");
        }

        if (recipientEmail && !EMAIL_PATTERN.test(recipientEmail)) {
            errors.push("That email address doesn't look right.");
        }

        if (sendWhen !== "none" && !recipientEmail) {
            errors.push("Type their email address to email it (or choose \"Don't email it\").");
        }

        if (sendWhen === "date") {

            const day = cleanText(b.sendOn, 10);
            const today = todayInOregon();

            if (!isRealDate(day)) {
                errors.push("Please choose the day to send it.");
            } else if (day <= today) {
                errors.push("Pick a day after today, or choose \"Email it now\".");
            } else if (day > addDays(today, 366)) {
                errors.push("The send date must be within the next year.");
            } else {
                sendOn = day;
            }

        }

        if (errors.length > 0) {
            return res.status(400).json({ error: errors.join(" ") });
        }

        const value = centsToDollars(toCents(amount));

        let card = null;
        let lastError = null;

        for (let attempt = 0; attempt < 5 && !card; attempt++) {

            const { data, error } = await supabaseAdmin
                .from("gift_cards")
                .insert({
                    code: generateGiftCode(),
                    source: "manual",
                    amount_paid: 0,
                    bonus_amount: 0,
                    initial_balance: value,
                    balance: value,
                    buyer_name: fromName,
                    buyer_email: String(OWNER_ADDRESS).toLowerCase(),
                    send_to: "recipient",
                    recipient_name: recipientName,
                    recipient_email: recipientEmail || null,
                    message,
                    // "Don't email it": a far-off date so it's never sent by itself
                    // (the "Send now" button still works any time).
                    send_on: sendWhen === "now" ? null : (sendWhen === "date" ? sendOn : "2099-12-31")
                })
                .select(CARD_COLUMNS)
                .single();

            if (!error) {
                card = data;
            } else {
                lastError = error;
                if (error.code !== "23505") break;
            }

        }

        if (!card) {
            console.error("Making a gift card by hand failed:", lastError);
            return res.status(502).json({ error: "Could not make the gift card. Please try again." });
        }

        const { error: historyError } = await supabaseAdmin.from("gift_card_transactions").insert({
            gift_card_id: card.id,
            kind: "adjust",
            amount: value,
            balance_after: value,
            note: note ? `Made by hand: ${note}` : "Made by hand in Manage Shop"
        });

        if (historyError) {
            console.error("Gift card history not saved (card is fine):", card.id, historyError);
        }

        let emailed = false;

        if (sendWhen === "now") {
            emailed = await sendGiftCardIfUnsent(card.id);
        }

        res.json({ ...card, emailed, receiptUrl: null });

    });

    // Switch a card off (lost/stolen) or back on.
    app.post("/api/admin/gift-cards/:id/status", requireOwner, async (req, res) => {

        const status = req.body?.status;

        if (status !== "active" && status !== "disabled") {
            return res.status(400).json({ error: "Status must be active or disabled." });
        }

        const card = await loadCard(req.params.id);

        if (!card) {
            return res.status(404).json({ error: "Gift card not found." });
        }

        const { data, error } = await supabaseAdmin
            .from("gift_cards")
            .update({ status, updated_at: new Date().toISOString() })
            .eq("id", card.id)
            .select(CARD_COLUMNS)
            .single();

        if (error) {
            console.error("Gift card status change failed:", error);
            return res.status(502).json({ error: "Could not change the gift card." });
        }

        res.json({ ...data, receiptUrl: giftReceiptUrl(card.id) });

    });

    // Oregon law: a balance under $5 can be paid out in cash. Ashley pays the
    // customer (cash, Venmo, PayPal...) and this sets the card to $0.
    app.post("/api/admin/gift-cards/:id/cashout", requireOwner, async (req, res) => {

        const card = await loadCard(req.params.id);

        if (!card) {
            return res.status(404).json({ error: "Gift card not found." });
        }

        const { data, error } = await supabaseAdmin.rpc("gift_card_cashout", {
            p_card_id: card.id,
            p_note: cleanText(req.body?.note, 200) || "Paid out in cash"
        });

        if (error) {
            if (rpcErrorText(error).includes("CASHOUT_NOT_ALLOWED")) {
                return res.status(400).json({ error: "Cash out is only for balances under $5.00." });
            }
            console.error("Gift card cash out failed:", error);
            return res.status(502).json({ error: "Could not cash out this gift card." });
        }

        res.json(data);

    });

}

module.exports = {
    awardGiveawayIfEarned,
    getGiveaway,
    registerGiftCardRoutes,
    startGiftCardSender,
    resolveGiftCard,
    redeemGiftCard,
    creditGiftCard,
    restoreGiftCard,
    linkRedeemToOrder,
    normalizeGiftCode,
    maskGiftCode,
    generateGiftCode,
    validatePurchase,
    bonusFor,
    isDue,
    sendDueGiftCards,
    GiftCardError,
    CODE_PATTERN,
    DEFAULT_SETTINGS
};
