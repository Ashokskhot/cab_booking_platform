import { createBrowserRouter, Navigate } from 'react-router-dom';
import App from '../../App';
import { LoginPage } from '../../features/auth/components/login-page';
import { ProtectedRoute, PublicOnlyRoute } from './protected-route';

export const router = createBrowserRouter([
  {
    path: '/',
    element: (
      <ProtectedRoute>
        <App />
      </ProtectedRoute>
    ),
  },
  {
    path: '/login',
    element: (
      <PublicOnlyRoute>
        <LoginPage />
      </PublicOnlyRoute>
    ),
  },
  {
    path: '*',
    element: <Navigate to="/" replace />,
  },
]);