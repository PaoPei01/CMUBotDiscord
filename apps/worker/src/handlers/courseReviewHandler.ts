import type { WorkerEnv } from "../env.js";
import { editOriginalInteractionResponse, modalDiscordResponse } from "../discord/respond.js";
import type { DiscordActionRowComponent, DiscordEmbed, DiscordInteraction } from "../discord/types.js";
import { attachEphemeralHint } from "../services/channelGuard.js";
import { createSupabaseClient } from "../services/supabaseClient.js";
import { getGuildSettings, getVerificationByUser } from "../services/verificationService.js";

const PAOLEARN_REVIEW_URL = "https://paolearn.salapaostudio.com/sheets?ref=hellocmu_review";

type CourseReviewRow = {
  course_code: string;
  course_name: string;
  created_at: string;
  grade_ease: string;
  id: string;
  rating: number;
  review_text: string;
};

function getModalValue(interaction: DiscordInteraction, fieldId: string): string {
  for (const row of interaction.data?.components ?? []) {
    for (const component of row.components) {
      if (component.custom_id === fieldId) {
        return component.value?.trim() ?? "";
      }
    }
  }
  return "";
}

function getStringOption(interaction: DiscordInteraction, name: string): string {
  const val = interaction.data?.options?.find((opt) => opt.name === name)?.value;
  return typeof val === "string" ? val.trim() : "";
}

export function buildReviewModalResponse(prefillCode?: string): Response {
  return modalDiscordResponse({
    components: [
      {
        components: [
          {
            custom_id: "course_code",
            label: "รหัสกระบวนวิชา (6 หลัก)",
            max_length: 10,
            placeholder: "เช่น 001101 หรือ 204100",
            required: true,
            style: 1,
            type: 4,
            ...(prefillCode ? { value: prefillCode.slice(0, 10) } : {})
          }
        ],
        type: 1
      },
      {
        components: [
          {
            custom_id: "course_name",
            label: "ชื่อวิชา (ย่อได้)",
            max_length: 80,
            placeholder: "เช่น Fundamental English I",
            required: true,
            style: 1,
            type: 4
          }
        ],
        type: 1
      },
      {
        components: [
          {
            custom_id: "rating",
            label: "คะแนนความน่าเรียน (1–5)",
            max_length: 2,
            placeholder: "5",
            required: true,
            style: 1,
            type: 4
          }
        ],
        type: 1
      },
      {
        components: [
          {
            custom_id: "grade_ease",
            label: "การเก็บเกรด (เก็บ A ง่าย / ปานกลาง / กดเกรด)",
            max_length: 30,
            placeholder: "เก็บ A ง่าย",
            required: true,
            style: 1,
            type: 4
          }
        ],
        type: 1
      },
      {
        components: [
          {
            custom_id: "review_text",
            label: "รีวิว/แนวข้อสอบ/งานกลุ่ม (ไม่ระบุชื่อ)",
            max_length: 700,
            placeholder: "เล่าประสบการณ์เรียน, ภาระงาน, เช็กชื่อ, สอบยากไหม...",
            required: true,
            style: 2,
            type: 4
          }
        ],
        type: 1
      }
    ],
    customId: "review:submit_modal",
    title: "⭐ เขียนรีวิววิชา GE / เลือกเสรี มช."
  });
}

export function buildCourseReviewSummaryPayload(
  reviews: CourseReviewRow[],
  query: string
): { components: DiscordActionRowComponent[]; embeds: DiscordEmbed[] } {
  const cleanCode = query.match(/^\d{6}$/u)?.[0] ?? "";

  if (reviews.length === 0) {
    const embed: DiscordEmbed = {
      color: 0x7c3aed,
      description: query
        ? `ยังไม่มีรีวิวสำหรับวิชา \`${query}\` ครับ — เป็นรุ่นพี่คนแรกที่แชร์ประสบการณ์ช่วยน้อง ๆ ได้เลย!`
        : "ยังไม่มีรีวิววิชาเลือกเสรีในระบบตอนนี้ครับ กดปุ่มด้านล่างเพื่อเขียนรีวิวแรกได้เลย (เฉพาะ **Dek CMU** เท่านั้นและไม่เปิดเผยตัวตน🔒)",
      fields: [],
      footer: { text: "รีวิวแบบไม่ระบุตัวตน • ยืนยันสิทธิ์จาก Dek CMU จริง" },
      title: "⭐ รีวิววิชาเลือกเสรี / GE มช."
    };
    return {
      components: [
        {
          components: [
            {
              custom_id: cleanCode ? `review:open_modal:${cleanCode}` : "review:open_modal",
              label: "✍️ เขียนรีวิววิชานี้",
              style: 1,
              type: 2
            },
            { label: "📚 หาชีทวิชานี้บน PaoLearn", style: 5, type: 2, url: PAOLEARN_REVIEW_URL }
          ],
          type: 1
        }
      ],
      embeds: [embed]
    };
  }

  const avgRating = reviews.reduce((sum, r) => sum + r.rating, 0) / reviews.length;
  const fields = reviews.slice(0, 5).map((r) => {
    const stars = "⭐".repeat(Math.max(1, Math.min(5, r.rating)));
    return {
      name: `${r.course_code} ${r.course_name} • ${stars} (${r.grade_ease})`.slice(0, 250),
      value: r.review_text.slice(0, 900)
    };
  });

  const embed: DiscordEmbed = {
    color: 0xf59e0b,
    description:
      `พบ **${reviews.length}** รีวิว` +
      (query ? ` สำหรับ \`${query}\`` : "") +
      ` • คะแนนเฉลี่ย **${avgRating.toFixed(1)} / 5.0** ⭐ (โพสต์แบบไม่ระบุตัวตน)`,
    fields,
    footer: { text: "เฉพาะสมาชิก Dek CMU ที่ยืนยันตัวตนแล้วเท่านั้นที่เขียนรีวิวได้" },
    title: cleanCode ? `⭐ รีวิววิชา ${cleanCode}` : "⭐ รีวิววิชาเลือกเสรี / GE มช."
  };

  return {
    components: [
      {
        components: [
          {
            custom_id: cleanCode ? `review:open_modal:${cleanCode}` : "review:open_modal",
            label: "✍️ เขียนรีวิวเพิ่ม",
            style: 1,
            type: 2
          },
          { label: "📚 หาชีทวิชานี้บน PaoLearn", style: 5, type: 2, url: PAOLEARN_REVIEW_URL }
        ],
        type: 1
      }
    ],
    embeds: [embed]
  };
}

export async function handleReviewSearchAsync(
  interaction: DiscordInteraction,
  env: WorkerEnv,
  ephemeralHint?: string
): Promise<void> {
  const guildId = interaction.guild_id ?? "";
  const query = getStringOption(interaction, "course").toLowerCase();

  let reviews: CourseReviewRow[] = [];
  if (guildId) {
    try {
      const supabase = createSupabaseClient(env);
      const rows = await supabase.request<CourseReviewRow[]>(
        `course_reviews?guild_id=eq.${encodeURIComponent(guildId)}&status=eq.active&order=created_at.desc&limit=50`
      );
      reviews = query
        ? rows.filter(
            (r) =>
              r.course_code.toLowerCase().includes(query) ||
              r.course_name.toLowerCase().includes(query) ||
              r.review_text.toLowerCase().includes(query)
          )
        : rows;
    } catch {
      reviews = [];
    }
  }

  await editOriginalInteractionResponse({
    applicationId: interaction.application_id,
    payload: attachEphemeralHint(buildCourseReviewSummaryPayload(reviews, query), ephemeralHint),
    token: interaction.token
  });
}

export async function handleReviewModalSubmitAsync(
  interaction: DiscordInteraction,
  env: WorkerEnv
): Promise<void> {
  const guildId = interaction.guild_id;
  const userId = interaction.member?.user?.id ?? interaction.user?.id ?? null;
  if (!guildId || !userId) {
    await editOriginalInteractionResponse({
      applicationId: interaction.application_id,
      payload: { content: "ไม่สามารถระบุตัวตนผู้ส่งได้ กรุณาลองใหม่ครับ" },
      token: interaction.token
    });
    return;
  }

  const supabase = createSupabaseClient(env);

  try {
    const [settings, ver] = await Promise.all([
      getGuildSettings(supabase, guildId),
      getVerificationByUser(supabase, guildId, userId)
    ]);
    const isDekCmu =
      (ver?.status === "approved" && ver.user_type === "dek_cmu") ||
      (Boolean(settings?.dek_cmu_role_id) &&
        (interaction.member?.roles ?? []).includes(settings!.dek_cmu_role_id!));

    if (!isDekCmu) {
      await editOriginalInteractionResponse({
        applicationId: interaction.application_id,
        payload: {
          content:
            "⛔ เฉพาะนักศึกษา มช. ที่ยืนยันตัวตน **`Dek CMU`** แล้วเท่านั้นถึงจะเขียนรีวิวรายวิชาได้ครับ (เพื่อความน่าเชื่อถือของรีวิว) ยืนยันได้ที่ <#1372464410605523105>"
        },
        token: interaction.token
      });
      return;
    }
  } catch (error) {
    console.error("Course review verification check failed", {
      error: error instanceof Error ? error.message : String(error),
      guildId,
      userId
    });
    await editOriginalInteractionResponse({
      applicationId: interaction.application_id,
      payload: {
        content: "❌ ระบบตรวจสอบสิทธิ์ Dek CMU ไม่สามารถเชื่อมต่อได้ชั่วคราว กรุณาลองส่งใหม่อีกครั้งนะครับ"
      },
      token: interaction.token
    });
    return;
  }

  const courseCode = getModalValue(interaction, "course_code").replace(/\s+/gu, "");
  const courseName = getModalValue(interaction, "course_name");
  const rawRating = Number.parseInt(getModalValue(interaction, "rating"), 10);
  const rating = Number.isFinite(rawRating) ? Math.max(1, Math.min(5, rawRating)) : 3;
  const gradeEase = getModalValue(interaction, "grade_ease") || "ปานกลาง";
  const reviewText = getModalValue(interaction, "review_text");

  if (!courseCode || !courseName || !reviewText) {
    await editOriginalInteractionResponse({
      applicationId: interaction.application_id,
      payload: { content: "❌ กรุณากรอกรหัสวิชา ชื่อวิชา และข้อความรีวิวให้ครบครับ" },
      token: interaction.token
    });
    return;
  }

  try {
    await supabase.request("course_reviews", {
      body: JSON.stringify({
        course_code: courseCode,
        course_name: courseName,
        discord_user_id: userId,
        grade_ease: gradeEase,
        guild_id: guildId,
        rating,
        review_text: reviewText,
        status: "active"
      }),
      headers: { Prefer: "return=minimal" },
      method: "POST"
    });
  } catch {
    await editOriginalInteractionResponse({
      applicationId: interaction.application_id,
      payload: {
        content: "ℹ️ ยังไม่สามารถบันทึกรีวิวได้ในขณะนี้ (รอแอดมินเปิดใช้งานตาราง `course_reviews`)"
      },
      token: interaction.token
    });
    return;
  }

  await editOriginalInteractionResponse({
    applicationId: interaction.application_id,
    payload: {
      content: `✅ บันทึกรีวิววิชา **${courseCode} ${courseName}** (${"⭐".repeat(rating)}) เรียบร้อยแล้วครับ! รีวิวของคุณแสดงแบบไม่ระบุตัวตน 🔒`
    },
    token: interaction.token
  });
}
