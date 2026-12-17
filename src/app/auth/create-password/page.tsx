import { createClient } from "@/lib/supabase/server";
import ActivationForm from "./activation-form";

export default async function CreatePasswordPage() {
  const supabase = await createClient();
  const { data: { user }, error } = await supabase.auth.getUser();
  const account = !error && user?.email && user.email_confirmed_at &&
    user.user_metadata?.requires_password_setup === true
    ? { id: user.id, email: user.email }
    : null;

  return <ActivationForm account={account} />;
}
