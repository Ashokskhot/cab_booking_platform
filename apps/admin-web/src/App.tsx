import { useAuth } from './features/auth/hooks/use-auth';

function App() {
  const { user, logout } = useAuth();

  return (
    <main className="dashboard-page">
      <header className="dashboard-header">
        <div className="dashboard-brand">
          <span className="dashboard-mark" aria-hidden="true">C</span>
          <span>Cab Booking <strong>Admin</strong></span>
        </div>
        <div className="admin-account">
          <span className="admin-email">{user?.email}</span>
          <button type="button" className="logout-button" onClick={() => void logout()}>
            Sign out
          </button>
        </div>
      </header>
      <section className="dashboard-content">
        <p className="eyebrow">PLATFORM OPERATIONS</p>
        <h1>Welcome back</h1>
        <p className="dashboard-placeholder">
          Your secure admin session is active. Operational dashboard modules
          will be available here.
        </p>
        <div className="dashboard-status">
          <span className="status-dot" />
          Signed in as Super Admin
        </div>
      </section>
    </main>
  );
}

export default App;