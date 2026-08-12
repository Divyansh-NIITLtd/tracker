# Team Workspace: Designer & Workspace User Guide

## 1. Overview & Purpose
The **Team Workspace** is the daily interface for **Instructional Designers (IDs)** and **Graphic Designers (GDs)**. It is structured to help designers manage their assigned deliverables, record daily time logs, calendar schedules, and submit their work for quality audits.

---

## 2. Target Roles & Access Permissions
*   **Instructional Designer (ID)** & **Graphic Designer (GD)**: Direct access. They are automatically directed to this workspace upon logging into the platform.
*   **Admin**: Access to this workspace for testing and auditing purposes.
*   **Leadership / Executive**: Restricted from accessing this area.

---

## 3. Core Pages & Functions Breakdown

```mermaid
stateDiagram-v2
    [*] --> Ongoing: Task Assigned
    Ongoing --> InReview: Submit Work for QA
    InReview --> Approved: Quality Lead Approves (Score >= 6)
    InReview --> ChangesRequired: Quality Lead Rejects (Rework Loop)
    ChangesRequired --> Ongoing: Revise & Resubmit
    Approved --> [*]: Complete
```

### 1. My Daily Tasks (`/my-tasks`)
The primary Kanban board where designers track their active queue:
*   **Columns Layout**:
    *   *Ongoing*: Active tasks that are currently being worked on.
    *   *In Review*: Deliverables that have been submitted and are awaiting QA review.
    *   *Overdue*: Tasks whose target due dates have passed and remain incomplete.
*   **Task Card Attributes**:
    *   *Client & Module Labels*: The specific corporate client and course module.
    *   *Deliverable Name*: The title of the sub-deliverable.
    *   *Due Date*: Displayed in red if the task is overdue.
    *   *Priority Tags*: Highlighted as **P1** (Highest), **P2**, or **P3** based on proximity to the deadline.
    *   *Time Tracking Ratio*: Current logged hours vs. estimated allocation (e.g., `4h / 8h`).
*   **Log Time Modal**: Clicking any task card opens this modal, allowing designers to select a date, input hours spent, and save the entry.

---

### 2. My Submissions & Reviews (`/my-submissions`)
The ledger where designers manage deliverables and review QA feedback:
*   **Filters**: Filter by Client Name and search by Module Name or Deliverable.
*   **Submitting Deliverables**:
    *   Click **Submit Work** on an active task.
    *   Select the file to upload. The platform automatically records the file metadata and registers the SharePoint URL record.
    *   Include optional notes for the reviewer (e.g., context, specific design decisions, questions).
*   **QA Tracking**:
    *   *QA Status*: Displays `Pending`, `In Review`, `Approved`, or `Changes Required`.
    *   *QA Score*: Quality score out of 10.
    *   *QA Feedback*: Reviewer assessment notes.
    *   *Resubmissions*: If marked `Changes Required`, the submission button reactivates as **Resubmit** so designers can upload revised versions.

---

### 3. My Work Calendar (`/my-calendar`)
A calendar dashboard displaying scheduled deadlines.

*   **View Toggles**: Switch between **Month View** and **Week View**.
*   **Month View**:
    *   Grid format showing calendar days.
    *   Days with deliverables display task counts and color-coded tags indicating task statuses (Green for Done, Orange for In Progress, Gray for Todo).
    *   Selecting a day displays a list of due tasks underneath the calendar with details.
*   **Week View**:
    *   A 7-day column view displaying the full title, client, estimated hours, and status of every scheduled task for each day of the week.

---

### 4. My Previous Logs (`/my-time-logs`)
A list of all historically recorded time entries.
*   **Contents**: Lists dates, project descriptions, logged hours, and category labels.
*   **Functions**: Helps designers verify their monthly timesheets and exports lists for validation.

---

### 5. Log Meeting / Ad-Hoc Time
Located in the upper right header of the layout:
*   **Purpose**: Records hours not tied to a specific project deliverable (e.g., team syncs, standups, general admin, training, or client calls).
*   **Process**: Click **Log Meeting / Ad-Hoc**, select date, enter hours, add notes, and save.

---

## 4. Key Workflows for Designers

### Workflow A: Logging Hours and Updating Progress
1. Open **My Daily Tasks** (`/my-tasks`).
2. Click on the task card you are working on.
3. In the **Log Time** modal, select the date, enter hours worked, and click **Save Time Entry**.
4. The card's time ratio (e.g., `⏱️ 2h / 8h`) will automatically update to reflect the new entry.

### Workflow B: Submitting a Finished Deliverable
1. Go to **My Submissions** (`/my-submissions`).
2. Locate the completed task and click **Submit Work**.
3. Select your deliverable file (the name will be recorded).
4. Add any relevant notes for the reviewer in the text area.
5. Click **Submit for QA**. The task's status will update to `Pending` and shift to the **In Review** column on your task board.

### Workflow C: Handling a "Changes Required" Revision
1. If a Quality Lead requests edits, you will receive a notification, and the task will revert to **Ongoing**.
2. Go to **My Submissions** (`/my-submissions`) to read the QA score and reviewer feedback.
3. Complete the requested edits.
4. Click **Resubmit** in the submissions table, upload the updated file, and send it back to the reviewer.
