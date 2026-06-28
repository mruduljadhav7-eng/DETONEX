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
import UserManagementPage from "./pages/UserManagementPage";
import AuditLogPage from "./pages/AuditLogPage";
import NotFound from "./pages/not-found";
import { IngestStatusBanner } from "./components/lab/ingest-status-banner";
import { AppShell } from "./components/shell/AppShell";
import { AuthProvider, useAuth } from "./components/auth/AuthProvider";
import { LoginScreen } from "./components/auth/LoginScreen";

const DESKTOP_MODE = import.meta.env.VITE_DESKTOP_MODE === "true";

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
      {!DESKTOP_MODE && <Route path="/lab" component={LabPage} />}
      {!DESKTOP_MODE && <Route path="/retro" component={RetroPage} />}
      <Route path="/database" component={ReactantDatabasePage} />
      <Route path="/admin/users" component={UserManagementPage} />
      <Route path="/admin/audit" component={AuditLogPage} />
      <Route component={NotFound} />
    </Switch>
  );
}

function AppBody() {
  const { user, loading } = useAuth();

  if (DESKTOP_MODE) {
    if (loading) {
      return (
        <div className="min-h-screen bg-[hsl(220,13%,9%)] flex items-center justify-center">
          <div className="w-6 h-6 border-2 border-[hsl(213,57%,68%)] border-t-transparent rounded-full animate-spin" />
        </div>
      );
    }
    if (!user) {
      return <LoginScreen />;
    }
  }

  return (
    <AppShell>
      <Router />
    </AppShell>
  );
}

function App() {
  return (
    <ThemeProvider>
      <QueryClientProvider client={queryClient}>
        <TooltipProvider>
          <AuthProvider>
            <WouterRouter base={import.meta.env.BASE_URL.replace(/\/$/, "")}>
              <AppBody />
            </WouterRouter>
            <Toaster />
            <SonnerToaster position="bottom-right" duration={3000} closeButton />
            {!DESKTOP_MODE && <IngestStatusBanner />}
          </AuthProvider>
        </TooltipProvider>
      </QueryClientProvider>
    </ThemeProvider>
  );
}

export default App;
