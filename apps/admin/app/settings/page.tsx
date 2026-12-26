import Link from "next/link";

import { ConfirmSubmitButton } from "../components/ConfirmSubmitButton";
import { requireAdminSession } from "../lib/auth";
import { formatFacultyCluster } from "../lib/labels";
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
type SettingsTab = "guild" | "domains" | "years" | "faculties";

export default async function SettingsPage({
  searchParams
}: {
  searchParams?: {
    cluster?: string;
    count?: string;
    error?: string;
    q?: string;
    success?: string;
    tab?: string;
  };
}) {
  await requireAdminSession();
  const { lang, t } = getServerPrefs();
  const isTh = lang === "th";

  const activeTab: SettingsTab =
    searchParams?.tab === "domains" ||
    searchParams?.tab === "years" ||
    searchParams?.tab === "faculties"
      ? searchParams.tab
      : "guild";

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

  const facultyQuery = (searchParams?.q ?? "").trim().toLowerCase();
  const activeCluster =
    searchParams?.cluster === "health" ||
    searchParams?.cluster === "sci_tech" ||
    searchParams?.cluster === "hum_soc"
      ? searchParams.cluster
      : "all";
  const filteredFaculties = faculties.filter((faculty) => {
    if (activeCluster !== "all" && faculty.cluster !== activeCluster) {
      return false;
    }
    if (!facultyQuery) {
      return true;
    }
    return (
      faculty.code.toLowerCase().includes(facultyQuery) ||
      faculty.name_th.toLowerCase().includes(facultyQuery) ||
      faculty.name_en.toLowerCase().includes(facultyQuery) ||
      faculty.cluster.toLowerCase().includes(facultyQuery)
    );
  });

  const tabs: Array<{ id: SettingsTab; label: string }> = [
    { id: "guild", label: isTh ? "เซิร์ฟเวอร์และช่อง" : "Guild & Channels" },
    { id: "domains", label: isTh ? `โดเมนอีเมล (${domainRules.length})` : `Email Domains (${domainRules.length})` },
    { id: "years", label: isTh ? "ยศชั้นปี & เลื่อนอัตโนมัติ" : "Year Roles & Cron" },
    { id: "faculties", label: isTh ? `29 คณะ/สถาบัน` : `Faculties (${faculties.length})` }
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

      <nav aria-label={isTh ? "หมวดหมู่การตั้งค่า" : "Settings sections"} className="tabs-bar">
        {tabs.map((tab) => (
          <Link
            className={`tab-link${activeTab === tab.id ? " tab-link-active" : ""}`}
            href={`/settings?tab=${tab.id}`}
            key={tab.id}
          >
            {tab.label}
          </Link>
        ))}
      </nav>

      {activeTab === "guild" ? (
        <section className="panel">
          <h2>{t.settings.guildConfigTitle}</h2>
          <form action={saveGuildSettingsAction} className="form-grid">
            <input name="tab" type="hidden" value="guild" />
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
                placeholder="Dedicated Discord Channel ID"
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
              {isTh ? "ห้องแจ้งเตือนปฏิทิน มช. (Calendar Channel ID)" : "Calendar Reminder Channel ID"}
              <input
                defaultValue={guildSettings?.calendar_channel_id ?? ""}
                name="calendar_channel_id"
                placeholder="Announcement / Calendar Channel ID"
                type="text"
              />
            </label>
            <label className="field">
              {isTh ? "ห้องสรุปสุขภาพเซิร์ฟเวอร์วันจันทร์ (Weekly Digest ID)" : "Weekly Digest Channel ID"}
              <input
                defaultValue={guildSettings?.weekly_digest_channel_id ?? ""}
                name="weekly_digest_channel_id"
                placeholder="Admin Channel ID for Monday digest"
                type="text"
              />
            </label>
            <label className="field">
              {t.settings.tempVoiceCategoryId}
              <input
                defaultValue={guildSettings?.temp_voice_category_id ?? ""}
                name="temp_voice_category_id"
                placeholder="Category ID"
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

          <hr />
          <div>
            <h3>{isTh ? "🛡️ สถานะการจำกัดห้องคำสั่งบอท (Channel Guard)" : "🛡️ Active Channel Guard"}</h3>
            <p className="muted" style={{ marginBottom: 10 }}>
              {isTh
                ? "คำสั่ง /vocab ถูกล็อกให้เล่นเฉพาะห้องมินิเกมและห้องบอทหลัก ส่วนคำสั่งทั่วไปที่พิมพ์นอกห้องบอทจะตอบแบบเห็นคนเดียวอัตโนมัติ:"
                : "Hard-guarded /vocab stays in its dedicated channels; general commands auto-switch to ephemeral replies outside bot channels:"}
            </p>
            <div className="header-list" style={{ flexWrap: "wrap", gap: 8 }}>
              <span className="header-chip">
                🤖 #ถาม-ช้างน้อย <code>1586246027395072031</code>
              </span>
              <span className="header-chip">
                🎮 #มินิเกมคำศัพท์-paovocab <code>1586231138387496970</code>
              </span>
              <span className="header-chip">
                🌫️ #ค่าฝุ่นที่มช <code>1586225140449021962</code>
              </span>
            </div>
          </div>
        </section>
      ) : null}

      {activeTab === "domains" ? (
        <section className="panel">
          <div className="section-heading">
            <h2>{t.settings.domainTitle}</h2>
          </div>
          <p className="muted">{t.settings.domainDesc}</p>
          {!hasDomainRulesColumn ? (
            <div className="message message-error">{t.settings.domainMigrationNotice}</div>
          ) : null}

          <div className="card-list">
            {domainRules.map((rule) => (
              <div className="domain-card" key={rule.domain}>
                <div className="domain-card-header">
                  <div>
                    <code>@{rule.domain}</code>{" "}
                    <strong>{rule.label}</strong>
                  </div>
                  <span className={`status ${rule.enabled ? "status-active" : "status-pending"}`}>
                    {rule.enabled ? t.settings.domainEnabled : t.settings.domainStandby}
                  </span>
                </div>
                <form action={saveEmailDomainRuleAction}>
                  <input name="tab" type="hidden" value="domains" />
                  <input
                    name="guild_id"
                    type="hidden"
                    value={guildSettings?.guild_id ?? DEFAULT_GUILD_ID}
                  />
                  <input name="original_domain" type="hidden" value={rule.domain} />
                  <div className="form-grid">
                    <label className="field">
                      {t.settings.domainColDomain}
                      <input
                        defaultValue={rule.domain}
                        name="domain"
                        placeholder="chula.ac.th"
                        required
                        type="text"
                      />
                    </label>
                    <label className="field">
                      {t.settings.domainColLabel}
                      <input
                        defaultValue={rule.label}
                        name="label"
                        placeholder="Dek CU"
                        required
                        type="text"
                      />
                    </label>
                    <label className="field">
                      {t.settings.domainColRoleId}
                      <input
                        defaultValue={rule.role_id ?? ""}
                        name="role_id"
                        placeholder="Discord Role ID"
                        type="text"
                      />
                    </label>
                  </div>
                  <div className="domain-card-footer">
                    <div className="domain-checks-group">
                      <label className="checkbox-row">
                        <input
                          defaultChecked={rule.allow_faculty_selection}
                          name="allow_faculty_selection"
                          type="checkbox"
                        />
                        <span>{t.settings.domainAllowFaculty}</span>
                      </label>
                      <label className="checkbox-row">
                        <input defaultChecked={rule.enabled} name="enabled" type="checkbox" />
                        <span>{t.settings.domainEnabled}</span>
                      </label>
                    </div>
                    <div className="header-list">
                      <button className="button button-secondary button-sm" type="submit">
                        {t.common.save}
                      </button>
                      {rule.domain !== "cmu.ac.th" ? (
                        <ConfirmSubmitButton
                          className="button button-danger button-sm"
                          confirmMessage={
                            isTh
                              ? `ยืนยันลบโดเมน @${rule.domain} ออกจากรายการ?`
                              : `Delete @${rule.domain} domain rule?`
                          }
                          formAction={deleteEmailDomainRuleAction}
                        >
                          {t.settings.domainDeleteBtn}
                        </ConfirmSubmitButton>
                      ) : null}
                    </div>
                  </div>
                </form>
              </div>
            ))}
          </div>

          <hr />
          <h3 style={{ fontSize: 16, margin: "0 0 12px" }}>{t.settings.domainAddTitle}</h3>
          <form action={saveEmailDomainRuleAction} className="form-grid">
            <input name="tab" type="hidden" value="domains" />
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
      ) : null}

      {activeTab === "years" ? (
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
            <input name="tab" type="hidden" value="years" />
            <input
              name="guild_id"
              type="hidden"
              value={guildSettings?.guild_id ?? DEFAULT_GUILD_ID}
            />
            {YEAR_LEVEL_OPTIONS.map((option) => (
              <label className="field" key={option.code}>
                {isTh ? option.label : option.labelEn} ({option.code}) Role ID
                <input
                  defaultValue={guildSettings?.year_role_ids?.[option.code] ?? ""}
                  name={`year_role_${option.code}`}
                  placeholder={`Role ID (${option.code})`}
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
            <input name="tab" type="hidden" value="years" />
            <input
              name="guild_id"
              type="hidden"
              value={guildSettings?.guild_id ?? DEFAULT_GUILD_ID}
            />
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
      ) : null}

      {activeTab === "faculties" ? (
        <section className="panel">
          <div className="section-heading">
            <h2>
              {t.settings.facultyTitle} ({filteredFaculties.length} / {faculties.length})
            </h2>
          </div>
          <div className="tabs-bar" style={{ marginBottom: 14 }}>
            {[
              { id: "all", label: isTh ? `ทั้งหมด (${faculties.length})` : `All (${faculties.length})` },
              {
                id: "health",
                label: `${formatFacultyCluster("health", lang)} (${faculties.filter((f) => f.cluster === "health").length})`
              },
              {
                id: "sci_tech",
                label: `${formatFacultyCluster("sci_tech", lang)} (${faculties.filter((f) => f.cluster === "sci_tech").length})`
              },
              {
                id: "hum_soc",
                label: `${formatFacultyCluster("hum_soc", lang)} (${faculties.filter((f) => f.cluster === "hum_soc").length})`
              }
            ].map((clusterTab) => (
              <Link
                className={`tab-link${activeCluster === clusterTab.id ? " tab-link-active" : ""}`}
                href={`/settings?tab=faculties&cluster=${clusterTab.id}${searchParams?.q ? `&q=${encodeURIComponent(searchParams.q)}` : ""}`}
                key={clusterTab.id}
              >
                {clusterTab.label}
              </Link>
            ))}
          </div>

          <form className="filters" style={{ marginBottom: 18 }}>
            <input name="tab" type="hidden" value="faculties" />
            <input name="cluster" type="hidden" value={activeCluster} />
            <label className="field">
              {t.common.search}
              <input
                defaultValue={searchParams?.q ?? ""}
                name="q"
                placeholder={isTh ? "ค้นหารหัสหรือชื่อคณะ..." : "Search code or faculty name..."}
              />
            </label>
            <div className="actions">
              <button className="button" type="submit">
                {t.common.filter}
              </button>
              <Link className="button button-secondary" href="/settings?tab=faculties">
                {t.common.reset}
              </Link>
            </div>
          </form>

          <div className="card-list">
            {filteredFaculties.map((faculty) => {
              const isConfigured = Boolean(faculty.discord_role_id && faculty.discord_channel_id);
              return (
                <details className="domain-card faculty-accordion" key={faculty.code}>
                  <summary className="faculty-accordion-summary">
                    <div>
                      <code>{faculty.code}</code>{" "}
                      <strong>{isTh ? faculty.name_th : faculty.name_en}</strong>
                      <div className="sub-meta">
                        {isTh ? faculty.name_en : faculty.name_th} ·{" "}
                        {isConfigured
                          ? isTh
                            ? "✅ ผูก Role/Channel แล้ว"
                            : "✅ Role & Channel linked"
                          : isTh
                            ? "⚠️ ยังไม่ครบ"
                            : "⚠️ Incomplete"}
                      </div>
                    </div>
                    <span className="header-chip">
                      {formatFacultyCluster(faculty.cluster, lang)}
                    </span>
                  </summary>
                  <form action={saveFacultyMappingAction} className="form-grid" style={{ marginTop: 14 }}>
                    <input name="tab" type="hidden" value="faculties" />
                    <input name="code" type="hidden" value={faculty.code} />
                    <label className="field">
                      Discord Role ID
                      <input
                        defaultValue={faculty.discord_role_id ?? ""}
                        name="discord_role_id"
                        placeholder="Role ID"
                        type="text"
                      />
                    </label>
                    <label className="field">
                      Discord Channel ID
                      <input
                        defaultValue={faculty.discord_channel_id ?? ""}
                        name="discord_channel_id"
                        placeholder="Channel ID"
                        type="text"
                      />
                    </label>
                    <label className="field">
                      {isTh ? "เว็บไซต์ทางการ" : "Official URL"}
                      <input
                        defaultValue={faculty.official_url ?? ""}
                        name="official_url"
                        placeholder="https://..."
                        type="url"
                      />
                    </label>
                    <div>
                      <button className="button button-secondary" type="submit">
                        {t.common.save}
                      </button>
                    </div>
                  </form>
                </details>
              );
            })}
          </div>
        </section>
      ) : null}
    </main>
  );
}
