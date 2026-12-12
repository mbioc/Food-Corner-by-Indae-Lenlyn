import { lazy, StrictMode, Suspense } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'

// The admin panel is a separate chunk so customers never download it.
const AdminApp = lazy(() => import('./admin/AdminApp.tsx'))
// The Christmas / New Year page is its own chunk too.
const HolidayApp = lazy(() => import('./holiday/HolidayApp.tsx'))
const path = window.location.pathname.replace(import.meta.env.BASE_URL, '/')
const isAdmin = path.startsWith('/admin')
const isNewYear = /^\/new-year\/?$/i.test(path)
const isHoliday = isNewYear || /^\/(holiday-season|christmas|pasko)\/?$/i.test(path)

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    {isAdmin ? (
      <Suspense fallback={null}>
        <AdminApp />
      </Suspense>
    ) : isHoliday ? (
      <Suspense fallback={<div className="pasko min-h-dvh" />}>
        <HolidayApp newYear={isNewYear} />
      </Suspense>
    ) : (
      <App />
    )}
  </StrictMode>,
)
