/**
 * ui.js
 *
 * What it does: small reusable interface helpers so page scripts stay short and readable.
 *   h()          build HTML elements in JavaScript without string concatenation
 *   toast()      a short message in the corner ("Saved", "Report sent")
 *   modal()      a dialog box with a title, content and buttons (Escape closes it)
 *   confirmBox() a yes/no question that returns true or false
 *   badge()      a coloured status label (Draft, Published, Sent, ...)
 *   emptyState() a friendly message when a list has nothing in it
 *   formatDateTime(), plural()
 *
 * Used by: every page script.
 * Implements: NFR-01 (usability): consistent wording and behaviour on every page.
 */

/**
 * Create an element. Example: h('button', { class: 'btn', onclick: save }, 'Save changes')
 * Attributes starting with "on" become event listeners; `null`/`false` attributes are skipped.
 * Children can be strings, elements, arrays or null.
 * @param {string} tag
 * @param {object} [attrs]
 * @param {...any} children
 * @returns {HTMLElement}
 */
export function h(tag, attrs = {}, ...children) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v == null || v === false) continue;
    if (k.startsWith('on') && typeof v === 'function') node.addEventListener(k.slice(2), v);
    else if (k === 'class') node.className = v;
    else if (k === 'html') node.innerHTML = v;
    else if (v === true) node.setAttribute(k, '');
    else node.setAttribute(k, v);
  }
  for (const c of children.flat(Infinity)) {
    if (c == null || c === false) continue;
    node.append(c instanceof Node ? c : document.createTextNode(String(c)));
  }
  return node;
}

/** Simple inline icons (no icon font needed). Each is decorative; text always goes with it. */
export const icons = {
  warn: '<svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true"><path fill="currentColor" d="M8 1.5 15 14H1L8 1.5Zm-.75 4.5v4h1.5V6h-1.5Zm0 5.25v1.5h1.5v-1.5h-1.5Z"/></svg>',
  check: '<svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true"><path fill="currentColor" d="M6.4 11.2 3.2 8l-1 1 4.2 4.2L14 5.6l-1-1z"/></svg>',
  info: '<svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true"><path fill="currentColor" d="M8 1a7 7 0 1 0 0 14A7 7 0 0 0 8 1Zm.75 10.5h-1.5V7h1.5v4.5ZM8 5.75a.9.9 0 1 1 0-1.8.9.9 0 0 1 0 1.8Z"/></svg>',
  close: '<svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true"><path fill="currentColor" d="m4.2 3.1 3.8 3.8 3.8-3.8 1.1 1.1L9.1 8l3.8 3.8-1.1 1.1L8 9.1l-3.8 3.8-1.1-1.1L6.9 8 3.1 4.2z"/></svg>',
  menu: '<svg viewBox="0 0 16 16" width="18" height="18" aria-hidden="true"><path fill="currentColor" d="M2 4h12v1.5H2zm0 3.25h12v1.5H2zm0 3.25h12V12H2z"/></svg>',
  print: '<svg viewBox="0 0 16 16" width="15" height="15" aria-hidden="true"><path fill="currentColor" d="M4 1h8v3H4zM2 5h12a1 1 0 0 1 1 1v5h-3v4H4v-4H1V6a1 1 0 0 1 1-1Zm3 6v3h6v-3H5Z"/></svg>',
  flag: '<svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true"><path fill="currentColor" d="M3 1h1.5v14H3zM5.5 2h8l-2 3.5 2 3.5h-8z"/></svg>',
  plus: '<svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true"><path fill="currentColor" d="M7.25 2h1.5v5.25H14v1.5H8.75V14h-1.5V8.75H2v-1.5h5.25z"/></svg>',
  mail: '<svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true"><path fill="currentColor" d="M1.5 3h13a.5.5 0 0 1 .5.5v9a.5.5 0 0 1-.5.5h-13a.5.5 0 0 1-.5-.5v-9a.5.5 0 0 1 .5-.5Zm.9 1.5L8 8.6l5.6-4.1H2.4Zm11.1 1.3L8 10.4 2.5 5.8v5.7h11V5.8Z"/></svg>',
};

/**
 * Replace an element's content. Unlike the browser's own replaceChildren(), empty values
 * (null, undefined, false) are skipped instead of being shown as the text "null", so pages can
 * write optional parts as `condition ? part : null`.
 * @param {Element} el
 * @param {...any} children
 */
export function setContent(el, ...children) {
  el.replaceChildren(...children.flat(Infinity).filter((c) => c != null && c !== false));
}

/** An icon element. */
export const icon = (name) => h('span', { class: 'icon', html: icons[name] });

/* ------------------------------------------------------------ toast */

let toastRegion = null;

/**
 * Show a short message that disappears by itself. Screen readers announce it (aria-live).
 * @param {string} message
 * @param {'ok'|'error'|'info'} [kind]
 */
export function toast(message, kind = 'ok') {
  if (!toastRegion) {
    toastRegion = h('div', { class: 'toasts', 'aria-live': 'polite', role: 'status' });
    document.body.append(toastRegion);
  }
  const t = h('div', { class: `toast toast-${kind}` }, icon(kind === 'error' ? 'warn' : kind === 'info' ? 'info' : 'check'), h('span', {}, message));
  toastRegion.append(t);
  setTimeout(() => { t.classList.add('is-leaving'); setTimeout(() => t.remove(), 300); }, kind === 'error' ? 6000 : 3500);
}

/* ------------------------------------------------------------ modal */

let dialogCount = 0;

/**
 * Open a dialog. Built on the native <dialog> element, which keeps keyboard focus inside it
 * and closes on Escape.
 * @param {{title:string, body:Node|Node[], actions?:{label:string, kind?:string, onClick?:Function, close?:boolean}[], wide?:boolean, onClose?:Function}} o
 * @returns {{close:Function, dialog:HTMLDialogElement}}
 */
export function modal(o) {
  // Each dialog gets its own title id, so a dialog opened on top of another is announced correctly.
  const titleId = `modal-title-${++dialogCount}`;
  const dialog = h('dialog', { class: `modal${o.wide ? ' modal-wide' : ''}`, 'aria-labelledby': titleId });
  const close = () => { dialog.close(); };
  dialog.addEventListener('close', () => { dialog.remove(); o.onClose?.(); });
  dialog.addEventListener('click', (e) => { if (e.target === dialog) close(); }); // click on the backdrop

  const actions = (o.actions || []).map((a) =>
    h('button', { type: 'button', class: `btn btn-${a.kind || 'secondary'}`, onclick: async (e) => {
      if (a.onClick) { const keepOpen = await a.onClick(e, close); if (keepOpen === false) return; }
      if (a.close !== false) close();
    } }, a.label));

  dialog.append(
    h('header', { class: 'modal-head' },
      h('h2', { id: titleId, class: 'modal-title' }, o.title),
      h('button', { type: 'button', class: 'btn-icon', 'aria-label': 'Close', onclick: close, html: icons.close })),
    h('div', { class: 'modal-body' }, o.body),
    actions.length ? h('footer', { class: 'modal-foot' }, actions) : null,
  );
  document.body.append(dialog);
  dialog.showModal();
  return { close, dialog };
}

/**
 * Ask a yes/no question.
 * @param {string} message
 * @param {{title?:string, confirmLabel?:string, danger?:boolean}} [o]
 * @returns {Promise<boolean>}
 */
export function confirmBox(message, o = {}) {
  return new Promise((resolve) => {
    let answered = false;
    modal({
      title: o.title || 'Are you sure?',
      body: h('p', {}, message),
      onClose: () => { if (!answered) resolve(false); },
      actions: [
        { label: 'Cancel', kind: 'ghost', onClick: () => { answered = true; resolve(false); } },
        { label: o.confirmLabel || 'Confirm', kind: o.danger ? 'danger' : 'primary', onClick: () => { answered = true; resolve(true); } },
      ],
    });
  });
}

/* ------------------------------------------------------------ badges and states */

/** Plain-English label for each status value used anywhere in the system. */
const STATUS_LABELS = {
  draft: 'Draft', submitted: 'Waiting for committee', approved: 'Approved', rejected: 'Rejected',
  published: 'Published', superseded: 'Replaced', pending: 'Waiting for email', active: 'Active', disabled: 'Disabled',
  sent: 'Sent', failed: 'Failed', queued: 'Queued', open: 'Open', in_review: 'In review', resolved: 'Resolved', dismissed: 'Dismissed',
  none: 'No account',
};

/**
 * The plain-English label for a status, for example "superseded" becomes "Replaced".
 * @param {string} status
 * @returns {string}
 */
export function statusLabel(status) {
  return STATUS_LABELS[status] || status;
}

/**
 * A coloured status label.
 * @param {string} status one of the keys of STATUS_LABELS
 * @returns {HTMLElement}
 */
export function badge(status) {
  return h('span', { class: `badge badge-${status}` }, STATUS_LABELS[status] || status);
}

/**
 * Replace a container's content with an "empty" message and an optional action button.
 * @param {HTMLElement} el
 * @param {string} message
 * @param {{label:string, onClick:Function}} [action]
 */
export function emptyState(el, message, action) {
  el.replaceChildren(h('div', { class: 'empty' },
    h('p', {}, message),
    action ? h('button', { type: 'button', class: 'btn btn-secondary', onclick: action.onClick }, action.label) : null));
}

/** Show a loading placeholder in a container. */
export function loading(el, text = 'Loading') {
  el.replaceChildren(h('div', { class: 'loading', role: 'status' }, h('span', { class: 'spinner', 'aria-hidden': 'true' }), text));
}

/* ------------------------------------------------------------ formatting */

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/**
 * "2026-11-14T10:05" to "14 Nov 2026, 10:05". Without a time part, just the date.
 * @param {string} iso
 * @returns {string}
 */
export function formatDateTime(iso) {
  if (!iso) return '';
  const [d, t] = iso.split('T');
  const [y, m, day] = d.split('-').map(Number);
  return `${day} ${MONTHS[m - 1]} ${y}${t ? `, ${t.slice(0, 5)}` : ''}`;
}

/** "1 clash", "3 clashes". */
export function plural(n, one, many = `${one}s`) {
  return `${n} ${n === 1 ? one : many}`;
}

/** Read a form's fields into a plain object. */
export function formData(form) {
  return Object.fromEntries(new FormData(form).entries());
}
