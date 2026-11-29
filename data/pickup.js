// data/pickup.js
//
// LOCAL PICKUP SETTINGS (Manage Shop > Shipping > Local Pickup)
//
// Ashley turns pickup on or off and sets:
//   - area_label   what customers see at checkout, e.g. "Shady Cove, OR"
//                  (a town or general area, NOT a street address)
//   - address      the exact pickup address. PRIVATE: never shown on the
//                  website. It's only sent to the customer in the
//                  "ready for pickup" email after they've ordered.
//   - instructions hours or how to pick up, e.g. "Text me when you're
//                  on your way". Shown at checkout and in the email.
//
// Pickup only shows at checkout when it's switched on AND has both an
// area and an address.

const { supabaseAdmin } = require("./supabase");

const COLUMNS = "enabled, area_label, address, instructions, updated_at";

async function getPickupSettings() {

    const { data, error } = await supabaseAdmin
        .from("pickup_settings")
        .select(COLUMNS)
        .eq("id", 1)
        .maybeSingle();

    if (error) {
        console.error("Could not load pickup settings:", error);
        return null;
    }

    return data || null;

}

function isPickupReady(settings) {
    return Boolean(
        settings
        && settings.enabled
        && String(settings.area_label || "").trim()
        && String(settings.address || "").trim()
    );
}

// What the public website may know: no street address.
function publicPickupInfo(settings) {

    if (!isPickupReady(settings)) {
        return { enabled: false };
    }

    return {
        enabled: true,
        areaLabel: settings.area_label.trim(),
        instructions: String(settings.instructions || "").trim()
    };

}

function registerPickupRoutes(app, { requireOwner }) {

    // Checkout: is pickup offered, and where (town only)?
    app.get("/api/pickup", async (req, res) => {
        const settings = await getPickupSettings();
        res.json(publicPickupInfo(settings));
    });

    app.get("/api/admin/pickup", requireOwner, async (req, res) => {

        const settings = await getPickupSettings();

        res.json(settings || { enabled: false, area_label: "", address: "", instructions: "" });

    });

    app.put("/api/admin/pickup", requireOwner, async (req, res) => {

        const body = req.body || {};
        const clean = {
            id: 1,
            enabled: body.enabled === true,
            area_label: typeof body.area_label === "string" ? body.area_label.trim().substring(0, 80) : "",
            address: typeof body.address === "string" ? body.address.trim().substring(0, 300) : "",
            instructions: typeof body.instructions === "string" ? body.instructions.trim().substring(0, 500) : "",
            updated_at: new Date().toISOString()
        };

        if (clean.enabled && (!clean.area_label || !clean.address)) {
            return res.status(400).json({ error: "To turn pickup on, fill in both the area customers see and the pickup address." });
        }

        const { data, error } = await supabaseAdmin
            .from("pickup_settings")
            .upsert(clean, { onConflict: "id" })
            .select(COLUMNS)
            .single();

        if (error) {
            console.error("Could not save pickup settings:", error);
            return res.status(502).json({ error: "Could not save pickup settings." });
        }

        res.json(data);

    });

}

module.exports = { getPickupSettings, isPickupReady, publicPickupInfo, registerPickupRoutes };
