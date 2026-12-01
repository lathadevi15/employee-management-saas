
import type { PoolConnection } from "mysql2/promise";
import { db } from "../../config/database.js";
import {
  createEmailJob,
  markEmailJobAsSent,
  scheduleEmailJobRetry,
  markEmailJobAsFailed,
  refreshEmailJobLock,
  type CreateEmailJobInput,
  type EmailJob,
} from "./email.repository.js";
import { resend, RESEND_FROM_EMAIL } from "../../config/resend.js";

function startEmailJobHeartbeat(
  jobId: number,
  lockToken: string
) {
  let heartbeatRunning = false;
  let lockLost = false;

  const interval = setInterval(async () => {
    if (heartbeatRunning || lockLost) {
      return;
    }

    heartbeatRunning = true;

    let connection;

    try {
      connection = await db.getConnection();

      const refreshed = await refreshEmailJobLock(
        connection,
        jobId,
        lockToken
      );

      if (!refreshed) {
        lockLost = true;
        console.error(`Lock lost for email job ${jobId}`);
      }
    } catch (error) {
      console.error(
        `Failed to refresh lock for email job ${jobId}:`,
        error
      );
    } finally {
      connection?.release();
      heartbeatRunning = false;
    }
  }, 3 * 60 * 1000);

  return {
    stop: () => clearInterval(interval),
    hasLostLock: () => lockLost,
  };
}
export async function queueEmailService(
  connection: PoolConnection,
  input: CreateEmailJobInput
): Promise<number> {
  return createEmailJob(connection, input);
}


export async function sendEmailJobService(
  job: EmailJob
): Promise<string> {
  const { data, error } = await resend.emails.send(
    {
      from: RESEND_FROM_EMAIL,
      to: job.to_email,
      subject: job.subject,
      html: job.html_content,
    },
    {
      idempotencyKey: job.idempotency_key,
    }
  );

 if (error) {
  throw new EmailDeliveryError(
  error.message,
  error.statusCode ?? undefined
);
}

  if (!data?.id) {
    throw new Error("Resend did not return an email ID.");
  }

  return data.id;
}


export class EmailDeliveryError extends Error {
  constructor(
    message: string,
    public statusCode?: number
  ) {
    super(message);
    this.name = "EmailDeliveryError";
  }
}


export function isRetryableEmailError(error: unknown): boolean {
  // Network errors and unexpected errors without an HTTP status
  // are treated as temporary failures.
  if (!(error instanceof EmailDeliveryError)) {
    return true;
  }

  const statusCode = error.statusCode;

  if (statusCode === undefined) {
    return true;
  }

  // Request timeout, rate limit, and server-side errors
  // are considered temporary.
  return (
    statusCode === 408 ||
    statusCode === 429 ||
    statusCode >= 500
  );
}




export async function processEmailJobService(
  job: EmailJob
): Promise<void> {
  let resendEmailId: string;

  // Start heartbeat while this job is being sent.
if (!job.lock_token) {
  throw new Error(`Email job ${job.id} has no ownership token.`);
}

const heartbeat = startEmailJobHeartbeat(
  job.id,
  job.lock_token
);
  try {
    try {
      resendEmailId = await sendEmailJobService(job);
      if (heartbeat.hasLostLock()) {
  console.error(
    `Email job ${job.id} was sent, but this worker lost ownership.`
  );
  return;
}
    } catch (error) {
      const errorMessage =
        error instanceof Error ? error.message : String(error);

      const connection = await db.getConnection();

      try {
        if (isRetryableEmailError(error)) {
        const updated = await scheduleEmailJobRetry(
  connection,
  job.id,
  job.attempts,
  errorMessage,
  job.lock_token!
);

if (!updated) {
  console.error(
    `Email job ${job.id} retry was not scheduled because ownership was lost.`
  );
}
        } else {
          const updated = await markEmailJobAsFailed(
  connection,
  job.id,
  errorMessage,
  job.lock_token!
);

if (!updated) {
  console.error(
    `Email job ${job.id} was not marked as failed because ownership was lost.`
  );
}
          
        }
      } finally {
        connection.release();
      }

      return;
    }
  } finally {
  // Stop heartbeat when the sending attempt finishes.
  heartbeat.stop();
}

  // Email was accepted by Resend.
  const connection = await db.getConnection();

  try {
   const updated = await markEmailJobAsSent(
  connection,
  job.id,
  resendEmailId,
  job.lock_token!
);

if (!updated) {
  console.error(
    `Email job ${job.id} was not marked as sent because ownership was lost.`
  );
}
  } finally {
    connection.release();
  }
}
