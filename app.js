/* Main app logic */
const currencyInput = document.getElementById('currencySymbol');
const saveCurrencyBtn = document.getElementById('saveCurrency');
const totalIncomeEl = document.getElementById('totalIncome');
const totalExpenseEl = document.getElementById('totalExpense');
const totalProfitEl = document.getElementById('totalProfit');
const entriesBody = document.getElementById('entriesBody');
const incomeForm = document.getElementById('incomeForm');
const expenseForm = document.getElementById('expenseForm');
const fromDateEl = document.getElementById('fromDate');
const toDateEl = document.getElementById('toDate');
const applyFiltersBtn = document.getElementById('applyFilters');
const clearFiltersBtn = document.getElementById('clearFilters');
const exportBtn = document.getElementById('exportJson');
const importInput = document.getElementById('importJson');
const wipeAllBtn = document.getElementById('wipeAll');
const installBtn = document.getElementById('installBtn');

let deferredPrompt = null;

// PWA install prompt
window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  deferredPrompt = e;
  installBtn.hidden = false;
});
installBtn?.addEventListener('click', async () => {
  if (!deferredPrompt) return;
  deferredPrompt.prompt();
  await deferredPrompt.userChoice;
  deferredPrompt = null;
  installBtn.hidden = true;
});

// Currency symbol storage
function loadCurrency() {
  const cur = localStorage.getItem('currencySymbol') || 'ر.س';
  currencyInput.value = cur;
  return cur;
}
function saveCurrency() {
  localStorage.setItem('currencySymbol', currencyInput.value || 'ر.س');
  render();
}
saveCurrencyBtn.addEventListener('click', saveCurrency);
document.addEventListener('DOMContentLoaded', loadCurrency);

// Utility: format amount
function fmt(amount) {
  const sym = currencyInput.value || 'ر.س';
  const formatted = Number(amount).toLocaleString('ar-EG', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  return `${sym} ${formatted}`;
}

// Handle forms
function grabFormData(form) {
  const fd = new FormData(form);
  const type = fd.get('type');
  const amount = parseFloat(fd.get('amount'));
  const date = fd.get('date');
  const note = fd.get('note')?.trim() || '';
  const category = fd.get('category')?.trim() || '';
  if (!date || isNaN(amount) || amount < 0) return null;
  // normalize date to YYYY-MM-DD
  return { type, amount: Number(amount), date, note, category, createdAt: new Date().toISOString() };
}

incomeForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  const entry = grabFormData(incomeForm);
  if (!entry) return alert('تأكد من إدخال المبلغ والتاريخ بشكل صحيح');
  await addEntry(entry);
  incomeForm.reset();
  await render();
});

expenseForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  const entry = grabFormData(expenseForm);
  if (!entry) return alert('تأكد من إدخال المبلغ والتاريخ بشكل صحيح');
  entry.amount = Math.abs(entry.amount);
  await addEntry(entry);
  expenseForm.reset();
  await render();
});

// Filters
applyFiltersBtn.addEventListener('click', render);
clearFiltersBtn.addEventListener('click', () => {
  fromDateEl.value = '';
  toDateEl.value = '';
  render();
});

// Export / Import
exportBtn.addEventListener('click', async () => {
  const data = await getAllEntries();
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'restaurant-entries.json';
  a.click();
  URL.revokeObjectURL(url);
});

importInput.addEventListener('change', async (e) => {
  const file = e.target.files?.[0];
  if (!file) return;
  try {
    const text = await file.text();
    const items = JSON.parse(text);
    if (!Array.isArray(items)) throw new Error('ملف غير صالح');
    for (const it of items) {
      const entry = {
        type: it.type === 'expense' ? 'expense' : 'income',
        amount: Math.abs(Number(it.amount)) || 0,
        date: (it.date || '').slice(0,10),
        note: (it.note || '').toString().slice(0,100),
        category: (it.category || '').toString().slice(0,40),
        createdAt: it.createdAt || new Date().toISOString()
      };
      if (entry.date && entry.amount > 0) await addEntry(entry);
    }
    alert('تم الاستيراد بنجاح');
    await render();
  } catch (err) {
    console.error(err);
    alert('تعذر استيراد الملف');
  } finally {
    importInput.value = '';
  }
});

wipeAllBtn.addEventListener('click', async () => {
  if (confirm('سيتم حذف جميع السجلات نهائياً. هل أنت متأكد؟')) {
    await clearAll();
    await render();
  }
});

// Render table and KPIs
async function render() {
  const all = await getAllEntries();
  const from = fromDateEl.value ? new Date(fromDateEl.value) : null;
  const to = toDateEl.value ? new Date(toDateEl.value) : null;
  if (to) { to.setDate(to.getDate() + 1); } // include end day

  const filtered = all.filter(e => {
    const d = new Date(e.date + 'T00:00:00');
    if (from && d < from) return false;
    if (to && d >= to) return false;
    return true;
  }).sort((a,b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));

  let income = 0, expense = 0;
  for (const e of filtered) {
    if (e.type === 'income') income += e.amount;
    else expense += e.amount;
  }
  totalIncomeEl.textContent = fmt(income);
  totalExpenseEl.textContent = fmt(expense);
  totalProfitEl.textContent = fmt(income - expense);

  // Build table rows
  entriesBody.innerHTML = '';
  for (const e of filtered) {
    const tr = document.createElement('tr');
    const typeTd = document.createElement('td');
    const badge = document.createElement('span');
    badge.className = 'badge ' + (e.type === 'income' ? 'income' : 'expense');
    badge.textContent = e.type === 'income' ? 'دخل' : 'مشتريات';
    typeTd.appendChild(badge);

    const amtTd = document.createElement('td');
    amtTd.textContent = fmt(e.amount);

    const dateTd = document.createElement('td');
    dateTd.textContent = e.date;

    const catTd = document.createElement('td');
    catTd.textContent = e.category || '—';

    const noteTd = document.createElement('td');
    noteTd.textContent = e.note || '—';

    const actTd = document.createElement('td');
    const delBtn = document.createElement('button');
    delBtn.className = 'btn danger';
    delBtn.textContent = 'حذف';
    delBtn.addEventListener('click', async () => {
      if (confirm('حذف هذا السجل؟')) {
        await deleteEntry(e.id);
        await render();
      }
    });
    actTd.appendChild(delBtn);

    tr.appendChild(typeTd);
    tr.appendChild(amtTd);
    tr.appendChild(dateTd);
    tr.appendChild(catTd);
    tr.appendChild(noteTd);
    tr.appendChild(actTd);
    entriesBody.appendChild(tr);
  }
}

document.addEventListener('DOMContentLoaded', render);


// ================== Invoices Logic ==================
const invoicesBody = document.getElementById('invoicesBody');
const newInvoiceBtn = document.getElementById('newInvoice');
const invoiceDialog = document.getElementById('invoiceDialog');
const invoiceForm = document.getElementById('invoiceForm');
const addItemBtn = document.getElementById('addItem');
const itemsBody = document.getElementById('itemsBody');
const cancelInvoiceBtn = document.getElementById('cancelInvoice');

function nextInvoiceNumber() {
  const n = parseInt(localStorage.getItem('invoiceNumber') || '1001', 10);
  localStorage.setItem('invoiceNumber', String(n + 1));
  return n;
}
function peekInvoiceNumber() {
  return parseInt(localStorage.getItem('invoiceNumber') || '1001', 10);
}

function addItemRow(item = { name:'', qty:1, price:0 }) {
  const tr = document.createElement('tr');
  const nameTd = document.createElement('td');
  const qtyTd = document.createElement('td');
  const priceTd = document.createElement('td');
  const totalTd = document.createElement('td');
  const delTd = document.createElement('td');

  const nameIn = document.createElement('input'); nameIn.type='text'; nameIn.value=item.name; nameIn.placeholder='اسم الصنف';
  const qtyIn = document.createElement('input'); qtyIn.type='number'; qtyIn.min='0'; qtyIn.step='0.01'; qtyIn.value=item.qty;
  const priceIn = document.createElement('input'); priceIn.type='number'; priceIn.min='0'; priceIn.step='0.01'; priceIn.value=item.price;
  const delBtn = document.createElement('button'); delBtn.className='btn danger'; delBtn.type='button'; delBtn.textContent='حذف';

  function recalc() {
    const sum = (parseFloat(qtyIn.value||0) * parseFloat(priceIn.value||0)) || 0;
    totalTd.textContent = fmt(sum);
  }
  qtyIn.addEventListener('input', recalc);
  priceIn.addEventListener('input', recalc);
  recalc();
  delBtn.addEventListener('click', () => tr.remove());

  nameTd.appendChild(nameIn);
  qtyTd.appendChild(qtyIn);
  priceTd.appendChild(priceIn);
  delTd.appendChild(delBtn);

  tr.appendChild(nameTd);
  tr.appendChild(qtyTd);
  tr.appendChild(priceTd);
  tr.appendChild(totalTd);
  tr.appendChild(delTd);
  itemsBody.appendChild(tr);
}

async function renderInvoices() {
  const invs = await getAllInvoices();
  invs.sort((a,b)=> a.date < b.date ? -1 : a.date > b.date ? 1 : 0);
  invoicesBody.innerHTML = '';
  for (const inv of invs) {
    const tr = document.createElement('tr');
    const nTd = document.createElement('td'); nTd.textContent = inv.number;
    const dTd = document.createElement('td'); dTd.textContent = inv.date;
    const cTd = document.createElement('td'); cTd.textContent = inv.customer || '—';
    const tTd = document.createElement('td'); tTd.textContent = fmt(inv.grandTotal);
    const aTd = document.createElement('td');
    const printBtn = document.createElement('button'); printBtn.className='btn'; printBtn.textContent='طباعة';
    const delBtn = document.createElement('button'); delBtn.className='btn danger'; delBtn.textContent='حذف';
    printBtn.addEventListener('click', () => printInvoice(inv));
    delBtn.addEventListener('click', async () => {
      if (confirm('حذف هذه الفاتورة؟')) {
        await deleteInvoice(inv.id);
        await renderInvoices();
      }
    });
    aTd.appendChild(printBtn); aTd.appendChild(document.createTextNode(' ')); aTd.appendChild(delBtn);
    tr.appendChild(nTd); tr.appendChild(dTd); tr.appendChild(cTd); tr.appendChild(tTd); tr.appendChild(aTd);
    invoicesBody.appendChild(tr);
  }
}

// Open dialog
newInvoiceBtn?.addEventListener('click', () => {
  // reset form
  invoiceForm.reset();
  itemsBody.innerHTML = '';
  addItemRow();
  addItemRow();
  const today = new Date().toISOString().slice(0,10);
  invoiceForm.elements['date'].value = today;
  invoiceForm.elements['number'].value = String(peekInvoiceNumber());
  invoiceDialog.showModal();
});
addItemBtn?.addEventListener('click', ()=> addItemRow());
cancelInvoiceBtn?.addEventListener('click', ()=> invoiceDialog.close());

invoiceForm?.addEventListener('submit', async (e) => {
  e.preventDefault();
  // Collect data
  const fd = new FormData(invoiceForm);
  const bizName = (fd.get('bizName')||'').toString().trim();
  const bizInfo = (fd.get('bizInfo')||'').toString().trim();
  const customer = (fd.get('customer')||'').toString().trim();
  const date = (fd.get('date')||'').toString();
  const number = (fd.get('number')||'').toString().trim();
  const tax = Math.max(0, parseFloat(fd.get('tax')||0));
  const discount = Math.max(0, parseFloat(fd.get('discount')||0));

  const items = [];
  let subTotal = 0;
  for (const tr of itemsBody.querySelectorAll('tr')) {
    const [nameIn, qtyIn, priceIn] = tr.querySelectorAll('input');
    const name = nameIn.value.trim();
    const qty = Math.abs(parseFloat(qtyIn.value||0));
    const price = Math.abs(parseFloat(priceIn.value||0));
    const total = qty * price;
    if (!name || qty<=0 || price<0) continue;
    items.push({ name, qty, price, total });
    subTotal += total;
  }
  const taxValue = subTotal * (tax/100);
  const grandTotal = Math.max(0, subTotal + taxValue - discount);
  const currency = currencyInput.value || 'ر.س';

  if (!bizName || !date || !number || items.length === 0) {
    alert('يرجى تعبئة الحقول الأساسية وإضافة صنف واحد على الأقل');
    return;
  }

  // Build invoice object
  const inv = {
    bizName, bizInfo, customer, date, number, tax, discount, currency,
    items, subTotal, taxValue, grandTotal, createdAt: new Date().toISOString()
  };

  // Save invoice
  const id = await addInvoice(inv);
  inv.id = id;

  // Auto add income entry
  await addEntry({ type:'income', amount: grandTotal, date, note:`فاتورة رقم ${number} (${customer||'عميل'})`, category:'مبيعات', createdAt: new Date().toISOString() });

  // Increase invoice counter
  nextInvoiceNumber();

  // Close dialog, refresh UI, and print
  invoiceDialog.close();
  await render();
  await renderInvoices();
  printInvoice(inv);
});

function printInvoice(inv) {
  const w = window.open('', '_blank');
  const rows = inv.items.map((it, i)=>`
    <tr>
      <td>${i+1}</td>
      <td>${escapeHtml(it.name)}</td>
      <td>${it.qty}</td>
      <td>${inv.currency} ${Number(it.price).toLocaleString('ar-EG', {minimumFractionDigits:2, maximumFractionDigits:2})}</td>
      <td>${inv.currency} ${Number(it.total).toLocaleString('ar-EG', {minimumFractionDigits:2, maximumFractionDigits:2})}</td>
    </tr>
  `).join('');

  const html = `<!doctype html>
<html lang="ar" dir="rtl">
<head>
  <meta charset="utf-8">
  <title>فاتورة ${escapeHtml(inv.number)}</title>
  <link rel="stylesheet" href="invoices.css">
</head>
<body>
  <div class="invoice">
    <div class="header">
      <div>
        <h1>${escapeHtml(inv.bizName)}</h1>
        <div>${escapeHtml(inv.bizInfo || '')}</div>
      </div>
      <div style="text-align:left;">
        <div class="badge">فاتورة</div>
        <div>رقم: ${escapeHtml(inv.number)}</div>
        <div>التاريخ: ${escapeHtml(inv.date)}</div>
      </div>
    </div>

    <div style="margin-bottom: 12px;">
      <strong>إلى:</strong> ${escapeHtml(inv.customer || '—')}
    </div>

    <table>
      <thead>
        <tr>
          <th>#</th>
          <th>الصنف</th>
          <th>الكمية</th>
          <th>سعر الوحدة</th>
          <th>المجموع</th>
        </tr>
      </thead>
      <tbody>
        ${rows}
      </tbody>
      <tfoot>
        <tr><td colspan="4" style="text-align:left;">الإجمالي الفرعي</td><td>${inv.currency} ${inv.subTotal.toLocaleString('ar-EG', {minimumFractionDigits:2, maximumFractionDigits:2})}</td></tr>
        <tr><td colspan="4" style="text-align:left;">ضريبة (${inv.tax}%)</td><td>${inv.currency} ${inv.taxValue.toLocaleString('ar-EG', {minimumFractionDigits:2, maximumFractionDigits:2})}</td></tr>
        <tr><td colspan="4" style="text-align:left;">خصم</td><td>${inv.currency} ${inv.discount.toLocaleString('ar-EG', {minimumFractionDigits:2, maximumFractionDigits:2})}</td></tr>
        <tr><td colspan="4" style="text-align:left;">الإجمالي المستحق</td><td>${inv.currency} ${inv.grandTotal.toLocaleString('ar-EG', {minimumFractionDigits:2, maximumFractionDigits:2})}</td></tr>
      </tfoot>
    </table>

    <div class="no-print" style="margin-top: 16px; display:flex; gap:8px; justify-content:flex-end;">
      <button onclick="window.print()">طباعة</button>
      <button onclick="window.close()">إغلاق</button>
    </div>
  </div>
</body>
</html>`;
  w.document.open();
  w.document.write(html);
  w.document.close();
}

function escapeHtml(s) {
  return (s||'').toString().replace(/[&<>"']/g, (m)=>({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' }[m]));
}

// Initial list
document.addEventListener('DOMContentLoaded', renderInvoices);
