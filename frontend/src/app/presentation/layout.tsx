import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "MangaOne | Projektpresentation",
  description: "Åtta minuters guide till MangaOnes funktioner, klasser, API och databas.",
};

export default function PresentationLayout({ children }: { children: React.ReactNode }) {
  return children;
}
