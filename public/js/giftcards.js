// /corner-barr/public/js/giftcards.js
//
// The Gift Cards page (giftcards.html). The customer picks an amount, who
// it's for, an optional message and send date, then pays with PayPal.
// The server (data/giftCards.js) checks everything again, takes the
// payment, makes the gift card and emails it.

let giftSettings = { minAmount: 10, maxAmount: 500, promoEnabled: false, promoThreshold: 100, promoBonus: 0 };
let giftPaypalRendered = false;
let giftServerError = null;

function giftEl(id) {
    return document.getElementById(id);
}

function giftCents(value) {
    return Math.round(Number(value) * 100);
}

// Today in Oregon as "YYYY-MM-DD".
function giftToday() {
    return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Los_Angeles", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
}

function giftAddDays(ymd, days) {
    const [y, m, d] = ymd.split("-").map(Number);
    return new Date(Date.UTC(y, m - 1, d + days)).toISOString().slice(0, 10);
}

function giftPrettyDate(ymd) {
    const [y, m, d] = String(ymd).split("-").map(Number);
    return new Date(y, m - 1, d).toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric", year: "numeric" });
}

function giftAmountValue() {
    const raw = giftEl("giftAmountInput").value;
    const n = Number(raw);
    return raw !== "" && Number.isFinite(n) ? n : null;
}

function giftBonusFor(amount) {
    if (!giftSettings.promoEnabled || amount === null) return 0;
    return giftCents(amount) >= giftCents(giftSettings.promoThreshold) ? Number(giftSettings.promoBonus) : 0;
}

function giftSendTo() {
    const checked = document.querySelector('input[name="giftSendTo"]:checked');
    return checked ? checked.value : "recipient";
}

function giftWhen() {
    const checked = document.querySelector('input[name="giftWhen"]:checked');
    return checked ? checked.value : "now";
}

function giftFormData() {
    const sendTo = giftSendTo();
    return {
        amount: giftAmountValue(),
        sendTo,
        recipientName: sendTo === "recipient" ? giftEl("giftRecipientName").value.trim() : "",
        recipientEmail: sendTo === "recipient" ? giftEl("giftRecipientEmail").value.trim() : "",
        buyerName: giftEl("giftBuyerName").value.trim(),
        buyerEmail: giftEl("giftBuyerEmail").value.trim(),
        message: giftEl("giftMessage").value.trim(),
        sendOn: giftWhen() === "date" ? giftEl("giftSendOn").value : ""
    };
}

function showGiftError(message) {
    const box = giftEl("giftError");
    box.textContent = message;
    box.classList.add("visible");
}

function clearGiftError() {
    const box = giftEl("giftError");
    box.textContent = "";
    box.classList.remove("visible");
}

// Checks the form. Returns a message for the first problem, or "".
function giftFormProblem() {

    const data = giftFormData();
    const emailOk = value => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);

    if (data.amount === null || giftCents(data.amount) <= 0) {
        return "Please choose or type a gift card amount.";
    }

    if (Math.abs(data.amount * 100 - giftCents(data.amount)) > 1e-6) {
        return "Please use dollars and cents only (like 25 or 25.50).";
    }

    if (giftCents(data.amount) < giftCents(giftSettings.minAmount) || giftCents(data.amount) > giftCents(giftSettings.maxAmount)) {
        return `Gift cards can be ${money(giftSettings.minAmount)} to ${money(giftSettings.maxAmount)}.`;
    }

    if (data.sendTo === "recipient") {
        if (!data.recipientName) return "Please enter the name of the person you're sending it to.";
        if (!emailOk(data.recipientEmail)) return "Please enter their email address.";
    }

    if (!data.buyerName) return "Please enter your name.";
    if (!emailOk(data.buyerEmail)) return "Please enter your email address.";

    if (giftWhen() === "date") {
        const today = giftToday();
        if (!data.sendOn) return "Please choose the day to send it.";
        if (data.sendOn < today) return "The send date can't be in the past.";
        if (data.sendOn > giftAddDays(today, 366)) return "The send date must be within the next year.";
    }

    return "";

}

// Amount buttons, preview card, total line.
function updateGiftDisplay() {

    const amount = giftAmountValue();
    const bonus = giftBonusFor(amount);
    const valid = amount !== null && giftCents(amount) >= giftCents(giftSettings.minAmount) && giftCents(amount) <= giftCents(giftSettings.maxAmount);

    document.querySelectorAll("[data-gift-amount]").forEach(button => {
        button.classList.toggle("active", amount !== null && giftCents(button.dataset.giftAmount) === giftCents(amount));
    });

    giftEl("giftPreviewAmount").textContent = valid ? money((giftCents(amount) + giftCents(bonus)) / 100) : "$—";

    const toName = giftSendTo() === "recipient" ? giftEl("giftRecipientName").value.trim() : giftEl("giftBuyerName").value.trim();
    giftEl("giftPreviewTo").textContent = toName ? `For ${toName}` : "";

    const total = giftEl("giftTotal");

    if (!valid) {
        total.innerHTML = "";
    } else if (bonus > 0) {
        total.innerHTML = `You pay <strong>${money(amount)}</strong> · Gift card value <strong>${money((giftCents(amount) + giftCents(bonus)) / 100)}</strong> <span class="gift-bonus-tag">+${money(bonus)} bonus!</span>`;
    } else {
        total.innerHTML = `You pay <strong>${money(amount)}</strong> · Gift card value <strong>${money(amount)}</strong>`;
    }

    // Recipient fields only when sending to someone.
    const forSomeone = giftSendTo() === "recipient";
    giftEl("giftRecipientFields").classList.toggle("hidden", !forSomeone);
    giftEl("giftRecipientName").required = forSomeone;
    giftEl("giftRecipientEmail").required = forSomeone;

    // Date picker only when "on a day I choose".
    const onDate = giftWhen() === "date";
    giftEl("giftSendOn").classList.toggle("hidden", !onDate);
    giftEl("giftSendOn").required = onDate;

}

function renderGiftPromo() {

    const promo = giftEl("giftPromo");
    const help = giftEl("giftAmountHelp");

    help.textContent = `Any amount from ${money(giftSettings.minAmount)} to ${money(giftSettings.maxAmount)}.`;

    const amountInput = giftEl("giftAmountInput");
    amountInput.min = String(giftSettings.minAmount);
    amountInput.max = String(giftSettings.maxAmount);

    // Hide preset buttons that are outside the allowed range.
    document.querySelectorAll("[data-gift-amount]").forEach(button => {
        const value = giftCents(button.dataset.giftAmount);
        button.classList.toggle("hidden", value < giftCents(giftSettings.minAmount) || value > giftCents(giftSettings.maxAmount));
    });

    if (giftSettings.promoEnabled && Number(giftSettings.promoBonus) > 0) {
        promo.innerHTML = `🎁 <strong>Bonus deal:</strong> buy a ${money(giftSettings.promoThreshold)} gift card or more and we'll add <strong>${money(giftSettings.promoBonus)} free</strong> to the same card.`;
        promo.classList.remove("hidden");
    } else {
        promo.classList.add("hidden");
    }

}

function showGiftConfirmation(result) {

    const panel = giftEl("giftFormPanel");
    const box = giftEl("giftConfirmation");

    const whereTo = result.sendTo === "recipient"
        ? `${escapeHtml(result.recipientName || "")} (${escapeHtml(result.recipientEmail || "")})`
        : `you (${escapeHtml(result.buyerEmail || "")})`;

    const when = result.sendOn && !result.sent
        ? `We'll email the gift card to ${whereTo} on <strong>${escapeHtml(giftPrettyDate(result.sendOn))}</strong> at about 8am.`
        : `We emailed the gift card to ${whereTo}.`;

    box.innerHTML = `
        <p class="eyebrow">THANK YOU!</p>
        <h2>Your gift card is ready.</h2>
        <p class="checkout-note">
            ${money(Number(result.value))} Corner Barr gift card${Number(result.bonus) > 0 ? ` (includes your ${money(Number(result.bonus))} bonus)` : ""}.
        </p>
        <p class="checkout-note">${when}</p>
        <p class="checkout-note">Your receipt (with the gift card code) was emailed to ${escapeHtml(result.buyerEmail || "you")}.</p>
        ${result.receiptUrl && /^https:\/\//.test(result.receiptUrl)
            ? `<a class="secondary-button receipt-button" href="${escapeHtml(result.receiptUrl)}" target="_blank" rel="noopener">View or print receipt</a>`
            : ""}
        <p style="margin-top:22px;"><a class="primary-button" href="giftcards.html">Buy another gift card</a></p>
    `;

    panel.classList.add("hidden");
    box.classList.remove("hidden");
    box.scrollIntoView({ behavior: "smooth", block: "start" });

}

async function renderGiftPayPal() {

    if (giftPaypalRendered) {
        return;
    }

    await loadPayPalScript();

    if (typeof paypal === "undefined") {
        showGiftError("Payments couldn't load. Please refresh the page and try again.");
        return;
    }

    giftPaypalRendered = true;

    paypal.Buttons({

        style: { layout: "vertical", shape: "rect" },

        onClick: (data, actions) => {

            clearGiftError();

            const problem = giftFormProblem();

            if (problem) {
                showGiftError(problem);
                return actions.reject();
            }

            return actions.resolve();

        },

        createOrder: async () => {

            giftServerError = null;

            const response = await fetch("/api/gift-cards/order", {
                method: "POST",
                headers: { "Content-Type": "application/json", ...authHeaders() },
                body: JSON.stringify(giftFormData())
            });

            const data = await response.json().catch(() => ({}));

            if (!response.ok) {
                giftServerError = data.error || "Could not start the payment.";
                throw new Error(giftServerError);
            }

            return data.id;

        },

        onApprove: async data => {

            const response = await fetch(`/api/gift-cards/order/${encodeURIComponent(data.orderID)}/capture`, {
                method: "POST",
                headers: { "Content-Type": "application/json", ...authHeaders() },
                body: JSON.stringify(giftFormData())
            });

            const result = await response.json().catch(() => ({}));

            if (!response.ok) {
                giftServerError = result.error || "The payment could not be completed.";
                throw new Error(giftServerError);
            }

            showGiftConfirmation(result);

        },

        onCancel: () => {
            showGiftError("Payment was cancelled. Nothing was charged.");
        },

        onError: err => {
            console.error(err);
            showGiftError(giftServerError || "Something went wrong with the payment. Please try again.");
            giftServerError = null;
        }

    }).render("#giftPaypalButtons");

}

async function initGiftCardPage() {

    await initShared();

    try {
        const response = await fetch("/api/gift-cards/settings");
        if (response.ok) {
            giftSettings = await response.json();
        }
    } catch (err) {
        console.error("Gift card settings didn't load (using defaults):", err);
    }

    renderGiftPromo();

    const today = giftToday();
    const dateInput = giftEl("giftSendOn");
    dateInput.min = giftAddDays(today, 1);
    dateInput.max = giftAddDays(today, 366);

    document.querySelectorAll("[data-gift-amount]").forEach(button => {
        button.addEventListener("click", () => {
            giftEl("giftAmountInput").value = button.dataset.giftAmount;
            clearGiftError();
            updateGiftDisplay();
        });
    });

    ["giftAmountInput", "giftRecipientName", "giftBuyerName"].forEach(id => {
        giftEl(id).addEventListener("input", updateGiftDisplay);
    });

    document.querySelectorAll('input[name="giftSendTo"], input[name="giftWhen"]').forEach(input => {
        input.addEventListener("change", () => {
            clearGiftError();
            updateGiftDisplay();
        });
    });

    giftEl("giftCardForm").addEventListener("submit", event => event.preventDefault());

    // Start on $50 if it's allowed.
    if (giftCents(50) >= giftCents(giftSettings.minAmount) && giftCents(50) <= giftCents(giftSettings.maxAmount)) {
        giftEl("giftAmountInput").value = "50";
    }

    updateGiftDisplay();

    try {
        await renderGiftPayPal();
    } catch (err) {
        console.error(err);
        showGiftError("Payments couldn't load. Please refresh the page and try again.");
    }

}

initGiftCardPage();
