import type { Metadata } from "next";
import { LandingPage } from "@/components/landing/landing-page";

export const metadata: Metadata = {
  title: "LeadPilot — Open-Source Lead Management System",
  description:
    "Bring enquiries, follow-ups, communication history and lead management into one operational workspace — with approval-gated AI assistance.",
  openGraph: {
    title: "LeadPilot — Every enquiry deserves a follow-up.",
    description:
      "An open-source, AI-powered lead management system for small businesses and coaching institutes.",
    type: "website",
    images: ["/screenshots/dashboard.png"],
  },
};

export default function HomePage() {
  return <LandingPage />;
}
