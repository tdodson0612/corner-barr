// data/discounts.js
//
// DISCOUNT CODES
//
// Ashley creates codes in Manage Shop > Discounts. A customer types a code
// at checkout and the server (never the browser) works out the discount.
//
// How a code works:
//   - Percent off (e.g. 10%) or dollars off (e.g. $5), on the ITEMS only.
//     Shipping is never discounted.
//   - One code per order.
//   - Optional: start date, end date, minimum order, a limit on total uses,
//     "once per customer", and "first order only" (needs an account).
//   - One code can be the WELCOME code: the site advertises it ("Create an
//     account and get 10% off your first order") and fills it in by itself
//     at checkout for logged-in customers who haven't ordered before.
//   - Subscription boxes are not discounted.
//
// How it's saved on an order:
//   orders.subtotal         = what the customer actually paid for the items
//                             (AFTER the discount). Everything that adds
//                             subtotal + shipping (refunds, emails, sales
//                             records) stays correct with no other changes.
//   orders.discount_code    = the code used (or null)
//   orders.discount_amount  = how much it took off (0 when no code)
//   Each item in orders.items keeps its regular price.

const CODE_PATTERN = /^[A-Z0-9_-]{3,30}$/;
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const CODE_COLUMNS = "id, code, note, discount_type, discount_value, min_order, starts_on, ends_on, max_uses, once_per_customer, first_order_only, is_welcome, is_active, created_at, updated_at";

// A customer-facing problem with a code (bad code, expired, etc.). The
// message is safe to show at checkout.
class DiscountError extends Error {
    constructor(message) {
        super(message);
        this.name = "DiscountError";
        this.isDiscountError = true;
    }
}

function normalizeCode(value) {
    return typeof value === "string" ? value.trim().toUpperCase().replace(/\s+/g, "") : "";
}

function toCents(value) {
    return Math.round(Number(value) * 100);
}

function centsToDollars(cents) {
    return Math.round(cents) / 100;
}

function moneyText(value) {
    return `$${Number(value).toFixed(2)}`;
}

// Today's date in Oregon, as "YYYY-MM-DD" (so a code ending Feb 14 works
// all day Feb 14, Pacific time).
function todayInOregon() {
    return new Intl.DateTimeFormat("en-CA", {
        timeZone: "America/Los_Angeles",
        year: "numeric",
        month: "2-digit",
        day: "2-digit"
    }).format(new Date());
}

// Escapes % and _ so an email is matched exactly (not as a pattern).
function exactIlike(value) {
    return String(value).replace(/[\\%_]/g, "\\$&");
}

// What customers see, e.g. "10% off" or "$5.00 off".
function describeOffer(row) {
    return row.discount_type === "percent"
        ? `${Number(row.discount_value)}% off`
        : `${moneyText(row.discount_value)} off`;
}

/**
 * How much a code takes off, in cents, for an items total (in cents).
 * The items always cost at least $1.00 after the discount (PayPal can't
 * take a $0 payment, and a code should never make an order free).
 */
function discountCentsFor(row, itemsCents) {

    let cents;

    if (row.discount_type === "percent") {
        cents = Math.round(itemsCents * Number(row.discount_value) / 100);
    } else {
        cents = toCents(row.discount_value);
    }

    return Math.max(0, Math.min(cents, itemsCents - 100));

}


/* =========================================
   VALIDATING A CODE FROM THE ADMIN FORM
========================================= */

function validateCodeInput(body, { creating }) {

    const errors = [];
    const clean = {};

    const code = normalizeCode(body.code);

    if (creating || body.code !== undefined) {
        if (!CODE_PATTERN.test(code)) {
            errors.push("The code must be 3 to 30 letters or numbers (dashes and underscores are OK, no spaces).");
        } else {
            clean.code = code;
        }
    }

    clean.note = typeof body.note === "string" ? body.note.trim().substring(0, 200) : "";

    const type = body.discount_type;

    if (type !== "percent" && type !== "amount") {
        errors.push("Choose percent off or dollars off.");
    } else {
        clean.discount_type = type;
    }

    const value = Number(body.discount_value);

    if (!Number.isFinite(value) || value <= 0) {
        errors.push("Enter how much the discount is (more than 0).");
    } else if (type === "percent" && (value > 90 || !Number.isInteger(value))) {
        errors.push("Percent off must be a whole number from 1 to 90.");
    } else if (type === "amount" && value > 10000) {
        errors.push("Dollars off is too large.");
    } else {
        clean.discount_value = Math.round(value * 100) / 100;
    }

    const optionalMoney = (raw, label) => {
        if (raw === null || raw === undefined || raw === "") {
            return null;
        }
        const n = Number(raw);
        if (!Number.isFinite(n) || n < 0 || n > 100000) {
            errors.push(`${label} must be a dollar amount, or left blank.`);
            return null;
        }
        return Math.round(n * 100) / 100;
    };

    clean.min_order = optionalMoney(body.min_order, "Minimum order");

    const optionalDate = (raw, label) => {
        if (raw === null || raw === undefined || raw === "") {
            return null;
        }
        if (!DATE_PATTERN.test(String(raw)) || Number.isNaN(Date.parse(`${raw}T00:00:00Z`))) {
            errors.push(`${label} must be a date, or left blank.`);
            return null;
        }
        return String(raw);
    };

    clean.starts_on = optionalDate(body.starts_on, "Start date");
    clean.ends_on = optionalDate(body.ends_on, "End date");

    if (clean.starts_on && clean.ends_on && clean.ends_on < clean.starts_on) {
        errors.push("The end date can't be before the start date.");
    }

    if (body.max_uses === null || body.max_uses === undefined || body.max_uses === "") {
        clean.max_uses = null;
    } else {
        const n = Number(body.max_uses);
        if (!Number.isInteger(n) || n < 1 || n > 1000000) {
            errors.push("Total uses must be a whole number, or left blank for no limit.");
        } else {
            clean.max_uses = n;
        }
    }

    clean.once_per_customer = body.once_per_customer === true;
    clean.is_welcome = body.is_welcome === true;
    // The welcome code is always first-order-only.
    clean.first_order_only = body.first_order_only === true || clean.is_welcome;
    clean.is_active = body.is_active === true;

    return { errors, clean };

}


/* =========================================
   HELPERS USED BY CHECKOUT (server.js)
========================================= */

function createDiscountHelpers({ supabaseAdmin }) {

    async function findCode(code) {

        const { data, error } = await supabaseAdmin
            .from("discount_codes")
            .select(CODE_COLUMNS)
            .eq("code", code)
            .maybeSingle();

        if (error) {
            console.error("Discount code lookup failed:", error);
            throw new Error("Could not check that code right now. Please try again.");
        }

        return data;

    }

    async function countOrders(filter) {

        let query = supabaseAdmin
            .from("orders")
            .select("id", { count: "exact", head: true });

        query = filter(query);

        const { count, error } = await query;

        if (error) {
            console.error("Discount order count failed:", error);
            throw new Error("Could not check that code right now. Please try again.");
        }

        return count || 0;

    }

    // Has this person ordered before (by account or by email)?
    async function hasOrderedBefore(userId, email) {

        if (userId) {
            const byUser = await countOrders(q => q.eq("user_id", userId));
            if (byUser > 0) return true;
        }

        if (email) {
            const byEmail = await countOrders(q => q.ilike("customer_email", exactIlike(email)));
            if (byEmail > 0) return true;
        }

        return false;

    }

    // Has this person already used this code?
    async function hasUsedCode(code, userId, email) {

        if (userId) {
            const byUser = await countOrders(q => q.eq("discount_code", code).eq("user_id", userId));
            if (byUser > 0) return true;
        }

        if (email) {
            const byEmail = await countOrders(q => q.eq("discount_code", code).ilike("customer_email", exactIlike(email)));
            if (byEmail > 0) return true;
        }

        return false;

    }

    /**
     * Works out the discount for a code.
     *
     *   rawCode     what the customer typed (any case)
     *   itemsTotal  the server-priced items total in dollars (from priceCart)
     *   userId      the logged-in customer's id, or null for guests
     *   email       the checkout email (may be blank)
     *   checkLimits true while the customer is still shopping. false at
     *               capture time: PayPal has already approved the discounted
     *               amount, so a code that hit its limit a second ago is
     *               still honored for this order.
     *
     * Returns null when no code was entered, otherwise
     *   { code, discountAmount, offer }
     * Throws a DiscountError (with a message for the customer) if the code
     * can't be used.
     */
    async function resolveDiscount({ rawCode, itemsTotal, userId, email, checkLimits }) {

        const code = normalizeCode(rawCode);

        if (!code) {
            return null;
        }

        if (!CODE_PATTERN.test(code)) {
            throw new DiscountError("That code isn't valid.");
        }

        const row = await findCode(code);

        if (!row || !row.is_active) {
            throw new DiscountError("That code isn't valid.");
        }

        const cleanEmail = typeof email === "string" && EMAIL_PATTERN.test(email.trim()) ? email.trim() : "";

        if (checkLimits) {

            const today = todayInOregon();

            if (row.starts_on && today < row.starts_on) {
                throw new DiscountError("That code isn't active yet.");
            }

            if (row.ends_on && today > row.ends_on) {
                throw new DiscountError("That code has expired.");
            }

            if (row.min_order !== null && row.min_order !== undefined && toCents(itemsTotal) < toCents(row.min_order)) {
                throw new DiscountError(`That code needs ${moneyText(row.min_order)} or more in items (before shipping).`);
            }

            if (row.first_order_only) {

                if (!userId) {
                    throw new DiscountError("That code is for your first order with an account. Please log in or create an account to use it.");
                }

                if (await hasOrderedBefore(userId, cleanEmail)) {
                    throw new DiscountError("That code is only for your first order.");
                }

            }

            if (row.once_per_customer) {

                if (!userId && !cleanEmail) {
                    throw new DiscountError("Please fill in your email above before using that code.");
                }

                if (await hasUsedCode(code, userId, cleanEmail)) {
                    throw new DiscountError("You've already used that code.");
                }

            }

            if (row.max_uses !== null && row.max_uses !== undefined) {

                const used = await countOrders(q => q.eq("discount_code", code));

                if (used >= Number(row.max_uses)) {
                    throw new DiscountError("Sorry, that code has been used up.");
                }

            }

        }

        const discountCents = discountCentsFor(row, toCents(itemsTotal));

        if (discountCents <= 0) {
            throw new DiscountError("That code doesn't take anything off this order.");
        }

        return {
            code,
            discountAmount: centsToDollars(discountCents),
            offer: describeOffer(row)
        };

    }

    // The active welcome code, if Ashley has one switched on (and it's
    // within its dates).
    async function getWelcomeCode() {

        const { data, error } = await supabaseAdmin
            .from("discount_codes")
            .select(CODE_COLUMNS)
            .eq("is_welcome", true)
            .eq("is_active", true)
            .limit(1);

        if (error) {
            console.error("Welcome code lookup failed:", error);
            return null;
        }

        const row = data && data[0];

        if (!row) {
            return null;
        }

        const today = todayInOregon();

        if ((row.starts_on && today < row.starts_on) || (row.ends_on && today > row.ends_on)) {
            return null;
        }

        return row;

    }

    return { resolveDiscount, getWelcomeCode, hasOrderedBefore };

}


/* =========================================
   ORDER TOTALS WITH A DISCOUNT
   Everything in cents so the numbers sent to PayPal always add up.
========================================= */

// giftCard (optional) = { amount } from data/giftCards.js. The gift card
// pays part (or all) of the grand total; amountDue is what's left for PayPal.
function orderTotals(itemsTotal, shippingCost, discount, giftCard) {

    const itemsCents = toCents(itemsTotal);
    const shippingCents = toCents(shippingCost);
    const discountCents = discount ? Math.min(toCents(discount.discountAmount), itemsCents) : 0;

    const chargedItemsCents = itemsCents - discountCents;
    const grandCents = chargedItemsCents + shippingCents;
    const giftCents = giftCard ? Math.max(0, Math.min(toCents(giftCard.amount), grandCents)) : 0;

    return {
        itemsTotal: centsToDollars(itemsCents),
        discountAmount: centsToDollars(discountCents),
        chargedItems: centsToDollars(chargedItemsCents),
        shippingCost: centsToDollars(shippingCents),
        grandTotal: centsToDollars(grandCents),
        giftCardAmount: centsToDollars(giftCents),
        amountDue: centsToDollars(grandCents - giftCents)
    };

}

// The amount block for a PayPal order. PayPal requires
// value = item_total + shipping - discount.
// When a gift card pays part of the order, only the amount left to pay is
// sent (no breakdown, and no item list; see paypalItemsFor), which PayPal
// always accepts.
function paypalAmount(totals) {

    if (totals.giftCardAmount > 0) {
        return {
            currency_code: "USD",
            value: totals.amountDue.toFixed(2)
        };
    }

    const breakdown = {
        item_total: { currency_code: "USD", value: totals.itemsTotal.toFixed(2) },
        shipping: { currency_code: "USD", value: totals.shippingCost.toFixed(2) }
    };

    if (totals.discountAmount > 0) {
        breakdown.discount = { currency_code: "USD", value: totals.discountAmount.toFixed(2) };
    }

    return {
        currency_code: "USD",
        value: totals.grandTotal.toFixed(2),
        breakdown
    };

}

// The total PayPal actually captured, in dollars (or null if not found).
function capturedTotal(capture) {

    const captures = (capture?.purchase_units || []).flatMap(unit => unit?.payments?.captures || []);
    const values = captures
        .map(c => c?.amount?.value)
        .filter(v => v !== undefined && v !== null && Number.isFinite(Number(v)));

    if (values.length === 0) {
        return null;
    }

    return centsToDollars(values.reduce((sum, v) => sum + toCents(v), 0));

}

/**
 * The order columns to save for the money side of an order. Uses what
 * PayPal actually captured as the final word: if it somehow differs from
 * what we expected, the order is saved with PayPal's amount (so refunds
 * and records match the real payment) and a warning is logged.
 */
function orderMoneyColumns(totals, discount, capture, paypalOrderId, giftCard) {

    let chargedItems = totals.chargedItems;
    let discountAmount = totals.discountAmount;

    const giftCents = toCents(totals.giftCardAmount || 0);
    // What PayPal should have taken (the gift card paid the rest).
    const expectedPaypal = totals.amountDue !== undefined ? totals.amountDue : totals.grandTotal;

    const captured = capture ? capturedTotal(capture) : null;

    if (captured !== null && toCents(captured) !== toCents(expectedPaypal)) {

        console.error(
            "WARNING — PayPal captured a different total than expected. Saving PayPal's amount.",
            "PayPal order:", paypalOrderId, "expected:", expectedPaypal, "captured:", captured
        );

        const itemsPaidCents = Math.max(0, toCents(captured) + giftCents - toCents(totals.shippingCost));
        chargedItems = centsToDollars(itemsPaidCents);
        discountAmount = centsToDollars(Math.max(0, toCents(totals.itemsTotal) - itemsPaidCents));

    }

    const columns = {
        subtotal: chargedItems,
        shipping_cost: totals.shippingCost,
        discount_code: discount && discountAmount > 0 ? discount.code : null,
        discount_amount: discountAmount
    };

    // Only added when a gift card was used, so orders without one save
    // exactly as before.
    if (giftCard && giftCents > 0) {
        columns.gift_card_id = giftCard.id;
        columns.gift_card_code = giftCard.code;
        columns.gift_card_amount = centsToDollars(giftCents);
    }

    return columns;

}


/* =========================================
   ROUTES
========================================= */

function registerDiscountRoutes(app, { requireOwner, supabaseAdmin, getAuthContext, priceCart, helpers }) {

    // Simple per-visitor limit on code checks, so nobody can guess codes
    // by trying thousands of them.
    const attempts = new Map();
    const WINDOW = 15 * 60 * 1000;
    const LIMIT = 60;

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
                if (times.every(t => now - t >= WINDOW)) {
                    attempts.delete(k);
                }
            }
        }

        return recent.length > LIMIT;

    }

    // Checkout: check a code and see how much it takes off.
    app.post("/api/discounts/check", async (req, res) => {

        try {

            if (tooManyChecks(req)) {
                return res.status(429).json({ error: "Too many tries. Please wait a few minutes and try again." });
            }

            const { code, cart, email } = req.body || {};
            const auth = await getAuthContext(req);
            const { total } = await priceCart(cart);

            const discount = await helpers.resolveDiscount({
                rawCode: code,
                itemsTotal: total,
                userId: auth ? auth.user.id : null,
                email,
                checkLimits: true
            });

            if (!discount) {
                return res.status(400).json({ error: "Please type a code." });
            }

            res.json(discount);

        } catch (err) {

            if (err.isDiscountError) {
                return res.status(400).json({ error: err.message });
            }

            console.error("Discount check failed:", err);
            res.status(400).json({ error: err.message || "Could not check that code." });

        }

    });

    // The welcome offer, so the site can advertise it. For a logged-in
    // customer it also says whether they can still use it (no orders yet),
    // so checkout can fill it in for them.
    app.get("/api/discounts/welcome", async (req, res) => {

        try {

            const row = await helpers.getWelcomeCode();

            if (!row) {
                return res.json({ active: false });
            }

            const result = {
                active: true,
                offer: describeOffer(row),
                minOrder: row.min_order
            };

            const auth = await getAuthContext(req);

            if (auth) {
                const orderedBefore = await helpers.hasOrderedBefore(auth.user.id, auth.user.email || "");
                result.eligible = !orderedBefore;
                // Only tell the code to someone who can actually use it.
                if (result.eligible) {
                    result.code = row.code;
                }
            }

            res.json(result);

        } catch (err) {
            console.error("Welcome offer lookup failed:", err);
            res.json({ active: false });
        }

    });

    /* ---------- Manage Shop > Discounts (owner only) ---------- */

    async function usageByCode() {

        // Every order that used a code: count, sales, and discount given.
        const usage = {};
        const pageSize = 1000;

        for (let from = 0; from < 100000; from += pageSize) {

            const { data, error } = await supabaseAdmin
                .from("orders")
                .select("discount_code, discount_amount, subtotal, shipping_cost")
                .not("discount_code", "is", null)
                .range(from, from + pageSize - 1);

            if (error) {
                throw error;
            }

            for (const row of data || []) {
                const u = usage[row.discount_code] || (usage[row.discount_code] = { uses: 0, sales: 0, discountGiven: 0 });
                u.uses += 1;
                u.sales += Number(row.subtotal || 0) + Number(row.shipping_cost || 0);
                u.discountGiven += Number(row.discount_amount || 0);
            }

            if (!data || data.length < pageSize) {
                break;
            }

        }

        for (const u of Object.values(usage)) {
            u.sales = Math.round(u.sales * 100) / 100;
            u.discountGiven = Math.round(u.discountGiven * 100) / 100;
        }

        return usage;

    }

    app.get("/api/admin/discounts", requireOwner, async (req, res) => {

        try {

            const { data, error } = await supabaseAdmin
                .from("discount_codes")
                .select(CODE_COLUMNS)
                .order("created_at", { ascending: false });

            if (error) {
                throw error;
            }

            const usage = await usageByCode();

            res.json((data || []).map(row => ({
                ...row,
                usage: usage[row.code] || { uses: 0, sales: 0, discountGiven: 0 }
            })));

        } catch (err) {
            console.error("Could not load discount codes:", err);
            res.status(502).json({ error: "Could not load discount codes." });
        }

    });

    async function saveCode(req, res, creating) {

        const { errors, clean } = validateCodeInput(req.body || {}, { creating });

        if (errors.length > 0) {
            return res.status(400).json({ error: errors.join(" ") });
        }

        // Only one welcome code at a time: switching one on as the welcome
        // code takes that job away from any other code.
        if (clean.is_welcome) {

            let clear = supabaseAdmin
                .from("discount_codes")
                .update({ is_welcome: false, updated_at: new Date().toISOString() })
                .eq("is_welcome", true);

            if (!creating) {
                clear = clear.neq("id", req.params.id);
            }

            const { error: clearError } = await clear;

            if (clearError) {
                console.error("Could not clear the old welcome code:", clearError);
                return res.status(502).json({ error: "Could not save the code." });
            }

        }

        const query = creating
            ? supabaseAdmin.from("discount_codes").insert(clean).select(CODE_COLUMNS).single()
            : supabaseAdmin.from("discount_codes")
                .update({ ...clean, updated_at: new Date().toISOString() })
                .eq("id", req.params.id)
                .select(CODE_COLUMNS)
                .maybeSingle();

        const { data, error } = await query;

        if (error) {
            if (error.code === "23505") {
                return res.status(409).json({ error: `There's already a code called ${clean.code}.` });
            }
            console.error("Could not save discount code:", error);
            return res.status(502).json({ error: "Could not save the code." });
        }

        if (!data) {
            return res.status(404).json({ error: "Code not found." });
        }

        res.status(creating ? 201 : 200).json(data);

    }

    app.post("/api/admin/discounts", requireOwner, (req, res) => saveCode(req, res, true));

    app.put("/api/admin/discounts/:id", requireOwner, (req, res) => {

        if (!UUID_PATTERN.test(String(req.params.id || ""))) {
            return res.status(404).json({ error: "Code not found." });
        }

        // The code itself can't be renamed once made (orders refer to it).
        // To change it, make a new code and switch this one off.
        if (req.body) {
            delete req.body.code;
        }

        return saveCode(req, res, false);

    });

    app.delete("/api/admin/discounts/:id", requireOwner, async (req, res) => {

        if (!UUID_PATTERN.test(String(req.params.id || ""))) {
            return res.status(404).json({ error: "Code not found." });
        }

        const { data, error } = await supabaseAdmin
            .from("discount_codes")
            .delete()
            .eq("id", req.params.id)
            .select("id");

        if (error) {
            console.error("Could not delete discount code:", error);
            return res.status(502).json({ error: "Could not delete the code." });
        }

        if (!data || data.length === 0) {
            return res.status(404).json({ error: "Code not found." });
        }

        res.status(204).end();

    });

}

module.exports = {
    createDiscountHelpers,
    registerDiscountRoutes,
    orderTotals,
    paypalAmount,
    orderMoneyColumns,
    normalizeCode,
    describeOffer,
    validateCodeInput,
    discountCentsFor,
    DiscountError
};
