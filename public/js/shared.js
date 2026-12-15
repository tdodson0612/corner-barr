// /corner-barr/js/shared.js
//
// Everything on this page that appears on every page of the site:
// the cart, checkout + PayPal, accounts/login, wishlist, order history,
// and the owner's "Manage Shop" admin panel. shop.js and product.js
// both load this first and call initShared() before doing their own
// page-specific rendering.


/* =========================================
   SHARED DOM ELEMENTS
   (populated by cacheSharedDom(), called after the header/modals
   partials have been injected into the page — see partials.js)
========================================= */

let cartButton, cartDrawer, cartOverlay, closeCartButton, cartItemsContainer,
    cartTotal, cartCount;

let checkoutButton, checkoutModal, closeCheckoutButton, checkoutTotal,
    checkoutForm, checkoutError, paypalButtonContainer, checkoutFormFields,
    orderConfirmation, shippingOptionsContainer;

let accountButton, manageShopButton, accountModal, closeAccountButton,
    accountLoggedOut, accountLoggedIn, accountForm, accountEmailInput,
    accountPasswordInput, togglePasswordVisibility, passwordEyeIcon,
    accountError, accountFormTitle, accountSubmitButton, accountToggleText,
    accountToggleMode, accountEmailDisplay, logoutButton, myOrdersList,
    myWishlistList, myPaymentMethodsList, savePaypalButtonContainer;

let savedPaymentMethodsSection, savedPaymentMethodsList, saveWalletOption,
    saveWalletCheckbox;

let adminModal, closeAdminButton, adminError, adminTabListings, adminTabOrders,
    adminTabShipping, adminListingsSection, adminOrdersSection,
    adminShippingSection, adminOrdersList, adminProductList, adminProductForm,
    adminProductId, adminCategory, adminName, adminDescription, adminPrice,
    adminStock, adminDropZone, adminImagePreview, adminDropZoneText, adminImageInput,
    adminExtraPhotosLocked, adminExtraPhotosManager, adminExtraPhotosList,
    adminExtraDropZone, adminExtraImageInput,
    adminCancelEdit, adminSaveButton, adminFormTitle;

let adminShippingMethodsList, adminShippingMethodForm, adminShippingMethodId,
    adminShippingName, adminShippingPrice, adminShippingDaysMin,
    adminShippingDaysMax, adminShippingCancelEdit, adminShippingSaveButton,
    adminCategoryThresholdsList;

let adminTags;
let adminVariationsContainer, addVariationTypeButton;

let siteSearchInput, siteSearchClear, siteSearchResults;

let notificationBellButton, notificationBadge, notificationPanel,
    notificationList, markAllNotificationsRead, manageShopOrderBadge;


// The customer's shopping cart. Populated from localStorage by loadCart()
// during initShared(). Every page that loads shared.js shares this single
// in-memory array.
let cart = [];


function cacheSharedDom() {

    cartButton = document.getElementById("cartButton");
    cartDrawer = document.getElementById("cartDrawer");
    cartOverlay = document.getElementById("cartOverlay");
    closeCartButton = document.getElementById("closeCart");
    cartItemsContainer = document.getElementById("cartItems");
    cartTotal = document.getElementById("cartTotal");
    cartCount = document.getElementById("cartCount");

    checkoutButton = document.getElementById("checkoutButton");
    checkoutModal = document.getElementById("checkoutModal");
    closeCheckoutButton = document.getElementById("closeCheckout");
    checkoutTotal = document.getElementById("checkoutTotal");
    checkoutForm = document.getElementById("checkoutForm");
    checkoutError = document.getElementById("checkoutError");
    paypalButtonContainer = document.getElementById("paypal-button-container");
    checkoutFormFields = document.getElementById("checkoutFormFields");
    orderConfirmation = document.getElementById("orderConfirmation");
    shippingOptionsContainer = document.getElementById("shippingOptions");

    accountButton = document.getElementById("accountButton");
    manageShopButton = document.getElementById("manageShopButton");
    accountModal = document.getElementById("accountModal");
    closeAccountButton = document.getElementById("closeAccount");
    accountLoggedOut = document.getElementById("accountLoggedOut");
    accountLoggedIn = document.getElementById("accountLoggedIn");
    accountForm = document.getElementById("accountForm");
    accountEmailInput = document.getElementById("accountEmail");
    accountPasswordInput = document.getElementById("accountPassword");
    togglePasswordVisibility = document.getElementById("togglePasswordVisibility");
    passwordEyeIcon = document.getElementById("passwordEyeIcon");
    accountError = document.getElementById("accountError");
    accountFormTitle = document.getElementById("accountFormTitle");
    accountSubmitButton = document.getElementById("accountSubmitButton");
    accountToggleText = document.getElementById("accountToggleText");
    accountToggleMode = document.getElementById("accountToggleMode");
    accountEmailDisplay = document.getElementById("accountEmailDisplay");
    logoutButton = document.getElementById("logoutButton");
    myOrdersList = document.getElementById("myOrdersList");
    myWishlistList = document.getElementById("myWishlistList");
    myPaymentMethodsList = document.getElementById("myPaymentMethodsList");
    savePaypalButtonContainer = document.getElementById("savePaypalButtonContainer");

    savedPaymentMethodsSection = document.getElementById("savedPaymentMethodsSection");
    savedPaymentMethodsList = document.getElementById("savedPaymentMethodsList");
    saveWalletOption = document.getElementById("saveWalletOption");
    saveWalletCheckbox = document.getElementById("saveWalletCheckbox");

    adminModal = document.getElementById("adminModal");
    closeAdminButton = document.getElementById("closeAdmin");
    adminError = document.getElementById("adminError");
    adminTabListings = document.getElementById("adminTabListings");
    adminTabOrders = document.getElementById("adminTabOrders");
    adminTabShipping = document.getElementById("adminTabShipping");
    adminListingsSection = document.getElementById("adminListingsSection");
    adminOrdersSection = document.getElementById("adminOrdersSection");
    adminShippingSection = document.getElementById("adminShippingSection");
    adminOrdersList = document.getElementById("adminOrdersList");
    adminProductList = document.getElementById("adminProductList");
    adminProductForm = document.getElementById("adminProductForm");
    adminProductId = document.getElementById("adminProductId");
    adminCategory = document.getElementById("adminCategory");
    adminName = document.getElementById("adminName");
    adminDescription = document.getElementById("adminDescription");
    adminPrice = document.getElementById("adminPrice");
    adminStock = document.getElementById("adminStock");
    adminTags = document.getElementById("adminTags");
    adminVariationsContainer = document.getElementById("adminVariationsContainer");
    addVariationTypeButton = document.getElementById("addVariationTypeButton");
    adminDropZone = document.getElementById("adminDropZone");
    adminImagePreview = document.getElementById("adminImagePreview");
    adminDropZoneText = document.getElementById("adminDropZoneText");
    adminImageInput = document.getElementById("adminImageInput");
    adminExtraPhotosLocked = document.getElementById("adminExtraPhotosLocked");
    adminExtraPhotosManager = document.getElementById("adminExtraPhotosManager");
    adminExtraPhotosList = document.getElementById("adminExtraPhotosList");
    adminExtraDropZone = document.getElementById("adminExtraDropZone");
    adminExtraImageInput = document.getElementById("adminExtraImageInput");
    adminCancelEdit = document.getElementById("adminCancelEdit");
    adminSaveButton = document.getElementById("adminSaveButton");
    adminFormTitle = document.getElementById("adminFormTitle");

    adminShippingMethodsList = document.getElementById("adminShippingMethodsList");
    adminShippingMethodForm = document.getElementById("adminShippingMethodForm");
    adminShippingMethodId = document.getElementById("adminShippingMethodId");
    adminShippingName = document.getElementById("adminShippingName");
    adminShippingPrice = document.getElementById("adminShippingPrice");
    adminShippingDaysMin = document.getElementById("adminShippingDaysMin");
    adminShippingDaysMax = document.getElementById("adminShippingDaysMax");
    adminShippingCancelEdit = document.getElementById("adminShippingCancelEdit");
    adminShippingSaveButton = document.getElementById("adminShippingSaveButton");
    adminCategoryThresholdsList = document.getElementById("adminCategoryThresholdsList");

    siteSearchInput = document.getElementById("siteSearchInput");
    siteSearchClear = document.getElementById("siteSearchClear");
    siteSearchResults = document.getElementById("siteSearchResults");

    notificationBellButton = document.getElementById("notificationBellButton");
    notificationBadge = document.getElementById("notificationBadge");
    notificationPanel = document.getElementById("notificationPanel");
    notificationList = document.getElementById("notificationList");
    markAllNotificationsRead = document.getElementById("markAllNotificationsRead");
    manageShopOrderBadge = document.getElementById("manageShopOrderBadge");

}


function money(value) {

    return new Intl.NumberFormat("en-US", {
        style: "currency",
        currency: "USD"
    }).format(value);

}


// Anything at or below this shows "Only N left!" instead of a plain
// "In Stock" — low enough to create real urgency, high enough that it
// isn't screaming about every routine restock level.
const LOW_STOCK_THRESHOLD = 5;

function getStockStatus(stock) {

    const quantity = Number(stock);

    if (!Number.isFinite(quantity) || quantity <= 0) {
        return { label: "Out of Stock", className: "stock-status-out", outOfStock: true, quantity: 0 };
    }

    if (quantity <= LOW_STOCK_THRESHOLD) {
        return {
            label: `Only ${quantity} left!`,
            className: "stock-status-low",
            outOfStock: false,
            quantity
        };
    }

    return { label: "In Stock", className: "stock-status-in", outOfStock: false, quantity };

}


function stockStatusMarkup(stock) {
    const status = getStockStatus(stock);
    return `<span class="stock-status ${status.className}">${escapeHtml(status.label)}</span>`;
}


/* =========================================
   LOCAL STORAGE (cart persistence)
========================================= */

function loadCart() {

    const savedCart = localStorage.getItem("cornerBarrCart");

    if (!savedCart) {
        return;
    }

    try {
        cart = JSON.parse(savedCart);
    } catch (error) {
        console.error("Could not load saved cart.", error);
        cart = [];
    }

}


function saveCart() {
    localStorage.setItem("cornerBarrCart", JSON.stringify(cart));
}


/* =========================================
   CUTTING BOARD PRODUCTS
========================================= */

function addStandardProductToCart(product, category) {

    // Products with options (like Size) must be chosen on their own page.
    const hasOptions = Array.isArray(product.variations)
        && product.variations[0]
        && Array.isArray(product.variations[0].options)
        && product.variations[0].options.length > 0;

    if (hasOptions) {
        window.location.href = `product.html?id=${encodeURIComponent(product.id)}`;
        return;
    }

    const item = {

        id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,

        productId: product.id,
        category, // "soap" | "holiday"

        name: product.name,
        price: product.price, // used for on-screen display only; server re-verifies
        quantity: 1,

        engraving: "",
        style: "",
        giftMessage: ""

    };

    cart.push(item);

    saveCart();
    renderCart();
    showAddedToCartNotice(item.name);

}


function renderCart() {

    cartItemsContainer.innerHTML = "";

    if (cart.length === 0) {

        cartItemsContainer.innerHTML = `
            <div class="empty-cart">
                Your cart is empty.
                <br><br>
                Choose something handmade and make it yours.
            </div>
        `;

        cartTotal.textContent = money(0);
        cartCount.textContent = "0";

        checkoutButton.disabled = true;
        checkoutButton.style.opacity = "0.5";

        return;

    }

    checkoutButton.disabled = false;
    checkoutButton.style.opacity = "1";

    let total = 0;
    let quantity = 0;

    cart.forEach(item => {

        total += item.price * item.quantity;
        quantity += item.quantity;

        const element = document.createElement("div");
        element.className = "cart-item";

        const engraving = item.engraving
            ? `Engraving: ${escapeHtml(item.engraving)}`
            : (item.engravingPhotoPath ? "" : "No engraving");

        const details = [item.style, engraving]
            .filter(Boolean)
            .map(escapeHtml)
            .join("<br>");

        const gift = item.giftMessage ? "<br>Gift message included" : "";
        const photo = item.engravingPhotoPath ? "<br>Photo engraving included" : "";

        element.innerHTML = `
            <div class="cart-item-image"></div>

            <div>
                <div class="cart-item-name">${escapeHtml(item.name)}</div>

                <div class="cart-item-details">
                    ${details}
                    ${gift}
                    ${photo}
                </div>

                <div class="quantity-controls">
                    <button type="button" data-minus="${item.id}">−</button>
                    <span>${item.quantity}</span>
                    <button type="button" data-plus="${item.id}">+</button>
                </div>

                <button class="remove-item" type="button" data-remove="${item.id}">
                    Remove
                </button>
            </div>

            <div class="cart-item-price">
                ${money(item.price * item.quantity)}
            </div>
        `;

        cartItemsContainer.appendChild(element);

    });

    cartTotal.textContent = money(total);
    cartCount.textContent = quantity.toString();

    attachCartEvents();

}


/* =========================================
   CART EVENTS
========================================= */

function attachCartEvents() {

    document.querySelectorAll("[data-minus]").forEach(button => {
        button.addEventListener("click", () => changeQuantity(button.dataset.minus, -1));
    });

    document.querySelectorAll("[data-plus]").forEach(button => {
        button.addEventListener("click", () => changeQuantity(button.dataset.plus, 1));
    });

    document.querySelectorAll("[data-remove]").forEach(button => {
        button.addEventListener("click", () => removeCartItem(button.dataset.remove));
    });

}


function changeQuantity(itemId, amount) {

    const item = cart.find(cartItem => cartItem.id === itemId);

    if (!item) {
        return;
    }

    // Soft, UX-only cap — the real enforcement happens server-side at
    // checkout regardless, since stock can change after this was added.
    if (amount > 0 && typeof item.availableStock === "number" && item.quantity + amount > item.availableStock) {
        alert(
            item.availableStock <= 0
                ? `Sorry, "${item.name}" is out of stock.`
                : `Sorry, only ${item.availableStock} of "${item.name}" ${item.availableStock === 1 ? "is" : "are"} available.`
        );
        return;
    }

    item.quantity += amount;

    if (item.quantity <= 0) {
        cart = cart.filter(cartItem => cartItem.id !== itemId);
    }

    saveCart();
    renderCart();
    refreshCheckoutIfOpen();

}


function removeCartItem(itemId) {

    cart = cart.filter(item => item.id !== itemId);

    saveCart();
    renderCart();
    refreshCheckoutIfOpen();

}


/* =========================================
   "ADDED TO CART" NOTICE
   Adding an item no longer opens the cart. Instead a short message
   slides in and the Cart button at the top gives a little bounce, so the
   customer keeps shopping and taps Cart when they're ready to check out.
========================================= */

let addedToCartTimer = null;

function showAddedToCartNotice(itemName) {

    let notice = document.getElementById("addedToCartNotice");

    if (!notice) {
        notice = document.createElement("div");
        notice.id = "addedToCartNotice";
        notice.className = "added-to-cart-notice";
        notice.setAttribute("role", "status");
        notice.setAttribute("aria-live", "polite");
        document.body.appendChild(notice);
    }

    notice.innerHTML = `
        <span class="added-to-cart-check" aria-hidden="true">✓</span>
        <span>
            <strong>${escapeHtml(itemName || "Item")}</strong> was added to your cart.
            <span class="added-to-cart-hint">Tap <strong>Cart</strong> at the top when you're ready to check out.</span>
        </span>
    `;

    // Restart the slide-in if it's already showing.
    notice.classList.remove("show");
    void notice.offsetWidth;
    notice.classList.add("show");

    if (cartButton) {
        cartButton.classList.remove("cart-button-bump");
        void cartButton.offsetWidth;
        cartButton.classList.add("cart-button-bump");
    }

    clearTimeout(addedToCartTimer);
    addedToCartTimer = setTimeout(() => notice.classList.remove("show"), 4000);

}

// "Continue Shopping": close the checkout and the cart, stay on this page.
function continueShopping() {
    closeCheckout();
    closeCart();
}


/* =========================================
   CART DRAWER
========================================= */

function hideAddedToCartNotice() {
    clearTimeout(addedToCartTimer);
    const notice = document.getElementById("addedToCartNotice");
    if (notice) notice.classList.remove("show");
}

function openCart() {
    hideAddedToCartNotice();
    cartDrawer.classList.add("open");
    cartOverlay.classList.add("open");
    document.body.style.overflow = "hidden";
}


function closeCart() {
    cartDrawer.classList.remove("open");
    cartOverlay.classList.remove("open");
    document.body.style.overflow = "";
}


/* =========================================
   SHIPPING
========================================= */


// Mirrors the same mapping used server-side (data/pricing.js) — this
// copy is for display purposes only; the server always re-verifies.
const CART_CATEGORY_TO_DB_CATEGORY = {
    custom: "cutting_board",
    board: "cutting_board",
    soap: "soap_candle",
    holiday: "holiday",
    resin: "resin_craft",
    jewelry: "jewelry"
};

let shippingMethods = [];
let categoryShippingThresholds = [];
let shippingDataLoaded = false;
let selectedShippingMethodId = null;


async function loadShippingData() {

    if (shippingDataLoaded) {
        return;
    }

    const response = await fetch("/api/shipping");
    const data = await response.json();

    if (!response.ok) {
        throw new Error(data.error || "Could not load shipping options.");
    }

    shippingMethods = data.methods;
    categoryShippingThresholds = data.thresholds;
    shippingDataLoaded = true;

    if (shippingMethods.length > 0) {
        selectedShippingMethodId = shippingMethods[0].id;
    }

}


function computeCartCategoryTotals() {

    const totals = {};

    cart.forEach(item => {
        const dbCategory = CART_CATEGORY_TO_DB_CATEGORY[item.category] || item.category;
        totals[dbCategory] = (totals[dbCategory] || 0) + item.price * item.quantity;
    });

    return totals;

}


function isFreeShippingEligible() {

    const totals = computeCartCategoryTotals();
    const categories = Object.keys(totals);

    if (categories.length === 0) {
        return false;
    }

    return categories.every(category => {

        const setting = categoryShippingThresholds.find(row => row.category === category);
        const threshold = setting ? setting.free_shipping_threshold : null;

        return threshold !== null && threshold !== undefined && totals[category] >= Number(threshold);

    });

}


/* =========================================
   LOCAL PICKUP (checkout)
   "Ship it to me" or "Pick up at the shop". Pickup is free, hides the
   address fields, and tells the server fulfillment = "pickup".
========================================= */

let deliveryChoice = "ship";
let pickupInfo = { enabled: false };   // from /api/pickup (town only, never the address)

// Shows or hides the pickup choice at checkout, based on Ashley's
// Manage Shop > Shipping > Local Pickup settings.
async function loadPickupOption() {

    try {
        const response = await fetch("/api/pickup");
        pickupInfo = response.ok ? await response.json() : { enabled: false };
    } catch (err) {
        pickupInfo = { enabled: false };
    }

    const row = document.getElementById("pickupOptionRow");
    const area = document.getElementById("pickupAreaText");

    if (row) {
        row.classList.toggle("hidden", !pickupInfo.enabled);
    }

    if (area && pickupInfo.enabled) {
        area.textContent = [
            `${pickupInfo.areaLabel} · exact address emailed when your order is ready`,
            pickupInfo.instructions
        ].filter(Boolean).join(" · ");
    }

    if (!pickupInfo.enabled && isPickupChosen()) {
        setDeliveryChoice("ship");
    }

}

const ADDRESS_FIELD_IDS = ["customerAddress1", "customerCity", "customerState", "customerZip"];

function isPickupChosen() {
    return deliveryChoice === "pickup";
}

function setDeliveryChoice(choice) {

    deliveryChoice = choice === "pickup" ? "pickup" : "ship";

    const pickup = isPickupChosen();
    const addressFields = document.getElementById("shippingAddressFields");
    const shippingSection = document.getElementById("shippingSection");
    const pickupNote = document.getElementById("pickupNote");

    if (addressFields) addressFields.classList.toggle("hidden", pickup);
    if (shippingSection) shippingSection.classList.toggle("hidden", pickup);
    if (pickupNote) pickupNote.classList.toggle("hidden", !pickup);

    // Address is only required when shipping.
    ADDRESS_FIELD_IDS.forEach(id => {
        const input = document.getElementById(id);
        if (input) input.required = !pickup;
    });

    document.querySelectorAll('input[name="deliveryChoice"]').forEach(input => {
        input.checked = input.value === deliveryChoice;
    });

    updateCheckoutTotalDisplay();

}

function getShippingCost() {

    if (isPickupChosen()) {
        return 0;
    }

    if (isFreeShippingEligible()) {
        return 0;
    }

    const method = shippingMethods.find(m => m.id === selectedShippingMethodId);
    return method ? Number(method.price) : 0;

}


function renderShippingOptions() {

    const isFree = isFreeShippingEligible();

    if (isFree) {
        shippingOptionsContainer.innerHTML = `
            <div class="shipping-free-banner">🎉 Your order qualifies for free shipping!</div>
        `;
        updateCheckoutTotalDisplay();
        return;
    }

    if (shippingMethods.length === 0) {
        shippingOptionsContainer.innerHTML = `<p class="checkout-note">No shipping methods are set up yet.</p>`;
        return;
    }

    if (!shippingMethods.some(m => m.id === selectedShippingMethodId)) {
        selectedShippingMethodId = shippingMethods[0].id;
    }

    shippingOptionsContainer.innerHTML = shippingMethods.map(method => {

        const days = (method.estimated_days_min && method.estimated_days_max)
            ? `(${method.estimated_days_min}–${method.estimated_days_max} days)`
            : "";

        return `
            <label class="shipping-option-row">
                <input type="radio" name="shippingMethod" value="${method.id}" ${method.id === selectedShippingMethodId ? "checked" : ""}>
                <div class="shipping-option-main">
                    <span>
                        <span class="shipping-option-name">${escapeHtml(method.name)}</span>
                        <span class="shipping-option-days">${days}</span>
                    </span>
                    <span class="shipping-option-price">${money(Number(method.price))}</span>
                </div>
            </label>
        `;

    }).join("");

    shippingOptionsContainer.querySelectorAll('input[name="shippingMethod"]').forEach(input => {
        input.addEventListener("change", () => {
            selectedShippingMethodId = input.value;
            updateCheckoutTotalDisplay();
        });
    });

    updateCheckoutTotalDisplay();

}


// The checkout numbers, in cents so they always add up.
function checkoutAmounts() {

    const c = value => Math.round(Number(value || 0) * 100);
    const itemsCents = c(cartTotalAmount());
    const discountCents = appliedDiscount ? Math.min(c(appliedDiscount.discountAmount), itemsCents) : 0;
    const grandCents = Math.max(0, itemsCents - discountCents) + c(getShippingCost());
    const giftCents = appliedGiftCard ? Math.max(0, Math.min(c(appliedGiftCard.balance), grandCents)) : 0;

    return {
        discount: discountCents / 100,
        grandTotal: grandCents / 100,
        giftCard: giftCents / 100,
        due: (grandCents - giftCents) / 100
    };

}

function updateCheckoutTotalDisplay() {

    const amounts = checkoutAmounts();
    const discount = amounts.discount;

    checkoutTotal.textContent = money(amounts.due);

    const totalLabel = document.getElementById("checkoutTotalLabel");

    if (totalLabel) {
        totalLabel.textContent = amounts.giftCard > 0 ? "Left to pay" : "Order total";
    }

    const giftRow = document.getElementById("checkoutGiftCardRow");

    if (giftRow) {
        if (amounts.giftCard > 0) {
            giftRow.querySelector("[data-gift-label]").textContent = `Gift card (order total ${money(amounts.grandTotal)})`;
            giftRow.querySelector("[data-gift-amount]").textContent = `-${money(amounts.giftCard)}`;
            giftRow.classList.remove("hidden");
        } else {
            giftRow.classList.add("hidden");
        }
    }

    updateGiveawayBanner(amounts);
    updateGiftCardPaymentMode(amounts);

    const discountRow = document.getElementById("checkoutDiscountRow");

    if (discountRow) {
        if (discount > 0) {
            discountRow.querySelector("[data-discount-label]").textContent = `Discount (${appliedDiscount.code})`;
            discountRow.querySelector("[data-discount-amount]").textContent = `-${money(discount)}`;
            discountRow.classList.remove("hidden");
        } else {
            discountRow.classList.add("hidden");
        }
    }

}


/* =========================================
   DISCOUNT CODES (checkout)
   The server works out every discount. The browser only shows it.
   One code per order; it comes off the items, not shipping.
========================================= */

let appliedDiscount = null;   // { code, discountAmount, offer } from the server
let welcomeOffer = null;      // { active, offer, eligible, code } from the server
let discountCheckCounter = 0;

function checkoutEmailValue() {
    const input = document.getElementById("customerEmail");
    return input ? input.value.trim() : "";
}

function setDiscountMessage(text, isError) {

    const el = document.getElementById("discountMessage");

    if (!el) {
        return;
    }

    el.textContent = text || "";
    el.classList.toggle("discount-message-error", Boolean(isError && text));

}

function renderAppliedDiscount() {

    const applied = document.getElementById("discountApplied");
    const row = document.getElementById("discountCodeRow");

    if (!applied || !row) {
        return;
    }

    if (appliedDiscount) {
        applied.innerHTML = `
            <span><strong>${escapeHtml(appliedDiscount.code)}</strong> · ${escapeHtml(appliedDiscount.offer)} (you save ${money(appliedDiscount.discountAmount)})</span>
            <button type="button" class="discount-remove-button" id="removeDiscountButton">Remove</button>
        `;
        applied.classList.remove("hidden");
        row.classList.add("hidden");
        document.getElementById("removeDiscountButton").addEventListener("click", removeDiscountCode);
    } else {
        applied.innerHTML = "";
        applied.classList.add("hidden");
        row.classList.remove("hidden");
    }

    updateCheckoutTotalDisplay();

}

// Asks the server what a code takes off this cart. Returns the discount,
// or throws with a message for the customer.
async function checkDiscountCode(code) {

    const response = await fetch("/api/discounts/check", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...authHeaders() },
        body: JSON.stringify({ code, cart, email: checkoutEmailValue() })
    });

    const data = await response.json().catch(() => ({}));

    if (!response.ok) {
        throw new Error(data.error || "Could not check that code.");
    }

    return data;

}

async function applyDiscountCode(rawCode, { quiet } = {}) {

    const code = String(rawCode || "").trim().toUpperCase().replace(/\s+/g, "");
    const button = document.getElementById("applyDiscountButton");

    if (!code) {
        if (!quiet) setDiscountMessage("Please type a code.", true);
        return false;
    }

    const myCheck = ++discountCheckCounter;

    if (button) button.disabled = true;
    if (!quiet) setDiscountMessage("Checking…", false);

    try {

        const discount = await checkDiscountCode(code);

        // A newer check started while this one was running: ignore this one.
        if (myCheck !== discountCheckCounter) {
            return false;
        }

        appliedDiscount = discount;
        setDiscountMessage(quiet ? "Your welcome discount was added." : "Code applied!", false);
        renderAppliedDiscount();
        return true;

    } catch (err) {

        // Not a discount code, but it looks like a gift card code
        // (GIFT-XXXX-XXXX): use it in the Gift card box instead.
        if (myCheck === discountCheckCounter && !quiet && looksLikeGiftCardCode(code)) {
            await moveCodeToGiftCardBox(code);
            return false;
        }

        if (myCheck === discountCheckCounter && !quiet) {
            setDiscountMessage(err.message, true);
        }

        return false;

    } finally {
        if (button) button.disabled = false;
    }

}

function looksLikeGiftCardCode(code) {
    return /^GIFT-?[A-Z0-9]{4}-?[A-Z0-9]{4}$/.test(String(code || "").toUpperCase().replace(/\s+/g, ""));
}

async function moveCodeToGiftCardBox(code) {

    const discountInput = document.getElementById("discountCodeInput");
    const giftInput = document.getElementById("giftCardInput");

    if (discountInput) discountInput.value = "";
    setDiscountMessage("That's a gift card code, so we put it in the Gift card box below.", false);

    if (giftInput) giftInput.value = normalizeGiftCardInput(code);

    const applied = await applyGiftCard(code);

    const giftSection = document.getElementById("giftCardMessage");
    if (giftSection && typeof giftSection.scrollIntoView === "function") {
        giftSection.scrollIntoView({ behavior: "smooth", block: "center" });
    }

    return applied;

}

function removeDiscountCode() {

    discountCheckCounter++;
    appliedDiscount = null;

    const input = document.getElementById("discountCodeInput");
    if (input) input.value = "";

    setDiscountMessage("", false);
    renderAppliedDiscount();

}

// The cart changed (or checkout re-opened): re-check the code so the
// discount matches the new cart. Drops it with a message if it no longer
// works (for example, the cart is now under the code's minimum).
async function refreshAppliedDiscount() {

    if (!appliedDiscount) {
        return;
    }

    const code = appliedDiscount.code;
    const myCheck = ++discountCheckCounter;

    try {

        const discount = await checkDiscountCode(code);

        if (myCheck === discountCheckCounter) {
            appliedDiscount = discount;
            renderAppliedDiscount();
        }

    } catch (err) {

        if (myCheck === discountCheckCounter) {
            appliedDiscount = null;
            renderAppliedDiscount();
            setDiscountMessage(`${code} was removed: ${err.message}`, true);
        }

    }

}

// Called when the server turns down a code while paying (for example, it
// was just used up). Removes it so the customer can pay without it.
function dropDiscountAfterServerError(message) {
    appliedDiscount = null;
    renderAppliedDiscount();
    setDiscountMessage(message, true);
}

/* =========================================
   GIVEAWAY BANNER AT CHECKOUT (update 34)
   "Spend $50+ (items, after discounts) while signed in and get a free
   $20 gift card." The server decides who gets one; this only explains it.
========================================= */

let checkoutGiveaway = null; // { active, amount, minSpend, remaining }

async function loadCheckoutGiveaway() {

    try {
        const response = await fetch("/api/gift-cards/giveaway");
        checkoutGiveaway = response.ok ? await response.json() : null;
    } catch (err) {
        checkoutGiveaway = null;
    }

    updateCheckoutTotalDisplay();

}

function updateGiveawayBanner(amounts) {

    const banner = document.getElementById("checkoutGiveawayBanner");

    if (!banner) {
        return;
    }

    const g = checkoutGiveaway;

    if (!g || !g.active || isOrderConfirmed()) {
        banner.classList.add("hidden");
        banner.innerHTML = "";
        return;
    }

    const c = value => Math.round(Number(value || 0) * 100);
    const itemsPaid = Math.max(0, c(cartTotalAmount()) - c(amounts.discount));
    const short = c(g.minSpend) - itemsPaid;
    const left = g.remaining === 1 ? "Only 1 left!" : `Only ${g.remaining} left!`;

    let html;

    if (!currentSession) {
        html = `🎁 <strong>Spend ${money(g.minSpend)}+ and get a free ${money(g.amount)} gift card</strong> for your next order. ${left}
            You need to be signed in to an account to get it.
            <button type="button" class="discount-link-button" id="giveawayLoginButton">Log in or create an account</button>`;
    } else if (short > 0) {
        html = `🎁 Add <strong>${money(short / 100)}</strong> more to get a <strong>free ${money(g.amount)} gift card</strong> for your next order. ${left}
            <span class="giveaway-fine-print">(Items after discounts; shipping doesn't count.)</span>`;
    } else {
        html = `🎁 <strong>You'll get a free ${money(g.amount)} gift card</strong> by email after you place this order! ${left}`;
    }

    banner.innerHTML = html;
    banner.classList.remove("hidden");

    const loginButton = document.getElementById("giveawayLoginButton");

    if (loginButton) {
        loginButton.addEventListener("click", () => {
            closeCheckout();
            openAccountModal();
        });
    }

}


/* =========================================
   GIFT CARDS AT CHECKOUT
   The server checks the gift card and takes the money off it. The
   browser only shows it. A gift card pays for items and shipping
   (after any discount code). Whatever it doesn't cover is paid with
   PayPal. If it covers everything, a "Place order" button replaces
   the PayPal buttons.
========================================= */

let appliedGiftCard = null;   // { code, balance } from the server
let giftCardCheckCounter = 0;

function normalizeGiftCardInput(value) {
    let raw = String(value || "").toUpperCase().replace(/[^A-Z0-9]/g, "");
    if (raw.startsWith("GIFT")) raw = raw.slice(4);
    return raw ? (raw.length === 8 ? `GIFT-${raw.slice(0, 4)}-${raw.slice(4)}` : `GIFT-${raw}`) : "";
}

function setGiftCardMessage(text, isError) {

    const el = document.getElementById("giftCardMessage");

    if (!el) {
        return;
    }

    el.textContent = text || "";
    el.classList.toggle("discount-message-error", Boolean(isError && text));

}

function renderAppliedGiftCard() {

    const applied = document.getElementById("giftCardApplied");
    const row = document.getElementById("giftCardRow");

    if (!applied || !row) {
        return;
    }

    if (appliedGiftCard) {
        applied.innerHTML = `
            <span><strong>${escapeHtml(appliedGiftCard.code)}</strong> · balance ${money(appliedGiftCard.balance)}</span>
            <button type="button" class="discount-remove-button" id="removeGiftCardButton">Remove</button>
        `;
        applied.classList.remove("hidden");
        row.classList.add("hidden");
        document.getElementById("removeGiftCardButton").addEventListener("click", () => removeGiftCard());
    } else {
        applied.innerHTML = "";
        applied.classList.add("hidden");
        row.classList.remove("hidden");
    }

    updateCheckoutTotalDisplay();

}

async function checkGiftCard(code) {

    const response = await fetch("/api/gift-cards/check", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code })
    });

    const data = await response.json().catch(() => ({}));

    if (!response.ok) {
        throw new Error(data.error || "Could not check that gift card.");
    }

    return data;

}

async function applyGiftCard(rawCode) {

    const code = normalizeGiftCardInput(rawCode);
    const button = document.getElementById("applyGiftCardButton");

    if (!code) {
        setGiftCardMessage("Please type your gift card code.", true);
        return false;
    }

    const myCheck = ++giftCardCheckCounter;

    if (button) button.disabled = true;
    setGiftCardMessage("Checking…", false);

    try {

        const card = await checkGiftCard(code);

        if (myCheck !== giftCardCheckCounter) {
            return false;
        }

        appliedGiftCard = card;
        renderAppliedGiftCard();

        const amounts = checkoutAmounts();
        setGiftCardMessage(
            amounts.due <= 0
                ? `Gift card applied! It covers your whole order (${money(Math.max(0, card.balance - amounts.giftCard))} will be left on it).`
                : `Gift card applied! ${money(amounts.giftCard)} comes off. Pay the rest (${money(amounts.due)}) with PayPal below.`,
            false
        );
        return true;

    } catch (err) {

        if (myCheck === giftCardCheckCounter) {
            setGiftCardMessage(err.message, true);
        }

        return false;

    } finally {
        if (button) button.disabled = false;
    }

}

function removeGiftCard(message) {

    giftCardCheckCounter++;
    appliedGiftCard = null;

    const input = document.getElementById("giftCardInput");
    if (input) input.value = "";

    setGiftCardMessage(message || "", Boolean(message));
    renderAppliedGiftCard();

}

// Checkout re-opened, or the server said the balance changed: get the
// latest balance (or drop the card with a message if it can't be used).
async function refreshAppliedGiftCard() {

    if (!appliedGiftCard) {
        return;
    }

    const code = appliedGiftCard.code;
    const myCheck = ++giftCardCheckCounter;

    try {

        const card = await checkGiftCard(code);

        if (myCheck === giftCardCheckCounter) {
            appliedGiftCard = card;
            renderAppliedGiftCard();
        }

    } catch (err) {

        if (myCheck === giftCardCheckCounter) {
            removeGiftCard(`${code} was removed: ${err.message}`);
        }

    }

}

function isOrderConfirmed() {
    return Boolean(orderConfirmation && orderConfirmation.style.display === "block");
}

// PayPal buttons, or the "Place order" button when the gift card pays for
// everything. The one-tap saved PayPal button is hidden while a gift card
// is applied.
function updateGiftCardPaymentMode(amounts) {

    const payContainer = document.getElementById("giftCardPayContainer");
    const placeholderNote = document.querySelector("#checkoutModal .payment-placeholder, .payment-placeholder");

    if (savedPaymentMethodsSection) {
        savedPaymentMethodsSection.style.display = appliedGiftCard ? "none" : "";
    }

    if (isOrderConfirmed()) {
        if (payContainer) payContainer.classList.add("hidden");
        return;
    }

    const coversAll = Boolean(appliedGiftCard) && amounts.giftCard > 0 && amounts.due <= 0;

    if (payContainer) payContainer.classList.toggle("hidden", !coversAll);
    if (paypalButtonContainer) paypalButtonContainer.style.display = coversAll ? "none" : "";
    if (saveWalletOption) saveWalletOption.style.display = coversAll ? "none" : "";
    if (placeholderNote) placeholderNote.style.display = coversAll ? "none" : "";

}

function checkoutCustomerFromForm() {
    return {
        name: document.getElementById("customerName").value.trim(),
        email: document.getElementById("customerEmail").value.trim(),
        phone: document.getElementById("customerPhone").value.trim(),
        notes: document.getElementById("customerNotes").value.trim(),
        address1: document.getElementById("customerAddress1").value.trim(),
        address2: document.getElementById("customerAddress2").value.trim(),
        city: document.getElementById("customerCity").value.trim(),
        state: document.getElementById("customerState").value.trim(),
        zip: document.getElementById("customerZip").value.trim()
    };
}

// "Place order" when the gift card covers everything.
async function placeGiftCardOrder() {

    clearCheckoutError();

    if (!checkoutForm.reportValidity()) {
        return;
    }

    const button = document.getElementById("placeGiftCardOrderButton");
    const originalText = button.textContent;

    button.disabled = true;
    button.textContent = "Placing your order…";

    try {

        const customer = checkoutCustomerFromForm();
        const shippingMethodId = isFreeShippingEligible() ? null : selectedShippingMethodId;
        const discountCode = appliedDiscount ? appliedDiscount.code : null;

        const response = await fetch("/api/orders/pay-with-gift-card", {
            method: "POST",
            headers: { "Content-Type": "application/json", ...authHeaders() },
            body: JSON.stringify({
                cart,
                customer,
                shippingMethodId,
                discountCode,
                giftCardCode: appliedGiftCard ? appliedGiftCard.code : null,
                fulfillment: deliveryChoice
            })
        });

        const details = await response.json().catch(() => ({}));

        if (!response.ok) {

            if (details.discountError) {
                dropDiscountAfterServerError(`${details.error} The code was removed.`);
                showCheckoutError(`${details.error} Nothing was taken off your gift card. The code was removed. Please try again.`);
                return;
            }

            if (details.giftCardError) {
                showCheckoutError(details.error || "Your gift card balance changed. Please check the total and try again.");
                await refreshAppliedGiftCard();
                return;
            }

            throw new Error(details.error || "Your order could not be placed.");

        }

        showOrderConfirmation(details);

        cart = [];
        saveCart();
        renderCart();
        removeDiscountCode();
        removeGiftCard();

        if (currentSession) {
            loadMyOrders();
        }

    } catch (err) {
        showCheckoutError(err.message || "Your order could not be placed. Please try again.");
    } finally {
        button.disabled = false;
        button.textContent = originalText;
    }

}

async function loadWelcomeOffer() {

    try {
        const response = await fetch("/api/discounts/welcome", { headers: authHeaders() });
        welcomeOffer = response.ok ? await response.json() : null;
    } catch (err) {
        welcomeOffer = null;
    }

    return welcomeOffer;

}

// Account window: "New here? Create an account and get 10% off..."
async function showWelcomeOfferInAccountModal() {

    const note = document.getElementById("welcomeOfferAccountNote");

    if (!note) {
        return;
    }

    const offer = await loadWelcomeOffer();

    if (offer && offer.active) {
        note.textContent = `New here? Create an account and get ${offer.offer} your first order!`;
        note.classList.remove("hidden");
    } else {
        note.classList.add("hidden");
    }

}

// Checkout: logged-in first-timers get the welcome code filled in for
// them. Guests see a note that they can get it by creating an account.
async function setupCheckoutDiscount() {

    const note = document.getElementById("welcomeOfferNote");

    if (note) {
        note.classList.add("hidden");
        note.innerHTML = "";
    }

    if (appliedDiscount) {
        await refreshAppliedDiscount();
    }

    const offer = await loadWelcomeOffer();

    if (!offer || !offer.active || !note) {
        return;
    }

    if (!currentSession) {

        note.innerHTML = `
            Create a free account and get <strong>${escapeHtml(offer.offer)} your first order</strong>.
            <button type="button" class="discount-link-button" id="welcomeOfferLoginButton">Log in or create an account</button>
        `;
        note.classList.remove("hidden");

        document.getElementById("welcomeOfferLoginButton").addEventListener("click", () => {
            closeCheckout();
            openAccountModal();
        });

        return;

    }

    if (offer.eligible && offer.code && !appliedDiscount) {
        await applyDiscountCode(offer.code, { quiet: true });
    }

}


/* =========================================
   CHECKOUT / PAYPAL
========================================= */

let paypalScriptLoaded = false;
let paypalButtonsRendered = false;

// The server's message when starting or finishing a PayPal payment fails
// (PayPal's own error handler only gets a generic error).
let checkoutStartError = null;

function cartTotalAmount() {
    return cart.reduce((sum, item) => sum + item.price * item.quantity, 0);
}


function refreshCheckoutIfOpen() {

    if (!checkoutModal.classList.contains("open")) {
        return;
    }

    if (cart.length === 0) {
        closeCheckout();
        return;
    }

    if (shippingDataLoaded) {
        renderShippingOptions();
    } else {
        checkoutTotal.textContent = money(cartTotalAmount());
    }

    refreshAppliedDiscount();

}


function showCheckoutError(message) {
    checkoutError.textContent = message;
    checkoutError.classList.add("visible");
}


function clearCheckoutError() {
    checkoutError.textContent = "";
    checkoutError.classList.remove("visible");
}


async function loadPayPalScript() {

    if (paypalScriptLoaded) {
        return;
    }

    const configResponse = await fetch("/api/config");
    const config = await configResponse.json();

    if (!config.paypalClientId) {
        showCheckoutError(
            "Online payments aren't configured yet. Add your PayPal credentials to .env on the server."
        );
        return;
    }

    await new Promise((resolve, reject) => {

        const script = document.createElement("script");

        script.src = `https://www.paypal.com/sdk/js?client-id=${encodeURIComponent(config.paypalClientId)}&currency=USD`;
        script.onload = resolve;
        script.onerror = () => reject(new Error("Could not load PayPal."));

        document.head.appendChild(script);

    });

    paypalScriptLoaded = true;

}


function renderPayPalButtons() {

    if (paypalButtonsRendered || typeof paypal === "undefined") {
        return;
    }

    paypalButtonsRendered = true;

    paypal.Buttons({

        style: {
            layout: "vertical",
            shape: "rect"
        },

        onClick: (data, actions) => {

            clearCheckoutError();

            if (!checkoutForm.reportValidity()) {
                return actions.reject();
            }

            return actions.resolve();

        },

        createOrder: async () => {

            clearCheckoutError();

            const customer = {
                name: document.getElementById("customerName").value.trim(),
                email: document.getElementById("customerEmail").value.trim(),
                phone: document.getElementById("customerPhone").value.trim(),
                notes: document.getElementById("customerNotes").value.trim(),
                address1: document.getElementById("customerAddress1").value.trim(),
                address2: document.getElementById("customerAddress2").value.trim(),
                city: document.getElementById("customerCity").value.trim(),
                state: document.getElementById("customerState").value.trim(),
                zip: document.getElementById("customerZip").value.trim()
            };

            const shippingMethodId = isFreeShippingEligible() ? null : selectedShippingMethodId;
            const saveWallet = currentSession ? saveWalletCheckbox.checked : false;
            const discountCode = appliedDiscount ? appliedDiscount.code : null;
            const giftCardCode = appliedGiftCard ? appliedGiftCard.code : null;

            checkoutStartError = null;

            const response = await fetch("/api/orders", {
                method: "POST",
                headers: { "Content-Type": "application/json", ...authHeaders() },
                body: JSON.stringify({ cart, customer, shippingMethodId, saveWallet, discountCode, giftCardCode, customerEmail: customer.email, fulfillment: deliveryChoice })
            });

            const order = await response.json();

            if (!response.ok) {
                // Shown by onError below (PayPal hides the real message).
                checkoutStartError = order.error || "Could not start checkout.";
                if (order.discountError) {
                    dropDiscountAfterServerError(`${checkoutStartError} The code was removed. You can pay without it.`);
                    checkoutStartError = `${checkoutStartError} The code was removed. Please try again.`;
                }
                if (order.giftCardError) {
                    removeGiftCard(`${checkoutStartError}`);
                    checkoutStartError = `${checkoutStartError} The gift card was removed. Please try again.`;
                }
                if (order.giftCardCoversAll) {
                    refreshAppliedGiftCard();
                }
                throw new Error(checkoutStartError);
            }

            return order.id;

        },

        onApprove: async (data) => {

            const customer = {
                name: document.getElementById("customerName").value.trim(),
                email: document.getElementById("customerEmail").value.trim(),
                phone: document.getElementById("customerPhone").value.trim(),
                notes: document.getElementById("customerNotes").value.trim(),
                address1: document.getElementById("customerAddress1").value.trim(),
                address2: document.getElementById("customerAddress2").value.trim(),
                city: document.getElementById("customerCity").value.trim(),
                state: document.getElementById("customerState").value.trim(),
                zip: document.getElementById("customerZip").value.trim()
            };

            const shippingMethodId = isFreeShippingEligible() ? null : selectedShippingMethodId;

            const discountCode = appliedDiscount ? appliedDiscount.code : null;
            const giftCardCode = appliedGiftCard ? appliedGiftCard.code : null;

            const response = await fetch(`/api/orders/${data.orderID}/capture`, {
                method: "POST",
                headers: { "Content-Type": "application/json", ...authHeaders() },
                body: JSON.stringify({ cart, customer, shippingMethodId, discountCode, giftCardCode, fulfillment: deliveryChoice })
            });

            const details = await response.json();

            if (!response.ok) {
                checkoutStartError = details.error || "Payment could not be completed.";
                if (details.discountError) {
                    dropDiscountAfterServerError(`${checkoutStartError} You haven't been charged. The code was removed.`);
                    checkoutStartError = `${checkoutStartError} You haven't been charged. The code was removed. Please try again.`;
                }
                if (giftCardCode) {
                    // The balance may have changed: show the latest.
                    refreshAppliedGiftCard();
                }
                throw new Error(checkoutStartError);
            }

            showOrderConfirmation(details);

            cart = [];
            saveCart();
            renderCart();
            removeDiscountCode();
            removeGiftCard();

            if (currentSession) {
                loadMyOrders();
                syncPendingPaymentMethods();
            }

        },

        onCancel: () => {
            showCheckoutError("Checkout was cancelled. Your cart has been saved.");
        },

        onError: (err) => {
            console.error(err);
            showCheckoutError(checkoutStartError || "Something went wrong processing your payment. Please try again.");
            checkoutStartError = null;
        }

    }).render("#paypal-button-container");

}


// The "CHECKOUT / Almost there." heading above the form. Hidden once the
// order is confirmed, so it doesn't sit above "Thank you!".
function setCheckoutHeaderVisible(visible) {
    const modal = checkoutFormFields ? checkoutFormFields.closest(".checkout-modal") : null;
    if (!modal) {
        return;
    }
    Array.from(modal.children).forEach(child => {
        if (child === checkoutFormFields) {
            return;
        }
        const isHeader = child.matches(".eyebrow, h2, .checkout-note")
            && child.compareDocumentPosition(checkoutFormFields) & Node.DOCUMENT_POSITION_FOLLOWING;
        if (isHeader) {
            child.style.display = visible ? "" : "none";
        }
    });
}


function showOrderConfirmation(details) {

    checkoutFormFields.style.display = "none";
    paypalButtonContainer.style.display = "none";

    const giveawayBanner = document.getElementById("checkoutGiveawayBanner");
    if (giveawayBanner) giveawayBanner.classList.add("hidden");

    const giftPay = document.getElementById("giftCardPayContainer");
    if (giftPay) giftPay.classList.add("hidden");
    setCheckoutHeaderVisible(false);

    const payerName =
        details && details.payer && details.payer.name
            ? details.payer.name.given_name
            : "";

    orderConfirmation.innerHTML = `
        <p class="eyebrow">ORDER CONFIRMED</p>
        <h2>Thank you${payerName ? `, ${escapeHtml(payerName)}` : ""}!</h2>
        ${details && details.paidWithGiftCard
            ? `<p class="checkout-note">
                   Your order has been received and was paid with your gift card.
                   ${Number.isFinite(Number(details.giftCardBalance)) ? `Gift card balance left: <strong>${money(Number(details.giftCardBalance))}</strong>.` : ""}
               </p>`
            : `<p class="checkout-note">
                   Your order has been received. A confirmation was processed
                   through PayPal${details && details.id ? ` (reference ${escapeHtml(details.id)})` : ""}.
               </p>`}
        ${details && details.giveaway && Number(details.giveaway.amount) > 0
            ? `<p class="checkout-note giveaway-earned">🎁 <strong>You earned a free ${money(Number(details.giveaway.amount))} gift card!</strong> We emailed it to you. Use it on your next order.</p>`
            : ""}
        ${isPickupChosen()
            ? `<p class="checkout-note"><strong>Local pickup:</strong> we'll email you the pickup address and instructions when your order is ready.</p>`
            : ""}
        ${details && details.receiptUrl && /^https:\/\//.test(details.receiptUrl)
            ? `<p class="checkout-note">${details.receiptNumber ? `Receipt #: <strong>${escapeHtml(details.receiptNumber)}</strong><br>` : ""}We also emailed you a receipt.</p>
               <a class="secondary-button receipt-button" href="${escapeHtml(details.receiptUrl)}" target="_blank" rel="noopener">View or print receipt</a>`
            : ""}
    `;

    orderConfirmation.style.display = "block";

}


function resetCheckoutModal() {

    checkoutFormFields.style.display = "";
    setCheckoutHeaderVisible(true);
    paypalButtonContainer.style.display = "";
    orderConfirmation.style.display = "none";
    orderConfirmation.innerHTML = "";

    saveWalletCheckbox.checked = false;
    savedPaymentMethodsSection.classList.add("hidden");

    clearCheckoutError();

}


async function openCheckout() {

    if (cart.length === 0) {
        return;
    }

    resetCheckoutModal();

    checkoutTotal.textContent = money(cartTotalAmount());

    checkoutModal.classList.add("open");

    try {

        await loadShippingData();
        renderShippingOptions();

        // Pickup choice (only if switched on). Never blocks checkout.
        await loadPickupOption();

        // Discount code box + welcome offer. Never blocks checkout.
        await setupCheckoutDiscount().catch(err => console.error("Discount setup failed:", err));

        // Giveaway banner. Never blocks checkout.
        await loadCheckoutGiveaway().catch(err => console.error("Giveaway load failed:", err));

        // Gift card (if one was applied before): latest balance.
        await refreshAppliedGiftCard().catch(err => console.error("Gift card refresh failed:", err));
        updateCheckoutTotalDisplay();

        if (currentSession) {
            saveWalletOption.classList.remove("hidden");
            await loadSavedMethodsForCheckout();
        } else {
            saveWalletOption.classList.add("hidden");
            savedPaymentMethodsSection.classList.add("hidden");
        }

        await loadPayPalScript();
        renderPayPalButtons();

    } catch (err) {
        console.error(err);
        showCheckoutError("Could not load checkout. Check your connection and try again.");
    }

}


async function loadSavedMethodsForCheckout() {

    try {

        const response = await fetch("/api/saved-payment-methods", { headers: authHeaders() });
        const methods = await response.json();

        if (!response.ok || methods.length === 0) {
            savedPaymentMethodsSection.classList.add("hidden");
            return;
        }

        savedPaymentMethodsSection.classList.remove("hidden");

        savedPaymentMethodsList.innerHTML = methods.map(method => {

            const label = method.method_type === "card"
                ? `${escapeHtml(method.card_brand || "Card")} ending in ${escapeHtml(method.card_last4 || "****")}`
                : `PayPal${method.paypal_email ? ` (${escapeHtml(method.paypal_email)})` : ""}`;

            return `
                <button type="button" class="saved-payment-method-button" data-pay-with-saved="${method.id}">
                    Pay with ${label}
                </button>
            `;

        }).join("");

        savedPaymentMethodsList.querySelectorAll("[data-pay-with-saved]").forEach(button => {
            button.addEventListener("click", () => payWithSavedMethod(button.dataset.payWithSaved, button));
        });

    } catch (err) {
        console.error(err);
        savedPaymentMethodsSection.classList.add("hidden");
    }

}


async function payWithSavedMethod(savedMethodId, button) {

    clearCheckoutError();

    if (appliedGiftCard) {
        showCheckoutError("To use a gift card, please pay with the regular PayPal button below.");
        return;
    }

    if (!checkoutForm.reportValidity()) {
        return;
    }

    button.disabled = true;
    button.textContent = "Processing…";

    try {

        const customer = {
            name: document.getElementById("customerName").value.trim(),
            email: document.getElementById("customerEmail").value.trim(),
            phone: document.getElementById("customerPhone").value.trim(),
            notes: document.getElementById("customerNotes").value.trim(),
            address1: document.getElementById("customerAddress1").value.trim(),
            address2: document.getElementById("customerAddress2").value.trim(),
            city: document.getElementById("customerCity").value.trim(),
            state: document.getElementById("customerState").value.trim(),
            zip: document.getElementById("customerZip").value.trim()
        };

        const shippingMethodId = isFreeShippingEligible() ? null : selectedShippingMethodId;

        const discountCode = appliedDiscount ? appliedDiscount.code : null;

        const response = await fetch("/api/orders/pay-with-saved", {
            method: "POST",
            headers: { "Content-Type": "application/json", ...authHeaders() },
            body: JSON.stringify({ cart, customer, shippingMethodId, savedMethodId, discountCode, fulfillment: deliveryChoice })
        });

        const details = await response.json();

        if (!response.ok) {

            if (details.requiresInteractiveCheckout) {
                showCheckoutError(details.error);
                return;
            }

            if (details.discountError) {
                dropDiscountAfterServerError(`${details.error} The code was removed.`);
                showCheckoutError(`${details.error} You haven't been charged. The code was removed. Please try again.`);
                return;
            }

            throw new Error(details.error || "Payment could not be completed.");

        }

        showOrderConfirmation(details);

        cart = [];
        saveCart();
        renderCart();
        removeDiscountCode();
        loadMyOrders();

    } catch (err) {
        showCheckoutError(err.message || "Payment could not be completed. Please try again.");
    } finally {
        button.disabled = false;
        loadSavedMethodsForCheckout();
    }

}


function closeCheckout() {
    checkoutModal.classList.remove("open");
}


/* =========================================
   ACCOUNTS (Supabase Auth)
========================================= */

let supabaseClient = null;
let currentSession = null;
let currentRole = "customer";
let isSignUpMode = false;

async function initSupabaseAuth() {

    const response = await fetch("/api/config");
    const config = await response.json();

    if (!config.supabaseUrl || !config.supabaseAnonKey) {
        console.warn("Supabase isn't configured yet — accounts and the admin panel are disabled.");
        return;
    }

    supabaseClient = supabase.createClient(config.supabaseUrl, config.supabaseAnonKey);

    const { data: { session } } = await supabaseClient.auth.getSession();
    await handleAuthChange(session);

    supabaseClient.auth.onAuthStateChange((_event, session) => {
        handleAuthChange(session);
    });

}


async function handleAuthChange(session) {

    currentSession = session;

    if (!session) {
        currentRole = "customer";
        showLoggedOutView();
        updateOwnerUI();
        return;
    }

    try {

        const response = await fetch("/api/me", {
            headers: { Authorization: `Bearer ${session.access_token}` }
        });

        const me = await response.json();

        currentRole = me.role || "customer";
        showLoggedInView(me.email || session.user.email);

    } catch (err) {
        console.error(err);
        currentRole = "customer";
    }

    updateOwnerUI();

}


function updateOwnerUI() {
    manageShopButton.classList.toggle("hidden", currentRole !== "owner");
    updateNotificationUI();
    updateManageShopOrderBadge();

    // Product pages: re-draw reviews now that we know who's logged in.
    if (typeof refreshReviewsForAuth === "function") {
        refreshReviewsForAuth();
    }
}


async function updateManageShopOrderBadge() {

    if (currentRole !== "owner" || !manageShopOrderBadge) {
        return;
    }

    try {

        const response = await fetch("/api/admin/orders", { headers: authHeaders() });
        const orders = await response.json();

        if (!response.ok) {
            return;
        }

        // "Needs attention" count — orders still sitting in processing,
        // not the lifetime total, since that wouldn't be actionable.
        const processingCount = orders.filter(order => order.shipping_status === "processing").length;

        manageShopOrderBadge.textContent = String(processingCount);
        manageShopOrderBadge.classList.toggle("hidden", processingCount === 0);

    } catch (err) {
        console.error(err);
    }

}


function showLoggedInView(email) {
    accountLoggedOut.classList.add("hidden");
    accountLoggedIn.classList.remove("hidden");
    accountEmailDisplay.textContent = `Logged in as ${email}`;
    loadMyOrders();
    loadMySubscriptions();
    loadMyWishlist();
    loadMyPaymentMethods();
    renderSavePaypalButton();
}


function showLoggedOutView() {
    accountLoggedOut.classList.remove("hidden");
    accountLoggedIn.classList.add("hidden");
    wishlistProductIds = new Set();
    refreshWishlistButtonStates();
    myPaymentMethodsList.innerHTML = "";
}


const SHIPPING_STATUS_LABELS = {
    processing: "Processing",
    shipped: "Shipped",
    delivered: "Delivered",
    canceled: "Canceled"
};

// Local pickup orders use the same statuses with pickup wording.
const PICKUP_STATUS_LABELS = {
    processing: "Getting it ready",
    shipped: "Ready for pickup",
    delivered: "Picked up",
    canceled: "Canceled"
};


// Builds a link to the carrier's own tracking page so "Track your order"
// opens the real, live status straight from USPS/UPS/FedEx — no API
// integration needed on our end. Returns null for an unrecognized
// carrier so we just don't show a link rather than guess wrong.
function buildCarrierTrackingUrl(carrier, trackingNumber) {

    if (!carrier || !trackingNumber) {
        return null;
    }

    const normalizedCarrier = carrier.trim().toLowerCase();
    const encodedTrackingNumber = encodeURIComponent(trackingNumber.trim());

    if (normalizedCarrier.includes("usps")) {
        return `https://tools.usps.com/go/TrackConfirmAction?tLabels=${encodedTrackingNumber}`;
    }

    if (normalizedCarrier.includes("ups")) {
        return `https://www.ups.com/track?tracknum=${encodedTrackingNumber}`;
    }

    if (normalizedCarrier.includes("fedex")) {
        return `https://www.fedex.com/fedextrack/?trknbr=${encodedTrackingNumber}`;
    }

    return null;

}


async function loadMyOrders() {

    if (!currentSession) {
        return;
    }

    try {

        const response = await fetch("/api/orders/mine", { headers: authHeaders() });
        const orders = await response.json();

        if (!response.ok) {
            throw new Error(orders.error || "Could not load your orders.");
        }

        renderMyOrders(orders);

    } catch (err) {
        console.error(err);
        myOrdersList.innerHTML = `<p class="checkout-note">Could not load your orders right now.</p>`;
    }

}


function renderMyOrders(orders) {

    if (orders.length === 0) {
        myOrdersList.innerHTML = `<p class="checkout-note">You haven't placed any orders yet.</p>`;
        return;
    }

    myOrdersList.innerHTML = orders.map(order => {

        const date = new Date(order.created_at).toLocaleDateString("en-US", {
            year: "numeric", month: "short", day: "numeric"
        });

        const itemsSummary = (order.items || [])
            .map(item => {
                const extras = [];
                if (item.engraving) extras.push(`Engraving: "${escapeHtml(item.engraving)}"`);
                if (item.engravingStyle) extras.push(escapeHtml(item.engravingStyle));
                if (item.engravingPhotoPath) extras.push("Photo engraving");
                if (item.giftMessage) extras.push("Gift message included");
                const extrasText = extras.length > 0 ? ` <span class="checkout-note">(${extras.join(" · ")})</span>` : "";
                return `${item.quantity}× ${escapeHtml(item.name)}${extrasText}`;
            })
            .join("<br>");

        const statusClass = `order-status-${order.shipping_status}`;
        const isPickupOrder = order.fulfillment === "pickup";
        const statusLabel = (isPickupOrder && PICKUP_STATUS_LABELS[order.shipping_status])
            || SHIPPING_STATUS_LABELS[order.shipping_status]
            || order.shipping_status;

        let shippingInfo = "";

        if (order.shipping_status === "shipped" || order.shipping_status === "delivered") {

            const parts = [];

            if (order.carrier) {
                parts.push(escapeHtml(order.carrier));
            }

            if (order.tracking_number) {
                parts.push(`Tracking: ${escapeHtml(order.tracking_number)}`);
            }

            if (order.estimated_delivery_date && order.shipping_status === "shipped") {
                const eta = new Date(order.estimated_delivery_date + "T00:00:00").toLocaleDateString("en-US", {
                    month: "short", day: "numeric"
                });
                parts.push(`Estimated delivery: ${eta}`);
            }

            if (parts.length > 0) {
                shippingInfo = `<div class="order-card-shipping">${parts.join(" · ")}</div>`;
            }

            const trackingUrl = buildCarrierTrackingUrl(order.carrier, order.tracking_number);

            if (trackingUrl) {
                shippingInfo += `
                    <a
                        class="secondary-button track-order-button"
                        href="${trackingUrl}"
                        target="_blank"
                        rel="noopener noreferrer"
                    >
                        Track your order
                    </a>
                `;
            }

        }

        let shipDateInfo = "";

        if (order.shipping_status === "processing" && order.expected_ship_date) {
            const shipBy = new Date(order.expected_ship_date + "T00:00:00").toLocaleDateString("en-US", {
                month: "short", day: "numeric"
            });
            shipDateInfo = `<div class="order-card-shipping">${isPickupOrder ? "Expected to be ready" : "Expected to ship"}: ${shipBy}</div>`;
        }

        if (isPickupOrder && order.shipping_status !== "canceled") {
            shipDateInfo += `<div class="order-card-shipping">Local pickup: the address and instructions are in your "ready for pickup" email.</div>`;
        }

        const totalRefunded = Number(order.refunded_amount || 0) + Number(order.gift_card_refunded || 0);

        const refundInfo = totalRefunded > 0
            ? `<div class="order-card-shipping">Refunded: ${money(totalRefunded)}</div>`
            : "";

        const giftInfo = Number(order.gift_card_amount || 0) > 0
            ? `<div class="order-card-shipping">Paid with gift card: ${money(Number(order.gift_card_amount))}</div>`
            : "";

        return `
            <div class="order-card" data-order-row="${order.id}">
                <div class="order-card-top">
                    <span class="order-card-date">${date}</span>
                    <span class="order-status-badge ${statusClass}">${statusLabel}</span>
                </div>
                <div class="order-card-items">${itemsSummary}</div>
                ${shipDateInfo}
                ${shippingInfo}
                ${giftInfo}
                ${refundInfo}
                <div class="order-card-total">${money(Number(order.subtotal) + Number(order.shipping_cost || 0))}</div>
                ${order.receipt_url && /^https:\/\//.test(order.receipt_url)
                    ? `<a class="order-card-receipt" href="${escapeHtml(order.receipt_url)}" target="_blank" rel="noopener">View receipt${order.receipt_number ? ` (${escapeHtml(order.receipt_number)})` : ""}</a>`
                    : ""}
            </div>
        `;

    }).join("");

}


/* =========================================
   WISHLIST
========================================= */

let wishlistProductIds = new Set();

const HEART_OUTLINE = `<path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.6l-1-1a5.5 5.5 0 0 0-7.8 7.8l1 1L12 21.2l7.8-7.8 1-1a5.5 5.5 0 0 0 0-7.8z"></path>`;
const HEART_FILLED_STYLE = `fill="currentColor"`;


function wishlistButtonMarkup(productId) {
    return `
        <button
            type="button"
            class="wishlist-heart"
            data-wishlist="${productId}"
            aria-label="Save to wishlist"
        >
            <svg viewBox="0 0 24 24" width="18" height="18" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" fill="none">
                ${HEART_OUTLINE}
            </svg>
        </button>
    `;
}


function refreshWishlistButtonStates(container) {

    (container || document).querySelectorAll("[data-wishlist]").forEach(button => {

        const isSaved = wishlistProductIds.has(button.dataset.wishlist);
        button.classList.toggle("active", isSaved);

        const svg = button.querySelector("svg");
        svg.setAttribute("fill", isSaved ? "currentColor" : "none");

    });

}


function attachWishlistButtons(container) {

    container.querySelectorAll("[data-wishlist]").forEach(button => {

        button.addEventListener("click", event => {
            event.stopPropagation();
            toggleWishlist(button.dataset.wishlist);
        });

    });

    refreshWishlistButtonStates(container);

}


async function toggleWishlist(productId) {

    if (!currentSession) {
        openAccountModal();
        return;
    }

    const isSaved = wishlistProductIds.has(productId);

    // Update optimistically so the heart responds instantly.
    if (isSaved) {
        wishlistProductIds.delete(productId);
    } else {
        wishlistProductIds.add(productId);
    }

    refreshWishlistButtonStates();

    try {

        if (isSaved) {

            const response = await fetch(`/api/wishlist/${productId}`, {
                method: "DELETE",
                headers: authHeaders()
            });

            if (!response.ok && response.status !== 204) {
                throw new Error("Could not remove from wishlist.");
            }

        } else {

            const response = await fetch("/api/wishlist", {
                method: "POST",
                headers: { "Content-Type": "application/json", ...authHeaders() },
                body: JSON.stringify({ product_id: productId })
            });

            if (!response.ok) {
                throw new Error("Could not save to wishlist.");
            }

        }

        if (accountModal.classList.contains("open") && !accountLoggedIn.classList.contains("hidden")) {
            loadMyWishlist();
        }

    } catch (err) {

        console.error(err);

        // Roll back the optimistic update since the request failed.
        if (isSaved) {
            wishlistProductIds.add(productId);
        } else {
            wishlistProductIds.delete(productId);
        }

        refreshWishlistButtonStates();

    }

}


async function loadMyWishlist() {

    if (!currentSession) {
        return;
    }

    try {

        const response = await fetch("/api/wishlist", { headers: authHeaders() });
        const items = await response.json();

        if (!response.ok) {
            throw new Error(items.error || "Could not load your wishlist.");
        }

        wishlistProductIds = new Set(items.map(item => item.product_id));
        renderMyWishlist(items);
        refreshWishlistButtonStates();

    } catch (err) {
        console.error(err);
        myWishlistList.innerHTML = `<p class="checkout-note">Could not load your wishlist right now.</p>`;
    }

}


function renderMyWishlist(items) {

    if (items.length === 0) {
        myWishlistList.innerHTML = `<p class="checkout-note">Nothing saved yet — tap the heart on any product to add it here.</p>`;
        return;
    }

    myWishlistList.innerHTML = items.map(item => {

        const product = item.products;

        if (!product) {
            return "";
        }

        const thumb = product.image_url
            ? `<img class="wishlist-item-thumb" src="${escapeHtml(product.image_url)}" alt="">`
            : `<div class="wishlist-item-thumb"></div>`;

        return `
            <div class="wishlist-item-row">
                ${thumb}
                <div class="wishlist-item-info">
                    <div class="name">${escapeHtml(product.name)}</div>
                    <div class="price">${money(Number(product.price))}</div>
                </div>
                <button type="button" class="remove-item" data-remove-wishlist="${product.id}">Remove</button>
            </div>
        `;

    }).join("");

    myWishlistList.querySelectorAll("[data-remove-wishlist]").forEach(button => {
        button.addEventListener("click", () => toggleWishlist(button.dataset.removeWishlist));
    });

}


/* =========================================
   SAVED PAYMENT METHODS (PayPal Vault)
========================================= */

let savePaypalButtonRendered = false;


async function loadMyPaymentMethods() {

    if (!currentSession) {
        return;
    }

    try {

        const response = await fetch("/api/saved-payment-methods", { headers: authHeaders() });
        const methods = await response.json();

        if (!response.ok) {
            throw new Error(methods.error || "Could not load payment methods.");
        }

        renderMyPaymentMethods(methods);

        // Catch any save that finished a moment after checkout (status
        // moved from "pending" to "saved" server-side) so it shows up
        // without the customer needing to do anything.
        syncPendingPaymentMethods();

    } catch (err) {
        console.error(err);
        myPaymentMethodsList.innerHTML = `<p class="checkout-note">Could not load payment methods right now.</p>`;
    }

}


async function syncPendingPaymentMethods() {

    try {

        const response = await fetch("/api/saved-payment-methods/sync", {
            method: "POST",
            headers: authHeaders()
        });

        const data = await response.json();

        if (response.ok && data.updated > 0) {
            loadMyPaymentMethods();
        }

    } catch (err) {
        console.error(err);
    }

}


function renderMyPaymentMethods(methods) {

    if (methods.length === 0) {
        myPaymentMethodsList.innerHTML = `<p class="checkout-note">No saved payment methods yet.</p>`;
        return;
    }

    myPaymentMethodsList.innerHTML = methods.map(method => {

        const label = method.method_type === "card"
            ? `${escapeHtml(method.card_brand || "Card")} ending in ${escapeHtml(method.card_last4 || "****")}`
            : `PayPal${method.paypal_email ? ` (${escapeHtml(method.paypal_email)})` : ""}`;

        return `
            <div class="payment-method-row">
                <span>${label}</span>
                <button type="button" class="remove-item" data-remove-payment-method="${method.id}">Remove</button>
            </div>
        `;

    }).join("");

    myPaymentMethodsList.querySelectorAll("[data-remove-payment-method]").forEach(button => {
        button.addEventListener("click", () => deleteSavedPaymentMethod(button.dataset.removePaymentMethod));
    });

}


async function deleteSavedPaymentMethod(id) {

    if (!confirm("Remove this saved payment method?")) {
        return;
    }

    try {

        const response = await fetch(`/api/saved-payment-methods/${id}`, {
            method: "DELETE",
            headers: authHeaders()
        });

        if (!response.ok && response.status !== 204) {
            const data = await response.json().catch(() => ({}));
            throw new Error(data.error || "Could not remove this payment method.");
        }

        loadMyPaymentMethods();

    } catch (err) {
        console.error(err);
        alert(err.message || "Could not remove this payment method.");
    }

}


async function renderSavePaypalButton() {

    if (savePaypalButtonRendered || !currentSession) {
        return;
    }

    try {

        await loadPayPalScript();

        if (typeof paypal === "undefined" || !paypal.Buttons) {
            return;
        }

        savePaypalButtonRendered = true;

        paypal.Buttons({

            style: { label: "paypal", height: 40 },

            createVaultSetupToken: async () => {

                const response = await fetch("/api/paypal/vault/setup-token", {
                    method: "POST",
                    headers: authHeaders()
                });

                const data = await response.json();

                if (!response.ok) {
                    throw new Error(data.error || "Could not start saving your PayPal.");
                }

                return data.id;

            },

            onApprove: async ({ vaultSetupToken }) => {

                const response = await fetch("/api/paypal/vault/payment-token", {
                    method: "POST",
                    headers: { "Content-Type": "application/json", ...authHeaders() },
                    body: JSON.stringify({ setupTokenId: vaultSetupToken })
                });

                const data = await response.json();

                if (!response.ok) {
                    throw new Error(data.error || "Could not save your PayPal.");
                }

                loadMyPaymentMethods();

            },

            onError: err => {
                console.error(err);
                alert("Could not save your PayPal right now. Please try again.");
            }

        }).render("#savePaypalButtonContainer");

    } catch (err) {
        console.error(err);
    }

}


function setAccountMode(signUp) {

    isSignUpMode = signUp;
    clearAccountError();

    accountFormTitle.textContent = signUp ? "Create an Account" : "Log In";
    accountSubmitButton.textContent = signUp ? "Create Account" : "Log In";
    accountToggleText.textContent = signUp ? "Already have an account?" : "Don't have an account?";
    accountToggleMode.textContent = signUp ? "Log in" : "Create one";

    const optInGroup = document.getElementById("marketingOptInGroup");
    if (optInGroup) {
        optInGroup.classList.toggle("hidden", !signUp);
    }

    const nameRow = document.getElementById("accountNameRow");
    if (nameRow) {
        nameRow.classList.toggle("hidden", !signUp);
    }

}


function showAccountError(message) {
    accountError.textContent = message;
    accountError.classList.add("visible");
}


function clearAccountError() {
    accountError.textContent = "";
    accountError.classList.remove("visible");
}


async function handleAccountSubmit(event) {

    event.preventDefault();
    clearAccountError();

    if (!supabaseClient) {
        showAccountError("Accounts aren't set up yet on this site.");
        return;
    }

    const email = accountEmailInput.value.trim();
    const password = accountPasswordInput.value;

    try {

        if (isSignUpMode) {

            const optInBox = document.getElementById("marketingOptIn");
            const marketingOptIn = Boolean(optInBox && optInBox.checked);

            const nameValue = id => {
                const input = document.getElementById(id);
                return input ? input.value.trim().substring(0, 50) : "";
            };
            const firstName = nameValue("accountFirstName");
            const lastName = nameValue("accountLastName");

            const { data, error } = await supabaseClient.auth.signUp({
                email,
                password,
                options: {
                    // The link in the confirmation email brings the customer
                    // to a friendly "Your email is confirmed!" page.
                    emailRedirectTo: `${window.location.origin}/email-confirmed.html`,
                    // Saved with the account. Ashley's "New account" email
                    // says whether they asked for deals emails.
                    data: { marketing_opt_in: marketingOptIn, first_name: firstName, last_name: lastName }
                }
            });

            if (error) {
                throw error;
            }

            if (!data.session) {
                showAccountError("Account created! Check your email to confirm it, then log in.");
                return;
            }

        } else {

            const { error } = await supabaseClient.auth.signInWithPassword({ email, password });

            if (error) {
                throw error;
            }

        }

        accountForm.reset();
        closeAccountModal();

    } catch (err) {
        showAccountError(err.message || "Something went wrong. Please try again.");
    }

}


function openAccountModal() {
    clearAccountError();
    resetPasswordVisibility();
    accountModal.classList.add("open");
    showWelcomeOfferInAccountModal().catch(() => {});
}


const EYE_OPEN_ICON = `<path d="M1 12s4-7 11-7 11 7 11 7-4 7-11 7-11-7-11-7z"></path><circle cx="12" cy="12" r="3"></circle>`;
const EYE_CLOSED_ICON = `<path d="M17.94 17.94A10.94 10.94 0 0 1 12 19c-7 0-11-7-11-7a18.5 18.5 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 7 11 7a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"></path><line x1="1" y1="1" x2="23" y2="23"></line>`;


function resetPasswordVisibility() {
    accountPasswordInput.type = "password";
    passwordEyeIcon.innerHTML = EYE_OPEN_ICON;
    togglePasswordVisibility.setAttribute("aria-label", "Show password");
}


function togglePasswordVisibilityHandler() {

    const isHidden = accountPasswordInput.type === "password";

    accountPasswordInput.type = isHidden ? "text" : "password";
    passwordEyeIcon.innerHTML = isHidden ? EYE_CLOSED_ICON : EYE_OPEN_ICON;
    togglePasswordVisibility.setAttribute("aria-label", isHidden ? "Hide password" : "Show password");

}


function closeAccountModal() {
    accountModal.classList.remove("open");
}


/* =========================================
   ADMIN — MANAGE SHOP (owner only)
========================================= */

let editingProductId = null;
let editingImageUrl = null;
let pendingImageFile = null;

const ADMIN_CATEGORY_LABELS = {
    cutting_board: "Cutting Board",
    soap_candle: "Soap & Candle",
    holiday: "Holiday",
    resin_craft: "Resin Craft",
    jewelry: "Jewelry"
};


function authHeaders() {
    return currentSession
        ? { Authorization: `Bearer ${currentSession.access_token}` }
        : {};
}


// Only shop.html defines renderCuttingBoards() and friends. If the owner
// edits a listing while on the shop page, refresh its grids immediately;
// on any other page, there's nothing to refresh, so do nothing.
async function refreshShopGridsIfPresent() {

    if (typeof loadProductData !== "function") {
        return;
    }

    await loadProductData();

    if (typeof renderShopCollections === "function") {
        renderShopCollections();
        return;
    }

    renderCuttingBoards();
    renderSoapCandles();
    renderHolidayProducts();
    renderResinCrafts();
    renderJewelry();

}


function showAdminError(message) {
    adminError.textContent = message;
    adminError.classList.add("visible");
}


function clearAdminError() {
    adminError.textContent = "";
    adminError.classList.remove("visible");
}


async function openAdminModal() {

    clearAdminError();

    // Fill the listing form's Category dropdown from the database first,
    // so new categories are available (and the default is right).
    try {
        await loadShopCategories();
        fillAdminCategorySelect();
    } catch (err) {
        console.error("Could not load categories:", err);
    }

    resetAdminForm();
    resetAdminShippingMethodForm();
    switchAdminTab("listings");

    adminModal.classList.add("open");

    try {
        await loadAdminProducts();
    } catch (err) {
        console.error(err);
        showAdminError("Could not load your listings. Try closing and reopening this panel.");
    }

}


function closeAdminModal() {
    adminModal.classList.remove("open");
}


async function loadAdminProducts() {

    const response = await fetch("/api/admin/products", { headers: authHeaders() });
    const products = await response.json();

    if (!response.ok) {
        throw new Error(products.error || "Could not load listings.");
    }

    renderAdminProductList(products);

}


function renderAdminProductList(products) {

    adminProductList.innerHTML = "";

    if (products.length === 0) {
        adminProductList.innerHTML = `<p class="checkout-note">No listings yet — add your first one on the right.</p>`;
        return;
    }

    products.forEach(product => {

        const row = document.createElement("div");
        row.className = "admin-product-row";

        const thumb = product.image_url
            ? `<img class="admin-product-thumb" src="${escapeHtml(product.image_url)}" alt="">`
            : `<div class="admin-product-thumb"></div>`;

        row.innerHTML = `
            ${thumb}

            <div class="admin-product-info">
                <div class="name">${escapeHtml(product.name)}</div>
                <div class="meta">${escapeHtml(shopCategoryName(product.category) || ADMIN_CATEGORY_LABELS[product.category] || product.category)} · ${money(Number(product.price))} · ${Number(product.stock) || 0} in stock</div>
            </div>

            <div class="admin-row-actions">
                <button type="button" data-edit="${product.id}">Edit</button>
                <button type="button" class="delete-button" data-delete="${product.id}">Delete</button>
            </div>
        `;

        adminProductList.appendChild(row);

        row.querySelector("[data-edit]").addEventListener("click", () => startEditingProduct(product));
        row.querySelector("[data-delete]").addEventListener("click", () => deleteProduct(product.id));

    });

}


/* =========================================
   VARIATIONS BUILDER (e.g. Color, Size — each
   option has its own full price and stock)
========================================= */

function createVariationOptionRow(option = {}) {

    const row = document.createElement("div");
    row.className = "variation-option-row";

    row.innerHTML = `
        <input type="text" class="variation-option-value" placeholder="e.g. Green" value="${option.value ? escapeHtml(option.value) : ""}">
        <input type="number" step="0.01" min="0" class="variation-option-price" placeholder="Price" value="${option.price ?? ""}">
        <input type="number" step="1" min="0" class="variation-option-stock" placeholder="Stock" value="${option.stock ?? ""}">
        <button type="button" class="variation-remove-option" aria-label="Remove this option">×</button>
    `;

    row.querySelector(".variation-remove-option").addEventListener("click", () => row.remove());

    return row;

}


function createVariationTypeBlock(typeGroup = {}) {

    const block = document.createElement("div");
    block.className = "variation-type-block";

    block.innerHTML = `
        <div class="variation-type-header">
            <div class="form-group">
                <label>Variation Type <span class="input-hint">(color, size, etc.)</span></label>
                <input type="text" class="variation-type-input" placeholder="e.g. Color" value="${typeGroup.type ? escapeHtml(typeGroup.type) : ""}">
            </div>
            <button type="button" class="remove-item variation-remove-type">Remove This Type</button>
        </div>

        <label class="variation-options-label">Variation <span class="input-hint">(green, blue, large, small, etc.)</span></label>

        <div class="variation-options-list"></div>

        <button type="button" class="secondary-button variation-add-option">+ Add Option</button>
    `;

    const optionsList = block.querySelector(".variation-options-list");
    const options = (typeGroup.options && typeGroup.options.length > 0) ? typeGroup.options : [{}];

    options.forEach(option => {
        optionsList.appendChild(createVariationOptionRow(option));
    });

    block.querySelector(".variation-remove-type").addEventListener("click", () => {
        block.remove();
        updateAddVariationTypeButton();
    });

    block.querySelector(".variation-add-option").addEventListener("click", () => {
        optionsList.appendChild(createVariationOptionRow());
    });

    return block;

}


// Rebuilds the whole builder from scratch — used when opening the form
// for editing (pre-filled) or resetting it (empty). Not used on every
// keystroke, since the DOM itself holds the live values in between.
function renderVariationsBuilder(variations) {

    adminVariationsContainer.innerHTML = "";

    (variations || []).forEach(typeGroup => {
        adminVariationsContainer.appendChild(createVariationTypeBlock(typeGroup));
    });

    updateAddVariationTypeButton();

}


function addVariationTypeBlock() {
    adminVariationsContainer.appendChild(createVariationTypeBlock());
    updateAddVariationTypeButton();
}


// One option type per product (like Size), so hide "+ Add Variation
// Type" once there is one.
function updateAddVariationTypeButton() {
    if (!addVariationTypeButton) {
        return;
    }
    const count = adminVariationsContainer.querySelectorAll(".variation-type-block").length;
    addVariationTypeButton.classList.toggle("hidden", count >= 1);
}


// Reads the CURRENT values straight out of the form's inputs — this is
// the actual source of truth at submit time, rather than trying to keep
// a separate JS array perfectly in sync with every keystroke.
function collectVariationsFromForm() {

    const variations = [];

    adminVariationsContainer.querySelectorAll(".variation-type-block").forEach(block => {

        const type = block.querySelector(".variation-type-input").value.trim();
        const options = [];

        block.querySelectorAll(".variation-option-row").forEach(row => {

            const value = row.querySelector(".variation-option-value").value.trim();
            const price = row.querySelector(".variation-option-price").value;
            const stock = row.querySelector(".variation-option-stock").value;

            if (value) {
                options.push({
                    value,
                    price: price === "" ? null : Number(price),
                    stock: stock === "" ? 0 : Number(stock)
                });
            }

        });

        if (type && options.length > 0) {
            variations.push({ type, options });
        }

    });

    return variations;

}


function startEditingProduct(product) {

    editingProductId = product.id;
    editingImageUrl = product.image_url || null;
    pendingImageFile = null;

    adminProductId.value = product.id;
    adminCategory.value = product.category;
    adminName.value = product.name;
    adminDescription.value = product.description || "";
    adminPrice.value = Number(product.price);
    adminStock.value = Number.isFinite(Number(product.stock)) ? Number(product.stock) : 0;
    adminTags.value = Array.isArray(product.tags) ? product.tags.join(", ") : "";
    renderVariationsBuilder(product.variations || []);
    setPhotoEngravingFields(product.allow_photo_engraving === true, product.photo_engraving_price);

    if (product.image_url) {
        adminImagePreview.src = product.image_url;
        adminImagePreview.classList.remove("hidden");
        adminDropZoneText.classList.add("hidden");
    } else {
        adminImagePreview.classList.add("hidden");
        adminDropZoneText.classList.remove("hidden");
    }

    adminFormTitle.textContent = "Edit Listing";
    adminSaveButton.textContent = "Save Changes";

    adminExtraPhotosLocked.classList.add("hidden");
    adminExtraPhotosManager.classList.remove("hidden");
    loadExtraPhotos(product.id);

    clearAdminError();

}


function resetAdminForm() {

    adminProductForm.reset();
    adminProductId.value = "";

    editingProductId = null;
    editingImageUrl = null;
    pendingImageFile = null;

    adminImagePreview.classList.add("hidden");
    adminImagePreview.src = "";
    adminDropZoneText.classList.remove("hidden");

    adminExtraPhotosLocked.classList.remove("hidden");
    adminExtraPhotosManager.classList.add("hidden");
    adminExtraPhotosList.innerHTML = "";

    renderVariationsBuilder([]);

    // New listings start as cutting boards, which allow photo engraving by default.
    setPhotoEngravingFields(adminCategory.value === "cutting_board", null);

    adminFormTitle.textContent = "Add a New Listing";
    adminSaveButton.textContent = "Add Listing";

    clearAdminError();

}


function handleSelectedImageFile(file) {

    if (!file) {
        return;
    }

    pendingImageFile = file;

    const reader = new FileReader();

    reader.onload = () => {
        adminImagePreview.src = reader.result;
        adminImagePreview.classList.remove("hidden");
        adminDropZoneText.classList.add("hidden");
    };

    reader.readAsDataURL(file);

}


async function uploadProductImage(file) {

    const safeName = file.name.replace(/[^a-zA-Z0-9.\-_]/g, "_");
    const filePath = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}-${safeName}`;

    const { error: uploadError } = await supabaseClient
        .storage
        .from("product-images")
        .upload(filePath, file, { upsert: false });

    if (uploadError) {
        throw new Error(`Could not upload image: ${uploadError.message}`);
    }

    const { data } = supabaseClient.storage.from("product-images").getPublicUrl(filePath);

    return data.publicUrl;

}


/* --- Extra gallery photos (only available once a listing exists) --- */

async function loadExtraPhotos(productId) {

    try {

        const response = await fetch(`/api/admin/products/${productId}/images`, {
            headers: authHeaders()
        });

        const images = await response.json();

        if (!response.ok) {
            throw new Error(images.error || "Could not load photos.");
        }

        renderExtraPhotosList(productId, images);

    } catch (err) {
        console.error(err);
        adminExtraPhotosList.innerHTML = `<p class="checkout-note">Could not load additional photos.</p>`;
    }

}


function renderExtraPhotosList(productId, images) {

    if (images.length === 0) {
        adminExtraPhotosList.innerHTML = "";
        return;
    }

    adminExtraPhotosList.innerHTML = images.map(image => `
        <div class="admin-extra-photo-item">
            <img src="${escapeHtml(image.image_url)}" alt="">
            <button
                type="button"
                class="admin-extra-photo-remove"
                data-remove-extra-photo="${image.id}"
                aria-label="Remove photo"
            >×</button>
        </div>
    `).join("");

    adminExtraPhotosList.querySelectorAll("[data-remove-extra-photo]").forEach(button => {
        button.addEventListener("click", () => {
            deleteExtraPhoto(productId, button.dataset.removeExtraPhoto);
        });
    });

}


async function deleteExtraPhoto(productId, imageId) {

    try {

        const response = await fetch(`/api/admin/products/${productId}/images/${imageId}`, {
            method: "DELETE",
            headers: authHeaders()
        });

        if (!response.ok && response.status !== 204) {
            const data = await response.json().catch(() => ({}));
            throw new Error(data.error || "Could not remove this photo.");
        }

        await loadExtraPhotos(productId);

    } catch (err) {
        showAdminError(err.message || "Could not remove this photo.");
    }

}


async function handleExtraPhotoFiles(fileList) {

    if (!editingProductId || fileList.length === 0) {
        return;
    }

    clearAdminError();

    try {

        for (const file of fileList) {

            const imageUrl = await uploadProductImage(file);

            const response = await fetch(`/api/admin/products/${editingProductId}/images`, {
                method: "POST",
                headers: { "Content-Type": "application/json", ...authHeaders() },
                body: JSON.stringify({ image_url: imageUrl })
            });

            const data = await response.json();

            if (!response.ok) {
                throw new Error(data.error || "Could not add a photo.");
            }

        }

        await loadExtraPhotos(editingProductId);

    } catch (err) {
        showAdminError(err.message || "Could not add one or more photos.");
    }

}


async function handleAdminProductSubmit(event) {

    event.preventDefault();
    clearAdminError();

    if (!supabaseClient) {
        showAdminError("Accounts aren't set up yet on this site.");
        return;
    }

    adminSaveButton.disabled = true;

    try {

        let imageUrl = editingImageUrl;

        if (pendingImageFile) {
            imageUrl = await uploadProductImage(pendingImageFile);
        }

        if (!imageUrl) {
            throw new Error("Please add a photo for this listing.");
        }

        const payload = {
            category: adminCategory.value,
            name: adminName.value.trim(),
            description: adminDescription.value.trim(),
            price: Number(adminPrice.value),
            stock: Number(adminStock.value),
            tags: adminTags.value,
            variations: collectVariationsFromForm(),
            ...collectPhotoEngravingFields(),
            image_url: imageUrl
        };

        const url = editingProductId
            ? `/api/admin/products/${editingProductId}`
            : "/api/admin/products";

        const method = editingProductId ? "PUT" : "POST";

        const response = await fetch(url, {
            method,
            headers: { "Content-Type": "application/json", ...authHeaders() },
            body: JSON.stringify(payload)
        });

        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.error || "Could not save this listing.");
        }

        resetAdminForm();
        await loadAdminProducts();

        // If we're on the shop page right now, refresh its grids so the
        // change shows up immediately. On other pages, shop.js's render
        // functions don't exist — the edit is still saved either way.
        await refreshShopGridsIfPresent();

    } catch (err) {
        showAdminError(err.message || "Could not save this listing.");
    } finally {
        adminSaveButton.disabled = false;
    }

}


async function deleteProduct(id) {

    if (!confirm("Remove this listing? This can't be undone.")) {
        return;
    }

    clearAdminError();

    try {

        const response = await fetch(`/api/admin/products/${id}`, {
            method: "DELETE",
            headers: authHeaders()
        });

        if (!response.ok && response.status !== 204) {
            const data = await response.json().catch(() => ({}));
            throw new Error(data.error || "Could not delete this listing.");
        }

        await loadAdminProducts();
        await refreshShopGridsIfPresent();

    } catch (err) {
        showAdminError(err.message || "Could not delete this listing.");
    }

}


/* =========================================
   ADMIN — ORDERS TAB (owner only)
========================================= */

function switchAdminTab(tab) {

    const showingOrders = tab === "orders";
    const showingShipping = tab === "shipping";
    const showingCategories = tab === "categories";
    const showingReviews = tab === "reviews";
    const showingSubscriptions = tab === "subscriptions";
    const showingDiscounts = tab === "discounts";
    const showingGiftCards = tab === "giftcards";
    const showingCustomers = tab === "customers";
    const showingListings = !showingOrders && !showingShipping && !showingCategories && !showingReviews && !showingSubscriptions && !showingDiscounts && !showingGiftCards && !showingCustomers;

    const customersTab = document.getElementById("adminTabCustomers");
    const customersSection = document.getElementById("adminCustomersSection");

    if (customersTab && customersSection) {
        customersTab.classList.toggle("active", showingCustomers);
        customersSection.classList.toggle("hidden", !showingCustomers);
    }

    const giftCardsTab = document.getElementById("adminTabGiftCards");
    const giftCardsSection = document.getElementById("adminGiftCardsSection");

    if (giftCardsTab && giftCardsSection) {
        giftCardsTab.classList.toggle("active", showingGiftCards);
        giftCardsSection.classList.toggle("hidden", !showingGiftCards);
    }

    const discountsTab = document.getElementById("adminTabDiscounts");
    const discountsSection = document.getElementById("adminDiscountsSection");

    if (discountsTab && discountsSection) {
        discountsTab.classList.toggle("active", showingDiscounts);
        discountsSection.classList.toggle("hidden", !showingDiscounts);
    }

    const subscriptionsTab = document.getElementById("adminTabSubscriptions");
    const subscriptionsSection = document.getElementById("adminSubscriptionsSection");

    if (subscriptionsTab && subscriptionsSection) {
        subscriptionsTab.classList.toggle("active", showingSubscriptions);
        subscriptionsSection.classList.toggle("hidden", !showingSubscriptions);
    }

    const reviewsTab = document.getElementById("adminTabReviews");
    const reviewsSection = document.getElementById("adminReviewsSection");

    if (reviewsTab && reviewsSection) {
        reviewsTab.classList.toggle("active", showingReviews);
        reviewsSection.classList.toggle("hidden", !showingReviews);
    }

    const categoriesTab = document.getElementById("adminTabCategories");
    const categoriesSection = document.getElementById("adminCategoriesSection");

    if (categoriesTab && categoriesSection) {
        categoriesTab.classList.toggle("active", showingCategories);
        categoriesSection.classList.toggle("hidden", !showingCategories);
    }

    adminTabListings.classList.toggle("active", showingListings);
    adminTabOrders.classList.toggle("active", showingOrders);
    adminTabShipping.classList.toggle("active", showingShipping);

    adminListingsSection.classList.toggle("hidden", !showingListings);
    adminOrdersSection.classList.toggle("hidden", !showingOrders);
    adminShippingSection.classList.toggle("hidden", !showingShipping);

    clearAdminError();

    if (showingOrders) {
        loadAdminOrders().catch(err => {
            console.error(err);
            showAdminError("Could not load orders.");
        });
    }

    if (showingShipping) {
        loadAdminShipping().catch(err => {
            console.error(err);
            showAdminError("Could not load shipping settings.");
        });
        loadAdminPickup().catch(err => {
            console.error(err);
            showAdminError("Could not load pickup settings.");
        });
    }

    if (showingCategories) {
        loadAdminCategories().catch(err => {
            console.error(err);
            showAdminError("Could not load categories.");
        });
    }

    if (showingReviews) {
        loadAdminReviews().catch(err => {
            console.error(err);
            showAdminError("Could not load reviews.");
        });
    }

    if (showingSubscriptions) {
        loadAdminSubscriptions().catch(err => {
            console.error(err);
            showAdminError("Could not load subscriptions.");
        });
    }

    if (showingDiscounts) {
        loadAdminDiscounts().catch(err => {
            console.error(err);
            showAdminError("Could not load discount codes.");
        });
    }

    if (showingCustomers) {
        loadAdminCustomers().catch(err => {
            console.error(err);
            showAdminError("Could not load customers.");
        });
    }

    if (showingGiftCards) {
        loadAdminGiftCards().catch(err => {
            console.error(err);
            showAdminError("Could not load gift cards.");
        });
    }

}


async function loadAdminOrders() {

    const response = await fetch("/api/admin/orders", { headers: authHeaders() });
    const orders = await response.json();

    if (!response.ok) {
        throw new Error(orders.error || "Could not load orders.");
    }

    renderAdminOrdersList(orders);

}


function renderAdminOrdersList(orders) {

    if (orders.length === 0) {
        adminOrdersList.innerHTML = `<p class="checkout-note">No orders yet.</p>`;
        return;
    }

    adminOrdersList.innerHTML = "";

    orders.forEach(order => {

        const date = new Date(order.created_at).toLocaleDateString("en-US", {
            year: "numeric", month: "short", day: "numeric"
        });

        const itemsSummary = (order.items || [])
            .map(item => {

                const extras = [];

                if (item.engraving) {
                    extras.push(`Engrave: "${escapeHtml(item.engraving)}"`);
                }
                if (item.engravingStyle) {
                    extras.push(`Style: ${escapeHtml(item.engravingStyle)}`);
                }
                if (item.giftMessage) {
                    extras.push(`Gift message: "${escapeHtml(item.giftMessage)}"`);
                }

                const photoButton = item.engravingPhotoPath
                    ? ` <button type="button" class="admin-refund-preset" data-engraving-photo="${escapeHtml(item.engravingPhotoPath)}">View engraving photo</button>`
                    : "";

                const extrasHtml = extras.length > 0
                    ? `<div class="admin-order-meta">${extras.join(" · ")}</div>`
                    : "";

                return `<div>${item.quantity}× ${escapeHtml(item.name)}${photoButton}${extrasHtml}</div>`;

            })
            .join("");

        const row = document.createElement("div");
        row.className = "admin-order-row";
        row.dataset.orderRow = order.id;

        const addressLines = [
            order.customer_address1,
            order.customer_address2,
            [order.customer_city, order.customer_state, order.customer_zip].filter(Boolean).join(", ")
        ].filter(Boolean);

        const isPickupOrder = order.fulfillment === "pickup";
        const statusNames = isPickupOrder ? PICKUP_STATUS_LABELS : SHIPPING_STATUS_LABELS;

        const addressHtml = isPickupOrder
            ? `<div class="admin-order-pickup">LOCAL PICKUP: the customer picks this up at the shop. Set the status to "Ready for pickup" when it's ready, and they'll get an email.</div>`
            : addressLines.length > 0
                ? `<div class="admin-order-address">${addressLines.map(escapeHtml).join("<br>")}</div>`
                : `<div class="admin-order-address checkout-note">No shipping address on file.</div>`;

        const phoneHtml = order.customer_phone
            ? `<div class="admin-order-meta">Phone: ${escapeHtml(order.customer_phone)}</div>`
            : "";

        const notesHtml = order.customer_notes
            ? `<div class="admin-order-meta">Notes: ${escapeHtml(order.customer_notes)}</div>`
            : "";

        row.innerHTML = `
            <div class="admin-order-top">
                <div>
                    <div class="admin-order-customer">${escapeHtml(order.customer_name || "Guest")}</div>
                    <div class="admin-order-meta">
                        ${escapeHtml(order.customer_email || "")} · ${date} · ${money(Number(order.subtotal))}
                    </div>
                    ${Number(order.discount_amount || 0) > 0
                        ? `<div class="admin-order-meta">Discount code: ${escapeHtml(order.discount_code || "")} (saved them ${money(Number(order.discount_amount))})</div>`
                        : ""}
                    ${Number(order.gift_card_amount || 0) > 0
                        ? `<div class="admin-order-meta">Gift card ${escapeHtml(order.gift_card_code || "")} paid ${money(Number(order.gift_card_amount))}${(Number(order.subtotal) + Number(order.shipping_cost || 0)) - Number(order.gift_card_amount) > 0.004 ? ` · PayPal paid ${money(Number(order.subtotal) + Number(order.shipping_cost || 0) - Number(order.gift_card_amount))}` : " (no PayPal)"}</div>`
                        : ""}
                    ${order.receipt_url && /^https:\/\//.test(order.receipt_url)
                        ? `<div class="admin-order-meta">Receipt ${escapeHtml(order.receipt_number || "")} · <a href="${escapeHtml(order.receipt_url)}" target="_blank" rel="noopener">View / print</a></div>`
                        : ""}
                    ${phoneHtml}
                    ${addressHtml}
                    ${notesHtml}
                </div>
            </div>

            <div class="admin-order-items">${itemsSummary}</div>

            <div class="admin-order-shipping-fields">

                <div class="field-group">
                    <label>Status</label>
                    <select data-field="shipping_status">
                        <option value="processing" ${order.shipping_status === "processing" ? "selected" : ""}>${statusNames.processing}</option>
                        <option value="shipped" ${order.shipping_status === "shipped" ? "selected" : ""}>${statusNames.shipped}</option>
                        <option value="delivered" ${order.shipping_status === "delivered" ? "selected" : ""}>${statusNames.delivered}</option>
                        <option value="canceled" ${order.shipping_status === "canceled" ? "selected" : ""}>${statusNames.canceled}</option>
                    </select>
                </div>

                <div class="field-group ${isPickupOrder ? "hidden" : ""}">
                    <label>Carrier</label>
                    <input type="text" data-field="carrier" value="${escapeHtml(order.carrier || "")}" placeholder="USPS, UPS, etc.">
                </div>

                <div class="field-group ${isPickupOrder ? "hidden" : ""}">
                    <label>Tracking #</label>
                    <input type="text" data-field="tracking_number" value="${escapeHtml(order.tracking_number || "")}">
                </div>

                <div class="field-group">
                    <label>${isPickupOrder ? "Ready By" : "Expected Ship Date"}</label>
                    <input type="date" data-field="expected_ship_date" value="${order.expected_ship_date || ""}">
                </div>

                <div class="field-group ${isPickupOrder ? "hidden" : ""}">
                    <label>Est. Delivery</label>
                    <input type="date" data-field="estimated_delivery_date" value="${order.estimated_delivery_date || ""}">
                </div>

                <button type="button" class="admin-order-save" data-order-id="${order.id}">Save</button>

            </div>

            <div class="admin-order-refund">
                <p class="checkout-note admin-refund-help-note">Refunding does not cancel this order or stop it from shipping. The two are completely independent.</p>

                ${Number(order.refunded_amount || 0) + Number(order.gift_card_refunded || 0) > 0
                    ? `<div class="admin-order-refunded-note">Refunded so far: ${money(Number(order.refunded_amount || 0) + Number(order.gift_card_refunded || 0))}${Number(order.gift_card_refunded || 0) > 0 ? ` (${money(Number(order.gift_card_refunded))} back onto their gift card)` : ""}</div>`
                    : ""}
                ${Number(order.gift_card_amount || 0) > 0
                    ? `<p class="checkout-note admin-refund-help-note">Part of this order was paid with a gift card. Refunds go back to PayPal first, then the rest goes back onto their gift card.</p>`
                    : ""}

                <div class="admin-order-refund-row">

                    <label>Refund amount</label>

                    <input
                        type="number"
                        min="0"
                        step="0.01"
                        class="admin-refund-amount-input"
                        placeholder="0.00"
                    >

                    <button type="button" class="admin-refund-preset" data-refund-percent="25">25%</button>
                    <button type="button" class="admin-refund-preset" data-refund-percent="50">50%</button>
                    <button type="button" class="admin-refund-preset" data-refund-percent="100">100%</button>

                    <button type="button" class="admin-order-save admin-refund-submit" data-order-id="${order.id}">
                        Issue Refund
                    </button>

                </div>

            </div>
        `;

        adminOrdersList.appendChild(row);

        row.querySelector(".admin-order-save:not(.admin-refund-submit)").addEventListener("click", () => saveOrderShipping(order.id, row));

        wireAdminOrderRefundControls(row, order);
        wireAdminOrderLabelControls(row, order);

        row.querySelectorAll("[data-engraving-photo]").forEach(button => {
            button.addEventListener("click", () => openEngravingPhoto(button.dataset.engravingPhoto));
        });

    });

}


function wireAdminOrderRefundControls(row, order) {

    const totalCharged = Number(order.subtotal) + Number(order.shipping_cost || 0);
    const alreadyRefunded = Number(order.refunded_amount || 0) + Number(order.gift_card_refunded || 0);
    const remaining = Math.max(0, Math.round((totalCharged - alreadyRefunded) * 100) / 100);

    const amountInput = row.querySelector(".admin-refund-amount-input");
    amountInput.max = remaining;

    if (remaining <= 0) {
        row.querySelector(".admin-order-refund-row").innerHTML = `<p class="checkout-note">This order has already been fully refunded.</p>`;
        return;
    }

    row.querySelectorAll("[data-refund-percent]").forEach(button => {
        button.addEventListener("click", () => {
            const percent = Number(button.dataset.refundPercent);
            const calculated = Math.round(remaining * (percent / 100) * 100) / 100;
            amountInput.value = calculated.toFixed(2);
        });
    });

    row.querySelector(".admin-refund-submit").addEventListener("click", () => {
        issueRefund(order.id, amountInput.value, row, order);
    });

}


async function issueRefund(orderId, amountValue, row, order) {

    clearAdminError();

    const amount = Number(amountValue);

    if (!Number.isFinite(amount) || amount <= 0) {
        showAdminError("Enter a valid refund amount greater than zero.");
        return;
    }

    const usedGiftCard = Boolean(order && Number(order.gift_card_amount || 0) > 0);

    if (!confirm(usedGiftCard
        ? `Refund ${money(amount)} to this customer? It goes back to PayPal first, and anything PayPal didn't pay goes back onto their gift card. This cannot be undone.`
        : `Refund ${money(amount)} to this customer through PayPal? This cannot be undone.`)) {
        return;
    }

    const submitButton = row.querySelector(".admin-refund-submit");
    submitButton.disabled = true;
    submitButton.textContent = "Processing…";

    try {

        const response = await fetch(`/api/admin/orders/${orderId}/refund`, {
            method: "POST",
            headers: { "Content-Type": "application/json", ...authHeaders() },
            body: JSON.stringify({ amount })
        });

        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.error || "Could not process this refund.");
        }

        // Simplest reliable way to reflect the new refunded_amount
        // everywhere it's shown — just reload the whole list fresh.
        await loadAdminOrders();

    } catch (err) {
        showAdminError(err.message || "Could not process this refund.");
        submitButton.disabled = false;
        submitButton.textContent = "Issue Refund";
    }

}


async function saveOrderShipping(orderId, row) {

    clearAdminError();

    const payload = {
        shipping_status: row.querySelector('[data-field="shipping_status"]').value,
        carrier: row.querySelector('[data-field="carrier"]').value.trim(),
        tracking_number: row.querySelector('[data-field="tracking_number"]').value.trim(),
        estimated_delivery_date: row.querySelector('[data-field="estimated_delivery_date"]').value || null,
        expected_ship_date: row.querySelector('[data-field="expected_ship_date"]').value || null
    };

    try {

        const response = await fetch(`/api/admin/orders/${orderId}`, {
            method: "PUT",
            headers: { "Content-Type": "application/json", ...authHeaders() },
            body: JSON.stringify(payload)
        });

        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.error || "Could not save this order.");
        }

        // Refresh right away rather than waiting for the next poll —
        // this is the exact action that should change the count.
        updateManageShopOrderBadge();

    } catch (err) {
        showAdminError(err.message || "Could not save this order.");
    }

}


/* =========================================
   ADMIN — SHIPPING TAB (owner only)
========================================= */

const CATEGORY_DISPLAY_LABELS = {
    cutting_board: "Cutting Boards",
    soap_candle: "Soap & Candles",
    resin_craft: "Resin Crafts",
    jewelry: "Jewelry",
    holiday: "Holiday"
};

let editingShippingMethodId = null;

async function loadAdminShipping() {

    const [methodsResponse, thresholdsResponse] = await Promise.all([
        fetch("/api/admin/shipping-methods", { headers: authHeaders() }),
        fetch("/api/admin/category-shipping", { headers: authHeaders() })
    ]);

    const methods = await methodsResponse.json();
    const thresholds = await thresholdsResponse.json();

    if (!methodsResponse.ok) {
        throw new Error(methods.error || "Could not load shipping methods.");
    }

    if (!thresholdsResponse.ok) {
        throw new Error(thresholds.error || "Could not load free shipping thresholds.");
    }

    renderAdminShippingMethods(methods);
    renderAdminCategoryThresholds(thresholds);

}


function renderAdminShippingMethods(methods) {

    if (methods.length === 0) {
        adminShippingMethodsList.innerHTML = `<p class="checkout-note">No shipping methods yet — add one below.</p>`;
        return;
    }

    adminShippingMethodsList.innerHTML = "";

    methods.forEach(method => {

        const row = document.createElement("div");
        row.className = "admin-shipping-method-row";

        const days = (method.estimated_days_min && method.estimated_days_max)
            ? `${method.estimated_days_min}–${method.estimated_days_max} days`
            : "No estimate set";

        row.innerHTML = `
            <div>
                <div class="method-name">${escapeHtml(method.name)}${method.active ? "" : " (inactive)"}</div>
                <div class="method-meta">${money(Number(method.price))} · ${days}</div>
            </div>
            <button type="button" data-edit-shipping="${method.id}">Edit</button>
            <button type="button" data-toggle-shipping="${method.id}" data-active="${method.active}">
                ${method.active ? "Deactivate" : "Activate"}
            </button>
            <button type="button" class="delete-button" data-delete-shipping="${method.id}">Delete</button>
        `;

        adminShippingMethodsList.appendChild(row);

        row.querySelector("[data-edit-shipping]").addEventListener("click", () => startEditingShippingMethod(method));
        row.querySelector("[data-toggle-shipping]").addEventListener("click", () => toggleShippingMethodActive(method));
        row.querySelector("[data-delete-shipping]").addEventListener("click", () => deleteShippingMethod(method.id));

    });

}


function startEditingShippingMethod(method) {

    editingShippingMethodId = method.id;

    adminShippingMethodId.value = method.id;
    adminShippingName.value = method.name;
    adminShippingPrice.value = Number(method.price);
    adminShippingDaysMin.value = method.estimated_days_min ?? "";
    adminShippingDaysMax.value = method.estimated_days_max ?? "";

    adminShippingSaveButton.textContent = "Save Changes";

    clearAdminError();

}


function resetAdminShippingMethodForm() {

    adminShippingMethodForm.reset();
    adminShippingMethodId.value = "";
    editingShippingMethodId = null;
    adminShippingSaveButton.textContent = "Add Method";

    clearAdminError();

}


async function handleAdminShippingMethodSubmit(event) {

    event.preventDefault();
    clearAdminError();

    const payload = {
        name: adminShippingName.value.trim(),
        price: Number(adminShippingPrice.value),
        estimated_days_min: adminShippingDaysMin.value || null,
        estimated_days_max: adminShippingDaysMax.value || null
    };

    const url = editingShippingMethodId
        ? `/api/admin/shipping-methods/${editingShippingMethodId}`
        : "/api/admin/shipping-methods";

    const method = editingShippingMethodId ? "PUT" : "POST";

    try {

        const response = await fetch(url, {
            method,
            headers: { "Content-Type": "application/json", ...authHeaders() },
            body: JSON.stringify(payload)
        });

        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.error || "Could not save this shipping method.");
        }

        resetAdminShippingMethodForm();
        await loadAdminShipping();

        // Shipping data may have changed — force checkout to reload it next time.
        shippingDataLoaded = false;

    } catch (err) {
        showAdminError(err.message || "Could not save this shipping method.");
    }

}


async function toggleShippingMethodActive(method) {

    clearAdminError();

    try {

        const response = await fetch(`/api/admin/shipping-methods/${method.id}`, {
            method: "PUT",
            headers: { "Content-Type": "application/json", ...authHeaders() },
            body: JSON.stringify({ active: !method.active })
        });

        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.error || "Could not update this shipping method.");
        }

        await loadAdminShipping();
        shippingDataLoaded = false;

    } catch (err) {
        showAdminError(err.message || "Could not update this shipping method.");
    }

}


async function deleteShippingMethod(id) {

    if (!confirm("Delete this shipping method? This can't be undone.")) {
        return;
    }

    clearAdminError();

    try {

        const response = await fetch(`/api/admin/shipping-methods/${id}`, {
            method: "DELETE",
            headers: authHeaders()
        });

        if (!response.ok && response.status !== 204) {
            const data = await response.json().catch(() => ({}));
            throw new Error(data.error || "Could not delete this shipping method.");
        }

        await loadAdminShipping();
        shippingDataLoaded = false;

    } catch (err) {
        showAdminError(err.message || "Could not delete this shipping method.");
    }

}


function renderAdminCategoryThresholds(thresholds) {

    adminCategoryThresholdsList.innerHTML = "";

    thresholds.forEach(setting => {

        const row = document.createElement("div");
        row.className = "admin-category-threshold-row";

        const label = shopCategoryName(setting.category) || CATEGORY_DISPLAY_LABELS[setting.category] || setting.category;
        const currentValue = setting.free_shipping_threshold ?? "";

        row.innerHTML = `
            <span class="category-name">${escapeHtml(label)}</span>
            <input type="number" min="0" step="0.01" placeholder="No free shipping" value="${currentValue}">
            <button type="button" class="admin-order-save">Save</button>
        `;

        adminCategoryThresholdsList.appendChild(row);

        row.querySelector("button").addEventListener("click", () => {
            saveCategoryThreshold(setting.category, row.querySelector("input").value);
        });

    });

}


async function saveCategoryThreshold(category, value) {

    clearAdminError();

    try {

        const response = await fetch(`/api/admin/category-shipping/${category}`, {
            method: "PUT",
            headers: { "Content-Type": "application/json", ...authHeaders() },
            body: JSON.stringify({ free_shipping_threshold: value === "" ? null : value })
        });

        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.error || "Could not save this threshold.");
        }

        shippingDataLoaded = false;

    } catch (err) {
        showAdminError(err.message || "Could not save this threshold.");
    }

}


/* =========================================
   SECURITY HELPER
========================================= */

function escapeHtml(value) {

    return String(value)
        .replaceAll("&", "&amp;")
        .replaceAll("<", "&lt;")
        .replaceAll(">", "&gt;")
        .replaceAll('"', "&quot;")
        .replaceAll("'", "&#039;");

}
/* =========================================
   SHARED EVENT LISTENERS
========================================= */

function wireSharedEventListeners() {

    cartButton.addEventListener("click", openCart);
    closeCartButton.addEventListener("click", closeCart);
    cartOverlay.addEventListener("click", closeCart);
    
    checkoutButton.addEventListener("click", openCheckout);
    closeCheckoutButton.addEventListener("click", closeCheckout);

    document.querySelectorAll("[data-continue-shopping]").forEach(button => {
        button.addEventListener("click", continueShopping);
    });

    document.querySelectorAll('input[name="deliveryChoice"]').forEach(input => {
        input.addEventListener("change", () => {
            if (input.checked) setDeliveryChoice(input.value);
        });
    });

    const applyGiftCardButton = document.getElementById("applyGiftCardButton");
    const giftCardInput = document.getElementById("giftCardInput");

    if (applyGiftCardButton && giftCardInput) {
        applyGiftCardButton.addEventListener("click", () => applyGiftCard(giftCardInput.value));
        giftCardInput.addEventListener("keydown", event => {
            if (event.key === "Enter") {
                event.preventDefault();
                applyGiftCard(giftCardInput.value);
            }
        });
    }

    const placeGiftCardOrderButton = document.getElementById("placeGiftCardOrderButton");

    if (placeGiftCardOrderButton) {
        placeGiftCardOrderButton.addEventListener("click", placeGiftCardOrder);
    }

    const applyDiscountButton = document.getElementById("applyDiscountButton");
    const discountCodeInput = document.getElementById("discountCodeInput");

    if (applyDiscountButton && discountCodeInput) {
        applyDiscountButton.addEventListener("click", () => applyDiscountCode(discountCodeInput.value));
        discountCodeInput.addEventListener("keydown", event => {
            if (event.key === "Enter") {
                event.preventDefault();
                applyDiscountCode(discountCodeInput.value);
            }
        });
    }
    
    checkoutModal.addEventListener("click", event => {
        if (event.target === checkoutModal) {
            closeCheckout();
        }
    });
    
    // The form itself is never submitted — the PayPal buttons drive checkout —
    // but prevent a stray Enter keypress from reloading the page.
    checkoutForm.addEventListener("submit", event => {
        event.preventDefault();
    });
    
    
    /* --- Accounts --- */
    
    accountButton.addEventListener("click", openAccountModal);
    closeAccountButton.addEventListener("click", closeAccountModal);
    
    accountModal.addEventListener("click", event => {
        if (event.target === accountModal) {
            closeAccountModal();
        }
    });
    
    accountForm.addEventListener("submit", handleAccountSubmit);
    
    togglePasswordVisibility.addEventListener("click", togglePasswordVisibilityHandler);
    
    accountToggleMode.addEventListener("click", () => setAccountMode(!isSignUpMode));
    
    logoutButton.addEventListener("click", async () => {
        if (supabaseClient) {
            await supabaseClient.auth.signOut();
        }
        closeAccountModal();
    });
    
    
    /* --- Admin / Manage Shop --- */
    
    manageShopButton.addEventListener("click", openAdminModal);
    closeAdminButton.addEventListener("click", closeAdminModal);
    
    adminTabListings.addEventListener("click", () => switchAdminTab("listings"));
    adminTabOrders.addEventListener("click", () => switchAdminTab("orders"));
    adminTabShipping.addEventListener("click", () => switchAdminTab("shipping"));

    const adminTabReviews = document.getElementById("adminTabReviews");
    if (adminTabReviews) {
        adminTabReviews.addEventListener("click", () => switchAdminTab("reviews"));
    }

    const adminTabSubscriptions = document.getElementById("adminTabSubscriptions");
    if (adminTabSubscriptions) {
        adminTabSubscriptions.addEventListener("click", () => switchAdminTab("subscriptions"));
    }

    const adminPickupSaveButton = document.getElementById("adminPickupSaveButton");
    if (adminPickupSaveButton) {
        adminPickupSaveButton.addEventListener("click", saveAdminPickup);
    }

    const adminTabCustomers = document.getElementById("adminTabCustomers");
    if (adminTabCustomers) {
        adminTabCustomers.addEventListener("click", () => switchAdminTab("customers"));
    }

    ["adminCustomersSearch", "adminCustomersOnlyEmails"].forEach(id => {
        const el = document.getElementById(id);
        if (el) el.addEventListener(el.type === "checkbox" ? "change" : "input", renderAdminCustomers);
    });

    const adminCustomersDownload = document.getElementById("adminCustomersDownload");
    if (adminCustomersDownload) {
        adminCustomersDownload.addEventListener("click", downloadMailchimpList);
    }

    const adminTabGiftCards = document.getElementById("adminTabGiftCards");
    if (adminTabGiftCards) {
        adminTabGiftCards.addEventListener("click", () => switchAdminTab("giftcards"));
    }

    const adminMakeGiftButton = document.getElementById("adminMakeGiftButton");
    if (adminMakeGiftButton) {
        adminMakeGiftButton.addEventListener("click", makeAdminGiftCard);
        document.querySelectorAll('input[name="adminMakeGiftWhen"]').forEach(input => {
            input.addEventListener("change", () => {
                const picked = document.querySelector('input[name="adminMakeGiftWhen"]:checked');
                document.getElementById("adminMakeGiftDate").classList.toggle("hidden", !picked || picked.value !== "date");
            });
        });
    }

    const adminGiveawaySave = document.getElementById("adminGiveawaySave");
    if (adminGiveawaySave) {
        adminGiveawaySave.addEventListener("click", saveAdminGiveaway);
    }

    const adminGiftSettingsSave = document.getElementById("adminGiftSettingsSave");
    if (adminGiftSettingsSave) {
        adminGiftSettingsSave.addEventListener("click", saveAdminGiftSettings);
    }

    const adminGiftSearch = document.getElementById("adminGiftSearch");
    if (adminGiftSearch) {
        adminGiftSearch.addEventListener("input", renderAdminGiftCards);
    }

    const adminTabDiscounts = document.getElementById("adminTabDiscounts");
    if (adminTabDiscounts) {
        adminTabDiscounts.addEventListener("click", () => switchAdminTab("discounts"));
    }

    const adminAddDiscountButton = document.getElementById("adminAddDiscountButton");
    if (adminAddDiscountButton) {
        adminAddDiscountButton.addEventListener("click", addAdminDiscount);
    }

    const adminAddSubscriptionButton = document.getElementById("adminAddSubscriptionButton");
    if (adminAddSubscriptionButton) {
        adminAddSubscriptionButton.addEventListener("click", addAdminSubscription);
    }

    const adminTabCategories = document.getElementById("adminTabCategories");
    if (adminTabCategories) {
        adminTabCategories.addEventListener("click", () => switchAdminTab("categories"));
    }

    const adminAddCategoryButton = document.getElementById("adminAddCategoryButton");
    if (adminAddCategoryButton) {
        adminAddCategoryButton.addEventListener("click", addAdminCategory);
    }
    
    adminShippingMethodForm.addEventListener("submit", handleAdminShippingMethodSubmit);
    adminShippingCancelEdit.addEventListener("click", resetAdminShippingMethodForm);
    
    adminModal.addEventListener("click", event => {
        if (event.target === adminModal) {
            closeAdminModal();
        }
    });
    
    adminProductForm.addEventListener("submit", handleAdminProductSubmit);
    adminCancelEdit.addEventListener("click", resetAdminForm);
    addVariationTypeButton.addEventListener("click", addVariationTypeBlock);
    
    adminImageInput.addEventListener("change", event => {
        handleSelectedImageFile(event.target.files[0]);
    });
    
    adminDropZone.addEventListener("dragover", event => {
        event.preventDefault();
        adminDropZone.classList.add("dragging");
    });
    
    adminDropZone.addEventListener("dragleave", () => {
        adminDropZone.classList.remove("dragging");
    });
    
    adminDropZone.addEventListener("drop", event => {
        event.preventDefault();
        adminDropZone.classList.remove("dragging");
        handleSelectedImageFile(event.dataTransfer.files[0]);
    });

    adminExtraImageInput.addEventListener("change", event => {
        handleExtraPhotoFiles(event.target.files);
        event.target.value = "";
    });

    adminExtraDropZone.addEventListener("dragover", event => {
        event.preventDefault();
        adminExtraDropZone.classList.add("dragging");
    });

    adminExtraDropZone.addEventListener("dragleave", () => {
        adminExtraDropZone.classList.remove("dragging");
    });

    adminExtraDropZone.addEventListener("drop", event => {
        event.preventDefault();
        adminExtraDropZone.classList.remove("dragging");
        handleExtraPhotoFiles(event.dataTransfer.files);
    });

}


/* =========================================
   SEARCH
========================================= */

let searchDebounceTimer = null;

function searchResultRowMarkup(product) {

    const thumb = product.image_url
        ? `<img src="${escapeHtml(product.image_url)}" alt="">`
        : `<div class="search-result-thumb-placeholder"></div>`;

    return `
        <a class="search-result-row" href="product.html?id=${encodeURIComponent(product.id)}">
            <div class="search-result-thumb">${thumb}</div>
            <div class="search-result-info">
                <div class="search-result-name">${escapeHtml(product.name)}</div>
                <div class="search-result-price">${money(product.price)}</div>
            </div>
        </a>
    `;

}

function showSearchResults(html) {
    siteSearchResults.innerHTML = html;
    siteSearchResults.classList.remove("hidden");
}

function hideSearchResults() {
    siteSearchResults.classList.add("hidden");
    siteSearchResults.innerHTML = "";
}

async function runSearch(query) {

    try {

        const response = await fetch(`/api/search?q=${encodeURIComponent(query)}`);
        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.error || "Search failed.");
        }

        if (data.results.length === 0) {
            showSearchResults(`<div class="search-no-results">No products found for "${escapeHtml(query)}".</div>`);
            return;
        }

        showSearchResults(data.results.map(searchResultRowMarkup).join(""));

    } catch (err) {
        console.error(err);
        showSearchResults(`<div class="search-no-results">Could not search right now. Please try again.</div>`);
    }

}

function handleSearchInput() {

    const query = siteSearchInput.value.trim();

    siteSearchClear.classList.toggle("hidden", query.length === 0);

    if (searchDebounceTimer) {
        clearTimeout(searchDebounceTimer);
    }

    if (query.length === 0) {
        hideSearchResults();
        return;
    }

    // Debounced so we're not hitting the server on every single
    // keystroke — waits for a short pause in typing instead.
    searchDebounceTimer = setTimeout(() => runSearch(query), 250);

}

function clearSearch() {
    siteSearchInput.value = "";
    siteSearchClear.classList.add("hidden");
    hideSearchResults();
    siteSearchInput.focus();
}

function wireSearchEventListeners() {

    if (!siteSearchInput) {
        // This page's header partial doesn't include the search bar for
        // some reason — fail quietly rather than break the whole page.
        return;
    }

    siteSearchInput.addEventListener("input", handleSearchInput);

    siteSearchInput.addEventListener("focus", () => {
        if (siteSearchInput.value.trim().length > 0) {
            siteSearchResults.classList.remove("hidden");
        }
    });

    siteSearchClear.addEventListener("click", clearSearch);

    document.addEventListener("click", event => {
        if (!headerSearchElement().contains(event.target)) {
            hideSearchResults();
        }
    });

    siteSearchInput.addEventListener("keydown", event => {
        if (event.key === "Escape") {
            clearSearch();
            siteSearchInput.blur();
        }
    });

}

function headerSearchElement() {
    return document.getElementById("headerSearch") || document.body;
}


/* =========================================
   NOTIFICATIONS
========================================= */

const NOTIFICATION_POLL_INTERVAL_MS = 60000;
let notificationPollTimer = null;

function formatNotificationTime(isoString) {
    return new Date(isoString).toLocaleDateString("en-US", {
        month: "short", day: "numeric"
    });
}

function notificationRowMarkup(notification) {

    const content = `
        <div class="notification-row-title">${escapeHtml(notification.title)}</div>
        ${notification.body ? `<div class="notification-row-body">${escapeHtml(notification.body)}</div>` : ""}
        <div class="notification-row-time">${formatNotificationTime(notification.created_at)}</div>
    `;

    let inner = content;

    if (notification.related_order_id) {
        inner = `
            <button
                type="button"
                class="notification-row-link"
                data-order-notification="${notification.related_order_id}"
                data-notification-link="${notification.id}"
            >${content}</button>
        `;
    } else if (notification.related_product_id) {
        inner = `
            <a
                class="notification-row-link"
                data-notification-link="${notification.id}"
                href="product.html?id=${encodeURIComponent(notification.related_product_id)}"
            >${content}</a>
        `;
    }

    return `
        <div class="notification-row ${notification.is_read ? "" : "unread"}" data-notification-id="${notification.id}">
            ${inner}
            <button type="button" class="notification-dismiss" data-dismiss-notification="${notification.id}" aria-label="Dismiss">×</button>
        </div>
    `;

}

async function loadNotifications() {

    if (!currentSession || !notificationList) {
        return;
    }

    try {

        const response = await fetch("/api/notifications", { headers: authHeaders() });
        const notifications = await response.json();

        if (!response.ok) {
            throw new Error(notifications.error || "Could not load notifications.");
        }

        renderNotifications(notifications);

    } catch (err) {
        console.error(err);
    }

}


/**
 * Handles clicking an order-related notification. For the owner, this
 * opens Manage Shop straight to the Orders tab — the same place she'd
 * already go to look this order up herself — and scrolls to/highlights
 * the exact row. For a customer, it opens their own order history the
 * same way.
 */
async function goToOrderFromNotification(orderId, notificationId) {

    markNotificationRead(notificationId);
    notificationPanel.classList.remove("open");

    if (currentRole === "owner") {

        await openAdminModal();
        switchAdminTab("orders");

        // Give the orders fetch a moment to land and render before we
        // try to find and scroll to the row.
        setTimeout(() => highlightOrderRow(orderId, adminOrdersList), 600);

    } else {

        openAccountModal();

        setTimeout(() => highlightOrderRow(orderId, myOrdersList), 600);

    }

}


function highlightOrderRow(orderId, container) {

    if (!container) {
        return;
    }

    const row = container.querySelector(`[data-order-row="${orderId}"]`);

    if (!row) {
        return;
    }

    row.scrollIntoView({ behavior: "smooth", block: "center" });
    row.classList.add("order-row-highlight");

    setTimeout(() => row.classList.remove("order-row-highlight"), 2500);

}

function renderNotifications(notifications) {

    const unreadCount = notifications.filter(n => !n.is_read).length;

    notificationBadge.textContent = String(unreadCount);
    notificationBadge.classList.toggle("hidden", unreadCount === 0);

    if (notifications.length === 0) {
        notificationList.innerHTML = `<p class="checkout-note">No notifications yet.</p>`;
        return;
    }

    notificationList.innerHTML = notifications.map(notificationRowMarkup).join("");

    notificationList.querySelectorAll("[data-order-notification]").forEach(button => {
        button.addEventListener("click", () => {
            goToOrderFromNotification(button.dataset.orderNotification, button.dataset.notificationLink);
        });
    });

    notificationList.querySelectorAll("a[data-notification-link]").forEach(link => {
        link.addEventListener("click", () => {
            markNotificationRead(link.dataset.notificationLink);
        });
    });

    notificationList.querySelectorAll("[data-dismiss-notification]").forEach(button => {
        button.addEventListener("click", event => {
            event.stopPropagation();
            event.preventDefault();
            dismissNotification(button.dataset.dismissNotification);
        });
    });

}

async function markNotificationRead(id) {

    try {
        await fetch(`/api/notifications/${id}/read`, { method: "PUT", headers: authHeaders() });
        loadNotifications();
    } catch (err) {
        console.error(err);
    }

}

async function dismissNotification(id) {

    try {
        await fetch(`/api/notifications/${id}`, { method: "DELETE", headers: authHeaders() });
        loadNotifications();
    } catch (err) {
        console.error(err);
    }

}

async function markAllNotificationsReadHandler() {

    try {
        await fetch("/api/notifications/read-all", { method: "PUT", headers: authHeaders() });
        loadNotifications();
    } catch (err) {
        console.error(err);
    }

}

function toggleNotificationPanel() {
    notificationPanel.classList.toggle("open");
    if (notificationPanel.classList.contains("open")) {
        loadNotifications();
    }
}

function updateNotificationUI() {

    if (!notificationBellButton) {
        return;
    }

    notificationBellButton.classList.toggle("hidden", !currentSession);

    if (currentSession) {

        loadNotifications();

        if (!notificationPollTimer) {
            notificationPollTimer = setInterval(() => {
                loadNotifications();
                updateManageShopOrderBadge();
            }, NOTIFICATION_POLL_INTERVAL_MS);
        }

    } else {

        notificationPanel.classList.remove("open");

        if (notificationPollTimer) {
            clearInterval(notificationPollTimer);
            notificationPollTimer = null;
        }

    }

}

function wireNotificationEventListeners() {

    if (!notificationBellButton) {
        return;
    }

    notificationBellButton.addEventListener("click", toggleNotificationPanel);
    markAllNotificationsRead.addEventListener("click", markAllNotificationsReadHandler);

    document.addEventListener("click", event => {
        if (
            notificationPanel.classList.contains("open") &&
            !notificationPanel.contains(event.target) &&
            !notificationBellButton.contains(event.target)
        ) {
            notificationPanel.classList.remove("open");
        }
    });

}


/* =========================================
   RECENTLY VIEWED (used for guest-friendly recommendations)
========================================= */

const RECENTLY_VIEWED_KEY = "cornerBarrRecentlyViewed";
const RECENTLY_VIEWED_MAX = 12;

function trackRecentlyViewed(productId) {

    try {

        let viewed = JSON.parse(localStorage.getItem(RECENTLY_VIEWED_KEY) || "[]");
        viewed = viewed.filter(id => id !== productId);
        viewed.unshift(productId);
        viewed = viewed.slice(0, RECENTLY_VIEWED_MAX);

        localStorage.setItem(RECENTLY_VIEWED_KEY, JSON.stringify(viewed));

    } catch (err) {
        console.error("Could not save recently viewed products.", err);
    }

}

function getRecentlyViewedIds() {

    try {
        return JSON.parse(localStorage.getItem(RECENTLY_VIEWED_KEY) || "[]");
    } catch (err) {
        return [];
    }

}


/* =========================================
   RECOMMENDATION / SEARCH CARD (shared mini product card)
========================================= */

function miniProductCardMarkup(product) {

    // Photo and name only (same as the shop). Price and description are
    // on the product page.

    const imageMarkup = product.image_url
        ? `<img class="product-photo" loading="lazy" decoding="async" src="${escapeHtml(product.image_url)}" alt="${escapeHtml(product.name)}">`
        : `<div class="product-photo-placeholder"></div>`;

    return `
        <article class="product-card">
            <a class="product-card-link" href="product.html?id=${encodeURIComponent(product.id)}">
                <div class="product-image">
                    ${imageMarkup}
                </div>
                <div class="product-info product-info-name-only">
                    <h3 class="product-name">${escapeHtml(product.name)}</h3>
                </div>
            </a>
        </article>
    `;

}


/* =========================================
   GOOGLE REVIEW PROMPT
   Shown after someone leaves a review on the website, asking them to
   share it on Google too. Shown to EVERY reviewer, whatever their star
   rating (Google doesn't allow asking only the happy ones).
========================================= */

const GOOGLE_REVIEW_URL = "https://g.page/r/CYi4z2_p2s3-EBM/review";

function googleReviewPromptMarkup() {

    return `
        <div class="google-review-prompt" role="status">
            <h3>Would you also share this on Google?</h3>
            <p>It really helps a small local shop like Corner Barr get found. It only takes a minute, and you can copy and paste what you just wrote.</p>
            <a class="primary-button" href="${GOOGLE_REVIEW_URL}" target="_blank" rel="noopener">Share on Google</a>
        </div>
    `;

}


/* =========================================
   STAR RATINGS (shared between product page reviews and elsewhere)
========================================= */

function starDisplayMarkup(rating) {

    const rounded = Math.round(rating);
    let stars = "";

    for (let i = 1; i <= 5; i++) {
        stars += i <= rounded ? "★" : "☆";
    }

    return `<span class="star-display">${stars}</span>`;

}


/* =========================================
   INITIALIZE (shared)
   Every page calls this first, before its own page-specific setup.
========================================= */

async function initShared() {

    await loadPartials();
    cacheSharedDom();
    wireSharedEventListeners();
    wireSearchEventListeners();
    wireNotificationEventListeners();
    initMotionAndAccessibility();

    loadCart();
    renderCart();

    initSupabaseAuth().catch(err => console.error("Could not initialize accounts:", err));

    fillFooterShopLinks().catch(err => console.error("Could not load footer categories:", err));

    setupNewsletterSignup();

    const currentYearEl = document.getElementById("currentYear");
    if (currentYearEl) {
        currentYearEl.textContent = new Date().getFullYear();
    }

}

/* =========================================
   ADMIN — SHIPPING LABELS (owner only)
   Talks to the routes in data/labels.js. Buying a label fills in the
   order's carrier + tracking number, but never changes its status.
========================================= */

function wireAdminOrderLabelControls(row, order) {

    const area = document.createElement("div");
    area.className = "admin-order-refund admin-order-label";
    row.appendChild(area);

    if (order.shipping_status === "canceled") {
        area.innerHTML = `<p class="checkout-note">This order is canceled, so no label is needed.</p>`;
        return;
    }

    if (order.fulfillment === "pickup") {
        area.innerHTML = `<p class="checkout-note">Local pickup order, so no shipping label is needed.</p>`;
        return;
    }

    area.innerHTML = `
        <div class="admin-order-refund-row">
            <label>Shipping label</label>
            <input type="number" min="0" step="1" class="admin-refund-amount-input" data-label-field="weight_lb" placeholder="lb">
            <input type="number" min="0" step="0.1" class="admin-refund-amount-input" data-label-field="weight_oz" placeholder="oz">
            <input type="number" min="0" step="0.1" class="admin-refund-amount-input" data-label-field="length" placeholder="Length in">
            <input type="number" min="0" step="0.1" class="admin-refund-amount-input" data-label-field="width" placeholder="Width in">
            <input type="number" min="0" step="0.1" class="admin-refund-amount-input" data-label-field="height" placeholder="Height in">
            <button type="button" class="admin-order-save" data-label-get-rates>Get Label Prices</button>
        </div>

        <div data-label-saved></div>

        <div data-label-rates></div>
    `;

    loadSavedLabels(order.id, area.querySelector("[data-label-saved]"));

    area.querySelector("[data-label-get-rates]").addEventListener("click", () => getLabelRates(order, area));

}


async function loadSavedLabels(orderId, container) {

    try {

        const response = await fetch(`/api/admin/orders/${orderId}/labels`, { headers: authHeaders() });
        const labels = await response.json();

        if (!response.ok) {
            throw new Error(labels.error || "Could not load labels.");
        }

        if (labels.length === 0) {
            container.innerHTML = "";
            return;
        }

        container.innerHTML = labels.map(label => {

            const date = new Date(label.created_at).toLocaleDateString("en-US", {
                month: "short", day: "numeric"
            });

            return `
                <p class="checkout-note">
                    Label bought ${date}: ${escapeHtml(label.carrier || "")} ${escapeHtml(label.service || "")}
                    · ${money(Number(label.cost || 0))}
                    · Tracking ${escapeHtml(label.tracking_number || "")}
                </p>
                ${/^https:\/\//i.test(label.label_url || "")
                    ? `<a class="admin-order-save" style="display:inline-block; text-decoration:none; margin:2px 0 10px;" href="${escapeHtml(label.label_url)}" target="_blank" rel="noopener noreferrer">Print Label</a>`
                    : `<p class="checkout-note">The label file isn't ready from Shippo yet. Close Manage Shop and open this order again in a minute. Don't buy another label.</p>`}
            `;

        }).join("");

    } catch (err) {
        container.innerHTML = `<p class="checkout-note">Couldn't load this order's labels.</p>`;
    }

}


async function getLabelRates(order, area) {

    clearAdminError();

    const field = name => area.querySelector(`[data-label-field="${name}"]`).value;

    const payload = {
        weight_lb: field("weight_lb") || 0,
        weight_oz: field("weight_oz") || 0,
        length: field("length"),
        width: field("width"),
        height: field("height")
    };

    const button = area.querySelector("[data-label-get-rates]");
    const ratesContainer = area.querySelector("[data-label-rates]");

    button.disabled = true;
    button.textContent = "Getting prices…";
    ratesContainer.innerHTML = "";

    try {

        const response = await fetch(`/api/admin/orders/${order.id}/label-rates`, {
            method: "POST",
            headers: { "Content-Type": "application/json", ...authHeaders() },
            body: JSON.stringify(payload)
        });

        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.error || "Could not get shipping prices.");
        }

        ratesContainer.innerHTML = `
            <div class="admin-order-refund-row">
                <select data-label-rate-select class="label-rate-select" aria-label="Shipping option">
                    <option value="">Select a shipping option (${data.rates.length} available)</option>
                </select>
                <button type="button" class="admin-order-save" data-label-buy disabled>Buy Label</button>
            </div>
        `;

        const select = ratesContainer.querySelector("[data-label-rate-select]");
        const buyButton = ratesContainer.querySelector("[data-label-buy]");

        data.rates.forEach((rate, index) => {

            const days = rate.estimated_days ? ` · about ${rate.estimated_days} day${rate.estimated_days === 1 ? "" : "s"}` : "";

            const option = document.createElement("option");
            option.value = String(index);
            option.textContent = `${rate.provider} ${rate.service} — ${money(Number(rate.amount))}${days}`;

            select.appendChild(option);

        });

        select.addEventListener("change", () => {
            buyButton.disabled = select.value === "";
        });

        buyButton.addEventListener("click", () => {
            const rate = data.rates[Number(select.value)];
            if (rate) {
                buyLabel(order, rate, area, false);
            }
        });

    } catch (err) {
        showAdminError(err.message || "Could not get shipping prices.");
    } finally {
        button.disabled = false;
        button.textContent = "Get Label Prices";
    }

}


async function buyLabel(order, rate, area, allowAnother) {

    clearAdminError();

    if (!allowAnother) {
        const question = `Buy this ${rate.provider} ${rate.service} label for ${money(Number(rate.amount))}? The postage is charged to the Shippo account and can't be undone here.`;
        if (!confirm(question)) {
            return;
        }
    }

    const rateButtons = area.querySelectorAll("[data-label-rates] button, [data-label-rates] select");
    rateButtons.forEach(b => { b.disabled = true; });

    try {

        const response = await fetch(`/api/admin/orders/${order.id}/label`, {
            method: "POST",
            headers: { "Content-Type": "application/json", ...authHeaders() },
            body: JSON.stringify({ rate_id: rate.rate_id, allow_another: allowAnother === true })
        });

        const data = await response.json();

        if (response.status === 409 && data.code === "HAS_LABEL") {
            rateButtons.forEach(b => { b.disabled = false; });
            if (confirm("This order already has a label. Buy ANOTHER one anyway? Only do this if the first label was lost or wrong.")) {
                await buyLabel(order, rate, area, true);
            }
            return;
        }

        if (!response.ok) {
            throw new Error(data.error || "Could not buy this label.");
        }

        if (data.warnings && data.warnings.length > 0) {
            // Something couldn't be saved, so keep the label link on
            // screen instead of refreshing the list away from it.
            const hasLink = /^https:\/\//i.test(data.label.label_url || "");
            area.querySelector("[data-label-rates]").innerHTML = `
                <p class="checkout-note">
                    ${hasLink
                        ? `<a href="${escapeHtml(data.label.label_url)}" target="_blank" rel="noopener noreferrer"><strong>Open label to print</strong></a>`
                        : `<strong>Label bought.</strong> The label file isn't ready yet. Print it from goshippo.com.`}
                    · Tracking ${escapeHtml(data.label.tracking_number)}
                </p>
            `;
            showAdminError(data.warnings.join(" "));
            return;
        }

        await loadAdminOrders();
        highlightOrderRow(order.id, adminOrdersList);
        alert("Label bought! Tap the \"Print Label\" button on the order to print it.");

    } catch (err) {
        showAdminError(err.message || "Could not buy this label.");
        rateButtons.forEach(b => { b.disabled = false; });
    }

}


/* =========================================
   PHOTO ENGRAVING (owner only)
   The listing form's "Allow photo engraving" checkbox + price, and
   opening a customer's engraving photo from an order.
========================================= */

function setPhotoEngravingFields(allowed, price) {

    const checkbox = document.getElementById("adminAllowPhotoEngraving");
    const priceInput = document.getElementById("adminPhotoEngravingPrice");

    if (!checkbox || !priceInput) {
        return;
    }

    checkbox.checked = allowed;
    priceInput.value = price === null || price === undefined ? "" : Number(price);
    priceInput.disabled = !allowed;

}


function collectPhotoEngravingFields() {

    const checkbox = document.getElementById("adminAllowPhotoEngraving");
    const priceInput = document.getElementById("adminPhotoEngravingPrice");

    if (!checkbox || !priceInput) {
        return {};
    }

    return {
        allow_photo_engraving: checkbox.checked,
        photo_engraving_price: checkbox.checked ? Number(priceInput.value || 0) : 0
    };

}


document.addEventListener("change", event => {

    if (event.target.id === "adminAllowPhotoEngraving") {
        const priceInput = document.getElementById("adminPhotoEngravingPrice");
        if (priceInput) {
            priceInput.disabled = !event.target.checked;
        }
    }

    // While adding a NEW listing, switching category resets the default:
    // on for cutting boards, off for everything else.
    if (event.target.id === "adminCategory" && !editingProductId) {
        const priceInput = document.getElementById("adminPhotoEngravingPrice");
        setPhotoEngravingFields(event.target.value === "cutting_board", priceInput ? priceInput.value || null : null);
    }

});


async function openEngravingPhoto(path) {

    clearAdminError();

    // Open the tab right away (browsers block tabs opened after a delay),
    // then point it at the photo once the link is ready.
    const photoWindow = window.open("", "_blank");

    try {

        const response = await fetch(`/api/admin/engraving-photos/url?path=${encodeURIComponent(path)}`, {
            headers: authHeaders()
        });

        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.error || "Could not open this photo.");
        }

        if (photoWindow) {
            photoWindow.location = data.url;
        } else {
            window.location.href = data.url;
        }

    } catch (err) {
        if (photoWindow) {
            photoWindow.close();
        }
        showAdminError(err.message || "Could not open this photo.");
    }

}


/* =========================================
   SHOP CATEGORIES
   The list lives in the database (Manage Shop > Categories), so these
   read it instead of a fixed list.
========================================= */

let shopCategoryList = [];

async function loadShopCategories() {

    const response = await fetch("/api/categories");
    const data = await response.json();

    if (!response.ok || !Array.isArray(data)) {
        throw new Error("Could not load categories.");
    }

    shopCategoryList = data;
    return shopCategoryList;

}

function shopCategoryName(key) {
    const found = shopCategoryList.find(c => c.key === key);
    return found ? found.name : null;
}

// Rebuilds the listing form's Category dropdown, keeping whatever was
// selected if it still exists.
function fillAdminCategorySelect() {

    if (!adminCategory || shopCategoryList.length === 0) {
        return;
    }

    const previous = adminCategory.value;

    adminCategory.innerHTML = shopCategoryList
        .map(c => `<option value="${escapeHtml(c.key)}">${escapeHtml(c.name)}</option>`)
        .join("");

    if (shopCategoryList.some(c => c.key === previous)) {
        adminCategory.value = previous;
    }

}

// The footer's "Shop" links: one per category that has listings.
async function fillFooterShopLinks() {

    const existingLink = document.querySelector('.site-footer a[href^="shop.html#"]');

    if (!existingLink) {
        return;
    }

    const column = existingLink.parentElement;
    const categories = (await loadShopCategories()).filter(c => c.productCount > 0);

    if (categories.length === 0) {
        return;
    }

    column.querySelectorAll('a[href^="shop.html#"]').forEach(a => a.remove());

    categories.forEach(category => {
        const link = document.createElement("a");
        link.href = `shop.html#${encodeURIComponent(category.anchor)}`;
        link.textContent = category.name;
        column.appendChild(link);
    });

}


/* =========================================
   ADMIN — CATEGORIES TAB (owner only)
========================================= */

async function loadAdminCategories() {

    await loadShopCategories();
    renderAdminCategories();

}

function renderAdminCategories() {

    const list = document.getElementById("adminCategoriesList");

    if (!list) {
        return;
    }

    list.innerHTML = "";

    shopCategoryList.forEach((category, index) => {

        const row = document.createElement("div");
        row.style.cssText = "border:1px solid #e0d9cc; background:#fff; padding:14px; margin-bottom:12px;";

        const countText = category.productCount === 1 ? "1 listing" : `${category.productCount} listings`;
        const hiddenNote = category.productCount === 0 ? " · hidden from customers until it has a listing" : "";
        const canDelete = category.key !== "cutting_board";

        row.innerHTML = `
            <div class="form-group">
                <label>Name</label>
                <input type="text" maxlength="60" data-category-name value="${escapeHtml(category.name)}">
            </div>
            <div class="form-group">
                <label>Description (shown under the name on the shop page)</label>
                <textarea maxlength="300" data-category-description>${escapeHtml(category.description || "")}</textarea>
            </div>
            <p class="checkout-note">${countText}${hiddenNote}</p>
            <div style="display:flex; flex-wrap:wrap; gap:8px;">
                <button type="button" class="admin-refund-preset" data-category-up ${index === 0 ? "disabled" : ""}>↑ Move up</button>
                <button type="button" class="admin-refund-preset" data-category-down ${index === shopCategoryList.length - 1 ? "disabled" : ""}>↓ Move down</button>
                <button type="button" class="admin-order-save" data-category-save>Save</button>
                ${canDelete ? `<button type="button" class="remove-item" data-category-delete>Delete</button>` : ""}
            </div>
        `;

        row.querySelector("[data-category-save]").addEventListener("click", () => {
            saveAdminCategory(
                category.key,
                row.querySelector("[data-category-name]").value,
                row.querySelector("[data-category-description]").value
            );
        });

        row.querySelector("[data-category-up]").addEventListener("click", () => moveAdminCategory(index, -1));
        row.querySelector("[data-category-down]").addEventListener("click", () => moveAdminCategory(index, 1));

        const deleteButton = row.querySelector("[data-category-delete]");
        if (deleteButton) {
            deleteButton.addEventListener("click", () => deleteAdminCategory(category));
        }

        list.appendChild(row);

    });

}

// After any category change: refresh everything that shows categories.
async function afterCategoryChange() {

    await loadAdminCategories();
    fillAdminCategorySelect();
    fillFooterShopLinks().catch(() => {});
    refreshShopGridsIfPresent().catch(() => {});

}

async function sendCategoryRequest(url, method, body) {

    const response = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json", ...authHeaders() },
        body: body ? JSON.stringify(body) : undefined
    });

    if (response.status === 204) {
        return null;
    }

    const data = await response.json();

    if (!response.ok) {
        throw new Error(data.error || "Something went wrong. Please try again.");
    }

    return data;

}

async function addAdminCategory() {

    clearAdminError();

    const nameInput = document.getElementById("adminNewCategoryName");
    const descriptionInput = document.getElementById("adminNewCategoryDescription");
    const button = document.getElementById("adminAddCategoryButton");

    const name = nameInput.value.trim();

    if (!name) {
        showAdminError("Please give the new category a name.");
        return;
    }

    button.disabled = true;

    try {

        await sendCategoryRequest("/api/admin/categories", "POST", {
            name,
            description: descriptionInput.value.trim()
        });

        nameInput.value = "";
        descriptionInput.value = "";

        await afterCategoryChange();

        alert(`"${name}" was added! It will show in your shop once it has at least one listing. To add one, go to Listings and pick "${name}" as the category.`);

    } catch (err) {
        showAdminError(err.message);
    } finally {
        button.disabled = false;
    }

}

async function saveAdminCategory(key, name, description) {

    clearAdminError();

    if (!name.trim()) {
        showAdminError("The category needs a name.");
        return;
    }

    try {
        await sendCategoryRequest(`/api/admin/categories/${encodeURIComponent(key)}`, "PUT", {
            name: name.trim(),
            description: description.trim()
        });
        await afterCategoryChange();
    } catch (err) {
        showAdminError(err.message);
    }

}

async function moveAdminCategory(index, direction) {

    clearAdminError();

    const newIndex = index + direction;

    if (newIndex < 0 || newIndex >= shopCategoryList.length) {
        return;
    }

    const keys = shopCategoryList.map(c => c.key);
    [keys[index], keys[newIndex]] = [keys[newIndex], keys[index]];

    try {
        await sendCategoryRequest("/api/admin/categories/reorder", "POST", { keys });
        await afterCategoryChange();
    } catch (err) {
        showAdminError(err.message);
    }

}

async function deleteAdminCategory(category) {

    clearAdminError();

    if (!confirm(`Delete the "${category.name}" category? This can't be undone.`)) {
        return;
    }

    try {
        await sendCategoryRequest(`/api/admin/categories/${encodeURIComponent(category.key)}`, "DELETE");
        await afterCategoryChange();
    } catch (err) {
        showAdminError(err.message);
    }

}


/* =========================================
   ADMIN — SUBSCRIPTIONS TAB (owner only)
   Ashley sets up each subscription box: description, photo, how often it
   ships, price, optional regular price (shows the subscriber discount),
   and shipping included or charged separately. A box can only be
   published once it has a photo, a price, and a description. Every box
   is a hidden draft until she taps Publish.
========================================= */

async function sendSubscriptionRequest(url, method, body) {

    const response = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json", ...authHeaders() },
        body: body ? JSON.stringify(body) : undefined
    });

    if (response.status === 204) {
        return null;
    }

    const data = await response.json();

    if (!response.ok) {
        throw new Error(data.error || "Something went wrong. Please try again.");
    }

    return data;

}

async function loadAdminSubscriptions() {

    const plans = await sendSubscriptionRequest("/api/admin/subscription-plans", "GET");
    renderAdminSubscriptions(plans);

    loadAdminSubscribers().catch(err => {
        console.error(err);
        const list = document.getElementById("adminSubscribersList");
        if (list) list.innerHTML = `<p class="checkout-note">Could not load subscribers.</p>`;
    });

}

// What a box still needs before it can be published.
function subscriptionMissingItems(plan) {

    const missing = [];

    if (!plan.image_url) missing.push("a photo");
    if (plan.price === null || plan.price === undefined) missing.push("a price");
    if (!String(plan.description || "").trim()) missing.push("a description");

    return missing;

}

function subscriptionStatusText(plan) {

    if (plan.is_active) {
        return "PUBLISHED: customers can see and buy this box.";
    }

    const missing = subscriptionMissingItems(plan);

    if (missing.length > 0) {
        return `DRAFT: hidden from customers. Needs ${missing.join(", ")} before it can be published.`;
    }

    return "DRAFT: hidden from customers. Ready to publish.";

}

function subscriptionSavingsText(price, regularPrice) {

    const p = Number(price);
    const r = Number(regularPrice);

    if (!Number.isFinite(p) || !Number.isFinite(r) || p <= 0 || r <= p) {
        return "";
    }

    const percent = Math.round(((r - p) / r) * 100);
    return `Customers will see: "Save ${percent}% vs. buying separately."`;

}

function renderAdminSubscriptions(plans) {

    const list = document.getElementById("adminSubscriptionsList");

    if (!list) {
        return;
    }

    list.innerHTML = "";

    if (!Array.isArray(plans) || plans.length === 0) {
        list.innerHTML = `<p class="checkout-note">No subscription boxes yet. Add one below.</p>`;
        return;
    }

    plans.forEach(plan => {

        const row = document.createElement("div");
        row.style.cssText = "border:1px solid #e0d9cc; background:#fff; padding:14px; margin-bottom:12px;";

        const moneyValue = value => (value === null || value === undefined ? "" : Number(value).toFixed(2));

        row.innerHTML = `
            <p class="checkout-note" data-sub-status><strong>${escapeHtml(subscriptionStatusText(plan))}</strong></p>
            <div class="form-group">
                <label>Name</label>
                <input type="text" maxlength="80" data-sub-name value="${escapeHtml(plan.name || "")}">
            </div>
            <div class="form-group">
                <label>Description (what's in the box)</label>
                <textarea maxlength="1000" data-sub-description>${escapeHtml(plan.description || "")}</textarea>
            </div>
            <div class="form-group">
                <label>Photo (required to publish)</label>
                <div class="admin-drop-zone" data-sub-drop-zone>
                    <img data-sub-image-preview class="admin-image-preview ${plan.image_url ? "" : "hidden"}" src="${escapeHtml(plan.image_url || "")}" alt="">
                    <span data-sub-drop-text>${plan.image_url ? "Tap here to replace the photo" : "Drag a photo here, or tap to choose one"}</span>
                    <input type="file" accept="image/*" class="admin-file-input" data-sub-image-input>
                </div>
                <button type="button" class="admin-refund-preset ${plan.image_url ? "" : "hidden"}" data-sub-image-remove>Remove photo</button>
            </div>
            <div class="form-group">
                <label>How often it ships</label>
                <select data-sub-interval>
                    <option value="1" ${Number(plan.interval_months) === 1 ? "selected" : ""}>Every month (on the 1st)</option>
                    <option value="3" ${Number(plan.interval_months) === 3 ? "selected" : ""}>Every 3 months (counted from when they sign up)</option>
                </select>
            </div>
            <div class="form-group">
                <label>Size options (optional)</label>
                <p class="input-help">For boxes that come in sizes, like candles. Each size has its own price, and customers pick one when they sign up. Leave empty for one price.</p>
                <div data-sub-options></div>
                <button type="button" class="admin-refund-preset" data-sub-add-option>+ Add a size</button>
            </div>
            <div class="form-group" data-sub-price-group>
                <label>Price per box (USD)</label>
                <input type="number" min="1" max="1000" step="0.01" data-sub-price placeholder="e.g. 22.00" value="${moneyValue(plan.price)}">
            </div>
            <div class="form-group" data-sub-regular-group>
                <label>Regular price (optional)</label>
                <input type="number" min="1" max="1000" step="0.01" data-sub-regular-price placeholder="What it would cost to buy separately" value="${moneyValue(plan.regular_price)}">
                <p class="input-help">Fill this in to show the subscriber discount. Leave it blank for no discount.</p>
                <p class="input-help" data-sub-savings></p>
            </div>
            <div class="form-group">
                <label>Shipping</label>
                <label class="checkbox-label">
                    <input type="radio" name="subShipping-${escapeHtml(plan.id)}" value="included" data-sub-shipping-included ${plan.shipping_included ? "checked" : ""}>
                    <span>Included in the price (free shipping)</span>
                </label>
                <label class="checkbox-label">
                    <input type="radio" name="subShipping-${escapeHtml(plan.id)}" value="separate" data-sub-shipping-separate ${plan.shipping_included ? "" : "checked"}>
                    <span>Charge shipping separately</span>
                </label>
                <div data-sub-shipping-price-wrap class="${plan.shipping_included ? "hidden" : ""}">
                    <label>Shipping charge per box (USD)</label>
                    <input type="number" min="0" max="100" step="0.01" data-sub-shipping-price placeholder="e.g. 6.00" value="${plan.shipping_included ? "" : moneyValue(plan.shipping_price)}">
                </div>
            </div>
            <p class="input-help">${plan.is_active
                ? "Saving changes keeps this box published. Tap Unpublish to hide it from customers."
                : "Saving keeps this box as a draft. Customers can't see it until you tap Publish."}</p>
            <div style="display:flex; flex-wrap:wrap; gap:8px;">
                <button type="button" class="admin-order-save" data-sub-save>${plan.is_active ? "Save Changes" : "Save Draft"}</button>
                ${plan.is_active
                    ? `<button type="button" class="admin-refund-preset" data-sub-unpublish>Unpublish</button>`
                    : `<button type="button" class="primary-button" data-sub-publish>Publish</button>`}
                <button type="button" class="remove-item" data-sub-delete>Delete</button>
            </div>
        `;

        let imageUrl = plan.image_url || null;

        const preview = row.querySelector("[data-sub-image-preview]");
        const removeImageButton = row.querySelector("[data-sub-image-remove]");
        const dropZone = row.querySelector("[data-sub-drop-zone]");
        const dropText = row.querySelector("[data-sub-drop-text]");
        const savingsEl = row.querySelector("[data-sub-savings]");
        const priceInput = row.querySelector("[data-sub-price]");
        const regularInput = row.querySelector("[data-sub-regular-price]");
        const shippingWrap = row.querySelector("[data-sub-shipping-price-wrap]");
        const saveButton = row.querySelector("[data-sub-save]");

        const optionsList = row.querySelector("[data-sub-options]");
        const priceGroup = row.querySelector("[data-sub-price-group]");
        const regularGroup = row.querySelector("[data-sub-regular-group]");

        // With sizes, each size has its own price, so the single price and
        // regular price boxes are hidden.
        const refreshPriceFields = () => {
            const hasOptions = optionsList.children.length > 0;
            priceGroup.classList.toggle("hidden", hasOptions);
            regularGroup.classList.toggle("hidden", hasOptions);
        };

        const addOptionRow = (option) => {
            const optionRow = document.createElement("div");
            optionRow.style.cssText = "display:flex; flex-wrap:wrap; gap:8px; align-items:center; margin-bottom:8px;";
            optionRow.innerHTML = `
                <input type="text" maxlength="40" placeholder="Size, e.g. 12 oz" data-option-label value="${escapeHtml(option ? option.label : "")}" style="flex:1 1 160px; max-width:240px;">
                <input type="number" min="1" max="1000" step="0.01" placeholder="Price" data-option-price value="${option ? Number(option.price).toFixed(2) : ""}" style="flex:0 1 140px;">
                <button type="button" class="remove-item" data-option-remove>Remove</button>
            `;
            optionRow.querySelector("[data-option-remove]").addEventListener("click", () => {
                optionRow.remove();
                refreshPriceFields();
            });
            optionsList.appendChild(optionRow);
            refreshPriceFields();
        };

        (Array.isArray(plan.options) ? plan.options : []).forEach(option => addOptionRow(option));
        row.querySelector("[data-sub-add-option]").addEventListener("click", () => addOptionRow(null));
        refreshPriceFields();

        const updateSavings = () => {
            savingsEl.textContent = subscriptionSavingsText(priceInput.value, regularInput.value);
        };
        priceInput.addEventListener("input", updateSavings);
        regularInput.addEventListener("input", updateSavings);
        updateSavings();

        row.querySelector("[data-sub-shipping-included]").addEventListener("change", () => shippingWrap.classList.add("hidden"));
        row.querySelector("[data-sub-shipping-separate]").addEventListener("change", () => shippingWrap.classList.remove("hidden"));

        const actionButtons = () => row.querySelectorAll("[data-sub-save], [data-sub-publish], [data-sub-unpublish]");

        const uploadSubscriptionPhoto = async file => {

            if (!file) {
                return;
            }

            if (!String(file.type || "").startsWith("image/")) {
                showAdminError("Please choose a photo (a picture file).");
                return;
            }

            clearAdminError();
            actionButtons().forEach(b => { b.disabled = true; });
            dropText.textContent = "Uploading photo…";

            try {
                imageUrl = await uploadProductImage(file);
                preview.src = imageUrl;
                preview.classList.remove("hidden");
                removeImageButton.classList.remove("hidden");
                dropText.textContent = "Photo added. Tap Save Draft or Publish to keep it.";
            } catch (err) {
                showAdminError(err.message || "Could not upload the photo.");
                dropText.textContent = imageUrl ? "Tap here to replace the photo" : "Drag a photo here, or tap to choose one";
            } finally {
                actionButtons().forEach(b => { b.disabled = false; });
            }

        };

        row.querySelector("[data-sub-image-input]").addEventListener("change", event => {
            uploadSubscriptionPhoto(event.target.files && event.target.files[0]);
            event.target.value = "";
        });

        dropZone.addEventListener("dragover", event => {
            event.preventDefault();
            dropZone.classList.add("dragging");
        });

        dropZone.addEventListener("dragleave", () => dropZone.classList.remove("dragging"));

        dropZone.addEventListener("drop", event => {
            event.preventDefault();
            dropZone.classList.remove("dragging");
            uploadSubscriptionPhoto(event.dataTransfer.files && event.dataTransfer.files[0]);
        });

        removeImageButton.addEventListener("click", () => {
            imageUrl = null;
            preview.src = "";
            preview.classList.add("hidden");
            removeImageButton.classList.add("hidden");
            dropText.textContent = "Drag a photo here, or tap to choose one";
        });

        // action: "save" keeps the box as it is (draft or published),
        // "publish" makes it visible to customers, "unpublish" hides it.
        const saveSubscription = async action => {

            clearAdminError();

            const shippingIncluded = row.querySelector("[data-sub-shipping-included]").checked;

            const options = Array.from(optionsList.children).map(optionRow => ({
                label: optionRow.querySelector("[data-option-label]").value,
                price: optionRow.querySelector("[data-option-price]").value
            }));

            const payload = {
                name: row.querySelector("[data-sub-name]").value,
                description: row.querySelector("[data-sub-description]").value,
                image_url: imageUrl,
                interval_months: Number(row.querySelector("[data-sub-interval]").value),
                price: priceInput.value === "" ? null : priceInput.value,
                regular_price: regularInput.value === "" ? null : regularInput.value,
                options,
                shipping_included: shippingIncluded,
                shipping_price: shippingIncluded ? 0 : row.querySelector("[data-sub-shipping-price]").value,
                is_active: action === "publish" ? true : (action === "unpublish" ? false : Boolean(plan.is_active))
            };

            if (action === "publish") {
                const missing = subscriptionMissingItems({ ...plan, image_url: imageUrl, price: payload.price, description: payload.description });
                if (missing.length > 0) {
                    showAdminError(`"${payload.name.trim()}" needs ${missing.join(", ")} before it can be published.`);
                    return;
                }
                if (!confirm(`Publish "${payload.name.trim()}"? Customers will be able to see and buy this box right away.`)) {
                    return;
                }
            }

            if (action === "unpublish" && !confirm(`Unpublish "${payload.name.trim()}"? Customers won't be able to see it or sign up. People already subscribed stay subscribed.`)) {
                return;
            }

            actionButtons().forEach(b => { b.disabled = true; });

            try {
                await sendSubscriptionRequest(`/api/admin/subscription-plans/${encodeURIComponent(plan.id)}`, "PUT", payload);
                await loadAdminSubscriptions();
                const done = action === "publish" ? "published. Customers can see it now"
                    : action === "unpublish" ? "unpublished. Customers can't see it anymore"
                    : (plan.is_active ? "saved" : "saved as a draft. Customers can't see it");
                alert(`"${payload.name.trim()}" was ${done}.`);
            } catch (err) {
                showAdminError(err.message);
                actionButtons().forEach(b => { b.disabled = false; });
            }

        };

        saveButton.addEventListener("click", () => saveSubscription("save"));

        const publishButton = row.querySelector("[data-sub-publish]");
        if (publishButton) {
            publishButton.addEventListener("click", () => saveSubscription("publish"));
        }

        const unpublishButton = row.querySelector("[data-sub-unpublish]");
        if (unpublishButton) {
            unpublishButton.addEventListener("click", () => saveSubscription("unpublish"));
        }

        row.querySelector("[data-sub-delete]").addEventListener("click", async () => {

            clearAdminError();

            if (!confirm(`Delete the "${plan.name}" subscription box? This can't be undone.`)) {
                return;
            }

            try {
                await sendSubscriptionRequest(`/api/admin/subscription-plans/${encodeURIComponent(plan.id)}`, "DELETE");
                await loadAdminSubscriptions();
            } catch (err) {
                showAdminError(err.message);
            }

        });

        list.appendChild(row);

    });

}

async function addAdminSubscription() {

    clearAdminError();

    const nameInput = document.getElementById("adminNewSubscriptionName");
    const button = document.getElementById("adminAddSubscriptionButton");
    const name = nameInput.value.trim();

    if (!name) {
        showAdminError("Please give the new subscription box a name.");
        return;
    }

    button.disabled = true;

    try {
        await sendSubscriptionRequest("/api/admin/subscription-plans", "POST", { name });
        nameInput.value = "";
        await loadAdminSubscriptions();
        alert(`"${name}" was added! Fill in its details and price, then tap Save.`);
    } catch (err) {
        showAdminError(err.message);
    } finally {
        button.disabled = false;
    }

}


/* =========================================
   ADMIN — LOCAL PICKUP (in the Shipping tab, owner only)
========================================= */

function showAdminPickupStatus(settings) {

    const status = document.getElementById("adminPickupStatus");

    if (!status) {
        return;
    }

    status.innerHTML = settings && settings.enabled
        ? "<strong>ON:</strong> customers can choose local pickup at checkout."
        : "<strong>OFF:</strong> customers can't choose pickup. Only shipping is offered.";

}

async function loadAdminPickup() {

    const settings = await sendSubscriptionRequest("/api/admin/pickup", "GET");

    document.getElementById("adminPickupArea").value = settings.area_label || "";
    document.getElementById("adminPickupAddress").value = settings.address || "";
    document.getElementById("adminPickupInstructions").value = settings.instructions || "";
    document.getElementById("adminPickupEnabled").checked = Boolean(settings.enabled);

    showAdminPickupStatus(settings);

}

async function saveAdminPickup() {

    clearAdminError();

    const button = document.getElementById("adminPickupSaveButton");
    const payload = {
        area_label: document.getElementById("adminPickupArea").value,
        address: document.getElementById("adminPickupAddress").value,
        instructions: document.getElementById("adminPickupInstructions").value,
        enabled: document.getElementById("adminPickupEnabled").checked
    };

    button.disabled = true;

    try {
        const saved = await sendSubscriptionRequest("/api/admin/pickup", "PUT", payload);
        showAdminPickupStatus(saved);
        alert(saved.enabled ? "Saved. Local pickup is ON." : "Saved. Local pickup is OFF.");
    } catch (err) {
        showAdminError(err.message);
    } finally {
        button.disabled = false;
    }

}


/* =========================================
   ADMIN — DISCOUNTS TAB (owner only)
   Discount codes: data/discounts.js has the rules. New codes start OFF.
========================================= */

async function loadAdminDiscounts() {

    const codes = await sendSubscriptionRequest("/api/admin/discounts", "GET");
    renderAdminDiscounts(codes);

}

function formatDiscountDate(value) {

    if (!value) {
        return "";
    }

    const [y, m, d] = String(value).split("-").map(Number);
    return new Date(y, m - 1, d).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });

}

function todayInOregonText() {
    return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Los_Angeles", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
}

function discountStatusText(row) {

    const today = todayInOregonText();
    const offer = row.discount_type === "percent"
        ? `${Number(row.discount_value)}% off`
        : `${money(Number(row.discount_value))} off`;

    if (!row.is_active) {
        return `OFF: nobody can use this code. (${offer})`;
    }

    if (row.ends_on && today > row.ends_on) {
        return `ENDED on ${formatDiscountDate(row.ends_on)}. Nobody can use it now. (${offer})`;
    }

    if (row.starts_on && today < row.starts_on) {
        return `ON, but it doesn't start until ${formatDiscountDate(row.starts_on)}. (${offer})`;
    }

    if (row.max_uses && row.usage && row.usage.uses >= row.max_uses) {
        return `USED UP: it reached its limit of ${row.max_uses} uses. (${offer})`;
    }

    return `ON: customers can use this code now. (${offer})`;

}

function discountRulesText(row) {

    const rules = [];

    if (row.is_welcome) rules.push("Welcome code: advertised on the site and added automatically for new accounts");
    else if (row.first_order_only) rules.push("First order only (needs an account)");
    if (row.once_per_customer) rules.push("Once per customer");
    if (row.min_order) rules.push(`Needs ${money(Number(row.min_order))} or more in items`);
    if (row.starts_on) rules.push(`Starts ${formatDiscountDate(row.starts_on)}`);
    if (row.ends_on) rules.push(`Ends ${formatDiscountDate(row.ends_on)} (works all that day)`);
    if (row.max_uses) rules.push(`Limit ${row.max_uses} total uses`);

    return rules.join(" · ");

}

function renderAdminDiscounts(codes) {

    const list = document.getElementById("adminDiscountsList");

    if (!list) {
        return;
    }

    list.innerHTML = "";

    if (!Array.isArray(codes) || codes.length === 0) {
        list.innerHTML = `<p class="checkout-note">No discount codes yet. Add one below.</p>`;
        return;
    }

    codes.forEach(row => {

        const usage = row.usage || { uses: 0, sales: 0, discountGiven: 0 };
        const box = document.createElement("div");
        box.className = "admin-discount-row";
        box.style.cssText = "border:1px solid #e0d9cc; background:#fff; padding:14px; margin-bottom:12px;";

        const moneyValue = value => (value === null || value === undefined ? "" : Number(value).toFixed(2));
        const rules = discountRulesText(row);

        box.innerHTML = `
            <h4 class="admin-discount-code">${escapeHtml(row.code)}</h4>
            <p class="checkout-note"><strong>${escapeHtml(discountStatusText(row))}</strong></p>
            ${rules ? `<p class="input-help">${escapeHtml(rules)}</p>` : ""}
            <p class="input-help admin-discount-usage">
                Used <strong>${usage.uses}</strong> time${usage.uses === 1 ? "" : "s"} ·
                <strong>${money(usage.sales)}</strong> in sales ·
                <strong>${money(usage.discountGiven)}</strong> in discounts given
            </p>
            <div class="form-group">
                <label>Note (only you see this, e.g. who the code is for)</label>
                <input type="text" maxlength="200" data-dc-note value="${escapeHtml(row.note || "")}">
            </div>
            <div class="form-group">
                <label>Type</label>
                <select data-dc-type>
                    <option value="percent" ${row.discount_type === "percent" ? "selected" : ""}>Percent off (%)</option>
                    <option value="amount" ${row.discount_type === "amount" ? "selected" : ""}>Dollars off ($)</option>
                </select>
            </div>
            <div class="form-group">
                <label>How much off</label>
                <input type="number" min="0" step="0.01" data-dc-value value="${escapeHtml(String(Number(row.discount_value)))}">
                <p class="input-help">Percent: a whole number from 1 to 90. Dollars: any amount, e.g. 5.00.</p>
            </div>
            <div class="form-group">
                <label>Minimum order (optional)</label>
                <input type="number" min="0" step="0.01" data-dc-min placeholder="No minimum" value="${moneyValue(row.min_order)}">
                <p class="input-help">Items total before shipping. Leave blank for no minimum.</p>
            </div>
            <div class="form-group">
                <label>Start date (optional)</label>
                <input type="date" data-dc-start value="${escapeHtml(row.starts_on || "")}">
            </div>
            <div class="form-group">
                <label>End date (optional)</label>
                <input type="date" data-dc-end value="${escapeHtml(row.ends_on || "")}">
                <p class="input-help">The code works through the end of this day (Oregon time). Leave blank for no end date.</p>
            </div>
            <div class="form-group">
                <label>Total uses limit (optional)</label>
                <input type="number" min="1" step="1" data-dc-max placeholder="No limit" value="${row.max_uses ? escapeHtml(String(row.max_uses)) : ""}">
            </div>
            <div class="form-group">
                <label class="checkbox-label">
                    <input type="checkbox" data-dc-once ${row.once_per_customer ? "checked" : ""}>
                    <span>Once per customer</span>
                </label>
                <label class="checkbox-label">
                    <input type="checkbox" data-dc-first ${row.first_order_only || row.is_welcome ? "checked" : ""} ${row.is_welcome ? "disabled" : ""}>
                    <span>First order only (customer must have an account and no past orders)</span>
                </label>
                <label class="checkbox-label">
                    <input type="checkbox" data-dc-welcome ${row.is_welcome ? "checked" : ""}>
                    <span>Make this the WELCOME code: show "Create an account and get ${escapeHtml(row.discount_type === "percent" ? `${Number(row.discount_value)}%` : money(Number(row.discount_value)))} off your first order" on the site, and add it automatically at checkout for new accounts. (Only one welcome code at a time.)</span>
                </label>
                <label class="checkbox-label">
                    <input type="checkbox" data-dc-active ${row.is_active ? "checked" : ""}>
                    <span><strong>On</strong> (customers can use this code)</span>
                </label>
            </div>
            <div style="display:flex; flex-wrap:wrap; gap:8px;">
                <button type="button" class="admin-order-save" data-dc-save>Save</button>
                <button type="button" class="remove-item" data-dc-delete>Delete</button>
            </div>
        `;

        const welcomeBox = box.querySelector("[data-dc-welcome]");
        const firstBox = box.querySelector("[data-dc-first]");

        welcomeBox.addEventListener("change", () => {
            if (welcomeBox.checked) {
                firstBox.checked = true;
                firstBox.disabled = true;
            } else {
                firstBox.disabled = false;
            }
        });

        const saveButton = box.querySelector("[data-dc-save]");

        saveButton.addEventListener("click", async () => {

            clearAdminError();

            const payload = {
                note: box.querySelector("[data-dc-note]").value,
                discount_type: box.querySelector("[data-dc-type]").value,
                discount_value: box.querySelector("[data-dc-value]").value,
                min_order: box.querySelector("[data-dc-min]").value,
                starts_on: box.querySelector("[data-dc-start]").value,
                ends_on: box.querySelector("[data-dc-end]").value,
                max_uses: box.querySelector("[data-dc-max]").value,
                once_per_customer: box.querySelector("[data-dc-once]").checked,
                first_order_only: firstBox.checked,
                is_welcome: welcomeBox.checked,
                is_active: box.querySelector("[data-dc-active]").checked
            };

            if (payload.is_active && !row.is_active && !confirm(`Turn ${row.code} on? Anyone who has the code will be able to use it.`)) {
                return;
            }

            saveButton.disabled = true;

            try {
                await sendSubscriptionRequest(`/api/admin/discounts/${encodeURIComponent(row.id)}`, "PUT", payload);
                await loadAdminDiscounts();
                alert(`${row.code} was saved. It's ${payload.is_active ? "ON" : "OFF"}.`);
            } catch (err) {
                showAdminError(err.message);
                saveButton.disabled = false;
            }

        });

        box.querySelector("[data-dc-delete]").addEventListener("click", async () => {

            clearAdminError();

            if (!confirm(`Delete the code ${row.code}? This can't be undone. Past orders keep their discount, but this code's usage numbers will no longer show here. (To stop a code but keep its numbers, uncheck On and Save instead.)`)) {
                return;
            }

            try {
                await sendSubscriptionRequest(`/api/admin/discounts/${encodeURIComponent(row.id)}`, "DELETE");
                await loadAdminDiscounts();
            } catch (err) {
                showAdminError(err.message);
            }

        });

        list.appendChild(box);

    });

}

async function addAdminDiscount() {

    clearAdminError();

    const codeInput = document.getElementById("adminNewDiscountCode");
    const typeInput = document.getElementById("adminNewDiscountType");
    const valueInput = document.getElementById("adminNewDiscountValue");
    const button = document.getElementById("adminAddDiscountButton");

    const code = codeInput.value.trim().toUpperCase().replace(/\s+/g, "");

    if (!code) {
        showAdminError("Please type the code customers will use, like WELCOME10.");
        return;
    }

    button.disabled = true;

    try {
        await sendSubscriptionRequest("/api/admin/discounts", "POST", {
            code,
            discount_type: typeInput.value,
            discount_value: valueInput.value,
            is_active: false
        });
        codeInput.value = "";
        valueInput.value = "";
        await loadAdminDiscounts();
        alert(`${code} was added and is OFF for now. Fill in any settings (dates, limits, welcome code), check On, and tap Save.`);
    } catch (err) {
        showAdminError(err.message);
    } finally {
        button.disabled = false;
    }

}


/* =========================================
   ADMIN — REVIEWS TAB (owner only)
   In-store reviews wait here for approval. Any review can be removed.
========================================= */

async function loadAdminReviews() {

    const response = await fetch("/api/admin/reviews", { headers: authHeaders() });
    const reviews = await response.json();

    if (!response.ok) {
        throw new Error(reviews.error || "Could not load reviews.");
    }

    renderAdminReviews(reviews);

}

function adminReviewCardMarkup(review) {

    const date = new Date(review.created_at).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
    const product = review.products && review.products.name ? review.products.name : "a product";
    const isInStore = review.source === "in_store";
    const isPending = review.status === "pending";

    const who = isInStore
        ? `${escapeHtml(review.reviewer_name || "")}${review.is_anonymous ? " (posting anonymously)" : ""} · ${escapeHtml(review.guest_email || "")}`
        : escapeHtml(review.reviewer_name || "Customer");

    const details = [
        isInStore ? "In-store purchase" : "Verified online order",
        review.purchase_note ? `Bought at: ${escapeHtml(review.purchase_note)}` : "",
        date
    ].filter(Boolean).join(" · ");

    return `
        <div style="border:1px solid #e0d9cc; background:#fff; padding:14px; margin-bottom:12px;" data-review-card="${review.id}">
            <div><strong>${escapeHtml(product)}</strong> · ${"★".repeat(review.rating)}${"☆".repeat(5 - review.rating)}</div>
            <div class="checkout-note">${who}</div>
            <div class="checkout-note">${details}</div>
            ${review.review_text ? `<p style="margin:8px 0;">${escapeHtml(review.review_text)}</p>` : ""}
            ${review.photo_url ? `<a href="${escapeHtml(review.photo_url)}" target="_blank" rel="noopener noreferrer"><img src="${escapeHtml(review.photo_url)}" alt="Review photo" style="max-width:140px; max-height:140px; object-fit:cover; display:block; margin:8px 0;"></a>` : ""}
            <div style="display:flex; gap:8px; flex-wrap:wrap;">
                ${isPending ? `<button type="button" class="admin-order-save" data-approve-review="${review.id}">Approve</button>` : ""}
                <button type="button" class="remove-item" data-remove-review="${review.id}">Remove</button>
            </div>
        </div>
    `;

}

function renderAdminReviews(reviews) {

    const pendingList = document.getElementById("adminPendingReviewsList");
    const publishedList = document.getElementById("adminPublishedReviewsList");

    if (!pendingList || !publishedList) {
        return;
    }

    const pending = reviews.filter(r => r.status === "pending");
    const published = reviews.filter(r => r.status !== "pending");

    pendingList.innerHTML = pending.length > 0
        ? pending.map(adminReviewCardMarkup).join("")
        : `<p class="checkout-note">Nothing waiting for approval.</p>`;

    publishedList.innerHTML = published.length > 0
        ? published.map(adminReviewCardMarkup).join("")
        : `<p class="checkout-note">No reviews on the site yet.</p>`;

    document.querySelectorAll("[data-approve-review]").forEach(button => {
        button.addEventListener("click", () => approveAdminReview(button.dataset.approveReview));
    });

    document.querySelectorAll("[data-remove-review]").forEach(button => {
        button.addEventListener("click", () => removeAdminReview(button.dataset.removeReview));
    });

}

async function approveAdminReview(reviewId) {

    clearAdminError();

    try {

        const response = await fetch(`/api/admin/reviews/${encodeURIComponent(reviewId)}/approve`, {
            method: "PUT",
            headers: authHeaders()
        });

        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.error || "Could not approve this review.");
        }

        await loadAdminReviews();

    } catch (err) {
        showAdminError(err.message);
    }

}

async function removeAdminReview(reviewId) {

    clearAdminError();

    if (!confirm("Remove this review? It will be deleted from the site. This can't be undone.")) {
        return;
    }

    try {

        const response = await fetch(`/api/reviews/${encodeURIComponent(reviewId)}`, {
            method: "DELETE",
            headers: authHeaders()
        });

        if (!response.ok) {
            throw new Error("Could not remove this review.");
        }

        await loadAdminReviews();

    } catch (err) {
        showAdminError(err.message);
    }

}


/* =========================================
   MOTION & ACCESSIBILITY
   - Skip link: lets keyboard users jump past the header to the page.
   - Scroll reveals: sections and product cards fade up gently as they
     scroll into view. Only things that start BELOW the screen are
     animated, so nothing flickers on page load. Uses only opacity and
     transform (smooth, no layout shift). Turned off entirely for people
     who ask their device for reduced motion.
========================================= */

const REVEAL_SELECTORS = [
    "main .collection-heading",
    "main .product-card",
    "main .about-text > *",
    "main .about-card",
    "main .home-map-text > *",
    "main .home-map-card",
    "main .home-social-section .home-section-inner > *",
    ".site-footer .footer-inner > div"
].join(", ");

function initMotionAndAccessibility() {

    try {
        setupSkipLinkTarget();
        setupScrollReveal();
    } catch (err) {
        // Polish only. Never let it affect the shop.
        console.error("Motion setup failed:", err);
    }

}

function setupSkipLinkTarget() {

    const main = document.querySelector("main");

    if (!main) {
        return;
    }

    if (!main.id) {
        main.id = "main-content";
    }

    // Lets the skip link move keyboard focus to the page content.
    if (!main.hasAttribute("tabindex")) {
        main.setAttribute("tabindex", "-1");
    }

}

function setupScrollReveal() {

    const reduceMotion = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    if (reduceMotion || !("IntersectionObserver" in window)) {
        return;
    }

    document.documentElement.classList.add("has-reveal");

    const finish = el => {
        el.classList.remove("reveal", "is-visible");
        el.style.removeProperty("--reveal-delay");
    };

    const observer = new IntersectionObserver(entries => {

        entries.forEach(entry => {

            if (!entry.isIntersecting) {
                return;
            }

            const el = entry.target;
            observer.unobserve(el);
            el.classList.add("is-visible");

            // Hand the element back to its normal styles (like the
            // product card hover lift) once it has finished fading in.
            el.addEventListener("transitionend", event => {
                if (event.target === el) {
                    finish(el);
                }
            });
            setTimeout(() => finish(el), 1600);

        });

    }, { rootMargin: "0px 0px -6% 0px", threshold: 0.1 });

    const markNew = () => {

        document.querySelectorAll(REVEAL_SELECTORS).forEach(el => {

            if (el.dataset.revealChecked) {
                return;
            }

            el.dataset.revealChecked = "1";

            if (el.closest(".modal-overlay, .cart-drawer")) {
                return;
            }

            // Already on screen: leave it alone (no flicker).
            if (el.getBoundingClientRect().top < window.innerHeight * 0.95) {
                return;
            }

            // Cards side by side fade in one after another.
            const index = Array.prototype.indexOf.call(el.parentElement ? el.parentElement.children : [], el);
            el.style.setProperty("--reveal-delay", `${(Math.max(index, 0) % 3) * 70}ms`);

            el.classList.add("reveal");
            observer.observe(el);

        });

    };

    markNew();

    // Product grids are built after the page loads, so watch for new cards.
    let scheduled = false;
    new MutationObserver(() => {
        if (scheduled) {
            return;
        }
        scheduled = true;
        requestAnimationFrame(() => {
            scheduled = false;
            markNew();
        });
    }).observe(document.body, { childList: true, subtree: true });

}


/* =========================================
   MANAGE SHOP > GIFT CARDS
========================================= */

let adminGiftCards = [];

async function loadAdminGiftCards() {

    const [settings, cards, giveaway] = await Promise.all([
        sendSubscriptionRequest("/api/admin/gift-card-settings", "GET"),
        sendSubscriptionRequest("/api/admin/gift-cards", "GET"),
        sendSubscriptionRequest("/api/admin/gift-card-giveaway", "GET").catch(() => null)
    ]);

    renderAdminGiveaway(giveaway);

    const setValue = (id, value) => {
        const el = document.getElementById(id);
        if (el) el.value = Number(value);
    };

    setValue("adminGiftMin", settings.min_amount);
    setValue("adminGiftMax", settings.max_amount);
    setValue("adminGiftPromoThreshold", settings.promo_threshold);
    setValue("adminGiftPromoBonus", settings.promo_bonus);

    const promoOn = document.getElementById("adminGiftPromoOn");
    if (promoOn) promoOn.checked = Boolean(settings.promo_enabled);

    const message = document.getElementById("adminGiftSettingsMessage");
    if (message) message.textContent = "";

    adminGiftCards = Array.isArray(cards) ? cards : [];
    renderAdminGiftCards();

}

function renderAdminGiveaway(g) {

    const box = document.getElementById("adminGiveawayBox");

    if (!box) {
        return;
    }

    if (!g) {
        box.classList.add("hidden");
        return;
    }

    box.classList.remove("hidden");

    document.getElementById("adminGiveawayOn").checked = Boolean(g.enabled);
    document.getElementById("adminGiveawayAmount").value = Number(g.card_amount);
    document.getElementById("adminGiveawayMinSpend").value = Number(g.min_spend);
    document.getElementById("adminGiveawayMax").value = Number(g.max_cards);
    document.getElementById("adminGiveawayMessage").value = g.message || "";

    const status = document.getElementById("adminGiveawayStatus");
    const state = !g.enabled ? "Off." : g.remaining <= 0 ? "Finished: all cards given out." : "Running now.";
    status.innerHTML = `<strong>${g.given} of ${g.max_cards}</strong> given out. ${state}`;

    document.getElementById("adminGiveawayMessageNote").textContent = "";

}

async function makeAdminGiftCard() {

    clearAdminError();

    const button = document.getElementById("adminMakeGiftButton");
    const result = document.getElementById("adminMakeGiftResult");
    const value = id => document.getElementById(id).value.trim();
    const picked = document.querySelector('input[name="adminMakeGiftWhen"]:checked');
    const sendWhen = picked ? picked.value : "now";

    const amount = Number(value("adminMakeGiftAmount"));

    if (!(amount > 0)) {
        showAdminError("Please type the gift card amount.");
        return;
    }

    const who = value("adminMakeGiftName") || value("adminMakeGiftEmail") || "this person";
    const how = sendWhen === "now" ? "and email it now" : sendWhen === "date" ? `and email it on ${value("adminMakeGiftDate") || "the day you picked"}` : "without emailing it";

    if (!confirm(`Make a free ${money(amount)} gift card for ${who} ${how}?`)) {
        return;
    }

    button.disabled = true;
    result.textContent = "";

    try {

        const card = await sendSubscriptionRequest("/api/admin/gift-cards", "POST", {
            amount,
            recipientName: value("adminMakeGiftName"),
            recipientEmail: value("adminMakeGiftEmail"),
            fromName: value("adminMakeGiftFrom"),
            message: value("adminMakeGiftMessage"),
            note: value("adminMakeGiftNote"),
            sendWhen,
            sendOn: value("adminMakeGiftDate")
        });

        result.innerHTML = `Made! Code: <strong>${escapeHtml(card.code)}</strong> (${money(Number(card.initial_balance))}). ${
            sendWhen === "now"
                ? (card.emailed ? "It was emailed to them." : "The email didn't go through yet. It will try again in a few minutes, or tap Send now on the card below.")
                : sendWhen === "date" ? "It will be emailed on the day you picked." : "Give them this code yourself."}`;

        ["adminMakeGiftAmount", "adminMakeGiftName", "adminMakeGiftEmail", "adminMakeGiftMessage", "adminMakeGiftNote", "adminMakeGiftDate"].forEach(id => {
            document.getElementById(id).value = "";
        });

        await loadAdminGiftCards();
        document.getElementById("adminMakeGiftResult").innerHTML = result.innerHTML;

    } catch (err) {
        showAdminError(err.message);
    } finally {
        button.disabled = false;
    }

}

async function saveAdminGiveaway() {

    clearAdminError();

    const button = document.getElementById("adminGiveawaySave");
    button.disabled = true;

    try {

        const saved = await sendSubscriptionRequest("/api/admin/gift-card-giveaway", "PUT", {
            enabled: document.getElementById("adminGiveawayOn").checked,
            card_amount: document.getElementById("adminGiveawayAmount").value,
            min_spend: document.getElementById("adminGiveawayMinSpend").value,
            max_cards: Number(document.getElementById("adminGiveawayMax").value),
            message: document.getElementById("adminGiveawayMessage").value
        });

        renderAdminGiveaway(saved);
        document.getElementById("adminGiveawayMessageNote").textContent = "Saved!";

    } catch (err) {
        showAdminError(err.message);
    } finally {
        button.disabled = false;
    }

}

async function saveAdminGiftSettings() {

    clearAdminError();

    const button = document.getElementById("adminGiftSettingsSave");
    const message = document.getElementById("adminGiftSettingsMessage");
    const value = id => document.getElementById(id).value;

    button.disabled = true;

    try {

        await sendSubscriptionRequest("/api/admin/gift-card-settings", "PUT", {
            min_amount: value("adminGiftMin"),
            max_amount: value("adminGiftMax"),
            promo_enabled: document.getElementById("adminGiftPromoOn").checked,
            promo_threshold: value("adminGiftPromoThreshold"),
            promo_bonus: value("adminGiftPromoBonus")
        });

        if (message) message.textContent = "Saved!";

    } catch (err) {
        showAdminError(err.message);
    } finally {
        button.disabled = false;
    }

}

function giftCardDateText(value) {
    return value ? new Date(value).toLocaleDateString("en-US", { timeZone: "America/Los_Angeles", month: "short", day: "numeric", year: "numeric" }) : "";
}

function giftCardSendText(card) {

    if (card.sent_at) {
        return `Emailed ${giftCardDateText(card.sent_at)}`;
    }

    if (card.status !== "active") {
        return "Not sent (card is off)";
    }

    if (card.send_on && String(card.send_on) >= "2099-01-01") {
        return "Not emailed (you're giving the code yourself)";
    }

    if (card.send_on) {
        const [y, m, d] = String(card.send_on).split("-").map(Number);
        return `Scheduled: ${new Date(y, m - 1, d).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })} (about 8am)`;
    }

    return "Sending…";

}

const GIFT_HISTORY_LABELS = {
    purchase: "Bought",
    bonus: "Bonus / giveaway",
    redeem: "Used on an order",
    restore: "Put back (payment didn't go through)",
    refund: "Refund put back on card",
    cashout: "Cashed out",
    adjust: "Made by hand / adjusted"
};

function renderAdminGiftCards() {

    const list = document.getElementById("adminGiftCardsList");
    const summary = document.getElementById("adminGiftSummary");

    if (!list) {
        return;
    }

    const cents = value => Math.round(Number(value || 0) * 100);
    const purchased = adminGiftCards.filter(c => !c.source || c.source === "purchase");
    const givenAway = adminGiftCards.length - purchased.length;
    const sold = purchased.reduce((sum, c) => sum + cents(c.amount_paid), 0);
    const outstanding = adminGiftCards.filter(c => c.status === "active").reduce((sum, c) => sum + cents(c.balance), 0);

    if (summary) {
        summary.innerHTML = adminGiftCards.length
            ? `<strong>${purchased.length}</strong> gift card${purchased.length === 1 ? "" : "s"} sold for <strong>${money(sold / 100)}</strong>${givenAway ? `, plus <strong>${givenAway}</strong> free card${givenAway === 1 ? "" : "s"} (giveaway or made by hand)` : ""}. Still unspent on active cards: <strong>${money(outstanding / 100)}</strong>.`
            : "";
    }

    const searchInput = document.getElementById("adminGiftSearch");
    const query = searchInput ? searchInput.value.trim().toLowerCase() : "";
    const queryCode = query.toUpperCase().replace(/[^A-Z0-9]/g, "");

    const shown = adminGiftCards.filter(card => {
        if (!query) return true;
        const text = [card.buyer_name, card.buyer_email, card.recipient_name, card.recipient_email].join(" ").toLowerCase();
        return text.includes(query) || (queryCode.length >= 3 && String(card.code).replace(/-/g, "").includes(queryCode));
    });

    list.innerHTML = "";

    if (adminGiftCards.length === 0) {
        list.innerHTML = `<p class="checkout-note">No gift cards sold yet.</p>`;
        return;
    }

    if (shown.length === 0) {
        list.innerHTML = `<p class="checkout-note">No gift cards match that search.</p>`;
        return;
    }

    shown.forEach(card => {

        const box = document.createElement("div");
        box.className = "admin-gift-card-row";
        box.style.cssText = "border:1px solid #e0d9cc; background:#fff; padding:14px; margin-bottom:12px;";

        const balance = Number(card.balance);
        const canCashOut = balance > 0 && balance < 5;
        const isOff = card.status !== "active";

        box.innerHTML = `
            <h4 class="admin-discount-code">${escapeHtml(card.code)}${isOff ? " · OFF" : ""}</h4>
            <p class="checkout-note">
                Balance <strong>${money(balance)}</strong> of ${money(Number(card.initial_balance))}
                ${card.source === "giveaway"
                    ? "(free giveaway card)"
                    : card.source === "manual" ? "(made by hand, free)" : `(paid ${money(Number(card.amount_paid))}${Number(card.bonus_amount) > 0 ? ` + ${money(Number(card.bonus_amount))} bonus` : ""})`}
            </p>
            <p class="input-help">
                ${card.source === "giveaway"
                    ? `Given ${escapeHtml(giftCardDateText(card.created_at))} to ${escapeHtml(card.buyer_name || "")} (${escapeHtml(card.buyer_email || "")}) for a $50+ order`
                    : card.source === "manual"
                        ? `Made ${escapeHtml(giftCardDateText(card.created_at))} · from ${escapeHtml(card.buyer_name || "")}`
                        : `Bought ${escapeHtml(giftCardDateText(card.created_at))} by ${escapeHtml(card.buyer_name || "")} (${escapeHtml(card.buyer_email || "")})`}<br>
                ${card.send_to === "recipient"
                    ? `For ${escapeHtml(card.recipient_name || "")} (${escapeHtml(card.recipient_email || "")})`
                    : "For themselves"} · ${escapeHtml(giftCardSendText(card))}
                ${card.message ? `<br>Message: "${escapeHtml(card.message)}"` : ""}
            </p>
            <div style="display:flex; flex-wrap:wrap; gap:8px;">
                <button type="button" class="admin-order-save" data-gc-resend>${card.sent_at ? "Resend email" : "Send now"}</button>
                <button type="button" class="admin-order-save" data-gc-history>History</button>
                ${canCashOut ? `<button type="button" class="admin-order-save" data-gc-cashout>Cash out ${money(balance)}</button>` : ""}
                <button type="button" class="remove-item" data-gc-status>${isOff ? "Turn back on" : "Turn off (lost or stolen)"}</button>
                ${card.receiptUrl && /^https:\/\//.test(card.receiptUrl)
                    ? `<a class="admin-order-save" style="text-decoration:none;" href="${escapeHtml(card.receiptUrl)}" target="_blank" rel="noopener">Receipt</a>`
                    : ""}
            </div>
            <div class="input-help hidden" data-gc-history-box style="margin-top:10px;"></div>
        `;

        box.querySelector("[data-gc-resend]").addEventListener("click", async event => {

            const current = card.send_to === "recipient" ? card.recipient_email : card.buyer_email;
            const answer = prompt(`Email the gift card to this address? Change it if it was typed wrong.`, current || "");

            if (answer === null) {
                return;
            }

            const button = event.currentTarget;
            button.disabled = true;
            clearAdminError();

            try {
                const result = await sendSubscriptionRequest(`/api/admin/gift-cards/${card.id}/resend`, "POST", {
                    email: answer.trim() && answer.trim().toLowerCase() !== String(current || "").toLowerCase() ? answer.trim() : ""
                });
                alert(`Sent to ${result.sentTo || answer.trim()}.`);
                await loadAdminGiftCards();
            } catch (err) {
                showAdminError(err.message);
                button.disabled = false;
            }

        });

        box.querySelector("[data-gc-history]").addEventListener("click", async () => {

            const historyBox = box.querySelector("[data-gc-history-box]");

            if (!historyBox.classList.contains("hidden")) {
                historyBox.classList.add("hidden");
                return;
            }

            historyBox.textContent = "Loading…";
            historyBox.classList.remove("hidden");

            try {
                const rows = await sendSubscriptionRequest(`/api/admin/gift-cards/${card.id}/history`, "GET");
                historyBox.innerHTML = rows.length
                    ? rows.map(row => `
                        <div>${escapeHtml(giftCardDateText(row.created_at))} · ${escapeHtml(GIFT_HISTORY_LABELS[row.kind] || row.kind)}:
                        <strong>${Number(row.amount) < 0 ? "-" : "+"}${money(Math.abs(Number(row.amount)))}</strong>
                        → balance ${money(Number(row.balance_after))}${row.note ? ` <span style="opacity:.75;">(${escapeHtml(row.note)})</span>` : ""}</div>`).join("")
                    : "No history yet.";
            } catch (err) {
                historyBox.textContent = err.message;
            }

        });

        const cashOutButton = box.querySelector("[data-gc-cashout]");

        if (cashOutButton) {
            cashOutButton.addEventListener("click", async () => {

                if (!confirm(`Pay ${money(balance)} to the customer yourself (cash, Venmo, PayPal...), then tap OK to set this gift card to $0.00.`)) {
                    return;
                }

                cashOutButton.disabled = true;
                clearAdminError();

                try {
                    await sendSubscriptionRequest(`/api/admin/gift-cards/${card.id}/cashout`, "POST", {});
                    await loadAdminGiftCards();
                } catch (err) {
                    showAdminError(err.message);
                    cashOutButton.disabled = false;
                }

            });
        }

        box.querySelector("[data-gc-status]").addEventListener("click", async event => {

            const turningOff = !isOff;

            if (turningOff && !confirm("Turn this gift card off? Nobody will be able to use it until you turn it back on. Use this if it was lost or stolen.")) {
                return;
            }

            const button = event.currentTarget;
            button.disabled = true;
            clearAdminError();

            try {
                await sendSubscriptionRequest(`/api/admin/gift-cards/${card.id}/status`, "POST", { status: turningOff ? "disabled" : "active" });
                await loadAdminGiftCards();
            } catch (err) {
                showAdminError(err.message);
                button.disabled = false;
            }

        });

        list.appendChild(box);

    });

}


/* =========================================
   EMAIL SIGNUP BOX (footer, update 35)
========================================= */

function setupNewsletterSignup() {

    const form = document.getElementById("newsletterForm");

    if (!form || form.dataset.ready) {
        return;
    }

    form.dataset.ready = "1";

    form.addEventListener("submit", async event => {

        event.preventDefault();

        const message = document.getElementById("newsletterMessage");
        const button = document.getElementById("newsletterButton");
        const email = document.getElementById("newsletterEmail").value.trim();

        message.classList.remove("footer-signup-error");

        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
            message.textContent = "Please type a valid email address.";
            message.classList.add("footer-signup-error");
            return;
        }

        button.disabled = true;
        message.textContent = "Signing you up…";

        try {

            const response = await fetch("/api/newsletter", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    email,
                    name: document.getElementById("newsletterName").value.trim(),
                    website: document.getElementById("newsletterWebsite").value
                })
            });

            const data = await response.json().catch(() => ({}));

            if (!response.ok) {
                throw new Error(data.error || "Something went wrong. Please try again.");
            }

            form.reset();
            message.textContent = "You're on the list! Thank you. 💚";

        } catch (err) {
            message.textContent = err.message;
            message.classList.add("footer-signup-error");
        } finally {
            button.disabled = false;
        }

    });

}


/* =========================================
   MANAGE SHOP > CUSTOMERS (update 35)
========================================= */

let adminCustomers = [];

async function loadAdminCustomers() {

    const list = document.getElementById("adminCustomersList");
    if (list) list.innerHTML = `<p class="checkout-note">Loading…</p>`;

    const people = await sendSubscriptionRequest("/api/admin/customers", "GET");
    adminCustomers = Array.isArray(people) ? people : [];
    renderAdminCustomers();

}

function customerDate(value) {
    return value ? new Date(value).toLocaleDateString("en-US", { timeZone: "America/Los_Angeles", month: "short", day: "numeric", year: "numeric" }) : "";
}

function renderAdminCustomers() {

    const list = document.getElementById("adminCustomersList");
    const summary = document.getElementById("adminCustomersSummary");

    if (!list) {
        return;
    }

    const wants = adminCustomers.filter(p => p.wantsEmails).length;
    const accounts = adminCustomers.filter(p => p.hasAccount).length;

    if (summary) {
        summary.innerHTML = `<strong>${adminCustomers.length}</strong> people: <strong>${accounts}</strong> with accounts, <strong>${adminCustomers.length - accounts}</strong> from the email signup box. <strong>${wants}</strong> want emails.`;
    }

    const query = (document.getElementById("adminCustomersSearch")?.value || "").trim().toLowerCase();
    const onlyWants = Boolean(document.getElementById("adminCustomersOnlyEmails")?.checked);

    const shown = adminCustomers.filter(p => {
        if (onlyWants && !p.wantsEmails) return false;
        if (!query) return true;
        return `${p.firstName} ${p.lastName} ${p.email}`.toLowerCase().includes(query);
    });

    if (adminCustomers.length === 0) {
        list.innerHTML = `<p class="checkout-note">No customers yet.</p>`;
        return;
    }

    if (shown.length === 0) {
        list.innerHTML = `<p class="checkout-note">No customers match.</p>`;
        return;
    }

    list.innerHTML = shown.map(p => {
        const name = [p.firstName, p.lastName].filter(Boolean).join(" ");
        return `
            <div class="admin-customer-row">
                <div><strong>${escapeHtml(name || "(no name)")}</strong> · ${escapeHtml(p.email)}</div>
                <div class="input-help">
                    ${p.hasAccount ? `Account since ${escapeHtml(customerDate(p.joined))}${p.emailConfirmed ? "" : " (email not confirmed yet)"}` : `Email signup ${escapeHtml(customerDate(p.joined))} (no account)`}
                    · Wants emails: <strong>${p.wantsEmails ? "YES" : "no"}</strong>
                    · ${p.orders} order${p.orders === 1 ? "" : "s"}${p.orders ? `, ${money(Number(p.spent))} spent, last ${escapeHtml(customerDate(p.lastOrder))}` : ""}
                </div>
            </div>`;
    }).join("");

}

// A CSV Mailchimp can import: only people who asked for emails.
function downloadMailchimpList() {

    const rows = adminCustomers.filter(p => p.wantsEmails);

    if (rows.length === 0) {
        showAdminError("Nobody on the list wants emails yet.");
        return;
    }

    const cell = value => {
        let text = String(value || "");
        // Stop spreadsheet programs from treating a value as a formula.
        if (/^[=+\-@]/.test(text)) text = "'" + text;
        return `"${text.replace(/"/g, '""')}"`;
    };

    const csv = ["Email Address,First Name,Last Name"]
        .concat(rows.map(p => [p.email, p.firstName, p.lastName].map(cell).join(",")))
        .join("\r\n");

    const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = `corner-barr-email-list-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    setTimeout(() => {
        URL.revokeObjectURL(link.href);
        link.remove();
    }, 1000);

}


/* =========================================
   SUBSCRIPTIONS PHASE 3: SEE AND CANCEL (update 35)
========================================= */

const SUBSCRIPTION_STATUS_TEXT = {
    active: "Active",
    paused: "Paused",
    payment_failed: "Payment problem: PayPal couldn't charge your card",
    cancelled: "Cancelled",
    expired: "Ended"
};

function subscriptionDateText(ymdOrIso) {
    if (!ymdOrIso) return "";
    const text = String(ymdOrIso);
    if (/^\d{4}-\d{2}-\d{2}$/.test(text)) {
        const [y, m, d] = text.split("-").map(Number);
        return new Date(y, m - 1, d).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" });
    }
    return new Date(text).toLocaleDateString("en-US", { timeZone: "America/Los_Angeles", month: "long", day: "numeric", year: "numeric" });
}

function subscriptionCardHtml(sub, { owner } = {}) {

    const every = Number(sub.interval_months) === 1 ? "every month" : `every ${sub.interval_months} months`;
    const canCancel = sub.status === "active" || sub.status === "payment_failed" || sub.status === "paused";

    return `
        <div class="order-card subscription-card" data-sub-id="${escapeHtml(sub.id)}">
            <div class="order-card-top">
                <strong>${escapeHtml(sub.plan_name)}${sub.option_label ? ` (${escapeHtml(sub.option_label)})` : ""}</strong>
            </div>
            ${owner ? `<div class="order-card-shipping">${escapeHtml(sub.customer_name || "")} · ${escapeHtml(sub.customer_email || "")}</div>` : ""}
            <div class="order-card-shipping">${money(Number(sub.charge_amount))} ${every} · <strong>${escapeHtml(SUBSCRIPTION_STATUS_TEXT[sub.status] || sub.status)}</strong></div>
            ${sub.next_charge_date ? `<div class="order-card-shipping">Next charge: ${escapeHtml(subscriptionDateText(sub.next_charge_date))}</div>` : ""}
            ${sub.status === "cancelled" && sub.cancelled_at ? `<div class="order-card-shipping">Cancelled ${escapeHtml(subscriptionDateText(sub.cancelled_at))}</div>` : ""}
            ${owner ? `<div class="order-card-shipping">Boxes paid so far: ${Number(sub.boxes_paid || 0)} · Since ${escapeHtml(subscriptionDateText(sub.activated_at || sub.created_at))}</div>` : ""}
            <div class="order-card-shipping">Ships to: ${escapeHtml(sub.ship_to || "")}</div>
            ${canCancel ? `<button type="button" class="remove-item" data-cancel-sub>Cancel subscription</button>` : ""}
        </div>`;

}

async function loadMySubscriptions() {

    const block = document.getElementById("mySubscriptionsBlock");
    const list = document.getElementById("mySubscriptionsList");

    if (!currentSession || !block || !list) {
        return;
    }

    try {

        const response = await fetch("/api/subscriptions/mine", { headers: authHeaders() });
        const subs = await response.json();

        if (!response.ok) {
            throw new Error(subs.error || "Could not load your subscriptions.");
        }

        // Only show this section to people who have subscribed.
        if (!Array.isArray(subs) || subs.length === 0) {
            block.classList.add("hidden");
            list.innerHTML = "";
            return;
        }

        block.classList.remove("hidden");
        list.innerHTML = subs.map(sub => subscriptionCardHtml(sub)).join("");
        wireSubscriptionCancelButtons(list, false);

    } catch (err) {
        console.error(err);
        block.classList.remove("hidden");
        list.innerHTML = `<p class="checkout-note">Could not load your subscriptions right now.</p>`;
    }

}

async function loadAdminSubscribers() {

    const list = document.getElementById("adminSubscribersList");

    if (!list) {
        return;
    }

    const subs = await sendSubscriptionRequest("/api/admin/subscriptions", "GET");

    if (!Array.isArray(subs) || subs.length === 0) {
        list.innerHTML = `<p class="checkout-note">No subscribers yet.</p>`;
        return;
    }

    const active = subs.filter(s => s.status === "active").length;
    list.innerHTML = `<p class="checkout-note"><strong>${active}</strong> active subscriber${active === 1 ? "" : "s"}.</p>`
        + subs.map(sub => subscriptionCardHtml(sub, { owner: true })).join("");
    wireSubscriptionCancelButtons(list, true);

}

function wireSubscriptionCancelButtons(list, owner) {

    list.querySelectorAll("[data-cancel-sub]").forEach(button => {

        button.addEventListener("click", async () => {

            const card = button.closest("[data-sub-id]");
            const id = card ? card.dataset.subId : "";

            const question = owner
                ? "Cancel this customer's subscription? PayPal will stop charging them. Boxes they already paid for still need to ship. This can't be undone."
                : "Cancel your subscription? You won't be charged again. Any box you've already paid for will still ship. This can't be undone.";

            if (!id || !confirm(question)) {
                return;
            }

            button.disabled = true;
            button.textContent = "Cancelling…";

            try {

                const response = await fetch(owner ? `/api/admin/subscriptions/${encodeURIComponent(id)}/cancel` : `/api/subscriptions/${encodeURIComponent(id)}/cancel`, {
                    method: "POST",
                    headers: { "Content-Type": "application/json", ...authHeaders() }
                });

                const data = await response.json().catch(() => ({}));

                if (!response.ok) {
                    throw new Error(data.error || "Could not cancel. Please try again.");
                }

                if (owner) {
                    await loadAdminSubscribers();
                } else {
                    await loadMySubscriptions();
                }

            } catch (err) {
                alert(err.message);
                button.disabled = false;
                button.textContent = "Cancel subscription";
            }

        });

    });

}
