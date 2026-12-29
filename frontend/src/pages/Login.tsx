import { useState, type FormEvent } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../auth";
import AuthLayout from "../pages/AuthLayout";
import { useI18n } from "../i18n/I18n";
import { alert, btn, field, lbl, link, spinner } from "../components/Ui";

export default function Login() {
  const { t } = useI18n();
  const { login } = useAuth();
  const navigate = useNavigate();
  const from = (useLocation().state as any)?.from?.pathname ?? "/dashboard";
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setBusy(true); setError("");
    try { await login(email, password); navigate(from, { replace: true }); }
    catch (err) { setError((err as Error).message); }
    finally { setBusy(false); }
  }

  return (
    <AuthLayout
      hero={t("loginHero")}
      blurb={t("loginBlurb")}
      chips={[t("chipIdentity"), t("chipDischarge"), t("chipBill")]}
    >
      <form onSubmit={onSubmit} className="mx-auto grid w-full max-w-[400px] content-start gap-3.5">
        <h1 className="text-2xl font-extrabold leading-tight tracking-tight md:text-[28px]">{t("loginTitle")}</h1>
        <p className="-mt-1.5 mb-1.5 text-muted">{t("loginSub")}</p>

        <div className="grid gap-1.5">
          <label htmlFor="email" className={lbl}>{t("email")}</label>
          <input id="email" className={field} type="email" dir="auto" autoComplete="email" inputMode="email"
                 placeholder={t("emailPh")} value={email} onChange={e => setEmail(e.target.value)} required />
        </div>

        <div className="grid gap-1.5">
          <label htmlFor="password" className={lbl}>{t("password")}</label>
          <input id="password" className={field} type="password" dir="auto" autoComplete="current-password"
                 placeholder={t("passwordPh")} value={password} onChange={e => setPassword(e.target.value)} required />
        </div>

        {error && <p className={alert} role="alert">{error}</p>}

        <button className={btn} disabled={busy} aria-busy={busy}>
          {busy && <span className={spinner} aria-hidden="true" />}
          {busy ? t("signingIn") : t("loginBtn")}
        </button>

        <p className="text-muted">{t("noAccount")} <Link to="/register" className={link}>{t("registerLink")}</Link></p>
      </form>
    </AuthLayout>
  );
}