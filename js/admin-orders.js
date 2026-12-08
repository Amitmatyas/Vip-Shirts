// VIP Shirts admin: orders (list, filters, full editor, manual orders) and manual gift vouchers.
// Uses the panel's globals: db, firebase, products, settings, getEffectivePrice, loadAllProducts, fetchGiftCards, emailjs.
(function () {
'use strict';

// ---------- helpers ----------
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
const esc = (v) => String(v == null ? '' : v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const num = (v) => { const n = parseFloat(v); return isFinite(n) ? n : 0; };
const r2 = (n) => Math.round(num(n) * 100) / 100;
const money = (n) => '₪' + r2(n).toLocaleString('he-IL', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const toDate = (v) => !v ? null : v.toDate ? v.toDate() : typeof v === 'number' ? new Date(v) : v.seconds ? new Date(v.seconds * 1000) : new Date(v);
const fmtDate = (d, withTime = true) => d ? d.toLocaleString('he-IL', withTime ? { day: 'numeric', month: 'numeric', year: '2-digit', hour: '2-digit', minute: '2-digit' } : { day: 'numeric', month: 'numeric', year: 'numeric' }) : '—';
const shortId = (id) => String(id || '').substring(0, 8).toUpperCase();
const FV = () => firebase.firestore.FieldValue;
const SITE = 'https://vipshirts.pages.dev';

function toast(msg, kind) {
    let host = $('#om-toasts');
    if (!host) { host = document.createElement('div'); host.id = 'om-toasts'; document.body.appendChild(host); }
    const t = document.createElement('div');
    t.className = 'om-toast' + (kind ? ' om-toast-' + kind : '');
    t.textContent = msg;
    host.appendChild(t);
    setTimeout(() => t.classList.add('out'), 3200);
    setTimeout(() => t.remove(), 3600);
}
function copy(text, btn) {
    navigator.clipboard.writeText(text).then(() => toast('הועתק'), () => prompt('העתק:', text));
}

// ---------- vocab ----------
const STATUSES = {
    new: 'חדשה', processing: 'בטיפול', shipped: 'נשלחה', completed: 'הושלמה', cancelled: 'בוטלה',
};
const OPEN = ['new', 'processing', 'shipped'];
const PAYMENTS = {
    paypal: 'PayPal', bit: 'ביט', paybox: 'פייבוקס', cash: 'מזומן', transfer: 'העברה בנקאית', credit: 'אשראי',
    admin_manual: 'ידנית', free_order: 'ללא תשלום', test_order: 'בדיקה',
};
const statusOf = (o) => (o.fulfillment && STATUSES[o.fulfillment]) ? o.fulfillment : (o.completed ? 'completed' : 'new');
// An order from the site counts as paid only if the server verified the payment with PayPal (o.payment);
// the admin's own "paid" switch (o.paid) always wins.
const isPaid = (o) => o.paid != null ? !!o.paid : o.payment ? !!o.payment.verified : ['paypal', 'free_order'].includes(o.paymentType);
const unverified = (o) => o.paid == null && o.payment && !o.payment.verified;
const counts = (o) => statusOf(o) !== 'cancelled' && o.paymentType !== 'test_order';
const itemsOf = (o) => Array.isArray(o.items) ? o.items : [];
const productById = (id) => (products || []).find((p) => p.id === id);
const productFor = (item) => (item.productId && productById(item.productId)) ||
    (products || []).find((p) => (p.name || '').trim() === (item.productName || item.name || '').trim());
const imgOf = (item) => { const p = productFor(item); return item.image || (p && p.image) || ''; };

// ---------- state ----------
let orders = [];
let loaded = false;
const filter = { tab: 'open', q: '', payment: '', from: '', to: '' };
const selected = new Set();

// ---------- list ----------
async function fetchOrders() {
    const list = $('#orders-list');
    if (!loaded) list.innerHTML = '<div class="om-empty">טוען הזמנות...</div>';
    try {
        const snap = await db.collection('orders').orderBy('orderDate', 'desc').get();
        orders = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
        loaded = true;
        for (const id of [...selected]) if (!orders.some((o) => o.id === id)) selected.delete(id);
        render();
        if (!products || !products.length) { try { await loadAllProducts(); render(); } catch (e) { /* the list works without them */ } }
    } catch (e) {
        console.error(e);
        list.innerHTML = '<div class="om-empty om-error">שגיאה בטעינת ההזמנות. רעננו את הדף.</div>';
    }
}
window.fetchOrders = fetchOrders;

function matches(o) {
    const st = statusOf(o);
    if (filter.tab === 'open' && !OPEN.includes(st)) return false;
    if (filter.tab !== 'open' && filter.tab !== 'all' && st !== filter.tab) return false;
    if (filter.payment && (o.paymentType || '') !== filter.payment) return false;
    const d = toDate(o.orderDate);
    if (filter.from && (!d || d < new Date(filter.from + 'T00:00'))) return false;
    if (filter.to && (!d || d > new Date(filter.to + 'T23:59:59'))) return false;
    if (filter.q) {
        const q = filter.q.toLowerCase().replace(/^#/, '');
        const hay = [o.id, o.customerName, o.customerEmail, o.customerPhone, o.customerAddress, o.orderNotes, o.adminStatus, o.trackingNumber,
            ...itemsOf(o).map((i) => i.productName || i.name)].join(' ').toLowerCase();
        const digits = q.replace(/\D/g, '');
        if (!hay.includes(q) && !(digits.length >= 4 && String(o.customerPhone || '').replace(/\D/g, '').includes(digits))) return false;
    }
    return true;
}
function filterUnpaid(o) { return !isPaid(o) && statusOf(o) !== 'cancelled'; }

function render() {
    renderStats();
    renderTabs();
    const list = $('#orders-list');
    const rows = orders.filter((o) => filter.tab === 'unpaid' ? (filterUnpaid(o) && matchesNoTab(o)) : matches(o));
    $('#om-sub').textContent = `${orders.length} הזמנות במערכת · מוצגות ${rows.length}`;
    renderBulk();
    if (!rows.length) {
        list.innerHTML = `<div class="om-empty">${filter.q || filter.payment || filter.from || filter.to ? 'אין הזמנות שמתאימות לסינון.' : filter.tab === 'open' ? 'אין הזמנות פתוחות.' : 'אין הזמנות כאן.'}</div>`;
        return;
    }
    const allSel = rows.every((o) => selected.has(o.id));
    list.innerHTML = `
        <div class="om-row om-row-head">
            <label class="om-check"><input type="checkbox" id="om-select-all" ${allSel ? 'checked' : ''} aria-label="בחר הכל"></label>
            <div>הזמנה</div><div>לקוח</div><div>פריטים</div><div>סכום</div><div>סטטוס</div><div></div>
        </div>
        ${rows.map(rowHtml).join('')}`;
    $('#om-select-all').addEventListener('change', (e) => { rows.forEach((o) => e.target.checked ? selected.add(o.id) : selected.delete(o.id)); render(); });
    $$('.om-row[data-id]', list).forEach((row) => {
        const id = row.dataset.id;
        row.addEventListener('click', (e) => { if (!e.target.closest('.om-stop')) openOrder(id); });
        row.addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.target === row) openOrder(id); });
        $('.om-row-check', row).addEventListener('change', (e) => { e.target.checked ? selected.add(id) : selected.delete(id); render(); });
        $('.om-status-select', row).addEventListener('change', (e) => setStatus([id], e.target.value));
        $('.om-act-invoice', row).addEventListener('click', () => copy(`${SITE}/invoice.html#${id}`));
        $('.om-act-delete', row).addEventListener('click', () => deleteOrders([id]));
    });
}
function matchesNoTab(o) { const t = filter.tab; filter.tab = 'all'; const r = matches(o); filter.tab = t; return r; }

function rowHtml(o) {
    const st = statusOf(o);
    const items = itemsOf(o);
    const qty = items.reduce((s, i) => s + (num(i.quantity) || 1), 0);
    const thumbs = items.slice(0, 3).map((i) => { const src = imgOf(i); return src ? `<img src="${esc(src)}" alt="" loading="lazy">` : `<span class="om-thumb-ph">${ico('shirt')}</span>`; }).join('');
    const names = items.map((i) => esc(i.productName || i.name || 'פריט')).slice(0, 2).join(' · ') + (items.length > 2 ? ` ועוד ${items.length - 2}` : '');
    const pay = PAYMENTS[o.paymentType] || o.paymentType || '—';
    return `
    <div class="om-row om-st-${st} ${selected.has(o.id) ? 'om-selected' : ''}" data-id="${esc(o.id)}" tabindex="0">
        <label class="om-check om-stop"><input type="checkbox" class="om-row-check" ${selected.has(o.id) ? 'checked' : ''} aria-label="בחר הזמנה"></label>
        <div class="om-c-id"><strong>#${shortId(o.id)}</strong><span>${fmtDate(toDate(o.orderDate))}</span></div>
        <div class="om-c-cust"><strong>${esc(o.customerName || 'ללא שם')}</strong><span dir="ltr">${esc(o.customerPhone || o.customerEmail || '')}</span></div>
        <div class="om-c-items"><div class="om-thumbs">${thumbs}</div><div class="om-items-text"><span>${names || '—'}</span><small>${qty} יח׳${o.orderNotes ? ` · ${ico('note')} הערה` : ''}${o.adminStatus ? ` · ${ico('lock')} פנימי` : ''}</small></div></div>
        <div class="om-c-total"><strong>${money(o.totalAmount)}</strong><span class="om-pay ${isPaid(o) ? '' : 'om-unpaid'}">${esc(pay)}${isPaid(o) ? (o.payment?.verified ? ` · ${ico('check')} אומת` : '') : unverified(o) ? ` · ${ico('alert')} תשלום לא אומת` : ' · לא שולם'}</span></div>
        <div class="om-c-status om-stop">
            <select class="om-status-select om-badge-${st}" aria-label="סטטוס">${Object.entries(STATUSES).map(([k, v]) => `<option value="${k}" ${k === st ? 'selected' : ''}>${v}</option>`).join('')}</select>
        </div>
        <div class="om-c-actions om-stop">
            <button type="button" class="om-icon-btn om-act-invoice" title="העתק קישור לחשבונית" aria-label="העתק קישור לחשבונית">${ico('link')}</button>
            <button type="button" class="om-icon-btn om-icon-danger om-act-delete" title="מחק הזמנה" aria-label="מחק הזמנה">${ico('trash')}</button>
        </div>
    </div>`;
}

function renderStats() {
    const now = new Date();
    const dayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
    let open = 0, today = 0, todayN = 0, month = 0, monthN = 0, unpaid = 0;
    for (const o of orders) {
        const st = statusOf(o), d = toDate(o.orderDate);
        if (OPEN.includes(st)) open++;
        if (!isPaid(o) && st !== 'cancelled') unpaid++;
        if (!counts(o) || !d) continue;
        if (d >= dayStart) { today += num(o.totalAmount); todayN++; }
        if (d >= monthStart) { month += num(o.totalAmount); monthN++; }
    }
    $('#om-stats').innerHTML = `
        <div class="om-stat"><span>הזמנות פתוחות</span><strong>${open}</strong></div>
        <div class="om-stat"><span>מכירות היום</span><strong>${money(today)}</strong><small>${todayN} הזמנות</small></div>
        <div class="om-stat"><span>מכירות החודש</span><strong>${money(month)}</strong><small>${monthN} הזמנות</small></div>
        <div class="om-stat"><span>ממוצע להזמנה החודש</span><strong>${money(monthN ? month / monthN : 0)}</strong></div>
        <div class="om-stat ${unpaid ? 'om-stat-warn' : ''}"><span>ממתינות לתשלום</span><strong>${unpaid}</strong></div>`;
}

function renderTabs() {
    const c = (fn) => orders.filter(fn).length;
    const tabs = [
        ['open', 'פתוחות', c((o) => OPEN.includes(statusOf(o)))],
        ['new', 'חדשות', c((o) => statusOf(o) === 'new')],
        ['processing', 'בטיפול', c((o) => statusOf(o) === 'processing')],
        ['shipped', 'נשלחו', c((o) => statusOf(o) === 'shipped')],
        ['completed', 'הושלמו', c((o) => statusOf(o) === 'completed')],
        ['unpaid', 'לא שולמו', c(filterUnpaid)],
        ['cancelled', 'בוטלו', c((o) => statusOf(o) === 'cancelled')],
        ['all', 'הכל', orders.length],
    ];
    $('#om-tabs').innerHTML = tabs.map(([k, label, n]) =>
        `<button type="button" role="tab" class="om-tab ${filter.tab === k ? 'active' : ''}" data-tab="${k}" aria-selected="${filter.tab === k}">${label}<span>${n}</span></button>`).join('');
    $$('.om-tab').forEach((b) => b.addEventListener('click', () => { filter.tab = b.dataset.tab; render(); }));
}

function renderBulk() {
    const bar = $('#om-bulk');
    bar.hidden = selected.size === 0;
    $('#om-bulk-count').textContent = `${selected.size} נבחרו`;
}

// ---------- status / delete ----------
function statusPatch(o, st) {
    const patch = { fulfillment: st, completed: st === 'completed' };
    if (st === 'completed' && !o.completed) patch.completedAt = FV().serverTimestamp();
    if (st === 'shipped' && !o.shippedAt) patch.shippedAt = FV().serverTimestamp();
    patch.history = [...(o.history || []), { at: Date.now(), text: `סטטוס: ${STATUSES[st]}` }];
    return patch;
}
async function setStatus(ids, st) {
    try {
        const batch = db.batch();
        ids.forEach((id) => { const o = orders.find((x) => x.id === id); if (o && statusOf(o) !== st) batch.update(db.collection('orders').doc(id), statusPatch(o, st)); });
        await batch.commit();
        toast(ids.length > 1 ? `${ids.length} הזמנות עודכנו ל"${STATUSES[st]}"` : `סטטוס עודכן: ${STATUSES[st]}`, 'ok');
        await fetchOrders();
    } catch (e) { console.error(e); toast('שגיאה בעדכון הסטטוס', 'err'); }
}
async function deleteOrders(ids) {
    const list = ids.map((id) => orders.find((o) => o.id === id)).filter(Boolean);
    if (!list.length) return false;
    const what = list.length === 1 ? `את הזמנה #${shortId(list[0].id)} של ${list[0].customerName || 'ללא שם'} (${money(list[0].totalAmount)})` : `${list.length} הזמנות`;
    if (!confirm(`למחוק ${what}?\n\nהמחיקה סופית ואי אפשר לשחזר אותה. קישור החשבונית יפסיק לעבוד.\nנקודות מועדון ויתרת שובר שנוצלו בהזמנה לא יוחזרו אוטומטית.`)) return false;
    try {
        const batch = db.batch();
        list.forEach((o) => batch.delete(db.collection('orders').doc(o.id)));
        await batch.commit();
        list.forEach((o) => selected.delete(o.id));
        toast(list.length === 1 ? 'ההזמנה נמחקה' : `${list.length} הזמנות נמחקו`, 'ok');
        await fetchOrders();
        return true;
    } catch (e) { console.error(e); toast('שגיאה במחיקה', 'err'); return false; }
}

// ---------- CSV ----------
function exportCsv() {
    const rows = orders.filter((o) => filter.tab === 'unpaid' ? (filterUnpaid(o) && matchesNoTab(o)) : matches(o));
    const head = ['מספר הזמנה', 'תאריך', 'סטטוס', 'שם', 'טלפון', 'אימייל', 'כתובת', 'פריטים', 'סכום מוצרים', 'משלוח', 'הנחה', 'סה"כ', 'אמצעי תשלום', 'שולם', 'קופון', 'מספר מעקב', 'הערות לקוח', 'הערה פנימית'];
    const cell = (v) => { const s = String(v == null ? '' : v); return /[",\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
    const lines = rows.map((o) => {
        const t = totalsOf(o);
        return [o.id, fmtDate(toDate(o.orderDate)), STATUSES[statusOf(o)], o.customerName, o.customerPhone, o.customerEmail, o.customerAddress,
            itemsOf(o).map((i) => `${i.quantity || 1}x ${i.productName || i.name}${optText(i) ? ' (' + optText(i) + ')' : ''}`).join(' | '),
            t.subtotal, t.shipping, t.discount, t.total, PAYMENTS[o.paymentType] || o.paymentType || '', isPaid(o) ? 'כן' : 'לא',
            o.appliedCoupon || '', o.trackingNumber || '', o.orderNotes || '', o.adminStatus || ''].map(cell).join(',');
    });
    const blob = new Blob(['﻿' + [head.map(cell).join(','), ...lines].join('\r\n')], { type: 'text/csv;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `vip-orders-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
    toast(`יוצאו ${rows.length} הזמנות`, 'ok');
}
const optText = (i) => i.selectedOptions ? Object.entries(i.selectedOptions).filter(([, v]) => v).map(([k, v]) => `${k}: ${v}`).join(', ') : '';

// ---------- totals ----------
function lineTotal(i) { return i.isFreebie ? 0 : r2(num(i.price) * (num(i.quantity) || 1)); }
function totalsOf(o) {
    const subtotal = r2(itemsOf(o).reduce((s, i) => s + lineTotal(i), 0));
    const shipping = r2(o.shippingCost);
    const total = r2(o.totalAmount);
    // Older orders have no discount field: whatever separates the items + shipping from what was charged
    // (coupon, gift card, points) is the discount, so saving one unchanged keeps its total exactly.
    const discount = o.discountAmount != null ? r2(o.discountAmount) : Math.max(0, r2(subtotal + shipping - total));
    return { subtotal, shipping, discount, total };
}
function shippingFor(items) {
    const s = settings && settings.Shipping;
    if (!s) return 0;
    let custom = 0, rest = [], sub = 0;
    for (const i of items) {
        if (i.isGiftCard) continue;
        const p = productFor(i);
        const cs = p && p.customShipping !== undefined && p.customShipping >= 0 ? p.customShipping : undefined;
        if (cs !== undefined) custom += cs * (num(i.quantity) || 1); else rest.push(i);
        sub += lineTotal(i);
    }
    let global = 0;
    if (rest.length) {
        const restSub = rest.reduce((a, i) => a + lineTotal(i), 0);
        if (s.Method === 'percentage') global = restSub * num(s.Value) / 100;
        else if (s.Method === 'per_item') global = num(s.Value) * rest.reduce((a, i) => a + (num(i.quantity) || 1), 0);
        else global = num(s.Value);
    }
    if (num(s.FreeThreshold) > 0 && sub >= num(s.FreeThreshold)) return 0;
    return r2(custom + global);
}

// ---------- receipt email (the same template the store sends after checkout) ----------
const RECEIPT = { service: 'service_pypll0n', template: 'vipshirts', key: 'f-U3pdugkQiavzAvU' };
async function sendReceipt(o) {
    const td = 'padding: 12px; border-bottom: 1px solid #eee; text-align: right; vertical-align: top;';
    const rows = itemsOf(o).map((i) => {
        const opts = optText(i);
        return `<tr><td style="${td}"><div style="font-weight: bold; margin-bottom: 4px;">${esc(i.productName || i.name || 'מוצר VIP')}${i.isFreebie ? ' <strong style="color: #28a745;">(מתנה)</strong>' : ''}</div>${opts ? `<div style="font-size: 13px; color: #666;">(${esc(opts)})</div>` : ''}</td>
        <td style="${td}">${num(i.quantity) || 1}</td><td style="${td}">₪${r2(i.isFreebie ? 0 : i.price).toFixed(2)}</td><td style="${td}">₪${lineTotal(i).toFixed(2)}</td></tr>`;
    }).join('');
    const t = totalsOf(o);
    const d = toDate(o.orderDate) || new Date();
    await emailjs.send(RECEIPT.service, RECEIPT.template, {
        to_email: o.customerEmail, to_name: o.customerName, name: o.customerName, email: o.customerEmail,
        phone: o.customerPhone || '', address: o.customerAddress || '', order_id: o.id,
        date: d.toLocaleDateString('he-IL', { year: 'numeric', month: 'long', day: 'numeric', hour: '2-digit', minute: '2-digit' }),
        products_list: rows, subtotal: t.subtotal.toFixed(2), coupon_code: o.appliedCoupon || '', discount_amount: t.discount.toFixed(2),
        shipping_cost: t.shipping.toFixed(2), total_amount: t.total.toFixed(2), order_notes: o.orderNotes || 'אין הערות',
    }, RECEIPT.key);
}
window.resendInvoiceEmail = async function (orderId) { const o = orders.find((x) => x.id === orderId); if (o) await sendReceipt(o); };

// ---------- editor ----------
let ed = null; // { id, orig, data, dirty }

function blankOrder() {
    return {
        customerName: '', customerEmail: '', customerPhone: '', customerAddress: '', clubMemberId: null,
        items: [], shippingCost: 0, discountAmount: 0, appliedCoupon: '', paymentType: 'admin_manual', paid: false,
        fulfillment: 'new', orderNotes: '', adminStatus: '', trackingNumber: '', history: [],
    };
}

async function openOrder(id, preset) {
    if (ed && ed.dirty && !confirm('יש שינויים שלא נשמרו. לסגור בלי לשמור?')) return;
    if (!products || !products.length) { try { await loadAllProducts(); } catch (e) { /* manual items still work */ } }
    let data;
    if (id) {
        const o = orders.find((x) => x.id === id);
        if (!o) return toast('ההזמנה לא נמצאה', 'err');
        data = JSON.parse(JSON.stringify(o));
        const t = totalsOf(o);
        data.discountAmount = t.discount;
        data.shippingCost = t.shipping;
        data.fulfillment = statusOf(o);
        data.paid = isPaid(o);
    } else {
        data = Object.assign(blankOrder(), preset || {});
    }
    data.items = itemsOf(data).map((i) => ({ ...i }));
    ed = { id: id || null, data, dirty: false, sendReceipt: !id };
    drawEditor();
    $('#om-drawer').classList.add('open');
    document.body.classList.add('om-locked');
    setTimeout(() => { const f = id ? $('#om-drawer .om-drawer-close') : $('#om-f-name'); f && f.focus(); }, 60);
}
window.openOrderEditor = openOrder;

function closeEditor(force) {
    if (!ed) return;
    if (!force && ed.dirty && !confirm('יש שינויים שלא נשמרו. לסגור בלי לשמור?')) return;
    ed = null;
    $('#om-drawer').classList.remove('open');
    document.body.classList.remove('om-locked');
}

function ensureDrawer() {
    if ($('#om-drawer')) return;
    const el = document.createElement('div');
    el.id = 'om-drawer';
    el.innerHTML = '<div class="om-drawer-backdrop"></div><aside class="om-drawer-panel" role="dialog" aria-modal="true" aria-labelledby="om-drawer-title"></aside>';
    document.body.appendChild(el);
    $('.om-drawer-backdrop', el).addEventListener('click', () => closeEditor());
    document.addEventListener('keydown', (e) => {
        if (!ed) return;
        if (e.key === 'Escape' && !$('#om-picker.open')) closeEditor();
        if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 's') { e.preventDefault(); saveOrder(); }
    });
}

function markDirty() { if (ed) { ed.dirty = true; const b = $('#om-save'); if (b) b.classList.add('om-pulse'); } }

function edTotals() {
    const d = ed.data;
    const subtotal = r2(d.items.reduce((s, i) => s + lineTotal(i), 0));
    const shipping = r2(d.shippingCost);
    const discount = r2(d.discountAmount);
    return { subtotal, shipping, discount, total: Math.max(0, r2(subtotal + shipping - discount)) };
}

function drawEditor() {
    ensureDrawer();
    const d = ed.data;
    const isNew = !ed.id;
    const date = toDate(d.orderDate);
    const panel = $('#om-drawer .om-drawer-panel');
    panel.innerHTML = `
    <header class="om-drawer-head">
        <div>
            <h3 id="om-drawer-title">${isNew ? 'הזמנה חדשה' : `הזמנה #${shortId(ed.id)}`}</h3>
            <p>${isNew ? 'הזמנה ידנית מהפאנל' : `${fmtDate(date)}${d.lastEditedAt ? ' · נערכה ' + fmtDate(toDate(d.lastEditedAt)) : ''}`}</p>
        </div>
        <select id="om-f-status" class="om-badge-${esc(d.fulfillment)}" aria-label="סטטוס">${Object.entries(STATUSES).map(([k, v]) => `<option value="${k}" ${k === d.fulfillment ? 'selected' : ''}>${v}</option>`).join('')}</select>
        <button type="button" class="om-drawer-close" aria-label="סגור">${ico('x')}</button>
    </header>
    <div class="om-drawer-body">
        <section class="om-card">
            <div class="om-card-title"><h4>לקוח</h4>${d.clubMemberId ? '<span class="om-chip om-chip-vip">חבר מועדון</span>' : ''}</div>
            <div class="om-grid2">
                <label class="om-field om-span2 om-ac-wrap">שם מלא<input id="om-f-name" value="${esc(d.customerName)}" autocomplete="off" placeholder="${isNew ? 'הקלידו שם, טלפון או אימייל לחיפוש לקוח קיים' : ''}"><div class="om-ac" id="om-ac" hidden></div></label>
                <label class="om-field">טלפון<input id="om-f-phone" type="tel" dir="ltr" value="${esc(d.customerPhone)}"></label>
                <label class="om-field">אימייל<input id="om-f-email" type="email" dir="ltr" value="${esc(d.customerEmail)}"></label>
                <label class="om-field om-span2">כתובת למשלוח<input id="om-f-address" value="${esc(d.customerAddress)}"></label>
            </div>
            ${!isNew && (d.customerPhone || d.customerEmail) ? `<div class="om-quick">
                ${d.customerPhone ? `<a class="om-link" href="https://wa.me/${esc(waPhone(d.customerPhone))}" target="_blank" rel="noopener">${ico('chat')} וואטסאפ</a><a class="om-link" href="tel:${esc(d.customerPhone)}">${ico('phone')} חיוג</a>` : ''}
                ${d.customerEmail ? `<a class="om-link" href="mailto:${esc(d.customerEmail)}">${ico('mail')} מייל</a>` : ''}
                <span class="om-muted">${customerHistory(d)}</span></div>` : ''}
        </section>

        <section class="om-card">
            <div class="om-card-title"><h4>פריטים</h4>
                <div class="om-card-actions">
                    <button type="button" class="btn btn-secondary om-sm" id="om-add-custom">${ico('plus')} פריט ידני</button>
                    <button type="button" class="btn btn-success om-sm" id="om-add-product">${ico('plus')} הוסף מוצר</button>
                </div>
            </div>
            <div id="om-items"></div>
        </section>

        <section class="om-card">
            <div class="om-card-title"><h4>תשלום וסיכום</h4></div>
            <div class="om-grid3">
                <label class="om-field">אמצעי תשלום<select id="om-f-payment">${Object.entries(PAYMENTS).map(([k, v]) => `<option value="${k}" ${k === d.paymentType ? 'selected' : ''}>${v}</option>`).join('')}${d.paymentType && !PAYMENTS[d.paymentType] ? `<option value="${esc(d.paymentType)}" selected>${esc(d.paymentType)}</option>` : ''}</select></label>
                <label class="om-field">משלוח (₪)<div class="om-inline"><input id="om-f-shipping" type="number" min="0" step="0.01" value="${r2(d.shippingCost)}"><button type="button" class="om-mini" id="om-calc-ship" title="חשב לפי הגדרות המשלוח של החנות">חשב</button></div></label>
                <label class="om-field">הנחה (₪)<input id="om-f-discount" type="number" min="0" step="0.01" value="${r2(d.discountAmount)}"></label>
                <label class="om-field">קוד קופון / שובר<input id="om-f-coupon" dir="ltr" value="${esc(d.appliedCoupon || '')}"></label>
                <label class="om-field">מספר מעקב משלוח<input id="om-f-tracking" dir="ltr" value="${esc(d.trackingNumber || '')}"></label>
                <label class="om-switch"><input type="checkbox" id="om-f-paid" ${d.paid ? 'checked' : ''}><span>שולם</span></label>
            </div>
            ${d.giftCardUsed ? `<p class="om-muted">שובר מתנה ${esc(d.giftCardUsed.code)} נוצל בהזמנה: ${money(d.giftCardUsed.amountUsed)}</p>` : ''}
            ${num(d.pointsUsed) ? `<p class="om-muted">נוצלו ${num(d.pointsUsed)} נקודות מועדון</p>` : ''}
            ${d.paypalOrderId ? `<p class="om-muted">מזהה PayPal: <span dir="ltr">${esc(d.paypalOrderId)}</span></p>` : ''}
            ${d.payment ? (d.payment.verified
                ? `<p class="om-pay-check om-pay-ok">${ico('check')} התשלום אומת מול PayPal: ${money(d.payment.paid || 0)} (לפי המחירים באתר: ${money(d.payment.due)})</p>`
                : `<div class="om-pay-check om-pay-bad"><strong>${ico('alert')} התשלום לא אומת. לפני משלוח, בדקו ב-PayPal שהכסף נכנס.</strong><ul>${(d.payment.problems || []).map((p) => `<li>${esc(p)}</li>`).join('')}</ul><span>לפי המחירים באתר ההזמנה עולה ${money(d.payment.due)}. אחרי בדיקה, סמנו "שולם".</span></div>`) : ''}
            <div class="om-totals" id="om-totals"></div>
        </section>

        <section class="om-card">
            <div class="om-card-title"><h4>הערות</h4></div>
            <div class="om-grid2">
                <label class="om-field">הערות הלקוח (מופיעות בחשבונית)<textarea id="om-f-notes" rows="3">${esc(d.orderNotes || '')}</textarea></label>
                <label class="om-field">הערה פנימית (רק למנהל)<textarea id="om-f-internal" rows="3">${esc(d.adminStatus || '')}</textarea></label>
            </div>
        </section>

        ${(d.history || []).length ? `<section class="om-card"><div class="om-card-title"><h4>היסטוריה</h4></div>
            <ol class="om-history">${[...d.history].reverse().map((h) => `<li><span>${fmtDate(new Date(h.at))}</span>${esc(h.text)}</li>`).join('')}</ol></section>` : ''}
    </div>
    <footer class="om-drawer-foot">
        ${isNew
            ? `<label class="om-switch"><input type="checkbox" id="om-f-send" ${ed.sendReceipt ? 'checked' : ''}><span>שלח קבלה ללקוח במייל</span></label>`
            : `<div class="om-foot-tools">
                <button type="button" class="btn btn-secondary om-sm" id="om-send">${ico('mail')} שלח קבלה במייל</button>
                <button type="button" class="btn btn-secondary om-sm" id="om-invoice-copy">${ico('link')} העתק קישור חשבונית</button>
                <a class="btn btn-secondary om-sm" id="om-invoice-open" href="${SITE}/invoice.html#${esc(ed.id)}" target="_blank" rel="noopener">${ico('external')} פתח חשבונית</a>
                <button type="button" class="btn btn-secondary om-sm" id="om-duplicate">${ico('copy')} שכפל הזמנה</button>
                <button type="button" class="btn btn-danger om-sm" id="om-delete">${ico('trash')} מחק הזמנה</button>
            </div>`}
        <div class="om-foot-main">
            <button type="button" class="btn btn-secondary" id="om-cancel">${isNew ? 'ביטול' : 'סגור'}</button>
            <button type="button" class="btn btn-primary" id="om-save">${isNew ? 'צור הזמנה' : 'שמור שינויים'}</button>
        </div>
    </footer>`;

    drawItems();
    drawTotals();

    $('.om-drawer-close', panel).addEventListener('click', () => closeEditor());
    $('#om-cancel').addEventListener('click', () => closeEditor());
    $('#om-save').addEventListener('click', saveOrder);
    const bind = (sel, key, fn = (v) => v) => $(sel).addEventListener('input', (e) => { d[key] = fn(e.target.value); markDirty(); if (['shippingCost', 'discountAmount'].includes(key)) drawTotals(); });
    bind('#om-f-name', 'customerName'); bind('#om-f-phone', 'customerPhone'); bind('#om-f-email', 'customerEmail'); bind('#om-f-address', 'customerAddress');
    bind('#om-f-shipping', 'shippingCost', num); bind('#om-f-discount', 'discountAmount', num);
    bind('#om-f-coupon', 'appliedCoupon'); bind('#om-f-tracking', 'trackingNumber');
    bind('#om-f-notes', 'orderNotes'); bind('#om-f-internal', 'adminStatus');
    $('#om-f-payment').addEventListener('change', (e) => { d.paymentType = e.target.value; if (['paypal', 'free_order'].includes(d.paymentType)) { d.paid = true; $('#om-f-paid').checked = true; } markDirty(); });
    $('#om-f-paid').addEventListener('change', (e) => { d.paid = e.target.checked; markDirty(); });
    $('#om-f-status').addEventListener('change', (e) => { d.fulfillment = e.target.value; e.target.className = 'om-badge-' + d.fulfillment; markDirty(); });
    $('#om-calc-ship').addEventListener('click', () => { d.shippingCost = shippingFor(d.items); $('#om-f-shipping').value = d.shippingCost; markDirty(); drawTotals(); });
    $('#om-add-product').addEventListener('click', () => openPicker(null));
    $('#om-add-custom').addEventListener('click', () => { d.items.push({ productId: null, productName: '', name: '', quantity: 1, price: 0, selectedOptions: null, isFreebie: false, originalPrice: null }); markDirty(); drawItems(); drawTotals(); const ins = $$('.om-item-name-input'); ins.length && ins[ins.length - 1].focus(); });
    if (isNew) {
        $('#om-f-send').addEventListener('change', (e) => { ed.sendReceipt = e.target.checked; });
        setupCustomerSearch();
    } else {
        $('#om-send').addEventListener('click', async () => {
            if (ed.dirty) return toast('שמרו קודם את השינויים, ואז שלחו קבלה', 'err');
            if (!d.customerEmail) return toast('אין אימייל להזמנה', 'err');
            if (!confirm(`לשלוח קבלה על הזמנה #${shortId(ed.id)} ל-${d.customerEmail}?`)) return;
            const b = $('#om-send'); b.disabled = true; b.textContent = 'שולח...';
            try {
                await sendReceipt({ ...d, id: ed.id, totalAmount: edTotals().total });
                await db.collection('orders').doc(ed.id).update({ history: [...(d.history || []), { at: Date.now(), text: `קבלה נשלחה ל-${d.customerEmail}` }] });
                toast('הקבלה נשלחה', 'ok'); ed.dirty = false; await fetchOrders(); openOrder(d.id || ed.id);
            } catch (e) { console.error(e); toast('שליחת המייל נכשלה', 'err'); b.disabled = false; b.innerHTML = ico('mail') + ' שלח קבלה במייל'; }
        });
        $('#om-invoice-copy').addEventListener('click', () => copy(`${SITE}/invoice.html#${ed.id}`));
        $('#om-duplicate').addEventListener('click', () => {
            const src = ed.data;
            const preset = { customerName: src.customerName, customerEmail: src.customerEmail, customerPhone: src.customerPhone, customerAddress: src.customerAddress,
                clubMemberId: src.clubMemberId || null, items: src.items.map((i) => ({ ...i })), shippingCost: src.shippingCost, discountAmount: 0, paymentType: 'admin_manual', paid: false };
            ed.dirty = false; openOrder(null, preset);
        });
        $('#om-delete').addEventListener('click', async () => { const id = ed.id; if (await deleteOrders([id])) closeEditor(true); });
    }
}

function waPhone(p) { let d = String(p).replace(/\D/g, ''); if (d.startsWith('0')) d = '972' + d.slice(1); return d; }
function customerHistory(d) {
    const key = (o) => (o.customerEmail || '').toLowerCase() || String(o.customerPhone || '').replace(/\D/g, '');
    const k = key(d);
    if (!k) return '';
    const mine = orders.filter((o) => key(o) === k && counts(o));
    if (mine.length <= 1) return 'לקוח חדש';
    return `${mine.length} הזמנות · ${money(mine.reduce((s, o) => s + num(o.totalAmount), 0))} סה״כ`;
}

function drawTotals() {
    const t = edTotals();
    $('#om-totals').innerHTML = `
        <div><span>סכום מוצרים</span><span>${money(t.subtotal)}</span></div>
        <div><span>משלוח</span><span>${money(t.shipping)}</span></div>
        ${t.discount ? `<div class="om-discount"><span>הנחה</span><span>−${money(t.discount)}</span></div>` : ''}
        <div class="om-grand"><span>סה״כ לתשלום</span><span>${money(t.total)}</span></div>`;
}

// One item row: product, its options (with their extra prices), quantity, unit price, gift toggle.
function drawItems() {
    const d = ed.data;
    const box = $('#om-items');
    if (!d.items.length) {
        box.innerHTML = '<div class="om-empty om-empty-sm">אין פריטים עדיין. הוסיפו מוצר מהקטלוג או פריט ידני.</div>';
        return;
    }
    box.innerHTML = d.items.map((i, idx) => {
        const p = productFor(i);
        const src = imgOf(i);
        const fields = (p && Array.isArray(p.customFields)) ? p.customFields : [];
        const sel = i.selectedOptions || {};
        const known = new Set(fields.map((f) => f.name));
        const optHtml = fields.map((f) => {
            const v = sel[f.name] || '';
            if (f.type === 'select') {
                const opts = (f.options || []).map((o) => `<option value="${esc(o.value)}" ${o.value === v ? 'selected' : ''}>${esc(o.value)}${num(o.extraPrice) ? ` (+₪${num(o.extraPrice)})` : ''}</option>`).join('');
                const missing = v && !(f.options || []).some((o) => o.value === v) ? `<option value="${esc(v)}" selected>${esc(v)}</option>` : '';
                return `<label class="om-opt">${esc(f.name)}${f.required ? ' *' : ''}<select data-idx="${idx}" data-field="${esc(f.name)}" class="om-opt-in"><option value="">—</option>${opts}${missing}</select></label>`;
            }
            return `<label class="om-opt">${esc(f.name)}${num(f.extraPrice) ? ` (+₪${num(f.extraPrice)})` : ''}<input data-idx="${idx}" data-field="${esc(f.name)}" class="om-opt-in" value="${esc(v)}"></label>`;
        }).join('') + Object.entries(sel).filter(([k]) => !known.has(k)).map(([k, v]) =>
            `<label class="om-opt">${esc(k)}<input data-idx="${idx}" data-field="${esc(k)}" class="om-opt-in" value="${esc(v)}"></label>`).join('');
        return `
        <div class="om-item ${i.isFreebie ? 'om-item-free' : ''}" data-idx="${idx}">
            <div class="om-item-img">${src ? `<img src="${esc(src)}" alt="">` : `<span>${ico('shirt')}</span>`}</div>
            <div class="om-item-main">
                <div class="om-item-top">
                    ${p ? `<strong>${esc(i.productName || i.name)}</strong>` : `<input class="om-item-name-input" data-idx="${idx}" value="${esc(i.productName || i.name || '')}" placeholder="שם הפריט">`}
                    <button type="button" class="om-mini om-swap" data-idx="${idx}">${p ? 'החלף מוצר' : 'בחר מהקטלוג'}</button>
                </div>
                ${optHtml ? `<div class="om-opts">${optHtml}</div>` : ''}
                ${!p ? `<div class="om-opts"><button type="button" class="om-mini om-add-opt" data-idx="${idx}">${ico('plus')} הוסף מאפיין (מידה, שם על החולצה...)</button></div>` : ''}
                <div class="om-item-bottom">
                    <div class="om-qty"><button type="button" class="om-qty-btn" data-idx="${idx}" data-d="-1" aria-label="הפחת">−</button><input type="number" min="1" class="om-qty-in" data-idx="${idx}" value="${num(i.quantity) || 1}" aria-label="כמות"><button type="button" class="om-qty-btn" data-idx="${idx}" data-d="1" aria-label="הוסף">+</button></div>
                    <label class="om-price">מחיר ליח׳ ₪<input type="number" min="0" step="0.01" class="om-price-in" data-idx="${idx}" value="${r2(i.price)}" ${i.isFreebie ? 'disabled' : ''}></label>
                    <label class="om-switch om-switch-sm"><input type="checkbox" class="om-free-in" data-idx="${idx}" ${i.isFreebie ? 'checked' : ''}><span>מתנה</span></label>
                    <strong class="om-line">${money(lineTotal(i))}</strong>
                </div>
            </div>
            <div class="om-item-tools">
                <button type="button" class="om-icon-btn om-dup" data-idx="${idx}" title="שכפל פריט" aria-label="שכפל פריט">${ico('copy')}</button>
                <button type="button" class="om-icon-btn om-icon-danger om-del" data-idx="${idx}" title="הסר פריט" aria-label="הסר פריט">${ico('trash')}</button>
            </div>
        </div>`;
    }).join('');

    const changed = () => { markDirty(); drawTotals(); };
    const item = (el) => d.items[+el.dataset.idx];
    $$('.om-opt-in', box).forEach((el) => el.addEventListener('change', () => {
        const i = item(el); const p = productFor(i);
        const before = extrasOf(p, i.selectedOptions);
        i.selectedOptions = { ...(i.selectedOptions || {}), [el.dataset.field]: el.value };
        if (!el.value) delete i.selectedOptions[el.dataset.field];
        const after = extrasOf(p, i.selectedOptions);
        if (after !== before) { i.price = r2(num(i.price) - before + after); drawItems(); }
        changed();
    }));
    $$('.om-item-name-input', box).forEach((el) => el.addEventListener('input', () => { const i = item(el); i.productName = i.name = el.value; markDirty(); }));
    $$('.om-qty-in', box).forEach((el) => el.addEventListener('input', () => { item(el).quantity = Math.max(1, parseInt(el.value, 10) || 1); updateLine(el); changed(); }));
    $$('.om-qty-btn', box).forEach((el) => el.addEventListener('click', () => { const i = item(el); i.quantity = Math.max(1, (num(i.quantity) || 1) + +el.dataset.d); drawItems(); changed(); }));
    $$('.om-price-in', box).forEach((el) => el.addEventListener('input', () => { item(el).price = num(el.value); updateLine(el); changed(); }));
    $$('.om-free-in', box).forEach((el) => el.addEventListener('change', () => {
        const i = item(el); i.isFreebie = el.checked;
        if (!el.checked && !num(i.price)) { const p = productFor(i); if (p) i.price = r2(getEffectivePrice(p) + extrasOf(p, i.selectedOptions)); }
        drawItems(); changed();
    }));
    $$('.om-del', box).forEach((el) => el.addEventListener('click', () => { d.items.splice(+el.dataset.idx, 1); drawItems(); changed(); }));
    $$('.om-dup', box).forEach((el) => el.addEventListener('click', () => { const i = item(el); d.items.splice(+el.dataset.idx + 1, 0, JSON.parse(JSON.stringify(i))); drawItems(); changed(); }));
    $$('.om-swap', box).forEach((el) => el.addEventListener('click', () => openPicker(+el.dataset.idx)));
    $$('.om-add-opt', box).forEach((el) => el.addEventListener('click', () => {
        const k = (prompt('שם המאפיין (למשל: מידה, שם על החולצה, מספר):') || '').trim();
        if (!k) return;
        const i = item(el); i.selectedOptions = { ...(i.selectedOptions || {}), [k]: '' }; drawItems(); markDirty();
        const inputs = $$(`.om-opt-in[data-idx="${el.dataset.idx}"]`); inputs.length && inputs[inputs.length - 1].focus();
    }));
}
function updateLine(el) {
    const row = el.closest('.om-item'); const i = ed.data.items[+el.dataset.idx];
    $('.om-line', row).textContent = money(lineTotal(i));
}
function extrasOf(p, sel) {
    if (!p || !Array.isArray(p.customFields) || !sel) return 0;
    let x = 0;
    for (const f of p.customFields) {
        const v = sel[f.name];
        if (!v) continue;
        x += num(f.extraPrice);
        if (f.type === 'select') { const o = (f.options || []).find((o) => o.value === v); if (o) x += num(o.extraPrice); }
    }
    return x;
}

// ---------- product picker ----------
let pickTarget = null;
function openPicker(idx) {
    pickTarget = idx;
    let el = $('#om-picker');
    if (!el) {
        el = document.createElement('div');
        el.id = 'om-picker';
        el.innerHTML = `<div class="om-picker-box" role="dialog" aria-modal="true" aria-label="בחירת מוצר">
            <div class="om-picker-head"><input type="search" id="om-pick-q" placeholder="חיפוש מוצר..." autocomplete="off"><button type="button" class="om-drawer-close" id="om-pick-close" aria-label="סגור">${ico('x')}</button></div>
            <div class="om-picker-grid" id="om-pick-grid"></div></div>`;
        document.body.appendChild(el);
        el.addEventListener('click', (e) => { if (e.target === el) closePicker(); });
        $('#om-pick-close').addEventListener('click', closePicker);
        $('#om-pick-q').addEventListener('input', drawPicker);
        el.addEventListener('keydown', (e) => { if (e.key === 'Escape') { e.stopPropagation(); closePicker(); } if (e.key === 'Enter') { const f = $('.om-pick', el); f && f.click(); } });
    }
    $('#om-pick-q').value = '';
    drawPicker();
    el.classList.add('open');
    setTimeout(() => $('#om-pick-q').focus(), 30);
}
function closePicker() { const el = $('#om-picker'); if (el) el.classList.remove('open'); }
function drawPicker() {
    const q = $('#om-pick-q').value.trim().toLowerCase();
    const list = (products || []).filter((p) => !p.hidden && (!q || [p.name, p.description, ...(p.categories || []), ...(p.subCategories || [])].join(' ').toLowerCase().includes(q))).slice(0, 60);
    $('#om-pick-grid').innerHTML = list.length ? list.map((p) => `
        <button type="button" class="om-pick" data-id="${esc(p.id)}">
            ${p.image ? `<img src="${esc(p.image)}" alt="" loading="lazy">` : `<span class="om-thumb-ph">${ico('shirt')}</span>`}
            <span>${esc(p.name)}</span><strong>${money(getEffectivePrice(p))}</strong>
        </button>`).join('') : '<div class="om-empty om-empty-sm">לא נמצאו מוצרים</div>';
    $$('.om-pick').forEach((b) => b.addEventListener('click', () => pick(productById(b.dataset.id))));
}
function pick(p) {
    if (!p || !ed) return;
    const base = { productId: p.id, productName: p.name, name: p.name, price: r2(getEffectivePrice(p)), originalPrice: p.price > getEffectivePrice(p) ? p.price : null, selectedOptions: {}, isFreebie: false };
    if (pickTarget == null) ed.data.items.push({ ...base, quantity: 1 });
    else { const old = ed.data.items[pickTarget]; ed.data.items[pickTarget] = { ...base, quantity: old.quantity || 1, isFreebie: !!old.isFreebie, price: old.isFreebie ? 0 : base.price }; }
    closePicker(); markDirty(); drawItems(); drawTotals();
}

// ---------- customer search (new orders) ----------
let members = null;
async function loadMembers() {
    if (members) return members;
    try { const s = await db.collection('ClubMembers').get(); members = s.docs.map((d) => ({ id: d.id, ...d.data() })); } catch (e) { members = []; }
    return members;
}
function setupCustomerSearch() {
    const input = $('#om-f-name'), box = $('#om-ac');
    loadMembers();
    let timer;
    input.addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(async () => {
        const q = input.value.trim().toLowerCase();
        if (q.length < 2) { box.hidden = true; return; }
        const seen = new Set(), res = [];
        const add = (c) => { const k = (c.email || '').toLowerCase() + '|' + String(c.phone || '').replace(/\D/g, ''); if (seen.has(k)) return; seen.add(k); res.push(c); };
        for (const m of await loadMembers()) if ([m.name, m.email, m.phone].join(' ').toLowerCase().includes(q)) add({ name: m.name, email: m.email, phone: m.phone, address: m.address, memberId: m.id });
        for (const o of orders) if ([o.customerName, o.customerEmail, o.customerPhone].join(' ').toLowerCase().includes(q)) add({ name: o.customerName, email: o.customerEmail, phone: o.customerPhone, address: o.customerAddress, memberId: o.clubMemberId || null });
        if (!res.length) { box.hidden = true; return; }
        box.innerHTML = res.slice(0, 6).map((c, k) => `<button type="button" data-k="${k}"><strong>${esc(c.name || 'ללא שם')}</strong>${c.memberId ? ' <span class="om-chip om-chip-vip">מועדון</span>' : ''}<span dir="ltr">${esc(c.phone || '')} ${esc(c.email || '')}</span></button>`).join('');
        box.hidden = false;
        $$('button', box).forEach((b) => b.addEventListener('mousedown', (e) => {
            e.preventDefault();
            const c = res[+b.dataset.k], d = ed.data;
            Object.assign(d, { customerName: c.name || '', customerEmail: c.email || '', customerPhone: c.phone || '', customerAddress: c.address || d.customerAddress, clubMemberId: c.memberId || null });
            box.hidden = true; markDirty(); drawEditor();
        }));
    }, 120); });
    input.addEventListener('blur', () => setTimeout(() => { box.hidden = true; }, 150));
}

// ---------- save ----------
async function saveOrder() {
    if (!ed) return;
    const d = ed.data, isNew = !ed.id;
    const btn = $('#om-save');
    if (!d.customerName.trim()) { toast('חסר שם לקוח', 'err'); $('#om-f-name').focus(); return; }
    if (!d.items.length) { toast('הוסיפו לפחות פריט אחד', 'err'); return; }
    if (d.items.some((i) => !(i.productName || i.name || '').trim())) { toast('לכל פריט צריך שם', 'err'); return; }
    if (d.customerEmail && !/^\S+@\S+\.\S+$/.test(d.customerEmail.trim())) { toast('כתובת האימייל לא תקינה', 'err'); $('#om-f-email').focus(); return; }
    const t = edTotals();
    const items = d.items.map((i) => ({
        productId: i.productId || null, productName: (i.productName || i.name || '').trim(), name: (i.productName || i.name || '').trim(),
        quantity: Math.max(1, parseInt(i.quantity, 10) || 1), price: i.isFreebie ? 0 : r2(i.price), originalPrice: i.originalPrice || null,
        selectedOptions: i.selectedOptions && Object.keys(i.selectedOptions).length ? Object.fromEntries(Object.entries(i.selectedOptions).filter(([, v]) => v)) : null,
        isFreebie: !!i.isFreebie,
    }));
    const fields = {
        customerName: d.customerName.trim(), customerEmail: (d.customerEmail || '').trim(), customerPhone: (d.customerPhone || '').trim(), customerAddress: (d.customerAddress || '').trim(),
        items, subtotal: t.subtotal, shippingCost: t.shipping, discountAmount: t.discount, totalAmount: t.total,
        appliedCoupon: (d.appliedCoupon || '').trim() || null, paymentType: d.paymentType, paid: !!d.paid,
        orderNotes: (d.orderNotes || '').trim() || null, adminStatus: (d.adminStatus || '').trim(), trackingNumber: (d.trackingNumber || '').trim() || null,
    };
    btn.disabled = true; btn.textContent = 'שומר...';
    try {
        if (isNew) {
            const ref = await db.collection('orders').add({
                ...fields, clubMemberId: d.clubMemberId || null, pointsUsed: 0, couponDetails: null, giftCardUsed: null, paypalOrderId: null,
                orderDate: FV().serverTimestamp(), status: 'completed', completed: false, fulfillment: d.fulfillment, createdByAdmin: true,
                history: [{ at: Date.now(), text: 'ההזמנה נוצרה ידנית בפאנל' }],
            });
            // The server always opens new orders as not completed; apply the chosen status after.
            if (d.fulfillment === 'completed') await db.collection('orders').doc(ref.id).update({ completed: true, completedAt: FV().serverTimestamp() });
            let msg = `הזמנה #${shortId(ref.id)} נוצרה`;
            if (ed.sendReceipt && fields.customerEmail) {
                try {
                    await sendReceipt({ ...fields, id: ref.id, orderDate: new Date() });
                    await db.collection('orders').doc(ref.id).update({ history: [{ at: Date.now() - 1, text: 'ההזמנה נוצרה ידנית בפאנל' }, { at: Date.now(), text: `קבלה נשלחה ל-${fields.customerEmail}` }] });
                    msg += ' והקבלה נשלחה';
                } catch (e) { console.error(e); toast('ההזמנה נוצרה, אבל שליחת הקבלה נכשלה', 'err'); }
            }
            toast(msg, 'ok');
            ed.dirty = false;
            filter.tab = OPEN.includes(d.fulfillment) ? 'open' : 'all';
            await fetchOrders();
            openOrder(ref.id);
        } else {
            const orig = orders.find((o) => o.id === ed.id) || {};
            const notes = [];
            if (statusOf(orig) !== d.fulfillment) notes.push(`סטטוס: ${STATUSES[d.fulfillment]}`);
            if (JSON.stringify(itemsOf(orig)) !== JSON.stringify(items)) notes.push('פריטים עודכנו');
            if (r2(orig.totalAmount) !== t.total) notes.push(`סכום שונה מ-${money(orig.totalAmount)} ל-${money(t.total)}`);
            if (isPaid(orig) !== fields.paid) notes.push(fields.paid ? 'סומנה כשולמה' : 'סומנה כלא שולמה');
            if (!notes.length) notes.push('פרטים עודכנו');
            const patch = { ...fields, lastEditedAt: FV().serverTimestamp(), fulfillment: d.fulfillment, completed: d.fulfillment === 'completed',
                history: [...(orig.history || []), { at: Date.now(), text: notes.join(' · ') }] };
            if (d.fulfillment === 'completed' && !orig.completed) patch.completedAt = FV().serverTimestamp();
            if (d.fulfillment === 'shipped' && !orig.shippedAt) patch.shippedAt = FV().serverTimestamp();
            await db.collection('orders').doc(ed.id).update(patch);
            toast('ההזמנה נשמרה', 'ok');
            ed.dirty = false;
            const id = ed.id;
            await fetchOrders();
            openOrder(id);
        }
    } catch (e) {
        console.error(e);
        toast('השמירה נכשלה: ' + (e.message || 'שגיאה'), 'err');
        btn.disabled = false; btn.textContent = isNew ? 'צור הזמנה' : 'שמור שינויים';
    }
}

// ---------- gift vouchers: create manually ----------
const GIFT = { service: 'service_rgddgik', key: 'txz5kyfLVTI4Bef77' };
function giftCode() {
    const c = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789', r = crypto.getRandomValues(new Uint32Array(8));
    const part = (o) => Array.from(r.slice(o, o + 4), (x) => c[x % c.length]).join('');
    return `VIP-${part(0)}-${part(4)}`;
}
function openGiftCreator() {
    let el = $('#om-gift');
    if (!el) { el = document.createElement('div'); el.id = 'om-gift'; document.body.appendChild(el); el.addEventListener('click', (e) => { if (e.target === el) el.classList.remove('open'); }); }
    el.innerHTML = `<form class="om-picker-box om-gift-box" role="dialog" aria-modal="true" aria-labelledby="om-gift-title" novalidate>
        <div class="om-picker-head"><h3 id="om-gift-title">שובר מתנה חדש</h3><button type="button" class="om-drawer-close" data-close aria-label="סגור">${ico('x')}</button></div>
        <div class="om-gift-body">
            <div class="om-field">סכום
                <div class="om-amounts">${[100, 150, 200, 250, 300, 500].map((a) => `<button type="button" class="om-amount" data-a="${a}">₪${a}</button>`).join('')}</div>
                <input type="number" id="og-amount" min="1" max="5000" step="1" placeholder="או סכום אחר" required>
            </div>
            <div class="om-grid2">
                <label class="om-field">שם המקבל<input id="og-rname" required></label>
                <label class="om-field">טלפון המקבל<input id="og-rphone" type="tel" dir="ltr"></label>
                <label class="om-field om-span2">אימייל המקבל<input id="og-remail" type="email" dir="ltr"></label>
                <label class="om-field">שם השולח<input id="og-sname" value="VIP Shirts"></label>
                <label class="om-field">אימייל השולח<input id="og-semail" type="email" dir="ltr"></label>
                <label class="om-field om-span2">ברכה<textarea id="og-msg" rows="2"></textarea></label>
                <label class="om-field">קוד השובר<div class="om-inline"><input id="og-code" dir="ltr" value="${giftCode()}" required><button type="button" class="om-mini" id="og-regen" title="קוד חדש" aria-label="קוד חדש">${ico('refresh')}</button></div></label>
                <label class="om-field">סוג<select id="og-pay"><option value="admin_gift">מתנה מהחנות</option><option value="cash">שולם במזומן</option><option value="bit">שולם בביט</option><option value="paybox">שולם בפייבוקס</option><option value="transfer">שולם בהעברה</option><option value="credit">שולם באשראי</option></select></label>
            </div>
            <label class="om-switch"><input type="checkbox" id="og-send"><span>שלח את השובר למקבל במייל</span></label>
            <p class="om-muted" id="og-err" role="alert"></p>
        </div>
        <div class="om-drawer-foot"><div class="om-foot-main"><button type="button" class="btn btn-secondary" data-close>ביטול</button><button type="submit" class="btn btn-primary" id="og-save">צור שובר</button></div></div>
    </form>`;
    el.classList.add('open');
    const f = $('form', el);
    $$('[data-close]', el).forEach((b) => b.addEventListener('click', () => el.classList.remove('open')));
    $$('.om-amount', el).forEach((b) => b.addEventListener('click', () => { $('#og-amount').value = b.dataset.a; $$('.om-amount', el).forEach((x) => x.classList.toggle('active', x === b)); }));
    $('#og-amount').addEventListener('input', () => $$('.om-amount', el).forEach((x) => x.classList.toggle('active', x.dataset.a === $('#og-amount').value)));
    $('#og-regen').addEventListener('click', () => { $('#og-code').value = giftCode(); });
    $('#og-remail').addEventListener('input', (e) => { $('#og-send').checked = !!e.target.value.trim(); });
    el.addEventListener('keydown', (e) => { if (e.key === 'Escape') el.classList.remove('open'); });
    setTimeout(() => $('#og-amount').focus(), 30);
    f.addEventListener('submit', async (e) => {
        e.preventDefault();
        const err = $('#og-err'); err.textContent = '';
        const amount = r2($('#og-amount').value);
        const code = $('#og-code').value.trim().toUpperCase();
        const g = {
            code, amount, remainingAmount: amount, status: 'active', redemptions: [],
            recipientName: $('#og-rname').value.trim(), recipientPhone: $('#og-rphone').value.trim(), recipientEmail: $('#og-remail').value.trim(),
            senderName: $('#og-sname').value.trim() || 'VIP Shirts', senderEmail: $('#og-semail').value.trim(), senderPhone: '', senderAddress: '',
            message: $('#og-msg').value.trim(), paymentType: $('#og-pay').value, paypalOrderId: null, createdByAdmin: true,
        };
        const send = $('#og-send').checked;
        g.deliveryMethod = send ? 'email' : 'link';
        if (!(amount > 0 && amount <= 5000)) { err.textContent = 'סכום בין 1 ל-5,000 ₪'; return $('#og-amount').focus(); }
        if (!g.recipientName) { err.textContent = 'חסר שם המקבל'; return $('#og-rname').focus(); }
        if (code.length < 8) { err.textContent = 'קוד השובר צריך לפחות 8 תווים'; return $('#og-code').focus(); }
        if (send && !/^\S+@\S+\.\S+$/.test(g.recipientEmail)) { err.textContent = 'כדי לשלוח במייל צריך אימייל תקין למקבל'; return $('#og-remail').focus(); }
        const btn = $('#og-save'); btn.disabled = true; btn.textContent = 'יוצר...';
        try {
            const dup = await db.collection('GiftCards').where('code', '==', code).get();
            if (!dup.empty) { err.textContent = 'הקוד הזה כבר קיים. לחצו על כפתור הרענון ליד הקוד כדי לקבל קוד חדש.'; btn.disabled = false; btn.textContent = 'צור שובר'; return; }
            const ref = await db.collection('GiftCards').add({ ...g, createdAt: FV().serverTimestamp() });
            const link = `${SITE}/gift.html#${encodeURIComponent(code)}`;
            let sent = null;
            if (send) {
                try {
                    await emailjs.send(GIFT.service, 'gift', { to_email: g.recipientEmail, recipient_name: g.recipientName, sender_name: g.senderName,
                        amount: amount.toFixed(2), gift_code: code, gift_message: g.message, gift_link: link }, GIFT.key);
                    sent = true;
                } catch (x) { console.error(x); sent = false; }
            }
            $('.om-gift-body', el).innerHTML = `<div class="om-gift-done">
                <div class="om-gift-check">${ico('check')}</div><h4>השובר נוצר</h4>
                <div class="om-gift-code" dir="ltr">${esc(code)}</div>
                <p>${money(amount)} ל${esc(g.recipientName)}</p>
                ${sent === true ? `<p class="om-ok">נשלח במייל ל-${esc(g.recipientEmail)}</p>` : sent === false ? '<p class="om-bad">שליחת המייל נכשלה. שלחו את הקישור ידנית.</p>' : ''}
                <div class="om-inline om-center"><button type="button" class="btn btn-secondary om-sm" id="og-copy-link">${ico('link')} העתק קישור לשובר</button><button type="button" class="btn btn-secondary om-sm" id="og-copy-code">${ico('copy')} העתק קוד</button>${g.recipientPhone ? `<a class="btn btn-secondary om-sm" target="_blank" rel="noopener" href="https://wa.me/${esc(waPhone(g.recipientPhone))}?text=${encodeURIComponent(`היי ${g.recipientName}, קיבלת שובר מתנה של ${amount} ₪ ל-VIP Shirts!\n${link}`)}">${ico('chat')} שלח בוואטסאפ</a>` : ''}</div>
            </div>`;
            $('.om-drawer-foot', el).innerHTML = '<div class="om-foot-main"><button type="button" class="btn btn-primary" data-close>סיום</button></div>';
            $$('[data-close]', el).forEach((b) => b.addEventListener('click', () => el.classList.remove('open')));
            $('#og-copy-link').addEventListener('click', () => copy(link));
            $('#og-copy-code').addEventListener('click', () => copy(code));
            if (typeof fetchGiftCards === 'function') fetchGiftCards(typeof currentGiftCardSearchTerm !== 'undefined' ? currentGiftCardSearchTerm : '');
        } catch (x) { console.error(x); err.textContent = 'יצירת השובר נכשלה: ' + (x.message || ''); btn.disabled = false; btn.textContent = 'צור שובר'; }
    });
}
window.openGiftCreator = openGiftCreator;

// ---------- wiring ----------
function init() {
    const pay = $('#om-payment');
    pay.innerHTML = '<option value="">כל אמצעי התשלום</option>' + Object.entries(PAYMENTS).map(([k, v]) => `<option value="${k}">${v}</option>`).join('');
    $('#om-bulk-status').innerHTML = Object.entries(STATUSES).map(([k, v]) => `<option value="${k}">${v}</option>`).join('');
    let t;
    $('#om-search').addEventListener('input', (e) => { clearTimeout(t); t = setTimeout(() => { filter.q = e.target.value.trim(); render(); }, 150); });
    pay.addEventListener('change', (e) => { filter.payment = e.target.value; render(); });
    $('#om-from').addEventListener('change', (e) => { filter.from = e.target.value; render(); });
    $('#om-to').addEventListener('change', (e) => { filter.to = e.target.value; render(); });
    $('#om-new').addEventListener('click', () => openOrder(null));
    $('#om-export').addEventListener('click', exportCsv);
    $('#om-bulk-apply').addEventListener('click', () => setStatus([...selected], $('#om-bulk-status').value));
    $('#om-bulk-delete').addEventListener('click', () => deleteOrders([...selected]));
    $('#om-bulk-clear').addEventListener('click', () => { selected.clear(); render(); });

    // "New gift voucher" button in the gift cards section.
    const gh = $('#giftcards-section .content-header');
    if (gh && !$('#om-gift-new')) {
        gh.classList.add('om-head');
        gh.insertAdjacentHTML('beforeend', '<button class="btn btn-success" id="om-gift-new" type="button">' + ico('plus') + ' שובר חדש</button>');
        $('#om-gift-new').addEventListener('click', openGiftCreator);
    }
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
