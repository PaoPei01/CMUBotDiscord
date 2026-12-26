import type { DiscordActionRowComponent, DiscordEmbed } from "../discord/types.js";
import type { SupabaseFetchClient } from "./supabaseClient.js";

export type RolePanelOption = {
  description?: string;
  emoji?: string;
  label: string;
  role_id: string;
};

export type RolePanelRecord = {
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

export function buildRolePanelPayload(panel: RolePanelRecord): {
  components: DiscordActionRowComponent[];
  embeds: DiscordEmbed[];
} {
  const validOptions = (panel.options ?? []).filter((opt) => opt.role_id && opt.label).slice(0, 25);
  const maxValues = Math.max(1, Math.min(panel.max_values || validOptions.length || 1, validOptions.length || 1));

  const fields = validOptions.map((opt) => ({
    inline: true,
    name: opt.emoji ? `${opt.emoji} ${opt.label}` : opt.label,
    value: opt.description?.trim() ? opt.description.trim() : `<@&${opt.role_id}>`
  }));

  return {
    components:
      validOptions.length > 0
        ? [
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
          ]
        : [],
    embeds: [
      {
        color: panel.color || 0x7c3aed,
        description:
          panel.description?.trim() ||
          "เลือกยศจากเมนูด้านล่างได้เลยครับ (เลือกซ้ำหรือเอาออกเพื่อถอดยศได้ทุกเมื่อ)",
        fields: fields.slice(0, 25),
        title: panel.title
      }
    ]
  };
}

export function computeRoleDiff({
  currentRoles,
  panelRoleIds,
  selectedRoleIds
}: {
  currentRoles: string[];
  panelRoleIds: string[];
  selectedRoleIds: string[];
}): { toAdd: string[]; toRemove: string[] } {
  const panelSet = new Set(panelRoleIds);
  const currentSet = new Set(currentRoles.filter((id) => panelSet.has(id)));
  const selectedSet = new Set(selectedRoleIds.filter((id) => panelSet.has(id)));

  const toAdd: string[] = [];
  const toRemove: string[] = [];

  for (const roleId of selectedSet) {
    if (!currentSet.has(roleId)) {
      toAdd.push(roleId);
    }
  }
  for (const roleId of currentSet) {
    if (!selectedSet.has(roleId)) {
      toRemove.push(roleId);
    }
  }

  return { toAdd, toRemove };
}

export async function getRolePanelById(
  supabase: SupabaseFetchClient,
  id: string
): Promise<RolePanelRecord | null> {
  const rows = await supabase.request<RolePanelRecord[]>(
    `role_panels?id=eq.${encodeURIComponent(id)}&limit=1`
  );
  return rows[0] ?? null;
}

export async function getRolePanelBySlug(
  supabase: SupabaseFetchClient,
  guildId: string,
  slug: string
): Promise<RolePanelRecord | null> {
  const rows = await supabase.request<RolePanelRecord[]>(
    `role_panels?guild_id=eq.${encodeURIComponent(guildId)}&slug=eq.${encodeURIComponent(slug)}&limit=1`
  );
  return rows[0] ?? null;
}
