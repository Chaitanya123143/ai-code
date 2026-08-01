import { lazy, Suspense } from 'react'
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { AnimatePresence, motion } from 'framer-motion'
import AppLayout from './components/layout/AppLayout'
import { SkeletonRows } from './components/ui'
import Workspace from './pages/Workspace'

const History = lazy(() => import('./pages/History'))
const Settings = lazy(() => import('./pages/Settings'))

function PageFallback() {
  return (
    <div className="mx-auto max-w-6xl space-y-5 p-4 md:p-6 lg:p-8">
      <div className="h-9 w-56 skeleton" />
      <SkeletonRows count={3} />
    </div>
  )
}

function AnimatedRoutes() {
  const location = useLocation()
  return (
    <AnimatePresence mode="wait">
      <motion.div
        key={location.pathname}
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: -8 }}
        transition={{ duration: 0.22, ease: 'easeOut' }}
      >
        <Routes location={location}>
          <Route path="/" element={<Workspace />} />
          <Route path="/history" element={<History />} />
          <Route path="/settings" element={<Settings />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </motion.div>
    </AnimatePresence>
  )
}

function App() {
  return (
    <BrowserRouter>
      <AppLayout>
        <Suspense fallback={<PageFallback />}>
          <AnimatedRoutes />
        </Suspense>
      </AppLayout>
    </BrowserRouter>
  )
}

export default App
