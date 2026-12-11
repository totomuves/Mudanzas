"use server";

import { revalidatePath } from "next/cache";
import { requireSection } from "@/lib/admin";

const STATUSES = ["requested", "confirmed", "completed", "cancelled"];

export async function setRestorationStatus(formData: FormData) {
  const { supabase } = await requireSection("restauracion");
  const id = String(formData.get("id"));
  const status = String(formData.get("status"));
  if (!STATUSES.includes(status)) return;
  await supabase.from("restoration_requests").update({ status }).eq("id", id);
  revalidatePath("/admin/restauracion");
}
