import { createBrowserRouter, Navigate } from 'react-router-dom';
import { AdminShell } from '../../features/dashboard/components/admin-shell';
import { LoginPage } from '../../features/auth/components/login-page';
import { ProtectedRoute, PublicOnlyRoute } from './protected-route';
import { DashboardPage } from '../../features/dashboard/dashboard-page';
import { DriversPage } from '../../features/drivers/drivers-page';
import { DriverDetailPage } from '../../features/drivers/driver-detail-page';
import { VehiclesPage } from '../../features/vehicles/vehicles-page';
import { VehicleDetailPage } from '../../features/vehicles/vehicle-detail-page';
import { CompliancePage } from '../../features/compliance/compliance-page';
import { ComplianceDetailPage } from '../../features/compliance/compliance-detail-page';
import { AuditLogsPage } from '../../features/audit-logs/audit-logs-page';
import { CompaniesPage } from '../../features/companies/companies-page';
import { CompanyDetailPage } from '../../features/companies/company-detail-page';
import { UsersPage } from '../../features/users/users-page';
import { NotFoundPage } from '../../features/dashboard/not-found-page';

export const router = createBrowserRouter([
  {
    path: '/',
    element: <ProtectedRoute><AdminShell /></ProtectedRoute>,
    children: [
      { index: true, element: <Navigate to="/dashboard" replace /> },
      { path: 'dashboard', element: <DashboardPage /> },
      { path: 'companies', element: <CompaniesPage /> },
      { path: 'companies/:companyId', element: <CompanyDetailPage /> },
      { path: 'drivers', element: <DriversPage /> },
      { path: 'drivers/:driverId', element: <DriverDetailPage /> },
      { path: 'vehicles', element: <VehiclesPage /> },
      { path: 'vehicles/:vehicleId', element: <VehicleDetailPage /> },
      { path: 'compliance', element: <CompliancePage /> },
      { path: 'compliance/:documentId', element: <ComplianceDetailPage /> },
      { path: 'users', element: <UsersPage /> },
      { path: 'audit-logs', element: <AuditLogsPage /> },
      { path: '*', element: <NotFoundPage /> },
    ],
  },
  {
    path: '/login',
    element: (
      <PublicOnlyRoute>
        <LoginPage />
      </PublicOnlyRoute>
    ),
  },
]);