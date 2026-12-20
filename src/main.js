import './style.css'

const STORAGE_KEY = 'licne-finansije.transactions'

const CATEGORIES = {
  income: ['Plata', 'Honorari', 'Poklon', 'Ostalo'],
  expense: ['Hrana', 'Stanovanje', 'Prevoz', 'Računi', 'Zdravlje', 'Zabava', 'Ostalo'],
}

const MONTHS = [
  'januar',
  'februar',
  'mart',
  'april',
  'maj',
  'jun',
  'jul',
  'avgust',
  'septembar',
  'oktobar',
  'novembar',
  'decembar',
]

const state = {
  view: 'day',
  cursor: todayISO(),
  editingId: null,
  transactions: loadTransactions(),
}

const els = {
  tabs: document.querySelectorAll('.tab'),
  prev: document.querySelector('#prev-period'),
  next: document.querySelector('#next-period'),
  periodLabel: document.querySelector('#period-label'),
  sumIncome: document.querySelector('#sum-income'),
  sumExpense: document.querySelector('#sum-expense'),
  sumBalance: document.querySelector('#sum-balance'),
  form: document.querySelector('#transaction-form'),
  formTitle: document.querySelector('#form-title'),
  formError: document.querySelector('#form-error'),
  submitBtn: document.querySelector('#submit-btn'),
  cancelEdit: document.querySelector('#cancel-edit'),
  id: document.querySelector('#transaction-id'),
  type: document.querySelector('#type'),
  amount: document.querySelector('#amount'),
  category: document.querySelector('#category'),
  date: document.querySelector('#date'),
  description: document.querySelector('#description'),
  viewRoot: document.querySelector('#view-root'),
}

function todayISO() {
  return toISODate(new Date())
}

function toISODate(date) {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

function parseISODate(value) {
  const [year, month, day] = value.split('-').map(Number)
  return new Date(year, month - 1, day)
}

function loadTransactions() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    const parsed = raw ? JSON.parse(raw) : []
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

function saveTransactions() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state.transactions))
}

function formatMoney(amount) {
  return new Intl.NumberFormat('sr-RS', {
    style: 'currency',
    currency: 'RSD',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount)
}

function formatDayLabel(iso) {
  const date = parseISODate(iso)
  return `${date.getDate()}. ${MONTHS[date.getMonth()]} ${date.getFullYear()}.`
}

function formatMonthLabel(iso) {
  const date = parseISODate(iso)
  return `${MONTHS[date.getMonth()]} ${date.getFullYear()}.`
}

function formatYearLabel(iso) {
  return `${parseISODate(iso).getFullYear()}.`
}

function parseAmount(value) {
  let normalized = String(value).trim().replace(/\s/g, '')
  if (normalized.includes(',') && normalized.includes('.')) {
    normalized = normalized.replace(/\./g, '').replace(',', '.')
  } else if (normalized.includes(',')) {
    normalized = normalized.replace(',', '.')
  }
  const amount = Number(normalized)
  return Number.isFinite(amount) ? amount : NaN
}

function periodBounds() {
  const date = parseISODate(state.cursor)
  if (state.view === 'day') {
    return { start: state.cursor, end: state.cursor }
  }
  if (state.view === 'month') {
    const start = toISODate(new Date(date.getFullYear(), date.getMonth(), 1))
    const end = toISODate(new Date(date.getFullYear(), date.getMonth() + 1, 0))
    return { start, end }
  }
  return {
    start: `${date.getFullYear()}-01-01`,
    end: `${date.getFullYear()}-12-31`,
  }
}

function transactionsInPeriod() {
  const { start, end } = periodBounds()
  return state.transactions
    .filter((item) => item.date >= start && item.date <= end)
    .sort((a, b) => b.date.localeCompare(a.date) || b.id.localeCompare(a.id))
}

function totals(items) {
  return items.reduce(
    (acc, item) => {
      if (item.type === 'income') acc.income += item.amount
      else acc.expense += item.amount
      return acc
    },
    { income: 0, expense: 0 },
  )
}

function fillCategories(type, selected) {
  const options = CATEGORIES[type]
  els.category.innerHTML = options
    .map((name) => `<option value="${name}">${name}</option>`)
    .join('')
  els.category.value = options.includes(selected) ? selected : options[0]
}

function showError(message) {
  els.formError.hidden = !message
  els.formError.textContent = message || ''
}

function resetForm() {
  state.editingId = null
  els.id.value = ''
  els.type.value = 'expense'
  els.amount.value = ''
  els.description.value = ''
  els.date.value = state.cursor
  fillCategories('expense')
  els.formTitle.textContent = 'Nova transakcija'
  els.submitBtn.textContent = 'Dodaj'
  els.cancelEdit.hidden = true
  showError('')
}

function startEdit(id) {
  const item = state.transactions.find((entry) => entry.id === id)
  if (!item) return
  state.editingId = id
  els.id.value = item.id
  els.type.value = item.type
  els.amount.value = String(item.amount).replace('.', ',')
  fillCategories(item.type, item.category)
  els.date.value = item.date
  els.description.value = item.description
  els.formTitle.textContent = 'Izmena transakcije'
  els.submitBtn.textContent = 'Sačuvaj izmene'
  els.cancelEdit.hidden = false
  showError('')
  els.amount.focus()
  window.scrollTo({ top: 0, behavior: 'smooth' })
}

function shiftPeriod(direction) {
  const date = parseISODate(state.cursor)
  if (state.view === 'day') date.setDate(date.getDate() + direction)
  else if (state.view === 'month') date.setMonth(date.getMonth() + direction)
  else date.setFullYear(date.getFullYear() + direction)
  state.cursor = toISODate(date)
  if (!state.editingId) els.date.value = state.cursor
  render()
}

function periodLabel() {
  if (state.view === 'day') return formatDayLabel(state.cursor)
  if (state.view === 'month') return formatMonthLabel(state.cursor)
  return formatYearLabel(state.cursor)
}

function escapeHtml(value) {
  return String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
}

function transactionRow(item) {
  const sign = item.type === 'income' ? '+' : '−'
  return `
    <li class="tx ${item.type}">
      <div>
        <strong>${escapeHtml(item.category)}</strong>
        <span>${escapeHtml(item.description || 'Bez opisa')} · ${formatDayLabel(item.date)}</span>
      </div>
      <div class="tx-side">
        <em>${sign}${formatMoney(item.amount)}</em>
        <div class="tx-actions">
          <button type="button" class="link-btn" data-edit="${item.id}">Izmeni</button>
          <button type="button" class="link-btn danger" data-delete="${item.id}">Obriši</button>
        </div>
      </div>
    </li>
  `
}

function emptyState(text) {
  return `<p class="empty">${text}</p>`
}

function renderDay(items) {
  if (!items.length) {
    els.viewRoot.innerHTML = `<h3>Transakcije za dan</h3>${emptyState('Nema unosa za ovaj dan.')}`
    return
  }
  els.viewRoot.innerHTML = `
    <h3>Transakcije za dan</h3>
    <ul class="tx-list">${items.map(transactionRow).join('')}</ul>
  `
}

function categoryBreakdown(items) {
  const expenses = items.filter((item) => item.type === 'expense')
  const totalExpense = expenses.reduce((sum, item) => sum + item.amount, 0)
  if (!expenses.length) return emptyState('Nema rashoda za raspodelu po kategorijama.')

  const grouped = CATEGORIES.expense
    .map((name) => ({
      name,
      amount: expenses.filter((item) => item.category === name).reduce((sum, item) => sum + item.amount, 0),
    }))
    .filter((row) => row.amount > 0)
    .sort((a, b) => b.amount - a.amount)

  return `
    <ul class="bars">
      ${grouped
        .map((row) => {
          const percent = totalExpense ? Math.round((row.amount / totalExpense) * 100) : 0
          return `
            <li>
              <div class="bar-head">
                <span>${row.name}</span>
                <strong>${formatMoney(row.amount)} · ${percent}%</strong>
              </div>
              <div class="bar"><span style="width:${percent}%"></span></div>
            </li>
          `
        })
        .join('')}
    </ul>
  `
}

function renderMonth(items) {
  const byDay = new Map()
  for (const item of items) {
    if (!byDay.has(item.date)) byDay.set(item.date, [])
    byDay.get(item.date).push(item)
  }

  const dayBlocks = [...byDay.entries()]
    .sort((a, b) => b[0].localeCompare(a[0]))
    .map(([date, dayItems]) => {
      const dayTotals = totals(dayItems)
      return `
        <section class="day-block">
          <header>
            <h4>${formatDayLabel(date)}</h4>
            <span>${formatMoney(dayTotals.income - dayTotals.expense)}</span>
          </header>
          <ul class="tx-list">${dayItems.map(transactionRow).join('')}</ul>
        </section>
      `
    })
    .join('')

  els.viewRoot.innerHTML = `
    <h3>Rashodi po kategorijama</h3>
    ${categoryBreakdown(items)}
    <h3>Transakcije po danima</h3>
    ${items.length ? dayBlocks : emptyState('Nema unosa za ovaj mesec.')}
  `
}

function renderYear(items) {
  const year = parseISODate(state.cursor).getFullYear()
  const rows = MONTHS.map((name, index) => {
    const monthItems = items.filter((item) => parseISODate(item.date).getMonth() === index)
    const monthTotals = totals(monthItems)
    return {
      name,
      index,
      income: monthTotals.income,
      expense: monthTotals.expense,
      balance: monthTotals.income - monthTotals.expense,
      count: monthItems.length,
    }
  })

  els.viewRoot.innerHTML = `
    <h3>Pregled po mesecima</h3>
    <div class="table-wrap">
      <table>
        <thead>
          <tr>
            <th>Mesec</th>
            <th>Prihodi</th>
            <th>Rashodi</th>
            <th>Saldo</th>
          </tr>
        </thead>
        <tbody>
          ${rows
            .map(
              (row) => `
                <tr class="${row.count ? 'has-data' : ''}" data-month="${row.index}">
                  <td>${row.name}</td>
                  <td>${formatMoney(row.income)}</td>
                  <td>${formatMoney(row.expense)}</td>
                  <td class="${row.balance < 0 ? 'neg' : 'pos'}">${formatMoney(row.balance)}</td>
                </tr>
              `,
            )
            .join('')}
        </tbody>
      </table>
    </div>
    <p class="hint">Klikni na mesec da otvoriš mesečni pregled za ${year}.</p>
  `
}

function render() {
  const items = transactionsInPeriod()
  const sums = totals(items)
  const balance = sums.income - sums.expense

  els.periodLabel.textContent = periodLabel()
  els.sumIncome.textContent = formatMoney(sums.income)
  els.sumExpense.textContent = formatMoney(sums.expense)
  els.sumBalance.textContent = formatMoney(balance)
  els.sumBalance.classList.toggle('neg', balance < 0)
  els.sumBalance.classList.toggle('pos', balance >= 0)

  els.tabs.forEach((tab) => {
    tab.classList.toggle('is-active', tab.dataset.view === state.view)
  })

  if (state.view === 'day') renderDay(items)
  else if (state.view === 'month') renderMonth(items)
  else renderYear(items)
}

els.tabs.forEach((tab) => {
  tab.addEventListener('click', () => {
    state.view = tab.dataset.view
    render()
  })
})

els.prev.addEventListener('click', () => shiftPeriod(-1))
els.next.addEventListener('click', () => shiftPeriod(1))

els.type.addEventListener('change', () => {
  fillCategories(els.type.value)
})

els.cancelEdit.addEventListener('click', () => {
  resetForm()
})

els.form.addEventListener('submit', (event) => {
  event.preventDefault()
  const amount = parseAmount(els.amount.value)
  const date = els.date.value
  const type = els.type.value
  const category = els.category.value
  const description = els.description.value.trim()

  if (!date) {
    showError('Izaberi datum.')
    return
  }
  if (!Number.isFinite(amount) || amount <= 0) {
    showError('Unesi iznos veći od nule.')
    return
  }

  if (state.editingId) {
    state.transactions = state.transactions.map((item) =>
      item.id === state.editingId ? { ...item, type, amount, category, date, description } : item,
    )
  } else {
    state.transactions.push({
      id: crypto.randomUUID(),
      type,
      amount,
      category,
      date,
      description,
    })
  }

  saveTransactions()
  state.cursor = date
  resetForm()
  render()
})

els.viewRoot.addEventListener('click', (event) => {
  const editId = event.target.closest('[data-edit]')?.dataset.edit
  const deleteId = event.target.closest('[data-delete]')?.dataset.delete
  const monthIndex = event.target.closest('[data-month]')?.dataset.month

  if (editId) {
    startEdit(editId)
    return
  }

  if (deleteId) {
    const confirmed = window.confirm('Obrisati ovu transakciju?')
    if (!confirmed) return
    state.transactions = state.transactions.filter((item) => item.id !== deleteId)
    saveTransactions()
    if (state.editingId === deleteId) resetForm()
    render()
    return
  }

  if (monthIndex !== undefined && state.view === 'year') {
    const date = parseISODate(state.cursor)
    date.setMonth(Number(monthIndex), 1)
    state.cursor = toISODate(date)
    state.view = 'month'
    if (!state.editingId) els.date.value = state.cursor
    render()
  }
})

fillCategories('expense')
els.date.value = state.cursor
render()
