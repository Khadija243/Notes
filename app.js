const App = (() => {

  /* ────────────────────────────
     State
  ──────────────────────────── */
  let notes       = [];
  let activeId    = null;
  let searchQuery = '';
  let toastTimer  = null;


  /* ────────────────────────────
     Storage helpers
  ──────────────────────────── */
  function load() {
    try {
      const raw = localStorage.getItem('notes_app_v2');
      notes = raw ? JSON.parse(raw) : [];
    } catch {
      notes = [];
    }

    // Seed a welcome note if the store is empty
    if (!notes.length) {
      notes = [{
        id: uid(),
        title: 'Getting started',
        body: 'Welcome to Notes.\n\nCreate a new note with the button above, edit by clicking any note, and save with the Save button.',
        updatedAt: new Date().toISOString()
      }];
      persist();
    }
  }

  function persist() {
    localStorage.setItem('notes_app_v2', JSON.stringify(notes));
  }

  function uid() {
    return Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  }


  /* ────────────────────────────
     Formatting utilities
  ──────────────────────────── */
  function fmtDate(iso) {
    const d    = new Date(iso);
    const now  = new Date();
    const diff = now - d;

    if (diff < 60_000)     return 'just now';
    if (diff < 3_600_000)  return Math.floor(diff / 60_000)    + 'm ago';
    if (diff < 86_400_000) return Math.floor(diff / 3_600_000) + 'h ago';

    return d.toLocaleDateString(undefined, {
      month : 'short',
      day   : 'numeric',
      year  : d.getFullYear() !== now.getFullYear() ? 'numeric' : undefined
    });
  }

  function wordCount(text) {
    const words = text.trim().split(/\s+/).filter(Boolean).length;
    return words === 0 ? '0 words' : words + (words === 1 ? ' word' : ' words');
  }

  function escHtml(str) {
    return str
      .replace(/&/g,  '&amp;')
      .replace(/</g,  '&lt;')
      .replace(/>/g,  '&gt;')
      .replace(/"/g,  '&quot;');
  }


  /* ────────────────────────────
     Render – sidebar list
  ──────────────────────────── */
  function renderList() {
    const el       = document.getElementById('notes-list');
    const q        = searchQuery.toLowerCase();
    const filtered = q
      ? notes.filter(n =>
          n.title.toLowerCase().includes(q) ||
          n.body.toLowerCase().includes(q))
      : notes;

    if (!filtered.length) {
      el.innerHTML =
        '<div class="empty-list">' +
        (q ? 'No results found.' : 'No notes yet.\nClick "+ New note" to start.') +
        '</div>';
      return;
    }

    el.innerHTML = filtered.map(n => `
      <div class="note-card ${n.id === activeId ? 'active' : ''}"
           onclick="App.select('${n.id}')">
        <div class="note-card-title">${escHtml(n.title || 'Untitled')}</div>
        <div class="note-card-preview">${escHtml((n.body || '').replace(/\n/g, ' '))}</div>
        <div class="note-card-meta">${fmtDate(n.updatedAt)}</div>
      </div>`).join('');
  }


  /* ────────────────────────────
     Render – editor panel
  ──────────────────────────── */
  function renderEditor() {
    const emptyState  = document.getElementById('empty-state');
    const fields      = document.getElementById('editor-fields');
    const toolbar     = document.getElementById('toolbar');
    const statusWords = document.getElementById('status-words');
    const statusDate  = document.getElementById('status-date');

    if (!activeId) {
      emptyState.style.display  = 'flex';
      fields.style.display      = 'none';
      toolbar.style.display     = 'none';
      statusWords.textContent   = '—';
      statusDate.textContent    = '—';
      return;
    }

    const note = notes.find(n => n.id === activeId);
    if (!note) { activeId = null; renderEditor(); return; }

    emptyState.style.display = 'none';
    fields.style.display     = 'flex';
    toolbar.style.display    = 'flex';

    document.getElementById('note-title').value = note.title;
    document.getElementById('note-body').value  = note.body;

    document.getElementById('saved-label').textContent = 'Saved ' + fmtDate(note.updatedAt);
    statusWords.textContent = wordCount(note.body);
    statusDate.textContent  = new Date(note.updatedAt).toLocaleString(undefined, {
      dateStyle: 'medium',
      timeStyle: 'short'
    });
  }


  /* ────────────────────────────
     Actions
  ──────────────────────────── */
  function newNote() {
    const note = { id: uid(), title: '', body: '', updatedAt: new Date().toISOString() };
    notes.unshift(note);
    persist();
    activeId = note.id;
    renderList();
    renderEditor();
    setTimeout(() => document.getElementById('note-title').focus(), 30);
  }

  function select(id) {
    activeId = id;
    renderList();
    renderEditor();
  }

  function save() {
    if (!activeId) return;
    const idx = notes.findIndex(n => n.id === activeId);
    if (idx === -1) return;

    notes[idx].title     = document.getElementById('note-title').value.trim() || 'Untitled';
    notes[idx].body      = document.getElementById('note-body').value;
    notes[idx].updatedAt = new Date().toISOString();

    // Move saved note to the top
    notes.unshift(notes.splice(idx, 1)[0]);
    persist();
    renderList();
    renderEditor();
    toast('Note saved');
  }

  function search(q) {
    searchQuery = q;
    renderList();
  }

  function confirmDelete() {
    if (!activeId) return;
    document.getElementById('modal').classList.add('show');
  }

  function closeModal() {
    document.getElementById('modal').classList.remove('show');
  }

  function deleteNote() {
    closeModal();
    notes    = notes.filter(n => n.id !== activeId);
    activeId = notes.length ? notes[0].id : null;
    persist();
    renderList();
    renderEditor();
    toast('Note deleted');
  }

  function toast(msg) {
    const el = document.getElementById('toast');
    el.textContent = msg;
    el.classList.add('show');
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove('show'), 2200);
  }


  /* ────────────────────────────
     Event listeners
  ──────────────────────────── */

  // Keyboard shortcuts
  document.addEventListener('keydown', e => {
    if ((e.ctrlKey || e.metaKey) && e.key === 's') { e.preventDefault(); save(); }
    if ((e.ctrlKey || e.metaKey) && e.key === 'n') { e.preventDefault(); newNote(); }
    if (e.key === 'Escape') closeModal();
  });

  // Live word count while typing
  document.getElementById('note-body').addEventListener('input', () => {
    document.getElementById('status-words').textContent =
      wordCount(document.getElementById('note-body').value);
  });

  // Press Enter in title → jump to body
  document.getElementById('note-title').addEventListener('keydown', e => {
    if (e.key === 'Enter') { e.preventDefault(); document.getElementById('note-body').focus(); }
  });


  /* ────────────────────────────
     Initialise
  ──────────────────────────── */
  function init() {
    load();
    activeId = notes.length ? notes[0].id : null;
    renderList();
    renderEditor();
  }

  init();

  // Public API
  return { newNote, select, save, search, confirmDelete, closeModal, deleteNote };

})();
