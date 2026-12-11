import type { Metadata } from "next";
import { ModelsScreen } from "@/components/settings/models-screen";

export const metadata: Metadata = { title: "موديلات الفريق" };

export default function SettingsPage() {
  return <ModelsScreen />;
}
