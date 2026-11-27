import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.jsx'

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>,
)

// 개발 모드에서 검색 속도 측정 (콘솔에서 await ccerSearchBench())
if (import.meta.env.DEV) {
  import('./utils/searchBenchmark.js').then(({ runSearchBenchmark }) => {
    window.ccerSearchBench = runSearchBenchmark
  })
}
