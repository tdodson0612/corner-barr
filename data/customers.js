// data/customers.js
//
// CUSTOMERS + EMAIL SIGNUP BOX (update 35)
//
// 1) The "Get new items, sales & discount codes" box at the bottom of every
//    page. Anyone can type their email (no account needed). It's saved in
//    newsletter_signups and Ashley gets an email so she can add them to
//    Mailchimp. Typing the same email twice is fine (saved once).
//
// 2) Manage Shop > Customers: everyone with an account plus everyone from
//    the signup box, with how many orders they've placed and how much
//    they've spent. Ashley can download the people who said YES to emails
//    as a file Mailchimp can import.

const { supabaseAdmin } = require("./supabase");
const { emailOwnerNewsletterSignup } = require("./email");

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PER_PAGE = 200;

function cleanText(value, max) {
    return typeof value === "string" ? value.trim().substring(0, max) : "";
}

function cents(value) {
    return Math.round(Number(value || 0) * 100);
}

async function listAllUsers() {

    const users = [];

    for (let page = 1; page <= 500; page++) {

        const { data, error } = await supabaseAdmin.auth.admin.listUsers({ page, perPage: PER_PAGE });

        if (error) {
            throw error;
        }

        const batch = data?.users || [];
        users.push(...batch);

        if (batch.length < PER_PAGE) {
            break;
        }

    }

    return users;

}

async function selectAll(table, columns) {

    const rows = [];
    const pageSize = 1000;

    for (let from = 0; from < 1000000; from += pageSize) {

        const { data, error } = await supabaseAdmin
            .from(table)
            .select(columns)
            .order("created_at", { ascending: true })
            .range(from, from + pageSize - 1);

        if (error) {
            throw error;
        }

        rows.push(...(data || []));

        if (!data || data.length < pageSize) {
            break;
        }

    }

    return rows;

}

function registerCustomerRoutes(app, { requireOwner }) {

    // Simple per-visitor limit on signups (stops spam bots).
    const attempts = new Map();
    const WINDOW = 60 * 60 * 1000;
    const LIMIT = 10;

    function tooMany(req) {

        const key = String(req.headers["x-forwarded-for"] || "").split(",")[0].trim() || req.ip || "unknown";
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

    /* ---------- Public: the signup box ---------- */

    app.post("/api/newsletter", async (req, res) => {

        try {

            const body = req.body || {};

            // Hidden "website" field: real people leave it empty, bots fill it in.
            if (cleanText(body.website, 200)) {
                return res.json({ ok: true });
            }

            if (tooMany(req)) {
                return res.status(429).json({ error: "Too many tries. Please try again later." });
            }

            const email = cleanText(body.email, 200).toLowerCase();
            const name = cleanText(body.name, 100);

            if (!EMAIL_PATTERN.test(email)) {
                return res.status(400).json({ error: "Please type a valid email address." });
            }

            const { data, error } = await supabaseAdmin
                .from("newsletter_signups")
                .upsert({ email, name, source: "website" }, { onConflict: "email", ignoreDuplicates: true })
                .select("id");

            if (error) {
                console.error("Newsletter signup failed:", error);
                return res.status(502).json({ error: "Something went wrong. Please try again." });
            }

            // Only a brand-new signup comes back (a repeat comes back empty).
            if (data && data.length > 0) {
                emailOwnerNewsletterSignup({ email, name }).catch(err => console.error("Newsletter signup email failed:", err));
            }

            res.json({ ok: true });

        } catch (err) {
            console.error("Newsletter signup failed:", err);
            res.status(500).json({ error: "Something went wrong. Please try again." });
        }

    });

    /* ---------- Manage Shop > Customers (owner only) ---------- */

    app.get("/api/admin/customers", requireOwner, async (req, res) => {

        try {

            const [users, signups, orders] = await Promise.all([
                listAllUsers(),
                selectAll("newsletter_signups", "email, name, created_at"),
                selectAll("orders", "user_id, customer_email, subtotal, shipping_cost, refunded_amount, gift_card_refunded, created_at")
            ]);

            // Orders by account and by email.
            const byUser = new Map();
            const byEmail = new Map();

            for (const o of orders) {

                const spent = cents(o.subtotal) + cents(o.shipping_cost) - cents(o.refunded_amount) - cents(o.gift_card_refunded);
                const add = (map, key) => {
                    if (!key) return;
                    const t = map.get(key) || { count: 0, cents: 0, last: null };
                    t.count += 1;
                    t.cents += spent;
                    if (!t.last || o.created_at > t.last) t.last = o.created_at;
                    map.set(key, t);
                };

                if (o.user_id) {
                    add(byUser, o.user_id);
                } else {
                    add(byEmail, String(o.customer_email || "").toLowerCase());
                }

            }

            const signupByEmail = new Map(signups.map(s => [String(s.email).toLowerCase(), s]));
            const people = [];
            const seen = new Set();

            for (const u of users) {

                const email = String(u.email || "").toLowerCase();
                const meta = u.user_metadata || {};
                const signup = signupByEmail.get(email);
                const accountOrders = byUser.get(u.id) || { count: 0, cents: 0, last: null };
                const guestOrders = byEmail.get(email) || { count: 0, cents: 0, last: null };
                const last = [accountOrders.last, guestOrders.last].filter(Boolean).sort().pop() || null;

                seen.add(email);

                people.push({
                    email,
                    firstName: cleanText(meta.first_name, 50),
                    lastName: cleanText(meta.last_name, 50),
                    hasAccount: true,
                    emailConfirmed: Boolean(u.email_confirmed_at),
                    wantsEmails: meta.marketing_opt_in === true || Boolean(signup),
                    joined: u.created_at,
                    orders: accountOrders.count + guestOrders.count,
                    spent: (accountOrders.cents + guestOrders.cents) / 100,
                    lastOrder: last
                });

            }

            for (const s of signups) {

                const email = String(s.email).toLowerCase();

                if (seen.has(email)) {
                    continue;
                }

                const guestOrders = byEmail.get(email) || { count: 0, cents: 0, last: null };
                const parts = String(s.name || "").trim().split(/\s+/);

                people.push({
                    email,
                    firstName: parts[0] || "",
                    lastName: parts.slice(1).join(" "),
                    hasAccount: false,
                    emailConfirmed: false,
                    wantsEmails: true,
                    joined: s.created_at,
                    orders: guestOrders.count,
                    spent: guestOrders.cents / 100,
                    lastOrder: guestOrders.last
                });

            }

            people.sort((a, b) => String(b.joined || "").localeCompare(String(a.joined || "")));

            res.json(people);

        } catch (err) {
            console.error("Customer list failed:", err);
            res.status(502).json({ error: "Could not load customers." });
        }

    });

}

module.exports = { registerCustomerRoutes };
