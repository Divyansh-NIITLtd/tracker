export interface User {
  id: string;
  email: string;
  password: string;
  name: string;
  role: 'ContentLead' | 'ID' | 'GD' | 'Leadership' | 'Admin';
  hoursPerWeek: number;
  hourlyRate: number; // Added for financial calculations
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

export interface Module {
  id: string;
  name: string;
  client: string;
  contentType: string;
  numModules: number;
  startDate: string;
  endDate: string;
  revenue?: number;
  vendorCosts?: number; // Manual entry
  toolCosts?: number;   // Manual entry
  budgetAlertThreshold?: number; // PRD: Sets a budget alert threshold
  revenueType?: 'Fixed' | 'RateCard'; // PRD: Selects revenue type: fixed amount or client-specific rate card
  selectedDeliverables?: string[];
  status: 'Draft' | 'Active' | 'On Hold' | 'Closed';
  confirmed: boolean;
  createdAt: string;
  useAiEstimation?: boolean;
  unitQuantity?: number;
  deliverableDependencies?: Record<string, string>;
  sequentialSubDeliverables?: Record<string, boolean>;
  sdm?: string;
  createdByUserId?: string;
}

export interface OverrunRequest {
  id: string;
  taskId: string;
  moduleId: string;
  userId: string;
  requestedHours: number; // The new total hours (or additional?) - Let's make it requested new total hours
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
  reworkCount?: number;   // Track number of times sent back for changes
  flaggedNoQa?: boolean;  // Task done without quality submission
}

export interface TimeLog {
  id: string;
  userId: string;
  date: string;
  entries: { taskId: string; hours: number; remarks?: string }[];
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

// --- SEED DATA ---

export const USERS: User[] = [
  { id: 'lead', email: 'contentlead@niit.com', password: 'cont123', name: 'Content Lead', role: 'ContentLead', hoursPerWeek: 40, hourlyRate: 50 },
  { id: 'joel', email: 'joel@niit.com', password: 'joel123', name: 'Joel Luis', role: 'ContentLead', hoursPerWeek: 40, hourlyRate: 50 },
  { id: 'sanjay', email: 'sanjay@niit.com', password: 'sanj123', name: 'Sanjay Bahri', role: 'ContentLead', hoursPerWeek: 40, hourlyRate: 50 },
  { id: 'mannu', email: 'mannu@niit.com', password: 'mann123', name: 'Mannu Talwar', role: 'ContentLead', hoursPerWeek: 40, hourlyRate: 50 },
  { id: 'leadership', email: 'shivani@niit.com', password: 'shiv123', name: 'Shivani', role: 'Leadership', hoursPerWeek: 40, hourlyRate: 60 },
  { id: 'admin', email: 'admin@niit.com', password: 'admi123', name: 'Admin', role: 'Admin', hoursPerWeek: 40, hourlyRate: 100 },

  // Spreadsheet Team Costs Users
  { id: 'nihar', email: 'nihar@niit.com', password: 'niha123', name: 'Nihar Choudhury', role: 'ID', hoursPerWeek: 40, hourlyRate: 375, employeeId: 'ID-01', type: 'FTE', dept: 'Auto', monthlyCTC: 66000, dailyCost: 3000 },
  { id: 'lijeesh', email: 'lijeesh@niit.com', password: 'lije123', name: 'Lijeesh Krishnan', role: 'ID', hoursPerWeek: 40, hourlyRate: 450, employeeId: 'ID-02', type: 'FTE', dept: 'Auto', monthlyCTC: 79200, dailyCost: 3600 },
  { id: 'ankit', email: 'ankit@niit.com', password: 'anki123', name: 'Ankit Dwivedi', role: 'ID', hoursPerWeek: 40, hourlyRate: 400, employeeId: 'ID-03', type: 'FTE', dept: 'Auto', monthlyCTC: 70400, dailyCost: 3200 },
  { id: 'namita', email: 'namita@niit.com', password: 'nami123', name: 'Namita Singh', role: 'ID', hoursPerWeek: 40, hourlyRate: 300, employeeId: 'ID-04', type: 'Retainer', dept: 'Non - Auto', monthlyCTC: 52800, dailyCost: 2400 },
  { id: 'pallavi', email: 'pallavi@niit.com', password: 'pall123', name: 'Pallavi Bedre', role: 'ID', hoursPerWeek: 40, hourlyRate: 300, employeeId: 'ID-05', type: 'Retainer', dept: 'Auto', monthlyCTC: 52800, dailyCost: 2400 },
  { id: 'meenakshi', email: 'meenakshi@niit.com', password: 'meen123', name: 'Meenakshi Viswakarma', role: 'ID', hoursPerWeek: 40, hourlyRate: 300, employeeId: 'ID-06', type: 'Retainer', dept: 'Auto', monthlyCTC: 52800, dailyCost: 2400 },
  { id: 'divya', email: 'divya@niit.com', password: 'divy123', name: 'Divya Dutta', role: 'ID', hoursPerWeek: 40, hourlyRate: 350, employeeId: 'ID-07', type: 'Retainer', dept: 'Auto', monthlyCTC: 61600, dailyCost: 2800 },
  { id: 'giselle', email: 'giselle@niit.com', password: 'gise123', name: 'Giselle Kinny', role: 'ID', hoursPerWeek: 40, hourlyRate: 400, employeeId: 'ID-08', type: 'Retainer', dept: 'West', monthlyCTC: 70400, dailyCost: 3200 },
  { id: 'suchitra', email: 'suchitra@niit.com', password: 'such123', name: 'Suchitra Sharma', role: 'GD', hoursPerWeek: 40, hourlyRate: 250, employeeId: 'GD-01', type: 'Retainer', dept: 'Auto', monthlyCTC: 44000, dailyCost: 2000 },
  { id: 'afroz', email: 'afroz@niit.com', password: 'afro123', name: 'Afroz Khan', role: 'GD', hoursPerWeek: 40, hourlyRate: 250, employeeId: 'GD-02', type: 'Retainer', dept: 'Auto', monthlyCTC: 44000, dailyCost: 2000 },
  { id: 'shweta', email: 'shweta@niit.com', password: 'shwe123', name: 'Shweta Kumari', role: 'GD', hoursPerWeek: 40, hourlyRate: 250, employeeId: 'GD-03', type: 'Retainer', dept: 'Auto', monthlyCTC: 44000, dailyCost: 2000 },
  { id: 'ankita_t', email: 'ankita@niit.com', password: 'anki123', name: 'Ankita Thakur', role: 'GD', hoursPerWeek: 40, hourlyRate: 250, employeeId: 'GD-04', type: 'Retainer', dept: 'Non - Auto', monthlyCTC: 44000, dailyCost: 2000 },
  { id: 'manoj_n', email: 'manoj_n@niit.com', password: 'mano123', name: 'Manoj Nayak', role: 'GD', hoursPerWeek: 40, hourlyRate: 250, employeeId: 'GD-05', type: 'Retainer', dept: 'Auto', monthlyCTC: 44000, dailyCost: 2000 },
  { id: 'zishan', email: 'zishan@niit.com', password: 'zish123', name: 'Zishan', role: 'GD', hoursPerWeek: 40, hourlyRate: 125, employeeId: 'GD-06', type: 'SOW', dept: 'Auto', monthlyCTC: 22000, dailyCost: 1000 },
  { id: 'vanshika', email: 'vanshika@niit.com', password: 'vans123', name: 'Vanshika Chawla', role: 'GD', hoursPerWeek: 40, hourlyRate: 312.5, employeeId: 'GD-07', type: 'SOW', dept: 'Auto', monthlyCTC: 55000, dailyCost: 2500 },
  { id: 'manoj_k', email: 'manoj_k@niit.com', password: 'mano123', name: 'Manoj Kumar', role: 'GD', hoursPerWeek: 40, hourlyRate: 312.5, employeeId: 'GD-08', type: 'SOW', dept: 'Auto', monthlyCTC: 55000, dailyCost: 2500 },
  { id: 'tapan', email: 'tapan@niit.com', password: 'tapa123', name: 'Tapan Bhandari', role: 'GD', hoursPerWeek: 40, hourlyRate: 250, employeeId: 'GD-09', type: 'SOW', dept: 'Auto', monthlyCTC: 44000, dailyCost: 2000 },
  { id: 'dilshad', email: 'dilshad@niit.com', password: 'dils123', name: 'Md Dilshad', role: 'GD', hoursPerWeek: 40, hourlyRate: 312.5, employeeId: 'GD-10', type: 'SOW', dept: 'Auto', monthlyCTC: 55000, dailyCost: 2500 },
  { id: 'talib', email: 'talib@niit.com', password: 'tali123', name: 'Abu Talib', role: 'GD', hoursPerWeek: 40, hourlyRate: 312.5, employeeId: 'GD-11', type: 'SOW', dept: 'Auto', monthlyCTC: 55000, dailyCost: 2500 },
  { id: 'jems', email: 'jems@niit.com', password: 'jems123', name: 'Jems Sharma', role: 'GD', hoursPerWeek: 40, hourlyRate: 250, employeeId: 'GD-12', type: 'SOW', dept: 'Auto', monthlyCTC: 44000, dailyCost: 2000 },
  { id: 'om', email: 'om@niit.com', password: 'om123', name: 'Om Vishvkarma', role: 'GD', hoursPerWeek: 40, hourlyRate: 187.5, employeeId: 'GD-13', type: 'SOW', dept: 'Auto', monthlyCTC: 33000, dailyCost: 1500 }
];

export const ODOO_MODULES: OdooModule[] = [
  {
    id: 'odoo1', name: 'Onboarding Essentials', client: 'Acme Corp', contentType: 'ILT',
    revenue: 150000, startDate: '2025-06-02', endDate: '2025-07-25',
    deliverables: ['HLDD', 'LDD', 'PPT', 'SME Review', 'Internal QA', 'Feedback Integration'],
  },
  {
    id: 'odoo2', name: 'Leadership Foundations', client: 'GlobalBank', contentType: 'ILT',
    revenue: 265000, startDate: '2025-06-09', endDate: '2025-08-15',
    deliverables: ['HLDD', 'LDD', 'PPT', 'Instructor Guide', 'Participant Workbook', 'SME Review', 'Internal QA', 'Feedback Integration'],
  },
  {
    id: 'odoo3', name: 'Compliance Refresh', client: 'HealthCo', contentType: 'ILT',
    revenue: 120000, startDate: '2025-06-16', endDate: '2025-07-18',
    deliverables: ['HLDD', 'LDD', 'PPT', 'Internal QA', 'Feedback Integration'],
  },
];

export const LEAVES: Leave[] = [];

export const DELIVERABLE_TEMPLATES: DeliverableTemplate[] = [
  { contentType: 'ILT', deliverable: 'HLDD', subDeliverable: 'HLDD', defaultHours: 4, roleRequired: 'ID' },
  { contentType: 'ILT', deliverable: 'LDD', subDeliverable: 'LDD', defaultHours: 4, roleRequired: 'ID' },
  { contentType: 'ILT', deliverable: 'PPT', subDeliverable: 'PPT Content Crafting', defaultHours: 64, roleRequired: 'ID' },
  { contentType: 'ILT', deliverable: 'PPT', subDeliverable: 'PPT Design', defaultHours: 8, roleRequired: 'GD' },
  { contentType: 'ILT', deliverable: 'Instructor Guide', subDeliverable: 'Instructor Guide', defaultHours: 16, roleRequired: 'ID' },
  { contentType: 'ILT', deliverable: 'Instructor Guide', subDeliverable: 'Instructor Guide - Design', defaultHours: 4, roleRequired: 'GD' },
  { contentType: 'ILT', deliverable: 'Participant Workbook', subDeliverable: 'Participant Workbook', defaultHours: 16, roleRequired: 'ID' },
  { contentType: 'ILT', deliverable: 'Participant Workbook', subDeliverable: 'Participant Workbook - Design', defaultHours: 4, roleRequired: 'GD' },
  { contentType: 'ILT', deliverable: 'Review', subDeliverable: 'SME Review', defaultHours: 16, roleRequired: 'ID' },
  { contentType: 'ILT', deliverable: 'Review', subDeliverable: 'Internal QA', defaultHours: 16, roleRequired: 'ID' },
  { contentType: 'ILT', deliverable: 'Review', subDeliverable: 'Feedback Integration', defaultHours: 16, roleRequired: 'ID' },
  { contentType: 'VILT', deliverable: 'HLDD', subDeliverable: 'HLDD', defaultHours: 4, roleRequired: 'ID' },
  { contentType: 'VILT', deliverable: 'LDD', subDeliverable: 'LDD', defaultHours: 4, roleRequired: 'ID' },
  { contentType: 'VILT', deliverable: 'PPT', subDeliverable: 'PPT Content Crafting', defaultHours: 64, roleRequired: 'ID' },
  { contentType: 'VILT', deliverable: 'PPT', subDeliverable: 'PPT Design', defaultHours: 8, roleRequired: 'GD' },
  { contentType: 'VILT', deliverable: 'Instructor Guide', subDeliverable: 'Instructor Guide', defaultHours: 16, roleRequired: 'ID' },
  { contentType: 'VILT', deliverable: 'Instructor Guide', subDeliverable: 'Instructor Guide - Design', defaultHours: 4, roleRequired: 'GD' },
  { contentType: 'VILT', deliverable: 'Participant Workbook', subDeliverable: 'Participant Workbook', defaultHours: 16, roleRequired: 'ID' },
  { contentType: 'VILT', deliverable: 'Participant Workbook', subDeliverable: 'Participant Workbook - Design', defaultHours: 4, roleRequired: 'GD' },
  { contentType: 'VILT', deliverable: 'SME Review', subDeliverable: 'SME Review', defaultHours: 16, roleRequired: 'ID' },
  { contentType: 'VILT', deliverable: 'Internal QA', subDeliverable: 'Internal QA', defaultHours: 16, roleRequired: 'ID' },
  { contentType: 'VILT', deliverable: 'Feedback Integration', subDeliverable: 'Feedback Integration', defaultHours: 16, roleRequired: 'ID' },
  { contentType: 'WBT L1', deliverable: 'HLDD', subDeliverable: 'HLDD', defaultHours: 4, roleRequired: 'ID' },
  { contentType: 'WBT L1', deliverable: 'LDD', subDeliverable: 'LDD', defaultHours: 4, roleRequired: 'ID' },
  { contentType: 'WBT L1', deliverable: 'Storyboarding', subDeliverable: 'Storyboarding', defaultHours: 16, roleRequired: 'ID' },
  { contentType: 'WBT L1', deliverable: 'Storyboarding', subDeliverable: 'WBT Templates', defaultHours: 8, roleRequired: 'GD' },
  { contentType: 'WBT L1', deliverable: 'WBT Creation', subDeliverable: 'WBT Development', defaultHours: 20, roleRequired: 'GD' },
  { contentType: 'WBT L1', deliverable: 'Storyboarding', subDeliverable: 'VO Scripts', defaultHours: 4, roleRequired: 'ID' },
  { contentType: 'WBT L1', deliverable: 'WBT Creation', subDeliverable: 'VO Recording - Machine', defaultHours: 8, roleRequired: 'GD' },
  { contentType: 'WBT L1', deliverable: 'WBT Creation', subDeliverable: 'Machine VO Integration', defaultHours: 8, roleRequired: 'GD' },
  { contentType: 'WBT L1', deliverable: 'WBT Creation', subDeliverable: 'VO Recording - Human', defaultHours: 16, roleRequired: 'GD' },
  { contentType: 'WBT L1', deliverable: 'WBT Creation', subDeliverable: 'Human VO Integration', defaultHours: 8, roleRequired: 'GD' },
  { contentType: 'WBT L1', deliverable: 'Review', subDeliverable: 'SME Review', defaultHours: 6, roleRequired: 'SME' },
  { contentType: 'WBT L1', deliverable: 'Review', subDeliverable: 'Internal QA', defaultHours: 8, roleRequired: 'ID' },
  { contentType: 'WBT L1', deliverable: 'Review', subDeliverable: 'Feedback Integration', defaultHours: 8, roleRequired: 'ID' },
  { contentType: 'WBT L2', deliverable: 'HLDD', subDeliverable: 'HLDD', defaultHours: 4, roleRequired: 'ID' },
  { contentType: 'WBT L2', deliverable: 'LDD', subDeliverable: 'LDD', defaultHours: 4, roleRequired: 'ID' },
  { contentType: 'WBT L2', deliverable: 'Storyboarding', subDeliverable: 'Storyboarding', defaultHours: 20, roleRequired: 'ID' },
  { contentType: 'WBT L2', deliverable: 'Storyboarding', subDeliverable: 'WBT Templates', defaultHours: 8, roleRequired: 'GD' },
  { contentType: 'WBT L2', deliverable: 'Storyboarding', subDeliverable: 'VO Scripts', defaultHours: 4, roleRequired: 'ID' },
  { contentType: 'WBT L2', deliverable: 'WBT Creation', subDeliverable: 'Asset Creation', defaultHours: 24, roleRequired: 'GD' },
  { contentType: 'WBT L2', deliverable: 'WBT Creation', subDeliverable: 'WBT Development', defaultHours: 30, roleRequired: 'GD' },
  { contentType: 'WBT L2', deliverable: 'WBT Creation', subDeliverable: 'VO Recording - Machine', defaultHours: 8, roleRequired: 'GD' },
  { contentType: 'WBT L2', deliverable: 'WBT Creation', subDeliverable: 'Machine VO Integration', defaultHours: 8, roleRequired: 'GD' },
  { contentType: 'WBT L2', deliverable: 'WBT Creation', subDeliverable: 'VO Recording - Human', defaultHours: 16, roleRequired: 'GD' },
  { contentType: 'WBT L2', deliverable: 'WBT Creation', subDeliverable: 'Human VO Integration', defaultHours: 8, roleRequired: 'GD' },
  { contentType: 'WBT L2', deliverable: 'Review', subDeliverable: 'SME Review', defaultHours: 6, roleRequired: 'SME' },
  { contentType: 'WBT L2', deliverable: 'Review', subDeliverable: 'Internal QA', defaultHours: 8, roleRequired: 'ID' },
  { contentType: 'WBT L2', deliverable: 'Review', subDeliverable: 'Feedback Integration', defaultHours: 8, roleRequired: 'ID' },
  { contentType: 'WBT L3', deliverable: 'HLDD', subDeliverable: 'HLDD', defaultHours: 4, roleRequired: 'ID' },
  { contentType: 'WBT L3', deliverable: 'LDD', subDeliverable: 'LDD', defaultHours: 4, roleRequired: 'ID' },
  { contentType: 'WBT L3', deliverable: 'Storyboarding', subDeliverable: 'Storyboarding', defaultHours: 36, roleRequired: 'ID' },
  { contentType: 'WBT L3', deliverable: 'Storyboarding', subDeliverable: 'WBT Templates', defaultHours: 8, roleRequired: 'GD' },
  { contentType: 'WBT L3', deliverable: 'Storyboarding', subDeliverable: 'VO Scripts', defaultHours: 4, roleRequired: 'ID' },
  { contentType: 'WBT L3', deliverable: 'WBT Creation', subDeliverable: 'Asset Creation', defaultHours: 40, roleRequired: 'GD' },
  { contentType: 'WBT L3', deliverable: 'WBT Creation', subDeliverable: 'WBT Development', defaultHours: 140, roleRequired: 'GD' },
  { contentType: 'WBT L3', deliverable: 'WBT Creation', subDeliverable: 'VO Recording - Machine', defaultHours: 8, roleRequired: 'GD' },
  { contentType: 'WBT L3', deliverable: 'WBT Creation', subDeliverable: 'Machine VO Integration', defaultHours: 8, roleRequired: 'GD' },
  { contentType: 'WBT L3', deliverable: 'WBT Creation', subDeliverable: 'VO Recording - Human', defaultHours: 16, roleRequired: 'GD' },
  { contentType: 'WBT L3', deliverable: 'WBT Creation', subDeliverable: 'Human VO Integration', defaultHours: 8, roleRequired: 'GD' },
  { contentType: 'WBT L3', deliverable: 'Review', subDeliverable: 'SME Review', defaultHours: 6, roleRequired: 'SME' },
  { contentType: 'WBT L3', deliverable: 'Review', subDeliverable: 'Internal QA', defaultHours: 8, roleRequired: 'ID' },
  { contentType: 'WBT L3', deliverable: 'Review', subDeliverable: 'Feedback Integration', defaultHours: 8, roleRequired: 'ID' },
  { contentType: '2D Videos L1', deliverable: 'Storyboarding', subDeliverable: 'Storyboarding', defaultHours: 4, roleRequired: 'ID' },
  { contentType: '2D Videos L1', deliverable: 'Video Creation', subDeliverable: 'Video Scripting - OST & VO', defaultHours: 4, roleRequired: 'ID' },
  { contentType: '2D Videos L1', deliverable: 'Video Creation', subDeliverable: 'Asset Creations', defaultHours: 8, roleRequired: 'GD' },
  { contentType: '2D Videos L1', deliverable: 'Video Creation', subDeliverable: 'Video Development', defaultHours: 12, roleRequired: 'GD' },
  { contentType: '2D Videos L1', deliverable: 'Internal QA', subDeliverable: 'Internal QA', defaultHours: 4, roleRequired: 'ID' },
  { contentType: '2D Videos L1', deliverable: 'Feedback Integration', subDeliverable: 'Feedback Integration', defaultHours: 8, roleRequired: 'ID' },
  { contentType: '2D Videos L2', deliverable: 'Storyboarding', subDeliverable: 'Storyboarding', defaultHours: 4, roleRequired: 'ID' },
  { contentType: '2D Videos L2', deliverable: 'Video Creation', subDeliverable: 'Video Scripting - OST & VO', defaultHours: 4, roleRequired: 'ID' },
  { contentType: '2D Videos L2', deliverable: 'Video Creation', subDeliverable: 'Asset Creations', defaultHours: 16, roleRequired: 'GD' },
  { contentType: '2D Videos L2', deliverable: 'Video Creation', subDeliverable: 'Video Development', defaultHours: 24, roleRequired: 'GD' },
  { contentType: '2D Videos L2', deliverable: 'Internal QA', subDeliverable: 'Internal QA', defaultHours: 4, roleRequired: 'ID' },
  { contentType: '2D Videos L2', deliverable: 'Feedback Integration', subDeliverable: 'Feedback Integration', defaultHours: 8, roleRequired: 'ID' },
  { contentType: '2D Videos L3', deliverable: 'Storyboarding', subDeliverable: 'Storyboarding', defaultHours: 4, roleRequired: 'ID' },
  { contentType: '2D Videos L3', deliverable: 'Video Creation', subDeliverable: 'Video Scripting - OST & VO', defaultHours: 4, roleRequired: 'ID' },
  { contentType: '2D Videos L3', deliverable: 'Video Creation', subDeliverable: 'Asset Creations', defaultHours: 24, roleRequired: 'GD' },
  { contentType: '2D Videos L3', deliverable: 'Video Creation', subDeliverable: 'Video Development', defaultHours: 32, roleRequired: 'GD' },
  { contentType: '2D Videos L3', deliverable: 'Internal QA', subDeliverable: 'Internal QA', defaultHours: 4, roleRequired: 'ID' },
  { contentType: '2D Videos L3', deliverable: 'Feedback Integration', subDeliverable: 'Feedback Integration', defaultHours: 8, roleRequired: 'ID' },
  { contentType: 'One Pager', deliverable: 'Storyboarding', subDeliverable: 'Storyboarding', defaultHours: 2, roleRequired: 'ID' },
  { contentType: 'One Pager', deliverable: 'Page Creation', subDeliverable: 'Content Crafting', defaultHours: 2, roleRequired: 'ID' },
  { contentType: 'One Pager', deliverable: 'Page Creation', subDeliverable: 'Page Design', defaultHours: 4, roleRequired: 'GD' },
  { contentType: 'One Pager', deliverable: 'Internal QA', subDeliverable: 'Internal QA', defaultHours: 1, roleRequired: 'ID' },
  { contentType: 'One Pager', deliverable: 'Feedback Integration', subDeliverable: 'Feedback Integration', defaultHours: 1, roleRequired: 'ID' },
  { contentType: 'Interactive PDF', deliverable: 'Storyboarding', subDeliverable: 'Storyboarding', defaultHours: 2, roleRequired: 'ID' },
  { contentType: 'Interactive PDF', deliverable: 'Content Crafting', subDeliverable: 'Content Crafting', defaultHours: 2, roleRequired: 'ID' },
  { contentType: 'Interactive PDF', deliverable: 'Page Design', subDeliverable: 'Page Design', defaultHours: 4, roleRequired: 'GD' },
  { contentType: 'Interactive PDF', deliverable: 'Internal QA', subDeliverable: 'Internal QA', defaultHours: 1, roleRequired: 'ID' },
  { contentType: 'Interactive PDF', deliverable: 'Feedback Integration', subDeliverable: 'Feedback Integration', defaultHours: 1, roleRequired: 'ID' },
  { contentType: 'Pocket Card/Guide', deliverable: 'Storyboarding', subDeliverable: 'Storyboarding', defaultHours: 1, roleRequired: 'ID' },
  { contentType: 'Pocket Card/Guide', deliverable: 'Content Crafting', subDeliverable: 'Content Crafting', defaultHours: 1, roleRequired: 'ID' },
  { contentType: 'Pocket Card/Guide', deliverable: 'Page Design', subDeliverable: 'Page Design', defaultHours: 3, roleRequired: 'GD' },
  { contentType: 'Pocket Card/Guide', deliverable: 'Internal QA', subDeliverable: 'Internal QA', defaultHours: 1, roleRequired: 'ID' },
  { contentType: 'Pocket Card/Guide', deliverable: 'Feedback Integration', subDeliverable: 'Feedback Integration', defaultHours: 1, roleRequired: 'ID' },
  { contentType: 'Question Banks', deliverable: 'MCQ Questions - 100', subDeliverable: 'Development of Questionnaire (Technical/ Behavioral)', defaultHours: 8, roleRequired: 'ID' },
  { contentType: 'Audio', deliverable: 'Scripting', subDeliverable: 'Scripting', defaultHours: 2, roleRequired: 'ID' },
  { contentType: 'Audio', deliverable: 'Recording', subDeliverable: 'Recording', defaultHours: 1, roleRequired: 'GD' },
  { contentType: 'Translation', deliverable: 'Script Translation', subDeliverable: 'Translating the Script - OST', defaultHours: 8, roleRequired: 'ID' },
  { contentType: 'Translation', deliverable: 'Script Translation', subDeliverable: 'Translating the Script - VO', defaultHours: 8, roleRequired: 'ID' },
  { contentType: 'Translation', deliverable: 'Internal QA', subDeliverable: 'Script Reviews', defaultHours: 4, roleRequired: 'SME' },
  { contentType: 'Translation', deliverable: 'Integration', subDeliverable: 'Integration of OST', defaultHours: 8, roleRequired: 'GD' },
  { contentType: 'Translation', deliverable: 'Integration', subDeliverable: 'Integration of VO', defaultHours: 8, roleRequired: 'GD' },
  { contentType: 'Translation', deliverable: 'Internal QA', subDeliverable: 'Integration Reviews', defaultHours: 4, roleRequired: 'ID' }
];

export const CONTENT_CREATION_EST = [
  { contentType: 'ILT', contentCategory: 'ILT', uom: 'Hr', standardUnit: 1, daysEst: 1, hoursEst: 21, newHoursEstAI: 21 },
  { contentType: 'VILT', contentCategory: 'VILT', uom: 'Hr', standardUnit: 1, daysEst: 1, hoursEst: 21, newHoursEstAI: 21 },
  { contentType: 'WBT L1', contentCategory: 'WBT', uom: 'Mins', standardUnit: 30, daysEst: 6, hoursEst: 118, newHoursEstAI: 59 },
  { contentType: 'WBT L2', contentCategory: 'WBT', uom: 'Mins', standardUnit: 30, daysEst: 9, hoursEst: 156, newHoursEstAI: 78 },
  { contentType: 'WBT L3', contentCategory: 'WBT', uom: 'Mins', standardUnit: 30, daysEst: 25, hoursEst: 298, newHoursEstAI: 149 },
  { contentType: '2D Videos L1', contentCategory: '2D Videos', uom: 'Mins', standardUnit: 1, daysEst: 2, hoursEst: 40, newHoursEstAI: 4 },
  { contentType: '2D Videos L2', contentCategory: '2D Videos', uom: 'Mins', standardUnit: 1, daysEst: 3, hoursEst: 60, newHoursEstAI: 6 },
  { contentType: '2D Videos L3', contentCategory: '2D Videos', uom: 'Mins', standardUnit: 1, daysEst: 5, hoursEst: 76, newHoursEstAI: 8 },
  { contentType: 'One Pager', contentCategory: 'One Pager', uom: 'Pages', standardUnit: 1, daysEst: 0.5, hoursEst: 10, newHoursEstAI: 1 },
  { contentType: 'Interactive PDF', contentCategory: 'Interactive PDF', uom: 'Pages', standardUnit: 1, daysEst: 0.5, hoursEst: 10, newHoursEstAI: 1 },
  { contentType: 'Pocket Card/Guide', contentCategory: 'Pocket Card/Guide', uom: 'Pages', standardUnit: 1, daysEst: 0.5, hoursEst: 7, newHoursEstAI: 0.5 },
  { contentType: 'Question Banks', contentCategory: 'Question Banks', uom: 'Questions', standardUnit: 100, daysEst: 4, hoursEst: 8, newHoursEstAI: 0.8 },
  { contentType: 'Audio', contentCategory: 'Audio', uom: 'Mins', standardUnit: 1, daysEst: 1, hoursEst: 3, newHoursEstAI: 0.3 },
  { contentType: 'Translation', contentCategory: 'Translation', uom: 'Words', standardUnit: 1000, daysEst: 0.16, hoursEst: 40, newHoursEstAI: 4 },
];

import * as fs from 'fs';
import * as path from 'path';

export const modules: Module[] = [];
export const tasks: Task[] = [];
export const timeLogs: TimeLog[] = [];
export const submissions: Submission[] = [];
export const overrunRequests: OverrunRequest[] = [];

let taskIdCounter = 1;
let moduleIdCounter = 1;
let logIdCounter = 1;
let submissionIdCounter = 1;
let overrunRequestIdCounter = 1;

export function nextTaskId() { return `task-${taskIdCounter++}`; }
export function nextModuleId() { return `proj-${moduleIdCounter++}`; }
export function nextLogId() { return `log-${logIdCounter++}`; }
export function nextSubmissionId() { return `sub-${submissionIdCounter++}`; }
export function nextOverrunRequestId() { return `ovr-${overrunRequestIdCounter++}`; }

const isVercel = !!process.env.VERCEL;
const DB_FILE = isVercel
  ? path.join('/tmp', 'db.json')
  : path.join(__dirname, 'db.json');

export function saveDb() {
  const data = {
    modules,
    tasks,
    timeLogs,
    submissions,
    overrunRequests,
  };
  fs.writeFileSync(DB_FILE, JSON.stringify(data, null, 2), 'utf-8');
}

export function loadDb() {
  if (isVercel && !fs.existsSync(DB_FILE)) {
    const bundledDbPath = path.join(__dirname, 'db.json');
    if (fs.existsSync(bundledDbPath)) {
      try {
        fs.copyFileSync(bundledDbPath, DB_FILE);
        console.log('Copied bundled db.json to /tmp/db.json');
      } catch (err) {
        console.error('Failed to copy bundled db.json to /tmp:', err);
      }
    }
  }

  if (fs.existsSync(DB_FILE)) {
    try {
      const content = fs.readFileSync(DB_FILE, 'utf-8');
      const data = JSON.parse(content);

      modules.length = 0;
      modules.push(...(data.modules || []));

      tasks.length = 0;
      tasks.push(...(data.tasks || []));

      timeLogs.length = 0;
      timeLogs.push(...(data.timeLogs || []));

      submissions.length = 0;
      submissions.push(...(data.submissions || []));

      overrunRequests.length = 0;
      overrunRequests.push(...(data.overrunRequests || []));

      // Update counters based on loaded IDs
      const parseId = (prefix: string, id: string) => {
        const num = parseInt(id.replace(prefix, ''), 10);
        return isNaN(num) ? 0 : num;
      };

      taskIdCounter = Math.max(taskIdCounter, ...tasks.map(t => parseId('task-', t.id) + 1), 1);
      moduleIdCounter = Math.max(moduleIdCounter, ...modules.map(p => parseId('proj-', p.id) + 1), 1);
      logIdCounter = Math.max(logIdCounter, ...timeLogs.map(l => parseId('log-', l.id) + 1), 1);
      submissionIdCounter = Math.max(submissionIdCounter, ...submissions.map(s => parseId('sub-', s.id) + 1), 1);
      overrunRequestIdCounter = Math.max(overrunRequestIdCounter, ...overrunRequests.map(r => parseId('ovr-', r.id) + 1), 1);

      console.log('Loaded database from db.json. Modules:', modules.length, 'Tasks:', tasks.length);
    } catch (err) {
      console.error('Error loading DB:', err);
    }
  }
}

// Automatically load database on start
loadDb();

 