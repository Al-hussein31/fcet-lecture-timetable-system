/**
 * record-form.js
 *
 * What it does: one reusable "Add / Edit" dialog for the Records pages. A page lists its
 * fields (label, type, options, required) and gets a consistent form with validation and
 * error messages, without writing form code each time.
 *
 * Used by: admin-structure, admin-courses, admin-lecturers, admin-groups, admin-rooms pages.
 * Implements: FR-01 to FR-09 (maintain records), NFR-07 (required fields are checked).
 */
import { h, icon, modal, toast } from './ui.js';

/**
 * Open the dialog.
 * @param {object} o
 * @param {string} o.title for example "Add course"
 * @param {{key:string, label:string, type?:'text'|'number'|'select'|'textarea'|'email', options?:[string,string][], required?:boolean, hint?:string, min?:number, half?:boolean}[]} o.fields
 * @param {object} [o.values] current values when editing
 * @param {string} [o.saveLabel]
 * @param {(data:object) => Promise<void>} o.onSave throws {message} to show an error
 */
export function openRecordForm(o) {
  const values = o.values || {};
  const error = h('div', { class: 'note note-danger', role: 'alert', hidden: true });
  const inputs = {};

  const fieldEl = (f) => {
    const id = `rf-${f.key}`;
    let input;
    if (f.type === 'select') input = h('select', { id, class: 'select' }, f.options.map(([v, label]) => h('option', { value: v, selected: String(values[f.key] ?? '') === String(v) }, label)));
    else if (f.type === 'textarea') input = h('textarea', { id, class: 'textarea' }, values[f.key] ?? '');
    else input = h('input', { id, class: 'input', type: f.type || 'text', value: values[f.key] ?? '', min: f.min ?? null });
    inputs[f.key] = input;
    return h('div', { class: 'field' }, h('label', { for: id }, f.label, f.required ? null : h('span', { class: 'muted' }, ' (optional)')), input, f.hint ? h('span', { class: 'hint' }, f.hint) : null);
  };

  // Fields marked "half" sit side by side in pairs.
  const rows = [];
  for (let i = 0; i < o.fields.length; i++) {
    const f = o.fields[i];
    if (f.half && o.fields[i + 1]?.half) { rows.push(h('div', { class: 'form-row' }, fieldEl(f), fieldEl(o.fields[i + 1]))); i++; } else rows.push(fieldEl(f));
  }

  modal({
    title: o.title,
    body: h('form', { novalidate: true, onsubmit: (e) => e.preventDefault() }, error, rows),
    actions: [
      { label: 'Cancel', kind: 'ghost' },
      { label: o.saveLabel || 'Save', kind: 'primary', onClick: async () => {
        const data = {};
        for (const f of o.fields) {
          const raw = inputs[f.key].value.trim();
          if (f.required && !raw) { error.hidden = false; error.replaceChildren(icon('warn'), h('p', {}, `${f.label} is required.`)); inputs[f.key].focus(); return false; }
          if (f.type === 'number' && raw && (Number.isNaN(Number(raw)) || Number(raw) < (f.min ?? -Infinity))) { error.hidden = false; error.replaceChildren(icon('warn'), h('p', {}, `${f.label} must be a number${f.min != null ? ` of at least ${f.min}` : ''}.`)); return false; }
          data[f.key] = f.type === 'number' ? (raw === '' ? null : Number(raw)) : raw;
        }
        try { await o.onSave(data); } catch (err) { error.hidden = false; error.replaceChildren(icon('warn'), h('p', {}, err.message)); return false; }
        toast('Saved');
        return true;
      } },
    ],
  });
}
