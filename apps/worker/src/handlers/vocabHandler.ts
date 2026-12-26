import type { WorkerEnv } from "../env.js";
import { editOriginalInteractionResponse, jsonResponse } from "../discord/respond.js";
import type { DiscordActionRowComponent, DiscordEmbed, DiscordInteraction } from "../discord/types.js";
import { createSupabaseClient } from "../services/supabaseClient.js";

export type VocabCategory = "all" | "lanna" | "isan" | "south";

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
  all: "🎲 สุ่มทุกภาค (3 ภาษาถิ่น)",
  isan: "🌾 ภาษาอีสาน",
  lanna: "🐘 คำเมือง (ภาคเหนือ)",
  south: "🌴 ภาษาใต้"
};

export const VOCAB_BANK: VocabWord[] = [
  // คำเมือง / Lanna (12)
  { category: "lanna", choices: ["อร่อยมาก", "ร้อนมาก", "ไกลมาก", "ง่วงมาก"], correctIndex: 0, example: "ข้าวซอยร้านนี้ ลำแต๊ ๆ เจ้า!", id: "l01", term: "ลำแต๊ ๆ" },
  { category: "lanna", choices: ["ช้า ๆ", "รีบ ๆ / เร็ว ๆ", "เสียงดัง", "เงียบสงบ"], correctIndex: 1, example: "ไปเข้าคลาสโวย ๆ เน้อ เดี๋ยวสาย", id: "l02", term: "โวย ๆ" },
  { category: "lanna", choices: ["พูดเสียงดัง", "พูดจาไพเราะ / คุยสนุก", "พูดเร็วมาก", "ไม่ค่อยพูด"], correctIndex: 1, example: "อาจารย์เซคนี้ใจดี อู้ม่วนแต๊ ๆ", id: "l03", term: "อู้ม่วน" },
  { category: "lanna", choices: ["เหนื่อยมาก", "คิดถึงมาก", "ดีใจมาก", "ตกใจมาก"], correctIndex: 1, example: "กึ๊ดเติงหาเพื่อนที่มอแต๊ ๆ", id: "l04", term: "กึ๊ดเติงหา" },
  { category: "lanna", choices: ["ทำอะไร", "กินข้าวหรือยัง", "ไปไหนมา", "เรียนคณะอะไร"], correctIndex: 0, example: "เย็นนี้จะยะหยังดี ไปกินหมูกระทะกั๋นก่อ?", id: "l05", term: "ยะหยัง" },
  { category: "lanna", choices: ["เมื่อคืนนี้", "พรุ่งนี้", "ตอนนี้เลย", "อาทิตย์หน้า"], correctIndex: 1, example: "วันพูกมีสอบมิดเทอม อย่าลืมอ่านชีท", id: "l06", term: "วันพูก" },
  { category: "lanna", choices: ["เล็กน้อย / นิดเดียว", "ใหญ่โต", "ราคาแพง", "สีม่วง"], correctIndex: 0, example: "ขอน้ำแข็งหน้อยเดียวพอเน้อ", id: "l07", term: "หน้อยเดียว" },
  { category: "lanna", choices: ["เหนื่อย / ล้า", "หิวข้าว", "ตื่นเต้น", "ดีใจ"], correctIndex: 0, example: "เดินขึ้นตึก 4 ชั้น อิดแต๊ ๆ", id: "l08", term: "อิด" },
  { category: "lanna", choices: ["จริง ๆ / แท้ ๆ", "หลอกลวง", "บางครั้ง", "เมื่อก่อน"], correctIndex: 0, example: "ดอยสุเทพหนาวแต๊ ๆ เจ้า", id: "l09", term: "แต๊ ๆ" },
  { category: "lanna", choices: ["ร้องเพลง", "พูดคุยกัน", "เดินเล่น", "วิ่งออกกำลัง"], correctIndex: 1, example: "มานั่งอู้กั๋นที่อ่างแก้วตอนเย็นไหม", id: "l10", term: "อู้กั๋น" },
  { category: "lanna", choices: ["ตลาด", "โรงเรียน", "โรงพยาบาล", "หอพัก"], correctIndex: 0, example: "แวะซื้อของกินที่กาดฝายหินก่อนกลับ", id: "l11", term: "กาด" },
  { category: "lanna", choices: ["สับปะรด", "มะม่วง", "ฝรั่ง", "แตงโม"], correctIndex: 0, example: "น้ำบ่าขนัดปั่นหลังมอสดชื่นมาก!", id: "l12", term: "บ่าขนัด" },

  // ภาษาอีสาน / Isan (12)
  { category: "isan", choices: ["อร่อยมาก", "เผ็ดมาก", "แพงมาก", "เย็นมาก"], correctIndex: 0, example: "ส้มตำหลังมอมื้อนี้ แซ่บอีหลี!", id: "i01", term: "แซ่บอีหลี" },
  { category: "isan", choices: ["ไปไหนมา", "สบายดีไหม", "กินอะไรหรือยัง", "อยู่หอไหน"], correctIndex: 1, example: "ซำบายดีบ่ ไม่เจอกันตั้งนาน", id: "i02", term: "ซำบายดีบ่" },
  { category: "isan", choices: ["ทำอะไรอยู่", "อยู่ที่ไหน", "นอนหรือยัง", "สอบเสร็จยัง"], correctIndex: 0, example: "ทักไปถามเพื่อนว่าเฮ็ดหยังอยู่", id: "i03", term: "เฮ็ดหยังอยู่" },
  { category: "isan", choices: ["ดีใจ", "คิดถึง", "เป็นห่วง", "โกรธ"], correctIndex: 1, example: "ปิดเทอมกลับบ้าน คึดฮอดเพื่อนที่ มช.", id: "i04", term: "คึดฮอด" },
  { category: "isan", choices: ["เมื่อวาน", "วันนี้", "พรุ่งนี้", "สัปดาห์หน้า"], correctIndex: 2, example: "มื้ออื่นมีควิซแปดโมง อย่าลืมตั้งปลุก", id: "i05", term: "มื้ออื่น" },
  { category: "isan", choices: ["สนุกมาก", "ง่วงมาก", "ยากมาก", "ไกลมาก"], correctIndex: 0, example: "งานรับน้องขึ้นดอยปีนี้ม่วนหลาย!", id: "i06", term: "ม่วนหลาย" },
  { category: "isan", choices: ["ขยันมาก", "ขี้เกียจ", "ใจร้อน", "รีบร้อน"], correctIndex: 1, example: "ฝนตกแบบนี้ขี้คร้านลุกไปเรียนเช้าเลย", id: "i07", term: "ขี้คร้าน" },
  { category: "isan", choices: ["มะพร้าว", "สับปะรด", "กล้วย", "มะละกอ"], correctIndex: 1, example: "ซื้อบักนัดหวาน ๆ จากกาดหน้ามอมากิน", id: "i08", term: "บักนัด" },
  { category: "isan", choices: ["พูด / คุย", "เดิน", "วิ่ง", "เขียน"], correctIndex: 0, example: "มานั่งเว้าเรื่องโปรเจกต์กันก่อน", id: "i09", term: "เว้า" },
  { category: "isan", choices: ["นอน", "เดิน", "กิน", "นั่ง"], correctIndex: 1, example: "ย่างจากหอในไปหอสมุดแค่ 5 นาที", id: "i10", term: "ย่าง" },
  { category: "isan", choices: ["ฟัง", "ดู / มอง", "จับ", "ถาม"], correctIndex: 1, example: "เบิ่งตารางสอบดี ๆ เน้อ เดี๋ยวเข้าผิดห้อง", id: "i11", term: "เบิ่ง" },
  { category: "isan", choices: ["เหนื่อย", "หนาว", "อิ่ม", "สดชื่น"], correctIndex: 0, example: "ปั่นรายงานทั้งคืน เมื่อยคัก ๆ", id: "i12", term: "เมื่อย" },

  // ภาษาใต้ / Southern Thai (12)
  { category: "south", choices: ["อร่อยมาก", "เปรี้ยวมาก", "ร้อนมาก", "หวานมาก"], correctIndex: 0, example: "แกงส้มร้านนี้ หรอยจังฮู้!", id: "s01", term: "หรอยจังฮู้" },
  { category: "south", choices: ["เป็นอย่างไรบ้าง", "ไปที่ไหน", "ราคาเท่าไหร่", "กี่โมงแล้ว"], correctIndex: 0, example: "สอบมิดเทอมรอบนี้พรือมั่งเพื่อน?", id: "s02", term: "พรือมั่ง" },
  { category: "south", choices: ["พูด / คุย", "หัวเราะ", "ร้องเพลง", "กระซิบ"], correctIndex: 0, example: "ลองแหลงใต้ให้เพื่อนในเซคฟังหน่อย", id: "s03", term: "แหลง" },
  { category: "south", choices: ["หิวไหม", "สบายดีไหม", "ว่างไหม", "พร้อมไหม"], correctIndex: 1, example: "ช่วงนี้งานเยอะ บายดีหม้าย?", id: "s04", term: "บายดีหม้าย" },
  { category: "south", choices: ["เมื่อก่อน", "ช่วงนี้ / ตอนนี้", "ปีหน้า", "ตอนดึก"], correctIndex: 1, example: "หวางนี้ค่าฝุ่นเบาลงแล้ว น่าไปเดินอ่างแก้ว", id: "s05", term: "หวางนี้" },
  { category: "south", choices: ["เมื่อวาน", "วันนี้", "พรุ่งนี้", "มะรืนนี้"], correctIndex: 2, example: "ตอเช้าเจอกันหน้าตึกเรียนนะ", id: "s06", term: "ตอเช้า" },
  { category: "south", choices: ["ดู / มอง", "เดิน", "วิ่ง", "หยิบ"], correctIndex: 0, example: "ช่วยแลชีทข้อนี้ให้หน่อย งงมาก", id: "s07", term: "แล" },
  { category: "south", choices: ["วิ่งไล่ตาม", "หยุดรอ", "กระโดด", "หลบซ่อน"], correctIndex: 0, example: "รีบวิ่งยิกรถม่วงแทบไม่ทัน!", id: "s08", term: "ยิก" },
  { category: "south", choices: ["นิดหน่อย", "มาก / สุด ๆ", "ช้ามาก", "ใกล้มาก"], correctIndex: 1, example: "วิวพระอาทิตย์ตกที่อ่างแก้วสวยจังหู้", id: "s09", term: "จังหู้" },
  { category: "south", choices: ["เสียใจ", "ถูกใจ", "ตกใจ", "แปลกใจ"], correctIndex: 1, example: "ชีทสรุปชุดนี้อ่านง่าย โถกใจมาก!", id: "s10", term: "โถกใจ" },
  { category: "south", choices: ["มะม่วง", "สับปะรด", "เงาะ", "ทุเรียน"], correctIndex: 1, example: "กินยานัดภูเก็ตหวานกรอบมาก", id: "s11", term: "ยานัด" },
  { category: "south", choices: ["โกรธ / หงุดหงิด", "ง่วงนอน", "ดีใจ", "เขินอาย"], correctIndex: 0, example: "เน็ตหลุดตอนส่งงานพอดี หวิบเลย!", id: "s12", term: "หวิบ" }
];

export function normalizeVocabCategory(raw: string | null | undefined): VocabCategory {
  const val = (raw ?? "").trim().toLowerCase();
  if (val === "lanna" || val === "isan" || val === "south") {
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
  const displayName =
    interaction.member?.nick?.trim() ||
    interaction.member?.user?.global_name?.trim() ||
    interaction.member?.user?.username?.trim() ||
    interaction.user?.global_name?.trim() ||
    interaction.user?.username?.trim() ||
    (userId ? `user-${userId.slice(-4)}` : "Player");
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
