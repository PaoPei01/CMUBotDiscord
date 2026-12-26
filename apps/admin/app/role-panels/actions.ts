"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { requireAdmin } from "../lib/auth";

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

function parseOptionsText(raw: string): RolePanelOption[] {
  // Each line: RoleID | Label | Emoji (optional) | Description (optional)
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

function readFormString(formData: FormData, key: string, fallback = ""): string {
  const value = formData.get(key);
  return typeof value === "string" ? value : fallback;
}

export async function saveRolePanelAction(formData: FormData) {
  requireAdmin();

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
  const options = parseOptionsText(readFormString(formData, "options_text"));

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
  requireAdmin();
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
  requireAdmin();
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

  const validOptions = panel.options.filter((opt) => opt.role_id && opt.label).slice(0, 25);
  const maxValues = Math.max(1, Math.min(panel.max_values || 1, validOptions.length));

  const payload = {
    components: [
      {
        components: [
          {
            custom_id: `rolepanel:select:${panel.id}`,
            max_values: maxValues,
            min_values: 0,
            options: validOptions.map((opt) => ({
              description: opt.description?.slice(0, 100),
              label: (opt.emoji ? `${opt.emoji} ${opt.label}` : opt.label).slice(0, 100),
              value: opt.role_id
            })),
            placeholder: "เลือกยศที่ต้องการรับ / ถอด (เลือกได้หลายรายการ)...",
            type: 3
          }
        ],
        type: 1
      }
    ],
    embeds: [
      {
        color: panel.color || 0x7c3aed,
        description:
          panel.description?.trim() ||
          "เลือกยศจากเมนูด้านล่างได้เลยครับ (เลือกซ้ำหรือเอาออกเพื่อถอดยศได้ทุกเมื่อ)",
        fields: validOptions.map((opt) => ({
          inline: true,
          name: opt.emoji ? `${opt.emoji} ${opt.label}` : opt.label,
          value: opt.description?.trim() || `<@&${opt.role_id}>`
        })),
        title: panel.title
      }
    ]
  };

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
