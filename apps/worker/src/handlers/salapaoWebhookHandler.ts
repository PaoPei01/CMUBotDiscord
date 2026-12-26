import type { WorkerEnv } from "../env.js";
import type { DiscordActionRowComponent, DiscordEmbed } from "../discord/types.js";
import { createForumThread } from "../services/discordRest.js";
import { createSupabaseClient } from "../services/supabaseClient.js";

const DEFAULT_GUILD_ID = "1347892298624794727";
const DEFAULT_SHEET_FORUM_ID = "1586231112047530115";
const DEFAULT_DORM_FORUM_ID = "1586231126907822261";

export type SalapaoWebhookPayload = {
  category?: string;
  course_code?: string;
  description?: string;
  event: "sheet.published" | "dorm.vacant";
  external_id?: string;
  guild_id?: string;
  price_thb?: number;
  title: string;
  url?: string;
};

function constantTimeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) {
    return false;
  }
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

export async function handleSalapaoWebhook(
  request: Request,
  env: WorkerEnv
): Promise<Response> {
  const configuredSecret = env.SALAPAO_WEBHOOK_SECRET?.trim();
  if (!configuredSecret) {
    return new Response(
      JSON.stringify({ error: "SALAPAO_WEBHOOK_SECRET is not configured" }),
      { headers: { "Content-Type": "application/json" }, status: 503 }
    );
  }

  const suppliedSecret = request.headers.get("X-Salapao-Secret")?.trim() ?? "";
  if (!suppliedSecret || !constantTimeEqual(suppliedSecret, configuredSecret)) {
    return new Response(JSON.stringify({ error: "Invalid webhook secret" }), {
      headers: { "Content-Type": "application/json" },
      status: 401
    });
  }

  let body: SalapaoWebhookPayload;
  try {
    body = await request.json();
  } catch {
    return new Response(JSON.stringify({ error: "Invalid JSON body" }), {
      headers: { "Content-Type": "application/json" },
      status: 400
    });
  }

  if (
    !body ||
    (body.event !== "sheet.published" && body.event !== "dorm.vacant") ||
    typeof body.title !== "string" ||
    !body.title.trim()
  ) {
    return new Response(
      JSON.stringify({ error: "Invalid event or missing title" }),
      { headers: { "Content-Type": "application/json" }, status: 400 }
    );
  }

  const isSheet = body.event === "sheet.published";
  const guildId = body.guild_id?.trim() || DEFAULT_GUILD_ID;
  const forumId = isSheet
    ? env.SALAPAO_SHEET_FORUM_ID?.trim() || DEFAULT_SHEET_FORUM_ID
    : env.SALAPAO_DORM_FORUM_ID?.trim() || DEFAULT_DORM_FORUM_ID;
  const safeUrl = body.url && /^https?:\/\//iu.test(body.url) ? body.url : null;
  const externalId = body.external_id?.trim() || null;
  const priceThb =
    typeof body.price_thb === "number" && Number.isFinite(body.price_thb) && body.price_thb >= 0
      ? body.price_thb
      : null;

  const supabase = createSupabaseClient(env);

  if (externalId) {
    try {
      const existing = await supabase.request<Array<{ forum_thread_id: string | null }>>(
        `partner_listings?guild_id=eq.${encodeURIComponent(guildId)}&external_id=eq.${encodeURIComponent(externalId)}&select=forum_thread_id&limit=1`
      );
      if (existing[0]) {
        return new Response(
          JSON.stringify({
            deduplicated: true,
            ok: true,
            threadId: existing[0].forum_thread_id
          }),
          { headers: { "Content-Type": "application/json" }, status: 200 }
        );
      }
    } catch (error) {
      console.warn("Salapao webhook idempotency check failed", {
        error: error instanceof Error ? error.message : String(error),
        externalId
      });
    }
  }

  let threadId: string | null = null;
  if (env.DISCORD_BOT_TOKEN) {
    const embed: DiscordEmbed = {
      color: isSheet ? 0x7c3aed : 0x0ea5e9,
      description: (body.description ?? "").trim().slice(0, 1800) || "ประกาศอัตโนมัติจาก SALAPAO STUDIO",
      fields: [
        {
          inline: true,
          name: "แหล่งที่มา",
          value: isSheet ? "📚 **PaoLearn (Official Feed)**" : "🏠 **PaoTown / Partner Feed**"
        },
        {
          inline: true,
          name: isSheet ? "ราคา" : "ค่าเช่า / งบ",
          value:
            priceThb !== null && priceThb > 0
              ? `**${priceThb} ฿${isSheet ? "" : "/เดือน"}**`
              : isSheet
                ? "ฟรี"
                : "สอบถาม"
        }
      ],
      footer: { text: "Auto-Feed • SALAPAO STUDIO × Hello CMU" },
      title: (isSheet ? `📚 ชีทใหม่: ${body.title}` : `🏠 หอว่างใหม่: ${body.title}`).slice(0, 250)
    };

    const components: DiscordActionRowComponent[] | undefined = safeUrl
      ? [
          {
            components: [
              {
                label: isSheet ? "📚 ดู / ซื้อชีทบน PaoLearn" : "🏠 ดูรายละเอียดห้องว่าง",
                style: 5,
                type: 2,
                url: safeUrl
              }
            ],
            type: 1
          }
        ]
      : undefined;

    const thread = await createForumThread({
      botToken: env.DISCORD_BOT_TOKEN,
      channelId: forumId,
      name: `${isSheet ? "📚" : "🏠"} ${body.title}`.slice(0, 95),
      payload: { components, embeds: [embed] },
      tagName: isSheet ? (priceThb === 0 ? "แจกฟรี" : "ขายชีท") : "หาหอพัก"
    });
    threadId = thread.id;
  }

  try {
    await supabase.request("partner_listings", {
      body: JSON.stringify({
        category: body.category ?? "other",
        course_code: body.course_code ?? null,
        description: body.description ?? "",
        external_id: externalId,
        forum_thread_id: threadId,
        guild_id: guildId,
        is_verified_cmu: true,
        listing_type: isSheet ? "sheet" : "dorm",
        price_thb: priceThb,
        source: isSheet ? "paolearn" : "paotown",
        status: "active",
        sub_type: isSheet ? (priceThb === 0 ? "free" : "sell") : "vacant",
        title: body.title.trim().slice(0, 200),
        url: safeUrl
      }),
      headers: { Prefer: "return=minimal" },
      method: "POST"
    });
  } catch (error) {
    console.error("Salapao webhook failed to persist partner listing", {
      error: error instanceof Error ? error.message : String(error),
      event: body.event,
      externalId,
      guildId,
      threadId
    });
  }

  return new Response(JSON.stringify({ ok: true, threadId }), {
    headers: { "Content-Type": "application/json" },
    status: 200
  });
}
