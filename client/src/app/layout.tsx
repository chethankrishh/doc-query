import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Docquery — Chat with your documents",
  description: "Upload documents and find answers grounded in their content.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
