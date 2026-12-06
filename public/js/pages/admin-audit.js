/**
 * admin-audit.js
 *
 * What it does: the audit log, a permanent record of important actions: who created, submitted,
 * approved, rejected, published or revised a timetable version, who changed records or
 * settings, and when. It can be searched and sorted.
 *
 * Used by: admin/audit.html (admin, officer)
 * Implements: NFR-11 (important actions traceable by user and date/time).
 */
import { api } from '../api.js';
import { renderLayout, pageHeader } from '../layout.js';
import { h, formatDateTime, setContent } from '../ui.js';
import { createTable } from '../table.js';

const user = await api.requireUser('admin', 'officer');
renderLayout({ area: 'staff', active: 'audit', user });
const main = document.getElementById('main');
const rows = await api.get('/api/audit');

/** "version.publish" to "Version publish". */
const actionLabel = (a) => { const t = a.replace('.', ' ').replace('_', ' '); return t[0].toUpperCase() + t.slice(1); };

const host = h('div');
setContent(main, pageHeader('Audit log', { sub: 'Every important action, with who did it and when. Entries cannot be edited.' }), host);
createTable(host, {
  columns: [
    { key: 'at', label: 'When', render: (r) => h('span', { class: 'mono text-sm' }, formatDateTime(r.at)) },
    { key: 'userName', label: 'Who' },
    { key: 'action', label: 'Action', render: (r) => actionLabel(r.action) },
    { key: 'target', label: 'On' },
    { key: 'details', label: 'Details', render: (r) => h('span', { class: 'text-sm muted' }, r.details) },
  ],
  rows, searchKeys: ['userName', 'action', 'target', 'details'], searchLabel: 'Search the log',
});
