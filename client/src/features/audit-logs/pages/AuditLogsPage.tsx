import { useEffect, useState } from "react";
import { ScrollText, Clock } from "lucide-react";
import { getAuditLogs } from "../services/audit-log-api";
import type {
  AuditAction,
  AuditEntityType,
  AuditLog,
  AuditLogPagination,
} from "../audit-log-types";

const PAGE_LIMIT = 10;

const ACTION_META: Record<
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

const ENTITY_LABELS: Record<AuditEntityType, string> = {
  user: "User",
  project: "Project",
  task: "Task",
};

function formatTimestamp(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return value;
  }
  return date.toLocaleString();
}

export default function AuditLogsPage() {
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>([]);
  const [pagination, setPagination] = useState<AuditLogPagination>({
    page: 1,
    limit: PAGE_LIMIT,
    total: 0,
    totalPages: 0,
  });
  const [currentPage, setCurrentPage] = useState(1);
  const [reloadToken, setReloadToken] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    async function load() {
      setLoading(true);
      setError(null);

      try {
        const data = await getAuditLogs(currentPage, PAGE_LIMIT);
        if (!cancelled) {
          setAuditLogs(data.auditLogs);
          setPagination(data.pagination);
        }
      } catch {
        if (!cancelled) {
          setError("Unable to load audit logs. Please try again.");
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    void load();

    return () => {
      cancelled = true;
    };
  }, [currentPage, reloadToken]);

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      {/* Page heading */}
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Audit Logs</h1>
        <p className="mt-1 text-sm text-gray-500">
          Review security-relevant activity across users, projects, and tasks in your organization.
        </p>
      </div>

      {/* Error state */}
      {error && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700"
        >
          <span>{error}</span>
          <button
            type="button"
            onClick={() => setReloadToken((prev) => prev + 1)}
            className="rounded-lg border border-red-300 bg-white px-3 py-1.5 text-xs font-medium text-red-700 transition hover:bg-red-50"
          >
            Retry
          </button>
        </div>
      )}

      {/* Activity table */}
      <div className="overflow-hidden rounded-xl border border-gray-200 bg-white">
        {loading ? (
          <div className="p-12 text-center text-sm text-gray-500">
            Loading audit logs...
          </div>
        ) : auditLogs.length === 0 ? (
          <div className="flex flex-col items-center gap-3 p-12 text-center">
            <div className="flex h-14 w-14 items-center justify-center rounded-full bg-gray-100 text-gray-400">
              <ScrollText size={26} />
            </div>
            <h2 className="font-semibold text-gray-800">No audit logs found</h2>
            <p className="text-sm text-gray-500">
              Activity records will appear here when changes occur in your organization.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-gray-200 bg-gray-50 text-xs font-semibold uppercase tracking-wider text-gray-500">
                <tr>
                  <th className="px-4 py-3">Action</th>
                  <th className="px-4 py-3">Description</th>
                  <th className="px-4 py-3">Actor</th>
                  <th className="px-4 py-3">Affected Entity</th>
                  <th className="px-4 py-3">Timestamp</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {auditLogs.map((log) => {
                  const actionMeta = ACTION_META[log.action] ?? {
                    label: log.action,
                    badgeClass: "bg-gray-100 text-gray-700",
                  };
                  const entityLabel =
                    ENTITY_LABELS[log.entity_type] ?? log.entity_type;

                  return (
                    <tr key={log.id} className="hover:bg-gray-50/70">
                      <td className="whitespace-nowrap px-4 py-3.5">
                        <span
                          className={`inline-flex rounded-full px-2.5 py-1 text-xs font-medium ${actionMeta.badgeClass}`}
                        >
                          {actionMeta.label}
                        </span>
                      </td>
                      <td className="px-4 py-3.5 text-gray-800">
                        {log.description}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5">
                        {log.actor_name ? (
                          <div>
                            <p className="font-medium text-gray-900">
                              {log.actor_name}
                            </p>
                            {log.actor_email && (
                              <p className="text-xs text-gray-500">
                                {log.actor_email}
                              </p>
                            )}
                          </div>
                        ) : (
                          <span className="text-gray-400">
                            {log.actor_id === null ? "System" : "Deleted user"}
                          </span>
                        )}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5 text-gray-600">
                        <span className="inline-flex rounded-md bg-gray-100 px-2 py-0.5 text-xs font-medium text-gray-700">
                          {entityLabel} #{log.entity_id}
                        </span>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5 text-xs text-gray-500">
                        <span className="inline-flex items-center gap-1.5">
                          <Clock size={13} />
                          {formatTimestamp(log.created_at)}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Pagination */}
      {pagination.totalPages > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-4">
          <p className="text-sm text-gray-500">
            Showing {(pagination.page - 1) * pagination.limit + 1} –{" "}
            {Math.min(pagination.page * pagination.limit, pagination.total)} of{" "}
            {pagination.total} audit logs
          </p>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setCurrentPage((prev) => Math.max(1, prev - 1))}
              disabled={pagination.page <= 1 || loading}
              className="rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm font-medium text-gray-700 transition hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-40"
            >
              Previous
            </button>

            <span className="text-sm text-gray-600">
              Page {pagination.page} of {pagination.totalPages}
            </span>

            <button
              type="button"
              onClick={() =>
                setCurrentPage((prev) =>
                  Math.min(pagination.totalPages, prev + 1)
                )
              }
              disabled={pagination.page >= pagination.totalPages || loading}
              className="rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm font-medium text-gray-700 transition hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-40"
            >
              Next
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
