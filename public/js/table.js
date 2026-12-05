/**
 * table.js
 *
 * What it does: one reusable records table used by every Records page (courses, lecturers,
 * rooms, groups, departments). It gives each page, for free:
 *   - a search box that filters rows as you type
 *   - click-to-sort column headings
 *   - an "Add" button and per-row Edit / Deactivate buttons (only if the page passes handlers)
 *   - a friendly message when nothing matches
 *
 * Used by: admin/structure, courses, lecturers, groups, rooms, users pages.
 * Implements: FR-01 to FR-09 (maintain records), NFR-01, NFR-08.
 */
import { h, icons } from './ui.js';

/**
 * Create a records table inside `el`.
 * @param {HTMLElement} el
 * @param {object} o
 * @param {{key:string, label:string, render?:(row)=>any, sortValue?:(row)=>any, className?:string}[]} o.columns
 * @param {object[]} o.rows
 * @param {string[]} o.searchKeys fields searched by the search box
 * @param {string} [o.searchLabel] placeholder text for the search box
 * @param {string} [o.addLabel] text for the add button, for example "Add course"
 * @param {Function} [o.onAdd]
 * @param {(row)=>void} [o.onEdit]
 * @param {(row)=>void} [o.onDeactivate]
 * @param {(row)=>Node[]} [o.rowActions] extra buttons per row
 * @param {string} [o.empty] message when there are no rows at all
 * @returns {{setRows:(rows:object[])=>void}}
 */
export function createTable(el, o) {
  let rows = o.rows;
  let query = '';
  let sortKey = null;
  let sortDir = 1;

  const search = h('input', { type: 'search', class: 'input table-search', placeholder: o.searchLabel || 'Search', 'aria-label': o.searchLabel || 'Search',
    oninput: (e) => { query = e.target.value.trim().toLowerCase(); draw(); } });
  const count = h('span', { class: 'table-count muted' });
  const toolbar = h('div', { class: 'table-toolbar' }, search, count,
    o.onAdd ? h('button', { type: 'button', class: 'btn btn-primary', onclick: o.onAdd }, h('span', { class: 'icon', html: icons.plus }), o.addLabel || 'Add') : null);
  const body = h('tbody');
  const headRow = h('tr');
  const table = h('table', { class: 'table' }, h('thead', {}, headRow), body);

  for (const c of o.columns) {
    const th = h('th', { scope: 'col', class: c.className || null },
      h('button', { type: 'button', class: 'th-sort', onclick: () => { sortDir = sortKey === c.key ? -sortDir : 1; sortKey = c.key; draw(); } }, c.label));
    headRow.append(th);
  }
  const hasActions = o.onEdit || o.onDeactivate || o.rowActions;
  if (hasActions) headRow.append(h('th', { scope: 'col', class: 'col-actions' }, h('span', { class: 'visually-hidden' }, 'Actions')));

  const wrap = h('div', { class: 'table-wrap' }, table);
  const empty = h('p', { class: 'table-empty', hidden: true });
  el.replaceChildren(toolbar, wrap, empty);

  /** Filter, sort and draw the rows. */
  function draw() {
    let list = rows.filter((r) => !query || o.searchKeys.some((k) => String(r[k] ?? '').toLowerCase().includes(query)));
    if (sortKey) {
      const col = o.columns.find((c) => c.key === sortKey);
      const val = (r) => (col.sortValue ? col.sortValue(r) : r[sortKey]) ?? '';
      list = [...list].sort((a, b) => (val(a) > val(b) ? 1 : val(a) < val(b) ? -1 : 0) * sortDir);
    }
    for (const th of headRow.querySelectorAll('th')) th.removeAttribute('aria-sort');
    if (sortKey) headRow.children[o.columns.findIndex((c) => c.key === sortKey)].setAttribute('aria-sort', sortDir === 1 ? 'ascending' : 'descending');

    body.replaceChildren(...list.map((r) => {
      const tr = h('tr', { class: r.active === false ? 'is-inactive' : null },
        o.columns.map((c) => h('td', { class: c.className || null, 'data-label': c.label }, c.render ? c.render(r) : r[c.key])));
      if (hasActions) {
        tr.append(h('td', { class: 'col-actions' },
          o.rowActions ? o.rowActions(r) : null,
          o.onEdit ? h('button', { type: 'button', class: 'btn btn-ghost btn-sm', onclick: () => o.onEdit(r) }, 'Edit') : null,
          o.onDeactivate && r.active !== false ? h('button', { type: 'button', class: 'btn btn-ghost btn-sm btn-ghost-danger', onclick: () => o.onDeactivate(r) }, 'Deactivate') : null));
      }
      return tr;
    }));
    count.textContent = `${list.length} of ${rows.length}`;
    empty.hidden = list.length > 0;
    empty.textContent = rows.length ? `Nothing matches "${query}".` : (o.empty || 'Nothing here yet.');
  }

  draw();
  return { setRows(next) { rows = next; draw(); } };
}
