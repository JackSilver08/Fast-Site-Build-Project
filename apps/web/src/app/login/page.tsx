import { redirect } from "next/navigation";
import { cookies } from "next/headers";
import { getCurrentUser } from "@/lib/auth";
import { AuthScreen } from "@/components/AuthScreen";

export default async function LoginPage() {
  const user = await getCurrentUser();
  if (user) {
    redirect("/");
  }

  const initialTheme = (await cookies()).get("jetb_auth_theme")?.value === "sakura" ? "sakura" : "winter";
  return <AuthScreen mode="login" initialTheme={initialTheme} />;
}
