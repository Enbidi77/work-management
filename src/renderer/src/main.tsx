import { createRoot } from 'react-dom/client'
import { HashRouter } from 'react-router-dom'
import { QueryClientProvider } from '@tanstack/react-query'
import { client } from './lib/state'
import { App, ErrorBoundary } from './App'
import '@fontsource-variable/inter'
import '@fontsource/jetbrains-mono/400.css'
import './styles.css'
import './glass.css'
createRoot(document.getElementById('root')!).render(
  <QueryClientProvider client={client}>
    <HashRouter>
      <ErrorBoundary>
        <App />
      </ErrorBoundary>
    </HashRouter>
  </QueryClientProvider>,
)
import './tasks.css'
