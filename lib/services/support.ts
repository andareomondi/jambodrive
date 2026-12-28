import { apiFetch } from "@/lib/api/client";
import type { SupportRequest } from "@/types";

/** Contact messages, newest first. Staff only. Website submissions go through the contact action. */
export async function getSupportRequests(): Promise<SupportRequest[]> {
  return apiFetch<SupportRequest[]>("/staff/support/", { auth: true });
}
