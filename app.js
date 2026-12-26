const DATA_URL = "data/cards.json";
const WISHLIST_URL = "data/wishlist.json"
let wishlistData = [];
let collectionData = null;
let currentView = "matrix";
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
    return Array.isArray(collectionData.matrix)
        ? collectionData.matrix
        : [];
}
function getQuantity(card) {
    return Number(card.quantity || 0);
}
async function loadCollection() {
    try {
        console.time("Collection fetch");
        const response = await fetch(DATA_URL, {
            cache: "default"
        });
        console.timeEnd("Collection fetch");
        if (!response.ok) {
            throw new Error(
                `Unable to load cards.json (${response.status})`
            );
        }
        console.time("JSON parsing");
        collectionData = await response.json();
        console.timeEnd("JSON parsing");
        if (!Array.isArray(collectionData.cards)) {
            throw new Error("The JSON file does not contain a cards array.");
        }
        console.time("Website initialization");
        initializeWebsite();
        console.timeEnd("Website initialization");
        elements.dataStatus.textContent = "Collection loaded";
    } catch (error) {
        console.error(error);
        elements.dataStatus.textContent = "Loading failed";
        elements.errorMessage.textContent =
            `Unable to load collection data: ${error.message}`;
        elements.errorMessage.classList.remove("hidden");
    }
}
function initializeWebsite() {
    renderStatistics();
    renderLastUpdated();
    populateFilters();
    setupNavigation();
    setupFilters();
    console.time("Render cards");
    renderCards();
    console.timeEnd("Render cards");
    // loadWishlist();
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
        .map(card => `
            <tr>
                <td>
                    <span class="matrix-name">
                        ${escapeHTML(card.name)}
                    </span>
                </td>
                <td>${escapeHTML(card.rarity)}</td>
                <td>${escapeHTML(card.card_set)}</td>
                <td>${escapeHTML(card.grade)}</td>
            </tr>
        `)
        .join("");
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
        console.log({
            tableWidth,
            topContainerWidth: topScroll.clientWidth,
            bottomContainerWidth: bottomScroll.clientWidth,
            bottomScrollWidth: bottomScroll.scrollWidth
        });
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
    elements.search.addEventListener("input", renderCards);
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
    const search = elements.search.value
        .trim()
        .toLowerCase();
    const grade = elements.grade.value;
    const rarity = elements.rarity.value;
    const cardSet = elements.set.value;
    let cards = getCards().filter(card => {
        const name = String(card.name || "").toLowerCase();
        const hash = String(card.hash_id || "").toLowerCase();
        const matchesSearch =
            !search ||
            name.includes(search) ||
            hash.includes(search);
        const matchesGrade =
            !grade || card.grade === grade;
        const matchesRarity =
            !rarity || card.rarity === rarity;
        const matchesSet =
            !cardSet || card.card_set === cardSet;
        return (
            matchesSearch &&
            matchesGrade &&
            matchesRarity &&
            matchesSet
        );
    });
    return sortCards(cards);
}
function sortCards(cards) {
    const sort = elements.sort.value;
    const gradeOrder = getGradeOrder();
    return [...cards].sort((a, b) => {
        switch (sort) {
            case "grade":
                return gradeOrder.indexOf(a.grade) -
                    gradeOrder.indexOf(b.grade);
            case "rarity":
                return String(a.rarity || "")
                    .localeCompare(String(b.rarity || ""));
            case "quantity":
                return getQuantity(b) - getQuantity(a);
            case "set":
                return String(a.card_set || "")
                    .localeCompare(String(b.card_set || ""));
            case "name":
            default:
                return String(a.name || "")
                    .localeCompare(String(b.name || ""));
        }
    });
}
function renderCards() {
    const cards = getFilteredCards();
    elements.browserCount.textContent =
        `${formatNumber(cards.length)} cards`;
    elements.activeFilters.textContent =
        getActiveFilterDescription();
    elements.emptyState.classList.toggle(
        "hidden",
        cards.length > 0
    );
    elements.cardGrid.innerHTML = cards
        .map(renderCard)
        .join("");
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
function renderCard(card) {
    const name = escapeHTML(card.name);
    const cardSet = escapeHTML(card.card_set);
    const grade = escapeHTML(card.grade);
    const rarity = escapeHTML(card.rarity);
    const hash = escapeHTML(card.hash_id);
    const quantity = formatNumber(card.quantity);
    const image = `
        <span class="artwork-placeholder">
            Artwork disabled for testing
        </span>
        `;
    /*const image = card.image
        ? `
            <img
                src="${escapeHTML(card.image)}"
                alt="${name}"
                loading="lazy"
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
    */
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
                <div class="card-hash">
                    <code title="${hash}">
                        ${hash || "No hash ID"}
                    </code>
                    <button
                        class="copy-button"
                        data-hash="${hash}"
                        ${hash ? "" : "disabled"}
                    >
                        Copy ID
                    </button>
                </div>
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
console.time("Script execution");
loadCollection();
console.timeEnd("Script execution");
