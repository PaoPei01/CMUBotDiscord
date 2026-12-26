"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { requireAdminSession } from "../lib/auth";

const DISCORD_API_BASE = "https://discord.com/api/v10";
const DEFAULT_GUILD_ID = process.env.DISCORD_GUILD_ID ?? "1347892298624794727";

export type RolePanelOption = {
  description?: string;
  emoji?: string;
  label: string;
  role_id: string;
};

export type RolePanelRow = {
  channel_id: string | null;
  color: number;
  description: string;
  guild_id: string;
  id: string;
  max_values: number;
  message_id: string | null;
  options: RolePanelOption[];
  slug: string;
  title: string;
};

async function supabaseRest<T>(path: string, init: RequestInit = {}): Promise<T> {
  const supabaseUrl = process.env.SUPABASE_URL?.replace(/\/$/u, "");
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!supabaseUrl || !serviceRoleKey) {
    throw new Error("Supabase env vars missing");
  }
  const headers = new Headers(init.headers);
  headers.set("apikey", serviceRoleKey);
  headers.set("Authorization", `Bearer ${serviceRoleKey}`);
  headers.set("Content-Type", "application/json");
  const response = await fetch(`${supabaseUrl}/rest/v1/${path}`, { ...init, headers });
  if (!response.ok) {
    throw new Error(`Supabase REST failed (${response.status})`);
  }
  if (response.status === 204) {
    return undefined as T;
  }
  const text = await response.text();
  return text.trim() ? (JSON.parse(text) as T) : (undefined as T);
}

export async function listRolePanels(): Promise<{
  migrationRequired: boolean;
  panels: RolePanelRow[];
}> {
  try {
    const panels = await supabaseRest<RolePanelRow[]>(
      `role_panels?guild_id=eq.${DEFAULT_GUILD_ID}&order=created_at.desc`
    );
    return { migrationRequired: false, panels };
  } catch {
    return { migrationRequired: true, panels: [] };
  }
}

function buildDiscordRolePanelPayload(panel: RolePanelRow) {
  const validOptions = (panel.options ?? []).filter((opt) => opt.role_id && opt.label).slice(0, 25);
  const isSingleSelect = (panel.max_values || validOptions.length || 1) === 1;

  return {
    components:
      validOptions.length > 0
        ? [
            {
              components: [
                {
                  custom_id: `rolepanel:open:${panel.id}`,
                  label: isSingleSelect
                    ? "🎛️ เลือกยศของฉัน (เลือกได้ 1 ยศ)"
                    : "🎛️ เลือก / จัดการยศของฉัน",
                  style: 1,
                  type: 2
                }
              ],
              type: 1
            }
          ]
        : [],
    embeds: [
      {
        color: panel.color || 0x7c3aed,
        description:
          panel.description?.trim() ||
          "กดปุ่มด้านล่างเพื่อเปิดเมนูจัดการยศส่วนตัว (ยศเดิมที่คุณมีอยู่แล้วจะถูกติ๊กไว้ให้อัตโนมัติครับ)",
        fields: validOptions.map((opt) => ({
          inline: true,
          name: opt.emoji ? `${opt.emoji} ${opt.label}` : opt.label,
          value: opt.description?.trim() || `<@&${opt.role_id}>`
        })),
        footer: {
          text: isSingleSelect
            ? "กดปุ่มด้านล่าง • ระบบจะแสดงยศเดิมที่คุณถืออยู่ให้เลือกเปลี่ยนได้ทันที"
            : "กดปุ่มด้านล่าง • ระบบจะติ๊กยศเดิมที่คุณมีอยู่แล้วให้โดยอัตโนมัติ (ไม่เผลอถอดยศเก่า)"
        },
        title: panel.title
      }
    ]
  };
}

function parseOptionsText(raw: string): RolePanelOption[] {
  return raw
    .split(/\r?\n/u)
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => {
      const [role_id = "", label = "", emoji = "", description = ""] = line
        .split("|")
        .map((part) => part.trim());
      return {
        description: description || undefined,
        emoji: emoji || undefined,
        label,
        role_id
      };
    })
    .filter((opt) => /^\d{10,25}$/u.test(opt.role_id) && opt.label.length > 0)
    .slice(0, 25);
}

function parseOptionsJson(raw: string): RolePanelOption[] {
  if (!raw.trim()) {
    return [];
  }
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) {
      return [];
    }
    return parsed
      .map((item) => {
        const rec = item as Partial<RolePanelOption>;
        return {
          description: typeof rec.description === "string" && rec.description.trim()
            ? rec.description.trim()
            : undefined,
          emoji: typeof rec.emoji === "string" && rec.emoji.trim() ? rec.emoji.trim() : undefined,
          label: typeof rec.label === "string" ? rec.label.trim() : "",
          role_id: typeof rec.role_id === "string" ? rec.role_id.trim() : ""
        };
      })
      .filter((opt) => /^\d{10,25}$/u.test(opt.role_id) && opt.label.length > 0)
      .slice(0, 25);
  } catch {
    return [];
  }
}

function readFormString(formData: FormData, key: string, fallback = ""): string {
  const value = formData.get(key);
  return typeof value === "string" ? value : fallback;
}

export async function saveRolePanelAction(formData: FormData) {
  await requireAdminSession();

  const slug = readFormString(formData, "slug")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9-_]/gu, "-");
  const title = readFormString(formData, "title").trim();
  const description = readFormString(formData, "description").trim();
  const colorHex = readFormString(formData, "color", "#7c3aed").trim();
  const channelId = readFormString(formData, "channel_id").trim() || null;
  const maxValues = Math.max(
    1,
    Math.min(25, Number.parseInt(readFormString(formData, "max_values", "5"), 10) || 5)
  );
  const optionsJson = readFormString(formData, "options_json");
  const options = optionsJson
    ? parseOptionsJson(optionsJson)
    : parseOptionsText(readFormString(formData, "options_text"));

  if (!slug || !title || options.length === 0) {
    redirect("/role-panels?error=invalid");
  }

  const colorNum = Number.parseInt(colorHex.replace(/^#/u, ""), 16);

  try {
    await supabaseRest("role_panels?on_conflict=guild_id,slug", {
      body: JSON.stringify({
        channel_id: channelId,
        color: Number.isFinite(colorNum) ? colorNum : 0x7c3aed,
        description,
        guild_id: DEFAULT_GUILD_ID,
        max_values: Math.min(maxValues, options.length),
        options,
        slug,
        title,
        updated_at: new Date().toISOString()
      }),
      headers: { Prefer: "resolution=merge-duplicates,return=minimal" },
      method: "POST"
    });
  } catch {
    redirect("/role-panels?error=migration-required");
  }

  revalidatePath("/role-panels");
  redirect("/role-panels?success=saved");
}

export async function deleteRolePanelAction(formData: FormData) {
  await requireAdminSession();
  const id = readFormString(formData, "id").trim();
  if (!id) {
    redirect("/role-panels?error=invalid");
  }
  await supabaseRest(`role_panels?id=eq.${encodeURIComponent(id)}`, {
    method: "DELETE"
  });
  revalidatePath("/role-panels");
  redirect("/role-panels?success=deleted");
}

export async function publishRolePanelAction(formData: FormData) {
  await requireAdminSession();
  const id = readFormString(formData, "id").trim();
  const channelId = readFormString(formData, "channel_id").trim();
  const botToken = process.env.DISCORD_BOT_TOKEN?.trim();

  if (!id || !channelId || !botToken) {
    redirect("/role-panels?error=publish-missing");
  }

  const rows = await supabaseRest<RolePanelRow[]>(`role_panels?id=eq.${encodeURIComponent(id)}&limit=1`);
  const panel = rows[0];
  if (!panel) {
    redirect("/role-panels?error=not-found");
  }

  const payload = buildDiscordRolePanelPayload(panel);
  const discordRes = await fetch(
    `${DISCORD_API_BASE}/channels/${encodeURIComponent(channelId)}/messages`,
    {
      body: JSON.stringify(payload),
      headers: {
        Authorization: `Bot ${botToken}`,
        "Content-Type": "application/json"
      },
      method: "POST"
    }
  );
  if (!discordRes.ok) {
    redirect(`/role-panels?error=discord-${discordRes.status}`);
  }
  const created = (await discordRes.json()) as { id: string };

  await supabaseRest(`role_panels?id=eq.${encodeURIComponent(id)}`, {
    body: JSON.stringify({
      channel_id: channelId,
      message_id: created.id,
      updated_at: new Date().toISOString()
    }),
    headers: { Prefer: "return=minimal" },
    method: "PATCH"
  });

  revalidatePath("/role-panels");
  redirect("/role-panels?success=published");
}

export async function updateDiscordRolePanelAction(formData: FormData) {
  await requireAdminSession();
  const id = readFormString(formData, "id").trim();
  const botToken = process.env.DISCORD_BOT_TOKEN?.trim();

  if (!id || !botToken) {
    redirect("/role-panels?error=publish-missing");
  }

  const rows = await supabaseRest<RolePanelRow[]>(`role_panels?id=eq.${encodeURIComponent(id)}&limit=1`);
  const panel = rows[0];
  if (!panel || !panel.channel_id || !panel.message_id) {
    redirect("/role-panels?error=not-posted");
  }

  const payload = buildDiscordRolePanelPayload(panel);
  const discordRes = await fetch(
    `${DISCORD_API_BASE}/channels/${encodeURIComponent(panel.channel_id)}/messages/${encodeURIComponent(panel.message_id)}`,
    {
      body: JSON.stringify(payload),
      headers: {
        Authorization: `Bot ${botToken}`,
        "Content-Type": "application/json"
      },
      method: "PATCH"
    }
  );
  if (!discordRes.ok) {
    redirect(`/role-panels?error=discord-${discordRes.status}`);
  }

  revalidatePath("/role-panels");
  redirect("/role-panels?success=updated");
}
