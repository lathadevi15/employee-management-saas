import {
  createBrowserRouter,
  Navigate,
} from "react-router-dom";
import EmployeeListPage from "../features/employees/pages/EmployeeListPage";
import EditEmployeePage from "../features/employees/pages/EditEmployeePage";
import LoginPage from "../features/auth/pages/LoginPage";
import RegisterPage from "../features/auth/pages/RegisterPage";
import ProtectedRoute from "../features/auth/components/ProtectedRoute";
import DashboardPage from "../features/dashboard/pages/DashboardPage";
import CreateEmployeePage from "../features/employees/pages/CreateEmployeePage";
import DepartmentManagementPage from "../features/departments/DepartmentManagementPage";
import DepartmentEmployeesPage from "../features/departments/DepartmentEmployeesPage";
import ProjectListPage from "../features/projects/pages/ProjectListPage";
import CreateProjectPage from "../features/projects/pages/CreateProjectPage";
import ProjectDetailsPage from "../features/projects/pages/ProjectDetailsPage";
import EditProjectPage from "../features/projects/pages/EditProjectPage";
import TaskListPage from "../features/tasks/pages/TaskListPage";
import CreateTaskPage from "../features/tasks/pages/CreateTaskPage";
import TaskDetailsPage from "../features/tasks/pages/TaskDetailsPage";
import EditTaskPage from "../features/tasks/pages/EditTaskPage";
import AppLayout from "../components/layout/AppLayout";
import NotificationsPage from "../features/notifications/pages/NotificationsPage";
import AdminRoute from "../features/auth/components/AdminRoute";
import AuditLogsPage from "../features/audit-logs/pages/AuditLogsPage";

export const router = createBrowserRouter([
  {
    path: "/",
    element: <Navigate to="/login" replace />,
  },

  {
    path: "/register",
    element: <RegisterPage />,
  },

  {
    path: "/login",
    element: <LoginPage />,
  },
 

{
  element: <ProtectedRoute />,
  children: [
    {
      element: <AppLayout />,
      children: [
        {
          path: "/dashboard",
          element: <DashboardPage />,
        },
        {
          path: "/employees",
          element: <EmployeeListPage />,
        },
        {
          path: "/employees/create",
          element: <CreateEmployeePage />,
        },
        {
          path: "/employees/:id/edit",
          element: <EditEmployeePage />,
        },
        {
          path: "/departments",
          element: <DepartmentManagementPage />,
        },
        {
          path: "/departments/:id/employees",
          element: <DepartmentEmployeesPage />,
        },
        {
          path: "/projects",
          element: <ProjectListPage />,
        },
        {
          path: "/projects/create",
          element: <CreateProjectPage />,
        },
        {
          path: "/projects/:id",
          element: <ProjectDetailsPage />,
        },
        {
          path: "/projects/:id/edit",
          element: <EditProjectPage />,
        },
        {
          path: "/tasks",
          element: <TaskListPage />,
        },
        {
          path: "/tasks/create",
          element: <CreateTaskPage />,
        },
        {
          path: "/tasks/:id",
          element: <TaskDetailsPage />,
        },
        {
          path: "/tasks/:id/edit",
          element: <EditTaskPage />,
        },
        {
  path: "/notifications",
  element: <NotificationsPage />,
},
        {
          path: "/audit-logs",
          element: (
            <AdminRoute>
              <AuditLogsPage />
            </AdminRoute>
          ),
        },
      ],
    },
  ],
},


]);