import type { Metadata } from "next";
import "./globals.css";
import { AuthProvider } from "@/lib/auth";
import { AdminGate } from "@/components/AdminGate";

export const metadata: Metadata = {
  title: "Awe Admin",
  description: "Generate, review and publish daily wonders",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <AuthProvider>
          <AdminGate>{children}</AdminGate>
        </AuthProvider>
      </body>
    </html>
  );
}
