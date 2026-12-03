import { requireStaff } from "@/lib/auth/require-staff";
import { ChangePasswordForm } from "./ChangePasswordForm";

export default async function AdminProfilePage() {
  const staff = await requireStaff();

  return (
    <div className="mx-auto w-full max-w-2xl space-y-6">
      <div className="space-y-1">
        <h1 className="text-xl font-semibold">Profile</h1>
        <p className="text-sm text-muted-foreground">Signed in as {staff.name}.</p>
      </div>
      <ChangePasswordForm />
    </div>
  );
}
