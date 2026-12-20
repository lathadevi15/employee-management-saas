
import axios from "axios";
import { useEffect, useState, type FormEvent } from "react";
import { useNavigate, useParams } from "react-router-dom";
import {
  getEmployees,
  updateEmployee,
  changeEmployeeRole,
  deactivateEmployee,
  type UpdateEmployeeInput,
} from "../services/employee-api";
import { updateEmployeeSchema } from "../employee-schema";
import { getDepartments } from "@/features/departments/department-api";
import type { Department } from "@/features/departments/department-api";

type EditEmployeeForm = Omit<UpdateEmployeeInput, "departmentId" | "role"> & {
  departmentId: string;
  role: "manager" | "employee";
};

export default function EditEmployeePage() {
  const { id } = useParams();
  const navigate = useNavigate();

  const [form, setForm] = useState<EditEmployeeForm>({
    name: "",
    email: "",
    phone: "",
    role: "employee",
    employeeCode: "",
    jobTitle: "",
    departmentId: "",
    joiningDate: "",
    status: "active",
  });

  const [initialStatus, setInitialStatus] = useState<
    "active" | "inactive"
  >("active");
  const [initialRole, setInitialRole] = useState<
    "manager" | "employee"
  >("employee");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [roleUpdating, setRoleUpdating] = useState(false);
  const [roleSuccess, setRoleSuccess] = useState("");
  const [roleError, setRoleError] = useState("");
  const [error, setError] = useState("");
  const [fieldErrors, setFieldErrors] = useState<
    Record<string, string>
  >({});
  const [departments, setDepartments] = useState<Department[]>([]);
const [departmentsLoading, setDepartmentsLoading] = useState(true);
const [departmentsError, setDepartmentsError] = useState("");

  useEffect(() => {
    async function loadEmployee() {
      try {
        const employees = await getEmployees();
        const employee = employees.find(
          (item) => item.id === Number(id)
        );

        if (!employee) {
          setError("Employee not found.");
          return;
        }

        const resolvedStatus =
          employee.status === "inactive" ? "inactive" : "active";
        const resolvedRole =
          employee.role === "manager" ? "manager" : "employee";

        setInitialStatus(resolvedStatus);
        setInitialRole(resolvedRole);
        setForm({
          name: employee.name,
          email: employee.email,
          phone: employee.phone ?? "",
          role: resolvedRole,
          employeeCode: employee.employeeCode,
          jobTitle: employee.jobTitle ?? "",
          departmentId: employee.departmentId?.toString() ?? "",
          joiningDate: employee.joiningDate ?? "",
          status: resolvedStatus,
        });
      } catch {
        setError("Unable to load employee details.");
      } finally {
        setLoading(false);
      }
    }

    void loadEmployee();
  }, [id]);

  useEffect(() => {
  async function loadDepartments() {
    try {
      setDepartmentsLoading(true);
      setDepartmentsError("");

      const data = await getDepartments();
      setDepartments(data);
    } catch {
      setDepartmentsError(
        "Unable to load departments. Please try again."
      );
    } finally {
      setDepartmentsLoading(false);
    }
  }

  void loadDepartments();
}, []);

  function handleChange(
    event: React.ChangeEvent<
      HTMLInputElement | HTMLSelectElement
    >
  ) {
    const { name, value } = event.target;

    setForm((previous) => ({
      ...previous,
      [name]: value,
    }));

    setFieldErrors((previous) => ({
      ...previous,
      [name]: "",
    }));

    if (name === "role") {
      setRoleSuccess("");
      setRoleError("");
    }
  }

  async function handleRoleChange() {
    if (
      roleUpdating ||
      saving ||
      form.role === initialRole ||
      !id ||
      !Number.isSafeInteger(Number(id)) ||
      Number(id) <= 0
    ) {
      return;
    }

    setRoleUpdating(true);
    setRoleSuccess("");
    setRoleError("");

    try {
      const updated = await changeEmployeeRole(Number(id), form.role);
      setInitialRole(updated.role);
      setForm((previous) => ({
        ...previous,
        role: updated.role,
      }));
      setRoleSuccess(
        `Role updated to ${updated.role === "manager" ? "Manager" : "Employee"}.`
      );
    } catch (err) {
      const apiMessage = axios.isAxiosError<{ message?: string }>(err)
        ? err.response?.data?.message
        : undefined;
      setRoleError(
        apiMessage || "Unable to update employee role. Please try again."
      );
    } finally {
      setRoleUpdating(false);
    }
  }

  async function handleSubmit(
    event: FormEvent<HTMLFormElement>
  ) {
    event.preventDefault();
    if (saving || roleUpdating) {
      return;
    }

    setError("");
    setFieldErrors({});
    setRoleSuccess("");
    setRoleError("");

    const validation = updateEmployeeSchema.safeParse(form);

    if (!validation.success) {
      const errors: Record<string, string> = {};

      validation.error.issues.forEach((issue) => {
        const key = String(issue.path[0]);

        if (!errors[key]) {
          errors[key] = issue.message;
        }
      });

      setFieldErrors(errors);
      return;
    }

    if (
      !id ||
      !Number.isSafeInteger(Number(id)) ||
      Number(id) <= 0
    ) {
      setError("Invalid employee ID.");
      return;
    }

    setSaving(true);

    try {
      const data = validation.data;

      const shouldDeactivate =
        initialStatus === "active" && data.status === "inactive";
      const shouldChangeRole = data.role !== initialRole;

    const payload: UpdateEmployeeInput = {
  name: data.name,
  email: data.email,
  phone: data.phone || undefined,
  employeeCode: data.employeeCode,
  jobTitle: data.jobTitle || undefined,
  departmentId: data.departmentId,
  joiningDate: data.joiningDate ?? "",
  status: shouldDeactivate ? "active" : data.status,
};
      await updateEmployee(Number(id), payload);

      if (shouldChangeRole) {
        const updatedRole = await changeEmployeeRole(
          Number(id),
          data.role
        );
        setInitialRole(updatedRole.role);
        setForm((previous) => ({
          ...previous,
          role: updatedRole.role,
        }));
      }

      if (shouldDeactivate) {
        await deactivateEmployee(Number(id));
      }

      navigate("/employees");
    } catch (err) {
      const apiMessage = axios.isAxiosError<{ message?: string }>(err)
        ? err.response?.data?.message
        : undefined;
      setError(
        apiMessage || "Unable to update employee. Please try again."
      );
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return <p className="p-6">Loading employee details...</p>;
  }

  if (error && !form.name && !form.email) {
    return (
      <div className="p-6">
        <p className="text-red-600">{error}</p>
        <button
          type="button"
          onClick={() => navigate("/employees")}
          className="mt-3 rounded-lg border px-4 py-2"
        >
          Back to employees
        </button>
      </div>
    );
  }

  const fields = [
    { name: "name", label: "Full name", required: true },
    { name: "email", label: "Email", required: true },
    { name: "phone", label: "Phone", required: false },
    {
      name: "employeeCode",
      label: "Employee code",
      required: true,
    },
    { name: "jobTitle", label: "Job title", required: false },
    {
      name: "joiningDate",
      label: "Joining date",
      required: false,
    },
  ] as const;

  return (
    <div className="mx-auto max-w-3xl p-6">
      <h1 className="mb-2 text-2xl font-bold">
        Edit Employee
      </h1>

      <p className="mb-6 text-sm text-gray-500">
        Update the employee's information below.
      </p>

      {error && (
        <p role="alert" className="mb-4 text-sm text-red-600">
          {error}
        </p>
      )}

      <form onSubmit={handleSubmit} className="space-y-5">
        <div className="grid gap-5 sm:grid-cols-2">
          {fields.map((field) => (
            <div key={field.name}>
              <label
                htmlFor={field.name}
                className="mb-1 block text-sm font-medium"
              >
                {field.label}
                {field.required && " *"}
              </label>

              <input
                id={field.name}
                name={field.name}
                type={
                  field.name === "joiningDate"
                    ? "date"
                    : "text"
                }
                value={form[field.name] ?? ""}
                onChange={handleChange}
                required={field.required}
                className="w-full rounded-lg border border-gray-300 px-3 py-2 focus:border-purple-500 focus:outline-none"
              />

              {fieldErrors[field.name] && (
                <p className="mt-1 text-sm text-red-600">
                  {fieldErrors[field.name]}
                </p>
              )}
            </div>
          ))}
          
<div>
  <label
    htmlFor="departmentId"
    className="mb-1 block text-sm font-medium"
  >
    Department
  </label>

  <select
    id="departmentId"
    name="departmentId"
    value={form.departmentId ?? ""}
    onChange={handleChange}
    disabled={departmentsLoading || !!departmentsError}
    className="w-full rounded-lg border border-gray-300 px-3 py-2 focus:border-purple-500 focus:outline-none disabled:bg-gray-100"
  >
    <option value="">
      {departmentsLoading
        ? "Loading departments..."
        : departmentsError
          ? "Departments unavailable"
          : "No department"}
    </option>

    {departments.map((department) => (
      <option key={department.id} value={department.id}>
        {department.name}
      </option>
    ))}
  </select>

  {departmentsError && (
    <p role="alert" className="mt-1 text-sm text-red-600">
      {departmentsError}
    </p>
  )}

  {fieldErrors.departmentId && (
    <p className="mt-1 text-sm text-red-600">
      {fieldErrors.departmentId}
    </p>
  )}
</div>


          <div>
            <label
              htmlFor="role"
              className="mb-1 block text-sm font-medium"
            >
              Role *
            </label>

            <div className="flex gap-2">
              <select
                id="role"
                name="role"
                value={form.role}
                onChange={handleChange}
                disabled={roleUpdating || saving}
                className="w-full rounded-lg border border-gray-300 px-3 py-2 focus:border-purple-500 focus:outline-none disabled:bg-gray-100"
              >
                <option value="employee">Employee</option>
                <option value="manager">Manager</option>
              </select>

              <button
                type="button"
                onClick={handleRoleChange}
                disabled={
                  roleUpdating || saving || form.role === initialRole
                }
                className="shrink-0 rounded-lg border border-purple-300 px-3 py-2 text-sm font-medium text-purple-700 hover:bg-purple-50 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {roleUpdating ? "Updating..." : "Update Role"}
              </button>
            </div>

            <p className="mt-1 text-xs text-gray-500">
              Current role:{" "}
              {initialRole === "manager" ? "Manager" : "Employee"}
            </p>

            {roleSuccess && (
              <p role="status" className="mt-1 text-sm text-green-600">
                {roleSuccess}
              </p>
            )}

            {roleError && (
              <p role="alert" className="mt-1 text-sm text-red-600">
                {roleError}
              </p>
            )}

            {fieldErrors.role && (
              <p className="mt-1 text-sm text-red-600">
                {fieldErrors.role}
              </p>
            )}
          </div>

          <div>
            <label
              htmlFor="status"
              className="mb-1 block text-sm font-medium"
            >
              Employee status *
            </label>

            <select
              id="status"
              name="status"
              value={form.status}
              onChange={handleChange}
              className="w-full rounded-lg border border-gray-300 px-3 py-2 focus:border-purple-500 focus:outline-none"
            >
              <option value="active">
                Active
              </option>
              <option value="inactive">
                Inactive
              </option>
            </select>

            {fieldErrors.status && (
              <p className="mt-1 text-sm text-red-600">
                {fieldErrors.status}
              </p>
            )}

            <p className="mt-1 text-xs text-gray-500">
              Inactive employees should not be allowed to access
              the application.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap gap-3">
          <button
            type="submit"
            disabled={saving || roleUpdating}
            className="rounded-lg bg-purple-600 px-5 py-2 text-white hover:bg-purple-700 disabled:opacity-60"
          >
            {saving ? "Saving..." : "Save Changes"}
          </button>

          <button
            type="button"
            onClick={() => navigate("/employees")}
            className="rounded-lg border border-gray-300 px-5 py-2"
          >
            Cancel
          </button>
        </div>
      </form>
    </div>
  );
}
