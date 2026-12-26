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
  const isSingleSelect = (panel.max_values || validOptions.length || 1) === 1;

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
        fields: fields.slice(0, 25),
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

export function buildPersonalRolePickerPayload(
  panel: RolePanelRecord,
  memberRoleIds: string[]
): {
  components: DiscordActionRowComponent[];
  content: string;
} {
  const validOptions = (panel.options ?? []).filter((opt) => opt.role_id && opt.label).slice(0, 25);
  const maxValues = Math.max(
    1,
    Math.min(panel.max_values || validOptions.length || 1, validOptions.length || 1)
  );
  const memberSet = new Set(memberRoleIds);

  let defaultCount = 0;
  const selectOptions = validOptions.map((opt) => {
    const hasRole = memberSet.has(opt.role_id);
    const shouldDefault = hasRole && defaultCount < maxValues;
    if (shouldDefault) {
      defaultCount += 1;
    }
    return {
      default: shouldDefault,
      description: opt.description?.slice(0, 100),
      label: (opt.emoji ? `${opt.emoji} ${opt.label}` : opt.label).slice(0, 100),
      value: opt.role_id
    };
  });

  const currentCount = validOptions.filter((opt) => memberSet.has(opt.role_id)).length;
  const modeHint =
    maxValues === 1
      ? "เลือกได้ 1 รายการ (หรือเอาติ๊กออกเพื่อถอดยศ)"
      : `เลือกได้สูงสุด ${maxValues} รายการ (ติ๊กเพิ่มหรือเอาติ๊กออกเพื่อปรับยศได้เลย)`;

  return {
    components:
      selectOptions.length > 0
        ? [
            {
              components: [
                {
                  custom_id: `rolepanel:select:${panel.id}`,
                  max_values: maxValues,
                  min_values: 0,
                  options: selectOptions,
                  placeholder:
                    maxValues === 1
                      ? "เลือกยศที่ต้องการ (เลือกได้ 1 รายการ)..."
                      : "ติ๊กเพิ่ม / เอาติ๊กออกเพื่อจัดการยศของคุณ...",
                  type: 3
                }
              ],
              type: 1
            }
          ]
        : [],
    content:
      `🎛️ **จัดการยศ: ${panel.title}**\n` +
      `✅ ตอนนี้คุณถืออยู่ **${currentCount}/${validOptions.length}** ยศในหมวดนี้ (ระบบติ๊ก ✓ ยศเดิมของคุณไว้ให้แล้ว)\n` +
      `ℹ️ ${modeHint}:`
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

export async function listRolePanelsByGuild(
  supabase: SupabaseFetchClient,
  guildId: string
): Promise<RolePanelRecord[]> {
  return supabase.request<RolePanelRecord[]>(
    `role_panels?guild_id=eq.${encodeURIComponent(guildId)}&order=created_at.asc&limit=50`
  );
}
