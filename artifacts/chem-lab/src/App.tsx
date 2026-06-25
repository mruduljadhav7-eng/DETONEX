import { Switch, Route, Router as WouterRouter } from "wouter";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { Toaster as SonnerToaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { ThemeProvider } from "@/hooks/use-theme.tsx";
import LabPage from "./pages/LabPage";
import RetroPage from "./pages/RetroPage";
import BallisticsPage from "./pages/BallisticsPage";
import ReactantDatabasePage from "./pages/ReactantDatabasePage";
import NotFound from "./pages/not-found";
import { IngestStatusBanner } from "./components/lab/ingest-status-banner";
import { AppShell } from "./components/shell/AppShell";

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      refetchOnWindowFocus: false,
      staleTime: 5 * 60 * 1000,
      retry: 1,
    }
  }
});

function Router() {
  return (
    <Switch>
      <Route path="/" component={BallisticsPage} />
      <Route path="/ballistics" component={BallisticsPage} />
      <Route path="/lab" component={LabPage} />
      <Route path="/retro" component={RetroPage} />
      <Route path="/database" component={ReactantDatabasePage} />
      <Route component={NotFound} />
    </Switch>
  );
}

function App() {
  return (
    <ThemeProvider>
      <QueryClientProvider client={queryClient}>
        <TooltipProvider>
          <WouterRouter base={import.meta.env.BASE_URL.replace(/\/$/, "")}>
            <AppShell>
              <Router />
            </AppShell>
          </WouterRouter>
          <Toaster />
          <SonnerToaster position="bottom-right" duration={3000} closeButton />
          <IngestStatusBanner />
        </TooltipProvider>
      </QueryClientProvider>
    </ThemeProvider>
  );
}

export default App;
