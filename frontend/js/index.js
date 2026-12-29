let currentPage = 1;
let currentSearch = '';
let currentCategory = '';
let allLoadedItems = [];
let mediaItemsCache = new Map();

function getCollectionsStore() {
  try {
    const raw = localStorage.getItem('flipplay_collections');
    if (raw) return JSON.parse(raw);
  } catch { /* ignore */ }
  const defaults = [
    { id: 'fav-1', name: 'Inspirasi Favorit', description: 'Karya visual dan cerita terbaik pilihan.', items: [] },
    { id: 'watch-2', name: 'Daftar Tonton & Baca', description: 'Disimpan untuk dinikmati nanti.', items: [] },
  ];
  localStorage.setItem('flipplay_collections', JSON.stringify(defaults));
  return defaults;
}

function saveCollectionsStore(cols) {
  localStorage.setItem('flipplay_collections', JSON.stringify(cols));
}

async function getMedia(page = 1, title = '') {
  const listEl = document.getElementById('media-list');
  const statusEl = document.getElementById('status-message');
  const statusTextEl = document.getElementById('status-text');
  const emptyEl = document.getElementById('empty-state');
  const paginationEl = document.getElementById('pagination');

  currentPage = page;
  currentSearch = title.trim();

  hideAlert('page-alert');
  if (emptyEl) emptyEl.classList.add('hidden');
  if (statusEl) statusEl.classList.remove('hidden');
  if (statusTextEl) statusTextEl.textContent = 'Memuat inspirasi dari server...';
  if (listEl) listEl.innerHTML = '';
  if (paginationEl) paginationEl.innerHTML = '';

  const params = new URLSearchParams({ page: String(page) });
  if (currentSearch) params.set('title', currentSearch);

  try {
    const result = await apiFetch(`/media?${params.toString()}`, { skipAuthRedirect: true });
    allLoadedItems = Array.isArray(result?.data) ? result.data : [];
    mediaItemsCache = new Map(allLoadedItems.map((item) => [item.id, item]));
    renderFilteredMedia();

    if (result?.meta) {
      renderPagination(result.meta);
    }
  } catch (error) {
    showAlert('page-alert', `Gagal memuat data media: ${error.message}`, 'error');
  } finally {
    if (statusEl) statusEl.classList.add('hidden');
  }
}

function renderFilteredMedia() {
  const listEl = document.getElementById('media-list');
  const emptyEl = document.getElementById('empty-state');
  const items = currentCategory
    ? allLoadedItems.filter((m) => (m.category || '').toLowerCase() === currentCategory.toLowerCase())
    : allLoadedItems;

  if (!listEl) return;
  if (items.length === 0) {
    listEl.innerHTML = '';
    if (emptyEl) emptyEl.classList.remove('hidden');
    return;
  }

  if (emptyEl) emptyEl.classList.add('hidden');
  listEl.innerHTML = items.map(renderPinCard).join('');

  listEl.querySelectorAll('.pin-card').forEach((card) => {
    card.addEventListener('click', (event) => {
      if (event.target.closest('.pin-save-btn')) return;
      const id = Number(card.dataset.id);
      window.location.href = `detail.html?id=${id}`;
    });
  });

  listEl.querySelectorAll('.pin-save-btn').forEach((btn) => {
    btn.addEventListener('click', (event) => {
      event.stopPropagation();
      const id = Number(btn.dataset.id);
      const item = mediaItemsCache.get(id);
      if (item) openSaveModal(item);
    });
  });
}

function renderPinCard(media) {
  const id = Number(media.id);
  const title = escapeHtml(media.title);
  const category = escapeHtml(media.category || 'Media');
  const creatorName = escapeHtml(media.user?.name || media.creator_name || 'FlipPlay Creator');
  const coverUrl = sanitizeUrl(media.file_url);

  const imgHtml = coverUrl
    ? `<img src="${coverUrl}" alt="${title}" loading="lazy">`
    : `<div style="height: 180px; display:flex; align-items:center; justify-content:center; background: var(--lavender); font-weight:700;">${category}</div>`;

  return `
    <article class="pin-card" data-id="${id}" tabindex="0">
      <div class="pin-media">
        ${imgHtml}
        <div class="pin-overlay">
          <button type="button" class="pin-save-btn" data-id="${id}">Simpan</button>
        </div>
      </div>
      <div class="pin-body">
        <span class="pin-cat">${category}</span>
        <h3 class="pin-title">${title}</h3>
        <div class="pin-creator">
          <span>oleh ${creatorName}</span>
        </div>
      </div>
    </article>
  `;
}

function filterByCategory(cat) {
  currentCategory = cat;
  document.querySelectorAll('#category-pills .pill-btn').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.cat === cat);
  });
  renderFilteredMedia();
}

function openSaveModal(media) {
  const modal = document.getElementById('save-modal');
  const subtitle = document.getElementById('save-modal-subtitle');
  const list = document.getElementById('save-collection-list');
  if (!modal || !list) return;

  if (subtitle) subtitle.textContent = `Pilih koleksi untuk "${media.title}"`;
  const cols = getCollectionsStore();

  list.innerHTML = cols.map((col) => {
    const exists = col.items.some((i) => Number(i.id) === Number(media.id));
    return `
      <button type="button" class="btn ${exists ? 'btn-pastel' : 'btn-secondary'}" style="justify-content: space-between; width: 100%;" data-col-id="${escapeHtml(col.id)}">
        <span>${escapeHtml(col.name)}</span>
        <span>${exists ? 'Tersimpan ✓' : '+ Simpan'}</span>
      </button>
    `;
  }).join('');

  list.querySelectorAll('button').forEach((btn) => {
    btn.addEventListener('click', () => {
      const colId = btn.dataset.colId;
      const updated = getCollectionsStore().map((col) => {
        if (col.id !== colId) return col;
        const exists = col.items.some((i) => Number(i.id) === Number(media.id));
        if (exists) {
          col.items = col.items.filter((i) => Number(i.id) !== Number(media.id));
        } else {
          col.items.push({
            id: media.id,
            title: media.title,
            category: media.category,
            file_url: media.file_url,
          });
        }
        return col;
      });
      saveCollectionsStore(updated);
      openSaveModal(media);
    });
  });

  modal.classList.remove('hidden');
}

function renderPagination(meta) {
  const paginationEl = document.getElementById('pagination');
  if (!paginationEl || meta.last_page <= 1) return;

  const prevDisabled = meta.current_page <= 1 ? 'disabled' : '';
  const nextDisabled = meta.current_page >= meta.last_page ? 'disabled' : '';

  paginationEl.innerHTML = `
    <button type="button" class="btn btn-secondary btn-sm" id="prev-page-btn" ${prevDisabled}>&laquo; Sebelumnya</button>
    <span class="pagination-info">Halaman ${meta.current_page} dari ${meta.last_page}</span>
    <button type="button" class="btn btn-secondary btn-sm" id="next-page-btn" ${nextDisabled}>Berikutnya &raquo;</button>
  `;

  document.getElementById('prev-page-btn')?.addEventListener('click', () => {
    if (meta.current_page > 1) getMedia(meta.current_page - 1, currentSearch);
  });
  document.getElementById('next-page-btn')?.addEventListener('click', () => {
    if (meta.current_page < meta.last_page) getMedia(meta.current_page + 1, currentSearch);
  });
}

document.addEventListener('DOMContentLoaded', () => {
  const searchForm = document.getElementById('search-form');
  const searchInput = document.getElementById('search-input');
  const resetBtn = document.getElementById('reset-search-btn');

  if (searchForm) {
    searchForm.addEventListener('submit', (event) => {
      event.preventDefault();
      const query = searchInput ? searchInput.value.trim() : '';
      if (resetBtn) resetBtn.classList.toggle('hidden', !query);
      getMedia(1, query);
    });
  }

  if (resetBtn) {
    resetBtn.addEventListener('click', () => {
      if (searchInput) searchInput.value = '';
      resetBtn.classList.add('hidden');
      getMedia(1, '');
    });
  }

  document.querySelectorAll('#category-pills .pill-btn').forEach((btn) => {
    btn.addEventListener('click', () => filterByCategory(btn.dataset.cat || ''));
  });

  document.getElementById('save-modal-close')?.addEventListener('click', () => {
    document.getElementById('save-modal')?.classList.add('hidden');
  });
  document.getElementById('save-modal-backdrop')?.addEventListener('click', () => {
    document.getElementById('save-modal')?.classList.add('hidden');
  });

  getMedia(1);
});
