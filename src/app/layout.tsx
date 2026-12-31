import type { Metadata } from "next";
import { Inter, JetBrains_Mono } from "next/font/google";
import "./globals.css";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-jetbrains-mono",
  display: "swap",
});

export const metadata: Metadata = {
  title: "BriefReady — Turn vague client requests into reviewable project briefs",
  description:
    "Paste any messy client request and get an editable project brief separating quote-verified requirements from unclear wording, missing decisions, deliverables, and client questions.",
};

const themeInitScript = `
(function() {
  try {
    var saved = localStorage.getItem('briefready.theme.v1');
    var prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
    if (saved === 'dark' || (!saved && prefersDark)) {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  } catch (e) {}
})();
`;

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${inter.variable} ${jetbrainsMono.variable}`}
      suppressHydrationWarning
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
      </head>
      <body className="min-h-screen bg-zinc-50 text-zinc-950 antialiased selection:bg-emerald-200/70 selection:text-zinc-950 dark:bg-[#09090b] dark:text-zinc-50 dark:selection:bg-emerald-500/30 dark:selection:text-zinc-50">
        {children}
      </body>
    </html>
  );
}
