import "dotenv/config";
import { randomUUID } from "node:crypto";
import { db } from "../../config/database.js";
import { queueEmailService } from "./email.service.js";

async function testEmailQueue() {
  const connection = await db.getConnection();

  try {
    await connection.beginTransaction();

    const [users] = await connection.execute<any[]>(
      `SELECT
         u.id AS user_id,
         u.organization_id,
         u.email
       FROM users u
       WHERE u.email = ?
       LIMIT 1`,
      ["lathadevi0007@gmail.com"]
    );

    if (users.length === 0) {
      throw new Error("Test user not found.");
    }

    const user = users[0];

    const jobId = await queueEmailService(connection, {
      organizationId: user.organization_id,
      userId: user.user_id,
      notificationId: null,
      idempotencyKey: randomUUID(),
      type: "task_assigned",
      toEmail: user.email,
      subject: "Teammatrix - Email Queue Test",
      htmlContent: `
        <h2>Email Queue Test Successful</h2>
        <p>This email was sent through the Teammatrix email worker.</p>
      `,
    });

    await connection.commit();

    console.log("Test email job created:", jobId);
  } catch (error) {
    await connection.rollback();
    console.error("Test failed:", error);
  } finally {
    connection.release();
    await db.end();
  }
}

testEmailQueue();