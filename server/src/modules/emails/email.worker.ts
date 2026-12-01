import { db } from "../../config/database.js";
import {
  claimPendingEmailJobs,
  recoverStuckEmailJobs,
} from "./email.repository.js";
import { processEmailJobService } from "./email.service.js";


const BATCH_SIZE = 5;
const POLLING_INTERVAL = 5000; // 5 seconds


export async function processEmailBatch(): Promise<void> {
  const connection = await db.getConnection();

  let jobs;

  try {
    await connection.beginTransaction();

    jobs = await claimPendingEmailJobs(connection, BATCH_SIZE);

    await connection.commit();
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }

  if (jobs.length === 0) {
    return;
  }

  console.log(`Processing ${jobs.length} email job(s)`);

  for (const job of jobs) {
    try {
      await processEmailJobService(job);
    } catch (error) {
      console.error(
        `Unexpected error processing email job ${job.id}:`,
        error
      );
    }
  }
}

export async function recoverEmailJobs(): Promise<void> {
  const connection = await db.getConnection();

  try {
    await connection.beginTransaction();

    const recoveredCount = await recoverStuckEmailJobs(connection);

    await connection.commit();

    if (recoveredCount > 0) {
      console.log(
        `Recovered ${recoveredCount} stuck email job(s)`
      );
    }
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
}

let workerRunning = false;
let isProcessing = false;
let workerInterval: ReturnType<typeof setInterval> | null = null;

export function startEmailWorker(): void {
  if (workerRunning) {
    return;
  }

  workerRunning = true;

  console.log("Teammatrix email worker started");

  workerInterval = setInterval(async () => {
  if (isProcessing) {
    return;
  }

  isProcessing = true;

  try {
    await recoverEmailJobs();
    await processEmailBatch();
  } catch (error) {
    console.error("Email worker cycle failed:", error);
  } finally {
    isProcessing = false;
  }
}, POLLING_INTERVAL);
}

export async function stopEmailWorker(): Promise<void> {
  if (workerInterval) {
    clearInterval(workerInterval);
    workerInterval = null;
  }

  workerRunning = false;

  // Wait for the current batch to finish.
  while (isProcessing) {
    await new Promise((resolve) => setTimeout(resolve, 100));
  }

  console.log("Teammatrix email worker stopped");
}