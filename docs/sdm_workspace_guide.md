# SDM Workspace: Software Delivery Manager & Content Lead Guide

## 1. Overview & Purpose
The **SDM Workspace** (Software Delivery Manager / Content Lead Workspace) is the operational engine of the ContentOps platform. It is designed to assist delivery managers in planning course modules, balancing designer workloads, auditing deliverable quality, and tracking team execution metrics in real-time.

---

## 2. Target Roles & Access Permissions
*   **Content Lead / SDM**: Full write and administrative access. Managers can configure projects, balance team capacity, log leave schedules, and perform QA reviews.
*   **Admin**: Unrestricted access to all views and administrative overrides.
*   **Instructional & Graphic Designers (ID & GD)**: Restricted from these pages. Attempting to access these URLs will redirect them to their respective team workspace pages.

---

## 3. Core Pages & Functions Breakdown

```mermaid
flowchart TD
    M[Project Modules Configuration] -->|Auto Task Generation & Load Balancing| D[Draft Tasks Allocation]
    D -->|Confirmation| C[Active Project Tracking]
    C -->|Submissions| Q[Quality Assurance Auditing]
    Q -->|Performance Scores & Reworks| ME[Team Workload Metrics]
    ME -->|Feedback Loop| B[Bandwidth Planning & Leave Scheduler]
```

### 1. Project Modules (`/modules`)
This page is the starting point of the course content pipeline. It has two primary operational states: **Configuration Mode** and **Execution Dashboard**.

#### A. New Module Configuration Form
When establishing a new project, managers configure the following:
*   **Name & Client**: The title of the course module and the target client.
*   **Content Type**: Categorized types (e.g., standard formats matching estimation templates).
*   **Suggested Start & End Dates**: The timeline boundaries for the deliverables.
*   **Suggested Revenue**: Estimated or contracted billing values.
*   **Deliverables Checklist**: Checkboxes representing deliverables (e.g., *HLDD (High-Level Design Document)*, *LDD (Low-Level Design Document)*, *Review*, *QA*, or custom tasks).
*   **Effort Estimation engine**:
    *   *AI / Standard Estimation*: Computes required task hours based on standard templates multiplied by standard unit quantities.
    *   *Draft Generation*: Pressing **Generate Plan** triggers a load-balancing algorithm that automatically splits deliverables into 8-hour daily sub-deliverable parts and assigns them to the least-allocated available designers.

#### B. Plan Confirmation Panel
Before committing a project, managers review a preview:
*   **Table & Gantt Views**: Interactive visual schedules indicating chronological bar charts of deliverables.
*   **Task Adjustments**: Managers can edit task names, change estimated hours, reassign tasks to different team members or external Subject Matter Experts (SMEs), and shift due dates.
*   **Date Overrun Validation**: The system prevents confirmation if any task is scheduled beyond the project's Suggested End Date. A warning banner highlights exceeding tasks until dates are resolved.
*   **Confirm Plan**: Finalizing pushes the tasks to designers' active task boards.

#### C. Confirmed Modules Grid
Once confirmed, modules appear on the dashboard tracking:
*   *Status Badge*:
    *   `Draft`: Planning phase.
    *   `Active`: Confirmed and ongoing.
    *   `At Risk`: Active tasks are due within 3 days and remain incomplete.
    *   `Delayed`: Contains overdue tasks.
    *   `Completed`: All tasks marked 'Done'.
*   *Progress Bar*: Dynamic percentage of tasks marked 'Done'.
*   *Financials*: Tracks Estimated Revenue vs. Actual Cost Spent.

---

### 2. Team Bandwidth Planner (`/bandwidth`)
A visual dashboard used to balance the workloads of Instructional Designers (IDs) and Graphic Designers (GDs) and handle resource leaves.

*   **Capacity Windows**: Toggle calendar windows between **1 Week**, **2 Weeks**, or **4 Weeks (Month)**.
*   **Allocation Table**: Shows:
    *   *FTE Details*: Name, role, and base hourly capacity.
    *   *Net Capacity*: Total working hours available (`Base hours - Overlapping Leave hours`).
    *   *Hours Allocated*: Total estimated hours for active tasks assigned in the window.
    *   *Utilisation Rate (%)*: `(Hours Allocated / Net Capacity) * 100`.
    *   *Status Badges*:
        *   `Available`: Well below limit.
        *   `Optimal Load`: 80% to 100% capacity utilization.
        *   `Overallocated Conflict`: Exceeds 100% capacity (triggers a red flashing warning).
        *   `On Leave`: Net capacity is zero due to logged leaves.
*   **Leave Management**:
    *   *Log Team Leave*: Form to record team leaves by selecting the member, start date, and end date. This automatically updates net capacity and utilization rates.
    *   *Active Leave Schedule*: Interactive list of upcoming logs with a delete trigger to remove leave records.

---

### 3. Quality Assurance Reviews (`/quality`)
The clearinghouse for all designer deliverables. Submissions made by designers route here.

*   **Pending QA Tab**: Lists all submissions marked *Pending* or *In Review*.
*   **Auditing Actions**:
    *   Managers can view designer-uploaded file names, submission notes, and review timestamps.
    *   *Review Decision*: Set status to `Approved` or `Changes Required`.
*   **Mandatory Quality Criteria**:
    > [!IMPORTANT]
    > To prevent incomplete reviews, the platform enforces:
    > 1. A valid **Quality Score (1-10)** must be entered when marking a submission as *Approved* or *Changes Required*.
    > 2. Written **Feedback Assessment** is mandatory for completion.
*   **Reviewed Tab**: A read-only historical ledger showing completed quality audits.

---

### 4. Team Workload Metrics (`/metrics`)
An analytics panel assessing the performance, efficiency, and quality patterns of individual team members.

*   **Filters**: Filter metrics by Team Member Name, Role (ID vs GD), and Timeframe (Weekly, Monthly, Quarterly, Yearly).
*   **Key Performance Metrics**:
    *   **Tasks Done**: Total tasks completed in the selected timeframe.
    *   **Avg Quality**: Mean QA score (out of 10) awarded to their deliverables.
    *   **Rework Instances**: Total count of iterations marked *Changes Required*. High counts highlight training or quality gaps.
    *   **Hours Logged vs. Estimated Ratio**: Visual ratio highlighting task estimation accuracy.
    *   **On-Time Rate**: The percentage of deliverables submitted on or before their due date.

---

## 4. Key Workflows for Content Leads

### Workflow A: Scheduling a New Course Module
1. Navigate to **Projects** (`/modules`) and click **New Module Configuration**.
2. Enter the course parameters and select required deliverables.
3. Click **Generate Plan** to launch the automated scheduler.
4. Review the generated schedule. If tasks overlap or a designer is overloaded, click the assignee dropdown to swap resources or adjust dates.
5. Once all validations pass, click **Confirm Plan** to distribute the tasks.

### Workflow B: Managing Capacity During Designer Absence
1. When a team member requests time off, go to **Team Bandwidth** (`/bandwidth`).
2. Fill out the **Log Team Leave** form.
3. Review the **Team Allocation Breakdown** table. If the leave creates a red `Overallocated Conflict` for that designer's remaining days, expand their row to identify conflicting tasks.
4. Go to the **Projects** page or task boards to reassign those specific deliverables to available team members.
