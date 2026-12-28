import type { ReactNode } from "react";
import { Navigate } from "react-router-dom";
import { useAuth } from "../AuthContext";

const ORGANIZATION_ADMIN_ROLE_ID = 2;

interface AdminRouteProps {
  children: ReactNode;
}

export default function AdminRoute({ children }: AdminRouteProps) {
  const { user, loadingUser } = useAuth();

  if (loadingUser) {
    return (
      <div className="p-6 text-sm text-gray-500">
        Checking permissions...
      </div>
    );
  }

  if (!user || user.roleId !== ORGANIZATION_ADMIN_ROLE_ID) {
    return <Navigate to="/dashboard" replace />;
  }

  return <>{children}</>;
}
