"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";

import {
  clearAdminSession,
  clearLoginFailures,
  createAdminSession,
  isLoginRateLimited,
  recordLoginFailure,
  verifyPassword
} from "../lib/auth";

export async function loginAction(formData: FormData): Promise<void> {
  const ip =
    headers().get("x-forwarded-for")?.split(",")[0]?.trim() ||
    headers().get("x-real-ip")?.trim() ||
    "global";

  if (isLoginRateLimited(ip)) {
    redirect("/login?error=ratelimit");
  }

  const password = formData.get("password");
  if (typeof password !== "string" || !verifyPassword(password)) {
    recordLoginFailure(ip);
    redirect("/login?error=1");
  }

  clearLoginFailures(ip);
  await createAdminSession({
    name: "admin-password",
    provider: "password",
    sub: "admin-password"
  });
  redirect("/");
}

export async function logoutAction(): Promise<void> {
  await Promise.resolve();
  clearAdminSession();
  redirect("/login");
}
