import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import mongoose from 'mongoose';
import * as fs from 'fs';
import * as path from 'path';
import {
  connectDb,
  UserModel,
  OdooModuleModel,
  LeaveModel,
  DeliverableTemplateModel,
  ModuleModel,
  OverrunRequestModel,
  TaskModel,
  TimeLogModel,
  SubmissionModel,
  ExcelDataModel,
  ContentCreationEstModel,
  NotificationModel,
  ClientModel
} from './database';

dotenv.config();

const app = express();
app.use(cors());
app.use(express.json());

// Health check endpoint for Render / monitoring
app.get('/health', (_req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// Rewrite Vercel-stripped paths to prepended /api path
app.use((req, _res, next) => {
  if (!req.url.startsWith('/api')) {
    req.url = '/api' + req.url;
  }
  next();
});

// Initialize DB connection and seed
connectDb().then(() => seedDatabase());

async function seedDatabase() {
  try {
    // Seed Users
    const { USERS } = require('./data');
    for (const u of USERS) {
      await UserModel.findOneAndUpdate(
        { id: u.id },
        { $set: u },
        { upsert: true }
      );
    }
    console.log('Synchronized seeded users into MongoDB');

    // Seed Odoo Modules
    const odooCount = await OdooModuleModel.countDocuments();
    if (odooCount === 0) {
      const { ODOO_MODULES } = require('./data');
      await OdooModuleModel.insertMany(ODOO_MODULES);
      console.log('Seeded Odoo modules into MongoDB');
    }

    // Seed Leaves
    const leaveCount = await LeaveModel.countDocuments();
    if (leaveCount === 0) {
      const { LEAVES } = require('./data');
      await LeaveModel.insertMany(LEAVES);
      console.log('Seeded leaves into MongoDB');
    }

    // Seed/Update Deliverable Templates
    const { DELIVERABLE_TEMPLATES } = require('./data');
    await DeliverableTemplateModel.deleteMany({});
    await DeliverableTemplateModel.insertMany(DELIVERABLE_TEMPLATES);
    console.log('Seeded/Updated deliverable templates into MongoDB');

    // Seed ContentCreationEst
    const estCount = await ContentCreationEstModel.countDocuments();
    if (estCount === 0) {
      const { CONTENT_CREATION_EST } = require('./data');
      await ContentCreationEstModel.insertMany(CONTENT_CREATION_EST);
      console.log('Seeded content creation est into MongoDB');
    }

    // Seed Excel Data
    const excelCount = await ExcelDataModel.countDocuments();
    if (excelCount === 0) {
      const excelJson = require('./excel_data.json');
      await ExcelDataModel.create({ key: 'excel_data', value: excelJson });
      console.log('Seeded excel data into MongoDB');
    }

    // Seed main data from db.json if it exists
    const moduleCount = await ModuleModel.countDocuments();
    if (moduleCount === 0) {
      const dbFile = path.join(__dirname, 'db.json');
      if (fs.existsSync(dbFile)) {
        try {
          const content = fs.readFileSync(dbFile, 'utf-8');
          const dbData = JSON.parse(content);
          const modulesList = dbData.modules || dbData.projects;
          if (modulesList && modulesList.length) {
            await ModuleModel.insertMany(modulesList);
          }
          if (dbData.tasks && dbData.tasks.length) {
            const mappedTasks = dbData.tasks.map((t: any) => ({
              ...t,
              moduleId: t.moduleId || t.projectId
            }));
            await TaskModel.insertMany(mappedTasks);
          }
          if (dbData.timeLogs && dbData.timeLogs.length) {
            await TimeLogModel.insertMany(dbData.timeLogs);
          }
          if (dbData.submissions && dbData.submissions.length) {
            const mappedSubmissions = dbData.submissions.map((s: any) => ({
              ...s,
              moduleId: s.moduleId || s.projectId
            }));
            await SubmissionModel.insertMany(mappedSubmissions);
          }
          if (dbData.overrunRequests && dbData.overrunRequests.length) {
            await OverrunRequestModel.insertMany(dbData.overrunRequests);
          }
          console.log('Seeded db.json data into MongoDB');
        } catch (err) {
          console.error('Error seeding db.json:', err);
        }
      }
    }
    // Perform cleanup of any time logs with clashing/orphaned task IDs
    await cleanupOrphanedTimeLogs();
    // Run one-time revenue data migration & sync client registry
    await runRevenueMigrationAndSyncClients();
  } catch (err) {
    console.error('Error seeding database:', err);
  }
}

async function runRevenueMigrationAndSyncClients() {
  try {
    const modules = await ModuleModel.find({}).lean();
    for (const m of modules) {
      const updates: any = {};
      // Section 2.3: Move legacy single Revenue into Actual Revenue for pre-existing projects
      if (m.actualRevenue === undefined || m.actualRevenue === null) {
        if (m.revenue !== undefined && m.revenue !== null) {
          updates.actualRevenue = m.revenue;
        }
      }
      if (m.estimatedDuration === undefined || m.estimatedDuration === null) {
        updates.estimatedDuration = m.unitQuantity || m.numModules || 1;
      }
      if (Object.keys(updates).length > 0) {
        await ModuleModel.updateOne({ id: m.id }, { $set: updates });
      }
    }

    // Delete legacy dummy mock clients if present
    await ClientModel.deleteMany({
      name: { $in: ['Acme Corp', 'GlobalBank', 'HealthCo', 'acme corp', 'globalbank', 'healthco'] }
    });

    // Sync all real clients from modules and Excel data into ClientModel
    const allModules = await ModuleModel.find({}).lean();
    const excelDoc = await ExcelDataModel.findOne({ key: 'excel_data' }).lean();

    const clientNames = new Set<string>();
    const dummyNames = new Set(['acme corp', 'globalbank', 'healthco']);

    allModules.forEach(m => {
      if (m.client && m.client.trim() && !dummyNames.has(m.client.trim().toLowerCase())) {
        clientNames.add(m.client.trim());
      }
    });

    if (excelDoc && excelDoc.value && Array.isArray(excelDoc.value.project_tracker)) {
      excelDoc.value.project_tracker.forEach((p: any) => {
        if (p.client_name && String(p.client_name).trim()) {
          const name = String(p.client_name).trim();
          if (!dummyNames.has(name.toLowerCase())) {
            clientNames.add(name);
          }
        }
      });
    }

    for (const name of Array.from(clientNames)) {
      const id = name.toLowerCase().replace(/[^a-z0-9]/g, '_');
      await ClientModel.findOneAndUpdate(
        { id },
        { $setOnInsert: { id, name, createdAt: new Date().toISOString() } },
        { upsert: true }
      );
    }
    console.log(`Synchronized client registry with ${clientNames.size} total real clients.`);
  } catch (err) {
    console.error('Error in runRevenueMigrationAndSyncClients:', err);
  }
}

async function cleanupOrphanedTimeLogs() {
  try {
    const tasks = await TaskModel.find({}).lean();
    const modules = await ModuleModel.find({}).lean();
    const taskMap = new Map(tasks.map(t => [t.id, t]));
    const moduleMap = new Map(modules.map(m => [m.id, m]));

    const logs = await TimeLogModel.find({}).lean();
    for (const log of logs) {
      const updatedEntries = [];
      let modified = false;
      for (const entry of log.entries) {
        if (entry.taskId === 'ad-hoc') {
          updatedEntries.push(entry);
          continue;
        }
        const task = taskMap.get(entry.taskId);
        if (!task) {
          modified = true;
          continue;
        }
        const mod = moduleMap.get(task.moduleId);
        if (!mod) {
          modified = true;
          continue;
        }
        const logDate = new Date(log.date);
        const modCreatedDate = new Date(mod.createdAt || mod.startDate);
        modCreatedDate.setHours(0, 0, 0, 0);
        logDate.setHours(0, 0, 0, 0);

        if (logDate < modCreatedDate) {
          modified = true;
          continue;
        }
        updatedEntries.push(entry);
      }
      if (modified) {
        if (updatedEntries.length === 0) {
          await TimeLogModel.deleteOne({ id: log.id });
          console.log(`Deleted empty time log ${log.id} due to clashing/orphaned task references.`);
        } else {
          await TimeLogModel.updateOne({ id: log.id }, { $set: { entries: updatedEntries } });
          console.log(`Cleaned up entries for time log ${log.id} due to clashing/orphaned task references.`);
        }
      }
    }
  } catch (err) {
    console.error('Error during cleanupOrphanedTimeLogs:', err);
  }
}

// Helper ID generators
async function nextTaskId() {
  const tasksList = await TaskModel.find({}, { id: 1 }).lean();
  const timeLogsList = await TimeLogModel.find({}, { entries: 1 }).lean();
  const submissionsList = await SubmissionModel.find({}, { taskId: 1 }).lean();
  const overrunList = await OverrunRequestModel.find({}, { taskId: 1 }).lean();

  const usedIds = new Set<string>();
  tasksList.forEach(t => usedIds.add(t.id));
  timeLogsList.forEach(log => {
    log.entries?.forEach(e => usedIds.add(e.taskId));
  });
  submissionsList.forEach(s => usedIds.add(s.taskId));
  overrunList.forEach(r => usedIds.add(r.taskId));

  const nums = Array.from(usedIds).map(id => {
    const num = parseInt(id.replace('task-', ''), 10);
    return isNaN(num) ? 0 : num;
  });
  const max = nums.length ? Math.max(...nums) : 0;
  return `task-${max + 1}`;
}

async function nextModuleId() {
  const modules = await ModuleModel.find({}, { id: 1 }).lean();
  let maxM = 0;
  for (const m of modules) {
    if (!m.id) continue;
    const match = m.id.match(/^M(\d+)$/i);
    if (match) {
      const num = parseInt(match[1], 10);
      if (!isNaN(num) && num > maxM) {
        maxM = num;
      }
    }
  }
  return `M${maxM + 1}`;
}

async function nextLogId() {
  const logs = await TimeLogModel.find({}, { id: 1 }).lean();
  const nums = logs.map(l => {
    const num = parseInt(l.id.replace('log-', ''), 10);
    return isNaN(num) ? 0 : num;
  });
  const max = nums.length ? Math.max(...nums) : 0;
  return `log-${max + 1}`;
}

async function nextSubmissionId() {
  return `sub-${new mongoose.Types.ObjectId().toString()}`;
}

async function nextOverrunRequestId() {
  return `ovr-${new mongoose.Types.ObjectId().toString()}`;
}

async function nextNotificationId() {
  return `notif-${new mongoose.Types.ObjectId().toString()}`;
}

// AUTH
app.post('/api/login', async (req, res) => {
  try {
    const { email, password } = req.body;
    const user = await UserModel.findOne({ email, password }).lean();
    if (!user) return res.status(401).json({ error: 'Invalid credentials' });
    const { password: _, ...safeUser } = user;
    res.json({ user: safeUser });
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});

// REFERENCE DATA
app.get('/api/users', async (_req, res) => {
  try {
    const users = await UserModel.find({}, { password: 0 }).lean();
    res.json(users);
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});

app.get('/api/odoo-modules', async (_req, res) => {
  try {
    const odooModules = await OdooModuleModel.find().lean();
    res.json(odooModules);
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});

app.get('/api/leaves', async (_req, res) => {
  try {
    const leaves = await LeaveModel.find().lean();
    res.json(leaves);
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});

app.post('/api/leaves', async (req, res) => {
  try {
    const { userId, startDate, endDate } = req.body;
    await LeaveModel.create({ userId, startDate, endDate });
    const leaves = await LeaveModel.find().lean();
    res.json({ success: true, leaves });
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});

app.delete('/api/leaves', async (req, res) => {
  try {
    const { userId, startDate, endDate } = req.body;
    const result = await LeaveModel.deleteOne({ userId, startDate, endDate });
    if (result.deletedCount > 0) {
      const leaves = await LeaveModel.find().lean();
      res.json({ success: true, leaves });
    } else {
      res.status(404).json({ error: 'Leave not found' });
    }
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});

app.get('/api/deliverable-templates', async (_req, res) => {
  try {
    const templates = await DeliverableTemplateModel.find().lean();
    res.json(templates);
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});

app.get('/api/content-creation-est', async (_req, res) => {
  try {
    const est = await ContentCreationEstModel.find().lean();
    res.json(est);
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});

// CLIENTS
app.get('/api/clients', async (_req, res) => {
  try {
    const clients = await ClientModel.find().sort({ name: 1 }).lean();
    res.json(clients);
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});

app.post('/api/clients', async (req, res) => {
  try {
    const rawName = req.body.name ? String(req.body.name).trim() : '';
    if (!rawName) return res.status(400).json({ error: 'Client Name is required' });

    const allClients = await ClientModel.find().lean();
    const existing = allClients.find(c => c.name.trim().toLowerCase() === rawName.toLowerCase());
    if (existing) {
      return res.json({ client: existing, existing: true, message: `${existing.name} already exists — selected.` });
    }

    const id = rawName.toLowerCase().replace(/[^a-z0-9]/g, '_');
    const newClient = new ClientModel({
      id,
      name: rawName,
      createdAt: new Date().toISOString()
    });
    await newClient.save();
    res.json({ client: newClient, existing: false });
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});

app.put('/api/clients/:id', async (req, res) => {
  try {
    const rawId = decodeURIComponent(req.params.id);
    const { name, industry, contactPerson, contactEmail, notes } = req.body;

    const rawName = name ? String(name).trim() : '';
    if (!rawName) return res.status(400).json({ error: 'Client Name is required' });

    let clientDoc = await ClientModel.findOne({ id: rawId });
    if (!clientDoc) {
      clientDoc = await ClientModel.findOne({ name: rawId });
    }

    const oldName = clientDoc ? clientDoc.name : rawId;
    const newName = rawName;

    const updateFields: any = {
      name: newName,
      industry: industry !== undefined ? String(industry).trim() : (clientDoc?.industry || ''),
      contactPerson: contactPerson !== undefined ? String(contactPerson).trim() : (clientDoc?.contactPerson || ''),
      contactEmail: contactEmail !== undefined ? String(contactEmail).trim() : (clientDoc?.contactEmail || ''),
      notes: notes !== undefined ? String(notes).trim() : (clientDoc?.notes || '')
    };

    if (!clientDoc) {
      const generatedId = newName.toLowerCase().replace(/[^a-z0-9]/g, '_');
      clientDoc = new ClientModel({
        id: generatedId,
        ...updateFields,
        createdAt: new Date().toISOString()
      });
      await clientDoc.save();
    } else {
      clientDoc.set(updateFields);
      await clientDoc.save();
    }

    // Cascade name changes across all collections in MongoDB
    if (oldName && oldName !== newName) {
      await ModuleModel.updateMany({ client: oldName }, { $set: { client: newName } });
      await OdooModuleModel.updateMany({ client: oldName }, { $set: { client: newName } });

      const excelDoc = await ExcelDataModel.findOne({ key: 'excel_data' });
      if (excelDoc && excelDoc.value && Array.isArray(excelDoc.value.project_tracker)) {
        let updated = false;
        excelDoc.value.project_tracker.forEach((p: any) => {
          if (p.client_name === oldName) {
            p.client_name = newName;
            updated = true;
          }
        });
        if (updated) {
          excelDoc.markModified('value');
          await excelDoc.save();
        }
      }
    }

    res.json({ success: true, client: clientDoc });
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});

// MODULES
app.get('/api/modules', async (_req, res) => {
  try {
    const modulesList = await ModuleModel.find().lean();
    res.json(modulesList);
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});

app.post('/api/modules', async (req, res) => {
  try {
    const customId = req.body.id ? String(req.body.id).trim() : '';
    const id = customId || await nextModuleId();

    if (!req.body.name || !String(req.body.name).trim()) {
      return res.status(400).json({ error: 'Module Name is required' });
    }

    const estimatedDuration = Number(req.body.estimatedDuration ?? req.body.unitQuantity ?? req.body.numModules ?? 1);
    if (isNaN(estimatedDuration) || estimatedDuration <= 0) {
      return res.status(400).json({ error: 'Estimated Duration must be greater than 0' });
    }

    const plannedRevenue = Number(req.body.plannedRevenue ?? req.body.revenue ?? 0);
    if (isNaN(plannedRevenue) || plannedRevenue <= 0) {
      return res.status(400).json({ error: 'Planned Revenue must be greater than 0' });
    }

    const ownerId = req.body.ownerId || req.body.createdByUserId || 'lead';

    const p = new ModuleModel({
      ...req.body,
      id,
      estimatedDuration,
      plannedRevenue,
      revenue: plannedRevenue,
      ownerId,
      createdByUserId: ownerId,
      confirmed: false,
      status: req.body.status || 'In Progress',
      createdAt: new Date().toISOString(),
    });
    await p.save();

    // Auto-add client to shared Clients model if not exists
    if (p.client) {
      const cId = p.client.toLowerCase().replace(/[^a-z0-9]/g, '_');
      await ClientModel.findOneAndUpdate(
        { id: cId },
        { $setOnInsert: { id: cId, name: p.client.trim(), createdAt: new Date().toISOString() } },
        { upsert: true }
      );
    }

    res.json(p);
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});

app.put('/api/modules/:id', async (req, res) => {
  try {
    const existing = await ModuleModel.findOne({ id: req.params.id }).lean();
    if (!existing) return res.status(404).json({ error: 'Not found' });

    const updatePayload = { ...req.body };

    // Section 4.1 & Section 4.4 Server-side Immutable Field Guards:
    // Client, Module Name, Estimated Duration, and Planned Revenue cannot be modified after project creation.
    delete updatePayload.client;
    delete updatePayload.name;
    delete updatePayload.estimatedDuration;
    delete updatePayload.plannedRevenue;

    const updated = await ModuleModel.findOneAndUpdate(
      { id: req.params.id },
      { $set: updatePayload },
      { new: true }
    ).lean();
    res.json(updated);
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});

app.delete('/api/modules/:id', async (req, res) => {
  try {
    const moduleId = req.params.id;
    const tasksToDelete = await TaskModel.find({ moduleId }, { id: 1 }).lean();
    const taskIds = tasksToDelete.map(t => t.id);

    const result = await ModuleModel.deleteOne({ id: moduleId });
    if (result.deletedCount === 0) return res.status(404).json({ error: 'Not found' });

    await TaskModel.deleteMany({ moduleId });
    await SubmissionModel.deleteMany({ taskId: { $in: taskIds } });
    await OverrunRequestModel.deleteMany({ taskId: { $in: taskIds } });

    await TimeLogModel.updateMany(
      {},
      { $pull: { entries: { taskId: { $in: taskIds } } } }
    );
    await TimeLogModel.deleteMany({ entries: { $size: 0 } });

    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});

app.post('/api/modules/:id/confirm', async (req, res) => {
  try {
    const updated = await ModuleModel.findOneAndUpdate(
      { id: req.params.id },
      { $set: { confirmed: true, status: 'Active' } },
      { new: true }
    ).lean();
    if (!updated) return res.status(404).json({ error: 'Not found' });
    res.json(updated);
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});

// TASKS
app.get('/api/tasks', async (req, res) => {
  try {
    const { moduleId, userId } = req.query;
    const query: any = {};
    if (moduleId) query.moduleId = moduleId;
    if (userId) query.assignedUserId = userId;
    const result = await TaskModel.find(query).lean();
    res.json(result);
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});

app.post('/api/tasks/bulk', async (req, res) => {
  try {
    const tasksList = await TaskModel.find({}, { id: 1 }).lean();
    const timeLogsList = await TimeLogModel.find({}, { entries: 1 }).lean();
    const submissionsList = await SubmissionModel.find({}, { taskId: 1 }).lean();
    const overrunList = await OverrunRequestModel.find({}, { taskId: 1 }).lean();

    const usedIds = new Set<string>();
    tasksList.forEach(t => usedIds.add(t.id));
    timeLogsList.forEach(log => {
      log.entries?.forEach(e => usedIds.add(e.taskId));
    });
    submissionsList.forEach(s => usedIds.add(s.taskId));
    overrunList.forEach(r => usedIds.add(r.taskId));

    const nums = Array.from(usedIds).map(id => {
      const num = parseInt(id.replace('task-', ''), 10);
      return isNaN(num) ? 0 : num;
    });
    const max = nums.length ? Math.max(...nums) : 0;

    const newTasks = req.body.map((t: any, idx: number) => ({
      id: `task-${max + 1 + idx}`,
      ...t
    }));
    await TaskModel.insertMany(newTasks);

    // Create notifications for newly assigned tasks
    for (const t of newTasks) {
      if (t.assignedUserId) {
        const notifId = await nextNotificationId();
        await NotificationModel.create({
          id: notifId,
          userId: t.assignedUserId,
          title: 'New Task Assigned',
          message: `You have been assigned to work on: ${t.subDeliverable} (${t.deliverable}).`,
          read: false,
          createdAt: new Date().toISOString(),
          link: '/my-tasks'
        });
      }
    }

    res.json(newTasks);
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});

app.put('/api/tasks/:id', async (req, res) => {
  try {
    const existing = await TaskModel.findOne({ id: req.params.id }).lean();
    if (!existing) return res.status(404).json({ error: 'Not found' });

    // Validation for sequential dependency workflow
    const moduleObj = await ModuleModel.findOne({ id: existing.moduleId }).lean();
    if (moduleObj && (req.body.status === 'In Progress' || req.body.status === 'Done')) {
      // 1. Deliverable dependency validation
      const deliverableDependencies = moduleObj.deliverableDependencies ?? {};
      const predDeliv = deliverableDependencies[existing.deliverable];
      if (predDeliv) {
        const predTasks = await TaskModel.find({ moduleId: existing.moduleId, deliverable: predDeliv }).lean();
        const notDone = predTasks.filter(t => t.status !== 'Done');
        if (notDone.length > 0) {
          return res.status(400).json({
            error: `Cannot start/complete this task. Preceding deliverable "${predDeliv}" must be fully completed first.`
          });
        }
      }

      // 2. Sub-deliverable sequencing validation
      const sequentialSubDeliverables = moduleObj.sequentialSubDeliverables ?? {};
      if (sequentialSubDeliverables[existing.deliverable]) {
        const dTasks = await TaskModel.find({ moduleId: existing.moduleId, deliverable: existing.deliverable }).lean();
        const templates = await DeliverableTemplateModel.find({ contentType: moduleObj.contentType }).lean();
        const subOrder = templates
          .filter(t => t.deliverable === existing.deliverable)
          .map(t => t.subDeliverable);

        const getBaseName = (name: string) => name.split(' (Part ')[0];
        const getPartNum = (name: string) => {
          const match = name.match(/\(Part (\d+)\/\d+\)/);
          return match ? parseInt(match[1], 10) : 1;
        };

        const baseExisting = getBaseName(existing.subDeliverable);
        const partExisting = getPartNum(existing.subDeliverable);
        const idxExisting = subOrder.indexOf(baseExisting);

        for (const t of dTasks) {
          if (t.id === existing.id) continue;
          const baseT = getBaseName(t.subDeliverable);
          const partT = getPartNum(t.subDeliverable);
          const idxT = subOrder.indexOf(baseT);

          let isPredecessor = false;
          if (idxT !== -1 && idxExisting !== -1 && idxT < idxExisting) {
            isPredecessor = true;
          } else if (baseT === baseExisting && partT < partExisting) {
            isPredecessor = true;
          }

          if (isPredecessor && t.status !== 'Done') {
            return res.status(400).json({
              error: `Cannot start/complete this task. Preceding sub-deliverable "${t.subDeliverable}" must be completed first.`
            });
          }
        }
      }
    }

    const updateData: any = { ...req.body };
    if (req.body.status === 'Done') {
      if (!existing.completedAt) {
        updateData.completedAt = new Date().toISOString();
      }
      const sub = await SubmissionModel.findOne({ taskId: req.params.id }).lean();
      if (!sub || sub.qaStatus !== 'Approved') {
        updateData.flaggedNoQa = true;
      } else {
        updateData.flaggedNoQa = false;
      }
    }

    const updated = await TaskModel.findOneAndUpdate(
      { id: req.params.id },
      { $set: updateData },
      { new: true }
    ).lean();

    if (req.body.assignedUserId && req.body.assignedUserId !== existing.assignedUserId) {
      const notifId = await nextNotificationId();
      await NotificationModel.create({
        id: notifId,
        userId: req.body.assignedUserId,
        title: 'Task Assigned',
        message: `You have been assigned to work on: ${updated?.subDeliverable || ''}.`,
        read: false,
        createdAt: new Date().toISOString(),
        link: '/my-tasks'
      });
    }

    res.json(updated);
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});

app.delete('/api/tasks/:id', async (req, res) => {
  try {
    const taskId = req.params.id;
    const result = await TaskModel.deleteOne({ id: taskId });
    if (result.deletedCount === 0) return res.status(404).json({ error: 'Not found' });

    await SubmissionModel.deleteMany({ taskId });
    await OverrunRequestModel.deleteMany({ taskId });
    await TimeLogModel.updateMany(
      {},
      { $pull: { entries: { taskId } } }
    );
    await TimeLogModel.deleteMany({ entries: { $size: 0 } });

    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});

// TIME LOGS
async function validateTimeLog(userId: string, date: string, entries: { taskId: string; hours: number }[]) {
  const dayTotal = entries.reduce((s, e) => s + e.hours, 0);
  if (dayTotal > 8) {
    return `Time logging blocked: Total logged time for a single day cannot exceed 8 hours. (Attempted: ${dayTotal}h)`;
  }
  for (const entry of entries) {
    const task = await TaskModel.findOne({ id: entry.taskId }).lean();
    if (task) {
      const logs = await TimeLogModel.find({ userId, date: { $ne: date } }).lean();
      const preLogged = logs.reduce((sum, l) => {
        const matchingEntry = l.entries.find(e => e.taskId === task.id);
        return sum + (matchingEntry ? matchingEntry.hours : 0);
      }, 0);

      const totalLogged = preLogged + entry.hours;
      if (totalLogged > task.estimatedHours) {
        return `Time logging blocked: "${task.subDeliverable}" would reach ${totalLogged}h, which exceeds its estimated effort of ${task.estimatedHours}h. Please submit an overrun request.`;
      }
    }
  }
  return null;
}

app.get('/api/timelogs', async (req, res) => {
  try {
    const { userId, date } = req.query;
    const query: any = {};
    if (userId) query.userId = userId;
    if (date) query.date = date;
    const result = await TimeLogModel.find(query).lean();
    res.json(result);
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});

app.post('/api/timelogs', async (req, res) => {
  try {
    const { userId, date, entries } = req.body;
    if (entries) {
      const err = await validateTimeLog(userId, date, entries);
      if (err) return res.status(400).json({ error: err });
    }
    const existing = await TimeLogModel.findOne({ userId, date });
    if (existing) {
      Object.assign(existing, req.body);
      await existing.save();
      return res.json(existing);
    }
    const id = await nextLogId();
    const log = new TimeLogModel({
      id,
      ...req.body,
      submittedAt: new Date().toISOString()
    });
    await log.save();
    res.json(log);
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});

app.put('/api/timelogs/:id', async (req, res) => {
  try {
    const existing = await TimeLogModel.findOne({ id: req.params.id }).lean();
    if (!existing) return res.status(404).json({ error: 'Not found' });
    if (req.body.entries) {
      const err = await validateTimeLog(existing.userId, existing.date, req.body.entries);
      if (err) return res.status(400).json({ error: err });
    }
    const updated = await TimeLogModel.findOneAndUpdate(
      { id: req.params.id },
      { $set: req.body },
      { new: true }
    ).lean();
    res.json(updated);
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});

// SUBMISSIONS
app.get('/api/submissions', async (req, res) => {
  try {
    const { userId, moduleId, taskId } = req.query;
    const query: any = {};
    if (userId) query.userId = userId;
    if (moduleId) query.moduleId = moduleId;
    if (taskId) query.taskId = taskId;
    const result = await SubmissionModel.find(query).lean();
    res.json(result);
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});

app.post('/api/submissions', async (req, res) => {
  try {
    const id = await nextSubmissionId();
    const sub = {
      id,
      ...req.body,
      qaStatus: 'Pending',
      submittedAt: new Date().toISOString(),
    };
    await SubmissionModel.deleteOne({ taskId: req.body.taskId });
    const created = await SubmissionModel.create(sub);

    // Notify Content Leads about new submission needing QA
    const contentLeads = await UserModel.find({ role: 'ContentLead' }).lean();
    for (const cl of contentLeads) {
      const notifId = await nextNotificationId();
      await NotificationModel.create({
        id: notifId,
        userId: cl.id,
        title: 'New Quality Review Pending',
        message: `A new submission for "${req.body.subDeliverable}" is waiting for QA.`,
        read: false,
        createdAt: new Date().toISOString(),
        link: '/quality'
      });
    }

    res.json(created);
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});

app.put('/api/submissions/:id', async (req, res) => {
  try {
    const existing = await SubmissionModel.findOne({ id: req.params.id }).lean();
    if (!existing) return res.status(404).json({ error: 'Not found' });
    const updatedData = { ...req.body };
    if (req.body.qaStatus && req.body.qaStatus !== 'Pending') {
      updatedData.reviewedAt = new Date().toISOString();
    }
    const updated = await SubmissionModel.findOneAndUpdate(
      { id: req.params.id },
      { $set: updatedData },
      { new: true }
    ).lean();
    if (!updated) return res.status(404).json({ error: 'Not found' });

    const task = await TaskModel.findOne({ id: updated.taskId });
    if (task) {
      if (req.body.qaStatus === 'Changes Required') {
        task.status = 'In Progress';
        task.reworkCount = (task.reworkCount ?? 0) + 1;
        await task.save();

        const notifId = await nextNotificationId();
        await NotificationModel.create({
          id: notifId,
          userId: updated.userId,
          title: 'QA Changes Required',
          message: `Your submission for "${updated.subDeliverable}" requires changes.`,
          read: false,
          createdAt: new Date().toISOString(),
          link: '/my-tasks'
        });
      } else if (req.body.qaStatus === 'Approved') {
        task.status = 'Done';
        task.flaggedNoQa = false;
        await task.save();

        const notifId = await nextNotificationId();
        await NotificationModel.create({
          id: notifId,
          userId: updated.userId,
          title: 'QA Approved',
          message: `Your submission for "${updated.subDeliverable}" was approved!`,
          read: false,
          createdAt: new Date().toISOString(),
          link: '/my-submissions'
        });
      }
    }
    res.json(updated);
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});

// OVERRUN REQUESTS
app.get('/api/overrun-requests', async (req, res) => {
  try {
    const { userId, moduleId, taskId, status } = req.query;
    const query: any = {};
    if (userId) query.userId = userId;
    if (moduleId) query.moduleId = moduleId;
    if (taskId) query.taskId = taskId;
    if (status) query.status = status;
    const result = await OverrunRequestModel.find(query).lean();
    res.json(result);
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});

app.post('/api/overrun-requests', async (req, res) => {
  try {
    const { taskId, moduleId, userId, requestedHours, justification } = req.body;
    const id = await nextOverrunRequestId();
    const request = new OverrunRequestModel({
      id,
      taskId,
      moduleId,
      userId,
      requestedHours: Number(requestedHours),
      justification,
      status: 'Pending',
      createdAt: new Date().toISOString(),
    });
    await request.save();

    // Notify Content Leads
    const contentLeads = await UserModel.find({ role: 'ContentLead' }).lean();
    for (const cl of contentLeads) {
      const notifId = await nextNotificationId();
      await NotificationModel.create({
        id: notifId,
        userId: cl.id,
        title: 'New Overrun Request',
        message: `An overrun request of ${requestedHours}h is pending approval.`,
        read: false,
        createdAt: new Date().toISOString(),
        link: '/metrics'
      });
    }

    res.json(request);
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});

app.put('/api/overrun-requests/:id', async (req, res) => {
  try {
    const existing = await OverrunRequestModel.findOne({ id: req.params.id });
    if (!existing) return res.status(404).json({ error: 'Not found' });
    const { status } = req.body;
    existing.status = status;
    await existing.save();

    if (status === 'Approved') {
      const task = await TaskModel.findOne({ id: existing.taskId });
      if (task) {
        task.estimatedHours = existing.requestedHours;
        await task.save();
      }
    }

    if (status === 'Approved' || status === 'Rejected') {
      const notifId = await nextNotificationId();
      await NotificationModel.create({
        id: notifId,
        userId: existing.userId,
        title: `Overrun Request ${status}`,
        message: `Your overrun request for ${existing.requestedHours}h was ${status.toLowerCase()}.`,
        read: false,
        createdAt: new Date().toISOString(),
        link: '/my-tasks'
      });
    }
    res.json(existing);
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});

// NOTIFICATIONS
app.get('/api/notifications', async (req, res) => {
  try {
    const { userId } = req.query;
    if (!userId) return res.status(400).json({ error: 'userId is required' });
    const notifications = await NotificationModel.find({ userId: userId as string }).sort({ createdAt: -1 }).lean();
    res.json(notifications);
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});

app.put('/api/notifications/:id/read', async (req, res) => {
  try {
    const updated = await NotificationModel.findOneAndUpdate(
      { id: req.params.id },
      { $set: { read: true } },
      { new: true }
    ).lean();
    res.json(updated);
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});

app.put('/api/notifications/read-all', async (req, res) => {
  try {
    const { userId } = req.body;
    if (!userId) return res.status(400).json({ error: 'userId is required' });
    await NotificationModel.updateMany({ userId, read: false }, { $set: { read: true } });
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});

// ANALYTICS SUMMARY
app.get('/api/analytics/summary', async (_req, res) => {
  try {
    const dbModules = await ModuleModel.find({ confirmed: true }).lean();
    const dbTasks = await TaskModel.find().lean();
    const dbTimeLogs = await TimeLogModel.find().lean();
    const dbUsers = await UserModel.find().lean();

    const moduleSummaries = dbModules.map(p => {
      const pTasks = dbTasks.filter(t => t.moduleId === p.id);
      const totalTasks = pTasks.length;
      const doneTasks = pTasks.filter(t => t.status === 'Done').length;
      const pctComplete = totalTasks ? Math.round((doneTasks / totalTasks) * 100) : 0;
      const plannedHours = pTasks.reduce((s, t) => s + t.estimatedHours, 0);
      const allLogs = dbTimeLogs.flatMap(l => l.entries || []);
      const loggedHours = pTasks.reduce((s, t) => s + allLogs.filter(e => e.taskId === t.id).reduce((a, e) => a + e.hours, 0), 0);
      const qScores = pTasks.filter(t => t.qualityScore != null).map(t => t.qualityScore as number);
      const avgQuality = qScores.length ? +(qScores.reduce((a, b) => a + b, 0) / qScores.length).toFixed(1) : null;
      const start = new Date(p.startDate).getTime();
      const end = new Date(p.endDate).getTime();
      const now = Date.now();
      const timeElapsedPct = (end - start) > 0 ? Math.min(100, Math.round(((now - start) / (end - start)) * 100)) : 0;
      let status = p.status as string;
      if (p.confirmed) {
        if (pctComplete >= 100) status = 'Completed';
        else if (pctComplete >= timeElapsedPct - 10) status = 'On Track';
        else if (pctComplete >= timeElapsedPct - 25) status = 'At Risk';
        else status = 'Delayed';
      }
      const daysToDeadline = Math.ceil((end - now) / (1000 * 60 * 60 * 24));

      const resourceCost = pTasks.reduce((sum, t) => {
        const userObj = dbUsers.find(u => u.id === t.assignedUserId);
        const rate = userObj ? userObj.hourlyRate : 40;
        const logs = allLogs.filter(e => e.taskId === t.id);
        const hours = logs.reduce((a, e) => a + e.hours, 0);
        return sum + (hours * rate);
      }, 0);
      const vendorCosts = p.vendorCosts ?? 0;
      const toolCosts = p.toolCosts ?? 0;
      const totalCost = resourceCost + vendorCosts + toolCosts;
      const margin = (p.revenue ?? 0) - totalCost;

      return {
        ...p,
        totalTasks,
        doneTasks,
        pctComplete,
        plannedHours,
        loggedHours,
        avgQuality,
        status,
        daysToDeadline,
        vendorCosts,
        toolCosts,
        resourceCost,
        totalCost,
        margin
      };
    });

    const userSummaries = dbUsers.filter(u => ['ID', 'GD'].includes(u.role)).map(u => {
      const uTasks = dbTasks.filter(t => t.assignedUserId === u.id);
      const hoursAssigned = uTasks.filter(t => t.status !== 'Done').reduce((s, t) => s + t.estimatedHours, 0);
      const allLogs = dbTimeLogs.filter(l => l.userId === u.id).flatMap(l => l.entries || []);
      const hoursLogged = allLogs.reduce((s, e) => s + e.hours, 0);
      const utilisation = u.hoursPerWeek > 0 ? Math.round((hoursAssigned / u.hoursPerWeek) * 100) : 0;
      return {
        userId: u.id,
        name: u.name,
        role: u.role,
        hoursAssigned,
        hoursLogged,
        hoursPerWeek: u.hoursPerWeek,
        utilisation,
        employeeId: u.employeeId,
        type: u.type,
        dept: u.dept,
        monthlyCTC: u.monthlyCTC,
        dailyCost: u.dailyCost,
        hourlyRate: u.hourlyRate
      };
    });

    res.json({ modules: moduleSummaries, users: userSummaries });
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});

// EXCEL DATA ENDPOINTS
app.get('/api/analytics/excel', async (_req, res) => {
  try {
    let excelDoc = await ExcelDataModel.findOne({ key: 'excel_data' }).lean();
    if (!excelDoc) {
      const excelJson = require('./excel_data.json');
      excelDoc = await ExcelDataModel.create({ key: 'excel_data', value: excelJson });
    }
    res.json(excelDoc.value);
  } catch (err) {
    console.error('Error loading excel_data from MongoDB:', err);
    res.status(500).json({ error: 'Failed to load Excel data' });
  }
});

app.post('/api/analytics/excel/member', async (req, res) => {
  try {
    const member = req.body;
    const excelDoc = await ExcelDataModel.findOne({ key: 'excel_data' });
    if (excelDoc) {
      if (!excelDoc.value.team_cost) excelDoc.value.team_cost = { members: [] };
      if (!excelDoc.value.team_cost.members) excelDoc.value.team_cost.members = [];
      excelDoc.value.team_cost.members.push(member);
      excelDoc.markModified('value');
      await excelDoc.save();
      res.json({ success: true, members: excelDoc.value.team_cost.members });
    } else {
      res.status(404).json({ error: 'Excel data document not found' });
    }
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});

app.delete('/api/analytics/excel/member/:role', async (req, res) => {
  try {
    const { role } = req.params;
    const excelDoc = await ExcelDataModel.findOne({ key: 'excel_data' });
    if (excelDoc && excelDoc.value?.team_cost?.members) {
      excelDoc.value.team_cost.members = excelDoc.value.team_cost.members.filter((m: any) => m.role !== role);
      excelDoc.markModified('value');
      await excelDoc.save();
      res.json({ success: true, members: excelDoc.value.team_cost.members });
    } else {
      res.status(404).json({ error: 'Excel data document not found' });
    }
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});

app.post('/api/analytics/excel/vendor', async (req, res) => {
  try {
    const vendor = req.body;
    const excelDoc = await ExcelDataModel.findOne({ key: 'excel_data' });
    if (excelDoc) {
      if (excelDoc.value.project_tracker) {
        const proj = excelDoc.value.project_tracker.find((p: any) => p.project_id === vendor.project_id);
        if (proj) {
          proj.vendor_cost = (proj.vendor_cost || 0) + Number(vendor.cost);
        }
      }
      excelDoc.markModified('value');
      await excelDoc.save();
      res.json({ success: true });
    } else {
      res.status(404).json({ error: 'Excel data document not found' });
    }
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});

app.post('/api/analytics/excel/tool', async (req, res) => {
  try {
    const tool = req.body;
    const excelDoc = await ExcelDataModel.findOne({ key: 'excel_data' });
    if (excelDoc) {
      if (!excelDoc.value.tool_cost) excelDoc.value.tool_cost = [];
      excelDoc.value.tool_cost.push(tool);
      excelDoc.markModified('value');
      await excelDoc.save();
      res.json({ success: true, tools: excelDoc.value.tool_cost });
    } else {
      res.status(404).json({ error: 'Excel data document not found' });
    }
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});

app.delete('/api/analytics/excel/tool/:index', async (req, res) => {
  try {
    const idx = parseInt(req.params.index, 10);
    const excelDoc = await ExcelDataModel.findOne({ key: 'excel_data' });
    if (excelDoc && excelDoc.value?.tool_cost) {
      excelDoc.value.tool_cost.splice(idx, 1);
      excelDoc.markModified('value');
      await excelDoc.save();
      res.json({ success: true, tools: excelDoc.value.tool_cost });
    } else {
      res.status(404).json({ error: 'Excel data document not found' });
    }
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});
// Trigger hot-reload seeding once more


const PORT = process.env.PORT || 3001;
if (!process.env.VERCEL) {
  app.listen(PORT, () => console.log(`ContentOps backend running on :${PORT}`));
}

export default app;
