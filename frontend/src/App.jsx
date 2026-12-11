import { useEffect, useState } from 'react'
import { Link, NavLink, Outlet, Route, Routes, useNavigate, useParams } from 'react-router-dom'
import { api, formatDate, formatPrice } from './api.js'

function BrandMark() {
  return (
    <span className="brand-mark" aria-hidden="true">
      <svg viewBox="0 0 40 40" fill="none">
        <rect x="2" y="2" width="36" height="36" rx="12" fill="currentColor" />
        <path d="M20 11v18M11 20h18" stroke="white" strokeWidth="3.5" strokeLinecap="round" />
      </svg>
    </span>
  )
}

function Layout() {
  return (
    <div className="app-shell">
      <header className="topbar">
        <Link className="brand" to="/">
          <BrandMark />
          <span className="brand-copy"><strong>Аптека</strong><small>УЧЁТ ИНВЕНТАРЯ</small></span>
        </Link>
        <nav className="primary-nav" aria-label="Главная навигация">
          <NavLink to="/" end>Обзор</NavLink>
          <NavLink to="/search">Поиск лекарств</NavLink>
        </nav>
        <Link className="button button-primary top-action" to="/medicines/new"><span aria-hidden="true">＋</span> Добавить лекарство</Link>
      </header>
      <main className="page-container"><Outlet /></main>
      <footer className="site-footer"><span>Система учёта лекарств</span><span>Вариант 6 · Лабораторные работы 1–2</span></footer>
    </div>
  )
}

function PageTitle({ eyebrow, title, subtitle, action }) {
  return (
    <div className="page-title-row">
      <div>
        {eyebrow && <div className="eyebrow">{eyebrow}</div>}
        <h1>{title}</h1>
        {subtitle && <p className="page-subtitle">{subtitle}</p>}
      </div>
      {action}
    </div>
  )
}

function Notice({ children, variant = 'error' }) {
  return <div className={`notice notice-${variant}`} role={variant === 'error' ? 'alert' : 'status'}>{children}</div>
}

function Loading({ label = 'Загружаем данные…' }) {
  return <div className="loading-state"><span className="spinner" />{label}</div>
}

function StatCard({ label, value, note, tone = 'mint', icon }) {
  return (
    <article className="stat-card">
      <div className={`stat-icon stat-${tone}`} aria-hidden="true">{icon}</div>
      <div className="stat-content"><span>{label}</span><strong>{value}</strong><small>{note}</small></div>
    </article>
  )
}

function StockLabel({ quantity }) {
  if (quantity === 0) return <span className="stock-label stock-empty">Нет в наличии</span>
  if (quantity < 20) return <span className="stock-label stock-low">Мало · {quantity} шт.</span>
  return <span className="stock-label stock-good">{quantity} шт.</span>
}

function Dashboard() {
  const [overview, setOverview] = useState(null)
  const [page, setPage] = useState(null)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)
  const [pageNumber, setPageNumber] = useState(0)
  const pageSize = 8

  async function loadDashboard() {
    setLoading(true)
    setError('')
    try {
      const [summary, medicines] = await Promise.all([
        api.getOverview(),
        api.listMedicines({ skip: pageNumber * pageSize, limit: pageSize, sort_by: 'name' }),
      ])
      setOverview(summary)
      setPage(medicines)
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { loadDashboard() }, [pageNumber])

  async function removeMedicine(id, name) {
    if (!window.confirm(`Удалить «${name}» из каталога?`)) return
    try {
      await api.deleteMedicine(id)
      await loadDashboard()
    } catch (requestError) {
      setError(requestError.message)
    }
  }

  return (
    <>
      <PageTitle
        eyebrow="ПАНЕЛЬ УПРАВЛЕНИЯ"
        title="Каталог лекарств"
        subtitle="Контролируйте ассортимент, остатки и сроки годности в одном месте."
        action={<Link className="button button-primary" to="/medicines/new"><span aria-hidden="true">＋</span> Новое лекарство</Link>}
      />
      {error && <Notice>{error}</Notice>}
      <section className="stats-grid" aria-label="Сводка по аптеке">
        <StatCard label="Позиций в каталоге" value={overview?.medicine_count ?? '—'} note="Весь ассортимент" icon="▤" />
        <StatCard label="Упаковок на складе" value={overview?.package_count ?? '—'} note="Суммарный остаток" tone="blue" icon="▥" />
        <StatCard label="Стоимость запасов" value={overview ? formatPrice(overview.inventory_value) : '—'} note="По текущим ценам" tone="sand" icon="₽" />
        <StatCard label="Требуют внимания" value={overview?.expiring_soon_count ?? '—'} note="Срок до 30 дней" tone="rose" icon="◷" />
      </section>

      <section className="panel inventory-panel">
        <div className="panel-heading">
          <div><h2>Все лекарства</h2><p>Управление аптечным ассортиментом</p></div>
          <Link className="text-link" to="/search">Расширенный поиск <span aria-hidden="true">↗</span></Link>
        </div>
        {loading && !page ? <Loading /> : page?.items.length ? (
          <>
            <div className="table-wrap">
              <table>
                <thead><tr><th>Лекарство</th><th>Производитель</th><th>Форма · дозировка</th><th>Цена</th><th>Остаток</th><th>Срок годности</th><th><span className="sr-only">Действия</span></th></tr></thead>
                <tbody>
                  {page.items.map((medicine) => (
                    <tr key={medicine.id}>
                      <td><Link className="medicine-name" to={`/medicines/${medicine.id}`}>{medicine.name}</Link><small className="table-secondary">{medicine.active_ingredient}</small></td>
                      <td>{medicine.manufacturer}</td>
                      <td>{medicine.form}<small className="table-secondary">{medicine.dosage}</small></td>
                      <td className="price-cell">{formatPrice(medicine.price)}</td>
                      <td><StockLabel quantity={medicine.quantity} /></td>
                      <td>{formatDate(medicine.expiration_date)}</td>
                      <td><div className="row-actions"><Link className="icon-button" aria-label={`Открыть ${medicine.name}`} title="Открыть карточку" to={`/medicines/${medicine.id}`}>↗</Link><Link className="icon-button" aria-label={`Редактировать ${medicine.name}`} title="Редактировать" to={`/medicines/${medicine.id}/edit`}>✎</Link><button className="icon-button danger-action" aria-label={`Удалить ${medicine.name}`} title="Удалить" onClick={() => removeMedicine(medicine.id, medicine.name)}>×</button></div></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="table-footer">
              <span>Показано {page.skip + 1}–{Math.min(page.skip + page.items.length, page.total)} из {page.total}</span>
              <div className="pagination">
                <button className="button button-small button-outline" disabled={pageNumber === 0} onClick={() => setPageNumber((number) => number - 1)}>Назад</button>
                <span>Страница {pageNumber + 1}</span>
                <button className="button button-small button-outline" disabled={page.skip + page.items.length >= page.total} onClick={() => setPageNumber((number) => number + 1)}>Далее</button>
              </div>
            </div>
          </>
        ) : <div className="empty-state"><span className="empty-symbol">＋</span><h3>Пока нет лекарств</h3><p>Добавьте первую позицию, чтобы вести учёт остатков.</p><Link className="button button-primary" to="/medicines/new">Добавить лекарство</Link></div>}
      </section>
      <div className="dashboard-footnote"><span className="footnote-dot" /> Данные сохраняются в локальной базе SQLite <span className="footnote-divider">·</span> {overview?.out_of_stock_count ?? 0} позиций без остатка</div>
    </>
  )
}

function MedicineForm() {
  const { id } = useParams()
  const navigate = useNavigate()
  const editing = Boolean(id)
  const [form, setForm] = useState({
    name: '', active_ingredient: '', manufacturer: '', form: 'Таблетки', dosage: '',
    price: '', quantity: '0', expiration_date: '', description: '',
  })
  const [loading, setLoading] = useState(editing)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!editing) return
    api.getMedicine(id)
      .then((medicine) => setForm({ ...medicine, price: String(medicine.price), quantity: String(medicine.quantity) }))
      .catch((requestError) => setError(requestError.message))
      .finally(() => setLoading(false))
  }, [editing, id])

  function updateField(event) {
    const { name, value } = event.target
    setForm((current) => ({ ...current, [name]: value }))
  }

  async function submit(event) {
    event.preventDefault()
    setError('')
    setSaving(true)
    const payload = { ...form, price: Number(form.price), quantity: Number(form.quantity) }
    try {
      const medicine = editing ? await api.updateMedicine(id, payload) : await api.createMedicine(payload)
      navigate(`/medicines/${medicine.id}`)
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setSaving(false)
    }
  }

  if (loading) return <Loading label="Загружаем карточку лекарства…" />

  return (
    <>
      <PageTitle eyebrow="КАТАЛОГ ЛЕКАРСТВ" title={editing ? 'Редактирование позиции' : 'Новое лекарство'} subtitle={editing ? 'Обновите сведения о препарате и складском остатке.' : 'Заполните основные сведения для добавления в аптечный каталог.'} />
      {error && <Notice>{error}</Notice>}
      <form className="panel form-panel" onSubmit={submit}>
        <div className="form-section-heading"><span className="section-number">01</span><div><h2>Основная информация</h2><p>Название, состав и форма выпуска</p></div></div>
        <div className="form-grid">
          <label className="field field-wide"><span>Название лекарства <b>*</b></span><input name="name" value={form.name} onChange={updateField} placeholder="Например, Парацетамол" maxLength="120" required /></label>
          <label className="field"><span>Действующее вещество <b>*</b></span><input name="active_ingredient" value={form.active_ingredient} onChange={updateField} placeholder="Например, Парацетамол" maxLength="120" required /></label>
          <label className="field"><span>Производитель <b>*</b></span><input name="manufacturer" value={form.manufacturer} onChange={updateField} placeholder="Название производителя" maxLength="120" required /></label>
          <label className="field"><span>Лекарственная форма <b>*</b></span><select name="form" value={form.form} onChange={updateField} required>{['Таблетки', 'Капсулы', 'Раствор', 'Спрей', 'Капли', 'Мазь', 'Крем', 'Сироп', 'Другое'].map((item) => <option key={item}>{item}</option>)}</select></label>
          <label className="field"><span>Дозировка / фасовка <b>*</b></span><input name="dosage" value={form.dosage} onChange={updateField} placeholder="Например, 500 мг · 20 шт." maxLength="60" required /></label>
        </div>

        <div className="form-section-heading second-section"><span className="section-number">02</span><div><h2>Цена и наличие</h2><p>Укажите актуальные складские данные</p></div></div>
        <div className="form-grid form-grid-three">
          <label className="field"><span>Цена, ₽ <b>*</b></span><div className="input-suffix"><input type="number" name="price" value={form.price} onChange={updateField} placeholder="0,00" min="0.01" max="1000000" step="0.01" required /><span>₽</span></div></label>
          <label className="field"><span>Количество упаковок <b>*</b></span><div className="input-suffix"><input type="number" name="quantity" value={form.quantity} onChange={updateField} min="0" max="1000000" step="1" required /><span>шт.</span></div></label>
          <label className="field"><span>Срок годности <b>*</b></span><input type="date" name="expiration_date" value={form.expiration_date} onChange={updateField} required /></label>
        </div>
        <label className="field description-field"><span>Описание</span><textarea name="description" value={form.description} onChange={updateField} rows="3" maxLength="1000" placeholder="Дополнительная информация о препарате" /></label>
        <div className="form-actions"><Link className="button button-outline" to={editing ? `/medicines/${id}` : '/'}>Отмена</Link><button className="button button-primary" type="submit" disabled={saving}>{saving ? 'Сохраняем…' : editing ? 'Сохранить изменения' : 'Добавить в каталог'}</button></div>
      </form>
    </>
  )
}

function SearchPage() {
  const [manufacturers, setManufacturers] = useState([])
  const [filters, setFilters] = useState({ search: '', manufacturer: '', min_price: '', max_price: '', sort_by: 'name' })
  const [results, setResults] = useState(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    api.getManufacturers().then(setManufacturers).catch((requestError) => setError(requestError.message))
    search({})
  }, [])

  async function search(values) {
    setLoading(true)
    setError('')
    try {
      const data = await api.listMedicines({ ...values, limit: 100 })
      setResults(data)
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setLoading(false)
    }
  }

  function updateFilter(event) {
    const { name, value } = event.target
    setFilters((current) => ({ ...current, [name]: value }))
  }

  function submit(event) {
    event.preventDefault()
    search(filters)
  }

  function clearFilters() {
    const cleared = { search: '', manufacturer: '', min_price: '', max_price: '', sort_by: 'name' }
    setFilters(cleared)
    search(cleared)
  }

  return (
    <>
      <PageTitle eyebrow="ПОИСК И ФИЛЬТРАЦИЯ" title="Найдите нужное лекарство" subtitle="Поиск по названию или действующему веществу, фильтрация по производителю и цене." />
      <form className="panel search-panel" onSubmit={submit}>
        <label className="field search-keyword"><span>Название или действующее вещество</span><div className="search-input-wrap"><span aria-hidden="true">⌕</span><input name="search" value={filters.search} onChange={updateFilter} placeholder="Например, ибупрофен" /></div></label>
        <label className="field"><span>Производитель</span><select name="manufacturer" value={filters.manufacturer} onChange={updateFilter}><option value="">Все производители</option>{manufacturers.map((manufacturer) => <option key={manufacturer}>{manufacturer}</option>)}</select></label>
        <div className="price-filter"><span className="field-label">Цена, ₽</span><div className="price-range"><input aria-label="Цена от" type="number" name="min_price" value={filters.min_price} onChange={updateFilter} min="0" step="0.01" placeholder="От" /><span>—</span><input aria-label="Цена до" type="number" name="max_price" value={filters.max_price} onChange={updateFilter} min="0" step="0.01" placeholder="До" /></div></div>
        <label className="field sort-field"><span>Сортировка</span><select name="sort_by" value={filters.sort_by} onChange={updateFilter}><option value="name">По названию</option><option value="price">По цене</option><option value="manufacturer">По производителю</option><option value="expiration_date">По сроку годности</option><option value="quantity">По остатку</option></select></label>
        <div className="search-actions"><button className="button button-primary" type="submit">Показать результаты</button><button className="button button-quiet" type="button" onClick={clearFilters}>Сбросить</button></div>
      </form>
      {error && <Notice>{error}</Notice>}
      <section className="results-section">
        <div className="results-heading"><div><h2>Результаты поиска</h2><p>{results ? `${results.total} ${pluralMedicine(results.total)}` : 'Подходящие препараты в каталоге'}</p></div></div>
        {loading ? <Loading /> : results?.items.length ? <div className="results-grid">
          {results.items.map((medicine) => <Link className="result-card" to={`/medicines/${medicine.id}`} key={medicine.id}>
            <div className="result-card-top"><span className="pill-tag">{medicine.form}</span><span className={medicine.quantity > 0 ? 'availability-dot available' : 'availability-dot unavailable'} title={medicine.quantity > 0 ? 'Есть в наличии' : 'Нет в наличии'} /></div>
            <h3>{medicine.name}</h3><p className="result-ingredient">{medicine.active_ingredient} · {medicine.dosage}</p>
            <div className="result-meta"><span>{medicine.manufacturer}</span><StockLabel quantity={medicine.quantity} /></div>
            <div className="result-card-bottom"><strong>{formatPrice(medicine.price)}</strong><span>Срок до {formatDate(medicine.expiration_date)}</span></div>
          </Link>)}
        </div> : results ? <div className="empty-state"><span className="empty-symbol">⌕</span><h3>Ничего не найдено</h3><p>Измените условия поиска и попробуйте снова.</p><button className="button button-outline" onClick={clearFilters}>Сбросить фильтры</button></div> : null}
      </section>
    </>
  )
}

function pluralMedicine(count) {
  const lastTwo = count % 100
  const last = count % 10
  if (lastTwo >= 11 && lastTwo <= 14) return 'лекарств'
  if (last === 1) return 'лекарство'
  if (last >= 2 && last <= 4) return 'лекарства'
  return 'лекарств'
}

function MedicineDetails() {
  const { id } = useParams()
  const [medicine, setMedicine] = useState(null)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)
  const navigate = useNavigate()

  useEffect(() => {
    api.getMedicine(id).then(setMedicine).catch((requestError) => setError(requestError.message)).finally(() => setLoading(false))
  }, [id])

  async function remove() {
    if (!window.confirm(`Удалить «${medicine.name}» из каталога?`)) return
    try {
      await api.deleteMedicine(id)
      navigate('/')
    } catch (requestError) {
      setError(requestError.message)
    }
  }

  if (loading) return <Loading label="Загружаем карточку лекарства…" />
  if (error && !medicine) return <><PageTitle eyebrow="КАРТОЧКА ЛЕКАРСТВА" title="Не удалось открыть препарат" /><Notice>{error}</Notice><Link className="button button-outline" to="/">Вернуться в каталог</Link></>
  if (!medicine) return null

  return (
    <>
      <div className="back-row"><Link to="/" className="back-link">← Вернуться в каталог</Link></div>
      {error && <Notice>{error}</Notice>}
      <section className="detail-hero panel">
        <div className="detail-icon" aria-hidden="true">✚</div>
        <div className="detail-title"><span className="eyebrow">{medicine.form} · {medicine.dosage}</span><h1>{medicine.name}</h1><p>{medicine.active_ingredient}</p><span className="manufacturer-line">Производитель · {medicine.manufacturer}</span></div>
        <div className="detail-buttons"><Link className="button button-outline" to={`/medicines/${medicine.id}/edit`}>Редактировать</Link><button className="button button-danger-outline" onClick={remove}>Удалить</button></div>
      </section>
      <section className="detail-metrics">
        <article className="panel detail-metric"><span>Розничная цена</span><strong>{formatPrice(medicine.price)}</strong><small>За одну упаковку</small></article>
        <article className="panel detail-metric"><span>Остаток на складе</span><strong>{medicine.quantity} <small>уп.</small></strong><small>{medicine.quantity > 0 ? 'Доступно для продажи' : 'Требуется пополнение'}</small></article>
        <article className="panel detail-metric"><span>Срок годности</span><strong>{formatDate(medicine.expiration_date)}</strong><small>Дата окончания срока хранения</small></article>
      </section>
      <section className="panel description-panel"><div className="panel-heading"><div><h2>О препарате</h2><p>Информация из карточки товара</p></div></div><p className="detail-description">{medicine.description || 'Описание не добавлено.'}</p><div className="detail-record-meta"><span>Добавлено {new Date(medicine.created_at).toLocaleDateString('ru-RU')}</span><span>Обновлено {new Date(medicine.updated_at).toLocaleDateString('ru-RU')}</span><span>ID записи · {medicine.id}</span></div></section>
    </>
  )
}

export default function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route path="/" element={<Dashboard />} />
        <Route path="/search" element={<SearchPage />} />
        <Route path="/medicines/new" element={<MedicineForm />} />
        <Route path="/medicines/:id/edit" element={<MedicineForm />} />
        <Route path="/medicines/:id" element={<MedicineDetails />} />
        <Route path="*" element={<div className="not-found"><h1>Страница не найдена</h1><Link className="button button-primary" to="/">На главную</Link></div>} />
      </Route>
    </Routes>
  )
}
