import { lazy, Suspense } from 'react'
import { Routes, Route, Navigate } from 'react-router-dom'
import Navbar from './components/layout/Navbar'
import Loading from './components/common/Loading'

const CompanyList = lazy(() => import('./pages/CompanyList'))
const CompanyDetail = lazy(() => import('./pages/CompanyDetail'))
const Comparables = lazy(() => import('./pages/Comparables'))
const Valuation = lazy(() => import('./pages/Valuation'))
const Results = lazy(() => import('./pages/Results'))

export default function App() {
  return (
    <>
      <Navbar />
      <main className="page-container" role="main">
        <Suspense fallback={<Loading />}>
          <Routes>
            <Route path="/" element={<CompanyList />} />
            <Route path="/companies/:id" element={<CompanyDetail />} />
            <Route path="/companies/:id/comparables" element={<Comparables />} />
            <Route path="/companies/:id/valuation" element={<Valuation />} />
            <Route path="/companies/:id/results" element={<Results />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </Suspense>
      </main>
    </>
  )
}
