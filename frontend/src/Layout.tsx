import { Link, Navigate, Outlet, useLocation } from "react-router-dom";
import { useAuth } from "./auth";

export function ProtectedRoute() {
  const { user, loading } = useAuth();
  const location = useLocation();
  if (loading) return <p>Loading…</p>;           // don't redirect before /me finishes
  if (!user) return <Navigate to="/login" state={{ from: location }} replace />;
  return <Outlet />;
}

export function Layout() {
  const { user, logout } = useAuth();
  return (
    <>
      <nav style={{ display: "flex", gap: 16, padding: 12, borderBottom: "1px solid #ddd" }}>
        <Link to="/">Dashboard</Link>
        <Link to="/upload">Upload</Link>
        <Link to="/claims">History</Link>
        <span style={{ marginLeft: "auto" }}>{user?.email}</span>
        <button onClick={logout}>Logout</button>
      </nav>
      <main style={{ padding: 16, maxWidth: 960, margin: "0 auto" }}>
        <Outlet />
      </main>
    </>
  );
}