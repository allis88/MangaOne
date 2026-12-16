import AdminNav from "@/components/AdminNav";
import RequireAuth from "@/components/RequireAuth";

// Every /admin page: admins only, with the section tabs on top.
export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return (
    <RequireAuth roles={["admin"]}>
      <div className="space-y-6">
        <div>
          <p className="text-sm font-medium text-accent-soft">Admin</p>
          <h1 className="mt-1 font-display text-3xl font-bold text-white">Control panel</h1>
        </div>
        <AdminNav />
        {children}
      </div>
    </RequireAuth>
  );
}
