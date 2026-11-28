import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Job Search | Application tracker",
  description: "Track applications, plan follow-ups, and draft cover letters.",
  robots: { index: false, follow: false },
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><body>{children}</body></html>;
}
