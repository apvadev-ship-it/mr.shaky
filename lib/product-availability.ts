import { getAdminDb } from "@/lib/insforge-admin";

export async function getUnavailableProductIds() {
  const { data, error } = await getAdminDb()
    .from("product_availability")
    .select("product_id")
    .eq("available", false);
  if (error) {
    console.error("[catalog.availability] read failed", { error_code: error.code ?? "unknown" });
    return { ids: null, error };
  }
  return {
    ids: (data ?? []).map((row) => (row as { product_id: string }).product_id),
    error: null,
  };
}
