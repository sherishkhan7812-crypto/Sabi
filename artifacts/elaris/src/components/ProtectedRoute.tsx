import { ReactNode } from "react";
import { Redirect } from "wouter";
import { useAuth } from "@/contexts/AuthContext";

export function ProtectedRoute({ children }: { children: ReactNode }) {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="flex items-center justify-center h-full w-full" style={{ background: "#080808" }}>
        <div className="flex flex-col items-center gap-4">
          <div className="text-gradient text-2xl font-bold" style={{ fontFamily: "'Playfair Display', serif" }}>
            Elaris
          </div>
          <div
            style={{
              width: 32,
              height: 32,
              border: "2px solid rgba(201,168,76,0.15)",
              borderTop: "2px solid #c9a84c",
              borderRadius: "50%",
              animation: "spin 0.8s linear infinite",
            }}
          />
          <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
        </div>
      </div>
    );
  }

  if (!user) return <Redirect to="/login" />;
  return <>{children}</>;
}
