
import type { ResultSetHeader, PoolConnection, RowDataPacket } from "mysql2/promise";

export interface CreateEmailJobInput {
  organizationId: number;
  userId: number;
  notificationId: number | null;
  idempotencyKey: string;
  type:
    | "task_assigned"
    | "task_reassigned"
    | "task_completed"
    | "project_invitation";
  toEmail: string;
  subject: string;
  htmlContent: string;
}

export async function createEmailJob(
  connection: PoolConnection,
  input: CreateEmailJobInput
): Promise<number> {
  const [result] = await connection.execute<ResultSetHeader>(
    `INSERT INTO email_jobs (
      organization_id,
      user_id,
      notification_id,
      idempotency_key,
      type,
      to_email,
      subject,
      html_content
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      input.organizationId,
      input.userId,
      input.notificationId,
      input.idempotencyKey,
      input.type,
      input.toEmail,
      input.subject,
      input.htmlContent,
    ]
  );

  return result.insertId;
}

export interface EmailJob extends RowDataPacket {
  id: number;
  organization_id: number;
  user_id: number;
  notification_id: number | null;
  idempotency_key: string;
  type: CreateEmailJobInput["type"];
  to_email: string;
  subject: string;
  html_content: string;
  status: string;
  attempts: number;
}

export async function claimPendingEmailJobs(
  connection: PoolConnection,
  limit: number
): Promise<EmailJob[]> {
  const [jobs] = await connection.query<EmailJob[]>(
    `SELECT *
     FROM email_jobs
     WHERE status = 'pending'
       AND scheduled_at <= NOW()
       AND (
         next_retry_at IS NULL
         OR next_retry_at <= NOW()
       )
     ORDER BY scheduled_at ASC, id ASC
     LIMIT ?
     FOR UPDATE SKIP LOCKED`,
    [limit]
  );

  if (jobs.length === 0) {
    return [];
  }

  const ids = jobs.map((job) => job.id);
  const placeholders = ids.map(() => "?").join(", ");

  await connection.execute(
    `UPDATE email_jobs
SET status = 'processing',
    attempts = attempts + 1,
    last_attempt_at = NOW(),
    locked_at = NOW()
WHERE id IN (${placeholders})`,
    ids
  );

  return jobs.map((job) => ({
    ...job,
    status: "processing",
    attempts: job.attempts + 1,
  }));
}


export async function markEmailJobAsSent(
  connection: PoolConnection,
  jobId: number,
  resendEmailId: string
): Promise<void> {
  await connection.execute(
    `UPDATE email_jobs
     SET status = 'sent',
         resend_email_id = ?,
         sent_at = NOW(),
         last_error = NULL,
         locked_at = NULL
     WHERE id = ?
       AND status = 'processing'`,
    [resendEmailId, jobId]
  );
}

export async function scheduleEmailJobRetry(
  connection: PoolConnection,
  jobId: number,
  attempts: number,
  errorMessage: string
): Promise<void> {
  const retryDelays = [1, 5, 15, 60];

  if (attempts > retryDelays.length) {
    await connection.execute(
      `UPDATE email_jobs
       SET status = 'failed',
           locked_at = NULL,
           next_retry_at = NULL,
           last_error = ?
       WHERE id = ?
         AND status = 'processing'`,
      [errorMessage, jobId]
    );

    return;
  }

  const delayMinutes = retryDelays[attempts - 1];

  await connection.execute(
    `UPDATE email_jobs
     SET status = 'pending',
         locked_at = NULL,
         next_retry_at = DATE_ADD(NOW(), INTERVAL ? MINUTE),
         last_error = ?
     WHERE id = ?
       AND status = 'processing'`,
    [delayMinutes, errorMessage, jobId]
  );
}

export async function markEmailJobAsFailed(
  connection: PoolConnection,
  jobId: number,
  errorMessage: string
): Promise<void> {
  await connection.execute(
    `UPDATE email_jobs
     SET status = 'failed',
         locked_at = NULL,
         next_retry_at = NULL,
         last_error = ?
     WHERE id = ?
       AND status = 'processing'`,
    [errorMessage, jobId]
  );
}

export async function recoverStuckEmailJobs(
  connection: PoolConnection
): Promise<number> {
  const [result] = await connection.execute<ResultSetHeader>(
    `UPDATE email_jobs
     SET status = 'pending',
         locked_at = NULL,
         next_retry_at = NOW(),
         last_error = 'Recovered after worker timeout'
     WHERE status = 'processing'
       AND locked_at < DATE_SUB(NOW(), INTERVAL 10 MINUTE)`
  );

  return result.affectedRows;
}

export async function refreshEmailJobLock(
  connection: PoolConnection,
  jobId: number
): Promise<void> {
  await connection.execute(
    `UPDATE email_jobs
     SET locked_at = NOW()
     WHERE id = ?
       AND status = 'processing'`,
    [jobId]
  );
}
