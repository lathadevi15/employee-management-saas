
import { NavLink } from "react-router-dom";
import {
  LayoutDashboard,
  Users,
  Building2,
  FolderKanban,
  ListChecks,
  Bell,
  Layers,
  ScrollText,
} from "lucide-react";
import { useAuth } from "@/features/auth/AuthContext";

const ORGANIZATION_ADMIN_ROLE_ID = 2;

const navigationItems = [
  {
    name: "Dashboard",
    path: "/dashboard",
    icon: LayoutDashboard,
  },
  {
    name: "Employees",
    path: "/employees",
    icon: Users,
  },
  {
    name: "Departments",
    path: "/departments",
    icon: Building2,
  },
  {
    name: "Projects",
    path: "/projects",
    icon: FolderKanban,
  },
  {
    name: "Tasks",
    path: "/tasks",
    icon: ListChecks,
  },
  {
    name: "Notifications",
    path: "/notifications",
    icon: Bell,
  },
];

export default function Sidebar() {
  const { user } = useAuth();
  const visibleNavigationItems =
    user?.roleId === ORGANIZATION_ADMIN_ROLE_ID
      ? [
          ...navigationItems,
          {
            name: "Audit Logs",
            path: "/audit-logs",
            icon: ScrollText,
          },
        ]
      : navigationItems;

  return (
    <aside className="fixed left-0 top-0 z-40 flex h-screen w-64 flex-col border-r border-gray-200 bg-white">
      {/* Logo */}
      <div className="flex h-20 items-center gap-3 border-b border-gray-100 px-6">
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-900 text-white">
          <Layers size={23} />
        </div>

        <span className="text-xl font-bold tracking-tight text-gray-900">
          Teammatrix
        </span>
      </div>

      {/* Navigation */}
      <nav className="flex-1 space-y-1 px-4 py-6">
        <p className="mb-4 px-3 text-xs font-semibold uppercase tracking-wider text-gray-400">
          Workspace
        </p>

        {visibleNavigationItems.map((item) => {
          const Icon = item.icon;

          return (
            <NavLink
              key={item.path}
              to={item.path}
              className={({ isActive }) =>
                `flex items-center gap-3 rounded-lg px-3 py-3 text-sm font-medium transition-colors ${
                  isActive
                    ? "bg-blue-50 text-blue-700"
                    : "text-gray-600 hover:bg-gray-50 hover:text-gray-900"
                }`
              }
            >
              <Icon size={19} strokeWidth={1.9} />
              {item.name}
            </NavLink>
          );
        })}
      </nav>

      {/* Footer */}
      <div className="border-t border-gray-100 p-4">
        <p className="text-xs text-gray-400">
          Teammatrix © 2026
        </p>
      </div>
    </aside>
  );
}
