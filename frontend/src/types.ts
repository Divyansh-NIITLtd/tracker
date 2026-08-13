export type Role = 'ContentLead' | 'ID' | 'GD' | 'Leadership' | 'Admin';

export interface User {
  id: string;
  email: string;
  name: string;
  role: Role;
  hoursPerWeek: number;
  hourlyRate: number; // Added for financial costing
  type?: 'FTE' | 'Retainer' | 'SOW';
  dept?: string;
  monthlyCTC?: number;
  dailyCost?: number;
  employeeId?: string;
}

export interface OdooModule {
  id: string;
  name: string;
  client: string;
  contentType: string;
  revenue: number;
  startDate: string;
  endDate: string;
  deliverables?: string[];
}

export interface Leave {
  userId: string;
  startDate: string;
  endDate: string;
}

export interface DeliverableTemplate {
  contentType: string;
  deliverable: string;
  subDeliverable: string;
  defaultHours: number;
  roleRequired: 'ID' | 'GD' | 'SME';
}

export interface ContentCreationEst {
  contentType: string;
  contentCategory: string;
  uom: string;
  standardUnit: number;
  daysEst: number;
  hoursEst: number;
  newHoursEstAI: number;
}

export interface Client {
  id: string;
  name: string;
  createdAt: string;
  industry?: string;
  contactPerson?: string;
  contactEmail?: string;
  notes?: string;
  plannedRevenue?: number;
  actualRevenue?: number;
  totalCost?: number;
  plannedGrossProfit?: number;
  actualGrossProfit?: number;
  plannedMarginPercent?: number;
  actualMarginPercent?: number;
  delivered?: number;
}

export interface Module {
  id: string;
  name: string;
  client: string;
  contentType: string;
  numModules: number;
  startDate: string;
  endDate: string;
  revenue?: number;
  plannedRevenue?: number;
  actualRevenue?: number;
  estimatedDuration?: number;
  actualDuration?: number;
  vendorCosts?: number; // Added for manual costing
  toolCosts?: number;   // Added for manual costing
  budgetAlertThreshold?: number; // PRD: Sets a budget alert threshold
  revenueType?: 'Fixed' | 'RateCard'; // PRD: Selects revenue type: fixed amount or client-specific rate card
  selectedDeliverables?: string[];
  status: string;
  confirmed: boolean;
  createdAt: string;
  useAiEstimation?: boolean;
  unitQuantity?: number;
  deliverableDependencies?: Record<string, string>;
  sequentialSubDeliverables?: Record<string, boolean>;
  sdm?: string;
  createdByUserId?: string;
  ownerId?: string;
}

export function canUserEditModule(module: Module | null | undefined, user: User | null): boolean {
  if (!module || !user) return false;

  // Leadership / Admin users can edit all modules
  if (user.role === 'Leadership' || user.role === 'Admin') return true;

  // Non-lead roles (ID, GD) cannot edit modules
  if (user.role !== 'ContentLead' && (user.role as string) !== 'SDM') return false;

  // If module has ownerId, check against user.id
  if (module.ownerId) {
    if (module.ownerId === user.id) return true;
  }

  // If module has createdByUserId specified, match with user.id
  if (module.createdByUserId) {
    if (module.createdByUserId === user.id) return true;
  }

  // If module has sdm specified, match against user name
  if (module.sdm) {
    const sdmName = module.sdm.trim().toLowerCase();
    const userName = user.name.trim().toLowerCase();
    if (sdmName === userName) return true;
    if (sdmName.includes(userName) || userName.includes(sdmName)) return true;
  }

  // If neither is set (unassigned / legacy module), allow SDM to view/edit and claim it
  if (!module.sdm && !module.createdByUserId && !module.ownerId) return true;

  return false;
}

export interface OverrunRequest {
  id: string;
  taskId: string;
  moduleId: string;
  userId: string;
  requestedHours: number;
  justification: string;
  status: 'Pending' | 'Approved' | 'Rejected';
  createdAt: string;
}

export interface Task {
  id: string;
  moduleId: string;
  deliverable: string;
  subDeliverable: string;
  assignedUserId: string;
  estimatedHours: number;
  dueDate: string;
  status: 'To Do' | 'In Progress' | 'Done';
  smeName?: string;
  qualityScore?: number;
  qualityFeedback?: string;
  completedAt?: string;
  reworkCount?: number;     // Track number of times sent back
  flaggedNoQa?: boolean;    // Flagged if marked complete without review
}

export interface TimeLogEntry {
  taskId: string;
  hours: number;
  remarks?: string;
}

export interface TimeLog {
  id: string;
  userId: string;
  date: string;
  entries: TimeLogEntry[];
  notes: string;
  submittedAt: string;
}

export interface Submission {
  id: string;
  taskId: string;
  moduleId: string;
  userId: string;
  deliverable: string;
  subDeliverable: string;
  fileName: string;
  sharePointUrl?: string;
  notes?: string;
  submittedAt: string;
  qaStatus: 'Pending' | 'In Review' | 'Approved' | 'Changes Required';
  qaScore?: number;
  qaFeedback?: string;
  reviewedAt?: string;
}

export interface ModuleSummary extends Module {
  totalTasks: number;
  doneTasks: number;
  pctComplete: number;
  plannedHours: number;
  loggedHours: number;
  avgQuality: number | null;
  daysToDeadline: number;
}

export interface UserSummary {
  userId: string;
  name: string;
  role: string;
  hoursAssigned: number;
  hoursLogged: number;
  hoursPerWeek: number;
  utilisation: number;
  employeeId?: string;
  type?: 'FTE' | 'Retainer' | 'SOW';
  dept?: string;
  monthlyCTC?: number;
  dailyCost?: number;
  hourlyRate?: number;
}
 