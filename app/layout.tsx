import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "AfriPay",
  description: "Transferts d'argent entre pays africains.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="fr"><body style={{ margin: 0, fontFamily: "Arial, sans-serif" }}>{children}</body></html>;
}
