const DATA_URL = "data/cards.json";
const WISHLIST_URL = "data/wishlist.json"
let wishlistData = [];
let collectionData = null;
let currentView = "browser";
const BATCH_SIZE = 48;
let visibleCards = [];
let cardStacks = [];
let renderedCount = 0;
const collator = new Intl.Collator();
const elements = {
    dataStatus: document.getElementById("data-status"),
    lastUpdated: document.getElementById("last-updated"),
    statTotal: document.getElementById("stat-total"),
    statNames: document.getElementById("stat-names"),
    statRarities: document.getElementById("stat-rarities"),
    statSets: document.getElementById("stat-sets"),
    matrixHead: document.getElementById("matrix-head"),
    matrixBody: document.getElementById("matrix-body"),
    matrixCount: document.getElementById("matrix-count"),
    search: document.getElementById("search-input"),
    grade: document.getElementById("grade-filter"),
    rarity: document.getElementById("rarity-filter"),
    set: document.getElementById("set-filter"),
    sort: document.getElementById("sort-select"),
    cardGrid: document.getElementById("card-grid"),
    browserCount: document.getElementById("browser-count"),
    activeFilters: document.getElementById("active-filters"),
    emptyState: document.getElementById("empty-state"),
    errorMessage: document.getElementById("error-message"),
    matrixView: document.getElementById("matrix-view"),
    browserView: document.getElementById("browser-view"),
    wishlistView: document.getElementById("wishlist-view"),
    wishlistBody: document.getElementById("wishlist-body"),
    wishlistCount: document.getElementById("wishlist-count"),
    wishlistEmpty: document.getElementById("wishlist-empty")
};

function escapeHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, character => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#039;"
    })[character]);
}

function formatNumber(value) {
    return Number(value || 0).toLocaleString("en-US");
}
function getGradeOrder() {
    return collectionData.grade_order || [];
}
function getCards() {
    return Array.isArray(collectionData.cards)
        ? collectionData.cards
        : [];
}
function getMatrix() {
    const rows = new Map();
    getCards().forEach(card => {
        const { name, rarity, card_set } = card;
        const key = JSON.stringify([name, rarity, card_set]);
        if (!rows.has(key)) {
            rows.set(key, { name, rarity, card_set, Total: 0 });
        }
        const row = rows.get(key);
        row[card.grade] = (row[card.grade] || 0) + getQuantity(card);
        row.Total += getQuantity(card);
    });
    return [...rows.values()].sort((a, b) =>
        collator.compare(b.rarity || "", a.rarity || "") ||
        collator.compare(a.name || "", b.name || ""));
}
function getQuantity(card) {
    return Number(card.quantity || 0);
}
async function loadCollection() {
    try {
        const response = await fetch(DATA_URL, {
            cache: "default"
        });
        if (!response.ok) {
            throw new Error(
                `Unable to load cards.json (${response.status})`
            );
        }
        collectionData = await response.json();
        if (!Array.isArray(collectionData.cards)) {
            throw new Error("The JSON file does not contain a cards array.");
        }
        prepareCards();
        initializeWebsite();
        elements.dataStatus.textContent = "Collection loaded";
    } catch (error) {
        console.error(error);
        elements.dataStatus.textContent = "Loading failed";
        elements.errorMessage.textContent =
            `Unable to load collection data: ${error.message}`;
        elements.errorMessage.classList.remove("hidden");
    }
}
function prepareCards() {
    const ranks = new Map(getGradeOrder().map((grade, i) => [grade, i]));
    const stacks = new Map();
    getCards().forEach(card => {
        const key = JSON.stringify([card.name, card.card_set,
            card.card_number, card.rarity, card.grade]);
        let stack = stacks.get(key);
        if (!stack) {
            stack = {
                ...card,
                quantity: 0,
                hashes: [],
                gradeRank: ranks.get(card.grade) ?? -1
            };
            stacks.set(key, stack);
        }
        stack.quantity += getQuantity(card);
        if (card.hash_id) {
            stack.hashes.push({
                id: String(card.hash_id),
                marketable: card.marketable
            });
        }
    });
    cardStacks = [...stacks.values()];
    cardStacks.forEach(stack => {
        stack.searchText =
            `${stack.name || ""}\n${stack.hashes.map(h => h.id).join("\n")}`.toLowerCase();
    });
}
function initializeWebsite() {
    renderStatistics();
    renderLastUpdated();
    populateFilters();
    setupNavigation();
    setupFilters();
    renderCards();
    loadWishlist();
    switchView("browser")
}
function renderStatistics() {
    const summary = collectionData.summary || {};
    elements.statTotal.textContent =
        formatNumber(summary.total_cards);
    elements.statNames.textContent =
        formatNumber(summary.unique_names);
    elements.statRarities.textContent =
        formatNumber(summary.unique_rarities);
    elements.statSets.textContent =
        formatNumber(summary.unique_sets);
}
function renderLastUpdated() {
    const updated = collectionData.updated_at;
    if (!updated) {
        elements.lastUpdated.textContent = "Unknown";
        return;
    }
    const date = new Date(updated);
    elements.lastUpdated.textContent =
        Number.isNaN(date.getTime())
            ? updated
            : date.toLocaleString();
}
async function loadWishlist() {
    try {
        const response = await fetch(WISHLIST_URL, {
            cache: "default"
        });
        if (!response.ok) {
            throw new Error(
                `Unable to load wishlist.json (${response.status})`
            );
        }
        const data = await response.json();
        if (!Array.isArray(data)) {
            throw new Error("Wishlist must contain a JSON array.");
        }
        wishlistData = data;
        renderWishlist();
    } catch (error) {
        console.error("Wishlist loading error:", error);

        elements.wishlistBody.innerHTML = "";
        elements.wishlistCount.textContent = "Unavailable";
        elements.wishlistEmpty.classList.remove("hidden");
        elements.wishlistEmpty.querySelector("p").textContent =
            "Unable to load wishlist.json. Check that the file exists and contains valid JSON.";
    }
}
function renderWishlist() {
    elements.wishlistCount.textContent =
        `${formatNumber(wishlistData.length)} cards`;
    elements.wishlistEmpty.classList.toggle(
        "hidden",
        wishlistData.length > 0
    );
    elements.wishlistBody.innerHTML = wishlistData
        .map(renderWishlistCard)
        .join("");
}
function findImage(wanted) {
    if (wanted.image) {
        return wanted.image.startsWith("http")
            ? wanted.image
            : `https://community.steamstatic.com/economy/image/${wanted.image}/512fx512f`;
    }
    const key = value => String(value || "").trim().toLowerCase();
    const sameName = getCards().filter(
        card => card.image && key(card.name) === key(wanted.name));
    const sameSet = sameName.find(
        card => key(card.card_set) === key(wanted.card_set));
    return (sameSet || sameName[0])?.image;
}
function renderWishlistCard(wanted) {
    const name = escapeHTML(wanted.name);
    const grade = String(wanted.grade ?? "").trim();
    const src = findImage(wanted);
    const colors = grade.toUpperCase() === "10E"
        ? "background:#000; color:#fff"
        : "background:#fff; color:#000";
    const badge = grade
        ? `<span class="card-quantity" style="${colors}">${escapeHTML(grade)}</span>`
        : "";
    const image = src
        ? `<img src="${escapeHTML(src)}" alt="${name}" loading="lazy" decoding="async"
                onerror="this.style.display='none'; this.nextElementSibling.style.display='block';">
           <span class="artwork-placeholder" style="display:none">Artwork unavailable</span>`
        : `<span class="artwork-placeholder">Artwork unavailable</span>`;
    return `
        <article class="card-item">
            <div class="card-artwork">
                ${image}
                ${badge}
            </div>
            <div class="card-details">
                <h3 class="card-title">${name}</h3>
                <div class="card-tags wishlist-tags">
                    <span class ="card-tag"> ${escapeHTML(wanted.rarity)} </span>
                    <span class ="card-tag"> ${escapeHTML(wanted.card_set)} </span>
                </div>
            </div>
        </article>
    `;
}
function setupNavigation() {
    document.querySelectorAll(".nav-button").forEach(button => {
        button.addEventListener("click", () => {
            switchView(button.dataset.view);
        });
    });
}
function switchView(view) {
    currentView = view;
    elements.matrixView.classList.toggle("active", view === "matrix");
    elements.browserView.classList.toggle("active", view === "browser");
    elements.wishlistView.classList.toggle("active", view === "wishlist");
    document.querySelectorAll(".nav-button").forEach(button => {
        button.classList.toggle(
            "active",
            button.dataset.view === view
        );
    });
    if (view === "matrix" && !elements.matrixBody.dataset.rendered) {
        renderMatrix();
        elements.matrixBody.dataset.rendered = "true";
    }
    window.scrollTo({ top: 0, behavior: "smooth" });
}
function populateFilters() {
    const filters = collectionData.filters || {};
    const grades = filters.grades || getGradeOrder();
    const rarities = filters.rarities || [];
    const sets = filters.card_sets || [];
    populateSelect(elements.grade, grades, "All Grades");
    populateSelect(elements.rarity, rarities, "All Rarities");
    populateSelect(elements.set, sets, "All Sets");
}
function populateSelect(select, values, defaultLabel) {
    select.innerHTML =
        `<option value="">${escapeHTML(defaultLabel)}</option>`;
    values.forEach(value => {
        const option = document.createElement("option");
        option.value = value;
        option.textContent = value;
        select.appendChild(option);
    });
}
function setupMatrixScrolling() {
    const topScroll = document.getElementById("matrix-scroll-top");
    const topInner = document.getElementById("matrix-scroll-top-inner");
    const bottomScroll = document.querySelector(".table-container");
    const matrixTable = document.querySelector(".matrix-table");

    if (!topScroll || !topInner || !bottomScroll || !matrixTable) {
        console.error("Matrix scrolling elements not found.");
        return;
    }
    function updateScrollWidth() {
        const tableWidth = matrixTable.scrollWidth;
        topInner.style.width = `${tableWidth}px`;
    }
    updateScrollWidth();
    topScroll.onscroll = () => {
        bottomScroll.scrollLeft = topScroll.scrollLeft;
    };
    bottomScroll.onscroll = () => {
        topScroll.scrollLeft = bottomScroll.scrollLeft;
    };
    window.addEventListener("resize", updateScrollWidth);
}
function renderMatrix() {
    const matrix = getMatrix();
    const grades = getGradeOrder();
    elements.matrixCount.textContent =
        `${formatNumber(matrix.length)} entries`;
    const headers = [
        "<th>Card Name</th>",
        "<th>Rarity</th>",
        "<th>Card Set</th>",
        ...grades.map(grade =>
            `<th class="matrix-number">${escapeHTML(grade)}</th>`
        ),
        '<th class="matrix-number">Total</th>'
    ];
    elements.matrixHead.innerHTML =
        `<tr>${headers.join("")}</tr>`;
    elements.matrixBody.innerHTML = matrix.map(item => {
        const cells = grades.map(grade => {
            const quantity = Number(item[grade] || 0);
            return `
                <td class="matrix-number">
                    <button
                        class="matrix-cell ${quantity > 0 ? "has-quantity" : ""}"
                        data-name="${escapeHTML(item.name)}"
                        data-grade="${escapeHTML(grade)}"
                        ${quantity === 0 ? "disabled" : ""}
                        title="${quantity} available"
                    >
                        ${formatNumber(quantity)}
                    </button>
                </td>
            `;
        });
        return `
            <tr>
                <td>
                    <span class="matrix-name">
                        ${escapeHTML(item.name)}
                    </span>
                </td>
                <td>${escapeHTML(item.rarity)}</td>
                <td>${escapeHTML(item.card_set)}</td>
                ${cells.join("")}
                <td class="matrix-total">
                    ${formatNumber(item.Total)}
                </td>
            </tr>
        `;
    }).join("");
    setupMatrixScrolling();
}
elements.matrixBody.addEventListener("click", event => {
    const button = event.target.closest(".matrix-cell");
    if (!button || button.disabled) {
        return;
    }
    elements.search.value = button.dataset.name;
    elements.grade.value = button.dataset.grade;
    elements.rarity.value = "";
    elements.set.value = "";
    renderCards();
    switchView("browser");
});
function setupFilters() {
    let searchTimer;
    elements.search.addEventListener("input", () => {
        clearTimeout(searchTimer);
        searchTimer = setTimeout(renderCards, 150);
    });
    elements.grade.addEventListener("change", renderCards);
    elements.rarity.addEventListener("change", renderCards);
    elements.set.addEventListener("change", renderCards);
    elements.sort.addEventListener("change", renderCards);
    document.getElementById("reset-filters")
        .addEventListener("click", resetFilters);
}
function resetFilters() {
    elements.search.value = "";
    elements.grade.value = "";
    elements.rarity.value = "";
    elements.set.value = "";
    elements.sort.value = "name";
    renderCards();
}
function getFilteredCards() {
    const search = elements.search.value.trim().toLowerCase();
    const grade = elements.grade.value;
    const rarity = elements.rarity.value;
    const cardSet = elements.set.value;
    const cards = cardStacks.filter(card =>
        (!grade || card.grade === grade) &&
        (!rarity || card.rarity === rarity) &&
        (!cardSet || card.card_set === cardSet) &&
        (!search || card.searchText.includes(search))
    );
    return sortCards(cards);
}
const compareText = key => (a, b) =>
    collator.compare(a[key] || "", b[key] || "");
const SORTERS = {
    name: compareText("name"),
    rarity: compareText("rarity"),
    set: compareText("card_set"),
    grade: (a, b) => a.gradeRank - b.gradeRank,
    quantity: (a, b) => getQuantity(b) - getQuantity(a)
};
function sortCards(cards) {
    const primary = SORTERS[elements.sort.value] || SORTERS.name;
    return cards.sort((a, b) =>
        primary(a, b) || SORTERS.name(a, b) || SORTERS.grade(a, b));
}
function renderCards() {
    visibleCards = getFilteredCards();
    renderedCount = 0;
    const total = visibleCards.reduce((sum, c) => sum + c.quantity, 0);
    elements.browserCount.textContent =
        `${formatNumber(total)} cards · ` +
        `${formatNumber(visibleCards.length)} stacks`;
    elements.activeFilters.textContent =
        getActiveFilterDescription();
    elements.emptyState.classList.toggle(
        "hidden",
        visibleCards.length > 0
    );
    elements.cardGrid.innerHTML = "";
    renderNextBatch();
}
const sentinel = document.createElement("div");
sentinel.style.height = "1px";
elements.cardGrid.after(sentinel);
const batchObserver = new IntersectionObserver(
    entries => {
        if (entries.some(entry => entry.isIntersecting)) {
            renderNextBatch();
        }
    },
    { rootMargin: "600px" }
);
function renderNextBatch() {
    const batch = visibleCards.slice(renderedCount, renderedCount + BATCH_SIZE);
    elements.cardGrid.insertAdjacentHTML(
        "beforeend",
        batch.map(renderCard).join("")
    );
    renderedCount += batch.length;
    batchObserver.unobserve(sentinel);
    if (renderedCount < visibleCards.length) {
        batchObserver.observe(sentinel);
    }
}
function getActiveFilterDescription() {
    const filters = [];
    if (elements.search.value.trim()) {
        filters.push(`Search: ${elements.search.value.trim()}`);
    }
    if (elements.grade.value) {
        filters.push(`Grade: ${elements.grade.value}`);
    }
    if (elements.rarity.value) {
        filters.push(`Rarity: ${elements.rarity.value}`);
    }
    if (elements.set.value) {
        filters.push(`Set: ${elements.set.value}`);
    }
    return filters.length
        ? filters.join(" · ")
        : "Showing all cards";
}
function renderStatus(marketable) {
    if (typeof marketable !== "boolean") {
        return "";
    }
    return marketable
        ? `<span class="trade-status tradeable">Tradeable</span>`
        : `<span class="trade-status cooldown">On Cooldown</span>`;
}
function renderHashes(hashes) {
    const search = elements.search.value.trim().toLowerCase();
    const matches = hash => Boolean(search) && hash.toLowerCase().includes(search);
    const rows = [...hashes]
        .sort((a, b) => matches(b.id) - matches(a.id))
        .map(({ id, marketable }) => {
            const hash = escapeHTML(id);
            return `
                <div class="card-hash">
                    <code title="${hash}">${hash}</code>
                    ${renderStatus(marketable)}
                    <button class="copy-button" data-hash="${hash}">
                        Copy ID
                    </button>
                </div>
            `;
        });
    return rows.length
        ? `<div class="hash-list">${rows.join("")}</div>`
        : `<div class="card-hash"><code>No hash ID</code></div>`;
}
function renderCard(card) {
    const name = escapeHTML(card.name);
    const cardSet = escapeHTML(card.card_set);
    const grade = escapeHTML(card.grade);
    const rarity = escapeHTML(card.rarity);
    const quantity = formatNumber(card.quantity);
    const image = card.image
        ? `
            <img
                src="${escapeHTML(card.image)}"
                alt="${name}"
                loading="lazy"
                decoding="async"
                onerror="this.style.display='none'; this.nextElementSibling.style.display='block';"
            >
            <span class="artwork-placeholder" style="display:none">
                Artwork unavailable
            </span>
        `
        : `
            <span class="artwork-placeholder">
                Artwork unavailable
            </span>
        `;
    return `
        <article class="card-item">
            <div class="card-artwork">
                ${image}
                <span class="card-quantity">
                    x${quantity}
                </span>
            </div>
            <div class="card-details">
                <h3 class="card-title">
                    ${name}
                </h3>
                <p class="card-set">
                    ${cardSet}
                </p>
                <div class="card-tags">
                    <span class="card-tag">${grade}</span>
                    <span class="card-tag">${rarity}</span>
                    <span class="card-tag">#${escapeHTML(card.card_number)}</span>
                </div>
                ${renderHashes(card.hashes)}
            </div>
        </article>
    `;
}

elements.cardGrid.addEventListener("click", async event => {
    const button = event.target.closest(".copy-button");
    if (!button || button.disabled) {
        return;
    }
    const hash = button.dataset.hash;
    try {
        await navigator.clipboard.writeText(hash);
        const originalText = button.textContent;
        button.textContent = "Copied!";
        setTimeout(() => {
            button.textContent = originalText;
        }, 1200);
    } catch (error) {
        console.error("Clipboard error:", error);
        button.textContent = "Failed";
        setTimeout(() => {
            button.textContent = "Copy ID";
        }, 1200);
    }
});
loadCollection();