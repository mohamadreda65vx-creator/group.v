import type { Metadata } from "next";
import { BrandsScreen } from "@/components/brands/brands-screen";

export const metadata: Metadata = { title: "البراندات" };

export default function BrandsPage() {
  return <BrandsScreen />;
}
