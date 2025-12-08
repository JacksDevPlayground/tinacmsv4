import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { initializeTinaCMS } from 'tinacms'
import { TinaAdmin } from './components/TinaAdmin'
import './styles.css'

// Import the user's tina config via virtual module
// This provides access to router/urlBuilder functions directly
import tinaConfig from 'virtual:tina-config'

// Initialize TinaCMS field plugins
initializeTinaCMS()

// Get config from the page or environment
const getConfig = () => {
  // Config is injected by the CLI server into window.__TINA_CONFIG__
  const windowConfig = window.__TINA_CONFIG__ || {}
  return {
    clientId: windowConfig.clientId || 'local',
    apiUrl: windowConfig.apiUrl || '/graphql', // Relative URL since CLI serves both
    branch: 'main',
    token: undefined as string | undefined,
  }
}

// Merge window config with imported tina config (for collections with router/urlBuilder)
const mergeConfigs = () => {
  const windowConfig = window.__TINA_CONFIG__ || {}

  // Use collections from the imported config (has actual functions)
  // but keep other settings from window config (apiUrl, etc.)
  return {
    ...windowConfig,
    collections: tinaConfig?.collections || [],
  }
}

// Set the merged config back to window for components to access
// biome-ignore lint/suspicious/noExplicitAny: merging configs with different collection types
;(window as any).__TINA_CONFIG__ = mergeConfigs()

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 1000 * 60, // 1 minute
      retry: 1,
    },
  },
})

const config = getConfig()

const rootElement = document.getElementById('root')
if (rootElement) {
  createRoot(rootElement).render(
    <StrictMode>
      <QueryClientProvider client={queryClient}>
        <TinaAdmin
          clientId={config.clientId}
          apiUrl={config.apiUrl}
          branch={config.branch}
          token={config.token}
        />
      </QueryClientProvider>
    </StrictMode>,
  )
}
