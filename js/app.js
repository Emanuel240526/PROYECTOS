(() => {
  'use strict';

  const STORAGE_KEY = 'portafolio:proyectos:v1';

  // --- Elementos ---------------------------------------------------
  const $ = (id) => document.getElementById(id);
  const list = $('projects');
  const search = $('search');
  const filter = $('filter');
  const count = $('count');
  const empty = $('empty');
  const addBtn = $('addProject');
  const dialog = $('projectDialog');
  const form = $('projectForm');
  const formError = $('formError');
  const fields = {
    name: $('name'),
    category: $('category'),
    emoji: $('emoji'),
    description: $('description'),
    link: $('link'),
  };

  // --- Utilidades --------------------------------------------------
  // Quita tildes y pasa a minúsculas: "Nómada" coincide con "nomada".
  const normalize = (s) =>
    String(s).normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase().trim();

  const isHttps = (value) => {
    try {
      return new URL(value).protocol === 'https:';
    } catch {
      return false;
    }
  };

  // Primer emoji completo (incluye emojis compuestos como 🛠️ o 👩‍💻).
  const firstEmoji = (value) => {
    const text = value.trim();
    if (!text) return '✨';
    if (typeof Intl !== 'undefined' && Intl.Segmenter) {
      const [first] = new Intl.Segmenter('es', { granularity: 'grapheme' }).segment(text);
      return first ? first.segment : '✨';
    }
    return Array.from(text)[0];
  };

  // --- Almacenamiento ---------------------------------------------
  const isValidProject = (p) =>
    p && typeof p === 'object' &&
    typeof p.id === 'string' && typeof p.name === 'string' && p.name &&
    typeof p.category === 'string' &&
    (p.link === '' || isHttps(p.link));

  const loadSaved = () => {
    try {
      const data = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
      return Array.isArray(data) ? data.filter(isValidProject) : [];
    } catch {
      return [];
    }
  };

  const persist = (projects) => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(projects));
      return true;
    } catch {
      return false;
    }
  };

  let saved = loadSaved();

  // --- Tarjetas ----------------------------------------------------
  const el = (tag, className, text) => {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text; // textContent: nunca innerHTML
    return node;
  };

  const buildCard = (p) => {
    const card = el('article', 'card');
    card.dataset.cat = p.category;
    card.dataset.id = p.id;
    card.dataset.custom = 'true';

    const head = el('div', 'card-head');
    const icon = el('div', 'icon', p.emoji || '✨');
    icon.setAttribute('aria-hidden', 'true');
    head.append(icon, el('h2', '', p.name));

    card.append(head, el('span', 'tag', p.category));
    if (p.description) card.append(el('p', 'description', p.description));

    if (p.link) {
      const actions = el('div', 'card-actions');
      const a = el('a', 'action', 'Ver proyecto');
      a.href = p.link;
      a.target = '_blank';
      a.rel = 'noopener noreferrer';
      a.setAttribute('aria-label', `Ver proyecto ${p.name} (se abre en una pestaña nueva)`);
      actions.append(a);
      card.append(actions);
    }

    const del = el('button', 'card-delete', '✕');
    del.type = 'button';
    del.setAttribute('aria-label', `Eliminar proyecto ${p.name}`);
    del.addEventListener('click', () => removeProject(p.id, p.name));
    card.append(del);

    return card;
  };

  const allCards = () => Array.from(list.querySelectorAll('.card'));

  const renderSaved = () => {
    saved.forEach((p) => list.insertBefore(buildCard(p), empty));
  };

  const removeProject = (id, name) => {
    if (!window.confirm(`¿Eliminar "${name}"?`)) return;
    saved = saved.filter((p) => p.id !== id);
    persist(saved);
    list.querySelector(`.card[data-id="${CSS.escape(id)}"]`)?.remove();
    refreshCategories();
    applyFilters();
  };

  // --- Búsqueda y filtro ------------------------------------------
  const refreshCategories = () => {
    const current = filter.value;
    const cats = [...new Set(allCards().map((c) => c.dataset.cat))].sort((a, b) =>
      a.localeCompare(b, 'es')
    );
    filter.replaceChildren(new Option('Todas las categorías', ''));
    cats.forEach((c) => filter.append(new Option(c, c)));
    filter.value = cats.includes(current) ? current : '';
  };

  const applyFilters = () => {
    const query = normalize(search.value);
    const cat = filter.value;
    let visible = 0;

    allCards().forEach((card) => {
      const text = normalize(card.textContent);
      const show = (!query || text.includes(query)) && (!cat || card.dataset.cat === cat);
      card.hidden = !show;
      if (show) visible += 1;
    });

    empty.hidden = visible > 0;
    count.textContent = visible === 1 ? '1 proyecto' : `${visible} proyectos`;
  };

  // --- Diálogo -----------------------------------------------------
  const showError = (message) => {
    formError.textContent = message;
    formError.hidden = !message;
  };

  addBtn.addEventListener('click', () => {
    form.reset();
    showError('');
    dialog.showModal();
    fields.name.focus();
  });

  $('cancel').addEventListener('click', () => dialog.close());

  // Cerrar al hacer clic fuera del cuadro
  dialog.addEventListener('click', (e) => {
    if (e.target === dialog) dialog.close();
  });

  form.addEventListener('submit', (e) => {
    e.preventDefault();

    const name = fields.name.value.trim();
    const link = fields.link.value.trim();

    if (!name) {
      showError('Escribe un nombre para el proyecto.');
      fields.name.focus();
      return;
    }
    if (link && !isHttps(link)) {
      showError('El enlace debe empezar por https://');
      fields.link.focus();
      return;
    }

    const project = {
      id: String(Date.now()),
      name,
      category: fields.category.value,
      emoji: firstEmoji(fields.emoji.value),
      description: fields.description.value.trim(),
      link,
    };

    saved.push(project);
    // Si el navegador bloquea el almacenamiento, el proyecto se muestra igual
    // durante esta sesión, solo que no se conservará al recargar.
    persist(saved);

    const card = buildCard(project);
    list.insertBefore(card, empty);
    refreshCategories();
    search.value = '';
    filter.value = '';
    applyFilters();
    dialog.close();
    card.scrollIntoView({ behavior: 'smooth', block: 'center' });
  });

  // --- Inicio ------------------------------------------------------
  search.addEventListener('input', applyFilters);
  filter.addEventListener('change', applyFilters);

  renderSaved();
  refreshCategories();
  applyFilters();
})();
