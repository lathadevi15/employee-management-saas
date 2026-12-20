import { RowDataPacket } from "mysql2/promise";
import { db } from "../../config/database.js";
import { CreateEmployeeInput } from "./employee.types.js";
import { createAuditLogService } from "../audit-logs/audit-log.service.js";
import { AuditFieldChange } from "../audit-logs/audit-log.types.js";
import bcrypt from "bcrypt";
import {
  createUser,
  findRoleByName,
} from "../auth/auth.repository.js";
import {
  createEmployeeProfile,
  findEmployeeCodeInOrganization,
  findRoleById,
  findUserByEmailInOrganization,
  findEmployeesByOrganization,
  updateEmployeeUser,
updateEmployeeProfile,
findEmployeeRoleChangeTargetForUpdate,
updateEmployeeRole,
findDeactivatableEmployeeForUpdate,
deactivateEmployeeUser,
deleteEmployee as deleteEmployeeRepository,
findDepartmentByIdInOrganization,
 findActiveManagersByOrganization,
} from "./employee.repository.js";


export async function getActiveManagers(
  organizationId: number
) {
  return findActiveManagersByOrganization(organizationId);
}
export async function authorizeEmployeeCreation(
  roleId: number
): Promise<void> {
  const connection = await db.getConnection();

  try {
    const requesterRole = await findRoleById(connection, roleId);

    if (!requesterRole || requesterRole.name !== "organization_admin") {
      throw new Error("FORBIDDEN_EMPLOYEE_CREATION");
    }
  } finally {
    connection.release();
  }
}



export async function createEmployee(
  input: CreateEmployeeInput,
  organizationId: number,
  actorId: number
) {
  const connection = await db.getConnection();

  try {
    await connection.beginTransaction();

    // 1. Confirm the requested role exists.
    const role = await findRoleByName(connection, input.role);

    if (!role || !["manager", "employee"].includes(role.name)) {
      throw new Error("INVALID_EMPLOYEE_ROLE");
    }

    // 2. Check for a duplicate email in this organization.
    const existingEmail = await findUserByEmailInOrganization(
      connection,
      organizationId,
      input.email
    );

    if (existingEmail) {
      throw new Error("EMPLOYEE_EMAIL_EXISTS");
    }

    // 3. Check for a duplicate employee code in this organization.
    const existingCode = await findEmployeeCodeInOrganization(
      connection,
      organizationId,
      input.employeeCode
    );

    if (existingCode) {
      throw new Error("EMPLOYEE_CODE_EXISTS");
    }

    // 4. Hash the password before storing it.
    const passwordHash = await bcrypt.hash(input.password, 10);

if (input.departmentId !== undefined) {
  const departmentExists = await findDepartmentByIdInOrganization(
    connection,
    organizationId,
    input.departmentId
  );

  if (!departmentExists) {
    throw new Error("DEPARTMENT_NOT_FOUND");
  }
}

    // 5. Create the user's login and identity record.
    const userId = await createUser(
      connection,
      organizationId,
      role.id,
      input.name,
      input.email,
      input.phone,
      passwordHash
    );

    // 6. Create the employment profile.
    const employeeProfileId = await createEmployeeProfile(
      connection,
      userId,
      input.employeeCode,
      input.jobTitle,
      input.departmentId,
      input.joiningDate
    );
// 7. Create an audit log for the new employee.
await createAuditLogService(connection, {
  organizationId,
  actorId,
  action: "user.created",
  entityType: "user",
  entityId: userId,
  description: `Created employee account for ${input.name}`,
  metadata: {
    changes: {
      name: {
        old: null,
        new: input.name,
      },
      email: {
        old: null,
        new: input.email,
      },
      role: {
        old: null,
        new: role.name,
      },
      employeeCode: {
        old: null,
        new: input.employeeCode,
      },
      jobTitle: {
        old: null,
        new: input.jobTitle ?? null,
      },
      departmentId: {
        old: null,
        new: input.departmentId ?? null,
      },
      joiningDate: {
        old: null,
        new: input.joiningDate ?? null,
      },
    },
  },
});
  // 8. Commit both inserts and the audit record together.
await connection.commit();
    return {
      id: userId,
      employeeProfileId,
      organizationId,
      name: input.name,
      email: input.email,
      phone: input.phone ?? null,
      role: role.name,
      status: "active",
      employeeCode: input.employeeCode,
      jobTitle: input.jobTitle ?? null,
      departmentId: input.departmentId ?? null,
department: null,
      joiningDate: input.joiningDate ?? null,
    };
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
}


export async function getEmployees(organizationId: number) {
  const connection = await db.getConnection();

  try {
    const employees = await findEmployeesByOrganization(
      connection,
      organizationId
    );

    return employees;
  } finally {
    connection.release();
  }
}


interface ExistingEmployeeAuditRow extends RowDataPacket {
  id: number;
  name: string;
  email: string;
  phone: string | null;
  currentRole: string;
  employeeCode: string;
  jobTitle: string | null;
  departmentId: number | null;
  joiningDate: string | null;
}

interface UpdateEmployeeProfileInput {
  name: string;
  email: string;
  phone?: string;
  role?: "manager" | "employee";
  employeeCode: string;
  jobTitle?: string;
  departmentId?: number;
  joiningDate?: string;
  status: "active" | "inactive";
}

/**
 * Compares existing and updated profile fields and returns only changed fields.
 */
function buildEmployeeProfileChanges(
  existing: ExistingEmployeeAuditRow,
  input: UpdateEmployeeProfileInput
): Record<string, AuditFieldChange> {
  const comparisons: Array<{
    field: string;
    oldValue: string | number | null;
    newValue: string | number | null;
  }> = [
    { field: "name", oldValue: existing.name, newValue: input.name },
    { field: "email", oldValue: existing.email, newValue: input.email },
    {
      field: "phone",
      oldValue: existing.phone || null,
      newValue: input.phone || null,
    },
    {
      field: "employeeCode",
      oldValue: existing.employeeCode,
      newValue: input.employeeCode,
    },
    {
      field: "jobTitle",
      oldValue: existing.jobTitle || null,
      newValue: input.jobTitle || null,
    },
    {
      field: "departmentId",
      oldValue: existing.departmentId ?? null,
      newValue: input.departmentId ?? null,
    },
    {
      field: "joiningDate",
      oldValue: existing.joiningDate || null,
      newValue:
        input.joiningDate === undefined
          ? existing.joiningDate || null
          : input.joiningDate || null,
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

export async function updateEmployee(
  userId: number,
  organizationId: number,
  input: UpdateEmployeeProfileInput,
  actorId: number
) {
  const connection = await db.getConnection();

  try {
    await connection.beginTransaction();

    // 1. Verify the employee belongs to this organization and lock the record.
    const [existingRows] = await connection.execute<ExistingEmployeeAuditRow[]>(
      `SELECT
         u.id,
         u.name,
         u.email,
         u.phone,
         r.name AS currentRole,
         ep.employee_code AS employeeCode,
         ep.job_title AS jobTitle,
         ep.department_id AS departmentId,
         DATE_FORMAT(ep.joining_date, '%Y-%m-%d') AS joiningDate
       FROM users u
       INNER JOIN employee_profiles ep ON ep.user_id = u.id
       INNER JOIN roles r ON r.id = u.role_id
       WHERE u.id = ? AND u.organization_id = ?
       FOR UPDATE`,
      [userId, organizationId]
    );

    if (existingRows.length === 0) {
      throw new Error("EMPLOYEE_NOT_FOUND");
    }

    const existingEmployee = existingRows[0];

    // 2. Check that the email isn't used by another account
    // in the same organization.
    const [emailRows] = await connection.execute(
      `SELECT id FROM users
       WHERE organization_id = ?
         AND email = ?
         AND id <> ?`,
      [organizationId, input.email, userId]
    );

    if ((emailRows as { id: number }[]).length > 0) {
      throw new Error("EMPLOYEE_EMAIL_EXISTS");
    }

    // 4. Check employee code uniqueness in the organization.
    const [codeRows] = await connection.execute(
      `SELECT ep.user_id
       FROM employee_profiles ep
       INNER JOIN users u ON u.id = ep.user_id
       WHERE u.organization_id = ?
         AND ep.employee_code = ?
         AND ep.user_id <> ?`,
      [organizationId, input.employeeCode, userId]
    );

    if ((codeRows as { user_id: number }[]).length > 0) {
      throw new Error("EMPLOYEE_CODE_EXISTS");
    }


if (input.departmentId !== undefined) {
  const departmentExists = await findDepartmentByIdInOrganization(
    connection,
    organizationId,
    input.departmentId
  );

  if (!departmentExists) {
    throw new Error("DEPARTMENT_NOT_FOUND");
  }
}


    // 5. Update both tables within the same transaction without modifying role_id.
   await updateEmployeeUser(
  connection,
  userId,
  organizationId,
  {
    name: input.name,
    email: input.email,
    phone: input.phone,
    status: input.status,
  }
);

    const resolvedJoiningDate =
      input.joiningDate === undefined
        ? existingEmployee.joiningDate || null
        : input.joiningDate || null;

    const shouldUpdateJoiningDate =
      input.joiningDate !== undefined &&
      resolvedJoiningDate !== (existingEmployee.joiningDate || null);

    await updateEmployeeProfile(connection, userId, {
      employeeCode: input.employeeCode,
      jobTitle: input.jobTitle,
      departmentId: input.departmentId,
      joiningDate: shouldUpdateJoiningDate ? resolvedJoiningDate : undefined,
    });

    const changes = buildEmployeeProfileChanges(existingEmployee, input);

    if (Object.keys(changes).length > 0) {
      await createAuditLogService(connection, {
        organizationId,
        actorId,
        action: "user.updated",
        entityType: "user",
        entityId: userId,
        description: `Updated employee account for ${input.name}`,
        metadata: {
          changes,
        },
      });
    }

    await connection.commit();

    return {
      id: userId,
      name: input.name,
      email: input.email,
      phone: input.phone || null,
      role: existingEmployee.currentRole,
      employeeCode: input.employeeCode,
      jobTitle: input.jobTitle || null,
      departmentId: input.departmentId ?? null,
department: null,
      joiningDate: resolvedJoiningDate,
    };
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
}


function formatRoleDisplayName(role: string): string {
  return role.charAt(0).toUpperCase() + role.slice(1);
}

export async function changeEmployeeRole(
  userId: number,
  organizationId: number,
  newRole: "employee" | "manager",
  actorId: number
) {
  if (newRole !== "employee" && newRole !== "manager") {
    throw new Error("INVALID_EMPLOYEE_ROLE");
  }

  const connection = await db.getConnection();

  try {
    await connection.beginTransaction();

    // 1. Lock and verify the target is an employee or manager in this organization.
    const employee = await findEmployeeRoleChangeTargetForUpdate(
      connection,
      userId,
      organizationId
    );

    if (!employee) {
      throw new Error("EMPLOYEE_NOT_FOUND");
    }

    // 2. Validate and resolve the requested role.
    const targetRole = await findRoleByName(connection, newRole);

    if (
      !targetRole ||
      (targetRole.name !== "employee" && targetRole.name !== "manager")
    ) {
      throw new Error("INVALID_EMPLOYEE_ROLE");
    }

    // 3. If the role is unchanged, return without modifying or logging.
    if (employee.roleName === targetRole.name) {
      await connection.commit();

      return {
        id: employee.id,
        name: employee.name,
        role: employee.roleName,
        roleChanged: false,
      };
    }

    // 4. Update the user's role_id.
    const updateResult = await updateEmployeeRole(
      connection,
      userId,
      organizationId,
      targetRole.id
    );

    if (updateResult.affectedRows !== 1) {
      throw new Error("EMPLOYEE_NOT_FOUND");
    }

    // 5. Record the user.role_changed audit log in the same transaction.
    await createAuditLogService(connection, {
      organizationId,
      actorId,
      action: "user.role_changed",
      entityType: "user",
      entityId: userId,
      description: `Changed employee role from ${formatRoleDisplayName(employee.roleName)} to ${formatRoleDisplayName(targetRole.name)}`,
      metadata: {
        changes: {
          role: {
            old: employee.roleName,
            new: targetRole.name,
          },
        },
      },
    });

    await connection.commit();

    return {
      id: employee.id,
      name: employee.name,
      role: targetRole.name as "employee" | "manager",
      roleChanged: true,
    };
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
}


export async function deactivateEmployee(
  userId: number,
  organizationId: number,
  actorId: number
) {
  const connection = await db.getConnection();

  try {
    await connection.beginTransaction();

    // 1. Lock and confirm the target is an employee or manager in this organization.
    const employee = await findDeactivatableEmployeeForUpdate(
      connection,
      userId,
      organizationId
    );

    if (!employee) {
      throw new Error("EMPLOYEE_NOT_FOUND");
    }

    // 2. If already inactive, do not modify or create duplicate audit logs.
    if (employee.status === "inactive") {
      await connection.commit();

      return {
        id: employee.id,
        name: employee.name,
        status: "inactive" as const,
        alreadyInactive: true,
      };
    }

    // 3. Deactivate the user account without deleting records.
    const result = await deactivateEmployeeUser(
      connection,
      userId,
      organizationId
    );

    if (result.affectedRows !== 1) {
      throw new Error("EMPLOYEE_NOT_FOUND");
    }

    // 4. Create the user.deactivated audit record in the same transaction.
    await createAuditLogService(connection, {
      organizationId,
      actorId,
      action: "user.deactivated",
      entityType: "user",
      entityId: userId,
      description: `Deactivated employee account for ${employee.name}`,
      metadata: {
        changes: {
          status: {
            old: "active",
            new: "inactive",
          },
        },
      },
    });

    await connection.commit();

    return {
      id: employee.id,
      name: employee.name,
      status: "inactive" as const,
      alreadyInactive: false,
    };
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
}


export async function removeEmployee(
  userId: number,
  organizationId: number
) {
  const connection = await db.getConnection();

  try {
    await connection.beginTransaction();

    // 1. Verify this is an employee or manager
    // belonging to the authenticated organization.
    const [rows] = await connection.execute(
      `SELECT u.id
       FROM users u
       INNER JOIN employee_profiles ep ON ep.user_id = u.id
       INNER JOIN roles r ON r.id = u.role_id
       WHERE u.id = ?
         AND u.organization_id = ?
         AND r.name IN ('employee', 'manager')
       FOR UPDATE`,
      [userId, organizationId]
    );

    if ((rows as { id: number }[]).length === 0) {
      throw new Error("EMPLOYEE_NOT_FOUND");
    }

    // 2. Delete the employee's user account.
    const result = await deleteEmployeeRepository(
      connection,
      userId,
      organizationId
    );

    // 3. Ensure a record was actually deleted.
    const deleteResult = result as { affectedRows: number };

    if (deleteResult.affectedRows !== 1) {
      throw new Error("EMPLOYEE_NOT_FOUND");
    }

    await connection.commit();

    return { id: userId };
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
}

