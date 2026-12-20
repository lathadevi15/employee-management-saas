
import { db } from "../../config/database.js";
import { createProjectSchema, addProjectMembersSchema, updateProjectSchema  } from "./project.schema.js";
import {
  addProjectMember,
  createProject,
  findProjectById,
  findProjectsByOrganization ,findProjectMembers,
  findAvailableProjectMembers, addProjectMembers, removeProjectMember, findProjectsByEmployee,
  updateProject ,deleteProject,
  type ProjectRow,
} from "./project.repository.js";
import { PoolConnection, RowDataPacket } from "mysql2/promise";
import { createNotificationService } from "../notifications/notification.service.js";
import { createAuditLogService } from "../audit-logs/audit-log.service.js";
import type { AuditFieldChange } from "../audit-logs/audit-log.types.js";
import { randomUUID } from "node:crypto";
import { queueEmailService } from "../emails/email.service.js";
import { projectInvitationTemplate } from "../emails/email.templates.js";
import type { ProjectInvitationEmailData } from "../emails/email.types.js";

const CLIENT_URL: string = process.env.CLIENT_URL || (() => {
  throw new Error("CLIENT_URL is missing from environment variables");
})();

const LOGO_URL = process.env.TEAMMATRIX_LOGO_URL || "";

interface ProjectActor {
  userId: number;
  organizationId: number;
  roleId: number;
}

// Matches your existing roles table:
// 2 = organization_admin, 3 = manager.
const ORGANIZATION_ADMIN_ROLE_ID = 2;
const MANAGER_ROLE_ID = 3;

async function sendManagerProjectInvitation(
  connection: PoolConnection,
  actor: ProjectActor,
  projectId: number,
  projectName: string,
  managerId: number
): Promise<void> {
  if (managerId === actor.userId) {
    return;
  }

  await createNotificationService(connection, {
    organizationId: actor.organizationId,
    userId: managerId,
    actorId: actor.userId,
    type: "project_invitation",
    title: "Added to a project",
    message: `You have been added to the project "${projectName}".`,
    entityType: "project",
    entityId: projectId,
  });

  const [emailDetails] = await connection.execute<RowDataPacket[]>(
    `SELECT
        recipient.id AS recipientId,
        recipient.name AS recipientName,
        recipient.email AS recipientEmail,
        organization.name AS organizationName,
        project.name AS projectName,
        actor.name AS invitedBy
     FROM users AS recipient
     INNER JOIN roles AS role
        ON role.id = recipient.role_id
     INNER JOIN organizations AS organization
        ON organization.id = recipient.organization_id
     INNER JOIN projects AS project
        ON project.id = ?
        AND project.organization_id = recipient.organization_id
     INNER JOIN users AS actor
        ON actor.id = ?
        AND actor.organization_id = recipient.organization_id
     WHERE recipient.id = ?
        AND recipient.organization_id = ?
        AND recipient.status = 'active'
        AND role.name = 'manager'
     LIMIT 1`,
    [projectId, actor.userId, managerId, actor.organizationId]
  );

  if (emailDetails.length === 0 || !emailDetails[0].recipientEmail) {
    throw new Error("EMAIL_RECIPIENT_DETAILS_NOT_FOUND");
  }

  const recipient = emailDetails[0];

  const emailData: ProjectInvitationEmailData = {
    organizationName: recipient.organizationName,
    recipientName: recipient.recipientName,
    appUrl: CLIENT_URL,
    logoUrl: LOGO_URL,
    projectName: recipient.projectName,
    invitedBy: recipient.invitedBy,
    projectUrl: `${CLIENT_URL}/projects/${projectId}`,
  };

  const htmlContent = projectInvitationTemplate(emailData);

  await queueEmailService(connection, {
    organizationId: actor.organizationId,
    userId: recipient.recipientId,
    notificationId: null,
    idempotencyKey: randomUUID(),
    type: "project_invitation",
    toEmail: recipient.recipientEmail,
    subject: `You've been added to a project: ${recipient.projectName}`,
    htmlContent,
  });
}

export async function createProjectService(
  actor: ProjectActor,
  input: unknown
) {
  const validation = createProjectSchema.safeParse(input);

  if (!validation.success) {
    throw new Error("VALIDATION_ERROR");
  }

  const data = validation.data;

  // Determine the manager according to the caller's role.
  let managerId: number;

  if (actor.roleId === ORGANIZATION_ADMIN_ROLE_ID) {
    if (!data.managerId) {
      throw new Error("MANAGER_REQUIRED");
    }

    managerId = data.managerId;
  } else if (actor.roleId === MANAGER_ROLE_ID) {
    managerId = actor.userId;
  } else {
    throw new Error("FORBIDDEN");
  }

  const connection = await db.getConnection();

  try {
    await connection.beginTransaction();

    // Verify that the manager belongs to this organization,
    // has the manager role, and is active.
    const [managerRows] = await connection.execute<
      (import("mysql2/promise").RowDataPacket & {
        id: number;
      })[]
    >(
      `SELECT u.id
       FROM users u
       INNER JOIN roles r ON r.id = u.role_id
       WHERE u.id = ?
         AND u.organization_id = ?
         AND r.name = 'manager'
         AND u.status = 'active'
       LIMIT 1
       FOR UPDATE`,
      [managerId, actor.organizationId]
    );

    if (managerRows.length === 0) {
      throw new Error("INVALID_PROJECT_MANAGER");
    }

    const projectId = await createProject(connection, {
      organizationId: actor.organizationId,
      name: data.name,
      description: data.description ?? null,
      clientName: data.clientName ?? null,
      startDate: data.startDate ?? null,
      deadline: data.deadline ?? null,
      status: data.status,
      priority: data.priority,
      budget: data.budget ?? null,
      managerId,
      createdBy: actor.userId,
    });

    // Automatically make the assigned manager a project member.
    await addProjectMember(connection, projectId, managerId);

    const project = await findProjectById(
      connection,
      actor.organizationId,
      projectId
    );

    if (!project) {
      throw new Error("PROJECT_CREATION_FAILED");
    }

    // Notify and email the assigned manager when an admin creates the project.
    if (
      actor.roleId === ORGANIZATION_ADMIN_ROLE_ID &&
      managerId !== actor.userId
    ) {
      await sendManagerProjectInvitation(
        connection,
        actor,
        projectId,
        project.name,
        managerId
      );
    }

    // Record project creation in audit logs within the same transaction.
    await createAuditLogService(connection, {
      organizationId: actor.organizationId,
      actorId: actor.userId,
      action: "project.created",
      entityType: "project",
      entityId: projectId,
      description: `Created project: ${project.name}`,
      metadata: {
        changes: {
          name: {
            old: null,
            new: project.name,
          },
          description: {
            old: null,
            new: project.description ?? null,
          },
          clientName: {
            old: null,
            new: project.client_name ?? null,
          },
          startDate: {
            old: null,
            new: project.start_date ?? null,
          },
          deadline: {
            old: null,
            new: project.deadline ?? null,
          },
          status: {
            old: null,
            new: project.status,
          },
          priority: {
            old: null,
            new: project.priority,
          },
          budget: {
            old: null,
            new: data.budget ?? null,
          },
          managerId: {
            old: null,
            new: project.manager_id,
          },
        },
      },
    });

    await connection.commit();

    return project;
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
}




export async function getProjectsService(actor: ProjectActor) {
  if (actor.roleId === ORGANIZATION_ADMIN_ROLE_ID) {
    return await findProjectsByOrganization(actor.organizationId);
  }

  if (actor.roleId === MANAGER_ROLE_ID) {
    const projects = await findProjectsByOrganization(
      actor.organizationId
    );

    return projects.filter(
      (project) => project.manager_id === actor.userId
    );
  }

  if (actor.roleId === 4) {
    return await findProjectsByEmployee(
      actor.organizationId,
      actor.userId
    );
  }

  throw new Error("FORBIDDEN");
}


export async function getProjectByIdService(
  actor: ProjectActor,
  projectId: number
) {
  if (
    actor.roleId !== ORGANIZATION_ADMIN_ROLE_ID &&
    actor.roleId !== MANAGER_ROLE_ID &&
    actor.roleId !== 4
  ) {
    throw new Error("FORBIDDEN");
  }

  if (!Number.isSafeInteger(projectId) || projectId <= 0) {
    throw new Error("INVALID_PROJECT_ID");
  }

  const connection = await db.getConnection();

  try {
    const project = await findProjectById(
      connection,
      actor.organizationId,
      projectId
    );

    if (!project) {
      throw new Error("PROJECT_NOT_FOUND");
    }

    // Managers can view only their own projects.
    if (
      actor.roleId === MANAGER_ROLE_ID &&
      project.manager_id !== actor.userId
    ) {
      throw new Error("PROJECT_NOT_FOUND");
    }

    // Employees can view only projects assigned to them.
    if (actor.roleId === 4) {
      const [rows] = await connection.execute<RowDataPacket[]>(
        `SELECT id
         FROM project_members
         WHERE project_id = ?
           AND user_id = ?
         LIMIT 1`,
        [projectId, actor.userId]
      );

      if (rows.length === 0) {
        throw new Error("PROJECT_NOT_FOUND");
      }
    }

    return project;
  } finally {
    connection.release();
  }
}




export async function getProjectMembersService(
  actor: ProjectActor,
  projectId: number
) {
  if (
    actor.roleId !== ORGANIZATION_ADMIN_ROLE_ID &&
    actor.roleId !== MANAGER_ROLE_ID &&
    actor.roleId !== 4
  ) {
    throw new Error("FORBIDDEN");
  }

  if (!Number.isSafeInteger(projectId) || projectId <= 0) {
    throw new Error("INVALID_PROJECT_ID");
  }

  const connection = await db.getConnection();

  try {
    const project = await findProjectById(
      connection,
      actor.organizationId,
      projectId
    );

    if (!project) {
      throw new Error("PROJECT_NOT_FOUND");
    }

    // Managers can access teams only for their own projects.
    if (
      actor.roleId === MANAGER_ROLE_ID &&
      project.manager_id !== actor.userId
    ) {
      throw new Error("PROJECT_NOT_FOUND");
    }

    // Employees can view teams only for assigned projects.
    if (actor.roleId === 4) {
      const [rows] = await connection.execute<RowDataPacket[]>(
        `SELECT id
         FROM project_members
         WHERE project_id = ?
           AND user_id = ?
         LIMIT 1`,
        [projectId, actor.userId]
      );

      if (rows.length === 0) {
        throw new Error("PROJECT_NOT_FOUND");
      }
    }

    return await findProjectMembers(
      actor.organizationId,
      projectId
    );
  } finally {
    connection.release();
  }
}



export async function getAvailableProjectMembersService(
  actor: ProjectActor,
  projectId: number
) {
  if (
    actor.roleId !== ORGANIZATION_ADMIN_ROLE_ID &&
    actor.roleId !== MANAGER_ROLE_ID
  ) {
    throw new Error("FORBIDDEN");
  }

  if (!Number.isSafeInteger(projectId) || projectId <= 0) {
    throw new Error("INVALID_PROJECT_ID");
  }

  const connection = await db.getConnection();

  try {
    const project = await findProjectById(
      connection,
      actor.organizationId,
      projectId
    );

    if (!project) {
      throw new Error("PROJECT_NOT_FOUND");
    }

    // Managers can manage members only on their own projects.
    if (
      actor.roleId === MANAGER_ROLE_ID &&
      project.manager_id !== actor.userId
    ) {
      throw new Error("PROJECT_NOT_FOUND");
    }

    return await findAvailableProjectMembers(
      actor.organizationId,
      projectId
    );
  } finally {
    connection.release();
  }
}



export async function addProjectMembersService(
  actor: ProjectActor,
  projectId: number,
  input: unknown
) {
  if (
    actor.roleId !== ORGANIZATION_ADMIN_ROLE_ID &&
    actor.roleId !== MANAGER_ROLE_ID
  ) {
    throw new Error("FORBIDDEN");
  }

  if (!Number.isSafeInteger(projectId) || projectId <= 0) {
    throw new Error("INVALID_PROJECT_ID");
  }

  const parsed = addProjectMembersSchema.safeParse(input);

  if (!parsed.success) {
    throw new Error("VALIDATION_ERROR");
  }

  const userIds = [...new Set(parsed.data.userIds)];

  if (userIds.length !== parsed.data.userIds.length) {
    throw new Error("DUPLICATE_USER_IDS");
  }

  const connection = await db.getConnection();

  try {
    await connection.beginTransaction();

    const project = await findProjectById(
      connection,
      actor.organizationId,
      projectId,
      true
    );

    if (!project) {
      throw new Error("PROJECT_NOT_FOUND");
    }

    if (
      actor.roleId === MANAGER_ROLE_ID &&
      project.manager_id !== actor.userId
    ) {
      throw new Error("PROJECT_NOT_FOUND");
    }

    const placeholders = userIds.map(() => "?").join(", ");

    const [rows] = await connection.execute<
      (RowDataPacket & {
        id: number;
        name: string;
        role: string;
      })[]
    >(
      `SELECT u.id, u.name, r.name AS role
       FROM users u
       INNER JOIN roles r ON r.id = u.role_id
       WHERE u.organization_id = ?
         AND u.status = 'active'
         AND r.name = 'employee'
         AND u.id IN (${placeholders})
       FOR UPDATE`,
      [actor.organizationId, ...userIds]
    );

    if (rows.length !== userIds.length) {
      throw new Error("INVALID_PROJECT_MEMBERS");
    }

    const memberDetailsById = new Map(
      rows.map((member) => [
        Number(member.id),
        {
          id: Number(member.id),
          name: member.name,
          role: member.role,
        },
      ])
    );

    const [existingRows] = await connection.execute<RowDataPacket[]>(
      `SELECT user_id
       FROM project_members
       WHERE project_id = ?
         AND user_id IN (${placeholders})`,
      [projectId, ...userIds]
    );

    if (existingRows.length > 0) {
      throw new Error("MEMBERS_ALREADY_ASSIGNED");
    }

    // Add project members
    await addProjectMembers(connection, projectId, userIds);

    const eligibleUserIds = userIds.filter(
      (userId) => userId !== actor.userId
    );

    // Create an invitation notification for each new member
    for (const userId of eligibleUserIds) {
      await createNotificationService(connection, {
        organizationId: actor.organizationId,
        userId,
        actorId: actor.userId,
        type: "project_invitation",
        title: "Added to a project",
        message: `You have been added to the project "${project.name}".`,
        entityType: "project",
        entityId: projectId,
      });
    }

    // Queue project invitation emails for eligible active new members.
    if (eligibleUserIds.length > 0) {
      const [emailDetails] = await connection.query<RowDataPacket[]>(
        `SELECT
            recipient.id AS recipientId,
            recipient.name AS recipientName,
            recipient.email AS recipientEmail,
            organization.name AS organizationName,
            project.name AS projectName,
            actor.name AS invitedBy
         FROM users AS recipient
         INNER JOIN organizations AS organization
            ON organization.id = recipient.organization_id
         INNER JOIN projects AS project
            ON project.id = ?
            AND project.organization_id = recipient.organization_id
         INNER JOIN users AS actor
            ON actor.id = ?
            AND actor.organization_id = recipient.organization_id
         WHERE recipient.id IN (?)
            AND recipient.organization_id = ?
            AND recipient.status = 'active'`,
        [projectId, actor.userId, eligibleUserIds, actor.organizationId]
      );

      if (emailDetails.length !== eligibleUserIds.length) {
        throw new Error("EMAIL_RECIPIENT_DETAILS_NOT_FOUND");
      }

      for (const recipient of emailDetails) {
        if (!recipient.recipientEmail) {
          throw new Error("EMAIL_RECIPIENT_DETAILS_NOT_FOUND");
        }

        const emailData: ProjectInvitationEmailData = {
          organizationName: recipient.organizationName,
          recipientName: recipient.recipientName,
          appUrl: CLIENT_URL,
          logoUrl: LOGO_URL,
          projectName: recipient.projectName,
          invitedBy: recipient.invitedBy,
          projectUrl: `${CLIENT_URL}/projects/${projectId}`,
        };

        const htmlContent = projectInvitationTemplate(emailData);

        await queueEmailService(connection, {
          organizationId: actor.organizationId,
          userId: recipient.recipientId,
          notificationId: null,
          idempotencyKey: randomUUID(),
          type: "project_invitation",
          toEmail: recipient.recipientEmail,
          subject: `You've been added to a project: ${recipient.projectName}`,
          htmlContent,
        });
      }
    }

    // Record one project.member_added audit log per newly inserted member.
    for (const userId of userIds) {
      const member = memberDetailsById.get(userId);
      if (!member) {
        throw new Error("INVALID_PROJECT_MEMBERS");
      }

      await createAuditLogService(connection, {
        organizationId: actor.organizationId,
        actorId: actor.userId,
        action: "project.member_added",
        entityType: "project",
        entityId: projectId,
        description: `Added ${member.name} to project: ${project.name}`,
        metadata: {
          changes: {
            memberId: {
              old: null,
              new: member.id,
            },
            memberName: {
              old: null,
              new: member.name,
            },
            role: {
              old: null,
              new: member.role,
            },
          },
        },
      });
    }

    await connection.commit();

    return { addedCount: userIds.length };
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
}


export async function removeProjectMemberService(
  actor: ProjectActor,
  projectId: number,
  userId: number
) {
  if (
    actor.roleId !== ORGANIZATION_ADMIN_ROLE_ID &&
    actor.roleId !== MANAGER_ROLE_ID
  ) {
    throw new Error("FORBIDDEN");
  }

  if (
    !Number.isSafeInteger(projectId) ||
    projectId <= 0 ||
    !Number.isSafeInteger(userId) ||
    userId <= 0
  ) {
    throw new Error("INVALID_ID");
  }

  const connection = await db.getConnection();

  try {
    await connection.beginTransaction();

    const project = await findProjectById(
      connection,
      actor.organizationId,
      projectId,
      true
    );

    if (!project) {
      throw new Error("PROJECT_NOT_FOUND");
    }

    if (
      actor.roleId === MANAGER_ROLE_ID &&
      project.manager_id !== actor.userId
    ) {
      throw new Error("PROJECT_NOT_FOUND");
    }

    if (project.manager_id === userId) {
      throw new Error("CANNOT_REMOVE_PROJECT_MANAGER");

      // Verify that the target user is an employee
// belonging to the same organization.
const [targetRows] = await connection.execute<RowDataPacket[]>(
  `SELECT u.id
   FROM users u
   INNER JOIN roles r ON r.id = u.role_id
   WHERE u.id = ?
     AND u.organization_id = ?
     AND r.name = 'employee'
   LIMIT 1
   FOR UPDATE`,
  [userId, actor.organizationId]
);

if (targetRows.length === 0) {
  throw new Error("INVALID_PROJECT_MEMBER");
}
    }

    const result = await removeProjectMember(
      connection,
      projectId,
      userId
    );

    if (result.affectedRows === 0) {
      throw new Error("PROJECT_MEMBER_NOT_FOUND");
    }

    await connection.commit();

    return { removedUserId: userId };
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
}




function normalizeNullableNumber(
  value: string | number | null | undefined
): number | null {
  if (value === null || value === undefined || value === "") {
    return null;
  }

  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

/**
 * Compares existing and updated project fields and returns only changed entries.
 */
function buildProjectChanges(
  existing: ProjectRow,
  updated: {
    name: string;
    description: string | null;
    clientName: string | null;
    startDate: string | null;
    deadline: string | null;
    status: string;
    priority: string;
    budget: number | null;
    managerId: number;
  }
): Record<string, AuditFieldChange> {
  const comparisons: Array<{
    field: string;
    oldValue: string | number | null;
    newValue: string | number | null;
  }> = [
    { field: "name", oldValue: existing.name, newValue: updated.name },
    {
      field: "description",
      oldValue: existing.description ?? null,
      newValue: updated.description ?? null,
    },
    {
      field: "clientName",
      oldValue: existing.client_name ?? null,
      newValue: updated.clientName ?? null,
    },
    {
      field: "startDate",
      oldValue: existing.start_date ?? null,
      newValue: updated.startDate ?? null,
    },
    {
      field: "deadline",
      oldValue: existing.deadline ?? null,
      newValue: updated.deadline ?? null,
    },
    { field: "status", oldValue: existing.status, newValue: updated.status },
    {
      field: "priority",
      oldValue: existing.priority,
      newValue: updated.priority,
    },
    {
      field: "budget",
      oldValue: normalizeNullableNumber(existing.budget),
      newValue: normalizeNullableNumber(updated.budget),
    },
    {
      field: "managerId",
      oldValue: Number(existing.manager_id),
      newValue: Number(updated.managerId),
    },
  ];

  const changes: Record<string, AuditFieldChange> = {};

  for (const { field, oldValue, newValue } of comparisons) {
    if (oldValue !== newValue) {
      changes[field] = {
        old: oldValue,
        new: newValue,
      };
    }
  }

  return changes;
}


export async function updateProjectService(
  actor: ProjectActor,
  projectId: number,
  input: unknown
) {
  if (
    actor.roleId !== ORGANIZATION_ADMIN_ROLE_ID &&
    actor.roleId !== MANAGER_ROLE_ID
  ) {
    throw new Error("FORBIDDEN");
  }

  if (!Number.isSafeInteger(projectId) || projectId <= 0) {
    throw new Error("INVALID_PROJECT_ID");
  }

  const parsed = updateProjectSchema.safeParse(input);

  if (!parsed.success) {
    throw new Error("VALIDATION_ERROR");
  }

  const data = parsed.data;

  // Managers cannot change the project manager.
  if (
    actor.roleId === MANAGER_ROLE_ID &&
    data.managerId !== undefined
  ) {
    throw new Error("MANAGER_CANNOT_REASSIGN_PROJECT");
  }

  const connection = await db.getConnection();

  try {
    await connection.beginTransaction();

    const project = await findProjectById(
      connection,
      actor.organizationId,
      projectId,
      true
    );

    if (!project) {
      throw new Error("PROJECT_NOT_FOUND");
    }

    // Managers can edit only their assigned projects.
    if (
      actor.roleId === MANAGER_ROLE_ID &&
      project.manager_id !== actor.userId
    ) {
      throw new Error("PROJECT_NOT_FOUND");
    }

    // Only admins can assign a different project manager.
    if (
      actor.roleId === ORGANIZATION_ADMIN_ROLE_ID &&
      data.managerId !== undefined
    ) {
      const [managerRows] =
        await connection.execute<RowDataPacket[]>(
          `SELECT u.id
           FROM users u
           INNER JOIN roles r ON r.id = u.role_id
           WHERE u.id = ?
             AND u.organization_id = ?
             AND u.status = 'active'
             AND r.name = 'manager'
           LIMIT 1
           FOR UPDATE`,
          [data.managerId, actor.organizationId]
        );

      if (managerRows.length === 0) {
        throw new Error("INVALID_PROJECT_MANAGER");
      }
    }

    const updateData = {
      ...data,
      description: data.description ?? null,
      clientName: data.clientName ?? null,
      startDate: data.startDate ?? null,
      deadline: data.deadline ?? null,
      budget: data.budget ?? null,
      ...(actor.roleId === MANAGER_ROLE_ID
        ? { managerId: undefined }
        : {}),
    };

    await updateProject(
      connection,
      actor.organizationId,
      projectId,
      updateData
    );

    // Keep the assigned project manager in project_members.
    let invitedNewManagerId: number | null = null;

    if (
      actor.roleId === ORGANIZATION_ADMIN_ROLE_ID &&
      data.managerId !== undefined &&
      data.managerId !== project.manager_id
    ) {
      const [existingMemberRows] = await connection.execute<RowDataPacket[]>(
        `SELECT id
         FROM project_members
         WHERE project_id = ?
           AND user_id = ?
         LIMIT 1
         FOR UPDATE`,
        [projectId, data.managerId]
      );

      await connection.execute(
        `INSERT INTO project_members (project_id, user_id)
         VALUES (?, ?)
         ON DUPLICATE KEY UPDATE user_id = VALUES(user_id)`,
        [projectId, data.managerId]
      );

      if (
        existingMemberRows.length === 0 &&
        data.managerId !== actor.userId
      ) {
        invitedNewManagerId = data.managerId;
      }
    }

    const updatedProject = await findProjectById(
      connection,
      actor.organizationId,
      projectId
    );
    if (!updatedProject) {
  throw new Error("PROJECT_NOT_FOUND");
}

    // Collect active project members from this organization.
    const [memberRows] =
      await connection.execute<RowDataPacket[]>(
        `SELECT pm.user_id
         FROM project_members pm
         INNER JOIN users u ON u.id = pm.user_id
         WHERE pm.project_id = ?
           AND u.organization_id = ?
           AND u.status = 'active'`,
        [projectId, actor.organizationId]
      );

    // Include the current project manager.
    const recipients = new Set<number>(
      memberRows.map((member) => Number(member.user_id))
    );

    if (updatedProject?.manager_id !== null &&
        updatedProject?.manager_id !== undefined) {
      recipients.add(Number(updatedProject.manager_id));
    }

    // Notify other project members.
    for (const recipientId of recipients) {
      if (recipientId === actor.userId) {
        continue;
      }

      await createNotificationService(connection, {
        organizationId: actor.organizationId,
        userId: recipientId,
        actorId: actor.userId,
        type: "project_updated",
        title: "Project updated",
        message: `The project "${updatedProject.name}" has been updated.`,
        entityType: "project",
        entityId: projectId,
      });
    }

    // Send project invitation notification and email only if the new manager
    // became a project member through this reassignment.
    if (invitedNewManagerId !== null) {
      await sendManagerProjectInvitation(
        connection,
        actor,
        projectId,
        updatedProject.name,
        invitedNewManagerId
      );
    }

    const effectiveManagerId =
      actor.roleId === ORGANIZATION_ADMIN_ROLE_ID &&
      data.managerId !== undefined
        ? data.managerId
        : Number(project.manager_id);

    const changes = buildProjectChanges(project, {
      name: updateData.name,
      description: updateData.description,
      clientName: updateData.clientName,
      startDate: updateData.startDate,
      deadline: updateData.deadline,
      status: updateData.status,
      priority: updateData.priority,
      budget: updateData.budget,
      managerId: effectiveManagerId,
    });

    if (Object.keys(changes).length > 0) {
      await createAuditLogService(connection, {
        organizationId: actor.organizationId,
        actorId: actor.userId,
        action: "project.updated",
        entityType: "project",
        entityId: projectId,
        description: `Updated project: ${updatedProject.name}`,
        metadata: {
          changes,
        },
      });
    }

    await connection.commit();

    return updatedProject;
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
}


export async function deleteProjectService(
  actor: ProjectActor,
  projectId: number
) {
  // Only organization admins can delete projects.
  if (actor.roleId !== ORGANIZATION_ADMIN_ROLE_ID) {
    throw new Error("FORBIDDEN");
  }

  if (!Number.isSafeInteger(projectId) || projectId <= 0) {
    throw new Error("INVALID_PROJECT_ID");
  }

  const connection = await db.getConnection();

  try {
    await connection.beginTransaction();

    // Verify that the project belongs to the admin's organization.
    const project = await findProjectById(
      connection,
      actor.organizationId,
      projectId
    );

    if (!project) {
      throw new Error("PROJECT_NOT_FOUND");
    }

    const result = await deleteProject(
      connection,
      actor.organizationId,
      projectId
    );

    if (result.affectedRows === 0) {
      throw new Error("PROJECT_NOT_FOUND");
    }

    await connection.commit();

    return {
      deletedProjectId: projectId,
    };
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
}


