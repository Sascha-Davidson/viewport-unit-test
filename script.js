const main = document.querySelector('.units');
const units = [...document.querySelectorAll('.unit')];
const header = document.querySelector('.site-header');
const linksBox = document.querySelector('.nav-links');
const navLinks = [...linksBox.querySelectorAll('a')];
const toggle = document.querySelector('.nav-toggle');
const toggleLabel = toggle.querySelector('.nav-toggle-label');

// ---------- Nav: dropdown when the links don't fit ----------

function setMenuOpen(open) {
  linksBox.classList.toggle('open', open);
  toggle.setAttribute('aria-expanded', String(open));
}

function checkNavFits() {
  // Measure with the links laid out in a row, then decide.
  header.classList.remove('collapsed');
  const tooSmall = linksBox.scrollWidth > linksBox.clientWidth;
  header.classList.toggle('collapsed', tooSmall);
  if (!tooSmall) setMenuOpen(false);
}

toggle.addEventListener('click', () => {
  setMenuOpen(toggle.getAttribute('aria-expanded') !== 'true');
});

document.addEventListener('click', (e) => {
  if (!header.contains(e.target)) setMenuOpen(false);
});

document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && linksBox.classList.contains('open')) {
    setMenuOpen(false);
    toggle.focus();
  }
});

// Only re-check when the width changes (switching to the button can change
// the header's height, which would otherwise trigger the observer again).
let lastHeaderWidth = 0;
new ResizeObserver(([entry]) => {
  const width = entry.contentRect.width;
  if (width === lastHeaderWidth) return;
  lastHeaderWidth = width;
  checkNavFits();
}).observe(header);

// ---------- Pixel size label under each unit ----------

units.forEach((el) => {
  const size = document.createElement('span');
  size.className = 'size';
  el.appendChild(size);
});

function updateSizes() {
  units.forEach((el) => {
    if (el.hidden) return;
    const height = Math.round(el.getBoundingClientRect().height);
    el.querySelector('.size').textContent = `${height}px`;
  });
}

// ---------- Nav: #all (default) or #<unit> ----------

const known = units.map((el) => el.dataset.unit);
const unitEl = (view) => units.find((el) => el.dataset.unit === view);
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');

// Keep in sync with ::view-transition-group(*) in style.css
const VT_DURATION = 450;
const VT_EASING = 'cubic-bezier(0.2, 0.8, 0.2, 1)';

let currentView = null;
let transitionId = 0;
let lastNamed = [];

function clearNames(els) {
  els.forEach((el) => {
    el.style.viewTransitionName = '';
    el.style.viewTransitionClass = '';
  });
}

function route() {
  const wanted = location.hash.slice(1);
  const next = known.includes(wanted) ? wanted : 'all';
  const prev = currentView;
  if (next === prev) return;
  currentView = next;

  // First load, unsupported browser or reduced motion: just switch.
  if (prev === null || !document.startViewTransition || reduceMotion.matches) {
    applyView(next);
    return;
  }

  // A click during a running transition skips the old one: clear its names.
  clearNames(lastNamed);
  const id = ++transitionId;

  let kind;
  let named;
  let selected;
  let selectedBefore;

  if (prev === 'all') {
    kind = 'expand';                  // column grows to fill the screen
    selected = unitEl(next);
    named = [selected];
    selected.style.viewTransitionName = 'active-unit';
  } else if (next === 'all') {
    kind = 'collapse';                // the whole row zooms out together
    selected = unitEl(prev);
    selectedBefore = selected.getBoundingClientRect();
    named = units;
    units.forEach((el) => {
      el.style.viewTransitionName = el === selected ? 'active-unit' : `unit-${el.dataset.unit}`;
      el.style.viewTransitionClass = 'unit';
    });
  } else {
    // Target is left of the current one -> it comes in from the left.
    kind = known.indexOf(next) < known.indexOf(prev) ? 'from-left' : 'from-right';
    named = [main];
    main.style.viewTransitionName = 'units';
  }

  lastNamed = named;
  document.documentElement.dataset.vt = kind;

  // Fill the growing/shrinking box with the column's own colour.
  if (selected) {
    document.documentElement.style.setProperty(
      '--vt-active-bg',
      `var(--bg-${selected.dataset.unit})`,
    );
  }

  const transition = document.startViewTransition(() => {
    applyView(next);
    if (kind === 'collapse') centerInRow(selected);
  });

  if (kind === 'collapse') {
    transition.ready.then(() => zoomOutRow(selected, selectedBefore)).catch(() => {});
  }

  transition.finished.finally(() => {
    if (id !== transitionId) return;
    clearNames(named);
    lastNamed = [];
    delete document.documentElement.dataset.vt;
    document.documentElement.style.removeProperty('--vt-active-bg');
  });
}

// Scroll the row so the column you came from ends up in view.
function centerInRow(el) {
  const row = main.getBoundingClientRect();
  const r = el.getBoundingClientRect();
  main.scrollLeft += r.left - row.left - (main.clientWidth - r.width) / 2;
}

// Collapse: the browser shrinks the selected column from full width to its
// place in the row. Move every other column along with it, as if the whole
// row was zoomed in on the selected column and now zooms back out. Columns
// left of it come in from the left, columns right of it from the right.
function zoomOutRow(selected, before) {
  const after = selected.getBoundingClientRect();
  const scale = before.width / after.width;

  units.forEach((el) => {
    if (el === selected) return;
    const r = el.getBoundingClientRect();
    const startX = before.left + (r.left - after.left) * scale;

    document.documentElement.animate(
      [
        { transform: `translate(${startX}px, ${r.top}px)`, width: `${r.width * scale}px` },
        { transform: `translate(${r.left}px, ${r.top}px)`, width: `${r.width}px` },
      ],
      {
        duration: VT_DURATION,
        easing: VT_EASING,
        fill: 'backwards', // 'both' would keep finished animations alive
        pseudoElement: `::view-transition-group(unit-${el.dataset.unit})`,
      },
    );
  });
}

function applyView(current) {
  units.forEach((el) => {
    el.hidden = current !== 'all' && el.dataset.unit !== current;
  });
  main.classList.toggle('single', current !== 'all');

  navLinks.forEach((a) => {
    if (a.getAttribute('href') === `#${current}`) {
      a.setAttribute('aria-current', 'page');
      toggleLabel.textContent = a.textContent;
    } else {
      a.removeAttribute('aria-current');
    }
  });

  setMenuOpen(false);
  updateSizes();
}

route();
window.addEventListener('hashchange', route);
window.addEventListener('resize', updateSizes);
window.visualViewport?.addEventListener('resize', updateSizes);
window.addEventListener('orientationchange', updateSizes);
