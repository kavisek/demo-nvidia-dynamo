import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Dynamo Demo",
  description: "The applications in the cluster, and a chat with a model served by NVIDIA Dynamo.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  // Extensions such as Dark Reader add attributes to <html> before React loads. The
  // setting covers only this element, so mismatches inside the app are still reported.
  return (
    <html lang="en" suppressHydrationWarning>
      <body>{children}</body>
    </html>
  );
}
