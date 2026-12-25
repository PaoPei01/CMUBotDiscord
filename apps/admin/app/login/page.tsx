import { getServerPrefs } from "../lib/prefs";
import { loginAction } from "./actions";

export default function LoginPage({
  searchParams
}: {
  searchParams: { error?: string };
}) {
  const { t } = getServerPrefs();

  return (
    <main className="login-shell">
      <div className="panel login-card">
        <div aria-hidden="true" className="login-badge">
          🐘
        </div>
        <h1>{t.login.title}</h1>
        <p className="muted" style={{ marginBottom: 22 }}>
          {t.login.subtitle}
        </p>
        {searchParams.error ? (
          <p className="message message-error">{t.login.invalidPassword}</p>
        ) : null}
        <form action={loginAction} className="field">
          <label className="field">
            {t.login.passwordLabel}
            <input
              autoComplete="current-password"
              name="password"
              placeholder={t.login.passwordPlaceholder}
              required
              type="password"
            />
          </label>
          <div className="actions">
            <button className="button" type="submit">
              {t.login.submit}
            </button>
          </div>
        </form>
      </div>
    </main>
  );
}
