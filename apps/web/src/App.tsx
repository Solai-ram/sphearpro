import { lazy, Suspense, type ComponentType } from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import { Layout } from './components/Layout';
import { ProtectedRoute } from './components/ProtectedRoute';
import { useAuth } from './auth/AuthContext';
import { resolveHomeScreen } from './auth/rbac';
import { StatGridSkeleton, TableSkeleton } from './components/ui';

/** Typed lazy loader for named page exports (enables route-level code splitting). */
function lazyNamed<T extends Record<string, any>, K extends keyof T>(
  loader: () => Promise<T>,
  exportName: K,
) {
  return lazy(async () => {
    const mod = await loader();
    return { default: mod[exportName] as ComponentType<any> };
  });
}

function RouteFallback() {
  return (
    <div className="p-4 sm:p-6 max-w-7xl mx-auto space-y-4 ui-fade-in" aria-busy="true" aria-label="Loading page">
      <div className="ui-skeleton h-7 w-56 rounded-lg" />
      <StatGridSkeleton count={4} />
      <TableSkeleton rows={5} cols={5} />
    </div>
  );
}

// Auth & Public
const LoginPage = lazyNamed(() => import('./pages/auth/LoginPage'), 'LoginPage');
const ForgotPasswordPage = lazyNamed(() => import('./pages/auth/ForgotPasswordPage'), 'ForgotPasswordPage');
const ResetPasswordPage = lazyNamed(() => import('./pages/auth/ResetPasswordPage'), 'ResetPasswordPage');
const ChangePasswordPage = lazyNamed(() => import('./pages/auth/ChangePasswordPage'), 'ChangePasswordPage');
const PricingPage = lazyNamed(() => import('./pages/subscription/PricingPage'), 'PricingPage');
const ClinicSignupPage = lazyNamed(() => import('./pages/subscription/ClinicSignupPage'), 'ClinicSignupPage');
const ClinicSetupPage = lazyNamed(() => import('./pages/onboarding/ClinicSetupPage'), 'ClinicSetupPage');

// Dashboards
const DashboardPage = lazyNamed(() => import('./pages/dashboard/DashboardPage'), 'DashboardPage');
const DashboardBuilderPage = lazyNamed(() => import('./pages/dashboard/DashboardBuilderPage'), 'DashboardBuilderPage');

// Patients & OP
const PatientsListPage = lazyNamed(() => import('./pages/patients/PatientsListPage'), 'PatientsListPage');
const PatientCreatePage = lazyNamed(() => import('./pages/patients/PatientCreatePage'), 'PatientCreatePage');
const PatientModifyPage = lazyNamed(() => import('./pages/patients/PatientModifyPage'), 'PatientModifyPage');
const PatientSearchPage = lazyNamed(() => import('./pages/patients/PatientSearchPage'), 'PatientSearchPage');
const PatientDetailPage = lazyNamed(() => import('./pages/patients/PatientDetailPage'), 'PatientDetailPage');
const PatientEditPage = lazyNamed(() => import('./pages/patients/PatientEditPage'), 'PatientEditPage');
const PatientDocumentsPage = lazyNamed(() => import('./pages/patients/PatientDocumentsPage'), 'PatientDocumentsPage');
const PatientHistoryPage = lazyNamed(() => import('./pages/patients/PatientHistoryPage'), 'PatientHistoryPage');
const OpVisitDetailPage = lazyNamed(() => import('./pages/patients/OpVisitDetailPage'), 'OpVisitDetailPage');
const OpRegistrationReceiptPage = lazyNamed(() => import('./pages/patients/OpRegistrationReceiptPage'), 'OpRegistrationReceiptPage');
const OpReceiptReprintPage = lazyNamed(() => import('./pages/patients/OpReceiptReprintPage'), 'OpReceiptReprintPage');
const ServiceMasterPage = lazyNamed(() => import('./pages/patients/ServiceMasterPage'), 'ServiceMasterPage');
const ClinicalCreatePage = lazyNamed(() => import('./pages/clinical/ClinicalCreatePage'), 'ClinicalCreatePage');

// Therapy
const TherapyCasesListPage = lazyNamed(() => import('./pages/therapy/TherapyCasesListPage'), 'TherapyCasesListPage');
const TherapyCreatePage = lazyNamed(() => import('./pages/therapy/TherapyCreatePage'), 'TherapyCreatePage');
const TherapyDetailPage = lazyNamed(() => import('./pages/therapy/TherapyDetailPage'), 'TherapyDetailPage');
const TherapyPackagesPage = lazyNamed(() => import('./pages/therapy/TherapyPackagesPage'), 'TherapyPackagesPage');
const SoapTemplateMastersPage = lazyNamed(() => import('./pages/therapy/SoapTemplateMastersPage'), 'SoapTemplateMastersPage');
const GroupSessionsPage = lazyNamed(() => import('./pages/therapy/GroupSessionsPage'), 'GroupSessionsPage');
const TherapyPatientDashboardPage = lazyNamed(() => import('./pages/therapy/TherapyPatientDashboardPage'), 'TherapyPatientDashboardPage');

// Doctor Workspace
const DoctorSessionsPage = lazyNamed(() => import('./pages/doctor/DoctorSessionsPage'), 'DoctorSessionsPage');
const DoctorSessionWorkspacePage = lazyNamed(() => import('./pages/doctor/DoctorSessionWorkspacePage'), 'DoctorSessionWorkspacePage');
const DoctorDashboardPage = lazyNamed(() => import('./pages/doctor/DoctorDashboardPage'), 'DoctorDashboardPage');

// Appointments
const AppointmentsListPage = lazyNamed(() => import('./pages/appointments/AppointmentsListPage'), 'AppointmentsListPage');
const AssignDoctorPage = lazyNamed(() => import('./pages/appointments/AssignDoctorPage'), 'AssignDoctorPage');
const AppointmentsCalendarPage = lazyNamed(() => import('./pages/appointments/AppointmentsCalendarPage'), 'AppointmentsCalendarPage');
const AppointmentDaySchedulerPage = lazyNamed(() => import('./pages/appointments/AppointmentDaySchedulerPage'), 'AppointmentDaySchedulerPage');
const AppointmentSlotsPage = lazyNamed(() => import('./pages/appointments/AppointmentSlotsPage'), 'AppointmentSlotsPage');
const AppointmentDetailPage = lazyNamed(() => import('./pages/appointments/AppointmentDetailPage'), 'AppointmentDetailPage');

// Audio / Lab
const LabDashboardPage = lazyNamed(() => import('./pages/lab/LabDashboardPage'), 'LabDashboardPage');
const LabProcedureCreatePage = lazyNamed(() => import('./pages/lab/LabProcedureCreatePage'), 'LabProcedureCreatePage');

// Billing & Cash Drawer
const InvoicesListPage = lazyNamed(() => import('./pages/billing/InvoicesListPage'), 'InvoicesListPage');
const InvoiceCreatePage = lazyNamed(() => import('./pages/billing/InvoiceCreatePage'), 'InvoiceCreatePage');
const InvoiceDetailPage = lazyNamed(() => import('./pages/billing/InvoiceDetailPage'), 'InvoiceDetailPage');
const InvoicePrintPage = lazyNamed(() => import('./pages/billing/InvoicePrintPage'), 'InvoicePrintPage');
const BillingReportPage = lazyNamed(() => import('./pages/billing/BillingReportPage'), 'BillingReportPage');
const RevenueReportPage = lazyNamed(() => import('./pages/billing/RevenueReportPage'), 'RevenueReportPage');
const CashDrawerPage = lazyNamed(() => import('./pages/billing/CashDrawerPage'), 'CashDrawerPage');
const CashDrawerPrintPage = lazyNamed(() => import('./pages/billing/CashDrawerPrintPage'), 'CashDrawerPrintPage');
const UserCollectionReportPage = lazyNamed(() => import('./pages/billing/UserCollectionReportPage'), 'UserCollectionReportPage');
const PaymentsPage = lazyNamed(() => import('./pages/billing/PaymentsPage'), 'PaymentsPage');

// Inventory
const InventoryOverviewPage = lazyNamed(() => import('./pages/inventory/InventoryOverviewPage'), 'InventoryOverviewPage');
const InventoryItemMasterPage = lazyNamed(() => import('./pages/inventory/InventoryItemMasterPage'), 'InventoryItemMasterPage');
const InventoryStockReportPage = lazyNamed(() => import('./pages/inventory/InventoryStockReportPage'), 'InventoryStockReportPage');
const InventorySalesReportPage = lazyNamed(() => import('./pages/inventory/InventorySalesReportPage'), 'InventorySalesReportPage');
const InventoryStockEntryPage = lazyNamed(() => import('./pages/inventory/InventoryStockEntryPage'), 'InventoryStockEntryPage');
const InventoryReturnRequestsPage = lazyNamed(() => import('./pages/inventory/InventoryReturnRequestsPage'), 'InventoryReturnRequestsPage');
const InventoryReturnsReportPage = lazyNamed(() => import('./pages/inventory/InventoryReturnsReportPage'), 'InventoryReturnsReportPage');

// Reports, Docs, AI
const ReportsPage = lazyNamed(() => import('./pages/reports/ReportsPage'), 'ReportsPage');
const OpReportPage = lazyNamed(() => import('./pages/reports/OpReportPage'), 'OpReportPage');
const DocumentsPage = lazyNamed(() => import('./pages/documents/DocumentsPage'), 'DocumentsPage');
const AiPage = lazyNamed(() => import('./pages/ai/AiPage'), 'AiPage');

// Admin
const UsersPage = lazyNamed(() => import('./pages/admin/UsersPage'), 'UsersPage');
const EmployeesMasterPage = lazyNamed(() => import('./pages/admin/EmployeesMasterPage'), 'EmployeesMasterPage');
const RolesPage = lazyNamed(() => import('./pages/admin/RolesPage'), 'RolesPage');
const AuditPage = lazyNamed(() => import('./pages/admin/AuditPage'), 'AuditPage');
const SettingsPage = lazyNamed(() => import('./pages/admin/SettingsPage'), 'SettingsPage');
const WhatsappMonitorPage = lazyNamed(() => import('./pages/admin/WhatsappMonitorPage'), 'WhatsappMonitorPage');

// Attendance
const AttendanceTodayPage = lazyNamed(() => import('./pages/attendance/AttendanceTodayPage'), 'AttendanceTodayPage');
const AttendanceHistoryPage = lazyNamed(() => import('./pages/attendance/AttendanceHistoryPage'), 'AttendanceHistoryPage');
const AttendanceLeavePage = lazyNamed(() => import('./pages/attendance/AttendanceLeavePage'), 'AttendanceLeavePage');
const AdminAttendanceDashboardPage = lazyNamed(() => import('./pages/admin/attendance/AdminAttendanceDashboardPage'), 'AdminAttendanceDashboardPage');
const AdminAttendanceSettingsPage = lazyNamed(() => import('./pages/admin/attendance/AdminAttendanceSettingsPage'), 'AdminAttendanceSettingsPage');
const AdminAttendanceDevicesPage = lazyNamed(() => import('./pages/admin/attendance/AdminAttendanceDevicesPage'), 'AdminAttendanceDevicesPage');
const AdminAttendanceReportsPage = lazyNamed(() => import('./pages/admin/attendance/AdminAttendanceReportsPage'), 'AdminAttendanceReportsPage');
const AdminAttendanceLeavePage = lazyNamed(() => import('./pages/admin/attendance/AdminAttendanceLeavePage'), 'AdminAttendanceLeavePage');

// Subscription & Platform
const SubscriptionBillingPage = lazyNamed(() => import('./pages/subscription/SubscriptionBillingPage'), 'SubscriptionBillingPage');
const SubscriptionCheckoutPage = lazyNamed(() => import('./pages/subscription/SubscriptionCheckoutPage'), 'SubscriptionCheckoutPage');
const SubscriptionPaymentsPage = lazyNamed(() => import('./pages/subscription/SubscriptionPaymentsPage'), 'SubscriptionPaymentsPage');
const SubscriptionInvoicesPage = lazyNamed(() => import('./pages/subscription/SubscriptionInvoicesPage'), 'SubscriptionInvoicesPage');
const PlatformModuleShell = lazyNamed(() => import('./pages/platform/PlatformModuleShell'), 'PlatformModuleShell');
const AdminLoginPage = lazyNamed(() => import('./pages/admin/AdminLoginPage'), 'AdminLoginPage');
const AdminSecurityPage = lazyNamed(() => import('./pages/admin/AdminSecurityPage'), 'AdminSecurityPage');
const PlatformDashboardPage = lazyNamed(() => import('./pages/platform/PlatformDashboardPage'), 'PlatformDashboardPage');
const PlatformSubscriptionsPage = lazyNamed(() => import('./pages/platform/PlatformSubscriptionsPage'), 'PlatformSubscriptionsPage');
const PlatformSubscriptionDetailPage = lazyNamed(() => import('./pages/platform/PlatformSubscriptionDetailPage'), 'PlatformSubscriptionDetailPage');
const PlatformAuditPage = lazyNamed(() => import('./pages/platform/PlatformAuditPage'), 'PlatformAuditPage');
const PlatformPaymentsPage = lazyNamed(() => import('./pages/platform/PlatformListsPages'), 'PlatformPaymentsPage');
const PlatformInvoicesPage = lazyNamed(() => import('./pages/platform/PlatformListsPages'), 'PlatformInvoicesPage');
const PlatformWebhooksPage = lazyNamed(() => import('./pages/platform/PlatformListsPages'), 'PlatformWebhooksPage');
const PatientConsentPage = lazyNamed(() => import('./pages/public/PatientConsentPage'), 'PatientConsentPage');
const PublicPrivacyNoticePage = lazyNamed(() => import('./pages/public/PublicPrivacyNoticePage'), 'PublicPrivacyNoticePage');

function HomeRedirect() {
  const { user, ready } = useAuth();
  if (!ready) return null;
  if (!user) return <Navigate to="/login" replace />;
  if (user.roles.includes('SUPER_ADMIN')) return <Navigate to="/admin/platform" replace />;
  const target = resolveHomeScreen(user.homeScreen, user.roles, user.staffType, user.permissions);
  return <Navigate to={target} replace />;
}

function AdminEntryRedirect() {
  const { user, ready } = useAuth();
  if (!ready) return null;
  if (!user || !user.roles.includes('SUPER_ADMIN')) {
    return <Navigate to="/admin/login" replace />;
  }
  return <Navigate to="/admin/platform" replace />;
}

function App() {
  return (
    <Suspense fallback={<RouteFallback />}>
      <Routes>
      {/* Public routes */}
      <Route path="/login" element={<LoginPage />} />
      <Route path="/admin/login" element={<AdminLoginPage />} />
      <Route path="/admin" element={<AdminEntryRedirect />} />
      <Route path="/forgot-password" element={<ForgotPasswordPage />} />
      <Route path="/reset-password/:token" element={<ResetPasswordPage />} />
      <Route path="/pricing" element={<PricingPage />} />
      <Route path="/signup" element={<ClinicSignupPage />} />
      <Route path="/register" element={<ClinicSignupPage />} />
      <Route path="/consent/:token" element={<PatientConsentPage />} />
      <Route path="/privacy-notice/:clinicId" element={<PublicPrivacyNoticePage />} />

      <Route path="/platform" element={<Navigate to="/admin/platform" replace />} />
      <Route path="/platform/*" element={<Navigate to="/admin/platform" replace />} />

      <Route
        path="/billing/:id/print"
        element={
          <ProtectedRoute>
            <InvoicePrintPage />
          </ProtectedRoute>
        }
      />

      <Route
        path="/billing/cash-drawer/:id/print"
        element={
          <ProtectedRoute pathOverride="/billing/cash-drawer">
            <CashDrawerPrintPage />
          </ProtectedRoute>
        }
      />

      <Route
        path="/patients/op-receipt/:id"
        element={
          <ProtectedRoute pathOverride="/patients">
            <OpRegistrationReceiptPage />
          </ProtectedRoute>
        }
      />

      {/* Protected routes */}
      <Route
        element={
          <ProtectedRoute>
            <Layout />
          </ProtectedRoute>
        }
      >
        <Route path="/dashboard" element={<DashboardPage />} />
        <Route path="/dashboard/:role" element={<DashboardPage />} />
        <Route path="/dashboard-builder" element={<DashboardBuilderPage />} />

        {/* Patients */}
        <Route path="/patients" element={<PatientsListPage />} />
        <Route path="/patients/new" element={<PatientCreatePage />} />
        <Route path="/patients/modify" element={<PatientModifyPage />} />
        <Route path="/patients/lookup" element={<PatientSearchPage />} />
        <Route path="/patients/op-new" element={<ClinicalCreatePage />} />
        <Route path="/patients/op-review" element={<ClinicalCreatePage />} />
        <Route path="/patients/services" element={<ServiceMasterPage />} />
        <Route path="/patients/op-report" element={<OpReportPage />} />
        <Route path="/patients/receipt-reprint" element={<OpReceiptReprintPage />} />
        <Route path="/patients/op-visit/:id" element={<OpVisitDetailPage />} />
        <Route path="/patients/:id/history" element={<PatientHistoryPage />} />
        <Route path="/patients/:id" element={<PatientDetailPage />} />
        <Route path="/patients/:id/edit" element={<PatientEditPage />} />
        <Route path="/patients/:id/documents" element={<PatientDocumentsPage />} />

        {/* Doctor clinical workspace */}
        <Route path="/doctor/dashboard" element={<DoctorDashboardPage />} />
        <Route path="/doctor/sessions" element={<DoctorSessionsPage />} />
        <Route path="/doctor/sessions/:sessionId" element={<DoctorSessionWorkspacePage />} />

        {/* Appointments (therapy sessions only) */}
        <Route path="/appointments" element={<AppointmentsListPage />} />
        <Route path="/appointments/assign/:patientId" element={<AssignDoctorPage />} />
        <Route path="/appointments/calendar" element={<AppointmentsCalendarPage />} />
        <Route path="/appointments/day" element={<AppointmentDaySchedulerPage />} />
        <Route path="/appointments/slots" element={<AppointmentSlotsPage />} />
        <Route path="/appointments/:id" element={<AppointmentDetailPage />} />

        <Route path="/reception" element={<Navigate to="/appointments" replace />} />
        <Route path="/reception/*" element={<Navigate to="/appointments" replace />} />

        <Route path="/clinical" element={<Navigate to="/patients" replace />} />
        <Route path="/clinical/new" element={<Navigate to="/patients/new?intent=op" replace />} />
        <Route path="/clinical/:id" element={<Navigate to="/patients" replace />} />

        {/* Therapy */}
        <Route path="/therapy" element={<TherapyCasesListPage />} />
        <Route path="/therapy/new" element={<TherapyCreatePage />} />
        <Route path="/therapy/sessions" element={<Navigate to="/appointments" replace />} />
        <Route path="/therapy/packages" element={<TherapyPackagesPage />} />
        <Route path="/therapy/soap-templates" element={<SoapTemplateMastersPage />} />
        <Route path="/therapy/group-sessions" element={<GroupSessionsPage />} />
        <Route path="/therapy/dashboard" element={<TherapyPatientDashboardPage />} />
        <Route path="/therapy/:id" element={<TherapyDetailPage />} />

        {/* Audio (lab routes) */}
        <Route path="/lab" element={<LabDashboardPage />} />
        <Route path="/lab/procedures/new" element={<LabProcedureCreatePage />} />

        {/* Billing */}
        <Route path="/billing" element={<InvoicesListPage />} />
        <Route path="/billing/new" element={<InvoiceCreatePage />} />
        <Route path="/billing/report" element={<BillingReportPage />} />
        <Route path="/billing/revenue" element={<RevenueReportPage />} />
        <Route path="/billing/cash-drawer" element={<CashDrawerPage />} />
        <Route path="/billing/user-collection" element={<UserCollectionReportPage />} />
        <Route path="/billing/payments" element={<PaymentsPage />} />
        <Route path="/billing/:id" element={<InvoiceDetailPage />} />

        {/* Inventory */}
        <Route path="/inventory" element={<InventoryOverviewPage />} />
        <Route path="/inventory/items" element={<InventoryItemMasterPage />} />
        <Route path="/inventory/stock" element={<InventoryStockReportPage />} />
        <Route path="/inventory/sales" element={<InventorySalesReportPage />} />
        <Route path="/inventory/movements" element={<InventoryStockEntryPage />} />
        <Route path="/inventory/returns" element={<InventoryReturnRequestsPage />} />
        <Route path="/inventory/returns-report" element={<InventoryReturnsReportPage />} />
        <Route path="/inventory/suppliers" element={<Navigate to="/inventory/items" replace />} />
        <Route path="/documents" element={<DocumentsPage />} />
        {/* WhatsApp communication disabled in v1 */}
        {/* <Route path="/communication" element={<CommunicationPage />} /> */}
        {/* <Route path="/communication/*" element={<CommunicationPage />} /> */}
        <Route path="/ai" element={<AiPage />} />
        <Route path="/attendance" element={<AttendanceTodayPage />} />
        <Route path="/attendance/history" element={<AttendanceHistoryPage />} />
        <Route path="/attendance/leave" element={<AttendanceLeavePage />} />
        <Route path="/admin/attendance" element={<AdminAttendanceDashboardPage />} />
        <Route path="/admin/attendance/settings" element={<AdminAttendanceSettingsPage />} />
        <Route path="/admin/attendance/devices" element={<AdminAttendanceDevicesPage />} />
        <Route path="/admin/attendance/reports" element={<AdminAttendanceReportsPage />} />
        <Route path="/admin/attendance/leave" element={<AdminAttendanceLeavePage />} />
        <Route path="/reports" element={<ReportsPage />} />
        <Route path="/reports/op" element={<OpReportPage />} />
        <Route path="/reports/billing" element={<BillingReportPage />} />
        <Route path="/reports/revenue" element={<RevenueReportPage />} />
        <Route path="/reports/user-collection" element={<UserCollectionReportPage />} />
        <Route path="/reports/stock" element={<InventoryStockReportPage />} />
        <Route path="/reports/sales" element={<InventorySalesReportPage />} />
        <Route path="/reports/returns" element={<InventoryReturnsReportPage />} />
        <Route path="/reports/:type" element={<ReportsPage />} />
        <Route path="/employees" element={<EmployeesMasterPage />} />
        <Route path="/users" element={<UsersPage />} />
        <Route path="/roles" element={<RolesPage />} />
        <Route path="/subscription" element={<SubscriptionBillingPage />} />
        <Route path="/subscription/checkout" element={<SubscriptionCheckoutPage />} />
        <Route path="/subscription/payments" element={<SubscriptionPaymentsPage />} />
        <Route path="/subscription/invoices" element={<SubscriptionInvoicesPage />} />
        <Route path="/audit" element={<AuditPage />} />
        <Route path="/settings" element={<SettingsPage />} />
        <Route path="/whatsapp/monitor" element={<WhatsappMonitorPage />} />
        <Route path="/setup" element={<ClinicSetupPage />} />
        <Route path="/change-password" element={<ChangePasswordPage />} />
        <Route path="/admin/security" element={<AdminSecurityPage />} />
        <Route path="/admin/platform" element={<PlatformModuleShell />}>
          <Route index element={<PlatformDashboardPage />} />
          <Route path="subscriptions" element={<PlatformSubscriptionsPage />} />
          <Route path="subscriptions/:id" element={<PlatformSubscriptionDetailPage />} />
          <Route path="payments" element={<PlatformPaymentsPage />} />
          <Route path="invoices" element={<PlatformInvoicesPage />} />
          <Route path="webhooks" element={<PlatformWebhooksPage />} />
          <Route path="audit" element={<PlatformAuditPage />} />
        </Route>
      </Route>

      {/* Redirect root/unknown to clinic default home screen */}
      <Route path="/" element={<HomeRedirect />} />
      <Route path="*" element={<HomeRedirect />} />
      </Routes>
    </Suspense>
  );
}

export default App;