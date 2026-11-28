
import type {
  TaskAssignedEmailData,
  TaskReassignedEmailData,
  TaskCompletedEmailData,
  ProjectInvitationEmailData,
} from "./email.types.js";

const PLATFORM_NAME = "Teammatrix";

const COLORS = {
  navy: "#082B57",
  blue: "#0B4A83",
  lightBlue: "#EAF1F8",
  background: "#F4F7FB",
  white: "#FFFFFF",
  text: "#263445",
  muted: "#718096",
};

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (character) => {
    const entities: Record<string, string> = {
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;",
    };

    return entities[character];
  });
}

export function renderEmailLayout(
  organizationName: string,
  logoUrl: string,
  content: string
): string {
  const safeOrganizationName = escapeHtml(organizationName);
  const safeLogoUrl = escapeHtml(logoUrl);

  return `
    <!DOCTYPE html>
    <html lang="en">
      <head>
        <meta charset="UTF-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1.0" />
        <title>${PLATFORM_NAME}</title>
      </head>

      <body style="
        margin: 0;
        padding: 30px 12px;
        background-color: ${COLORS.background};
        font-family: Arial, Helvetica, sans-serif;
        color: ${COLORS.text};
      ">

        <table
          role="presentation"
          width="100%"
          cellspacing="0"
          cellpadding="0"
          border="0"
          style="max-width: 600px; margin: 0 auto;"
        >
          <tr>
            <td style="
              background-color: ${COLORS.white};
              padding: 28px 24px;
              text-align: center;
              border-radius: 10px 10px 0 0;
            ">
              ${
                safeLogoUrl
                  ? `<img
                      src="${safeLogoUrl}"
                      alt="${PLATFORM_NAME}"
                      width="180"
                      style="display:block; margin:0 auto; max-width:180px; height:auto;"
                    />`
                  : `<h1 style="
                      margin:0;
                      color:${COLORS.navy};
                      font-size:30px;
                    ">${PLATFORM_NAME}</h1>`
              }
            </td>
          </tr>

          <tr>
            <td style="
              background-color: ${COLORS.white};
              padding: 12px 30px 30px;
            ">

              <p style="
                margin:0 0 24px;
                text-align:center;
                color:${COLORS.blue};
                font-size:14px;
                font-weight:600;
              ">
                ${safeOrganizationName}
              </p>

              ${content}

            </td>
          </tr>

          <tr>
            <td style="
              background-color:${COLORS.navy};
              padding:24px;
              text-align:center;
              border-radius:0 0 10px 10px;
            ">
              <p style="
                margin:0 0 8px;
                color:${COLORS.white};
                font-size:14px;
                font-weight:600;
              ">
                Powered by ${PLATFORM_NAME}
              </p>

              <p style="
                margin:0;
                color:#C7D7EA;
                font-size:12px;
                line-height:1.6;
              ">
                Helping teams work better together.
              </p>
            </td>
          </tr>

        </table>
      </body>
    </html>
  `;
}


export function taskAssignedTemplate(
  data: TaskAssignedEmailData
): string {
  const content = `
    <h2 style="
      margin:0 0 16px;
      color:#082B57;
      font-size:23px;
    ">
      A new task has been assigned to you!
    </h2>

    <p style="
      margin:0 0 20px;
      font-size:15px;
      line-height:1.7;
    ">
      Hello ${escapeHtml(data.recipientName)},
      <br />
      You have been assigned a new task. Here are the details:
    </p>

    <table
      role="presentation"
      width="100%"
      cellspacing="0"
      cellpadding="0"
      border="0"
      style="
        background-color:#EAF1F8;
        border-radius:8px;
        margin-bottom:24px;
      "
    >
      <tr>
        <td style="padding:20px;">

          <p style="margin:0 0 12px;font-size:14px;">
            <strong>Task:</strong>
            ${escapeHtml(data.taskTitle)}
          </p>

          <p style="margin:0 0 12px;font-size:14px;">
            <strong>Project:</strong>
            ${escapeHtml(data.projectName ?? "Independent task")}
          </p>

          <p style="margin:0 0 12px;font-size:14px;">
            <strong>Priority:</strong>
            ${escapeHtml(data.priority)}
          </p>

          <p style="margin:0 0 12px;font-size:14px;">
            <strong>Due date:</strong>
            ${escapeHtml(data.dueDate ?? "Not specified")}
          </p>

          <p style="margin:0;font-size:14px;">
            <strong>Assigned by:</strong>
            ${escapeHtml(data.assignedBy)}
          </p>

        </td>
      </tr>
    </table>

    <table
      role="presentation"
      cellspacing="0"
      cellpadding="0"
      border="0"
      align="center"
    >
      <tr>
        <td
          align="center"
          bgcolor="#082B57"
          style="border-radius:6px;"
        >
          <a
            href="${escapeHtml(data.taskUrl)}"
            style="
              display:inline-block;
              padding:13px 28px;
              color:#FFFFFF;
              font-size:14px;
              font-weight:bold;
              text-decoration:none;
            "
          >
            View Task
          </a>
        </td>
      </tr>
    </table>
  `;

  return renderEmailLayout(
    data.organizationName,
    data.logoUrl,
    content
  );
}


export function taskReassignedTemplate(
  data: TaskReassignedEmailData
): string {
  const content = `
    <h2 style="
      margin:0 0 16px;
      color:#082B57;
      font-size:23px;
    ">
      A task has been reassigned to you!
    </h2>

    <p style="
      margin:0 0 20px;
      font-size:15px;
      line-height:1.7;
    ">
      Hello ${escapeHtml(data.recipientName)},
      <br />
      A task has been reassigned to you.
      You are now responsible for completing it.
    </p>

    <table
      role="presentation"
      width="100%"
      cellspacing="0"
      cellpadding="0"
      border="0"
      style="
        background-color:#EAF1F8;
        border-radius:8px;
        margin-bottom:24px;
      "
    >
      <tr>
        <td style="padding:20px;">

          <p style="margin:0 0 12px;font-size:14px;">
            <strong>Task:</strong>
            ${escapeHtml(data.taskTitle)}
          </p>

          <p style="margin:0 0 12px;font-size:14px;">
            <strong>Project:</strong>
            ${escapeHtml(data.projectName ?? "Independent task")}
          </p>

          <p style="margin:0 0 12px;font-size:14px;">
            <strong>Priority:</strong>
            ${escapeHtml(data.priority)}
          </p>

          <p style="margin:0 0 12px;font-size:14px;">
            <strong>Due date:</strong>
            ${escapeHtml(data.dueDate ?? "Not specified")}
          </p>

          <p style="margin:0;font-size:14px;">
            <strong>Assigned by:</strong>
            ${escapeHtml(data.assignedBy)}
          </p>

        </td>
      </tr>
    </table>

    <table
      role="presentation"
      cellspacing="0"
      cellpadding="0"
      border="0"
      align="center"
    >
      <tr>
        <td
          align="center"
          bgcolor="#082B57"
          style="border-radius:6px;"
        >
          <a
            href="${escapeHtml(data.taskUrl)}"
            style="
              display:inline-block;
              padding:13px 28px;
              color:#FFFFFF;
              font-size:14px;
              font-weight:bold;
              text-decoration:none;
            "
          >
            View Task
          </a>
        </td>
      </tr>
    </table>
  `;

  return renderEmailLayout(
    data.organizationName,
    data.logoUrl,
    content
  );
}


export function taskCompletedTemplate(
  data: TaskCompletedEmailData
): string {
  const content = `
    <h2 style="
      margin:0 0 16px;
      color:#082B57;
      font-size:23px;
    ">
      Your task has been completed!
    </h2>

    <p style="
      margin:0 0 20px;
      font-size:15px;
      line-height:1.7;
    ">
      Hello ${escapeHtml(data.recipientName)},
      <br />
      Good news! The following task has been marked as completed.
    </p>

    <table
      role="presentation"
      width="100%"
      cellspacing="0"
      cellpadding="0"
      border="0"
      style="
        background-color:#EAF1F8;
        border-radius:8px;
        margin-bottom:24px;
      "
    >
      <tr>
        <td style="padding:20px;">

          <p style="margin:0 0 12px;font-size:14px;">
            <strong>Task:</strong>
            ${escapeHtml(data.taskTitle)}
          </p>

          <p style="margin:0 0 12px;font-size:14px;">
            <strong>Project:</strong>
            ${escapeHtml(data.projectName ?? "Independent task")}
          </p>

          <p style="margin:0;font-size:14px;">
            <strong>Completed by:</strong>
            ${escapeHtml(data.completedBy)}
          </p>

        </td>
      </tr>
    </table>

    <table
      role="presentation"
      cellspacing="0"
      cellpadding="0"
      border="0"
      align="center"
    >
      <tr>
        <td
          align="center"
          bgcolor="#082B57"
          style="border-radius:6px;"
        >
          <a
            href="${escapeHtml(data.taskUrl)}"
            style="
              display:inline-block;
              padding:13px 28px;
              color:#FFFFFF;
              font-size:14px;
              font-weight:bold;
              text-decoration:none;
            "
          >
            View Task
          </a>
        </td>
      </tr>
    </table>
  `;

  return renderEmailLayout(
    data.organizationName,
    data.logoUrl,
    content
  );
}



export function projectInvitationTemplate(
  data: ProjectInvitationEmailData
): string {
  const content = `
    <h2 style="
      margin:0 0 16px;
      color:#082B57;
      font-size:23px;
    ">
      You've been added to a project!
    </h2>

    <p style="
      margin:0 0 20px;
      font-size:15px;
      line-height:1.7;
    ">
      Hello ${escapeHtml(data.recipientName)},
      <br />
      You've been added as a member of a project.
      You can now collaborate with your team and work on project tasks.
    </p>

    <table
      role="presentation"
      width="100%"
      cellspacing="0"
      cellpadding="0"
      border="0"
      style="
        background-color:#EAF1F8;
        border-radius:8px;
        margin-bottom:24px;
      "
    >
      <tr>
        <td style="padding:20px;">

          <p style="margin:0 0 12px;font-size:14px;">
            <strong>Project:</strong>
            ${escapeHtml(data.projectName)}
          </p>

          <p style="margin:0;font-size:14px;">
            <strong>Invited by:</strong>
            ${escapeHtml(data.invitedBy)}
          </p>

        </td>
      </tr>
    </table>

    <table
      role="presentation"
      cellspacing="0"
      cellpadding="0"
      border="0"
      align="center"
    >
      <tr>
        <td
          align="center"
          bgcolor="#082B57"
          style="border-radius:6px;"
        >
          <a
            href="${escapeHtml(data.projectUrl)}"
            style="
              display:inline-block;
              padding:13px 28px;
              color:#FFFFFF;
              font-size:14px;
              font-weight:bold;
              text-decoration:none;
            "
          >
            View Project
          </a>
        </td>
      </tr>
    </table>
  `;

  return renderEmailLayout(
    data.organizationName,
    data.logoUrl,
    content
  );
}
