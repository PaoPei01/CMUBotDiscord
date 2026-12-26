import type { WorkerEnv } from "../env.js";
import { editOriginalInteractionResponse, jsonResponse } from "../discord/respond.js";
import type { DiscordActionRowComponent, DiscordEmbed, DiscordInteraction } from "../discord/types.js";
import { createSupabaseClient } from "../services/supabaseClient.js";

export type VocabCategory = "all" | "epro" | "toeic" | "lanna";

export type VocabWord = {
  category: Exclude<VocabCategory, "all">;
  choices: [string, string, string, string];
  correctIndex: 0 | 1 | 2 | 3;
  example: string;
  id: string;
  term: string;
};

type VocabScoreRow = {
  best_streak: number;
  correct_count: number;
  discord_user_id: string;
  display_name: string;
  guild_id: string;
  streak: number;
  total_count: number;
};

const PAOVOCAB_URL = "https://paovocab.salapaostudio.com?ref=hellocmu_discord";

export const CATEGORY_LABELS: Record<VocabCategory, string> = {
  all: "🎲 สุ่มทุกหมวด",
  epro: "🎓 CMU-ePro / Academic",
  lanna: "🐘 คำเมืองล้านนา",
  toeic: "💼 TOEIC / การทำงาน"
};

export const VOCAB_BANK: VocabWord[] = [
  // CMU-ePro / Academic (12)
  { category: "epro", choices: ["บรรเทา / ทำให้เบาลง", "เร่งความเร็ว", "ปฏิเสธอย่างสิ้นเชิง", "เลื่อนออกไป"], correctIndex: 0, example: "Green spaces help mitigate urban heat.", id: "e01", term: "mitigate" },
  { category: "epro", choices: ["ที่ซับซ้อนเกินไป", "ที่มีอยู่ทุกหนทุกแห่ง", "ที่หายากมาก", "ที่ขัดแย้งกัน"], correctIndex: 1, example: "Smartphones have become ubiquitous on campus.", id: "e02", term: "ubiquitous" },
  { category: "epro", choices: ["การยืนยัน", "การสรุปผล", "ความคลุมเครือ / กำกวม", "ความเร่งด่วน"], correctIndex: 2, example: "Please revise the sentence to remove ambiguity.", id: "e03", term: "ambiguity" },
  { category: "epro", choices: ["ซึ่งไม่เกี่ยวกับเรื่อง", "ซึ่งน่าเชื่อถือมาก", "ซึ่งมีหลักฐาน", "ซึ่งอยู่ถาวร"], correctIndex: 0, example: "Skip irrelevant details in your abstract.", id: "e04", term: "irrelevant" },
  { category: "epro", choices: ["ชัดเจนแน่นอน", "สอดคล้องเป็นเหตุเป็นผล", "ประหยัดงบประมาณ", "เกิดขึ้นชั่วคราว"], correctIndex: 1, example: "Her argument was clear and coherent.", id: "e05", term: "coherent" },
  { category: "epro", choices: ["ลอกเลียนแบบ", "สนับสนุนให้เกิด", "คัดค้านอย่างรุนแรง", "ตรวจสอบย้อนหลัง"], correctIndex: 1, example: "Good mentors foster curiosity in students.", id: "e06", term: "foster" },
  { category: "epro", choices: ["จากการทดลอง/สังเกตจริง", "จากการคาดเดาล้วนๆ", "จากอารมณ์ความรู้สึก", "จากตำนานเก่า"], correctIndex: 0, example: "The thesis relies on empirical evidence.", id: "e07", term: "empirical" },
  { category: "epro", choices: ["เพิ่มพูน", "ลดขนาด", "ตีความ", "ขยายเวลา"], correctIndex: 2, example: "How do you interpret this graph?", id: "e08", term: "interpret" },
  { category: "epro", choices: ["ที่ฟื้นตัวได้เร็ว / ยืดหยุ่น", "ที่เปราะบางมาก", "ที่ล้าสมัยแล้ว", "ที่โดดเดี่ยว"], correctIndex: 0, example: "Resilient communities recover faster.", id: "e09", term: "resilient" },
  { category: "epro", choices: ["มองข้าม", "ทำให้ง่ายขึ้น", "พิสูจน์ยืนยัน", "ทำให้สับสน"], correctIndex: 2, example: "Additional data substantiated the hypothesis.", id: "e10", term: "substantiate" },
  { category: "epro", choices: ["จำกัดวง", "ที่พบเห็นได้ทั่วไป / แพร่หลาย", "ที่ผิดกฎหมาย", "ที่ไม่น่าสนใจ"], correctIndex: 1, example: "PM2.5 is a prevalent concern in March.", id: "e11", term: "prevalent" },
  { category: "epro", choices: ["คาดการณ์ได้", "บังเอิญ", "มีข้อจำกัด", "ชัดเจนอย่างยิ่ง"], correctIndex: 0, example: "Traffic during finals week is predictable.", id: "e12", term: "predictable" },

  // TOEIC / Work (12)
  { category: "toeic", choices: ["การเจรจาต่อรอง", "การลาออก", "การคำนวณภาษี", "การขนส่งทางเรือ"], correctIndex: 0, example: "The contract negotiation ended smoothly.", id: "t01", term: "negotiation" },
  { category: "toeic", choices: ["ชดเชย / คืนเงินให้", "ลงโทษทางวินัย", "ขยายสาขา", "ตรวจสอบสต็อก"], correctIndex: 0, example: "The company will reimburse travel expenses.", id: "t02", term: "reimburse" },
  { category: "toeic", choices: ["เป็นตัวเลือกเสริม", "บังคับ / จำเป็นต้องทำ", "ชั่วคราว", "ฟรีไม่มีค่าใช้จ่าย"], correctIndex: 1, example: "Safety training is mandatory for all staff.", id: "t03", term: "mandatory" },
  { category: "toeic", choices: ["ผู้สมัครงาน", "ผู้สอบบัญชี", "ผู้จัดส่งสินค้า", "ผู้ถือหุ้น"], correctIndex: 0, example: "Each candidate will be interviewed on Friday.", id: "t04", term: "candidate" },
  { category: "toeic", choices: ["กำหนดการ / วาระการประชุม", "ใบเสร็จรับเงิน", "นโยบายความเป็นส่วนตัว", "แผนที่สาขา"], correctIndex: 0, example: "Please review the agenda before the meeting.", id: "t05", term: "agenda" },
  { category: "toeic", choices: ["มีสิทธิ์ตามเงื่อนไข", "ถูกระงับสิทธิ์", "ต้องเสียค่าปรับ", "หมดอายุแล้ว"], correctIndex: 0, example: "Verified students are eligible for discounts.", id: "t06", term: "eligible" },
  { category: "toeic", choices: ["ยกเลิกโครงการ", "เลื่อนกำหนดการออกไป", "เพิ่มเงินเดือน", "เปิดรับสมัครเพิ่ม"], correctIndex: 1, example: "They decided to postpone the launch.", id: "t07", term: "postpone" },
  { category: "toeic", choices: ["การคลัง / บัญชี", "สินค้าคงคลัง", "ใบเสนอราคา", "สวัสดิการพนักงาน"], correctIndex: 1, example: "We updated our inventory before the sale.", id: "t08", term: "inventory" },
  { category: "toeic", choices: ["มีประสิทธิภาพ", "ราคาแพง", "เชื่องช้า", "สับสน"], correctIndex: 0, example: "Automating reports is very efficient.", id: "t09", term: "efficient" },
  { category: "toeic", choices: ["ใบแจ้งหนี้", "ใบลาป่วย", "บัตรสมาชิก", "คู่มือใช้งาน"], correctIndex: 0, example: "Please pay the invoice within 15 days.", id: "t10", term: "invoice" },
  { category: "toeic", choices: ["ขัดแย้งกับ", "ปฏิบัติตาม (กฎ/มาตรฐาน)", "เมินเฉยต่อ", "ลดระดับ"], correctIndex: 1, example: "All vendors must comply with PDPA rules.", id: "t11", term: "comply with" },
  { category: "toeic", choices: ["ที่สำคัญยิ่ง / เร่งด่วน", "ที่ยกเลิกได้", "ที่ซ้ำซ้อน", "ที่ราคาถูก"], correctIndex: 0, example: "Backing up data is crucial for reliability.", id: "t12", term: "crucial" },

  // Lanna / Kham Mueang (12)
  { category: "lanna", choices: ["อร่อยมาก", "ร้อนมาก", "ไกลมาก", "ง่วงมาก"], correctIndex: 0, example: "ข้าวซอยร้านนี้ ลำแต๊ ๆ เจ้า!", id: "l01", term: "ลำแต๊ ๆ" },
  { category: "lanna", choices: ["ช้า ๆ", "รีบ ๆ / เร็ว ๆ", "เสียงดัง", "เงียบสงบ"], correctIndex: 1, example: "ไปเข้าคลาสโวย ๆ เน้อ เดี๋ยวสาย", id: "l02", term: "โวย ๆ" },
  { category: "lanna", choices: ["ขี้เกียจ", "น่าเบื่อ", "ใจดี / มีเมตตา", "ฉลาดมาก"], correctIndex: 2, example: "อาจารย์เซคนี้ใจดี อู้ม่วนแต๊", id: "l03", term: "อู้ม่วน" },
  { category: "lanna", choices: ["เหนื่อยมาก", "คิดถึงมาก", "ดีใจมาก", "ตกใจมาก"], correctIndex: 1, example: "กึ๊ดเติงหาเพื่อนที่มอแต๊ ๆ", id: "l04", term: "กึ๊ดเติงหา" },
  { category: "lanna", choices: ["ไปไหนมา", "กินข้าวหรือยัง", "สบายดีไหม", "เรียนคณะอะไร"], correctIndex: 0, example: "สวัสดีเจ้า ไปไหนมา?", id: "l05", term: "ไปไหนมา" },
  { category: "lanna", choices: ["เมื่อคืนนี้", "พรุ่งนี้", "ตอนนี้เลย", "อาทิตย์หน้า"], correctIndex: 1, example: "วันพูกมีสอบมิดเทอม อย่าลืมอ่านชีท", id: "l06", term: "วันพูก" },
  { category: "lanna", choices: ["เล็กน้อย / นิดเดียว", "ใหญ่โต", "ราคาแพง", "สีม่วง"], correctIndex: 0, example: "ขอน้ำแข็งหน้อยเดียวพอเน้อ", id: "l07", term: "หน้อยเดียว" },
  { category: "lanna", choices: ["หล่อ / สวย / ดูดี", "เศร้าใจ", "โมโห", "หิวข้าว"], correctIndex: 0, example: "วันนี้แต่งชุดนักศึกษาหล่อขนาด", id: "l08", term: "หล่อขนาด" },
  { category: "lanna", choices: ["จริง ๆ / แท้ ๆ", "หลอกลวง", "บางครั้ง", "เมื่อก่อน"], correctIndex: 0, example: "ดอยสุเทพหนาวแต๊ ๆ เจ้า", id: "l09", term: "แต๊ ๆ" },
  { category: "lanna", choices: ["ร้องเพลง", "พูดคุยกัน", "เดินเล่น", "วิ่งออกกำลัง"], correctIndex: 1, example: "มานั่งอู้กั๋นที่อ่างแก้วตอนเย็นไหม", id: "l10", term: "อู้กั๋น" },
  { category: "lanna", choices: ["ตลาด", "โรงเรียน", "โรงพยาบาล", "หอพัก"], correctIndex: 0, example: "แวะซื้อของกินที่กาดฝายหินก่อนกลับ", id: "l11", term: "กาด" },
  { category: "lanna", choices: ["สับปะรด", "มะม่วง", "ฝรั่ง", "แตงโม"], correctIndex: 0, example: "น้ำบ่าขนัดปั่นหลังมอสดชื่นมาก!", id: "l12", term: "บ่าขนัด" }
];

export function normalizeVocabCategory(raw: string | null | undefined): VocabCategory {
  const val = (raw ?? "").trim().toLowerCase();
  if (val === "epro" || val === "toeic" || val === "lanna") {
    return val;
  }
  return "all";
}

export function pickVocabWord(category: VocabCategory, rng: () => number = Math.random): VocabWord {
  const pool =
    category === "all" ? VOCAB_BANK : VOCAB_BANK.filter((word) => word.category === category);
  const index = Math.floor(rng() * pool.length);
  return pool[index] ?? VOCAB_BANK[0]!;
}

export function buildVocabQuestionPayload(
  word: VocabWord,
  category: VocabCategory
): { components: DiscordActionRowComponent[]; embeds: DiscordEmbed[] } {
  const optionLetters = ["A", "B", "C", "D"] as const;
  const embed: DiscordEmbed = {
    color: 0x7c3aed,
    description:
      `หมวด: **${CATEGORY_LABELS[word.category]}**\n\n` +
      `คำศัพท์นี้แปลว่าอะไร? 👉 **\`${word.term}\`**\n` +
      `ตัวอย่าง: *${word.example}*`,
    fields: word.choices.map((choice, idx) => ({
      inline: true,
      name: `${optionLetters[idx]}.`,
      value: choice
    })),
    footer: {
      text: "กดปุ่ม A / B / C / D ด้านล่างเพื่อตอบ • Powered by PaoVocab × Hello CMU"
    },
    title: "🧠 มินิเกมทายคำศัพท์ (PaoVocab Quiz)"
  };

  return {
    components: [
      {
        components: optionLetters.map((letter, idx) => ({
          custom_id: `vocab:ans:${category}:${word.id}:${idx}`,
          label: `${letter}`,
          style: 1,
          type: 2
        })),
        type: 1
      },
      {
        components: [
          {
            label: "🧠 ฝึกต่อแบบ Spaced Repetition บน PaoVocab",
            style: 5,
            type: 2,
            url: PAOVOCAB_URL
          }
        ],
        type: 1
      }
    ],
    embeds: [embed]
  };
}

async function recordVocabAnswer(
  env: WorkerEnv,
  input: {
    discordUserId: string;
    displayName: string;
    guildId: string;
    isCorrect: boolean;
  }
): Promise<VocabScoreRow | null> {
  try {
    const supabase = createSupabaseClient(env);
    const existingRows = await supabase.request<VocabScoreRow[]>(
      `vocab_scores?guild_id=eq.${encodeURIComponent(input.guildId)}&discord_user_id=eq.${encodeURIComponent(input.discordUserId)}&limit=1`
    );
    const existing = existingRows[0];
    const nextCorrect = (existing?.correct_count ?? 0) + (input.isCorrect ? 1 : 0);
    const nextTotal = (existing?.total_count ?? 0) + 1;
    const nextStreak = input.isCorrect ? (existing?.streak ?? 0) + 1 : 0;
    const nextBestStreak = Math.max(existing?.best_streak ?? 0, nextStreak);

    const row: VocabScoreRow = {
      best_streak: nextBestStreak,
      correct_count: nextCorrect,
      discord_user_id: input.discordUserId,
      display_name: input.displayName.slice(0, 80),
      guild_id: input.guildId,
      streak: nextStreak,
      total_count: nextTotal
    };

    await supabase.request("vocab_scores?on_conflict=guild_id,discord_user_id", {
      body: JSON.stringify({
        ...row,
        updated_at: new Date().toISOString()
      }),
      headers: { Prefer: "resolution=merge-duplicates,return=minimal" },
      method: "POST"
    });
    return row;
  } catch {
    return null;
  }
}

async function fetchVocabLeaderboard(env: WorkerEnv, guildId: string): Promise<VocabScoreRow[] | null> {
  try {
    const supabase = createSupabaseClient(env);
    return await supabase.request<VocabScoreRow[]>(
      `vocab_scores?guild_id=eq.${encodeURIComponent(guildId)}&order=correct_count.desc,best_streak.desc&limit=10`
    );
  } catch {
    return null;
  }
}

function buildLeaderboardEmbed(rows: VocabScoreRow[] | null): DiscordEmbed {
  if (rows === null) {
    return {
      color: 0xf59e0b,
      description:
        "กระดานอันดับยังไม่เปิดใช้งานชั่วคราว (ยังเล่นเกม `/vocab` ทายคำศัพท์ได้ตามปกติครับ!)",
      fields: [],
      title: "🏆 อันดับเซียนคำศัพท์ PaoVocab × Hello CMU"
    };
  }
  if (rows.length === 0) {
    return {
      color: 0x7c3aed,
      description: "ยังไม่มีผู้ทำคะแนนในตอนนี้ พิมพ์ `/vocab` เพื่อเป็นแชมป์คนแรกเลยครับ! 🎯",
      fields: [],
      title: "🏆 อันดับเซียนคำศัพท์ PaoVocab × Hello CMU"
    };
  }
  const medals = ["🥇", "🥈", "🥉"];
  const lines = rows.map((row, idx) => {
    const badge = medals[idx] ?? `${idx + 1}.`;
    const acc = row.total_count > 0 ? Math.round((row.correct_count / row.total_count) * 100) : 0;
    return `${badge} <@${row.discord_user_id}> — **${row.correct_count} คะแนน** (แม่น ${acc}% • Streak สูงสุด ${row.best_streak})`;
  });
  return {
    color: 0x7c3aed,
    description: lines.join("\n"),
    fields: [],
    footer: { text: "เล่นเพิ่มได้ทุกเมื่อด้วยคำสั่ง /vocab • PaoVocab × Hello CMU" },
    title: "🏆 อันดับเซียนคำศัพท์ PaoVocab × Hello CMU (Top 10)"
  };
}

export async function handleVocabCommandAsync(
  interaction: DiscordInteraction,
  env: WorkerEnv
): Promise<void> {
  const modeOpt = interaction.data?.options?.find((opt) => opt.name === "mode")?.value;
  const catOpt = interaction.data?.options?.find((opt) => opt.name === "category")?.value;
  const category = normalizeVocabCategory(typeof catOpt === "string" ? catOpt : "all");

  if (modeOpt === "rank" && interaction.guild_id) {
    const rows = await fetchVocabLeaderboard(env, interaction.guild_id);
    await editOriginalInteractionResponse({
      applicationId: interaction.application_id,
      payload: {
        components: [
          {
            components: [
              { custom_id: "vocab:next:all", label: "🎲 เล่นต่อเลย", style: 1, type: 2 },
              { label: "🧠 ฝึกต่อบน PaoVocab", style: 5, type: 2, url: PAOVOCAB_URL }
            ],
            type: 1
          }
        ],
        embeds: [buildLeaderboardEmbed(rows)]
      },
      token: interaction.token
    });
    return;
  }

  const word = pickVocabWord(category);
  await editOriginalInteractionResponse({
    applicationId: interaction.application_id,
    payload: buildVocabQuestionPayload(word, category),
    token: interaction.token
  });
}

export function handleVocabNextComponent(interaction: DiscordInteraction): Response {
  const customId = interaction.data?.custom_id ?? "";
  const category = normalizeVocabCategory(customId.split(":")[2]);
  const word = pickVocabWord(category);
  return jsonResponse({
    data: buildVocabQuestionPayload(word, category),
    type: 4
  });
}

export async function handleVocabComponentAsync(
  interaction: DiscordInteraction,
  env: WorkerEnv
): Promise<void> {
  const customId = interaction.data?.custom_id ?? "";
  const guildId = interaction.guild_id ?? "";

  if (customId === "vocab:rank") {
    const rows = guildId ? await fetchVocabLeaderboard(env, guildId) : null;
    await editOriginalInteractionResponse({
      applicationId: interaction.application_id,
      payload: {
        components: [
          {
            components: [
              { custom_id: "vocab:next:all", label: "🎲 เล่นต่อเลย", style: 1, type: 2 },
              { label: "🧠 ฝึกต่อบน PaoVocab", style: 5, type: 2, url: PAOVOCAB_URL }
            ],
            type: 1
          }
        ],
        embeds: [buildLeaderboardEmbed(rows)]
      },
      token: interaction.token
    });
    return;
  }

  // Format: vocab:ans:<category>:<wordId>:<choiceIdx>
  const parts = customId.split(":");
  const category = normalizeVocabCategory(parts[2]);
  const wordId = parts[3] ?? "";
  const choiceIdx = Number.parseInt(parts[4] ?? "-1", 10);
  const word = VOCAB_BANK.find((item) => item.id === wordId);

  if (!word || choiceIdx < 0 || choiceIdx > 3) {
    await editOriginalInteractionResponse({
      applicationId: interaction.application_id,
      payload: { content: "ไม่พบคำศัพท์ข้อนี้ ลองพิมพ์ `/vocab` เพื่อเริ่มข้อใหม่นะครับ" },
      token: interaction.token
    });
    return;
  }

  const isCorrect = choiceIdx === word.correctIndex;
  const userId = interaction.member?.user?.id ?? interaction.user?.id ?? "";
  const displayName = userId ? `user-${userId.slice(-4)}` : "Player";
  const score =
    guildId && userId
      ? await recordVocabAnswer(env, { discordUserId: userId, displayName, guildId, isCorrect })
      : null;

  const optionLetters = ["A", "B", "C", "D"] as const;
  const scoreLine = score
    ? `\n📊 คะแนนของคุณ: **${score.correct_count}/${score.total_count}** • Streak ปัจจุบัน: **${score.streak}** (สูงสุด ${score.best_streak})`
    : "";

  const embed: DiscordEmbed = {
    color: isCorrect ? 0x22c55e : 0xef4444,
    description:
      `${isCorrect ? "✅ **ถูกต้องเก่งมาก!**" : "❌ **ยังไม่ถูกครับ ไม่เป็นไรลองข้อต่อไปนะ!**"}\n\n` +
      `คำศัพท์: **\`${word.term}\`** (${CATEGORY_LABELS[word.category]})\n` +
      `คำตอบที่ถูก: **${optionLetters[word.correctIndex]}. ${word.choices[word.correctIndex]}**\n` +
      `ตัวอย่าง: *${word.example}*${scoreLine}`,
    fields: [],
    footer: { text: "อยากจำศัพท์ได้แม่นขึ้นด้วย Spaced Repetition? กดเปิด PaoVocab ได้เลย!" },
    title: isCorrect ? "🎉 เฉลย: ตอบถูก!" : "💡 เฉลยคำศัพท์"
  };

  await editOriginalInteractionResponse({
    applicationId: interaction.application_id,
    payload: {
      components: [
        {
          components: [
            { custom_id: `vocab:next:${category}`, label: "🎲 ข้อถัดไป", style: 1, type: 2 },
            { custom_id: "vocab:rank", label: "🏆 ดูอันดับ Top 10", style: 2, type: 2 },
            { label: "🧠 ฝึกต่อบน PaoVocab", style: 5, type: 2, url: PAOVOCAB_URL }
          ],
          type: 1
        }
      ],
      embeds: [embed]
    },
    token: interaction.token
  });
}
