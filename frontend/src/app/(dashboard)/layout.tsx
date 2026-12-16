import AppHeader from "@/components/AppHeader";
import ChatBubble from "@/components/ChatBubble";
import RequireAuth from "@/components/RequireAuth";

// Every page inside (dashboard) needs a logged-in user and gets the top bar.
export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  return (
    <RequireAuth>
      <AppHeader />
      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6">{children}</main>
      <ChatBubble />
    </RequireAuth>
  );
}
