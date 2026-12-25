# `@campus-qa/bot` — Always-On Gateway Bot (Temp Voice + Optional Natural Q&A)

รัน `apps/bot` แบบ 24 ชั่วโมงสำหรับระบบ **Temp Voice (`➕ สร้างห้องคุยทั่วไป` / `➕ สร้างห้องอ่านหนังสือ (Study)`)** และ Natural Q&A (ถ้าเปิดใช้)

## ตัวแปร Environment ที่ต้องตั้งค่า
| ตัวแปร | คำอธิบาย | ตัวอย่าง |
|---|---|---|
| `NODE_ENV` | โหมดรัน | `production` |
| `DISCORD_TOKEN` | Bot Token ของ `ช้างน้อย CMU` (ใช้ `DISCORD_BOT_TOKEN` แทนได้) | *(secret)* |
| `DISCORD_CLIENT_ID` | Application ID ของบอท (ใช้ `DISCORD_APPLICATION_ID` แทนได้) | `1511082532077306076` |
| `DISCORD_GUILD_ID` | Guild ID ของเซิร์ฟเวอร์ | `1347892298624794727` |
| `SUPABASE_URL` | Project URL ของ Supabase | `https://eaihkryehvqrcfguwufu.supabase.co` |
| `SUPABASE_SERVICE_ROLE_KEY` | Secret / `service_role` key ของ Supabase | *(secret)* |
| `TEMP_VOICE_ENABLED` | เปิดระบบสร้างห้องเสียงชั่วคราว | `true` |
| `NATURAL_QA_ENABLED` | เปิดตอบคำถามอัตโนมัติในแชท | `false` |

> ไม่จำเป็นต้องใส่ `TEMP_VOICE_*_CHANNEL_ID` หากตั้งค่าไว้ในหน้าเว็บ Admin (`/settings`) แล้ว เพราะบอทจะดึงจากตาราง `guild_settings` บน Supabase โดยอัตโนมัติ

## วิธี Deploy บน Railway / Fly.io / Render
1. เชื่อมต่อ repo `PaoPei01/CMUBotDiscord`
2. ตั้งค่า **Dockerfile Path** เป็น `apps/bot/Dockerfile` (Build Context = root ของ repo `.`)
3. ใส่ตัวแปร Environment ตามตารางด้านบนแล้วกด Deploy
4. ตรวจสอบ log ต้องขึ้น: `"Discord bot is ready"` และ `"tempVoiceEnabled": true`
