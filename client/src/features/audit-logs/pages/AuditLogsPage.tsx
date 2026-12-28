import { useEffect, useMemo, useState } from "react";
import { ScrollText, Clock, RotateCcw, Calendar, X, Eye } from "lucide-react";
import { getAuditLogs, getAuditLogUsers } from "../services/audit-log-api";
import {
  AUDIT_ACTIONS,
  type AuditAction,
  type AuditLog,
  type AuditLogPagination,
  type AuditLogUserOption,
} from "../audit-log-types";
import {
  ACTION_META,
  ENTITY_LABELS,
  formatActionMeta,
  formatTimestamp,
} from "../audit-log-formatters";
import AuditLogDetailsModal from "../components/AuditLogDetailsModal";

const PAGE_LIMIT = 10;

export default function AuditLogsPage() {
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>([]);
  const [pagination, setPagination] = useState<AuditLogPagination>({
    page: 1,
    limit: PAGE_LIMIT,
    total: 0,
    totalPages: 0,
  });
  const [currentPage, setCurrentPage] = useState(1);
  const [selectedUserId, setSelectedUserId] = useState<string>("");
  const [selectedAction, setSelectedAction] = useState<AuditAction | "">("");
  const [startDate, setStartDate] = useState<string>("");
  const [endDate, setEndDate] = useState<string>("");
  const [dateError, setDateError] = useState<string | null>(null);
  const [users, setUsers] = useState<AuditLogUserOption[]>([]);
  const [usersLoading, setUsersLoading] = useState(true);
  const [usersError, setUsersError] = useState<string | null>(null);
  const [reloadToken, setReloadToken] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedLog, setSelectedLog] = useState<AuditLog | null>(null);

  const usersById = useMemo(
    () => new Map(users.map((orgUser) => [orgUser.id, orgUser])),
    [users]
  );

  useEffect(() => {
    let cancelled = false;

    async function loadUsers() {
      setUsersLoading(true);
      setUsersError(null);

      try {
        const data = await getAuditLogUsers();
        if (!cancelled) {
          setUsers(data);
        }
      } catch {
        if (!cancelled) {
          setUsersError("Unable to load user filter options.");
        }
      } finally {
        if (!cancelled) {
          setUsersLoading(false);
        }
      }
    }

    void loadUsers();

    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (startDate && endDate && endDate < startDate) {
      return;
    }

    let cancelled = false;

    async function load() {
      setLoading(true);
      setError(null);

      try {
        const data = await getAuditLogs({
          page: currentPage,
          limit: PAGE_LIMIT,
          ...(selectedUserId ? { userId: Number(selectedUserId) } : {}),
          ...(selectedAction ? { action: selectedAction } : {}),
          ...(startDate ? { startDate } : {}),
          ...(endDate ? { endDate } : {}),
        });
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
  }, [
    currentPage,
    selectedUserId,
    selectedAction,
    startDate,
    endDate,
    reloadToken,
  ]);

  const hasDateFilter = Boolean(startDate || endDate);
  const hasActiveFilters = Boolean(
    selectedUserId || selectedAction || startDate || endDate
  );

  function handleUserFilterChange(value: string) {
    setSelectedUserId(value);
    setCurrentPage(1);
  }

  function handleActionFilterChange(value: string) {
    setSelectedAction(value as AuditAction | "");
    setCurrentPage(1);
  }

  function handleStartDateChange(value: string) {
    setStartDate(value);
    if (value && endDate && value > endDate) {
      setDateError("End date cannot be earlier than start date.");
      return;
    }
    setDateError(null);
    setCurrentPage(1);
  }

  function handleEndDateChange(value: string) {
    setEndDate(value);
    if (startDate && value && value < startDate) {
      setDateError("End date cannot be earlier than start date.");
      return;
    }
    setDateError(null);
    setCurrentPage(1);
  }

  function handleClearDates() {
    setStartDate("");
    setEndDate("");
    setDateError(null);
    setCurrentPage(1);
  }

  function handleResetFilters() {
    setSelectedUserId("");
    setSelectedAction("");
    setStartDate("");
    setEndDate("");
    setDateError(null);
    setCurrentPage(1);
  }

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      {/* Page heading */}
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Audit Logs</h1>
        <p className="mt-1 text-sm text-gray-500">
          Review security-relevant activity across users, projects, and tasks in your organization.
        </p>
      </div>

      {/* Filters */}
      <div className="space-y-3 rounded-xl border border-gray-200 bg-white p-4">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <label
              htmlFor="audit-user-filter"
              className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-gray-500"
            >
              User
            </label>
            <select
              id="audit-user-filter"
              value={selectedUserId}
              onChange={(e) => handleUserFilterChange(e.target.value)}
              disabled={usersLoading}
              className="w-full rounded-lg border border-gray-200 bg-white px-3 py-2.5 text-sm text-gray-700 focus:border-blue-500 focus:outline-none disabled:bg-gray-50 disabled:text-gray-400"
            >
              <option value="">
                {usersLoading ? "Loading users..." : "All Users"}
              </option>
              {users.map((orgUser) => (
                <option key={orgUser.id} value={orgUser.id}>
                  {orgUser.name}
                </option>
              ))}
            </select>
            {usersError && (
              <p className="mt-1 text-xs text-red-600">{usersError}</p>
            )}
          </div>

          <div>
            <label
              htmlFor="audit-action-filter"
              className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-gray-500"
            >
              Action
            </label>
            <select
              id="audit-action-filter"
              value={selectedAction}
              onChange={(e) => handleActionFilterChange(e.target.value)}
              className="w-full rounded-lg border border-gray-200 bg-white px-3 py-2.5 text-sm text-gray-700 focus:border-blue-500 focus:outline-none"
            >
              <option value="">All Actions</option>
              {AUDIT_ACTIONS.map((action) => (
                <option key={action} value={action}>
                  {ACTION_META[action].label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="audit-start-date"
              className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-gray-500"
            >
              Start Date
            </label>
            <input
              id="audit-start-date"
              type="date"
              value={startDate}
              max={endDate || undefined}
              onChange={(e) => handleStartDateChange(e.target.value)}
              className="w-full rounded-lg border border-gray-200 bg-white px-3 py-2.5 text-sm text-gray-700 focus:border-blue-500 focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="audit-end-date"
              className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-gray-500"
            >
              End Date
            </label>
            <input
              id="audit-end-date"
              type="date"
              value={endDate}
              min={startDate || undefined}
              onChange={(e) => handleEndDateChange(e.target.value)}
              className="w-full rounded-lg border border-gray-200 bg-white px-3 py-2.5 text-sm text-gray-700 focus:border-blue-500 focus:outline-none"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-gray-100 pt-3">
          <div className="text-xs text-gray-500">
            {dateError ? (
              <span role="alert" className="font-medium text-red-600">
                {dateError}
              </span>
            ) : hasDateFilter ? (
              <span className="inline-flex items-center gap-1.5 rounded-md bg-blue-50 px-2.5 py-1 font-medium text-blue-700">
                <Calendar size={13} />
                {startDate && endDate
                  ? `${startDate} to ${endDate}`
                  : startDate
                    ? `From ${startDate}`
                    : `Until ${endDate}`}
              </span>
            ) : (
              <span>Showing all dates</span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleClearDates}
              disabled={!hasDateFilter}
              className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-gray-200 bg-white px-3 py-2 text-xs font-medium text-gray-700 transition hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-40"
            >
              <X size={14} />
              Clear Dates
            </button>

            <button
              type="button"
              onClick={handleResetFilters}
              disabled={!hasActiveFilters}
              className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-gray-200 bg-white px-3 py-2 text-xs font-medium text-gray-700 transition hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-40"
            >
              <RotateCcw size={14} />
              Reset Filters
            </button>
          </div>
        </div>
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
              {hasActiveFilters
                ? "No audit logs match the selected filters."
                : "Activity records will appear here when changes occur in your organization."}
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
                  <th className="px-4 py-3 text-right">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {auditLogs.map((log) => {
                  const actionMeta = formatActionMeta(log.action);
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
                          <span className="text-gray-400">Deleted User</span>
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
                      <td className="whitespace-nowrap px-4 py-3.5 text-right">
                        <button
                          type="button"
                          onClick={() => setSelectedLog(log)}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-gray-200 bg-white px-3 py-1.5 text-xs font-medium text-gray-700 transition hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-blue-500"
                        >
                          <Eye size={13} />
                          View Details
                        </button>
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

      <AuditLogDetailsModal
        log={selectedLog}
        usersById={usersById}
        onClose={() => setSelectedLog(null)}
      />
    </div>
  );
}
