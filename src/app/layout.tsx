import type { ReactNode } from "react"
import { ThemeProvider } from "@wrksz/themes/next"
import "./globals.css"

export const metadata = {
  title: "VoiceDesk — Text to Speech",
  description: "A private reading desk for listening to your text.",
}

export default function Layout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body>
        <ThemeProvider defaultTheme="dark">{children}</ThemeProvider>
      </body>
    </html>
  )
}
