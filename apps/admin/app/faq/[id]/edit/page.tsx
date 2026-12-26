import { notFound } from "next/navigation";

import { ConfirmSubmitButton } from "../../../components/ConfirmSubmitButton";
import { FaqForm } from "../../../components/FaqForm";
import { requireAdminSession } from "../../../lib/auth";
import { getAdminDatabase } from "../../../lib/database";
import { getServerPrefs } from "../../../lib/prefs";
import { deactivateFaqAction, updateFaqAction } from "../../actions";

type EditFAQPageProps = {
  params: {
    id: string;
  };
  searchParams: {
    success?: string;
  };
};

export default async function EditFAQPage({
  params,
  searchParams
}: EditFAQPageProps) {
  await requireAdminSession();
  const { lang } = getServerPrefs();
  const isTh = lang === "th";

  const faq = await getAdminDatabase().getFaq(params.id);

  if (!faq) {
    notFound();
  }

  const updateCurrentFaq = updateFaqAction.bind(null, params.id);
  const archiveCurrentFaq = deactivateFaqAction.bind(null, params.id);

  return (
    <main className="page">
      <div className="page-header">
        <div>
          <h1>{isTh ? "แก้ไข FAQ" : "Edit FAQ"}</h1>
          <p className="muted">
            {isTh
              ? "อัปเดตคำถาม คำตอบ และข้อมูลแหล่งอ้างอิงที่ผ่านการตรวจสอบ"
              : "Update verified FAQ content and citation metadata."}
          </p>
        </div>
        {faq.status !== "inactive" ? (
          <form action={archiveCurrentFaq}>
            <ConfirmSubmitButton
              className="button button-danger"
              confirmMessage={
                isTh
                  ? "ยืนยันปิดใช้งาน FAQ นี้? บอทจะหยุดใช้คำตอบนี้ในการตอบคำถามทันที"
                  : "Deactivate this FAQ? The bot will stop serving it immediately."
              }
            >
              {isTh ? "ปิดใช้งาน FAQ" : "Deactivate FAQ"}
            </ConfirmSubmitButton>
          </form>
        ) : null}
      </div>
      {searchParams.success ? (
        <p className="message message-success">
          {isTh ? "บันทึกข้อมูล FAQ เรียบร้อยแล้ว" : "FAQ saved successfully."}
        </p>
      ) : null}
      <FaqForm
        action={updateCurrentFaq}
        faq={faq}
        lang={lang}
        submitLabel={isTh ? "บันทึกการแก้ไข" : "Save FAQ"}
      />
    </main>
  );
}
