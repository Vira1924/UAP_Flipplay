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

async function loadDetail() {
  const params = new URLSearchParams(window.location.search);
  const id = params.get('id');
  const statusEl = document.getElementById('detail-status');
  const containerEl = document.getElementById('detail-container');

  if (!id) {
    if (statusEl) statusEl.classList.add('hidden');
    showAlert('detail-alert', 'ID konten tidak ditemukan.', 'error');
    return;
  }

  try {
    const result = await apiFetch(`/media/${id}`, { skipAuthRedirect: true });
    const media = result?.data || result;
    if (!media || !media.id) throw new Error('Data konten tidak ditemukan.');

    renderDetail(media);
    loadRelated(media);
  } catch (error) {
    showAlert('detail-alert', `Gagal memuat detail konten: ${error.message}`, 'error');
  } finally {
    if (statusEl) statusEl.classList.add('hidden');
  }
}

function renderDetail(media) {
  const containerEl = document.getElementById('detail-container');
  if (!containerEl) return;

  const title = escapeHtml(media.title);
  const category = escapeHtml(media.category || 'Media');
  const description = escapeHtml(media.description || 'Belum ada deskripsi untuk konten ini.');
  const creatorName = escapeHtml(media.user?.name || media.creator_name || 'FlipPlay Creator');
  const coverUrl = sanitizeUrl(media.file_url);
  const episodes = media.episodes !== null && media.episodes !== undefined ? `${escapeHtml(media.episodes)} Episode` : '-';
  const format = escapeHtml(media.format || '-');

  const mediaHtml = coverUrl
    ? `<img src="${coverUrl}" alt="${title}">`
    : `<div style="padding: 3rem; font-weight: 700; color: var(--text-muted);">${category}</div>`;

  containerEl.innerHTML = `
    <article class="detail-card">
      <div class="detail-media">${mediaHtml}</div>
      <div class="detail-info">
        <div>
          <div class="detail-actions" style="justify-content: space-between; margin-bottom: 1rem;">
            <span class="pin-cat" style="margin:0;">${category}</span>
            <button type="button" id="detail-save-btn" class="btn btn-pastel btn-sm">Simpan ke Koleksi</button>
          </div>
          <h1 class="detail-title display-serif">${title}</h1>
          <p class="detail-desc">${description}</p>
        </div>

        <div>
          <div class="detail-meta-box">
            <div><strong>Creator:</strong> ${creatorName}</div>
            <div><strong>Episode:</strong> ${episodes}</div>
            <div><strong>Format:</strong> ${format}</div>
          </div>
          ${coverUrl ? `<div style="margin-top: 1rem;"><a href="${coverUrl}" target="_blank" rel="noopener noreferrer" class="btn btn-secondary btn-sm">Buka Gambar Asli &nearr;</a></div>` : ''}
        </div>
      </div>
    </article>
  `;

  containerEl.classList.remove('hidden');
  document.getElementById('detail-save-btn')?.addEventListener('click', () => openSaveModal(media));
}

async function loadRelated(currentMedia) {
  try {
    const result = await apiFetch('/media?page=1', { skipAuthRedirect: true });
    const items = (Array.isArray(result?.data) ? result.data : [])
      .filter((m) => Number(m.id) !== Number(currentMedia.id))
      .slice(0, 8);

    const section = document.getElementById('related-section');
    const grid = document.getElementById('related-grid');
    if (!section || !grid || items.length === 0) return;

    grid.innerHTML = items.map((m) => {
      const coverUrl = sanitizeUrl(m.file_url);
      const imgHtml = coverUrl
        ? `<img src="${coverUrl}" alt="${escapeHtml(m.title)}" loading="lazy">`
        : `<div style="height: 150px; background: var(--blue); display:flex; align-items:center; justify-content:center;">${escapeHtml(m.category || 'Media')}</div>`;
      return `
        <article class="pin-card" onclick="window.location.href='detail.html?id=${Number(m.id)}'">
          <div class="pin-media">${imgHtml}</div>
          <div class="pin-body">
            <span class="pin-cat">${escapeHtml(m.category || 'Media')}</span>
            <h3 class="pin-title">${escapeHtml(m.title)}</h3>
          </div>
        </article>
      `;
    }).join('');
    section.classList.remove('hidden');
  } catch { /* ignore */ }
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
          col.items.push({ id: media.id, title: media.title, category: media.category, file_url: media.file_url });
        }
        return col;
      });
      saveCollectionsStore(updated);
      openSaveModal(media);
    });
  });

  modal.classList.remove('hidden');
}

document.addEventListener('DOMContentLoaded', () => {
  document.getElementById('save-modal-close')?.addEventListener('click', () => {
    document.getElementById('save-modal')?.classList.add('hidden');
  });
  document.getElementById('save-modal-backdrop')?.addEventListener('click', () => {
    document.getElementById('save-modal')?.classList.add('hidden');
  });
  loadDetail();
});
