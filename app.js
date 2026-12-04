const PAGE_SIZE = 25;

const source = window.LIBRARY_DATA || null;
const books = ((source && source.books) || []).map(normalizeBook);
const categories = (source && source.categories) || [];
const collator = new Intl.Collator("ar", { sensitivity: "base" });

const elements = {
  booksTableBody: document.getElementById("booksTableBody"),
  booksEmptyState: document.getElementById("booksEmptyState"),
  bookSearchInput: document.getElementById("bookSearchInput"),
  totalBooksStat: document.getElementById("totalBooksStat"),
  availableBooksStat: document.getElementById("availableBooksStat"),
  categoriesStat: document.getElementById("categoriesStat"),
  dbStatus: document.getElementById("dbStatus"),
  exportedAt: document.getElementById("exportedAt"),
  booksPager: document.getElementById("booksPager"),
  booksPageInfo: document.getElementById("booksPageInfo"),
  loadError: document.getElementById("loadError"),
};

const ui = {
  page: 1,
  pageSize: PAGE_SIZE,
  total: 0,
  pages: 1,
  items: [],
};

let indexCache = null;
let searchTimer = null;

init();

function init() {
  bindEvents();

  if (!source) {
    elements.dbStatus.textContent = "تعذر تحميل البيانات";
    elements.dbStatus.classList.add("offline");
    elements.loadError.textContent =
      "ملف البيانات data.js غير موجود. تأكد من رفعه بجانب index.html.";
    elements.loadError.classList.remove("hidden");
    return;
  }

  elements.dbStatus.textContent = "عرض فقط";
  if (source.exported_at) {
    elements.exportedAt.textContent = `آخر تحديث للبيانات: ${formatDate(source.exported_at)}`;
  }

  elements.totalBooksStat.textContent = String(books.length);
  elements.availableBooksStat.textContent = String(
    books.reduce((sum, book) => sum + book.available, 0)
  );
  elements.categoriesStat.textContent = String(categories.length);

  renderBooks();
}

function bindEvents() {
  elements.bookSearchInput.addEventListener("input", () => {
    window.clearTimeout(searchTimer);
    searchTimer = window.setTimeout(() => {
      ui.page = 1;
      renderBooks();
    }, 200);
  });

  elements.booksPager.addEventListener("click", (event) => {
    const button = event.target.closest("[data-page-action]");
    if (!button || button.disabled) {
      return;
    }

    if (button.dataset.pageAction === "prev" && ui.page > 1) {
      ui.page -= 1;
    } else if (button.dataset.pageAction === "next" && ui.page < ui.pages) {
      ui.page += 1;
    } else {
      return;
    }
    renderBooks();
  });
}

function normalizeBook(book) {
  return {
    id: Number(book.id) || 0,
    code: text(book.code),
    title: text(book.title),
    author: text(book.author),
    category: text(book.category || book.category_id),
    publisher: text(book.publisher),
    notes: text(book.notes),
    copies: Number(book.copies) || 0,
    available: Math.max(0, Number(book.available) || 0),
  };
}

function getIndex() {
  if (!indexCache) {
    const sorted = [...books].sort(
      (a, b) =>
        collator.compare(a.title || "", b.title || "") ||
        Number(a.id) - Number(b.id)
    );
    indexCache = sorted.map((book) => ({
      book,
      haystack: searchText(
        [book.title, book.author, book.code, book.publisher, book.notes, book.category].join(" ")
      ),
    }));
  }
  return indexCache;
}

function renderBooks() {
  const query = searchText(elements.bookSearchInput.value).trim();
  let entries = getIndex();

  if (query) {
    entries = entries.filter((entry) => entry.haystack.includes(query));
  }

  ui.total = entries.length;
  ui.pages = Math.max(1, Math.ceil(ui.total / ui.pageSize));
  ui.page = Math.min(Math.max(1, ui.page), ui.pages);

  const start = (ui.page - 1) * ui.pageSize;
  ui.items = entries.slice(start, start + ui.pageSize).map((entry) => entry.book);

  elements.booksTableBody.innerHTML = ui.items
    .map(
      (book) => `
        <tr>
          <td>${escapeHTML(book.code || "-")}</td>
          <td>
            <strong>${escapeHTML(book.title || "-")}</strong>
            ${book.notes ? `<div class="muted-text">${escapeHTML(book.notes)}</div>` : ""}
          </td>
          <td>${escapeHTML(book.author || "-")}</td>
          <td>${escapeHTML(book.category || "-")}</td>
          <td>${book.copies}</td>
          <td>${book.available}</td>
        </tr>
      `
    )
    .join("");

  elements.booksEmptyState.classList.toggle("hidden", ui.items.length > 0);
  elements.booksPageInfo.textContent = ui.total
    ? `صفحة ${ui.page} من ${ui.pages} • ${ui.total} نتيجة`
    : "لا توجد نتائج";

  elements.booksPager.querySelector('[data-page-action="prev"]').disabled = ui.page <= 1;
  elements.booksPager.querySelector('[data-page-action="next"]').disabled = ui.page >= ui.pages;
}

function formatDate(value) {
  return String(value).replace("T", " ").slice(0, 16);
}

function text(value) {
  return String(value || "").trim();
}

function searchText(value) {
  return String(value || "").toLocaleLowerCase();
}

function escapeHTML(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}
