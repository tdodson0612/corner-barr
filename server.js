require("dotenv").config();

const express = require("express");
const path = require("path");
const { priceCart } = require("./data/pricing");
const { resolveShippingCost } = require("./data/shipping");
const { supabaseAdmin } = require("./data/supabase");
const { createCategoryHelpers, registerCategoryRoutes } = require("./data/categories");
const categoryHelpers = createCategoryHelpers(supabaseAdmin);
const { getCategories, categoryLabel, categoryExists } = categoryHelpers;
const localOptions = require("./data/products.json");
const vault = require("./data/vault");
const { checkStockAvailability, decrementStockForOrder } = require("./data/inventory");
const { hasUserPurchasedProduct, getMostRecentCustomerName, getProductReviewSummary } = require("./data/reviews");
const { createNotification, notifyOrderStatusChange, notifyOrderReceived, notifyOwnerOfNewOrder, notifyWishlistersOfStockChange, notifyCustomerOfRefund } = require("./data/notifications");
const { getSimilarProducts, getRecommendationsForUser } = require("./data/recommendations");
const { emailOwnerNewOrder, emailCustomerOrderReceived, emailCustomerShipped } = require("./data/email");
const { createSubscriptionBilling, registerSubscriptionBillingRoutes } = require("./data/subscriptionBilling");
const { createDiscountHelpers, registerDiscountRoutes, orderTotals, paypalAmount, orderMoneyColumns } = require("./data/discounts");
const discountHelpers = createDiscountHelpers({ supabaseAdmin });
const { getPickupSettings, isPickupReady, registerPickupRoutes } = require("./data/pickup");
const { registerReceiptRoutes, receiptUrl, receiptNumber } = require("./data/receipts");
const giftCards = require("./data/giftCards");

// Adds the printable receipt link and receipt number to orders sent to the
// browser (My Orders, Manage Shop > Orders).
function withReceipt(order) {
    return order && order.id
        ? { ...order, receipt_url: receiptUrl(order.id), receipt_number: receiptNumber(order.id) }
        : order;
}

const app = express();
app.use(express.json());
app.use(express.static(path.join(__dirname, "public")));

const PORT = process.env.PORT || 3000;

const PAYPAL_CLIENT_ID = process.env.PAYPAL_CLIENT_ID;
const PAYPAL_CLIENT_SECRET = process.env.PAYPAL_CLIENT_SECRET;
const PAYPAL_MODE = (process.env.PAYPAL_MODE || "sandbox").toLowerCase();
const PAYEE_EMAIL = process.env.PAYPAL_PAYEE_EMAIL || null;
const PAYPAL_WEBHOOK_ID = process.env.PAYPAL_WEBHOOK_ID || null;

const PAYPAL_API_BASE =
    PAYPAL_MODE === "live"
        ? "https://api-m.paypal.com"
        : "https://api-m.sandbox.paypal.com";

if (!PAYPAL_CLIENT_ID || !PAYPAL_CLIENT_SECRET) {
    console.warn(
        "\n⚠️  PAYPAL_CLIENT_ID / PAYPAL_CLIENT_SECRET are not set.\n" +
        "   Copy .env.example to .env and fill in your PayPal REST app credentials.\n"
    );
}

const SUPABASE_ANON_KEY = process.env.SUPABASE_ANON_KEY;

/* =========================================
   PAYPAL AUTH (cached access token)
========================================= */

let cachedToken = null;
let cachedTokenExpiry = 0;

async function getPayPalAccessToken() {
    if (cachedToken && Date.now() < cachedTokenExpiry) {
        return cachedToken;
    }

    const credentials = Buffer.from(
        `${PAYPAL_CLIENT_ID}:${PAYPAL_CLIENT_SECRET}`
    ).toString("base64");

    const response = await fetch(`${PAYPAL_API_BASE}/v1/oauth2/token`, {
        method: "POST",
        headers: {
            Authorization: `Basic ${credentials}`,
            "Content-Type": "application/x-www-form-urlencoded"
        },
        body: "grant_type=client_credentials"
    });

    if (!response.ok) {
        const text = await response.text();
        throw new Error(`PayPal auth failed: ${response.status} ${text}`);
    }

    const data = await response.json();

    cachedToken = data.access_token;
    // Refresh a little early to be safe.
    cachedTokenExpiry = Date.now() + (data.expires_in - 60) * 1000;

    return cachedToken;
}

// Pulls the actual PayPal capture ID out of a capture response, needed
// to issue a refund. Distinct from the order ID.
function extractCaptureId(capture) {
    return capture?.purchase_units?.[0]?.payments?.captures?.[0]?.id || null;
}

/**
 * Fully refunds a PayPal capture. Used only for the rare case where
 * payment succeeds but an item sold out to someone else in the same
 * instant — we'd rather instantly give the money back than silently
 * accept an order we can't fulfill.
 */
async function refundCapture(captureId, accessToken) {

    const response = await fetch(`${PAYPAL_API_BASE}/v2/payments/captures/${captureId}/refund`, {
        method: "POST",
        headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${accessToken}`
        },
        body: JSON.stringify({})
    });

    const data = await response.json();

    if (!response.ok) {
        console.error("PayPal refund failed:", data);
        throw new Error("Could not automatically refund this payment.");
    }

    return data;

}

/**
 * Finds a PayPal customer ID already on file for this user, if any — so
 * saving a second payment method links to the same PayPal customer
 * record instead of creating a separate one each time.
 */
async function findExistingPaypalCustomerId(userId) {

    const { data } = await supabaseAdmin
        .from("saved_payment_methods")
        .select("paypal_customer_id")
        .eq("user_id", userId)
        .limit(1)
        .maybeSingle();

    return data ? data.paypal_customer_id : null;

}

/**
 * After a capture, checks whether PayPal was asked to vault the payment
 * source and, if so, records what we know. PayPal may finish vaulting
 * immediately (status VAULTED) or a moment later (status APPROVED, with
 * the actual vault ID arriving via webhook shortly after).
 */
async function recordVaultResultIfPresent(userId, capture) {

    const vaultInfo = capture?.payment_source?.paypal?.attributes?.vault;

    if (!vaultInfo) {
        return;
    }

    const customerId = capture?.payment_source?.paypal?.attributes?.customer?.id
        || capture?.payment_source?.paypal?.attributes?.vault?.customer?.id;

    if (!customerId) {
        return;
    }

    const summary = vault.summarizePaymentSource(capture.payment_source);

    if (vaultInfo.status === "VAULTED" && vaultInfo.id) {

        await supabaseAdmin
            .from("saved_payment_methods")
            .upsert(
                {
                    user_id: userId,
                    paypal_customer_id: customerId,
                    vault_id: vaultInfo.id,
                    status: "saved",
                    method_type: summary.methodType,
                    paypal_email: summary.paypalEmail || null
                },
                { onConflict: "vault_id" }
            );

    } else if (vaultInfo.status === "APPROVED") {

        // Vault ID isn't known yet — save a pending placeholder. The
        // webhook handler (or the manual /sync endpoint) will find this
        // row by customer ID and fill in the vault ID once PayPal finishes.
        const { data: existingPending } = await supabaseAdmin
            .from("saved_payment_methods")
            .select("id")
            .eq("user_id", userId)
            .eq("paypal_customer_id", customerId)
            .is("vault_id", null)
            .maybeSingle();

        if (!existingPending) {
            await supabaseAdmin
                .from("saved_payment_methods")
                .insert({
                    user_id: userId,
                    paypal_customer_id: customerId,
                    status: "pending",
                    method_type: summary.methodType
                });
        }

    }

}

/**
 * Validates the shipping address fields on a customer object. Used as a
 * defense-in-depth check server-side — the checkout form already marks
 * these fields "required" in the browser, so this should only ever catch
 * a tampered or malformed request.
 */
function validateShippingAddress(customer) {

    const errors = [];

    if (!customer || typeof customer !== "object") {
        return ["A shipping address is required."];
    }

    if (typeof customer.address1 !== "string" || !customer.address1.trim()) {
        errors.push("Street address is required.");
    }

    if (typeof customer.city !== "string" || !customer.city.trim()) {
        errors.push("City is required.");
    }

    if (typeof customer.state !== "string" || !customer.state.trim()) {
        errors.push("State is required.");
    }

    if (typeof customer.zip !== "string" || !customer.zip.trim()) {
        errors.push("ZIP code is required.");
    }

    return errors;

}

/* =========================================
   LOCAL PICKUP
   A customer can choose "Pick up at the shop" instead of shipping. A
   pickup order has no shipping charge, needs no address, and is saved
   with fulfillment = 'pickup'. Its statuses read differently for the
   customer: processing = "Getting it ready", shipped = "Ready for
   pickup", delivered = "Picked up".
========================================= */

function isPickupRequest(fulfillment) {
    return fulfillment === "pickup";
}

// Shipping cost for an order: $0 for pickup, otherwise the normal
// shipping rules (free-shipping thresholds or the chosen method).
async function resolveFulfillment(fulfillment, categoryTotals, shippingMethodId) {

    if (isPickupRequest(fulfillment)) {

        // Only when Ashley has pickup switched on (Manage Shop > Shipping).
        if (!isPickupReady(await getPickupSettings())) {
            throw new Error("Local pickup isn't available right now. Please choose shipping.");
        }

        return { shippingCost: 0, shippingMethodName: "Local Pickup", fulfillment: "pickup" };
    }

    const { shippingCost, shippingMethodName } = await resolveShippingCost(categoryTotals, shippingMethodId);

    return { shippingCost, shippingMethodName, fulfillment: "ship" };

}

// Builds the address columns for an orders insert from a customer object,
// trimming and capping lengths, and normalizing blanks to null.
function buildAddressColumns(customer) {

    const clean = value => (typeof value === "string" && value.trim())
        ? value.trim().substring(0, 200)
        : null;

    return {
        customer_address1: clean(customer?.address1),
        customer_address2: clean(customer?.address2),
        customer_city: clean(customer?.city),
        customer_state: customer?.state ? customer.state.trim().substring(0, 50).toUpperCase() : null,
        customer_zip: clean(customer?.zip)
    };

}

/* =========================================
   CONFIG (public keys only — safe to expose to the browser)
========================================= */

app.get("/api/config", (req, res) => {
    res.json({
        paypalClientId: PAYPAL_CLIENT_ID || null,
        paypalMode: PAYPAL_MODE,
        supabaseUrl: process.env.SUPABASE_URL || null,
        supabaseAnonKey: SUPABASE_ANON_KEY || null
    });
});

/* =========================================
   PRODUCTS (public read, from Supabase)
========================================= */

function mapProductRow(row) {

    const base = {
        id: row.id,
        name: row.name,
        description: row.description,
        price: Number(row.price),
        image_url: row.image_url || null,
        categoryKey: row.category,
        category: categoryLabel(row.category),
        stock: Number.isFinite(Number(row.stock)) ? Number(row.stock) : 0,
        variations: Array.isArray(row.variations) ? row.variations : [],
        allowPhotoEngraving: row.allow_photo_engraving === true,
        photoEngravingPrice: Number(row.photo_engraving_price || 0)
    };

    if (row.category === "cutting_board") {
        return { ...base, boardClass: row.placeholder_class || null };
    }
    if (row.category === "soap_candle") {
        return { ...base, productClass: row.placeholder_class || null };
    }
    if (row.category === "holiday") {
        return { ...base, holidayText: row.placeholder_text || null };
    }
    return base;

}

app.get("/api/products", async (req, res) => {
    try {
        const categoryList = await getCategories();

        const { data, error } = await supabaseAdmin
            .from("products")
            .select("*")
            .order("created_at", { ascending: true });

        if (error) {
            console.error("Could not load products:", error);
            return res.status(502).json({ error: "Could not load products." });
        }

        const cuttingBoards = [];
        const soapCandles = [];
        const holidayProducts = [];
        const resinCrafts = [];
        const jewelryItems = [];

        // Every category (in shop order) with its products. The shop page
        // builds its sections from this, so new categories appear on
        // their own. The fixed lists above are kept for older pages.
        const productsByCategory = new Map(categoryList.map(c => [c.key, []]));

        for (const row of data) {

            const mapped = mapProductRow(row);

            if (productsByCategory.has(row.category)) {
                productsByCategory.get(row.category).push(mapped);
            }

            if (row.category === "cutting_board") {
                cuttingBoards.push(mapped);
            } else if (row.category === "soap_candle") {
                soapCandles.push(mapped);
            } else if (row.category === "holiday") {
                holidayProducts.push(mapped);
            } else if (row.category === "resin_craft") {
                resinCrafts.push(mapped);
            } else if (row.category === "jewelry") {
                jewelryItems.push(mapped);
            }
        }

        res.json({
            cuttingBoards,
            soapCandles,
            holidayProducts,
            resinCrafts,
            jewelryItems,
            categories: categoryList.map(c => ({
                key: c.key,
                name: c.name,
                description: c.description,
                anchor: c.anchor,
                products: productsByCategory.get(c.key) || []
            })),
            engravingStyles: localOptions.engravingStyles
        });

    } catch (err) {
        console.error(err);
        res.status(500).json({ error: "Could not load products." });
    }
});

// Single product, used by the item detail page.
app.get("/api/products/:id", async (req, res) => {
    try {
        await getCategories();

        const { data, error } = await supabaseAdmin
            .from("products")
            .select("*")
            .eq("id", req.params.id)
            .single();

        if (error || !data) {
            return res.status(404).json({ error: "Product not found." });
        }

        const { data: extraImages, error: imagesError } = await supabaseAdmin
            .from("product_images")
            .select("image_url")
            .eq("product_id", req.params.id)
            .order("sort_order", { ascending: true });

        if (imagesError) {
            console.error("Could not load extra product images:", imagesError);
        }

        // Cover photo always comes first, followed by any extra gallery photos.
        const images = [data.image_url, ...(extraImages || []).map(row => row.image_url)]
            .filter(Boolean);

        res.json({
            product: mapProductRow(data),
            images,
            engravingStyles: data.category === "cutting_board" ? localOptions.engravingStyles : []
        });

    } catch (err) {
        console.error(err);
        res.status(500).json({ error: "Could not load this product." });
    }
});

/* =========================================
   SEARCH (public)
   Small catalog, so the simplest correct thing is to fetch everything
   and filter/rank in Node — this automatically covers future products
   with zero extra work, and partial/case-insensitive matching for free.
========================================= */

app.get("/api/search", async (req, res) => {

    const query = (req.query.q || "").trim().toLowerCase();

    if (!query) {
        return res.json({ results: [] });
    }

    try {

        await getCategories();

        const { data, error } = await supabaseAdmin
            .from("products")
            .select("*");

        if (error) {
            console.error("Search query failed:", error);
            return res.status(502).json({ error: "Could not search products right now." });
        }

        const scored = data.map(row => {

            const name = (row.name || "").toLowerCase();
            const description = (row.description || "").toLowerCase();
            const categoryName = (categoryLabel(row.category) || "").toLowerCase();
            const tags = (row.tags || []).map(t => t.toLowerCase());

            let score = 0;

            if (name.includes(query)) score += 5;
            if (name.startsWith(query)) score += 3;
            if (tags.some(tag => tag.includes(query))) score += 3;
            if (categoryName.includes(query)) score += 2;
            if (description.includes(query)) score += 1;

            return { row, score };

        }).filter(entry => entry.score > 0);

        scored.sort((a, b) => b.score - a.score);

        const results = scored.slice(0, 20).map(entry => mapProductRow(entry.row));

        res.json({ results });

    } catch (err) {
        console.error(err);
        res.status(500).json({ error: "Could not search products right now." });
    }

});

/* =========================================
   RECOMMENDATIONS (public — personalizes automatically if logged in)
========================================= */

app.get("/api/products/:id/similar", async (req, res) => {

    try {
        await getCategories();
        const limit = Math.min(Number(req.query.limit) || 4, 12);
        const similar = await getSimilarProducts(req.params.id, limit);
        res.json(similar.map(mapProductRow));
    } catch (err) {
        console.error(err);
        res.status(500).json({ error: "Could not load similar products." });
    }

});

app.get("/api/recommendations", async (req, res) => {

    try {

        await getCategories();

        const auth = await getAuthContext(req);

        const viewedIds = (req.query.viewed || "")
            .split(",")
            .map(id => id.trim())
            .filter(Boolean);

        const excludeIds = (req.query.exclude || "")
            .split(",")
            .map(id => id.trim())
            .filter(Boolean);

        const limit = Math.min(Number(req.query.limit) || 8, 20);

        const recommendations = await getRecommendationsForUser({
            userId: auth ? auth.user.id : null,
            viewedIds,
            excludeIds,
            limit
        });

        res.json(recommendations.map(mapProductRow));

    } catch (err) {
        console.error(err);
        res.status(500).json({ error: "Could not load recommendations." });
    }

});

/* =========================================
   REVIEWS (public read, logged-in customers write their own)
========================================= */

// Review photos must be ones uploaded to the site's own review-photos
// storage, so a review can't show a picture from anywhere else online.
function cleanReviewPhotoUrl(photoUrl) {

    if (typeof photoUrl !== "string" || !photoUrl.trim()) {
        return null;
    }

    const allowedPrefix = `${process.env.SUPABASE_URL}/storage/v1/object/public/review-photos/`;
    const url = photoUrl.trim();

    return url.startsWith(allowedPrefix) && !url.includes("..") ? url : null;

}

app.get("/api/products/:id/reviews", async (req, res) => {

    try {

        const summary = await getProductReviewSummary(req.params.id);

        // Only approved reviews, and only public details (never a guest
        // reviewer's email or where they bought it).
        const { data, error } = await supabaseAdmin
            .from("reviews")
            .select("id, product_id, user_id, reviewer_name, rating, review_text, photo_url, created_at, updated_at, source, is_anonymous")
            .eq("product_id", req.params.id)
            .eq("status", "approved")
            .order("created_at", { ascending: false });

        if (error) {
            console.error(error);
            return res.status(502).json({ error: "Could not load reviews." });
        }

        const reviews = data.map(review => ({
            ...review,
            reviewer_name: review.is_anonymous ? "Anonymous" : review.reviewer_name
        }));

        res.json({ summary, reviews });

    } catch (err) {
        console.error(err);
        res.status(500).json({ error: "Could not load reviews." });
    }

});

app.post("/api/products/:id/reviews", requireLogin, async (req, res) => {

    try {

        const { rating, review_text, photo_url } = req.body;
        const productId = req.params.id;

        const ratingNumber = Number(rating);

        if (!Number.isInteger(ratingNumber) || ratingNumber < 1 || ratingNumber > 5) {
            return res.status(400).json({ error: "rating must be a whole number from 1 to 5." });
        }

        // Only allow reviewing products this customer has actually
        // ordered. Note: this only recognizes orders placed after
        // productId started being stored on each order line — earlier
        // orders won't count toward this check.
        const purchased = await hasUserPurchasedProduct(req.auth.user.id, productId);

        if (!purchased) {
            return res.status(403).json({ error: "You can only review products you've purchased." });
        }

        const reviewerName = await getMostRecentCustomerName(req.auth.user.id);

        const { data, error } = await supabaseAdmin
            .from("reviews")
            .insert({
                product_id: productId,
                user_id: req.auth.user.id,
                reviewer_name: reviewerName,
                rating: ratingNumber,
                review_text: typeof review_text === "string" ? review_text.trim().substring(0, 2000) : null,
                photo_url: cleanReviewPhotoUrl(photo_url)
            })
            .select()
            .single();

        if (error) {
            if (error.code === "23505") {
                // unique(product_id, user_id) violation
                return res.status(409).json({ error: "You've already reviewed this product. You can edit your existing review instead." });
            }
            console.error(error);
            return res.status(502).json({ error: "Could not save your review." });
        }

        res.status(201).json(data);

    } catch (err) {
        console.error(err);
        res.status(500).json({ error: "Could not save your review." });
    }

});

app.put("/api/reviews/:id", requireLogin, async (req, res) => {

    try {

        const { rating, review_text, photo_url } = req.body;
        const clean = {};

        if (rating !== undefined) {
            const ratingNumber = Number(rating);
            if (!Number.isInteger(ratingNumber) || ratingNumber < 1 || ratingNumber > 5) {
                return res.status(400).json({ error: "rating must be a whole number from 1 to 5." });
            }
            clean.rating = ratingNumber;
        }

        if (review_text !== undefined) {
            clean.review_text = typeof review_text === "string" ? review_text.trim().substring(0, 2000) : null;
        }

        if (photo_url !== undefined) {
            clean.photo_url = cleanReviewPhotoUrl(photo_url);
        }

        clean.updated_at = new Date().toISOString();

        // .eq("user_id", ...) is what makes this "own reviews only" —
        // a customer can never edit someone else's review this way.
        const { data, error } = await supabaseAdmin
            .from("reviews")
            .update(clean)
            .eq("id", req.params.id)
            .eq("user_id", req.auth.user.id)
            .select()
            .single();

        if (error || !data) {
            return res.status(404).json({ error: "Review not found." });
        }

        res.json(data);

    } catch (err) {
        console.error(err);
        res.status(500).json({ error: "Could not update your review." });
    }

});

app.delete("/api/reviews/:id", requireLogin, async (req, res) => {

    try {

        // Owners can moderate (delete) any review; everyone else can only
        // delete their own.
        const query = supabaseAdmin.from("reviews").delete().eq("id", req.params.id);

        if (req.auth.role !== "owner") {
            query.eq("user_id", req.auth.user.id);
        }

        const { error } = await query;

        if (error) {
            console.error(error);
            return res.status(502).json({ error: "Could not delete this review." });
        }

        res.status(204).send();

    } catch (err) {
        console.error(err);
        res.status(500).json({ error: "Could not delete this review." });
    }

});

/* =========================================
   SHIPPING (public read — needed at checkout)
========================================= */

app.get("/api/shipping", async (req, res) => {

    const [methodsResult, thresholdsResult] = await Promise.all([
        supabaseAdmin
            .from("shipping_methods")
            .select("*")
            .eq("active", true)
            .order("sort_order", { ascending: true }),
        supabaseAdmin
            .from("category_shipping_settings")
            .select("*")
    ]);

    if (methodsResult.error || thresholdsResult.error) {
        console.error(methodsResult.error || thresholdsResult.error);
        return res.status(502).json({ error: "Could not load shipping options." });
    }

    res.json({
        methods: methodsResult.data,
        thresholds: thresholdsResult.data
    });

});

/* =========================================
   AUTH HELPERS
========================================= */

// Reads "Authorization: Bearer <token>", validates it with Supabase, and
// looks up the caller's role. Returns { user, role } or null if there's
// no valid logged-in session. Uses the service role client so this check
// itself can never be blocked or spoofed by a client-side RLS bypass.
async function getAuthContext(req) {

    const authHeader = req.headers.authorization || "";
    const token = authHeader.startsWith("Bearer ") ? authHeader.slice(7) : null;

    if (!token) {
        return null;
    }

    const { data: userData, error: userError } = await supabaseAdmin.auth.getUser(token);

    if (userError || !userData?.user) {
        return null;
    }

    const { data: profile, error: profileError } = await supabaseAdmin
        .from("profiles")
        .select("role")
        .eq("id", userData.user.id)
        .single();

    if (profileError || !profile) {
        return { user: userData.user, role: "customer" };
    }

    return { user: userData.user, role: profile.role };
}

// Express middleware: rejects the request unless it comes from a logged-in
// owner. Attaches the auth context to req.auth for the route handler.
async function requireOwner(req, res, next) {

    const auth = await getAuthContext(req);

    if (!auth) {
        return res.status(401).json({ error: "You need to be logged in." });
    }

    if (auth.role !== "owner") {
        return res.status(403).json({ error: "Only the shop owner can do that." });
    }

    req.auth = auth;
    next();

}

// Express middleware: rejects the request unless it comes from any
// logged-in person (customer or owner). Attaches the auth context to
// req.auth for the route handler.
async function requireLogin(req, res, next) {

    const auth = await getAuthContext(req);

    if (!auth) {
        return res.status(401).json({ error: "You need to be logged in." });
    }

    req.auth = auth;
    next();

}

app.get("/api/me", async (req, res) => {

    const auth = await getAuthContext(req);

    if (!auth) {
        return res.json({ authenticated: false });
    }

    res.json({
        authenticated: true,
        email: auth.user.email,
        role: auth.role
    });

});

/* =========================================
   ADMIN — PRODUCT MANAGEMENT (owner only)
========================================= */


function validateProductInput(body, { partial = false } = {}) {

    const errors = [];
    const clean = {};

    if (!partial || body.category !== undefined) {
        // Whether the category actually exists is checked in the route
        // (it needs the database), right after this.
        if (typeof body.category !== "string" || !body.category.trim()) {
            errors.push("Please choose a category.");
        } else {
            clean.category = body.category.trim();
        }
    }

    if (!partial || body.name !== undefined) {
        if (typeof body.name !== "string" || !body.name.trim()) {
            errors.push("name is required.");
        } else {
            clean.name = body.name.trim().substring(0, 200);
        }
    }

    if (!partial || body.description !== undefined) {
        clean.description = typeof body.description === "string"
            ? body.description.trim().substring(0, 2000)
            : "";
    }

    if (!partial || body.price !== undefined) {
        const price = Number(body.price);
        if (!Number.isFinite(price) || price < 0) {
            errors.push("price must be a non-negative number.");
        } else {
            clean.price = Math.round(price * 100) / 100;
        }
    }

    if (!partial || body.stock !== undefined) {
        const stock = Number(body.stock);
        if (!Number.isInteger(stock) || stock < 0) {
            errors.push("stock must be a non-negative whole number.");
        } else {
            clean.stock = stock;
        }
    }

    if (body.tags !== undefined) {
        // Accept either a real array or a comma-separated string from a
        // plain text input, and normalize either into a clean array.
        const rawTags = Array.isArray(body.tags) ? body.tags : String(body.tags || "").split(",");
        clean.tags = rawTags
            .map(tag => tag.trim().toLowerCase())
            .filter(Boolean)
            .slice(0, 20);
    }

    if (body.variations !== undefined) {

        if (!Array.isArray(body.variations)) {
            errors.push("variations must be a list.");
        } else {

            const cleanVariations = [];

            for (const typeGroup of body.variations) {

                const type = typeof typeGroup?.type === "string" ? typeGroup.type.trim().substring(0, 60) : "";

                if (!type) {
                    errors.push("Each variation needs a type name (like Color or Size).");
                    break;
                }

                if (!Array.isArray(typeGroup.options) || typeGroup.options.length === 0) {
                    errors.push(`"${type}" needs at least one option.`);
                    break;
                }

                const cleanOptions = [];

                for (const option of typeGroup.options) {

                    const value = typeof option?.value === "string" ? option.value.trim().substring(0, 60) : "";
                    const price = Number(option?.price);
                    const stock = Number(option?.stock);

                    if (!value) {
                        errors.push(`Every option under "${type}" needs a name (like Green or Large).`);
                        break;
                    }

                    if (!Number.isFinite(price) || price < 0) {
                        errors.push(`"${value}" under "${type}" needs a valid, non-negative price.`);
                        break;
                    }

                    if (!Number.isInteger(stock) || stock < 0) {
                        errors.push(`"${value}" under "${type}" needs a valid, non-negative stock count.`);
                        break;
                    }

                    cleanOptions.push({
                        value,
                        price: Math.round(price * 100) / 100,
                        stock
                    });

                }

                cleanVariations.push({ type, options: cleanOptions });

            }

            if (cleanVariations.length > 1) {
                errors.push("Each product can have only one option type (like Size). Remove the extra one.");
            }

            clean.variations = cleanVariations;

            // With options, the product's total stock is the sum of its
            // options' stock, so the shop's "in stock" badges stay right.
            if (cleanVariations.length > 0) {
                clean.stock = cleanVariations[0].options.reduce((sum, option) => sum + option.stock, 0);
            }

        }

    }

    if (body.allow_photo_engraving !== undefined) {
        clean.allow_photo_engraving = body.allow_photo_engraving === true;
    }

    if (body.photo_engraving_price !== undefined) {
        const photoPrice = Number(body.photo_engraving_price || 0);
        if (!Number.isFinite(photoPrice) || photoPrice < 0) {
            errors.push("The photo engraving price must be a non-negative number.");
        } else {
            clean.photo_engraving_price = Math.round(photoPrice * 100) / 100;
        }
    }

    if (!partial || body.image_url !== undefined) {
        if (typeof body.image_url !== "string" || !body.image_url.trim()) {
            errors.push("image_url is required.");
        } else {
            clean.image_url = body.image_url.trim();
        }
    }

    return { errors, clean };
}

// List all products (same data as the public endpoint, but this one is
// what the admin panel calls so it's obviously part of the admin surface).
app.get("/api/admin/products", requireOwner, async (req, res) => {

    const { data, error } = await supabaseAdmin
        .from("products")
        .select("*")
        .order("created_at", { ascending: true });

    if (error) {
        console.error(error);
        return res.status(502).json({ error: "Could not load products." });
    }

    res.json(data);

});

app.post("/api/admin/products", requireOwner, async (req, res) => {

    const { errors, clean } = validateProductInput(req.body);

    if (errors.length > 0) {
        return res.status(400).json({ error: errors.join(" ") });
    }

    if (!(await categoryExists(clean.category))) {
        return res.status(400).json({ error: "That category doesn't exist anymore. Please pick another one." });
    }

    const { data, error } = await supabaseAdmin
        .from("products")
        .insert(clean)
        .select()
        .single();

    if (error) {
        console.error(error);
        return res.status(502).json({ error: "Could not create product." });
    }

    res.status(201).json(data);

});

app.put("/api/admin/products/:id", requireOwner, async (req, res) => {

    const { errors, clean } = validateProductInput(req.body, { partial: true });

    if (errors.length > 0) {
        return res.status(400).json({ error: errors.join(" ") });
    }

    if (clean.category !== undefined && !(await categoryExists(clean.category))) {
        return res.status(400).json({ error: "That category doesn't exist anymore. Please pick another one." });
    }

    if (Object.keys(clean).length === 0) {
        return res.status(400).json({ error: "Nothing to update." });
    }

    // Grab the current stock BEFORE updating, so we can tell afterward
    // whether this update just brought something back in stock or made
    // it newly low — only relevant if stock is actually being changed.
    let previousStock = null;

    if (clean.stock !== undefined) {
        const { data: existing } = await supabaseAdmin
            .from("products")
            .select("stock")
            .eq("id", req.params.id)
            .single();
        previousStock = existing ? Number(existing.stock) : null;
    }

    const { data, error } = await supabaseAdmin
        .from("products")
        .update(clean)
        .eq("id", req.params.id)
        .select()
        .single();

    if (error) {
        console.error(error);
        return res.status(502).json({ error: "Could not update product." });
    }

    if (clean.stock !== undefined && previousStock !== null) {
        await notifyWishlistersOfStockChange(data, previousStock, Number(data.stock));
    }

    res.json(data);

});

app.delete("/api/admin/products/:id", requireOwner, async (req, res) => {

    const { error } = await supabaseAdmin
        .from("products")
        .delete()
        .eq("id", req.params.id);

    if (error) {
        console.error(error);
        return res.status(502).json({ error: "Could not delete product." });
    }

    res.status(204).send();

});

/* =========================================
   ADMIN — EXTRA PRODUCT PHOTOS (owner only)
   The cover photo lives on products.image_url (managed above). These
   endpoints manage any additional gallery photos for an existing product.
========================================= */

app.get("/api/admin/products/:id/images", requireOwner, async (req, res) => {

    const { data, error } = await supabaseAdmin
        .from("product_images")
        .select("*")
        .eq("product_id", req.params.id)
        .order("sort_order", { ascending: true });

    if (error) {
        console.error(error);
        return res.status(502).json({ error: "Could not load photos." });
    }

    res.json(data);

});

app.post("/api/admin/products/:id/images", requireOwner, async (req, res) => {

    const { image_url } = req.body;

    if (typeof image_url !== "string" || !image_url.trim()) {
        return res.status(400).json({ error: "image_url is required." });
    }

    // New photos go at the end of the current order.
    const { data: existing, error: countError } = await supabaseAdmin
        .from("product_images")
        .select("sort_order")
        .eq("product_id", req.params.id)
        .order("sort_order", { ascending: false })
        .limit(1);

    if (countError) {
        console.error(countError);
        return res.status(502).json({ error: "Could not add this photo." });
    }

    const nextSortOrder = existing.length > 0 ? existing[0].sort_order + 1 : 0;

    const { data, error } = await supabaseAdmin
        .from("product_images")
        .insert({
            product_id: req.params.id,
            image_url: image_url.trim(),
            sort_order: nextSortOrder
        })
        .select()
        .single();

    if (error) {
        console.error(error);
        return res.status(502).json({ error: "Could not add this photo." });
    }

    res.status(201).json(data);

});

app.delete("/api/admin/products/:id/images/:imageId", requireOwner, async (req, res) => {

    const { error } = await supabaseAdmin
        .from("product_images")
        .delete()
        .eq("id", req.params.imageId)
        .eq("product_id", req.params.id);

    if (error) {
        console.error(error);
        return res.status(502).json({ error: "Could not remove this photo." });
    }

    res.status(204).send();

});

/* =========================================
   CREATE ORDER
========================================= */

app.post("/api/orders", async (req, res) => {
    try {
        const { cart, shippingMethodId, saveWallet, discountCode, customerEmail, fulfillment, giftCardCode } = req.body;

        // Fail fast with a clear message if something's already sold out —
        // this is a courtesy check only. The real, race-proof enforcement
        // happens atomically in decrementStockForOrder() at capture time,
        // since stock can still change between this check and payment.
        const stockCheck = await checkStockAvailability(cart);

        if (!stockCheck.ok) {
            const message = stockCheck.issues
                .map(issue => `${issue.name} (only ${issue.available} left)`)
                .join(", ");
            return res.status(409).json({
                error: `Some items in your cart aren't available in the quantity requested: ${message}.`
            });
        }

        const { total, lines, categoryTotals } = await priceCart(cart);
        const { shippingCost } = await resolveFulfillment(fulfillment, categoryTotals, shippingMethodId);

        // Discount code (if any). Checked here, on the server, so the
        // amount PayPal charges can't be changed from the browser.
        const discountAuth = await getAuthContext(req);
        const discount = await discountHelpers.resolveDiscount({
            rawCode: discountCode,
            itemsTotal: total,
            userId: discountAuth ? discountAuth.user.id : null,
            email: customerEmail,
            checkLimits: true
        });

        // Gift card (if any): pays part of the order; PayPal gets the rest.
        const giftCard = await giftCards.resolveGiftCard({
            rawCode: giftCardCode,
            orderTotal: orderTotals(total, shippingCost, discount).grandTotal
        });

        const totals = orderTotals(total, shippingCost, discount, giftCard);

        if (giftCard && totals.amountDue <= 0) {
            return res.status(400).json({
                error: "Your gift card covers this whole order. Please use the Place order button.",
                giftCardCoversAll: true
            });
        }

        const accessToken = await getPayPalAccessToken();

        // If the customer is logged in and checked "save my PayPal for
        // next time," ask PayPal to vault this payment source once the
        // order is captured. If they've saved one before, link this save
        // to that same PayPal customer record instead of creating a
        // second, separate one.
        let vaultPaymentSource = {};

        if (saveWallet) {

            const auth = await getAuthContext(req);

            if (auth) {

                const existingCustomerId = await findExistingPaypalCustomerId(auth.user.id);

                vaultPaymentSource = {
                    payment_source: {
                        paypal: {
                            attributes: {
                                ...(existingCustomerId ? { customer: { id: existingCustomerId } } : {}),
                                vault: {
                                    store_in_vault: "ON_SUCCESS",
                                    usage_type: "MERCHANT"
                                }
                            },
                            experience_context: {
                                return_url: "https://cornerbarr.com/",
                                cancel_url: "https://cornerbarr.com/"
                            }
                        }
                    }
                };

            }

        }

        const response = await fetch(`${PAYPAL_API_BASE}/v2/checkout/orders`, {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                Authorization: `Bearer ${accessToken}`
            },
            body: JSON.stringify({
                intent: "CAPTURE",
                ...vaultPaymentSource,
                purchase_units: [
                    {
                        amount: paypalAmount(totals),
                        // With a gift card, PayPal only gets the amount left to
                        // pay (no item list), so its numbers always add up.
                        ...(totals.giftCardAmount > 0 ? {} : {
                            items: lines.map(line => ({
                                name: line.name.substring(0, 127),
                                unit_amount: {
                                    currency_code: "USD",
                                    value: line.unitPrice.toFixed(2)
                                },
                                quantity: String(line.quantity)
                            }))
                        }),
                        description: totals.giftCardAmount > 0 ? "Corner Barr order (gift card applied)" : "Corner Barr order",
                        // Send funds to a specific PayPal account rather than
                        // whichever account owns the API app credentials.
                        // Omit this entirely to default back to the app owner.
                        ...(PAYEE_EMAIL ? { payee: { email_address: PAYEE_EMAIL } } : {})
                    }
                ]
            })
        });

        const order = await response.json();

        if (!response.ok) {
            console.error("PayPal create order error:", order);
            return res.status(502).json({ error: "Could not create PayPal order." });
        }

        res.json({ id: order.id });
    } catch (err) {
        console.error(err);
        res.status(400).json({
            error: err.message || "Could not create order.",
            ...(err && err.isDiscountError ? { discountError: true } : {}),
            ...(err && err.isGiftCardError ? { giftCardError: true } : {})
        });
    }
});

/* =========================================
   CAPTURE ORDER (after buyer approves) —
   this is also where the order record is created in the database.
========================================= */

app.post("/api/orders/:orderID/capture", async (req, res) => {
    try {
        const { orderID } = req.params;
        const { cart, customer, shippingMethodId, discountCode, fulfillment, giftCardCode } = req.body;
        const isPickup = isPickupRequest(fulfillment);

        // Defense in depth: the checkout form already marks address fields
        // "required" in the browser, so this should only ever catch a
        // tampered or malformed request, not a normal customer.
        // (Pickup orders don't need an address.)
        const addressErrors = isPickup ? [] : validateShippingAddress(customer);

        if (addressErrors.length > 0) {
            return res.status(400).json({ error: addressErrors.join(" ") });
        }

        // Re-verify price AND shipping at capture time too — cheap, and
        // protects against a stale/tampered cart or shipping selection.
        const { total, lines, categoryTotals } = await priceCart(cart);
        const { shippingCost, shippingMethodName } = await resolveFulfillment(fulfillment, categoryTotals, shippingMethodId);

        // Same discount the customer saw when they started paying. Limits
        // (uses, dates) aren't re-checked here because PayPal has already
        // approved this amount. If the code was switched off in between,
        // this stops BEFORE any money is taken.
        const captureAuth = await getAuthContext(req);
        const discount = await discountHelpers.resolveDiscount({
            rawCode: discountCode,
            itemsTotal: total,
            userId: captureAuth ? captureAuth.user.id : null,
            email: customer?.email,
            checkLimits: false
        });

        const giftCard = await giftCards.resolveGiftCard({
            rawCode: giftCardCode,
            orderTotal: orderTotals(total, shippingCost, discount).grandTotal
        });

        const totals = orderTotals(total, shippingCost, discount, giftCard);

        if (giftCard && totals.amountDue <= 0) {
            return res.status(409).json({ error: "Your gift card now covers this whole order. You haven't been charged. Please use the Place order button." });
        }

        const accessToken = await getPayPalAccessToken();

        // Before taking the money: make sure the amount PayPal approved
        // matches this order (same cart, same shipping or pickup choice,
        // same discount). If they don't match, stop here so the customer
        // isn't charged for something different from what they'll get.
        // If PayPal's amount can't be read, this check is skipped (it never
        // blocks a payment by mistake).
        try {

            const lookup = await fetch(`${PAYPAL_API_BASE}/v2/checkout/orders/${orderID}`, {
                headers: { Authorization: `Bearer ${accessToken}` }
            });

            if (lookup.ok) {

                const approved = await lookup.json();
                const approvedValue = approved?.purchase_units?.[0]?.amount?.value;

                if (approvedValue !== undefined && Number.isFinite(Number(approvedValue))
                    && Math.round(Number(approvedValue) * 100) !== Math.round(totals.amountDue * 100)) {

                    console.error("Capture stopped: approved amount doesn't match the order.", orderID, approvedValue, totals.amountDue);

                    return res.status(409).json({
                        error: giftCard
                            ? "Your order or gift card balance changed while you were paying. You haven't been charged. Please re-apply your gift card and try again."
                            : "Your order changed while you were paying (for example, the cart, shipping or pickup choice). You haven't been charged. Please try again."
                    });

                }

            }

        } catch (lookupErr) {
            console.error("Could not double-check the PayPal amount (continuing):", lookupErr);
        }

        // Take the gift card part FIRST (in one database step, so the same
        // balance can't be spent twice). If PayPal then fails, it's put back.
        let giftRedeem = null;

        if (giftCard) {
            giftRedeem = await giftCards.redeemGiftCard(giftCard.id, totals.giftCardAmount, `Order paid with PayPal ${orderID}`);
        }

        let response;
        let capture;

        try {

            response = await fetch(
                `${PAYPAL_API_BASE}/v2/checkout/orders/${orderID}/capture`,
                {
                    method: "POST",
                    headers: {
                        "Content-Type": "application/json",
                        Authorization: `Bearer ${accessToken}`
                    }
                }
            );

            capture = await response.json();

        } catch (captureErr) {

            if (giftRedeem) {
                await giftCards.restoreGiftCard(giftCard.id, totals.giftCardAmount, `PayPal ${orderID} did not go through`);
            }

            throw captureErr;

        }

        if (!response.ok) {
            console.error("PayPal capture error:", capture);

            if (giftRedeem) {
                await giftCards.restoreGiftCard(giftCard.id, totals.giftCardAmount, `PayPal ${orderID} did not go through`);
            }

            return res.status(502).json({ error: "Could not capture payment." });
        }

        // THE ACTUAL ENFORCEMENT: atomically decrement stock for every line
        // in this order, all in one database transaction. If anything sold
        // out in the seconds between the earlier soft check and now (e.g.
        // another customer bought the last one), this throws and we refund
        // the payment we just took rather than accept an order we can't
        // fulfill.
        try {
            await decrementStockForOrder(lines);
        } catch (stockErr) {
            console.error("Stock unavailable after successful payment — refunding:", stockErr);

            const captureId = extractCaptureId(capture);

            if (captureId) {
                try {
                    await refundCapture(captureId, accessToken);
                } catch (refundErr) {
                    console.error(
                        "CRITICAL — payment captured, stock unavailable, AND automatic refund failed. " +
                        "This capture must be refunded manually in the PayPal dashboard:", captureId, refundErr
                    );
                }
            } else {
                console.error("CRITICAL — could not find a capture ID to refund for PayPal order:", orderID);
            }

            if (giftRedeem) {
                await giftCards.restoreGiftCard(giftCard.id, totals.giftCardAmount, `Item sold out (PayPal ${orderID})`);
            }

            return res.status(409).json({
                error: "One or more items in your cart just sold out. Your payment has been refunded — please review your cart and try again."
            });
        }

        // If the customer was logged in, tie the order to their account so
        // they can see it in their order history. Guests (not logged in)
        // still get a working order — it just won't show up under anyone's
        // account, since there isn't one.
        const auth = captureAuth;

        const { data: insertedOrder, error: insertError } = await supabaseAdmin
            .from("orders")
            .insert({
                user_id: auth ? auth.user.id : null,
                customer_name: customer?.name || null,
                customer_email: customer?.email || null,
                customer_phone: customer?.phone || null,
                customer_notes: customer?.notes || null,
                ...buildAddressColumns(isPickup ? {} : customer),
                fulfillment: isPickup ? "pickup" : "ship",
                paypal_order_id: orderID,
                paypal_capture_status: capture.status || null,
                ...orderMoneyColumns(totals, discount, capture, orderID, giftCard),
                shipping_method_name: shippingMethodName,
                items: lines
            })
            .select()
            .single();

        if (insertError) {
            // Payment already succeeded at this point — don't fail the
            // customer's checkout over a logging problem, just log it
            // loudly so it can be investigated.
            console.error(
                "CRITICAL — payment succeeded but the order was NOT saved. Recreate it from PayPal order:",
                orderID, "Customer email:", customer?.email || "(none)",
                giftCard ? `Gift card ${giftCard.code} was charged ${totals.giftCardAmount}.` : "",
                insertError
            );
        } else {
            if (giftRedeem) {
                await giftCards.linkRedeemToOrder(giftRedeem.transaction_id, insertedOrder.id);
            }
            if (auth) {
                await notifyOrderReceived(auth.user.id, insertedOrder.id);
            }
            // The owner gets notified of every new order, guest or not.
            await notifyOwnerOfNewOrder(insertedOrder);
            // Sent in the background so the customer's checkout isn't slowed down.
            emailOwnerNewOrder(insertedOrder).catch(err => console.error("New order email failed:", err));
            emailCustomerOrderReceived(insertedOrder).catch(err => console.error("Order confirmation email failed:", err));
            // Save PayPal's fee on the order (for the sales records). Runs in
            // the background and can never affect the order itself.
            recordPaypalFee(insertedOrder.id, insertedOrder.paypal_order_id).catch(err => console.error("Could not record PayPal fee:", err));
        }

        // If this order asked PayPal to vault the payment source, record
        // what we can now — PayPal sometimes finishes vaulting a moment
        // after capture, in which case we save a "pending" row and the
        // webhook (or a manual sync) fills in the rest later.
        if (auth) {
            await recordVaultResultIfPresent(auth.user.id, capture);
        }

        // Giveaway: a free gift card for qualifying orders (never fails the order).
        const giveaway = insertedOrder && insertedOrder.id ? await giftCards.awardGiveawayIfEarned(insertedOrder) : null;

        res.json(insertedOrder && insertedOrder.id
            ? { ...capture, receiptUrl: receiptUrl(insertedOrder.id), receiptNumber: receiptNumber(insertedOrder.id), ...(giveaway ? { giveaway } : {}) }
            : capture);
    } catch (err) {
        console.error(err);
        res.status(err && err.isGiftCardError ? 409 : 400).json({
            error: err.message || "Could not capture order.",
            ...(err && err.isDiscountError ? { discountError: true } : {}),
            ...(err && err.isGiftCardError ? { giftCardError: true } : {})
        });
    }
});

/* =========================================
   PAY WITH A GIFT CARD ONLY (no PayPal)
   When the gift card covers the whole order, checkout shows a
   "Place order" button instead of the PayPal buttons and calls this.
========================================= */

// Gift cards being used right now (stops a double-click making two orders).
const giftCardsInCheckout = new Set();

app.post("/api/orders/pay-with-gift-card", async (req, res) => {

    let lockedCardId = null;

    try {

        const { cart, customer, shippingMethodId, discountCode, fulfillment, giftCardCode } = req.body || {};
        const isPickup = isPickupRequest(fulfillment);

        const name = typeof customer?.name === "string" ? customer.name.trim() : "";
        const email = typeof customer?.email === "string" ? customer.email.trim() : "";

        if (!name || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
            return res.status(400).json({ error: "Please fill in your name and email." });
        }

        const addressErrors = isPickup ? [] : validateShippingAddress(customer);

        if (addressErrors.length > 0) {
            return res.status(400).json({ error: addressErrors.join(" ") });
        }

        const stockCheck = await checkStockAvailability(cart);

        if (!stockCheck.ok) {
            const message = stockCheck.issues
                .map(issue => `${issue.name} (only ${issue.available} left)`)
                .join(", ");
            return res.status(409).json({
                error: `Some items in your cart aren't available in the quantity requested: ${message}.`
            });
        }

        const { total, lines, categoryTotals } = await priceCart(cart);
        const { shippingCost, shippingMethodName } = await resolveFulfillment(fulfillment, categoryTotals, shippingMethodId);

        const auth = await getAuthContext(req);

        const discount = await discountHelpers.resolveDiscount({
            rawCode: discountCode,
            itemsTotal: total,
            userId: auth ? auth.user.id : null,
            email,
            checkLimits: true
        });

        const grandTotal = orderTotals(total, shippingCost, discount).grandTotal;
        const giftCard = await giftCards.resolveGiftCard({ rawCode: giftCardCode, orderTotal: grandTotal });

        if (!giftCard) {
            return res.status(400).json({ error: "Please apply your gift card first." });
        }

        const totals = orderTotals(total, shippingCost, discount, giftCard);

        if (totals.amountDue > 0) {
            return res.status(409).json({
                error: `Your gift card doesn't cover the whole order. Please pay the remaining $${totals.amountDue.toFixed(2)} with PayPal.`,
                giftCardError: true
            });
        }

        if (giftCardsInCheckout.has(giftCard.id)) {
            return res.status(409).json({ error: "This gift card is already being used for an order. Please wait a moment." });
        }

        giftCardsInCheckout.add(giftCard.id);
        lockedCardId = giftCard.id;

        // Take the money off the card (one database step; fails if the
        // balance isn't there any more).
        const giftRedeem = await giftCards.redeemGiftCard(giftCard.id, totals.giftCardAmount, "Order paid with gift card");

        try {
            await decrementStockForOrder(lines);
        } catch (stockErr) {
            console.error("Stock unavailable for gift card order — putting the balance back:", stockErr);
            await giftCards.restoreGiftCard(giftCard.id, totals.giftCardAmount, "Item sold out");
            return res.status(409).json({
                error: "One or more items in your cart just sold out. Nothing was taken off your gift card — please review your cart and try again."
            });
        }

        const { data: insertedOrder, error: insertError } = await supabaseAdmin
            .from("orders")
            .insert({
                user_id: auth ? auth.user.id : null,
                customer_name: name.substring(0, 200),
                customer_email: email.substring(0, 200),
                customer_phone: customer?.phone || null,
                customer_notes: customer?.notes || null,
                ...buildAddressColumns(isPickup ? {} : customer),
                fulfillment: isPickup ? "pickup" : "ship",
                paypal_order_id: null,
                paypal_capture_status: "COMPLETED",
                ...orderMoneyColumns(totals, discount, null, null, giftCard),
                shipping_method_name: shippingMethodName,
                items: lines
            })
            .select()
            .single();

        if (insertError) {
            console.error(
                "CRITICAL — gift card order paid but NOT saved. Gift card", giftCard.code,
                "was charged", totals.giftCardAmount, "Customer email:", email, "Items:", JSON.stringify(lines), insertError
            );
            return res.status(500).json({ error: "Your order went through but we couldn't save it. Please email Ashley@cornerbarr.com and we'll sort it out right away." });
        }

        await giftCards.linkRedeemToOrder(giftRedeem.transaction_id, insertedOrder.id);

        if (auth) {
            await notifyOrderReceived(auth.user.id, insertedOrder.id);
        }

        await notifyOwnerOfNewOrder(insertedOrder);
        emailOwnerNewOrder(insertedOrder).catch(err => console.error("New order email failed:", err));
        emailCustomerOrderReceived(insertedOrder).catch(err => console.error("Order confirmation email failed:", err));

        const giveaway = await giftCards.awardGiveawayIfEarned(insertedOrder);

        res.json({
            status: "COMPLETED",
            id: insertedOrder.id,
            paidWithGiftCard: true,
            giftCardBalance: Number(giftRedeem.balance),
            receiptUrl: receiptUrl(insertedOrder.id),
            receiptNumber: receiptNumber(insertedOrder.id),
            ...(giveaway ? { giveaway } : {})
        });

    } catch (err) {
        console.error(err);
        res.status(err && err.isGiftCardError ? 409 : 400).json({
            error: err.message || "Could not place the order.",
            ...(err && err.isDiscountError ? { discountError: true } : {}),
            ...(err && err.isGiftCardError ? { giftCardError: true } : {})
        });
    } finally {
        if (lockedCardId) {
            giftCardsInCheckout.delete(lockedCardId);
        }
    }

});

/* =========================================
   ORDER HISTORY — customer's own orders
========================================= */

app.get("/api/orders/mine", requireLogin, async (req, res) => {

    const { data, error } = await supabaseAdmin
        .from("orders")
        .select("*")
        .eq("user_id", req.auth.user.id)
        .order("created_at", { ascending: false });

    if (error) {
        console.error(error);
        return res.status(502).json({ error: "Could not load your orders." });
    }

    res.json((data || []).map(withReceipt));

});

/* =========================================
   ADMIN — ALL ORDERS + SHIPPING STATUS (owner only)
========================================= */

app.get("/api/admin/orders", requireOwner, async (req, res) => {

    const { data, error } = await supabaseAdmin
        .from("orders")
        .select("*")
        .order("created_at", { ascending: false });

    if (error) {
        console.error(error);
        return res.status(502).json({ error: "Could not load orders." });
    }

    res.json((data || []).map(withReceipt));

});

const ALLOWED_SHIPPING_STATUSES = ["processing", "shipped", "delivered", "canceled"];

app.put("/api/admin/orders/:id", requireOwner, async (req, res) => {

    const { shipping_status, carrier, tracking_number, estimated_delivery_date, expected_ship_date } = req.body;

    const clean = {};

    if (shipping_status !== undefined) {
        if (!ALLOWED_SHIPPING_STATUSES.includes(shipping_status)) {
            return res.status(400).json({
                error: "shipping_status must be one of: " + ALLOWED_SHIPPING_STATUSES.join(", ")
            });
        }
        clean.shipping_status = shipping_status;
    }

    if (carrier !== undefined) {
        clean.carrier = typeof carrier === "string" ? carrier.trim().substring(0, 100) || null : null;
    }

    if (tracking_number !== undefined) {
        clean.tracking_number = typeof tracking_number === "string"
            ? tracking_number.trim().substring(0, 100) || null
            : null;
    }

    if (estimated_delivery_date !== undefined) {
        clean.estimated_delivery_date = estimated_delivery_date || null;
    }

    if (expected_ship_date !== undefined) {
        clean.expected_ship_date = expected_ship_date || null;
    }

    if (Object.keys(clean).length === 0) {
        return res.status(400).json({ error: "Nothing to update." });
    }

    // The Save button always sends the status, even when only the tracking
    // number changed. Look up the current status first so customers are
    // only notified (and emailed) when the status actually changes.
    let previousStatus = null;

    if (clean.shipping_status !== undefined) {
        const { data: existing } = await supabaseAdmin
            .from("orders")
            .select("shipping_status")
            .eq("id", req.params.id)
            .maybeSingle();
        previousStatus = existing ? existing.shipping_status : null;
    }

    const { data, error } = await supabaseAdmin
        .from("orders")
        .update(clean)
        .eq("id", req.params.id)
        .select()
        .single();

    if (error) {
        console.error(error);
        return res.status(502).json({ error: "Could not update order." });
    }

    if (clean.shipping_status !== undefined && clean.shipping_status !== previousStatus) {

        await notifyOrderStatusChange(data);

        if (data.shipping_status === "shipped") {
            emailCustomerShipped(data).catch(err => console.error("Shipped email failed:", err));
        }

    }

    res.json(withReceipt(data));

});

// Issues a real, partial-or-full refund on an order through PayPal — usable
// on any order regardless of its status, since a goodwill refund doesn't
// necessarily mean the order was canceled.
app.post("/api/admin/orders/:id/refund", requireOwner, async (req, res) => {

    try {

        const { amount } = req.body;
        const refundAmount = Number(amount);

        if (!Number.isFinite(refundAmount) || refundAmount <= 0) {
            return res.status(400).json({ error: "amount must be a positive number." });
        }

        const { data: order, error: lookupError } = await supabaseAdmin
            .from("orders")
            .select("*")
            .eq("id", req.params.id)
            .single();

        if (lookupError || !order) {
            return res.status(404).json({ error: "Order not found." });
        }

        // Money in cents so the split always adds up exactly.
        const c = v => Math.round(Number(v || 0) * 100);
        const totalChargedCents = c(order.subtotal) + c(order.shipping_cost);
        // Part of the order may have been paid with a gift card. That part is
        // refunded back onto the gift card; the PayPal part goes back to PayPal.
        const giftPaidCents = Math.min(c(order.gift_card_amount), totalChargedCents);
        const paypalPaidCents = totalChargedCents - giftPaidCents;
        const paypalRefundedCents = c(order.refunded_amount);
        const giftRefundedCents = c(order.gift_card_refunded);
        const remainingCents = totalChargedCents - paypalRefundedCents - giftRefundedCents;
        const requestedCents = c(refundAmount);

        if (requestedCents > remainingCents) {
            return res.status(400).json({
                error: `That's more than what's left to refund. $${(Math.max(0, remainingCents) / 100).toFixed(2)} remains refundable on this order.`
            });
        }

        // PayPal first (up to what PayPal took), then the gift card.
        const paypalPartCents = Math.min(requestedCents, Math.max(0, paypalPaidCents - paypalRefundedCents));
        const giftPartCents = requestedCents - paypalPartCents;

        if (giftPartCents > 0 && (!order.gift_card_id || giftPartCents > giftPaidCents - giftRefundedCents)) {
            return res.status(400).json({ error: "Could not work out how to split this refund. Please try a smaller amount." });
        }

        let refundResult = null;
        let newRefundedTotal = paypalRefundedCents / 100;

        if (paypalPartCents > 0) {

            if (!order.paypal_order_id) {
                return res.status(400).json({ error: "This order has no associated PayPal transaction to refund." });
            }

            const paypalPart = paypalPartCents / 100;

            const accessToken = await getPayPalAccessToken();

            // Look up the capture fresh from PayPal rather than relying on
            // anything stored locally — this works even for orders placed a
            // long time ago, and always reflects PayPal's own current state.
            const orderLookupResponse = await fetch(
                `${PAYPAL_API_BASE}/v2/checkout/orders/${order.paypal_order_id}`,
                { headers: { Authorization: `Bearer ${accessToken}` } }
            );

            const paypalOrder = await orderLookupResponse.json();

            if (!orderLookupResponse.ok) {
                console.error("Could not look up PayPal order for refund:", paypalOrder);
                return res.status(502).json({ error: "Could not find this order's payment on PayPal." });
            }

            const captureId = extractCaptureId(paypalOrder);

            if (!captureId) {
                return res.status(400).json({ error: "Could not find a completed payment to refund on this order." });
            }

            const refundResponse = await fetch(
                `${PAYPAL_API_BASE}/v2/payments/captures/${captureId}/refund`,
                {
                    method: "POST",
                    headers: {
                        "Content-Type": "application/json",
                        Authorization: `Bearer ${accessToken}`
                    },
                    body: JSON.stringify({
                        amount: {
                            value: paypalPart.toFixed(2),
                            currency_code: "USD"
                        }
                    })
                }
            );

            refundResult = await refundResponse.json();

            if (!refundResponse.ok) {
                console.error("PayPal refund failed:", refundResult);
                return res.status(502).json({ error: refundResult.message || "PayPal could not process this refund." });
            }

            newRefundedTotal = (paypalRefundedCents + paypalPartCents) / 100;

            const { error: updateError } = await supabaseAdmin
                .from("orders")
                .update({ refunded_amount: newRefundedTotal })
                .eq("id", order.id);

            if (updateError) {
                console.error(
                    "CRITICAL — PayPal refund succeeded but recording it failed. Refund ID:",
                    refundResult.id, "Order:", order.id, updateError
                );
            }

        }

        let newGiftRefunded = giftRefundedCents / 100;

        if (giftPartCents > 0) {

            const giftPart = giftPartCents / 100;

            try {
                await giftCards.creditGiftCard(order.gift_card_id, giftPart, "refund", order.id, `Refund on order ${receiptNumber(order.id)}`);
            } catch (giftErr) {
                console.error("Gift card refund failed:", order.id, giftErr);
                return res.status(502).json({
                    error: paypalPartCents > 0
                        ? `$${(paypalPartCents / 100).toFixed(2)} was refunded to PayPal, but the $${giftPart.toFixed(2)} gift card part could not be put back. Please try refunding $${giftPart.toFixed(2)} again.`
                        : "Could not put the money back on the gift card. Please try again."
                });
            }

            newGiftRefunded = (giftRefundedCents + giftPartCents) / 100;

            const { error: giftUpdateError } = await supabaseAdmin
                .from("orders")
                .update({ gift_card_refunded: newGiftRefunded })
                .eq("id", order.id);

            if (giftUpdateError) {
                console.error(
                    "CRITICAL — gift card was refunded but recording it on the order failed. Order:",
                    order.id, "amount:", giftPart, giftUpdateError
                );
            }

        }

        await notifyCustomerOfRefund(order, refundAmount);

        res.json({
            refunded_amount: newRefundedTotal,
            gift_card_refunded: newGiftRefunded,
            refunded_to_paypal: paypalPartCents / 100,
            refunded_to_gift_card: giftPartCents / 100,
            remaining_refundable: (remainingCents - requestedCents) / 100,
            paypal_refund_id: refundResult ? refundResult.id : null
        });

    } catch (err) {
        console.error(err);
        res.status(500).json({ error: err.message || "Could not process this refund." });
    }

});

/* =========================================
   ADMIN — SHIPPING MANAGEMENT (owner only)
========================================= */

app.get("/api/admin/shipping-methods", requireOwner, async (req, res) => {

    const { data, error } = await supabaseAdmin
        .from("shipping_methods")
        .select("*")
        .order("sort_order", { ascending: true });

    if (error) {
        console.error(error);
        return res.status(502).json({ error: "Could not load shipping methods." });
    }

    res.json(data);

});

function validateShippingMethodInput(body, { partial = false } = {}) {

    const errors = [];
    const clean = {};

    if (!partial || body.name !== undefined) {
        if (typeof body.name !== "string" || !body.name.trim()) {
            errors.push("name is required.");
        } else {
            clean.name = body.name.trim().substring(0, 100);
        }
    }

    if (!partial || body.price !== undefined) {
        const price = Number(body.price);
        if (!Number.isFinite(price) || price < 0) {
            errors.push("price must be a non-negative number.");
        } else {
            clean.price = Math.round(price * 100) / 100;
        }
    }

    if (body.estimated_days_min !== undefined) {
        clean.estimated_days_min = body.estimated_days_min === "" || body.estimated_days_min === null
            ? null
            : Number(body.estimated_days_min);
    }

    if (body.estimated_days_max !== undefined) {
        clean.estimated_days_max = body.estimated_days_max === "" || body.estimated_days_max === null
            ? null
            : Number(body.estimated_days_max);
    }

    if (body.active !== undefined) {
        clean.active = Boolean(body.active);
    }

    if (body.sort_order !== undefined) {
        clean.sort_order = Number(body.sort_order) || 0;
    }

    return { errors, clean };

}

app.post("/api/admin/shipping-methods", requireOwner, async (req, res) => {

    const { errors, clean } = validateShippingMethodInput(req.body);

    if (errors.length > 0) {
        return res.status(400).json({ error: errors.join(" ") });
    }

    const { data, error } = await supabaseAdmin
        .from("shipping_methods")
        .insert(clean)
        .select()
        .single();

    if (error) {
        console.error(error);
        return res.status(502).json({ error: "Could not create shipping method." });
    }

    res.status(201).json(data);

});

app.put("/api/admin/shipping-methods/:id", requireOwner, async (req, res) => {

    const { errors, clean } = validateShippingMethodInput(req.body, { partial: true });

    if (errors.length > 0) {
        return res.status(400).json({ error: errors.join(" ") });
    }

    const { data, error } = await supabaseAdmin
        .from("shipping_methods")
        .update(clean)
        .eq("id", req.params.id)
        .select()
        .single();

    if (error) {
        console.error(error);
        return res.status(502).json({ error: "Could not update shipping method." });
    }

    res.json(data);

});

app.delete("/api/admin/shipping-methods/:id", requireOwner, async (req, res) => {

    const { error } = await supabaseAdmin
        .from("shipping_methods")
        .delete()
        .eq("id", req.params.id);

    if (error) {
        console.error(error);
        return res.status(502).json({ error: "Could not delete shipping method." });
    }

    res.status(204).send();

});

app.get("/api/admin/category-shipping", requireOwner, async (req, res) => {

    const { data, error } = await supabaseAdmin
        .from("category_shipping_settings")
        .select("*");

    if (error) {
        console.error(error);
        return res.status(502).json({ error: "Could not load category shipping settings." });
    }

    res.json(data);

});

app.put("/api/admin/category-shipping/:category", requireOwner, async (req, res) => {

    const { free_shipping_threshold } = req.body;

    let threshold = null;

    if (free_shipping_threshold !== null && free_shipping_threshold !== "" && free_shipping_threshold !== undefined) {
        threshold = Number(free_shipping_threshold);
        if (!Number.isFinite(threshold) || threshold < 0) {
            return res.status(400).json({ error: "free_shipping_threshold must be a non-negative number or null." });
        }
        threshold = Math.round(threshold * 100) / 100;
    }

    const { data, error } = await supabaseAdmin
        .from("category_shipping_settings")
        .update({ free_shipping_threshold: threshold })
        .eq("category", req.params.category)
        .select()
        .single();

    if (error) {
        console.error(error);
        return res.status(502).json({ error: "Could not update this category's shipping setting." });
    }

    res.json(data);

});

/* =========================================
   WISHLIST (any logged-in customer)
========================================= */

app.get("/api/wishlist", requireLogin, async (req, res) => {

    const { data, error } = await supabaseAdmin
        .from("wishlist_items")
        .select("product_id, created_at, products(*)")
        .eq("user_id", req.auth.user.id)
        .order("created_at", { ascending: false });

    if (error) {
        console.error(error);
        return res.status(502).json({ error: "Could not load your wishlist." });
    }

    res.json(data);

});

app.post("/api/wishlist", requireLogin, async (req, res) => {

    const { product_id } = req.body;

    if (!product_id) {
        return res.status(400).json({ error: "product_id is required." });
    }

    const { error } = await supabaseAdmin
        .from("wishlist_items")
        .upsert(
            { user_id: req.auth.user.id, product_id },
            { onConflict: "user_id,product_id", ignoreDuplicates: true }
        );

    if (error) {
        console.error(error);
        return res.status(502).json({ error: "Could not save to your wishlist." });
    }

    res.status(201).json({ ok: true });

});

app.delete("/api/wishlist/:productId", requireLogin, async (req, res) => {

    const { error } = await supabaseAdmin
        .from("wishlist_items")
        .delete()
        .eq("user_id", req.auth.user.id)
        .eq("product_id", req.params.productId);

    if (error) {
        console.error(error);
        return res.status(502).json({ error: "Could not remove this item." });
    }

    res.status(204).send();

});

/* =========================================
   NOTIFICATIONS (any logged-in customer, own only)
========================================= */

app.get("/api/notifications", requireLogin, async (req, res) => {

    const { data, error } = await supabaseAdmin
        .from("notifications")
        .select("*")
        .eq("user_id", req.auth.user.id)
        .order("created_at", { ascending: false })
        .limit(50);

    if (error) {
        console.error(error);
        return res.status(502).json({ error: "Could not load notifications." });
    }

    res.json(data);

});

app.put("/api/notifications/:id/read", requireLogin, async (req, res) => {

    const { error } = await supabaseAdmin
        .from("notifications")
        .update({ is_read: true })
        .eq("id", req.params.id)
        .eq("user_id", req.auth.user.id);

    if (error) {
        console.error(error);
        return res.status(502).json({ error: "Could not update this notification." });
    }

    res.status(204).send();

});

app.put("/api/notifications/read-all", requireLogin, async (req, res) => {

    const { error } = await supabaseAdmin
        .from("notifications")
        .update({ is_read: true })
        .eq("user_id", req.auth.user.id)
        .eq("is_read", false);

    if (error) {
        console.error(error);
        return res.status(502).json({ error: "Could not update notifications." });
    }

    res.status(204).send();

});

app.delete("/api/notifications/:id", requireLogin, async (req, res) => {

    const { error } = await supabaseAdmin
        .from("notifications")
        .delete()
        .eq("id", req.params.id)
        .eq("user_id", req.auth.user.id);

    if (error) {
        console.error(error);
        return res.status(502).json({ error: "Could not dismiss this notification." });
    }

    res.status(204).send();

});

/* =========================================
   SAVED PAYMENT METHODS (PayPal Vault)
========================================= */

app.get("/api/saved-payment-methods", requireLogin, async (req, res) => {

    const { data, error } = await supabaseAdmin
        .from("saved_payment_methods")
        .select("id, method_type, paypal_email, card_brand, card_last4, card_expiry, status, created_at")
        .eq("user_id", req.auth.user.id)
        .eq("status", "saved")
        .order("created_at", { ascending: false });

    if (error) {
        console.error(error);
        return res.status(502).json({ error: "Could not load saved payment methods." });
    }

    res.json(data);

});

app.delete("/api/saved-payment-methods/:id", requireLogin, async (req, res) => {

    try {

        const { data: method, error: lookupError } = await supabaseAdmin
            .from("saved_payment_methods")
            .select("vault_id")
            .eq("id", req.params.id)
            .eq("user_id", req.auth.user.id)
            .single();

        if (lookupError || !method) {
            return res.status(404).json({ error: "Saved payment method not found." });
        }

        const accessToken = await getPayPalAccessToken();

        if (method.vault_id) {
            await vault.deletePaymentToken({
                paypalApiBase: PAYPAL_API_BASE,
                accessToken,
                vaultId: method.vault_id
            });
        }

        await supabaseAdmin
            .from("saved_payment_methods")
            .delete()
            .eq("id", req.params.id)
            .eq("user_id", req.auth.user.id);

        res.status(204).send();

    } catch (err) {
        console.error(err);
        res.status(502).json({ error: err.message || "Could not remove this payment method." });
    }

});

// Manual fallback for when PayPal finishes vaulting a moment after
// capture (status was APPROVED, not VAULTED) and the webhook either
// hasn't arrived yet or isn't reachable (e.g. testing on localhost,
// where PayPal can't reach a webhook URL at all).
app.post("/api/saved-payment-methods/sync", requireLogin, async (req, res) => {

    try {

        const { data: pending, error } = await supabaseAdmin
            .from("saved_payment_methods")
            .select("id, paypal_customer_id")
            .eq("user_id", req.auth.user.id)
            .eq("status", "pending");

        if (error) {
            throw new Error("Could not check pending payment methods.");
        }

        if (pending.length === 0) {
            return res.json({ updated: 0 });
        }

        const accessToken = await getPayPalAccessToken();
        let updated = 0;

        for (const row of pending) {

            const tokens = await vault.listPaymentTokensForCustomer({
                paypalApiBase: PAYPAL_API_BASE,
                accessToken,
                customerId: row.paypal_customer_id
            });

            const match = tokens[0];

            if (match) {

                const summary = vault.summarizePaymentSource(match.payment_source);

                await supabaseAdmin
                    .from("saved_payment_methods")
                    .update({
                        vault_id: match.id,
                        status: "saved",
                        method_type: summary.methodType,
                        paypal_email: summary.paypalEmail || null
                    })
                    .eq("id", row.id);

                updated += 1;

            }

        }

        res.json({ updated });

    } catch (err) {
        console.error(err);
        res.status(502).json({ error: err.message || "Could not sync saved payment methods." });
    }

});

app.post("/api/paypal/vault/setup-token", requireLogin, async (req, res) => {

    try {

        const existingCustomerId = await findExistingPaypalCustomerId(req.auth.user.id);
        const accessToken = await getPayPalAccessToken();

        const setupToken = await vault.createVaultSetupToken({
            paypalApiBase: PAYPAL_API_BASE,
            accessToken,
            existingCustomerId
        });

        res.json({ id: setupToken.id });

    } catch (err) {
        console.error(err);
        res.status(502).json({ error: err.message || "Could not start saving this payment method." });
    }

});

app.post("/api/paypal/vault/payment-token", requireLogin, async (req, res) => {

    try {

        const { setupTokenId } = req.body;

        if (!setupTokenId) {
            return res.status(400).json({ error: "setupTokenId is required." });
        }

        const accessToken = await getPayPalAccessToken();

        const paymentToken = await vault.exchangeSetupTokenForPaymentToken({
            paypalApiBase: PAYPAL_API_BASE,
            accessToken,
            setupTokenId
        });

        const summary = vault.summarizePaymentSource(paymentToken.payment_source);

        const { error } = await supabaseAdmin
            .from("saved_payment_methods")
            .upsert(
                {
                    user_id: req.auth.user.id,
                    paypal_customer_id: paymentToken.customer.id,
                    vault_id: paymentToken.id,
                    status: "saved",
                    method_type: summary.methodType,
                    paypal_email: summary.paypalEmail || null
                },
                { onConflict: "vault_id" }
            );

        if (error) {
            console.error(error);
            return res.status(502).json({ error: "Payment method was saved with PayPal, but we couldn't record it. Please try again." });
        }

        res.status(201).json({ ok: true });

    } catch (err) {
        console.error(err);
        res.status(502).json({ error: err.message || "Could not save this payment method." });
    }

});

// Pay with a saved PayPal wallet — no popup/approval needed since the
// customer already consented when they first saved it.
app.post("/api/orders/pay-with-saved", requireLogin, async (req, res) => {

    try {

        const { cart, customer, shippingMethodId, savedMethodId, discountCode, fulfillment } = req.body;
        const isPickup = isPickupRequest(fulfillment);

        // Gift cards use the regular PayPal buttons (or Place order), never
        // the one-tap saved PayPal button.
        if (typeof req.body.giftCardCode === "string" && req.body.giftCardCode.trim()) {
            return res.status(400).json({ error: "To use a gift card, please pay with the regular PayPal button below." });
        }

        const addressErrors = isPickup ? [] : validateShippingAddress(customer);

        if (addressErrors.length > 0) {
            return res.status(400).json({ error: addressErrors.join(" ") });
        }

        const { data: method, error: lookupError } = await supabaseAdmin
            .from("saved_payment_methods")
            .select("vault_id")
            .eq("id", savedMethodId)
            .eq("user_id", req.auth.user.id)
            .eq("status", "saved")
            .single();

        if (lookupError || !method) {
            return res.status(404).json({ error: "Saved payment method not found." });
        }

        const stockCheck = await checkStockAvailability(cart);

        if (!stockCheck.ok) {
            const message = stockCheck.issues
                .map(issue => `${issue.name} (only ${issue.available} left)`)
                .join(", ");
            return res.status(409).json({
                error: `Some items in your cart aren't available in the quantity requested: ${message}.`
            });
        }

        const { total, lines, categoryTotals } = await priceCart(cart);
        const { shippingCost, shippingMethodName } = await resolveFulfillment(fulfillment, categoryTotals, shippingMethodId);

        const discount = await discountHelpers.resolveDiscount({
            rawCode: discountCode,
            itemsTotal: total,
            userId: req.auth.user.id,
            email: customer?.email,
            checkLimits: true
        });

        const totals = orderTotals(total, shippingCost, discount);

        const accessToken = await getPayPalAccessToken();

        const createResponse = await fetch(`${PAYPAL_API_BASE}/v2/checkout/orders`, {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                Authorization: `Bearer ${accessToken}`
            },
            body: JSON.stringify({
                intent: "CAPTURE",
                payment_source: {
                    paypal: { vault_id: method.vault_id }
                },
                purchase_units: [
                    {
                        amount: paypalAmount(totals),
                        items: lines.map(line => ({
                            name: line.name.substring(0, 127),
                            unit_amount: { currency_code: "USD", value: line.unitPrice.toFixed(2) },
                            quantity: String(line.quantity)
                        })),
                        description: "Corner Barr order",
                        ...(PAYEE_EMAIL ? { payee: { email_address: PAYEE_EMAIL } } : {})
                    }
                ]
            })
        });

        const order = await createResponse.json();

        if (!createResponse.ok) {
            console.error("PayPal create (saved method) error:", order);
            return res.status(502).json({ error: "Could not start checkout with your saved PayPal." });
        }

        if (order.status === "PAYER_ACTION_REQUIRED") {
            // Rare, but possible — PayPal wants the customer to re-approve.
            // Fall back to normal interactive checkout for this order.
            return res.status(409).json({
                error: "Your saved PayPal needs to be re-approved. Please use the regular PayPal button instead.",
                requiresInteractiveCheckout: true
            });
        }

        // Usually a separate capture call is still needed even with a
        // saved payment source, but handle the case where PayPal already
        // completed it during creation, so we don't call capture twice.
        let capture = order;

        if (order.status !== "COMPLETED") {

            const captureResponse = await fetch(
                `${PAYPAL_API_BASE}/v2/checkout/orders/${order.id}/capture`,
                {
                    method: "POST",
                    headers: {
                        "Content-Type": "application/json",
                        Authorization: `Bearer ${accessToken}`
                    }
                }
            );

            capture = await captureResponse.json();

            if (!captureResponse.ok) {
                console.error("PayPal capture (saved method) error:", capture);
                return res.status(502).json({ error: "Could not complete payment with your saved PayPal." });
            }

        }

        try {
            await decrementStockForOrder(lines);
        } catch (stockErr) {
            console.error("Stock unavailable after successful payment (saved method) — refunding:", stockErr);

            const captureId = extractCaptureId(capture);

            if (captureId) {
                try {
                    await refundCapture(captureId, accessToken);
                } catch (refundErr) {
                    console.error(
                        "CRITICAL — payment captured, stock unavailable, AND automatic refund failed. " +
                        "This capture must be refunded manually in the PayPal dashboard:", captureId, refundErr
                    );
                }
            } else {
                console.error("CRITICAL — could not find a capture ID to refund for PayPal order:", order.id);
            }

            return res.status(409).json({
                error: "One or more items in your cart just sold out. Your payment has been refunded — please review your cart and try again."
            });
        }

        const { data: insertedOrder, error: insertError } = await supabaseAdmin
            .from("orders")
            .insert({
                user_id: req.auth.user.id,
                customer_name: customer?.name || null,
                customer_email: customer?.email || null,
                customer_phone: customer?.phone || null,
                customer_notes: customer?.notes || null,
                ...buildAddressColumns(isPickup ? {} : customer),
                fulfillment: isPickup ? "pickup" : "ship",
                paypal_order_id: order.id,
                paypal_capture_status: capture.status || null,
                ...orderMoneyColumns(totals, discount, capture, order.id),
                shipping_method_name: shippingMethodName,
                items: lines
            })
            .select()
            .single();

        if (insertError || !insertedOrder) {
            // Payment already succeeded — don't fail the customer's
            // checkout, but log loudly so the order can be recreated.
            console.error(
                "CRITICAL — payment succeeded (saved PayPal) but the order was NOT saved. Recreate it from PayPal order:",
                order.id, "Customer email:", customer?.email || "(none)", insertError
            );
        } else {
            await notifyOrderReceived(req.auth.user.id, insertedOrder.id);
            // The owner gets notified of every new order, including
            // ones paid with a saved PayPal account.
            await notifyOwnerOfNewOrder(insertedOrder);
            // Sent in the background so the customer's checkout isn't slowed down.
            emailOwnerNewOrder(insertedOrder).catch(err => console.error("New order email failed:", err));
            emailCustomerOrderReceived(insertedOrder).catch(err => console.error("Order confirmation email failed:", err));
            // Save PayPal's fee on the order (for the sales records). Runs in
            // the background and can never affect the order itself.
            recordPaypalFee(insertedOrder.id, insertedOrder.paypal_order_id).catch(err => console.error("Could not record PayPal fee:", err));
        }

        // Giveaway: a free gift card for qualifying orders (never fails the order).
        const giveaway = insertedOrder && insertedOrder.id ? await giftCards.awardGiveawayIfEarned(insertedOrder) : null;

        res.json(insertedOrder && insertedOrder.id
            ? { ...capture, receiptUrl: receiptUrl(insertedOrder.id), receiptNumber: receiptNumber(insertedOrder.id), ...(giveaway ? { giveaway } : {}) }
            : capture);

    } catch (err) {
        console.error(err);
        res.status(400).json({ error: err.message || "Could not complete this order.", ...(err && err.isDiscountError ? { discountError: true } : {}) });
    }

});

/* =========================================
   PAYPAL FEE (for the sales records)
   Looks up what PayPal charged in fees for an order and saves it in
   orders.paypal_fee. Only ever writes that one column.
========================================= */

async function recordPaypalFee(orderId, paypalOrderId) {

    if (!orderId || !paypalOrderId) {
        return;
    }

    const accessToken = await getPayPalAccessToken();

    const response = await fetch(`${PAYPAL_API_BASE}/v2/checkout/orders/${encodeURIComponent(paypalOrderId)}`, {
        headers: { Authorization: `Bearer ${accessToken}` }
    });

    const paypalOrder = await response.json();

    if (!response.ok) {
        console.error("PayPal fee lookup failed for order", orderId, paypalOrder);
        return;
    }

    const captures = (paypalOrder.purchase_units || []).flatMap(unit => unit?.payments?.captures || []);

    const fees = captures
        .map(capture => capture?.seller_receivable_breakdown?.paypal_fee?.value)
        .filter(value => value !== undefined && value !== null && Number.isFinite(Number(value)));

    if (fees.length === 0) {
        console.warn("PayPal didn't report a fee for order", orderId);
        return;
    }

    const totalFee = Math.round(fees.reduce((sum, value) => sum + Number(value), 0) * 100) / 100;

    const { error } = await supabaseAdmin
        .from("orders")
        .update({ paypal_fee: totalFee })
        .eq("id", orderId);

    if (error) {
        console.error("Could not save PayPal fee for order", orderId, error);
    }

}

/* =========================================
   REFUND SYNC (from PayPal webhook)
   When a refund happens directly on PayPal (not through the site's
   "Issue Refund" button), this updates the order's refunded amount to
   match PayPal. It ONLY changes refunded_amount — it never cancels the
   order or touches its shipping status. It sets the total from PayPal's
   own records (not by adding), so running it twice is harmless.
========================================= */

async function syncRefundsFromPayPal(refundResource) {

    const accessToken = await getPayPalAccessToken();

    // Find the PayPal order ID this refund belongs to.
    let paypalOrderId = refundResource?.supplementary_data?.related_ids?.order_id || null;

    if (!paypalOrderId) {

        const captureLink = (refundResource?.links || []).find(link => link.rel === "up");

        if (captureLink?.href && captureLink.href.startsWith(PAYPAL_API_BASE)) {

            const captureResponse = await fetch(captureLink.href, {
                headers: { Authorization: `Bearer ${accessToken}` }
            });

            const captureData = await captureResponse.json();

            if (captureResponse.ok) {
                paypalOrderId = captureData?.supplementary_data?.related_ids?.order_id || null;
            }

        }

    }

    if (!paypalOrderId) {
        console.error("Refund webhook: could not tell which PayPal order this refund belongs to.", refundResource?.id);
        return;
    }

    const { data: order, error: lookupError } = await supabaseAdmin
        .from("orders")
        .select("*")
        .eq("paypal_order_id", paypalOrderId)
        .maybeSingle();

    if (lookupError) {
        console.error("Refund webhook: could not look up order", paypalOrderId, lookupError);
        return;
    }

    if (!order) {
        console.warn("Refund webhook: no order on the site matches PayPal order", paypalOrderId);
        return;
    }

    // Ask PayPal for the full, current list of refunds on this order.
    const orderResponse = await fetch(`${PAYPAL_API_BASE}/v2/checkout/orders/${paypalOrderId}`, {
        headers: { Authorization: `Bearer ${accessToken}` }
    });

    const paypalOrder = await orderResponse.json();

    if (!orderResponse.ok) {
        console.error("Refund webhook: could not load PayPal order", paypalOrderId, paypalOrder);
        return;
    }

    const refunds = (paypalOrder.purchase_units || [])
        .flatMap(unit => unit?.payments?.refunds || []);

    if (refunds.length === 0) {
        console.warn("Refund webhook: PayPal shows no refunds yet for order", paypalOrderId);
        return;
    }

    const paypalRefundedTotal = Math.round(
        refunds
            .filter(refund => refund.status === "COMPLETED" || refund.status === "PENDING")
            .reduce((sum, refund) => sum + Number(refund?.amount?.value || 0), 0) * 100
    ) / 100;

    const alreadyRecorded = Math.round(Number(order.refunded_amount || 0) * 100) / 100;

    // Nothing new (e.g. this refund was made with the site's own button).
    if (paypalRefundedTotal <= alreadyRecorded) {
        return;
    }

    const { error: updateError } = await supabaseAdmin
        .from("orders")
        .update({ refunded_amount: paypalRefundedTotal })
        .eq("id", order.id);

    if (updateError) {
        console.error("Refund webhook: could not save refunded amount for order", order.id, updateError);
        return;
    }

    await notifyCustomerOfRefund(order, paypalRefundedTotal - alreadyRecorded);

    console.log(`Refund synced from PayPal: order ${order.id} now shows $${paypalRefundedTotal.toFixed(2)} refunded.`);

}

/* =========================================
   PAYPAL WEBHOOK
   Only works once the site has a real public URL PayPal can reach —
   see PAYPAL_WEBHOOK_ID in .env.example for setup notes.
========================================= */

app.post("/api/webhooks/paypal", async (req, res) => {

    // Always 200 quickly so PayPal doesn't retry a webhook we've already
    // safely ignored (e.g. before PAYPAL_WEBHOOK_ID is configured).
    if (!PAYPAL_WEBHOOK_ID) {
        console.warn("Received a PayPal webhook but PAYPAL_WEBHOOK_ID isn't set — ignoring.");
        return res.status(200).send();
    }

    try {

        const accessToken = await getPayPalAccessToken();

        const isValid = await vault.verifyWebhookSignature({
            paypalApiBase: PAYPAL_API_BASE,
            accessToken,
            webhookId: PAYPAL_WEBHOOK_ID,
            headers: req.headers,
            body: req.body
        });

        if (!isValid) {
            console.warn("Rejected a PayPal webhook with an invalid signature.");
            return res.status(400).send();
        }

        if (req.body.event_type === "PAYMENT.CAPTURE.REFUNDED") {

            // Answer PayPal right away, then sync a little later. The wait
            // lets the site's own "Issue Refund" button finish saving
            // first, so a refund made on the site is never counted twice
            // and the customer never gets two refund notifications.
            res.status(200).send();

            const resource = req.body.resource;

            setTimeout(() => {
                syncRefundsFromPayPal(resource).catch(err => {
                    console.error("Refund sync from PayPal failed:", err);
                });
            }, 15000);

            return;

        }

        if (req.body.event_type === "VAULT.PAYMENT-TOKEN.CREATED") {

            const resource = req.body.resource;
            const customerId = resource?.customer?.id;
            const vaultId = resource?.id;

            if (customerId && vaultId) {

                const summary = vault.summarizePaymentSource(resource.payment_source);

                // Complete whichever pending row matches this customer —
                // created earlier in recordVaultResultIfPresent().
                await supabaseAdmin
                    .from("saved_payment_methods")
                    .update({
                        vault_id: vaultId,
                        status: "saved",
                        method_type: summary.methodType,
                        paypal_email: summary.paypalEmail || null
                    })
                    .eq("paypal_customer_id", customerId)
                    .eq("status", "pending");

            }

        }

        // Subscription payments, activations, cancellations, failures.
        const eventType = String(req.body.event_type || "");
        if (eventType === "PAYMENT.SALE.COMPLETED" || eventType.startsWith("BILLING.SUBSCRIPTION.")) {
            await subscriptionBilling.handleWebhookEvent(req.body);
        }

        res.status(200).send();

    } catch (err) {
        console.error("Error handling PayPal webhook:", err);
        // Still 200 — a broken webhook handler shouldn't make PayPal hammer
        // us with retries. The /sync endpoint is the fallback either way.
        res.status(200).send();
    }

});

require("./data/labels")(app, { requireOwner, supabaseAdmin });
require("./data/engraving")(app, { express, requireOwner, supabaseAdmin });
require("./data/seo")(app, { supabaseAdmin });
registerCategoryRoutes(app, { requireOwner, supabaseAdmin, helpers: categoryHelpers });
require("./data/guestReviews")(app, { express, requireOwner, supabaseAdmin, createNotification });
require("./data/subscriptions")(app, { requireOwner, supabaseAdmin });
registerPickupRoutes(app, { requireOwner });
registerReceiptRoutes(app);
require("./data/customers").registerCustomerRoutes(app, { requireOwner });
giftCards.registerGiftCardRoutes(app, {
    requireOwner,
    getAuthContext,
    getPayPalAccessToken,
    PAYPAL_API_BASE,
    PAYEE_EMAIL,
    extractCaptureId,
    refundCapture
});
registerDiscountRoutes(app, { requireOwner, supabaseAdmin, getAuthContext, priceCart, helpers: discountHelpers });

const subscriptionBilling = createSubscriptionBilling({
    supabaseAdmin,
    getPayPalAccessToken,
    paypalApiBase: PAYPAL_API_BASE
});
registerSubscriptionBillingRoutes(app, { requireLogin, requireOwner, supabaseAdmin, billing: subscriptionBilling });
subscriptionBilling.startBackgroundSync();
require("./data/signupAlerts").startSignupAlerts();
giftCards.startGiftCardSender();

app.listen(PORT, () => {
    console.log(`Corner Barr server running at http://localhost:${PORT}`);
    console.log(`PayPal mode: ${PAYPAL_MODE}`);
});