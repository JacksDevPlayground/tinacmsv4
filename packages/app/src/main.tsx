import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { initializeTinaCMS } from "tinacms";
import { TinaAdmin } from "./components/TinaAdmin";
import "./styles.css";

// Initialize TinaCMS field plugins
initializeTinaCMS();

// Get config from the page or environment
const getConfig = () => {
  // Config is injected by the CLI server into window.__TINA_CONFIG__
  const config = (window as any).__TINA_CONFIG__ || {};
  return {
    clientId: config.clientId || "local",
    apiUrl: config.apiUrl || "/graphql", // Relative URL since CLI serves both
    branch: config.branch || "main",
    token: config.token,
  };
};

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 1000 * 60, // 1 minute
      retry: 1,
    },
  },
});

const config = getConfig();

createRoot(document.getElementById("root")!).render(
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
);
