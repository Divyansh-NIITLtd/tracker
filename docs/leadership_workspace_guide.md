# Leadership Workspace: Comprehensive Walkthrough & User Guide

## 1. Overview & Purpose
The **Leadership Workspace** is a high-density, centralized dashboard system tailored specifically for leadership, executive, and administrative roles. It provides visibility into consolidated portfolio metrics, financial growth trends, operational performance, and resource costs.

By compiling database entries and Excel data sheets into dynamic visual models, the Leadership Workspace assists in critical decision-making regarding:
*   **Revenue & Financial Health**: Monitoring monthly/quarterly P&L, gross margins, growth rate, and profitability.
*   **Resource Management & Allocations**: Managing salary costs, hourly attribution, billing attribution, and vendor budgets.
*   **Client & Project Health**: Reviewing profitability per client, individual designer performance scorecards, and tracking deliverables.

---

## 2. Target Roles & Access Permissions
Access to this workspace is strictly controlled via role-based access configurations:
*   **Leadership / Executive**: Full read-only access to all dashboards, P&L statements, and project trackers.
*   **Admin**: Unrestricted read/write access. Admins can view all dashboards and perform write operations like adding/deleting team members, software licenses, vendor costs, and custom allocation costs.
*   **Other Roles (SDM, ID, GD)**: Blocked from entering this workspace to ensure financial confidentiality.

---

## 3. Core Pages & Dashboards Breakdown

The Leadership Workspace consists of eight dedicated tabs:

```mermaid
graph TD
    subgraph Leadership Workspace
        D[Portfolio Dashboard]
        CD[Client Dashboard]
        PT[Project Tracker]
        IP[Individual Performance]
        MPL[Monthly P&L]
        TC[Team Cost]
        TOC[Tool Cost]
        AC[Access Control / Cost Setup]
    end
```

### 1. Portfolio Dashboard (`/dashboard`)
*   **Purpose**: Provides a high-level overview of the organization’s overall financial and project delivery status.
*   **Interactive Controls**:
    *   *Quarter Filter*: Select a specific fiscal quarter (e.g., Q1 FY26: Apr-Jun, Q2 FY26: Jul-Sep).
    *   *Month Filter*: Dynamically filters down to specific months.
*   **Key KPIs & Metrics**:
    *   **Total Revenue**: FY 2026-27 accumulated revenue.
    *   **Total Cost**: Sum of FTE salaries, SOW contracts, tool subscriptions, and vendor costs.
    *   **Gross Profit**: Consolidated gross profit margin (`Revenue - Total Cost`).
    *   **Profit Margin (%)**: Profitability percentage ratio.
    *   **Active Projects**: Count of ongoing project pipelines.
*   **Visualizations**: Includes the **Monthly Financial Growth Trend** chart showing revenue vs. total cost as bars, with gross profit plotted as a line trend.
*   **Monthly P&L Summary Table**: Breaks down each month with columns for Revenue, Team Cost, Vendor Cost, Tool Cost, Total Cost, Gross Profit, Profit Margin (%), and Projects Delivered.

### 2. Client Dashboard (`/client-dashboard`)
*   **Purpose**: Aggregates financials per client to highlight client-level profitability, excluding internal administrative meetings (`P000`).
*   **Key Columns**:
    *   *Client*: The client name.
    *   *Revenue*: Sum of contract values for the client.
    *   *Total Costs*: Sum of team costs, vendor costs, and other costs attributed to the client.
    *   *Gross Profit & Profit Margin (%)*: Revenue minus total cost, and the resulting percentage margin.
    *   *Projects Delivered*: Count of completed projects out of total projects.

### 3. Project Tracker (`/project-tracker`)
*   **Purpose**: A spreadsheet-style grid containing every active, completed, or planned project in the system.
*   **Filters**: Search by ID/Title/SDM, filter by Status, and filter by Client.
*   **Key Columns**:
    *   *ID & Project Title*: The project code and name.
    *   *Delivery Dates*: Start Date, Target Deadline, and Actual Delivery Date.
    *   *Hours Metrics*: Planned hours vs. Actual hours logged, with an **Efficiency %** rating.
    *   *Cost Metrics*: Detailed breakdown of Team Cost, Vendor Cost, Other Cost, and Total Cost.
    *   *Profitability*: Profit margin generated specifically by the project.
*   **Budget Alerts**: Highlights a warning indicator in red if the total cost of a project exceeds its pre-configured **Budget Alert Threshold**.

### 4. Individual Performance (`/individual-performance`)
*   **Purpose**: Displays a detailed scorecard of each designer (Instructional Designer - ID, Graphic Designer - GD).
*   **Metrics Tracked**:
    *   *Projects Completed*: Total deliverables completed.
    *   *Total Hours & Average Hours/Project*: Hours logged in timecards.
    *   *Revenue Generated & Cost CTC*: Revenue attributed to their work vs. their CTC cost.
    *   *Revenue-to-Cost Ratio*: Efficiency ratio (`Revenue Generated / CTC Cost`).
    *   *Avg Quality Score*: 1–10 quality rating based on QA audits.
    *   *On-Time Rate (%) & Rework Rate (%)*: Timeliness of submissions vs. the volume of feedback loops.
    *   *Performance Rating*: Automatically calculated rating based on revenue-to-cost ratio and quality score (e.g., *Outstanding*, *Exceeds Expectations*, *Meets Expectations*, *Needs Improvement*).

### 5. Monthly P&L (`/monthly-pl`)
*   **Purpose**: The official profit and loss ledger sheet imported directly from financial sheets.
*   **Structure**: Highlights a month-by-month breakdown of revenues, FTE retainer costs, SOW costs, team salaries, vendor expenses, software license costs, total costs, net profit margins, and month-over-month growth rates.

### 6. Team Cost (`/team-cost`)
*   **Purpose**: Shows FTE and contractor salaries, calculated daily/hourly costs, and revenue attribution.
*   **Key Fields**:
    *   *Employee Name & Role*: Designer, Content Lead, etc.
    *   *Department & FTE Type*: Auto department and employment status (FTE/Contractor).
    *   *Annual CTC / Monthly CTC*: Salary cost to company.
    *   *Daily & Hourly Cost*: Calculated using a standard 22-day working month and 8-hour workday.
    *   *Revenue Attribution*: The direct value billed/attributed to that resource's efforts.

### 7. Tool Cost (`/tool-cost`)
*   **Purpose**: Records software license costs (e.g., Adobe Creative Cloud, Storyline, Figma) used by the team.
*   **Key Actions**:
    *   *Add Software Licence*: Admins can register new tools with License count, Cost per license, and Remarks.
    *   *Remove Licence*: Instantly remove a tool licensing record.
    *   *Aggregated Metrics*: Tracks Total Monthly License Costs and Projected Annual Software Spend.

### 8. Cost Setup & Access Control (`/access-control`)
*   **Purpose**: A management portal divided into two sub-tabs:
    1.  **Member Setup**: Create and add new team members, specifying their name, role, department, employment type (FTE/Contractor), monthly CTC, and billing attribution values. It also allows removing members from the directory.
    2.  **Vendor Setup**: Add and configure vendor costs. Admins can enter Vendor Name, target Client Name, target Project ID, Contract Cost, and Remarks to update project-level subcontractor costs.

---

## 4. Financial Glossary & Terminology

> [!NOTE]
> Understanding the following financial abbreviations and equations is essential for interpreting Leadership reports:

*   **FTE (Full-Time Equivalent)**: Standard full-time employees, counted as contributing 40 hours per week.
*   **CTC (Cost to Company)**: Cumulative salary packages including base pay, benefits, and insurance.
*   **SOW Cost (Statement of Work)**: Project-based contract costs paid to external agencies or freelancers.
*   **Revenue Attribution**: The financial value mapped to a designer's deliverables.
*   **Hourly Cost Calculation**: `(Monthly CTC / 22 Days) / 8 Hours`. Used to compute project cost attribution based on timecard hours.
*   **Profit Margin**: `(Revenue - Total Cost) / Revenue`.
*   **Efficiency %**: `(Planned Hours / Actual Hours) * 100`. A rating > 100% means the project was completed in fewer hours than estimated.
