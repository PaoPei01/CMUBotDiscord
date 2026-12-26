"use server";

import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";

import { LANG_COOKIE, normalizeLang, type AdminLang } from "./i18n";

const COOKIE_MAX_AGE = 60 * 60 * 24 * 365;

export async function setLanguageAction(nextLang: AdminLang): Promise<void> {
  const safeLang = normalizeLang(nextLang);
  cookies().set(LANG_COOKIE, safeLang, {
    maxAge: COOKIE_MAX_AGE,
    path: "/",
    sameSite: "lax"
  });
  revalidatePath("/", "layout");
}
