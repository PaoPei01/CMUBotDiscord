import { loginAction } from "./actions";

export default function LoginPage({
  searchParams
}: {
  searchParams: { error?: string };
}) {
  return (
    <main className="login-shell">
      <div className="panel login-card">
        <div aria-hidden="true" className="login-badge">
          🐘
        </div>
        <h1>Hello CMU Admin</h1>
        <p className="muted" style={{ marginBottom: 22 }}>
          Sign in with your administrator password to manage verifications, tickets, and verified
          FAQs.
        </p>
        {searchParams.error ? (
          <p className="message message-error">Invalid admin password.</p>
        ) : null}
        <form action={loginAction} className="field">
          <label className="field">
            Admin Password
            <input
              autoComplete="current-password"
              name="password"
              placeholder="Enter ADMIN_PASSWORD"
              required
              type="password"
            />
          </label>
          <div className="actions">
            <button className="button" type="submit">
              Sign In
            </button>
          </div>
        </form>
      </div>
    </main>
  );
}
