import { createClient } from "@/lib/supabase/server";
import type { SupportRequest, SupportRequestInsert } from "@/types";

export async function getSupportRequests(): Promise<SupportRequest[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("support_requests")
    .select("*")
    .order("created_at", { ascending: false });

  if (error) throw new Error(`getSupportRequests: ${error.message}`);
  return data;
}

/**
 * Inserts a support request. Does not select the row back: anonymous visitors
 * can insert but cannot read rows, so returning the inserted row fails RLS.
 */
export async function createSupportRequest(requestData: SupportRequestInsert): Promise<void> {
  const supabase = await createClient();
  const { error } = await supabase.from("support_requests").insert([requestData]);

  if (error) throw new Error(`createSupportRequest: ${error.message}`);
}
