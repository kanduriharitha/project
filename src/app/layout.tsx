import type { Metadata } from "next";
import "./globals.css";
import { ResQFlowProvider } from "@/context/ResQFlowContext";
import { AppShell } from "@/components/layout/AppShell";

export const metadata: Metadata = {
  title: "ResQFlow AI — Emergency Response & Supply Chain Coordination",
  description:
    "Intelligent Coordination. Faster Relief. Safer Communities. Multi-agent emergency logistics coordination prototype.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="font-sans antialiased">
        <ResQFlowProvider>
          <AppShell>{children}</AppShell>
        </ResQFlowProvider>
      </body>
    </html>
  );
}
