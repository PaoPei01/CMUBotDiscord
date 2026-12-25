import { requireAdmin } from "../lib/auth";
import { getServerPrefs } from "../lib/prefs";
import {
  type AdminEmailDomainRule,
  getGuildSettingsById,
  listFaculties
} from "../lib/verificationDb";
import { YEAR_LEVEL_OPTIONS } from "../lib/yearLevels";
import {
  deleteEmailDomainRuleAction,
  runYearPromotionNowAction,
  saveEmailDomainRuleAction,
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
  const { t } = getServerPrefs();

  const [guildSettings, faculties] = await Promise.all([
    getGuildSettingsById(DEFAULT_GUILD_ID),
    listFaculties()
  ]);

  const hasDomainRulesColumn = Array.isArray(guildSettings?.email_domain_rules);
  const domainRules: AdminEmailDomainRule[] =
    hasDomainRulesColumn && (guildSettings?.email_domain_rules?.length ?? 0) > 0
      ? guildSettings?.email_domain_rules ?? []
      : [
          {
            allow_faculty_selection: true,
            domain: "cmu.ac.th",
            enabled: true,
            label: "Dek CMU",
            role_id: guildSettings?.dek_cmu_role_id ?? null
          },
          {
            allow_faculty_selection: false,
            domain: "chula.ac.th",
            enabled: false,
            label: "Dek CU",
            role_id: null
          }
        ];

  return (
    <main className="page">
      <div className="page-header">
        <div>
          <h1>{t.settings.title}</h1>
          <p className="muted">{t.settings.subtitle}</p>
        </div>
      </div>

      {searchParams?.success === "guild-saved" ? (
        <div className="message message-success">{t.settings.successGuildSaved}</div>
      ) : null}
      {searchParams?.success === "domain-saved" ? (
        <div className="message message-success">{t.settings.successDomainSaved}</div>
      ) : null}
      {searchParams?.success === "domain-deleted" ? (
        <div className="message message-success">{t.settings.successDomainDeleted}</div>
      ) : null}
      {searchParams?.success === "faculty-saved" ? (
        <div className="message message-success">{t.settings.successFacultySaved}</div>
      ) : null}
      {searchParams?.success === "year-saved" ? (
        <div className="message message-success">{t.settings.successYearSaved}</div>
      ) : null}
      {searchParams?.success === "years-promoted" ? (
        <div className="message message-success">
          {t.settings.successYearsPromotedPrefix} <strong>{searchParams.count ?? "0"}</strong>{" "}
          {t.settings.successYearsPromotedSuffix}
        </div>
      ) : null}
      {searchParams?.error ? (
        <div className="message message-error">
          {t.settings.errorBanner} ({searchParams.error}).
        </div>
      ) : null}

      <section className="panel">
        <h2>{t.settings.guildConfigTitle}</h2>
        <form action={saveGuildSettingsAction} className="form-grid">
          <label className="field">
            {t.settings.guildId}
            <input
              defaultValue={guildSettings?.guild_id ?? DEFAULT_GUILD_ID}
              name="guild_id"
              required
              type="text"
            />
          </label>
          <label className="field">
            {t.settings.dekCmuRoleId}
            <input
              defaultValue={guildSettings?.dek_cmu_role_id ?? ""}
              name="dek_cmu_role_id"
              placeholder="Role ID for verified Dek CMU"
              type="text"
            />
          </label>
          <label className="field">
            {t.settings.outsiderRoleId}
            <input
              defaultValue={guildSettings?.outsider_role_id ?? ""}
              name="outsider_role_id"
              placeholder="Role ID for verified Outsider"
              type="text"
            />
          </label>
          <label className="field">
            {t.settings.unverifiedRoleId}
            <input
              defaultValue={guildSettings?.unverified_role_id ?? ""}
              name="unverified_role_id"
              placeholder="Role ID removed upon verification"
              type="text"
            />
          </label>
          <label className="field">
            {t.settings.verifyChannelId}
            <input
              defaultValue={guildSettings?.verify_channel_id ?? ""}
              name="verify_channel_id"
              type="text"
            />
          </label>
          <label className="field">
            {t.settings.verifyReviewChannelId}
            <input
              defaultValue={guildSettings?.verify_review_channel_id ?? ""}
              name="verify_review_channel_id"
              type="text"
            />
          </label>
          <label className="field">
            {t.settings.verifyLogChannelId}
            <input
              defaultValue={guildSettings?.verify_log_channel_id ?? ""}
              name="verify_log_channel_id"
              placeholder="Dedicated Discord Channel ID for auto-verify logs"
              type="text"
            />
          </label>
          <label className="field">
            {t.settings.staffRoleId}
            <input
              defaultValue={guildSettings?.staff_role_id ?? ""}
              name="staff_role_id"
              type="text"
            />
          </label>
          <label className="field">
            {t.settings.ticketCategoryId}
            <input
              defaultValue={guildSettings?.ticket_category_id ?? ""}
              name="ticket_category_id"
              type="text"
            />
          </label>
          <label className="field">
            {t.settings.ticketLogChannelId}
            <input
              defaultValue={guildSettings?.ticket_log_channel_id ?? ""}
              name="ticket_log_channel_id"
              type="text"
            />
          </label>
          <label className="field">
            {t.settings.pm25ChannelId}
            <input
              defaultValue={guildSettings?.pm25_channel_id ?? ""}
              name="pm25_channel_id"
              type="text"
            />
          </label>
          <label className="field">
            {t.settings.pm25AlertThreshold}
            <input
              defaultValue={guildSettings?.pm25_alert_threshold ?? 38}
              min={1}
              name="pm25_alert_threshold"
              type="number"
            />
          </label>
          <label className="field">
            {t.settings.tempVoiceCategoryId}
            <input
              defaultValue={guildSettings?.temp_voice_category_id ?? ""}
              name="temp_voice_category_id"
              placeholder="Category ID for auto-created voice rooms"
              type="text"
            />
          </label>
          <label className="field">
            {t.settings.tempVoiceGeneralId}
            <input
              defaultValue={guildSettings?.temp_voice_creator_channel_id ?? ""}
              name="temp_voice_creator_channel_id"
              placeholder="Voice channel ID"
              type="text"
            />
          </label>
          <label className="field">
            {t.settings.tempVoiceStudyId}
            <input
              defaultValue={guildSettings?.temp_voice_study_channel_id ?? ""}
              name="temp_voice_study_channel_id"
              placeholder="Voice channel ID"
              type="text"
            />
          </label>
          <label className="field field-full">
            {t.settings.allowedDomains}
            <input
              defaultValue={(guildSettings?.allowed_email_domains ?? ["cmu.ac.th"]).join(", ")}
              name="allowed_email_domains"
              type="text"
            />
          </label>
          <label className="checkbox-row field-full">
            <input
              defaultChecked={guildSettings?.outsider_auto_approve ?? true}
              name="outsider_auto_approve"
              type="checkbox"
            />
            <span>{t.settings.outsiderAutoApprove}</span>
          </label>
          <div className="field-full">
            <button className="button" type="submit">
              {t.settings.saveGuildBtn}
            </button>
          </div>
        </form>
      </section>

      <section className="panel">
        <div className="section-heading">
          <h2>{t.settings.domainTitle}</h2>
        </div>
        <p className="muted">{t.settings.domainDesc}</p>
        {!hasDomainRulesColumn ? (
          <div className="message message-error">{t.settings.domainMigrationNotice}</div>
        ) : null}

        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>{t.settings.domainColDomain}</th>
                <th>{t.settings.domainColStatus}</th>
                <th>
                  {t.settings.domainColLabel} / {t.settings.domainColRoleId} /{" "}
                  {t.settings.domainColActions}
                </th>
              </tr>
            </thead>
            <tbody>
              {domainRules.map((rule) => (
                <tr key={rule.domain}>
                  <td>
                    <code>@{rule.domain}</code>
                  </td>
                  <td>
                    <span className={`status ${rule.enabled ? "status-active" : "status-pending"}`}>
                      {rule.enabled ? t.settings.domainEnabled : t.settings.domainStandby}
                    </span>
                  </td>
                  <td>
                    <div style={{ alignItems: "center", display: "flex", gap: 8 }}>
                      <form action={saveEmailDomainRuleAction} className="domain-rule-form">
                        <input
                          name="guild_id"
                          type="hidden"
                          value={guildSettings?.guild_id ?? DEFAULT_GUILD_ID}
                        />
                        <input name="original_domain" type="hidden" value={rule.domain} />
                        <input
                          aria-label={t.settings.domainColDomain}
                          defaultValue={rule.domain}
                          name="domain"
                          placeholder="chula.ac.th"
                          required
                          type="text"
                        />
                        <input
                          aria-label={t.settings.domainColLabel}
                          defaultValue={rule.label}
                          name="label"
                          placeholder="Dek CU"
                          required
                          type="text"
                        />
                        <input
                          aria-label={t.settings.domainColRoleId}
                          defaultValue={rule.role_id ?? ""}
                          name="role_id"
                          placeholder="Discord Role ID"
                          type="text"
                        />
                        <label className="domain-rule-checks">
                          <input
                            defaultChecked={rule.allow_faculty_selection}
                            name="allow_faculty_selection"
                            type="checkbox"
                          />
                          <span>{t.settings.domainAllowFaculty}</span>
                        </label>
                        <label className="domain-rule-checks">
                          <input defaultChecked={rule.enabled} name="enabled" type="checkbox" />
                          <span>{t.settings.domainEnabled}</span>
                        </label>
                        <button className="button button-secondary" type="submit">
                          {t.common.save}
                        </button>
                      </form>
                      {rule.domain !== "cmu.ac.th" ? (
                        <form action={deleteEmailDomainRuleAction}>
                          <input
                            name="guild_id"
                            type="hidden"
                            value={guildSettings?.guild_id ?? DEFAULT_GUILD_ID}
                          />
                          <input name="domain" type="hidden" value={rule.domain} />
                          <button className="button button-secondary" type="submit">
                            {t.settings.domainDeleteBtn}
                          </button>
                        </form>
                      ) : null}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <hr />
        <h3 style={{ fontSize: 15, margin: "0 0 12px" }}>{t.settings.domainAddTitle}</h3>
        <form action={saveEmailDomainRuleAction} className="form-grid">
          <input
            name="guild_id"
            type="hidden"
            value={guildSettings?.guild_id ?? DEFAULT_GUILD_ID}
          />
          <label className="field">
            {t.settings.domainColDomain}
            <input name="domain" placeholder="ku.th / mahidol.ac.th" required type="text" />
          </label>
          <label className="field">
            {t.settings.domainColLabel}
            <input name="label" placeholder="Dek KU / Dek MU" required type="text" />
          </label>
          <label className="field">
            {t.settings.domainColRoleId}
            <input name="role_id" placeholder="Discord Role ID (optional)" type="text" />
          </label>
          <label className="checkbox-row field-full">
            <input name="allow_faculty_selection" type="checkbox" />
            <span>{t.settings.domainAllowFaculty}</span>
          </label>
          <label className="checkbox-row field-full">
            <input name="enabled" type="checkbox" />
            <span>{t.settings.domainEnabled}</span>
          </label>
          <div className="field-full">
            <button className="button" type="submit">
              {t.settings.domainAddBtn}
            </button>
          </div>
        </form>
      </section>

      <section className="panel">
        <div className="section-heading">
          <h2>{t.settings.yearTitle}</h2>
        </div>
        <p className="muted">
          {t.settings.yearDesc}{" "}
          {guildSettings?.last_year_promoted_academic_year
            ? `${t.settings.lastPromotedPrefix} ${guildSettings.last_year_promoted_academic_year}.`
            : t.settings.notPromotedYet}
        </p>
        <form action={saveYearSettingsAction} className="form-grid">
          <input name="guild_id" type="hidden" value={guildSettings?.guild_id ?? DEFAULT_GUILD_ID} />
          {YEAR_LEVEL_OPTIONS.map((option) => (
            <label className="field" key={option.code}>
              {option.label} ({option.code}) Role ID
              <input
                defaultValue={guildSettings?.year_role_ids?.[option.code] ?? ""}
                name={`year_role_${option.code}`}
                placeholder={`Discord Role ID for ${option.code}`}
                type="text"
              />
            </label>
          ))}
          <label className="field">
            {t.settings.autoPromoteMonth}
            <input
              defaultValue={guildSettings?.year_auto_promote_month ?? 6}
              max={12}
              min={1}
              name="year_auto_promote_month"
              type="number"
            />
          </label>
          <label className="checkbox-row field-full">
            <input
              defaultChecked={guildSettings?.year_auto_promote_enabled ?? true}
              name="year_auto_promote_enabled"
              type="checkbox"
            />
            <span>{t.settings.autoPromoteEnabled}</span>
          </label>
          <div className="field-full">
            <button className="button" type="submit">
              {t.settings.saveYearBtn}
            </button>
          </div>
        </form>

        <hr />
        <form action={runYearPromotionNowAction} className="field">
          <input name="guild_id" type="hidden" value={guildSettings?.guild_id ?? DEFAULT_GUILD_ID} />
          <label className="checkbox-row">
            <input name="confirm_promote" required type="checkbox" />
            <span>{t.settings.bulkPromoteCheckbox}</span>
          </label>
          <div className="actions">
            <button className="button button-secondary" type="submit">
              {t.settings.bulkPromoteSubmit}
            </button>
          </div>
        </form>
      </section>

      <section className="panel">
        <div className="section-heading">
          <h2>
            {t.settings.facultyTitle} ({faculties.length})
          </h2>
        </div>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>{t.settings.facultyCode}</th>
                <th>{t.settings.facultyName}</th>
                <th>{t.settings.facultyCluster}</th>
                <th>{t.settings.facultyMappingHeader}</th>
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
                        {t.common.save}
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
