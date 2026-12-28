import { redirect } from "next/navigation";
import { currentAccess } from "@/server/auth/http";
import { LoginForm } from "@/components/access/login-form";
import { Brand } from "@/components/layout/brand";
export default async function LoginPage() {
  if (await currentAccess()) redirect("/admin");
  return (
    <main className="login-page">
      <section className="login-card">
        <Brand />
        <h1>Staff sign in</h1>
        <p>Access your laboratory workspace.</p>
        <LoginForm />
      </section>
    </main>
  );
}
