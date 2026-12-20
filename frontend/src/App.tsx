import { useAuth } from "./auth/AuthContext";
import { HomePage } from "./pages/HomePage";
import { lazy, Suspense, type ComponentType } from "react";
import { Route, Routes } from "react-router";
import { LoadingState } from "./components/ui";
import { AppLayout } from "./layouts/AppLayout";
import { RequireAuth } from "./layouts/RequireAuth";
import { LoginPage, RegisterPage } from "./pages/AuthPages";
import { NotFoundPage } from "./pages/NotFoundPage";

// Route-level code splitting keeps charting and graph libraries out of the first load.
// Lazy components are created once at module load, never during render.
function lazyPage<K extends string>(loader: () => Promise<Record<K, ComponentType>>, name: K) {
  const Lazy = lazy<ComponentType>(() => loader().then((m) => ({ default: m[name] })));
  return function LazyPage() {
    return (
      <Suspense fallback={<LoadingState />}>
        <Lazy />
      </Suspense>
    );
  };
}

const DashboardPage = lazyPage(() => import("./pages/DashboardPage"), "DashboardPage");
const NewAssessmentPage = lazyPage(() => import("./pages/NewAssessmentPage"), "NewAssessmentPage");
const AssessmentWorkspacePage = lazyPage(() => import("./pages/AssessmentWorkspacePage"), "AssessmentWorkspacePage");
const ResultsPage = lazyPage(() => import("./pages/ResultsPage"), "ResultsPage");
const KnowledgeMapPage = lazyPage(() => import("./pages/KnowledgeMapPage"), "KnowledgeMapPage");
const HistoryPage = lazyPage(() => import("./pages/HistoryPage"), "HistoryPage");
const SettingsPage = lazyPage(() => import("./pages/SettingsPage"), "SettingsPage");

export function AppRoutes() {
  const { user, ready } = useAuth();
  return (
    <Routes>
      <Route path="/welcome" element={<HomePage />} />
      {!ready ? <Route path="/" element={<LoadingState />} /> : !user && <Route path="/" element={<HomePage />} />}
      <Route path="/login" element={<LoginPage />} />
      <Route path="/register" element={<RegisterPage />} />
      <Route element={<RequireAuth />}>
        <Route element={<AppLayout />}>
          {ready && user && <Route index element={<DashboardPage />} />}
          <Route path="dashboard" element={<DashboardPage />} />
          <Route path="assessments/new" element={<NewAssessmentPage />} />
          <Route path="assessments/:assessmentId" element={<AssessmentWorkspacePage />} />
          <Route path="assessments/:assessmentId/results" element={<ResultsPage />} />
          <Route path="knowledge-map" element={<KnowledgeMapPage />} />
          <Route path="history" element={<HistoryPage />} />
          <Route path="settings" element={<SettingsPage />} />
          <Route path="*" element={<NotFoundPage />} />
        </Route>
      </Route>
    </Routes>
  );
}
