import { Routes, Route, Navigate } from 'react-router-dom';
import { Layout } from './components/Layout';
import { LoginPage } from './pages/auth/LoginPage';
import { ForgotPasswordPage } from './pages/auth/ForgotPasswordPage';
import { ResetPasswordPage } from './pages/auth/ResetPasswordPage';
import { ChangePasswordPage } from './pages/auth/ChangePasswordPage';
import { DashboardPage } from './pages/dashboard/DashboardPage';
import { DashboardBuilderPage } from './pages/dashboard/DashboardBuilderPage';
import { PatientsListPage } from './pages/patients/PatientsListPage';
import { PatientCreatePage } from './pages/patients/PatientCreatePage';
import { PatientModifyPage } from './pages/patients/PatientModifyPage';
import { PatientSearchPage } from './pages/patients/PatientSearchPage';
import { PatientDetailPage } from './pages/patients/PatientDetailPage';
import { PatientEditPage } from './pages/patients/PatientEditPage';
import { PatientDocumentsPage } from './pages/patients/PatientDocumentsPage';
import { PatientHistoryPage } from './pages/patients/PatientHistoryPage';
import { OpVisitDetailPage } from './pages/patients/OpVisitDetailPage';
import { ClinicalCreatePage } from './pages/clinical/ClinicalCreatePage';
import { TherapyCasesListPage } from './pages/therapy/TherapyCasesListPage';
import { TherapyCreatePage } from './pages/therapy/TherapyCreatePage';
import { TherapyDetailPage } from './pages/therapy/TherapyDetailPage';
import { TherapyPackagesPage } from './pages/therapy/TherapyPackagesPage';
import { SoapTemplateMastersPage } from './pages/therapy/SoapTemplateMastersPage';
import { GroupSessionsPage } from './pages/therapy/GroupSessionsPage';
import { TherapyPatientDashboardPage } from './pages/therapy/TherapyPatientDashboardPage';
import { DoctorSessionsPage } from './pages/doctor/DoctorSessionsPage';
import { DoctorSessionWorkspacePage } from './pages/doctor/DoctorSessionWorkspacePage';
import { DoctorDashboardPage } from './pages/doctor/DoctorDashboardPage';
import { AppointmentsListPage } from './pages/appointments/AppointmentsListPage';
import { AssignDoctorPage } from './pages/appointments/AssignDoctorPage';
import { AppointmentsCalendarPage } from './pages/appointments/AppointmentsCalendarPage';
import { AppointmentDaySchedulerPage } from './pages/appointments/AppointmentDaySchedulerPage';
import { AppointmentSlotsPage } from './pages/appointments/AppointmentSlotsPage';
import { AppointmentDetailPage } from './pages/appointments/AppointmentDetailPage';
import { LabDashboardPage } from './pages/lab/LabDashboardPage';
import { LabProcedureCreatePage } from './pages/lab/LabProcedureCreatePage';
import { InvoicesListPage } from './pages/billing/InvoicesListPage';
import { InvoiceCreatePage } from './pages/billing/InvoiceCreatePage';
import { InvoiceDetailPage } from './pages/billing/InvoiceDetailPage';
import { InvoicePrintPage } from './pages/billing/InvoicePrintPage';
import { BillingReportPage } from './pages/billing/BillingReportPage';
import { RevenueReportPage } from './pages/billing/RevenueReportPage';
import { OpRegistrationReceiptPage } from './pages/patients/OpRegistrationReceiptPage';
import { OpReceiptReprintPage } from './pages/patients/OpReceiptReprintPage';
import { ServiceMasterPage } from './pages/patients/ServiceMasterPage';
import { PaymentsPage } from './pages/billing/PaymentsPage';
import { InventoryOverviewPage } from './pages/inventory/InventoryOverviewPage';
import { InventoryItemMasterPage } from './pages/inventory/InventoryItemMasterPage';
import { InventoryStockReportPage } from './pages/inventory/InventoryStockReportPage';
import { InventorySalesReportPage } from './pages/inventory/InventorySalesReportPage';
import { InventoryStockEntryPage } from './pages/inventory/InventoryStockEntryPage';
import { InventoryReturnRequestsPage } from './pages/inventory/InventoryReturnRequestsPage';
import { InventoryReturnsReportPage } from './pages/inventory/InventoryReturnsReportPage';
// WhatsApp communication disabled in v1
// import { CommunicationPage } from './pages/communication/CommunicationPage';
import { ReportsPage } from './pages/reports/ReportsPage';
import { OpReportPage } from './pages/reports/OpReportPage';
import { DocumentsPage } from './pages/documents/DocumentsPage';
import { AiPage } from './pages/ai/AiPage';
import { UsersPage } from './pages/admin/UsersPage';
import { EmployeesMasterPage } from './pages/admin/EmployeesMasterPage';
import { RolesPage } from './pages/admin/RolesPage';
import { AuditPage } from './pages/admin/AuditPage';
import { SettingsPage } from './pages/admin/SettingsPage';
import { WhatsappMonitorPage } from './pages/admin/WhatsappMonitorPage';
import { AttendanceTodayPage } from './pages/attendance/AttendanceTodayPage';
import { AttendanceHistoryPage } from './pages/attendance/AttendanceHistoryPage';
import { AttendanceLeavePage } from './pages/attendance/AttendanceLeavePage';
import { AdminAttendanceDashboardPage } from './pages/admin/attendance/AdminAttendanceDashboardPage';
import { AdminAttendanceSettingsPage } from './pages/admin/attendance/AdminAttendanceSettingsPage';
import { AdminAttendanceDevicesPage } from './pages/admin/attendance/AdminAttendanceDevicesPage';
import { AdminAttendanceReportsPage } from './pages/admin/attendance/AdminAttendanceReportsPage';
import { AdminAttendanceLeavePage } from './pages/admin/attendance/AdminAttendanceLeavePage';
import { ClinicSetupPage } from './pages/onboarding/ClinicSetupPage';
import { PricingPage } from './pages/subscription/PricingPage';
import { SubscriptionBillingPage } from './pages/subscription/SubscriptionBillingPage';
import { SubscriptionCheckoutPage } from './pages/subscription/SubscriptionCheckoutPage';
import { SubscriptionPaymentsPage } from './pages/subscription/SubscriptionPaymentsPage';
import { SubscriptionInvoicesPage } from './pages/subscription/SubscriptionInvoicesPage';
import { ClinicSignupPage } from './pages/subscription/ClinicSignupPage';
import { PlatformLayout } from './pages/platform/PlatformLayout';
import { PlatformDashboardPage } from './pages/platform/PlatformDashboardPage';
import { PlatformSubscriptionsPage } from './pages/platform/PlatformSubscriptionsPage';
import { PlatformSubscriptionDetailPage } from './pages/platform/PlatformSubscriptionDetailPage';
import { PlatformAuditPage } from './pages/platform/PlatformAuditPage';
import {
  PlatformPaymentsPage,
  PlatformInvoicesPage,
  PlatformWebhooksPage,
} from './pages/platform/PlatformListsPages';
import { ProtectedRoute } from './components/ProtectedRoute';
import { useAuth } from './auth/AuthContext';
import { resolveHomeScreen } from './auth/rbac';

function HomeRedirect() {
  const { user, ready } = useAuth();
  if (!ready) return null;
  if (!user) return <Navigate to="/login" replace />;
  const isPlatformOnly = user.roles.includes('SUPER_ADMIN') && !user.roles.includes('ADMIN');
  if (isPlatformOnly) return <Navigate to="/platform" replace />;
  const target = resolveHomeScreen(user.homeScreen, user.roles, user.staffType, user.permissions);
  return <Navigate to={target} replace />;
}

function App() {
  return (
    <Routes>
      {/* Public routes */}
      <Route path="/login" element={<LoginPage />} />
      <Route path="/forgot-password" element={<ForgotPasswordPage />} />
      <Route path="/reset-password/:token" element={<ResetPasswordPage />} />
      <Route path="/pricing" element={<PricingPage />} />
      <Route path="/signup" element={<ClinicSignupPage />} />
      <Route path="/register" element={<ClinicSignupPage />} />

      <Route
        path="/platform"
        element={
          <ProtectedRoute pathOverride="/platform">
            <PlatformLayout />
          </ProtectedRoute>
        }
      >
        <Route index element={<PlatformDashboardPage />} />
        <Route path="subscriptions" element={<PlatformSubscriptionsPage />} />
        <Route path="subscriptions/:id" element={<PlatformSubscriptionDetailPage />} />
        <Route path="payments" element={<PlatformPaymentsPage />} />
        <Route path="invoices" element={<PlatformInvoicesPage />} />
        <Route path="webhooks" element={<PlatformWebhooksPage />} />
        <Route path="audit" element={<PlatformAuditPage />} />
      </Route>

      <Route
        path="/billing/:id/print"
        element={
          <ProtectedRoute>
            <InvoicePrintPage />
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
      </Route>

      {/* Redirect root/unknown to clinic default home screen */}
      <Route path="/" element={<HomeRedirect />} />
      <Route path="*" element={<HomeRedirect />} />
    </Routes>
  );
}

export default App;