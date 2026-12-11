import type { Metadata } from "next";
import { OfficeScreen } from "@/components/office/office-screen";

export const metadata: Metadata = { title: "المكتب" };

export default function OfficePage() {
  return <OfficeScreen />;
}
