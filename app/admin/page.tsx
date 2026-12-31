import { ShakyAdminConsole } from "@/components/shaky-admin-console";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Administración | Mr. Shaky",
  robots: { index: false, follow: false },
};

export default function AdminPage() {
  return <ShakyAdminConsole />;
}
