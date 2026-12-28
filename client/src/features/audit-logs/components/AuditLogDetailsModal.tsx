import { useEffect, useRef } from "react";
import { X, Clock, User, FileText } from "lucide-react";
import type { AuditLog, AuditLogUserOption } from "../audit-log-types";
import {
  ENTITY_LABELS,
  extractAuditChanges,
  formatActionMeta,
  formatFieldLabel,
  formatFieldValue,
  formatTimestamp,
} from "../audit-log-formatters";

interface AuditLogDetailsModalProps {
  log: AuditLog | null;
  usersById: Map<number, AuditLogUserOption>;
  onClose: () => void;
}

export default function AuditLogDetailsModal({
  log,
  usersById,
  onClose,
}: AuditLogDetailsModalProps) {
  const closeButtonRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (!log) return;

    const previouslyFocused =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    closeButtonRef.current?.focus();

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        onClose();
      }
    };

    window.addEventListener("keydown", handleKeyDown);

    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      document.body.style.overflow = previousOverflow;
      previouslyFocused?.focus();
    };
  }, [log, onClose]);

  if (!log) return null;

  const actionMeta = formatActionMeta(log.action);
  const entityLabel = ENTITY_LABELS[log.entity_type] ?? log.entity_type;
  const changes = extractAuditChanges(log.metadata);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-gray-900/50 p-4"
      onClick={onClose}
      role="presentation"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="audit-log-details-title"
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-xl border border-gray-200 bg-white shadow-xl"
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-4 border-b border-gray-200 px-6 py-4">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={`inline-flex rounded-full px-2.5 py-1 text-xs font-medium ${actionMeta.badgeClass}`}
              >
                {actionMeta.label}
              </span>
              <span className="text-xs font-medium text-gray-400">
                Record #{log.id}
              </span>
            </div>
            <h2
              id="audit-log-details-title"
              className="text-lg font-semibold text-gray-900"
            >
              Activity Details
            </h2>
          </div>

          <button
            ref={closeButtonRef}
            type="button"
            onClick={onClose}
            aria-label="Close activity details"
            className="rounded-lg p-2 text-gray-400 transition hover:bg-gray-100 hover:text-gray-600 focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            <X size={18} />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 space-y-6 overflow-y-auto px-6 py-5">
          {/* General Information */}
          <section className="space-y-3">
            <h3 className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-gray-500">
              <FileText size={14} />
              General Information
            </h3>

            <div className="grid gap-4 rounded-lg border border-gray-200 bg-gray-50/60 p-4 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <p className="text-xs font-medium text-gray-500">Description</p>
                <p className="mt-1 text-sm font-medium text-gray-900">
                  {log.description || "No description available"}
                </p>
              </div>

              <div>
                <p className="text-xs font-medium text-gray-500">Action</p>
                <p className="mt-1 text-sm text-gray-800">{actionMeta.label}</p>
              </div>

              <div>
                <p className="text-xs font-medium text-gray-500">
                  Affected Entity
                </p>
                <p className="mt-1 text-sm text-gray-800">
                  {entityLabel} #{log.entity_id}
                </p>
              </div>

              <div>
                <p className="text-xs font-medium text-gray-500">
                  Audit Record ID
                </p>
                <p className="mt-1 text-sm text-gray-800">#{log.id}</p>
              </div>

              <div>
                <p className="text-xs font-medium text-gray-500">Timestamp</p>
                <p className="mt-1 inline-flex items-center gap-1.5 text-sm text-gray-800">
                  <Clock size={14} className="text-gray-400" />
                  {formatTimestamp(log.created_at)}
                </p>
              </div>
            </div>
          </section>

          {/* Actor Information */}
          <section className="space-y-3">
            <h3 className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-gray-500">
              <User size={14} />
              Actor Information
            </h3>

            <div className="grid gap-4 rounded-lg border border-gray-200 bg-gray-50/60 p-4 sm:grid-cols-2">
              <div>
                <p className="text-xs font-medium text-gray-500">Actor Name</p>
                <p className="mt-1 text-sm font-medium text-gray-900">
                  {log.actor_name || "Deleted User"}
                </p>
              </div>

              <div>
                <p className="text-xs font-medium text-gray-500">Actor Email</p>
                <p className="mt-1 text-sm text-gray-700">
                  {log.actor_email || "Not set"}
                </p>
              </div>
            </div>
          </section>

          {/* Changed Fields */}
          <section className="space-y-3">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-gray-500">
              Changed Fields
            </h3>

            {changes.length === 0 ? (
              <div className="rounded-lg border border-dashed border-gray-200 bg-gray-50 p-6 text-center text-sm text-gray-500">
                No detailed field changes recorded for this activity.
              </div>
            ) : (
              <div className="overflow-x-auto rounded-lg border border-gray-200">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-gray-200 bg-gray-50 text-xs font-semibold uppercase tracking-wider text-gray-500">
                    <tr>
                      <th className="px-4 py-2.5">Field</th>
                      <th className="px-4 py-2.5">Previous Value</th>
                      <th className="px-4 py-2.5">New Value</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100 bg-white">
                    {changes.map((entry) => {
                      const formattedOld = formatFieldValue(
                        entry.field,
                        entry.old,
                        usersById
                      );
                      const formattedNew = formatFieldValue(
                        entry.field,
                        entry.new,
                        usersById
                      );
                      const oldIsUnset = formattedOld === "Not set";
                      const newIsUnset = formattedNew === "Not set";

                      return (
                        <tr key={entry.field}>
                          <td className="whitespace-nowrap px-4 py-3 font-medium text-gray-900">
                            {formatFieldLabel(entry.field, log.entity_type)}
                          </td>
                          <td className="px-4 py-3">
                            <span
                              className={`inline-block rounded-md px-2 py-0.5 text-xs ${
                                oldIsUnset
                                  ? "bg-gray-100 text-gray-500"
                                  : "bg-red-50 text-red-700"
                              }`}
                            >
                              {formattedOld}
                            </span>
                          </td>
                          <td className="px-4 py-3">
                            <span
                              className={`inline-block rounded-md px-2 py-0.5 text-xs font-medium ${
                                newIsUnset
                                  ? "bg-gray-100 text-gray-500"
                                  : "bg-green-50 text-green-700"
                              }`}
                            >
                              {formattedNew}
                            </span>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>

        {/* Footer */}
        <div className="flex justify-end border-t border-gray-200 bg-gray-50 px-6 py-3">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-gray-200 bg-white px-4 py-2 text-sm font-medium text-gray-700 transition hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
