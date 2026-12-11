const API_URL = (import.meta.env.VITE_API_URL || 'http://localhost:8000').replace(/\/$/, '')

async function request(path, options = {}) {
  const response = await fetch(`${API_URL}${path}`, {
    ...options,
    headers: {
      ...(options.body ? { 'Content-Type': 'application/json' } : {}),
      ...options.headers,
    },
  })

  if (response.status === 204) return null

  const payload = await response.json().catch(() => null)
  if (!response.ok) {
    const detail = payload?.detail
    const message = Array.isArray(detail)
      ? detail.map((item) => item.msg).join(', ')
      : typeof detail === 'string'
        ? detail
        : `Ошибка запроса (${response.status})`
    throw new Error(message)
  }

  return payload
}

function queryString(parameters) {
  const query = new URLSearchParams()
  Object.entries(parameters).forEach(([key, value]) => {
    if (value !== '' && value !== null && value !== undefined) query.set(key, value)
  })
  const encoded = query.toString()
  return encoded ? `?${encoded}` : ''
}

export const api = {
  listMedicines: (parameters = {}) => request(`/medicines${queryString(parameters)}`),
  getMedicine: (id) => request(`/medicines/${id}`),
  createMedicine: (medicine) => request('/medicines', { method: 'POST', body: JSON.stringify(medicine) }),
  updateMedicine: (id, medicine) => request(`/medicines/${id}`, { method: 'PUT', body: JSON.stringify(medicine) }),
  deleteMedicine: (id) => request(`/medicines/${id}`, { method: 'DELETE' }),
  getManufacturers: () => request('/manufacturers'),
  getOverview: () => request('/stats/overview'),
}

export function formatPrice(value) {
  return new Intl.NumberFormat('ru-RU', {
    style: 'currency',
    currency: 'RUB',
    maximumFractionDigits: 2,
  }).format(value)
}

export function formatDate(value) {
  return new Intl.DateTimeFormat('ru-RU', { day: 'numeric', month: 'short', year: 'numeric' }).format(
    new Date(`${value}T00:00:00`),
  )
}
