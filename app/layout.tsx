import type { Metadata } from "next";
import "@fontsource-variable/geist";
import "./globals.css";
import { APP_NAME } from "@/lib/config";

export const metadata: Metadata = {
  title: `${APP_NAME} | Creative studio`,
  description: "Create images and videos in a conversation.",
  icons: { icon: "/studio-icon.svg" },
};
export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
