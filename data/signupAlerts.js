// data/signupAlerts.js
//
// NEW ACCOUNT EMAILS FOR ASHLEY
//
// Every few minutes the server checks for new website accounts and emails
// Ashley (OWNER_EMAIL) about each one, saying whether the customer checked
// "Email me about new items, sales and discount codes" when they signed up.
// That tells her who she may add to her Mailchimp list.
//
//   - Only accounts with a CONFIRMED email are sent (no typos or fakes).
//   - Each account is emailed about once. The signup_alerts table
//     remembers who's been done.
//   - The very first time this runs, every account that already exists is
//     marked as done WITHOUT emailing, so Ashley doesn't get a flood of
//     emails about old accounts.

const { supabaseAdmin } = require("./supabase");
const { emailOwnerNewSignup, emailCustomerWelcome } = require("./email");
const { describeOffer } = require("./discounts");

const CHECK_EVERY_MS = 5 * 60 * 1000;
const PER_PAGE = 200;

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

async function alreadyAlertedIds() {

    const ids = new Set();
    const pageSize = 1000;

    for (let from = 0; from < 1000000; from += pageSize) {

        const { data, error } = await supabaseAdmin
            .from("signup_alerts")
            .select("user_id")
            .range(from, from + pageSize - 1);

        if (error) {
            throw error;
        }

        (data || []).forEach(row => ids.add(row.user_id));

        if (!data || data.length < pageSize) {
            break;
        }

    }

    return ids;

}

// Ashley's welcome code, if one is switched on and within its dates.
async function activeWelcomeCode() {

    const { data, error } = await supabaseAdmin
        .from("discount_codes")
        .select("code, discount_type, discount_value, min_order, starts_on, ends_on")
        .eq("is_welcome", true)
        .eq("is_active", true)
        .limit(1);

    if (error) {
        console.error("Welcome email: code lookup failed (sending without a code):", error);
        return null;
    }

    const row = data && data[0];

    if (!row) {
        return null;
    }

    const today = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Los_Angeles", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());

    if ((row.starts_on && today < row.starts_on) || (row.ends_on && today > row.ends_on)) {
        return null;
    }

    return { code: row.code, offer: describeOffer(row), minOrder: row.min_order };

}

function wantsMarketing(user) {
    return user?.user_metadata?.marketing_opt_in === true;
}

let running = false;

async function checkForNewSignups() {

    // Never run two checks at the same time.
    if (running) {
        return;
    }

    running = true;

    try {

        const users = await listAllUsers();
        const done = await alreadyAlertedIds();

        // First run ever: mark everyone who already exists, email nobody.
        if (done.size === 0) {

            if (users.length > 0) {

                const rows = users.map(u => ({ user_id: u.id, emailed: false }));

                const { error } = await supabaseAdmin
                    .from("signup_alerts")
                    .upsert(rows, { onConflict: "user_id", ignoreDuplicates: true });

                if (error) {
                    throw error;
                }

                console.log(`New-account emails: started. ${users.length} existing account(s) marked as already known.`);

            }

            return;

        }

        const newConfirmed = users.filter(u => !done.has(u.id) && u.email && u.email_confirmed_at);

        for (const user of newConfirmed) {

            // Claim this account first. If another server already claimed
            // it, nothing comes back and we skip it (no double emails).
            const { data: claimed, error } = await supabaseAdmin
                .from("signup_alerts")
                .upsert({ user_id: user.id, emailed: true }, { onConflict: "user_id", ignoreDuplicates: true })
                .select("user_id");

            if (error) {
                console.error("New-account email: could not record", user.id, error);
                continue;
            }

            if (!claimed || claimed.length === 0) {
                continue;
            }

            const meta = user.user_metadata || {};
            const cleanName = value => (typeof value === "string" ? value.trim().substring(0, 50) : "");

            await emailOwnerNewSignup({
                email: user.email,
                firstName: cleanName(meta.first_name),
                lastName: cleanName(meta.last_name),
                createdAt: user.created_at,
                wantsMarketing: wantsMarketing(user)
            });

            // Welcome email to the customer (once; only new accounts reach here).
            const welcome = await activeWelcomeCode();
            const sent = await emailCustomerWelcome({ email: user.email, firstName: cleanName(meta.first_name), welcome });

            if (sent) {
                const { error: markError } = await supabaseAdmin
                    .from("signup_alerts")
                    .update({ welcome_sent_at: new Date().toISOString() })
                    .eq("user_id", user.id);
                if (markError) console.error("Welcome email sent but not recorded:", user.id, markError);
            }

        }

    } catch (err) {
        console.error("New-account email check failed:", err?.message || err?.name || "", err?.status || "", err);
    } finally {
        running = false;
    }

}

function startSignupAlerts() {
    // First check 1 minute after the server starts, then every 5 minutes.
    setTimeout(() => {
        checkForNewSignups();
        setInterval(checkForNewSignups, CHECK_EVERY_MS);
    }, 60 * 1000);
}

module.exports = { startSignupAlerts, checkForNewSignups };
