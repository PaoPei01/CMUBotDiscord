import { jsonResponse } from "../discord/respond.js";
import type { DiscordEmbed, DiscordInteraction } from "../discord/types.js";

const PAOJOD_URL = "https://paojod.salapaostudio.com?ref=hellocmu_split";

export type SplitBillResult = {
  grandTotal: number;
  people: number;
  perPerson: number;
  perPersonRoundedUp: number;
  serviceCharge: number;
  subtotal: number;
  vatAmount: number;
};

export function calculateSplitBill(input: {
  includeVat?: boolean;
  people: number;
  servicePct?: number;
  total: number;
}): SplitBillResult {
  const subtotal = Math.max(0, input.total);
  const people = Math.max(1, Math.floor(input.people));
  const servicePct = Math.max(0, Math.min(30, input.servicePct ?? 0));
  const serviceCharge = subtotal * (servicePct / 100);
  const afterService = subtotal + serviceCharge;
  const vatAmount = input.includeVat ? afterService * 0.07 : 0;
  const grandTotal = afterService + vatAmount;
  const perPerson = grandTotal / people;
  const perPersonRoundedUp = Math.ceil(perPerson);

  return {
    grandTotal,
    people,
    perPerson,
    perPersonRoundedUp,
    serviceCharge,
    subtotal,
    vatAmount
  };
}

function getOption(interaction: DiscordInteraction, name: string) {
  return interaction.data?.options?.find((opt) => opt.name === name)?.value;
}

export function handleSplitCommand(
  interaction: DiscordInteraction,
  options?: { ephemeral?: boolean; hint?: string }
): Response {
  const rawTotal = getOption(interaction, "total");
  const rawPeople = getOption(interaction, "people");
  const rawTitle = getOption(interaction, "title");
  const rawServicePct = getOption(interaction, "service_pct");
  const rawVat = getOption(interaction, "vat");
  const rawPromptpay = getOption(interaction, "promptpay");

  const total = typeof rawTotal === "number" ? rawTotal : Number(rawTotal);
  const people = typeof rawPeople === "number" ? rawPeople : Number(rawPeople);
  const servicePct =
    rawServicePct !== undefined ? (typeof rawServicePct === "number" ? rawServicePct : Number(rawServicePct)) : 0;
  const includeVat = Boolean(rawVat);
  const title =
    typeof rawTitle === "string" && rawTitle.trim()
      ? rawTitle.trim().slice(0, 100)
      : "หารค่ากิน / ค่าใช้จ่าย";
  const promptpay =
    typeof rawPromptpay === "string" && rawPromptpay.trim()
      ? rawPromptpay.trim().slice(0, 50)
      : null;

  if (!Number.isFinite(total) || total <= 0 || !Number.isFinite(people) || people < 1) {
    return jsonResponse({
      data: {
        content: "❌ กรุณาระบุยอดรวม (`total` > 0) และจำนวนคน (`people` ≥ 1) ให้ถูกต้องครับ",
        flags: 64
      },
      type: 4
    });
  }

  const result = calculateSplitBill({ includeVat, people, servicePct, total });
  const copyLines = [
    `💸 ${title}`,
    `ยอดสุทธิ ${result.grandTotal.toFixed(2)} บาท ÷ ${result.people} คน = คนละ ${result.perPerson.toFixed(2)} บาท (ปัดโอนง่าย ${result.perPersonRoundedUp} บาท)`
  ];
  if (promptpay) {
    copyLines.push(`พร้อมเพย์: ${promptpay}`);
  }

  const embed: DiscordEmbed = {
    color: 0x10b981,
    description: `สรุปยอดหารบิล **${title}**`,
    fields: [
      { inline: true, name: "🧾 ยอดตั้งต้น", value: `${result.subtotal.toFixed(2)} ฿` },
      { inline: true, name: "🛎️ Service Charge", value: `${result.serviceCharge.toFixed(2)} ฿ (${servicePct}%)` },
      { inline: true, name: "🏛️ VAT 7%", value: `${result.vatAmount.toFixed(2)} ฿` },
      { inline: true, name: "💰 ยอดสุทธิทั้งหมด", value: `**${result.grandTotal.toFixed(2)} ฿**` },
      { inline: true, name: "👥 จำนวนคน", value: `**${result.people} คน**` },
      {
        inline: true,
        name: "✅ ตกคนละ",
        value: `**${result.perPerson.toFixed(2)} ฿**\n(ปัดกลม ~**${result.perPersonRoundedUp} ฿**)`
      },
      {
        name: "📋 ข้อความพร้อมก๊อปวางกลุ่มแชท",
        value: `\`\`\`\n${copyLines.join("\n")}\n\`\`\``
      }
    ],
    footer: { text: "จดรายรับ-รายจ่ายและคุมงบรายวัน Safe-to-Spend ต่อได้ที่ PaoJod × Hello CMU" },
    title: "💸 คำนวณหารบิล (PaoJod Split)"
  };

  return jsonResponse({
    data: {
      ...(options?.hint ? { content: options.hint } : {}),
      ...(options?.ephemeral ? { flags: 64 } : {}),
      components: [
        {
          components: [
            {
              label: "💰 จดรายรับ-รายจ่ายใน PaoJod",
              style: 5,
              type: 2,
              url: PAOJOD_URL
            }
          ],
          type: 1
        }
      ],
      embeds: [embed]
    },
    type: 4
  });
}
