import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "עברית בכיף",
  description: "תרגול עברית אינטראקטיבי לכיתות ד׳–ה׳ ברמת Novice Low",
  other: { "codex-preview": "development" },
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="he" dir="rtl"><body>{children}</body></html>;
}
