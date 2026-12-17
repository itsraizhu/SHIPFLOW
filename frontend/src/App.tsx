import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { I18nProvider, useI18n } from '@/features/i18n/I18nContext';
import { ThemeProvider } from '@/features/theme/ThemeContext';
import { AuthProvider } from '@/features/auth/AuthContext';
import { GuestRoute, ProtectedRoute } from '@/features/auth/ProtectedRoute';
import { AppShell } from '@/components/layout/AppShell';
import { LoginPage } from '@/pages/LoginPage';
import { RegisterPage } from '@/pages/RegisterPage';
import { OverviewPage } from '@/pages/OverviewPage';
import { SendersPage } from '@/pages/SendersPage';
import { RecipientsPage } from '@/pages/RecipientsPage';
import { CouriersPage } from '@/pages/CouriersPage';
import { ShipmentsPage } from '@/pages/ShipmentsPage';
import { ShipmentFormPage } from '@/pages/ShipmentFormPage';
import { ShipmentDetailPage } from '@/pages/ShipmentDetailPage';
import { LabelPreviewPage } from '@/pages/LabelPreviewPage';
import { PrintHistoryPage } from '@/pages/PrintHistoryPage';
import { ReportsPage } from '@/pages/ReportsPage';
import { SettingsPage } from '@/pages/SettingsPage';
import { PlannedModulePage } from '@/pages/PlannedModulePage';
import { NotFoundPage } from '@/pages/NotFoundPage';

const defaultQueryClient = new QueryClient({
  defaultOptions: {
    queries: {
      refetchOnWindowFocus: false,
      retry: 1,
    },
  },
});

export function AppRoutes() {
  const { t } = useI18n();

  return (
    <Routes>
      <Route element={<GuestRoute />}>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />
      </Route>

      <Route element={<ProtectedRoute />}>
        <Route element={<AppShell />}>
          <Route path="/" element={<OverviewPage />} />
          <Route path="/shipments" element={<ShipmentsPage />} />
          <Route path="/shipments/new" element={<ShipmentFormPage />} />
          <Route path="/shipments/:id" element={<ShipmentDetailPage />} />
          <Route path="/shipments/:id/edit" element={<ShipmentFormPage />} />
          <Route path="/shipments/:id/label" element={<LabelPreviewPage />} />
          <Route
            path="/imports"
            element={
              <PlannedModulePage
                title={t.planned.bulkImportTitle}
                phase={t.nav.phase4Badge}
                summary={t.planned.bulkImportSummary}
                scopeNotes={t.planned.bulkImportScope}
              />
            }
          />
          <Route path="/recipients" element={<RecipientsPage />} />
          <Route path="/senders" element={<SendersPage />} />
          <Route path="/couriers" element={<CouriersPage />} />
          <Route path="/print-logs" element={<PrintHistoryPage />} />
          <Route path="/reports" element={<ReportsPage />} />
          <Route path="/settings" element={<SettingsPage />} />
        </Route>
      </Route>

      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  );
}

export function App({ queryClient = defaultQueryClient }: { queryClient?: QueryClient }) {
  return (
    <QueryClientProvider client={queryClient}>
      <I18nProvider>
        <ThemeProvider>
          <AuthProvider>
            <BrowserRouter>
              <AppRoutes />
            </BrowserRouter>
          </AuthProvider>
        </ThemeProvider>
      </I18nProvider>
    </QueryClientProvider>
  );
}

export default App;
