import { createPublicClient } from "@/lib/supabase/public";
import type { Tour } from "@/types";

export async function getTours(): Promise<Tour[]> {
  const supabase = createPublicClient();
  const { data, error } = await supabase
    .from("tours")
    .select("*")
    .eq("is_active", true)
    .order("sort_order")
    .order("title");

  if (error) {
    console.error(`[tours] getTours failed: ${error.message}`);
    return [];
  }
  return (data ?? []) as Tour[];
}
