import { useEffect, useState } from "react";
import {
  Link,
  Navigate,
  Outlet,
  useLocation,
} from "react-router-dom";
import { useAuth } from "../auth";
import { translations, type Lang, type Key } from "../i18n/translations";

export function ProtectedRoute() {
  const { user, loading } = useAuth();
  const location = useLocation();

  if (loading) return <p>Loading…</p>;

  if (!user) {
    return (
      <Navigate
        to="/login"
        state={{ from: location }}
        replace
      />
    );
  }

  return <Outlet />;
}

export function Layout() {
  const { user, logout } = useAuth();

  const [lang] = useState<Lang>(() => {
    return localStorage.getItem("claims-lang") === "ar" ? "ar" : "en";
  });

  const [menuOpen, setMenuOpen] = useState(false);

  const isArabic = lang === "ar";
  const t = (key: Key) => translations[lang][key];

  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dir = isArabic ? "rtl" : "ltr";
  }, [lang, isArabic]);

  const navLinkClass =
    "rounded-lg px-3 py-2 text-sm font-medium text-ink transition hover:bg-brand/10";

  return (
    <div dir={isArabic ? "rtl" : "ltr"} className="min-h-screen bg-page">
      <nav className="border-b border-line bg-white">
        <div className="mx-auto flex w-full max-w-5xl flex-col gap-3 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">

          {/* Brand and mobile menu */}
          <div className="flex items-center justify-between">
            <Link to="/" className="text-lg font-bold text-brand">
              {t("brand")}
            </Link>

            <button
              onClick={() => setMenuOpen(!menuOpen)}
              className="rounded-lg border border-line px-3 py-2 sm:hidden"
              aria-label="Toggle navigation"
              aria-expanded={menuOpen}
            >
              {menuOpen ? "✕" : "☰"}
            </button>
          </div>

          {/* Navigation */}
          <div
            className={`${
              menuOpen ? "flex" : "hidden"
            } flex-col gap-1 sm:flex sm:flex-row sm:items-center sm:gap-2`}
          >
            <Link
              to="/"
              onClick={() => setMenuOpen(false)}
              className={navLinkClass}
            >
              {t("navDashboard")}
            </Link>

            <Link
              to="/upload"
              onClick={() => setMenuOpen(false)}
              className={navLinkClass}
            >
              {t("navUpload")}
            </Link>

            <Link
              to="/claims"
              onClick={() => setMenuOpen(false)}
              className={navLinkClass}
            >
              {t("navHistory")}
            </Link>

            <div className="my-2 border-t border-line sm:hidden" />

            <span className="max-w-full truncate px-3 py-2 text-sm text-muted">
              {user?.email}
            </span>

            <button
              onClick={logout}
              className="rounded-lg bg-brand px-4 py-2 text-sm font-medium text-brand-ink"
            >
              {t("logout")}
            </button>
          </div>
        </div>
      </nav>

      <main className="mx-auto w-full max-w-5xl px-4 py-5 sm:py-6">
        <Outlet context={{ lang, t }} />
      </main>
    </div>
  );
}
