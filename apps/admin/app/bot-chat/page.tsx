import { requireAdminSession } from "../lib/auth";
import { getServerPrefs } from "../lib/prefs";
import { BotChatClient } from "./BotChatClient";

export default async function BotChatPage() {
  await requireAdminSession();
  const { lang } = getServerPrefs();
  const isTh = lang === "th";

  return (
    <main className="page">
      <div className="page-header">
        <div>
          <h1>{isTh ? "แชทและประกาศในนามบอท" : "Bot Messenger & Announcements"}</h1>
          <p className="muted">
            {isTh
              ? "ส่งข้อความ ตอบกลับ แนบไฟล์ สร้าง Embed และปักหมุดในนาม ช้างน้อย CMU โดยไม่ต้องออกหน้าเอง"
              : "Send messages, reply, attach files, build rich embeds, and pin directly as ช้างน้อย CMU."}
          </p>
        </div>
      </div>
      <BotChatClient lang={lang} />
    </main>
  );
}
