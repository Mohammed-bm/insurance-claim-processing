import { useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../auth";
import AuthLayout from "../pages/AuthLayout";
import { useI18n } from "../i18n/I18n";
import { alert, btn, field, lbl, link, spinner } from "../components/Ui";

export default function Register() {
  const { t } = useI18n();
  const { register } = useAuth();
  const navigate = useNavigate();
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setBusy(true); setError("");
    try { await register(email, password, fullName); navigate("/", { replace: true }); }
    catch (err) { setError((err as Error).message); }
    finally { setBusy(false); }
  }

  return (
    <AuthLayout
      hero={t("regHero")}
      blurb={t("regBlurb")}
      chips={[t("chipPrivate"), t("chipFast")]}
    >
      <form onSubmit={onSubmit} className="mx-auto grid w-full max-w-[400px] content-start gap-3.5">
        <h1 className="text-2xl font-extrabold leading-tight tracking-tight md:text-[28px]">{t("regTitle")}</h1>
        <p className="-mt-1.5 mb-1.5 text-muted">{t("regSub")}</p>

        <div className="grid gap-1.5">
          <label htmlFor="name" className={lbl}>
            {t("fullName")} <small className="font-medium text-muted">{t("optional")}</small>
          </label>
          <input id="name" className={field} dir="auto" autoComplete="name" placeholder={t("fullName")}
                 value={fullName} onChange={e => setFullName(e.target.value)} />
        </div>

        <div className="grid gap-1.5">
          <label htmlFor="email" className={lbl}>{t("email")}</label>
          <input id="email" className={field} type="email" dir="auto" autoComplete="email" inputMode="email"
                 placeholder={t("emailPh")} value={email} onChange={e => setEmail(e.target.value)} required />
        </div>

        <div className="grid gap-1.5">
          <label htmlFor="password" className={lbl}>{t("password")}</label>
          <input id="password" className={field} type="password" dir="auto" autoComplete="new-password"
                 placeholder={t("passwordMinPh")} minLength={8}
                 value={password} onChange={e => setPassword(e.target.value)} required />
          <p className="text-[13px] text-muted">{t("passwordHint")}</p>
        </div>

        {error && <p className={alert} role="alert">{error}</p>}

        <button className={btn} disabled={busy} aria-busy={busy}>
          {busy && <span className={spinner} aria-hidden="true" />}
          {busy ? t("creating") : t("registerBtn")}
        </button>

        <p className="text-muted">{t("haveAccount")} <Link to="/login" className={link}>{t("loginLink")}</Link></p>
      </form>
    </AuthLayout>
  );
}