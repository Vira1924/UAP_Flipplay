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

function renderCollections() {
  const grid = document.getElementById('collections-grid');
  if (!grid) return;

  const cols = getCollectionsStore();
  if (cols.length === 0) {
    grid.innerHTML = '<div class="empty-state" style="grid-column: 1 / -1;"><h3>Belum ada koleksi</h3><p>Klik tombol "+ Buat Koleksi Baru" untuk memulai.</p></div>';
    return;
  }

  grid.innerHTML = cols.map((col) => {
    const firstImg = col.items.find((i) => i.file_url)?.file_url;
    const thumbHtml = firstImg
      ? `<img src="${sanitizeUrl(firstImg)}" alt="${escapeHtml(col.name)}">`
      : `<span style="font-size: 2rem;">✨</span>`;

    return `
      <article class="collection-card">
        <div class="collection-thumb">${thumbHtml}</div>
        <div class="collection-body">
          <h3>${escapeHtml(col.name)}</h3>
          <p>${escapeHtml(col.description || 'Tidak ada deskripsi.')}</p>
          <div class="collection-footer">
            <span class="count-pill">${col.items.length} item</span>
            <div class="studio-actions">
              <button type="button" class="btn btn-secondary btn-sm btn-edit-col" data-id="${escapeHtml(col.id)}">Edit</button>
              <button type="button" class="btn btn-danger btn-sm btn-del-col" data-id="${escapeHtml(col.id)}">Hapus</button>
            </div>
          </div>
        </div>
      </article>
    `;
  }).join('');

  grid.querySelectorAll('.btn-edit-col').forEach((btn) => {
    btn.addEventListener('click', () => {
      const col = getCollectionsStore().find((c) => c.id === btn.dataset.id);
      if (col) openColModal(col);
    });
  });

  grid.querySelectorAll('.btn-del-col').forEach((btn) => {
    btn.addEventListener('click', () => {
      if (!confirm('Hapus koleksi ini?')) return;
      const updated = getCollectionsStore().filter((c) => c.id !== btn.dataset.id);
      saveCollectionsStore(updated);
      renderCollections();
    });
  });
}

function openColModal(col = null) {
  const modal = document.getElementById('col-modal');
  const titleEl = document.getElementById('col-modal-title');
  const idEl = document.getElementById('col-edit-id');
  const nameEl = document.getElementById('col-name');
  const descEl = document.getElementById('col-desc');

  if (col) {
    titleEl.textContent = 'Edit Koleksi';
    idEl.value = col.id;
    nameEl.value = col.name;
    descEl.value = col.description || '';
  } else {
    titleEl.textContent = 'Buat Koleksi Baru';
    idEl.value = '';
    nameEl.value = '';
    descEl.value = '';
  }
  modal.classList.remove('hidden');
}

document.addEventListener('DOMContentLoaded', () => {
  document.getElementById('create-col-btn')?.addEventListener('click', () => openColModal());
  document.getElementById('col-modal-close')?.addEventListener('click', () => {
    document.getElementById('col-modal')?.classList.add('hidden');
  });
  document.getElementById('col-modal-backdrop')?.addEventListener('click', () => {
    document.getElementById('col-modal')?.classList.add('hidden');
  });

  document.getElementById('col-form')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const id = document.getElementById('col-edit-id').value;
    const name = document.getElementById('col-name').value.trim();
    const description = document.getElementById('col-desc').value.trim();
    if (!name) return;

    const cols = getCollectionsStore();
    if (id) {
      const target = cols.find((c) => c.id === id);
      if (target) {
        target.name = name;
        target.description = description;
      }
    } else {
      cols.push({ id: `col-${Date.now()}`, name, description, items: [] });
    }
    saveCollectionsStore(cols);
    document.getElementById('col-modal')?.classList.add('hidden');
    renderCollections();
  });

  renderCollections();
});
