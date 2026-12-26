import { isDiscordOAuthEnabled } from "../lib/auth";
import { getServerPrefs } from "../lib/prefs";
import { loginAction } from "./actions";

export default function LoginPage({
  searchParams
}: {
  searchParams: { error?: string };
}) {
  const { lang, t } = getServerPrefs();
  const discordEnabled = isDiscordOAuthEnabled();

  const errorMessage = (() => {
    switch (searchParams.error) {
      case "ratelimit":
        return lang === "th"
          ? "ลองเข้าสู่ระบบผิดเกินจำนวนครั้ง กรุณารอ 1 นาทีแล้วลองใหม่ครับ"
          : "Too many failed attempts. Please wait 1 minute and try again.";
      case "not-staff":
        return lang === "th"
          ? "บัญชี Discord นี้ไม่มีสิทธิ์ Staff/Admin ในเซิร์ฟเวอร์ Hello CMU"
          : "This Discord account does not have Staff/Admin permission in Hello CMU.";
      case "oauth-invalid-client":
        return lang === "th"
          ? "ค่า DISCORD_CLIENT_SECRET ไม่ถูกต้องหรือถูก Reset ใหม่ กรุณาอัปเดตค่าใน Vercel"
          : "Invalid DISCORD_CLIENT_SECRET. Please update it in Vercel.";
      case "oauth-invalid-grant":
        return lang === "th"
          ? "รหัสยืนยันหมดอายุ หรือ Redirect URI ใน Discord Developer Portal ไม่ตรงกัน กรุณาลองใหม่"
          : "Authorization code expired or Redirect URI mismatch in Discord Developer Portal.";
      case "oauth-state":
      case "oauth-token":
      case "oauth-user":
      case "oauth-failed":
        return lang === "th"
          ? "ไม่สามารถเข้าสู่ระบบด้วย Discord ได้ กรุณาลองใหม่อีกครั้ง"
          : "Discord sign-in failed. Please try again.";
      case "1":
        return t.login.invalidPassword;
      default:
        return null;
    }
  })();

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
        {errorMessage ? <p className="message message-error">{errorMessage}</p> : null}
        {discordEnabled ? (
          <>
            <a className="button" href="/api/auth/discord">
              {lang === "th" ? "เข้าสู่ระบบด้วย Discord (ทีมงาน)" : "Sign in with Discord (Staff)"}
            </a>
            <div className="login-divider">
              <span>{lang === "th" ? "หรือใช้รหัสผ่านสำรอง" : "or backup password"}</span>
            </div>
          </>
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
            <button className={`button${discordEnabled ? " button-secondary" : ""}`} type="submit">
              {t.login.submit}
            </button>
          </div>
        </form>
      </div>
    </main>
  );
}
