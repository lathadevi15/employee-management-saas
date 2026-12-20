import { PoolConnection, ResultSetHeader } from "mysql2/promise";
import { CreateTaskInput, UpdateTaskInput } from "./task.schema";
import { RowDataPacket } from "mysql2/promise";


interface CreateTaskData extends CreateTaskInput {
  organizationId: number;
  createdBy: number;
}

export async function createTask(
  connection: PoolConnection,
  data: CreateTaskData
): Promise<number> {
  const [result] = await connection.execute<ResultSetHeader>(
    `INSERT INTO tasks (
      organization_id,
      project_id,
      title,
      description,
      status,
      priority,
      start_date,
      due_date,
      assigned_to,
      created_by
    )
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      data.organizationId,
      data.projectId ?? null,
      data.title,
      data.description ?? null,
      data.status,
      data.priority,
      data.startDate ?? null,
      data.dueDate ?? null,
      data.assignedTo ?? null,
      data.createdBy,
    ]
  );

  return result.insertId;
}


export interface TaskRow extends RowDataPacket {
  id: number;
  organization_id: number;
  project_id: number | null;
  project_name: string | null;
  project_manager_id: number | null;
  title: string;
  description: string | null;
  status: string;
  priority: string;
  start_date: string | null;
  due_date: string | null;
  assigned_to: number | null;
  assignee_name: string | null;
  created_by: number;
  creator_name: string;
  created_at: Date;
  updated_at: Date;
}


export async function findTaskById(
  connection: PoolConnection,
  organizationId: number,
  taskId: number,
  forUpdate = false
): Promise<TaskRow | null> {
  const lockClause = forUpdate ? "\n    FOR UPDATE" : "";
  const [rows] = await connection.execute<TaskRow[]>(
    `SELECT
      t.id,
      t.organization_id,
      t.project_id,
      p.name AS project_name,
      p.manager_id AS project_manager_id,
      t.title,
      t.description,
      t.status,
      t.priority,
      DATE_FORMAT(t.start_date, '%Y-%m-%d') AS start_date,
      DATE_FORMAT(t.due_date, '%Y-%m-%d') AS due_date,
      t.assigned_to,
      assignee.name AS assignee_name,
      t.created_by,
      creator.name AS creator_name,
      t.created_at,
      t.updated_at
    FROM tasks t
    LEFT JOIN projects p
      ON p.id = t.project_id
    LEFT JOIN users assignee
      ON assignee.id = t.assigned_to
    INNER JOIN users creator
      ON creator.id = t.created_by
    WHERE t.id = ?
      AND t.organization_id = ?
    LIMIT 1${lockClause}`,
    [taskId, organizationId]
  );

  return rows[0] ?? null;
}


export async function findTasksByOrganization(
  connection: PoolConnection,
  organizationId: number
): Promise<TaskRow[]> {
  const [rows] = await connection.execute<TaskRow[]>(
    `SELECT
      t.id,
      t.organization_id,
      t.project_id,
      p.name AS project_name,
      p.manager_id AS project_manager_id,
      t.title,
      t.description,
      t.status,
      t.priority,
      DATE_FORMAT(t.start_date, '%Y-%m-%d') AS start_date,
      DATE_FORMAT(t.due_date, '%Y-%m-%d') AS due_date,
      t.assigned_to,
      assignee.name AS assignee_name,
      t.created_by,
      creator.name AS creator_name,
      t.created_at,
      t.updated_at
    FROM tasks t
    LEFT JOIN projects p
      ON p.id = t.project_id
    LEFT JOIN users assignee
      ON assignee.id = t.assigned_to
    INNER JOIN users creator
      ON creator.id = t.created_by
    WHERE t.organization_id = ?
    ORDER BY t.created_at DESC`,
    [organizationId]
  );

  return rows;
}
export async function findTasksByManager(
  connection: PoolConnection,
  organizationId: number,
  managerId: number
): Promise<TaskRow[]> {
  const [rows] = await connection.execute<TaskRow[]>(
    `SELECT
      t.id,
      t.organization_id,
      t.project_id,
      p.name AS project_name,
      p.manager_id AS project_manager_id,
      t.title,
      t.description,
      t.status,
      t.priority,
      DATE_FORMAT(t.start_date, '%Y-%m-%d') AS start_date,
      DATE_FORMAT(t.due_date, '%Y-%m-%d') AS due_date,
      t.assigned_to,
      assignee.name AS assignee_name,
      t.created_by,
      creator.name AS creator_name,
      t.created_at,
      t.updated_at
    FROM tasks t
    LEFT JOIN projects p
      ON p.id = t.project_id
    LEFT JOIN users assignee
      ON assignee.id = t.assigned_to
    INNER JOIN users creator
      ON creator.id = t.created_by
    WHERE t.organization_id = ?
      AND (
        p.manager_id = ?
        OR (t.project_id IS NULL AND (t.created_by = ? OR t.assigned_to = ?))
      )
    ORDER BY t.created_at DESC`,
    [organizationId, managerId, managerId, managerId]
  );

  return rows;
}

export async function findTasksByEmployee(
  connection: PoolConnection,
  organizationId: number,
  employeeId: number
): Promise<TaskRow[]> {
  const [rows] = await connection.execute<TaskRow[]>(
    `SELECT
      t.id,
      t.organization_id,
      t.project_id,
      p.name AS project_name,
      p.manager_id AS project_manager_id,
      t.title,
      t.description,
      t.status,
      t.priority,
      DATE_FORMAT(t.start_date, '%Y-%m-%d') AS start_date,
      DATE_FORMAT(t.due_date, '%Y-%m-%d') AS due_date,
      t.assigned_to,
      assignee.name AS assignee_name,
      t.created_by,
      creator.name AS creator_name,
      t.created_at,
      t.updated_at
    FROM tasks t
    LEFT JOIN projects p
      ON p.id = t.project_id
    LEFT JOIN users assignee
      ON assignee.id = t.assigned_to
    INNER JOIN users creator
      ON creator.id = t.created_by
    WHERE t.organization_id = ?
      AND t.assigned_to = ?
    ORDER BY t.created_at DESC`,
    [organizationId, employeeId]
  );

  return rows;
}

export const findAvailableAssigneesForProject = async (
  connection: PoolConnection,
  organizationId: number,
  projectId: number,
  allowedRoleIds: number[] = [4]
) => {
  const [rows] = await connection.query<RowDataPacket[]>(
    `
    SELECT
      u.id,
      u.name,
      u.email,
      ep.employee_code,
      ep.job_title,
      r.name AS role
    FROM project_members pm
    INNER JOIN users u ON u.id = pm.user_id
    INNER JOIN roles r ON r.id = u.role_id
    LEFT JOIN employee_profiles ep ON ep.user_id = u.id
    WHERE pm.project_id = ?
      AND u.organization_id = ?
      AND u.role_id IN (?)
      AND u.status = 'active'
    ORDER BY u.name ASC
    `,
    [projectId, organizationId, allowedRoleIds]
  );

  return rows;
};

export const findAvailableAssigneesForOrganization = async (
  connection: PoolConnection,
  organizationId: number,
  allowedRoleIds: number[] = [4]
) => {
  const [rows] = await connection.query<RowDataPacket[]>(
    `
    SELECT
      u.id,
      u.name,
      u.email,
      ep.employee_code,
      ep.job_title,
      r.name AS role
    FROM users u
    INNER JOIN roles r ON r.id = u.role_id
    LEFT JOIN employee_profiles ep ON ep.user_id = u.id
    WHERE u.organization_id = ?
      AND u.role_id IN (?)
      AND u.status = 'active'
    ORDER BY u.name ASC
    `,
    [organizationId, allowedRoleIds]
  );

  return rows;
};

export const updateTaskAssignee = async (
  connection: PoolConnection,
  organizationId: number,
  taskId: number,
  assignedTo: number | null
): Promise<void> => {
  await connection.query(
    `
    UPDATE tasks
    SET assigned_to = ?
    WHERE id = ?
      AND organization_id = ?
    `,
    [assignedTo, taskId, organizationId]
  );
};

export const updateTaskStatus = async (
  connection: PoolConnection,
  organizationId: number,
  taskId: number,
  status: string
): Promise<void> => {
  await connection.query(
    `
    UPDATE tasks
    SET status = ?
    WHERE id = ?
      AND organization_id = ?
    `,
    [status, taskId, organizationId]
  );
};

export const updateTask = async (
  connection: PoolConnection,
  organizationId: number,
  taskId: number,
  data: UpdateTaskInput
): Promise<void> => {
  await connection.query(
    `
    UPDATE tasks
    SET
      project_id = ?,
      title = ?,
      description = ?,
      priority = ?,
      start_date = ?,
      due_date = ?
    WHERE id = ?
      AND organization_id = ?
    `,
    [
      data.projectId,
      data.title,
      data.description,
      data.priority,
      data.startDate,
      data.dueDate,
      taskId,
      organizationId,
    ]
  );
};


export const deleteTask = async (
  connection: PoolConnection,
  organizationId: number,
  taskId: number
): Promise<void> => {
  await connection.query(
    `
    DELETE FROM tasks
    WHERE id = ?
      AND organization_id = ?
    `,
    [taskId, organizationId]
  );
};