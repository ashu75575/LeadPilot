import type { Metadata } from "next";
import { LoginClient } from "./login-client";

export const metadata: Metadata = {
  title: "Sign in · LeadPilot",
};

export default function LoginPage() {
  return <LoginClient />;
}
