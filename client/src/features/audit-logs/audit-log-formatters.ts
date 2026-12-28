import type {
  AuditAction,
  AuditEntityType,
  AuditFieldChange,
  AuditLogUserOption,
  AuditMetadata,
} from "./audit-log-types";

export const ACTION_META: Record<
  AuditAction,
  { label: string; badgeClass: string }
> = {
  "user.created": {
    label: "User Created",
    badgeClass: "bg-green-100 text-green-700",
  },
  "user.updated": {
    label: "User Updated",
    badgeClass: "bg-blue-100 text-blue-700",
  },
  "user.deactivated": {
    label: "User Deactivated",
    badgeClass: "bg-red-100 text-red-700",
  },
  "user.role_changed": {
    label: "Role Changed",
    badgeClass: "bg-purple-100 text-purple-700",
  },
  "project.created": {
    label: "Project Created",
    badgeClass: "bg-emerald-100 text-emerald-700",
  },
  "project.updated": {
    label: "Project Updated",
    badgeClass: "bg-sky-100 text-sky-700",
  },
  "project.member_added": {
    label: "Member Added",
    badgeClass: "bg-indigo-100 text-indigo-700",
  },
  "task.created": {
    label: "Task Created",
    badgeClass: "bg-amber-100 text-amber-800",
  },
  "task.status_changed": {
    label: "Task Status Changed",
    badgeClass: "bg-cyan-100 text-cyan-800",
  },
};

export const ENTITY_LABELS: Record<AuditEntityType, string> = {
  user: "User",
  project: "Project",
  task: "Task",
};

const FIELD_LABELS: Record<string, string> = {
  name: "Name",
  title: "Task Title",
  email: "Email",
  phone: "Phone",
  role: "Role",
  employeeCode: "Employee Code",
  jobTitle: "Job Title",
  departmentId: "Department",
  joiningDate: "Joining Date",
  status: "Status",
  description: "Description",
  clientName: "Client Name",
  startDate: "Start Date",
  deadline: "Deadline",
  dueDate: "Due Date",
  priority: "Priority",
  budget: "Budget",
  managerId: "Project Manager",
  memberId: "Member",
  memberName: "Member Name",
  projectId: "Project",
  assignedTo: "Assigned To",
};

const VALUE_LABELS: Record<string, string> = {
  to_do: "To Do",
  in_progress: "In Progress",
  in_review: "In Review",
  blocked: "Blocked",
  completed: "Completed",
  planning: "Planning",
  active: "Active",
  inactive: "Inactive",
  on_hold: "On Hold",
  cancelled: "Cancelled",
  low: "Low",
  medium: "Medium",
  high: "High",
  critical: "Critical",
  organization_admin: "Organization Admin",
  super_admin: "Super Admin",
  manager: "Manager",
  employee: "Employee",
};

const USER_REFERENCE_FIELDS = new Set([
  "managerId",
  "memberId",
  "assignedTo",
]);

export function formatTimestamp(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return value;
  }
  return date.toLocaleString();
}

export function formatActionMeta(action: string): {
  label: string;
  badgeClass: string;
} {
  if (action in ACTION_META) {
    return ACTION_META[action as AuditAction];
  }
  return {
    label: formatFieldLabel(action),
    badgeClass: "bg-gray-100 text-gray-700",
  };
}

export function formatFieldLabel(
  field: string,
  entityType?: AuditEntityType
): string {
  if (field === "name" && entityType === "project") {
    return "Project Name";
  }
  if (field === "name" && entityType === "user") {
    return "Full Name";
  }
  if (field in FIELD_LABELS) {
    return FIELD_LABELS[field];
  }

  return field
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .replace(/[_.-]+/g, " ")
    .replace(/\b\w/g, (ch) => ch.toUpperCase())
    .trim();
}

export function formatFieldValue(
  field: string,
  value: unknown,
  usersById?: Map<number, AuditLogUserOption>
): string {
  if (value === null || value === undefined || value === "") {
    return "Not set";
  }

  if (typeof value === "boolean") {
    return value ? "Yes" : "No";
  }

  if (typeof value === "number") {
    if (field === "budget") {
      return `₹${value.toLocaleString()}`;
    }
    if (USER_REFERENCE_FIELDS.has(field)) {
      const matchedUser = usersById?.get(value);
      return matchedUser ? `${matchedUser.name} (#${value})` : `User #${value}`;
    }
    if (field === "projectId") {
      return `Project #${value}`;
    }
    if (field === "departmentId") {
      return `Department #${value}`;
    }
    return String(value);
  }

  if (typeof value === "string") {
    if (value in VALUE_LABELS) {
      return VALUE_LABELS[value];
    }
    return value;
  }

  if (Array.isArray(value)) {
    if (value.length === 0) return "None";
    return value.map((item) => formatFieldValue(field, item, usersById)).join(", ");
  }

  return "Structured value";
}

export interface NormalizedChangeEntry {
  field: string;
  old: unknown;
  new: unknown;
}

export function extractAuditChanges(
  metadata: AuditMetadata | null | undefined
): NormalizedChangeEntry[] {
  if (!metadata || typeof metadata !== "object" || Array.isArray(metadata)) {
    return [];
  }

  const rawChanges = metadata.changes;
  if (
    !rawChanges ||
    typeof rawChanges !== "object" ||
    Array.isArray(rawChanges)
  ) {
    return [];
  }

  const entries: NormalizedChangeEntry[] = [];

  for (const [field, change] of Object.entries(rawChanges)) {
    if (change && typeof change === "object" && !Array.isArray(change)) {
      const typedChange = change as Partial<AuditFieldChange>;
      entries.push({
        field,
        old: "old" in typedChange ? typedChange.old : null,
        new: "new" in typedChange ? typedChange.new : null,
      });
    }
  }

  return entries;
}
