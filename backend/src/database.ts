import mongoose from 'mongoose';
import dotenv from 'dotenv';
import * as path from 'path';

dotenv.config({ path: path.join(__dirname, '..', '.env') });

const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://localhost:27017/contentops';

export async function connectDb() {
  try {
    await mongoose.connect(MONGODB_URI);
    console.log('Successfully connected to MongoDB');
  } catch (err) {
    console.error('Error connecting to MongoDB:', err);
    process.exit(1);
  }
}

// User Schema
const UserSchema = new mongoose.Schema({
  id: { type: String, required: true, unique: true },
  email: { type: String, required: true, unique: true },
  password: { type: String, required: true },
  name: { type: String, required: true },
  role: { type: String, required: true },
  hoursPerWeek: { type: Number, required: true },
  hourlyRate: { type: Number, required: true },
  type: { type: String },
  dept: { type: String },
  monthlyCTC: { type: Number },
  dailyCost: { type: Number },
  employeeId: { type: String }
});
export const UserModel = mongoose.model('User', UserSchema);

// OdooModule Schema
const OdooModuleSchema = new mongoose.Schema({
  id: { type: String, required: true, unique: true },
  name: { type: String, required: true },
  client: { type: String, required: true },
  contentType: { type: String, required: true },
  revenue: { type: Number, required: true },
  startDate: { type: String, required: true },
  endDate: { type: String, required: true },
  deliverables: [String]
});
export const OdooModuleModel = mongoose.model('OdooModule', OdooModuleSchema);

// Leave Schema
const LeaveSchema = new mongoose.Schema({
  userId: { type: String, required: true },
  startDate: { type: String, required: true },
  endDate: { type: String, required: true }
});
export const LeaveModel = mongoose.model('Leave', LeaveSchema);

// DeliverableTemplate Schema
const DeliverableTemplateSchema = new mongoose.Schema({
  contentType: { type: String, required: true },
  deliverable: { type: String, required: true },
  subDeliverable: { type: String, required: true },
  defaultHours: { type: Number, required: true },
  roleRequired: { type: String, required: true }
});
export const DeliverableTemplateModel = mongoose.model('DeliverableTemplate', DeliverableTemplateSchema);

// ContentCreationEst Schema
const ContentCreationEstSchema = new mongoose.Schema({
  contentType: { type: String, required: true, unique: true },
  contentCategory: { type: String, required: true },
  uom: { type: String, required: true },
  standardUnit: { type: Number, required: true },
  daysEst: { type: Number, required: true },
  hoursEst: { type: Number, required: true },
  newHoursEstAI: { type: Number, required: true }
});
export const ContentCreationEstModel = mongoose.model('ContentCreationEst', ContentCreationEstSchema);

// Client Schema
const ClientSchema = new mongoose.Schema({
  id: { type: String, required: true, unique: true },
  name: { type: String, required: true },
  industry: { type: String },
  contactPerson: { type: String },
  contactEmail: { type: String },
  notes: { type: String },
  createdAt: { type: String, required: true }
});
export const ClientModel = mongoose.model('Client', ClientSchema);

// Module Schema
const ModuleSchema = new mongoose.Schema({
  id: { type: String, required: true, unique: true },
  name: { type: String, required: true },
  client: { type: String, required: true },
  contentType: { type: String, required: true },
  numModules: { type: Number, required: true },
  startDate: { type: String, required: true },
  endDate: { type: String, required: true },
  revenue: { type: Number },
  plannedRevenue: { type: Number },
  actualRevenue: { type: Number },
  estimatedDuration: { type: Number },
  actualDuration: { type: Number },
  vendorCosts: { type: Number },
  toolCosts: { type: Number },
  budgetAlertThreshold: { type: Number },
  revenueType: { type: String },
  selectedDeliverables: [String],
  status: { type: String, required: true },
  confirmed: { type: Boolean, required: true },
  createdAt: { type: String, required: true },
  useAiEstimation: { type: Boolean },
  unitQuantity: { type: Number },
  deliverableDependencies: { type: mongoose.Schema.Types.Mixed },
  sequentialSubDeliverables: { type: mongoose.Schema.Types.Mixed },
  sdm: { type: String },
  createdByUserId: { type: String },
  ownerId: { type: String }
});
export const ModuleModel = mongoose.model('Module', ModuleSchema);

// OverrunRequest Schema
const OverrunRequestSchema = new mongoose.Schema({
  id: { type: String, required: true, unique: true },
  taskId: { type: String, required: true },
  moduleId: { type: String, required: true },
  userId: { type: String, required: true },
  requestedHours: { type: Number, required: true },
  justification: { type: String, required: true },
  status: { type: String, required: true },
  createdAt: { type: String, required: true }
});
export const OverrunRequestModel = mongoose.model('OverrunRequest', OverrunRequestSchema);

// Task Schema
const TaskSchema = new mongoose.Schema({
  id: { type: String, required: true, unique: true },
  moduleId: { type: String, required: true },
  deliverable: { type: String, required: true },
  subDeliverable: { type: String, required: true },
  assignedUserId: { type: String },
  estimatedHours: { type: Number, required: true },
  dueDate: { type: String, required: true },
  status: { type: String, required: true },
  smeName: { type: String },
  qualityScore: { type: Number },
  qualityFeedback: { type: String },
  completedAt: { type: String },
  reworkCount: { type: Number },
  flaggedNoQa: { type: Boolean }
});
export const TaskModel = mongoose.model('Task', TaskSchema);

// TimeLog Schema
const TimeLogSchema = new mongoose.Schema({
  id: { type: String, required: true, unique: true },
  userId: { type: String, required: true },
  date: { type: String, required: true },
  entries: [{
    taskId: { type: String, required: true },
    hours: { type: Number, required: true },
    remarks: { type: String }
  }],
  notes: { type: String },
  submittedAt: { type: String, required: true }
});
export const TimeLogModel = mongoose.model('TimeLog', TimeLogSchema);

// Submission Schema
const SubmissionSchema = new mongoose.Schema({
  id: { type: String, required: true, unique: true },
  taskId: { type: String, required: true },
  moduleId: { type: String, required: true },
  userId: { type: String, required: true },
  deliverable: { type: String, required: true },
  subDeliverable: { type: String, required: true },
  fileName: { type: String, required: true },
  sharePointUrl: { type: String },
  notes: { type: String },
  submittedAt: { type: String, required: true },
  qaStatus: { type: String, required: true },
  qaScore: { type: Number },
  qaFeedback: { type: String },
  reviewedAt: { type: String }
});
export const SubmissionModel = mongoose.model('Submission', SubmissionSchema);

// ExcelData Schema (storing key-value for flexible sheets state)
const ExcelDataSchema = new mongoose.Schema({
  key: { type: String, required: true, unique: true },
  value: { type: mongoose.Schema.Types.Mixed, required: true }
});
export const ExcelDataModel = mongoose.model('ExcelData', ExcelDataSchema);

// Notification Schema
const NotificationSchema = new mongoose.Schema({
  id: { type: String, required: true, unique: true },
  userId: { type: String, required: true },
  title: { type: String, required: true },
  message: { type: String, required: true },
  read: { type: Boolean, default: false },
  createdAt: { type: String, required: true },
  link: { type: String }
});
export const NotificationModel = mongoose.model('Notification', NotificationSchema);