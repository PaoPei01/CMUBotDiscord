import { faqCsvHeaders } from "@campus-qa/database";

import { requireAdminSession } from "../lib/auth";
import { getServerPrefs } from "../lib/prefs";
import { CsvImportForm } from "./CsvImportForm";
import { SourceImportForm } from "./SourceImportForm";

export default async function ImportPage() {
  await requireAdminSession();
  const { lang, t } = getServerPrefs();

  return (
    <main className="page">
      <div className="page-header">
        <div>
          <h1>{t.import.title}</h1>
          <p className="muted">{t.import.subtitle}</p>
        </div>
      </div>

      <section className="section-gap">
        <div className="section-heading">
          <div>
            <h2>{t.import.aiTitle}</h2>
            <p className="muted">{t.import.aiDesc}</p>
          </div>
        </div>
        <SourceImportForm lang={lang} />
      </section>

      <section className="section-gap">
        <div className="section-heading">
          <div>
            <h2>{t.import.csvTitle}</h2>
            <p className="muted">{t.import.csvDesc}</p>
          </div>
        </div>
        <CsvImportForm lang={lang} requiredHeaders={[...faqCsvHeaders]} />
      </section>
    </main>
  );
}
