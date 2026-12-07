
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
import { randomUUID } from "node:crypto";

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
  lock_token: string | null;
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

  const claimedJobs: EmailJob[] = [];

for (const job of jobs) {
  const lockToken = randomUUID();

  const [result] = await connection.execute<ResultSetHeader>(
  `UPDATE email_jobs
   SET status = 'processing',
       attempts = attempts + 1,
       last_attempt_at = NOW(),
       locked_at = NOW(),
       lock_token = ?
   WHERE id = ?
     AND status = 'pending'`,
  [lockToken, job.id]
);

if (result.affectedRows === 0) {
  continue;
}

  claimedJobs.push({
    ...job,
    status: "processing",
    attempts: job.attempts + 1,
    lock_token: lockToken,
  } as EmailJob);
}

return claimedJobs;
}


export async function markEmailJobAsSent(
  connection: PoolConnection,
  jobId: number,
  resendEmailId: string,
  lockToken: string
): Promise<boolean> {
  const [result] = await connection.execute<ResultSetHeader>(
    `UPDATE email_jobs
     SET status = 'sent',
         resend_email_id = ?,
         sent_at = NOW(),
         last_error = NULL,
         locked_at = NULL,
         lock_token = NULL
     WHERE id = ?
       AND status = 'processing'
       AND lock_token = ?`,
    [resendEmailId, jobId, lockToken]
  );

  return result.affectedRows > 0;
}
export async function scheduleEmailJobRetry(
  connection: PoolConnection,
  jobId: number,
  attempts: number,
  errorMessage: string,
  lockToken: string
): Promise<boolean> {
  const retryDelays = [1, 5, 15, 60];

  if (attempts > retryDelays.length) {
    const [result] = await connection.execute<ResultSetHeader>(
      `UPDATE email_jobs
       SET status = 'failed',
           locked_at = NULL,
           lock_token = NULL,
           next_retry_at = NULL,
           last_error = ?
       WHERE id = ?
         AND status = 'processing'
         AND lock_token = ?`,
      [errorMessage, jobId, lockToken]
    );

    return result.affectedRows > 0;
  }

  const delayMinutes = retryDelays[attempts - 1];

  const [result] = await connection.execute<ResultSetHeader>(
    `UPDATE email_jobs
     SET status = 'pending',
         locked_at = NULL,
         lock_token = NULL,
         next_retry_at = DATE_ADD(NOW(), INTERVAL ? MINUTE),
         last_error = ?
     WHERE id = ?
       AND status = 'processing'
       AND lock_token = ?`,
    [delayMinutes, errorMessage, jobId, lockToken]
  );

  return result.affectedRows > 0;
}

export async function markEmailJobAsFailed(
  connection: PoolConnection,
  jobId: number,
  errorMessage: string,
  lockToken: string
): Promise<boolean> {
  const [result] = await connection.execute<ResultSetHeader>(
    `UPDATE email_jobs
     SET status = 'failed',
         locked_at = NULL,
         lock_token = NULL,
         next_retry_at = NULL,
         last_error = ?
     WHERE id = ?
       AND status = 'processing'
       AND lock_token = ?`,
    [errorMessage, jobId, lockToken]
  );

  return result.affectedRows > 0;
}



export async function recoverStuckEmailJobs(
  connection: PoolConnection
): Promise<number> {
  const [jobs] = await connection.query<RowDataPacket[]>(
    `SELECT id, lock_token
     FROM email_jobs
     WHERE status = 'processing'
       AND locked_at IS NOT NULL
       AND locked_at < DATE_SUB(NOW(), INTERVAL 10 MINUTE)
     ORDER BY locked_at ASC
     LIMIT 50
     FOR UPDATE SKIP LOCKED`
  );

  if (jobs.length === 0) {
    return 0;
  }

  const conditions = jobs
    .map(() => "(id = ? AND lock_token = ?)")
    .join(" OR ");

  const params = jobs.flatMap((job) => [
    job.id,
    job.lock_token,
  ]);

  const [result] = await connection.execute<ResultSetHeader>(
    `UPDATE email_jobs
     SET status = 'pending',
         locked_at = NULL,
         lock_token = NULL,
         next_retry_at = NOW(),
         last_error = 'Recovered after worker timeout'
     WHERE (${conditions})
       AND status = 'processing'
       AND locked_at < DATE_SUB(NOW(), INTERVAL 10 MINUTE)`,
    params
  );

  return result.affectedRows;
}

export async function refreshEmailJobLock(
  connection: PoolConnection,
  jobId: number,
  lockToken: string
): Promise<boolean> {
  const [result] = await connection.execute<ResultSetHeader>(
    `UPDATE email_jobs
     SET locked_at = NOW()
     WHERE id = ?
       AND status = 'processing'
       AND lock_token = ?`,
    [jobId, lockToken]
  );

  return result.affectedRows > 0;
}