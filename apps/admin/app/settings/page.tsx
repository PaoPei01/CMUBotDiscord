import { requireAdmin } from "../lib/auth";
import { getGuildSettingsById, listFaculties } from "../lib/verificationDb";
import { YEAR_LEVEL_OPTIONS } from "../lib/yearLevels";
import {
  runYearPromotionNowAction,
  saveFacultyMappingAction,
  saveGuildSettingsAction,
  saveYearSettingsAction
} from "./actions";

const DEFAULT_GUILD_ID = process.env.DISCORD_GUILD_ID ?? "1347892298624794727";

export default async function SettingsPage({
  searchParams
}: {
  searchParams?: { count?: string; error?: string; success?: string };
}) {
  requireAdmin();

  const [guildSettings, faculties] = await Promise.all([
    getGuildSettingsById(DEFAULT_GUILD_ID),
    listFaculties()
  ]);

  return (
    <main className="page">
      <div className="page-header">
        <div>
          <h1>Guild &amp; Faculty Settings</h1>
          <p className="muted">
            Configure Discord Role/Channel IDs for automated verification and map all 29 official CMU
            academic units.
          </p>
        </div>
      </div>

      {searchParams?.success === "guild-saved" ? (
        <div className="message message-success">Guild verification settings saved.</div>
      ) : null}
      {searchParams?.success === "faculty-saved" ? (
        <div className="message message-success">Faculty Discord mapping updated.</div>
      ) : null}
      {searchParams?.success === "year-saved" ? (
        <div className="message message-success">Year-level role mapping &amp; auto-promote settings saved.</div>
      ) : null}
      {searchParams?.success === "years-promoted" ? (
        <div className="message message-success">
          Annual year promotion executed: <strong>{searchParams.count ?? "0"}</strong> member(s)
          promoted.
        </div>
      ) : null}
      {searchParams?.error ? (
        <div className="message message-error">Failed to save settings ({searchParams.error}).</div>
      ) : null}

      <section className="panel">
        <h2>Discord Guild Verification Config</h2>
        <form action={saveGuildSettingsAction} className="form-grid">
          <label>
            Guild ID
            <input
              defaultValue={guildSettings?.guild_id ?? DEFAULT_GUILD_ID}
              name="guild_id"
              required
              type="text"
            />
          </label>
          <label>
            Dek CMU Role ID
            <input
              defaultValue={guildSettings?.dek_cmu_role_id ?? ""}
              name="dek_cmu_role_id"
              placeholder="Role ID for verified Dek CMU"
              type="text"
            />
          </label>
          <label>
            Outsider Role ID
            <input
              defaultValue={guildSettings?.outsider_role_id ?? ""}
              name="outsider_role_id"
              placeholder="Role ID for verified Outsider"
              type="text"
            />
          </label>
          <label>
            Unverified Role ID (รอการยืนยันตัวตน)
            <input
              defaultValue={guildSettings?.unverified_role_id ?? ""}
              name="unverified_role_id"
              placeholder="Role ID removed upon verification"
              type="text"
            />
          </label>
          <label>
            Verify Channel ID (#✔-ยืนยันตัวตน)
            <input
              defaultValue={guildSettings?.verify_channel_id ?? ""}
              name="verify_channel_id"
              type="text"
            />
          </label>
          <label>
            Special Review Channel ID (#ตรวจสอบการยืนยันตัวตน)
            <input
              defaultValue={guildSettings?.verify_review_channel_id ?? ""}
              name="verify_review_channel_id"
              type="text"
            />
          </label>
          <label>
            Staff Role ID (for Ticket access &amp; ping)
            <input
              defaultValue={guildSettings?.staff_role_id ?? ""}
              name="staff_role_id"
              type="text"
            />
          </label>
          <label>
            Ticket Category ID (ACTIVE TICKETS)
            <input
              defaultValue={guildSettings?.ticket_category_id ?? ""}
              name="ticket_category_id"
              type="text"
            />
          </label>
          <label>
            Ticket Log Channel ID (#ประวัติการรายงาน)
            <input
              defaultValue={guildSettings?.ticket_log_channel_id ?? ""}
              name="ticket_log_channel_id"
              type="text"
            />
          </label>
          <label>
            PM2.5 Daily Report Channel ID (#ค่าฝุ่นที่มช)
            <input
              defaultValue={guildSettings?.pm25_channel_id ?? ""}
              name="pm25_channel_id"
              type="text"
            />
          </label>
          <label>
            PM2.5 Alert Threshold (µg/m³)
            <input
              defaultValue={guildSettings?.pm25_alert_threshold ?? 38}
              min={1}
              name="pm25_alert_threshold"
              type="number"
            />
          </label>
          <label>
            Temp Voice Category ID (VOICE CREATOR)
            <input
              defaultValue={guildSettings?.temp_voice_category_id ?? ""}
              name="temp_voice_category_id"
              placeholder="Category ID for auto-created voice rooms"
              type="text"
            />
          </label>
          <label>
            Temp Voice General Creator Channel ID (➕ สร้างห้องคุยทั่วไป)
            <input
              defaultValue={guildSettings?.temp_voice_creator_channel_id ?? ""}
              name="temp_voice_creator_channel_id"
              placeholder="Voice channel ID"
              type="text"
            />
          </label>
          <label>
            Temp Voice Study Creator Channel ID (➕ สร้างห้องอ่านหนังสือ (Study))
            <input
              defaultValue={guildSettings?.temp_voice_study_channel_id ?? ""}
              name="temp_voice_study_channel_id"
              placeholder="Voice channel ID"
              type="text"
            />
          </label>
          <label>
            Allowed Email Domains (comma-separated)
            <input
              defaultValue={(guildSettings?.allowed_email_domains ?? ["cmu.ac.th"]).join(", ")}
              name="allowed_email_domains"
              type="text"
            />
          </label>
          <label>
            <input
              defaultChecked={guildSettings?.outsider_auto_approve ?? true}
              name="outsider_auto_approve"
              type="checkbox"
            />{" "}
            Auto-approve Outsiders (100% automated, no admin wait)
          </label>
          <div>
            <button className="button" type="submit">
              Save Guild Settings
            </button>
          </div>
        </form>
      </section>

      <section className="panel">
        <div className="section-heading">
          <h2>Year-Level Roles &amp; Auto-Promote</h2>
        </div>
        <p className="muted">
          Map Discord Role IDs for student year levels (used by <code>/year</code>, post-verification
          selection, and the annual auto-promote cron). Standard majors auto-promote up to Year 4;
          ARCH up to Year 5; MED/DENT/RX/VET up to Year 6 before transitioning to Alumni.{" "}
          {guildSettings?.last_year_promoted_academic_year
            ? `Last promoted academic year: BE ${guildSettings.last_year_promoted_academic_year}.`
            : "Not auto-promoted yet."}
        </p>
        <form action={saveYearSettingsAction} className="form-grid">
          <input name="guild_id" type="hidden" value={guildSettings?.guild_id ?? DEFAULT_GUILD_ID} />
          {YEAR_LEVEL_OPTIONS.map((option) => (
            <label key={option.code}>
              {option.label} ({option.code}) Role ID
              <input
                defaultValue={guildSettings?.year_role_ids?.[option.code] ?? ""}
                name={`year_role_${option.code}`}
                placeholder={`Discord Role ID for ${option.code}`}
                type="text"
              />
            </label>
          ))}
          <label>
            Auto-Promote Month (1–12, default 6 = June)
            <input
              defaultValue={guildSettings?.year_auto_promote_month ?? 6}
              max={12}
              min={1}
              name="year_auto_promote_month"
              type="number"
            />
          </label>
          <label>
            <input
              defaultChecked={guildSettings?.year_auto_promote_enabled ?? true}
              name="year_auto_promote_enabled"
              type="checkbox"
            />{" "}
            Enable annual auto-promotion (Cloudflare Worker cron)
          </label>
          <div>
            <button className="button" type="submit">
              Save Year-Level Settings
            </button>
          </div>
        </form>

        <hr style={{ margin: "1.5rem 0", borderColor: "var(--border, #e5e7eb)" }} />
        <form action={runYearPromotionNowAction} className="form-grid">
          <input name="guild_id" type="hidden" value={guildSettings?.guild_id ?? DEFAULT_GUILD_ID} />
          <label>
            <input name="confirm_promote" required type="checkbox" /> I confirm I want to promote
            all eligible approved Dek CMU students up one year level right now (e.g. ปี 1 → ปี 2).
          </label>
          <div>
            <button className="button button-secondary" type="submit">
              Promote Years Now (Manual Run)
            </button>
          </div>
        </form>
      </section>

      <section className="panel">
        <div className="section-heading">
          <h2>CMU Official Faculties, Colleges &amp; Institutes ({faculties.length})</h2>
        </div>
        <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Code</th>
              <th>Name (TH / EN)</th>
              <th>Cluster</th>
              <th>Discord Role ID / Channel ID / Official Website</th>
            </tr>
          </thead>
          <tbody>
            {faculties.map((faculty) => (
              <tr key={faculty.code}>
                <td>
                  <code>{faculty.code}</code>
                </td>
                <td>
                  <strong>{faculty.name_th}</strong>
                  <div className="muted">{faculty.name_en}</div>
                </td>
                <td>{faculty.cluster}</td>
                <td>
                  <form action={saveFacultyMappingAction} className="faculty-inline-form">
                    <input name="code" type="hidden" value={faculty.code} />
                    <input
                      aria-label={`${faculty.code} Discord Role ID`}
                      defaultValue={faculty.discord_role_id ?? ""}
                      name="discord_role_id"
                      placeholder="Role ID"
                      type="text"
                    />
                    <input
                      aria-label={`${faculty.code} Discord Channel ID`}
                      defaultValue={faculty.discord_channel_id ?? ""}
                      name="discord_channel_id"
                      placeholder="Channel ID"
                      type="text"
                    />
                    <input
                      aria-label={`${faculty.code} Official URL`}
                      defaultValue={faculty.official_url ?? ""}
                      name="official_url"
                      placeholder="https://..."
                      type="url"
                    />
                    <button className="button button-secondary" type="submit">
                      Save
                    </button>
                  </form>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        </div>
      </section>
    </main>
  );
}
