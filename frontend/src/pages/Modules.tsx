import React, { useEffect, useState, useMemo } from 'react';
import { createPortal } from 'react-dom';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Cell, Legend } from 'recharts';
import { api } from '../api';
import { DeliverableTemplate, OdooModule, Module, Task, User, Submission, OverrunRequest, Leave, TimeLog, ContentCreationEst, canUserEditModule } from '../types';

const todayStr = new Date().toISOString().slice(0, 10);

function getDaysOverlap(lStart: string, lEnd: string, wStart: string, wEnd: string): number {
  const start = Math.max(new Date(lStart).getTime(), new Date(wStart).getTime());
  const end = Math.min(new Date(lEnd).getTime(), new Date(wEnd).getTime());
  if (start > end) return 0;
  
  let current = new Date(start);
  const endLimit = new Date(end);
  let count = 0;
  while (current <= endLimit) {
    const day = current.getDay();
    if (day !== 0 && day !== 6) {
      count++;
    }
    current.setDate(current.getDate() + 1);
  }
  return count;
}
import { useAuth } from '../context/AuthContext';

// ─── helpers ────────────────────────────────────────────────────────────────

type DraftTask = Omit<Task, 'id'> & { id: string };

const round2 = (val: number): number => Math.round((val + Number.EPSILON) * 100) / 100;

function isWeekend(dateStr: string): boolean {
  if (!dateStr) return false;
  const day = new Date(dateStr).getDay();
  return day === 0 || day === 6; // 0 = Sunday, 6 = Saturday
}

function addWorkDays(dateStr: string, days: number): string {
  let current = new Date(dateStr);
  while (current.getDay() === 0 || current.getDay() === 6) {
    current.setDate(current.getDate() + 1);
  }
  let count = 0;
  while (count < days) {
    current.setDate(current.getDate() + 1);
    if (current.getDay() !== 0 && current.getDay() !== 6) {
      count++;
    }
  }
  return current.toISOString().slice(0, 10);
}

export function getDurationMetricUnit(contentType?: string, uom?: string): string {
  if (uom) {
    const norm = uom.trim().toLowerCase();
    if (norm === 'hr' || norm === 'hrs' || norm === 'hour' || norm === 'hours') return 'Hours';
    if (norm === 'mins' || norm === 'min' || norm === 'minute' || norm === 'minutes') return 'Minutes';
    if (norm === 'days' || norm === 'day') return 'Days';
    if (norm === 'pages' || norm === 'page') return 'Pages';
    if (norm === 'questions' || norm === 'question' || norm === 'qs') return 'Questions';
    if (norm === 'words' || norm === 'word') return 'Words';
    return uom;
  }
  if (!contentType) return 'Hours';
  const mapping: Record<string, string> = {
    'ILT': 'Hours',
    'VILT': 'Hours',
    'WBT L1': 'Minutes',
    'WBT L2': 'Minutes',
    'WBT L3': 'Minutes',
    '2D Videos L1': 'Minutes',
    '2D Videos L2': 'Minutes',
    '2D Videos L3': 'Minutes',
    'One Pager': 'Pages',
    'Interactive PDF': 'Pages',
    'Pocket Card/Guide': 'Pages',
    'Question Banks': 'Questions',
    'Audio': 'Minutes',
    'Translation': 'Words',
  };
  return mapping[contentType] || 'Hours';
}

function workdaysBetween(startDateStr: string, endDateStr: string): number {
  if (!startDateStr || !endDateStr) return 0;
  let current = new Date(startDateStr);
  const end = new Date(endDateStr);
  let count = 0;
  while (current <= end) {
    const day = current.getDay();
    if (day !== 0 && day !== 6) {
      count++;
    }
    current.setDate(current.getDate() + 1);
  }
  return count;
}

function addDays(dateStr: string, days: number): string {
  const d = new Date(dateStr);
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}

function daysBetween(a: string, b: string): number {
  return Math.max(0, Math.round((new Date(b).getTime() - new Date(a).getTime()) / 86400000));
}

function fmtDate(dateStr: string): string {
  return new Date(dateStr).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
}

function assignByRole(roleRequired: 'ID' | 'GD' | 'SME', users: User[], current: DraftTask[]): string {
  if (roleRequired === 'SME') return 'sme';
  const eligible = users.filter(u => u.role === roleRequired);
  const load: Record<string, number> = {};
  eligible.forEach(u => { load[u.id] = 0; });
  current.forEach(t => { if (load[t.assignedUserId] !== undefined) load[t.assignedUserId] += t.estimatedHours; });
  return eligible.sort((a, b) => (load[a.id] ?? 0) - (load[b.id] ?? 0))[0]?.id ?? '';
}

function getRequiredRoleForTask(deliv: string, subDeliv: string, contentType: string, templates: DeliverableTemplate[]): 'ID' | 'GD' | 'SME' {
  const cleanSub = subDeliv.replace(/\s*\(Part\s+\d+\/\d+\)\s*$/, '');
  const t = templates.find(x => x.contentType === contentType && x.deliverable === deliv && x.subDeliverable === cleanSub);
  return t?.roleRequired || 'ID';
}

function generateDraftTasksForModule(p: Module, templates: DeliverableTemplate[], users: User[], estimations?: ContentCreationEst[]): Task[] {
  const selectedDeliverables = p.selectedDeliverables ?? [];
  const deliverableDependencies = p.deliverableDependencies ?? {};
  const sequentialSubDeliverables = p.sequentialSubDeliverables ?? {};
  const result: DraftTask[] = [];
  let taskCounter = 0;

  const est = estimations?.find(e => e.contentType === p.contentType);
  const workload: Record<number, Record<string, number>> = {};

  // Sort selectedDeliverables based on deliverableDependencies topologically
  const orderedDeliverables: string[] = [];
  const remaining = new Set(selectedDeliverables);
  let addedAny = true;
  while (remaining.size > 0 && addedAny) {
    addedAny = false;
    for (const d of remaining) {
      const pred = deliverableDependencies[d];
      if (!pred || !remaining.has(pred) || orderedDeliverables.includes(pred)) {
        orderedDeliverables.push(d);
        remaining.delete(d);
        addedAny = true;
        break;
      }
    }
  }
  if (remaining.size > 0) {
    remaining.forEach(d => orderedDeliverables.push(d));
  }

  const deliverableEndDays: Record<string, number> = {};

  orderedDeliverables.forEach((D) => {
    const pred = deliverableDependencies[D];
    let startDay = 0;
    if (pred && deliverableEndDays[pred] !== undefined) {
      startDay = deliverableEndDays[pred] + 1;
    }

    const templatesForD = templates.filter(t => t.contentType === p.contentType && t.deliverable === D);
    const isSequentialSub = sequentialSubDeliverables[D] ?? false;

    let currentSubStartDay = startDay;
    let maxDayForD = startDay;

    templatesForD.forEach((t) => {
      let factor = 1.0;
      if (est && p.unitQuantity !== undefined) {
        factor = p.unitQuantity / est.standardUnit;
      } else {
        factor = p.numModules;
      }
      const totalHours = Math.round(t.defaultHours * factor * 10) / 10;
      if (totalHours <= 0) return;

      const userId = assignByRole(t.roleRequired, users, result);
      
      let remainingHours = totalHours;
      let partNumber = 1;
      let maxDayForThisTask = currentSubStartDay;
      if (remainingHours <= 8) {
        let day = currentSubStartDay;
        while (true) {
          const cur = workload[day]?.[userId] || 0;
          if (cur + remainingHours <= 8) break;
          day++;
        }
        if (!workload[day]) workload[day] = {};
        workload[day][userId] = (workload[day][userId] || 0) + remainingHours;
        maxDayForThisTask = Math.max(maxDayForThisTask, day);

        result.push({
          id: `draft-${p.id}-${taskCounter++}`,
          moduleId: p.id,
          deliverable: t.deliverable,
          subDeliverable: t.subDeliverable,
          assignedUserId: userId,
          estimatedHours: remainingHours,
          dueDate: addDays(p.startDate, day),
          status: 'To Do',
          smeName: t.roleRequired === 'SME' ? '' : undefined,
        });
      } else {
        const totalParts = Math.ceil(totalHours / 8);
        while (remainingHours > 0) {
          const partHours = Math.min(8, remainingHours);

          let day = currentSubStartDay;
          while (true) {
            const cur = workload[day]?.[userId] || 0;
            if (cur + partHours <= 8) break;
            day++;
          }
          if (!workload[day]) workload[day] = {};
          workload[day][userId] = (workload[day][userId] || 0) + partHours;
          maxDayForThisTask = Math.max(maxDayForThisTask, day);

          result.push({
            id: `draft-${p.id}-${taskCounter++}`,
            moduleId: p.id,
            deliverable: t.deliverable,
            subDeliverable: `${t.subDeliverable} (Part ${partNumber}/${totalParts})`,
            assignedUserId: userId,
            estimatedHours: partHours,
            dueDate: addDays(p.startDate, day),
            status: 'To Do',
            smeName: t.roleRequired === 'SME' ? '' : undefined,
          });
          remainingHours -= partHours;
          partNumber++;
        }
      }
      maxDayForD = Math.max(maxDayForD, maxDayForThisTask);
      if (isSequentialSub) {
        currentSubStartDay = maxDayForThisTask + 1;
      }
    });

    // Custom deliverable handling
    if (templatesForD.length === 0) {
      let factor = 1.0;
      if (est && p.unitQuantity !== undefined) {
        factor = p.unitQuantity / est.standardUnit;
      } else {
        factor = p.numModules;
      }
      const totalHours = Math.round(8 * factor * 10) / 10;
      if (totalHours > 0) {
        const userId = users.find(u => u.role === 'ID')?.id ?? users[0]?.id ?? '';
        let remainingHours = totalHours;
        let partNumber = 1;
        let maxDayForThisTask = currentSubStartDay;

        if (remainingHours <= 8) {
          let day = currentSubStartDay;
          while (true) {
            const cur = workload[day]?.[userId] || 0;
            if (cur + remainingHours <= 8) break;
            day++;
          }
          if (!workload[day]) workload[day] = {};
          workload[day][userId] = (workload[day][userId] || 0) + remainingHours;
          maxDayForThisTask = Math.max(maxDayForThisTask, day);

          result.push({
            id: `draft-${p.id}-custom-gen-${taskCounter++}`,
            moduleId: p.id,
            deliverable: D,
            subDeliverable: D,
            assignedUserId: userId,
            estimatedHours: remainingHours,
            dueDate: addDays(p.startDate, day),
            status: 'To Do',
            smeName: undefined,
          });
        } else {
          const totalParts = Math.ceil(totalHours / 8);
          while (remainingHours > 0) {
            const partHours = Math.min(8, remainingHours);

            let day = currentSubStartDay;
            while (true) {
              const cur = workload[day]?.[userId] || 0;
              if (cur + partHours <= 8) break;
              day++;
            }
            if (!workload[day]) workload[day] = {};
            workload[day][userId] = (workload[day][userId] || 0) + partHours;
            maxDayForThisTask = Math.max(maxDayForThisTask, day);

            result.push({
              id: `draft-${p.id}-custom-gen-${taskCounter++}`,
              moduleId: p.id,
              deliverable: D,
              subDeliverable: `${D} (Part ${partNumber}/${totalParts})`,
              assignedUserId: userId,
              estimatedHours: partHours,
              dueDate: addDays(p.startDate, day),
              status: 'To Do',
              smeName: undefined,
            });
            remainingHours -= partHours;
            partNumber++;
          }
        }
        maxDayForD = Math.max(maxDayForD, maxDayForThisTask);
      }
    }

    deliverableEndDays[D] = maxDayForD;
  });

  return result as Task[];
}
// const STATUS_COLOR: Record<string, string> = {
//   'On Track': 'bg-green-100 text-green-700 border border-green-200',
//   'At Risk': 'bg-amber-100 text-amber-700 border border-amber-200',
//   'Delayed': 'bg-red-100 text-red-700 border border-red-200',
//   'Completed': 'bg-blue-100 text-blue-700 border border-blue-200',
//   'Active': 'bg-purple-100 text-purple-700 border border-purple-200',
//   'Planning': 'bg-gray-100 text-gray-600 border border-gray-200',
// };
    const STATUS_COLOR: Record<string, string> = {
      Draft: 'bg-gray-100 text-gray-600 border border-gray-200',

      Active: 'bg-blue-100 text-blue-700 border border-blue-200',

      'At Risk': 'bg-amber-100 text-amber-700 border border-amber-200',

      Delayed: 'bg-red-100 text-red-700 border border-red-200',

      Completed: 'bg-green-100 text-green-700 border border-green-200',
    };
// function getModuleProgressStatus(module: Module, tasks: Task[]): string {
//   if (!module.confirmed) return module.status;
//   const total = tasks.length;
//   if (!total) return 'Active';
//   const done = tasks.filter(t => t.status === 'Done').length;
//   const pctComplete = Math.round((done / total) * 100);
//   const start = new Date(module.startDate).getTime();
//   const end = new Date(module.endDate).getTime();
//   const now = Date.now();
//   const timeElapsed = Math.min(100, Math.max(0, Math.round(((now - start) / (end - start)) * 100)));
//   if (pctComplete >= 100) return 'Completed';
//   if (pctComplete >= timeElapsed - 10) return 'On Track';
//   if (pctComplete >= timeElapsed - 25) return 'At Risk';
//   return 'Delayed';
// }
function getModuleProgressStatus(module: Module, tasks: Task[]): string {
  // Draft projects
  if (!module.confirmed) return 'Draft';

  // No tasks yet
  if (tasks.length === 0) return 'Active';

  // All work completed
  const allDone = tasks.every(t => t.status === 'Done');
  if (allDone) return 'Completed';

  const today = new Date(todayStr);

  // Any overdue task?
  const hasOverdueTask = tasks.some(t =>
    t.status !== 'Done' &&
    new Date(t.dueDate) < today
  );

  if (hasOverdueTask) return 'Delayed';

  // Any task due within next 3 days?
  const threeDaysLater = new Date(today);
  threeDaysLater.setDate(today.getDate() + 3);

  const hasUpcomingTask = tasks.some(t => {
    const due = new Date(t.dueDate);

    return (
      t.status !== 'Done' &&
      due >= today &&
      due <= threeDaysLater
    );
  });

  if (hasUpcomingTask) return 'At Risk';

  return 'Active';
}



const ProgressBar: React.FC<{ value: number; color?: string }> = ({ value, color = 'bg-purple-500' }) => (
  <div className="flex items-center gap-2 w-full">
    <div className="flex-1 bg-gray-100 rounded-full h-2">
      <div className={`${color} h-2 rounded-full transition-all`} style={{ width: `${Math.min(value, 100)}%` }} />
    </div>
    <span className="text-xs text-gray-500 w-8 text-right font-medium">{value}%</span>
  </div>
);

// ─── Gantt chart ─────────────────────────────────────────────────────────────

const GanttView: React.FC<{ module: Module; tasks: Task[] }> = ({ module, tasks }) => {
  const totalDays = daysBetween(module.startDate, module.endDate) || 1;

  const grouped = tasks.reduce<Record<string, Task[]>>((acc, t) => {
    (acc[t.deliverable] = acc[t.deliverable] ?? []).push(t);
    return acc;
  }, {});

  const rows = Object.entries(grouped).map(([deliv, rows]) => {
    const totalHrs = rows.reduce((s, t) => s + t.estimatedHours, 0);
    const duration = Math.max(1, Math.ceil(totalHrs / 8));
    const latestDue = rows.reduce((mx, t) => (t.dueDate > mx ? t.dueDate : mx), module.startDate);
    const startDays = Math.max(0, daysBetween(module.startDate, latestDue) - duration);
    return { name: deliv, offset: startDays, duration };
  });

  const chartData = rows.map(r => ({ ...r, label: r.name }));
  const chartH = Math.max(200, chartData.length * 38 + 60);

  const tickFormatter = (val: number) => fmtDate(addDays(module.startDate, val));

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between text-xs text-gray-400 px-1">
        <span>📅 {fmtDate(module.startDate)}</span>
        <span>🏁 {fmtDate(module.endDate)}</span>
      </div>
      <ResponsiveContainer width="100%" height={chartH}>
        <BarChart layout="vertical" data={chartData} margin={{ left: 10, right: 20, top: 8, bottom: 20 }}>
          <XAxis type="number" domain={[0, totalDays]} tickFormatter={tickFormatter}
            tick={{ fontSize: 10 }} tickCount={6} />
          <YAxis type="category" dataKey="name" width={148} tick={{ fontSize: 11 }} />
          <Tooltip
            formatter={(_val: number, name: string, props: any) => {
              if (name === 'duration') return [`${props.payload.duration} days`, 'Duration'];
              return [null, null];
            }}
            labelFormatter={label => label}
          />
          <Bar dataKey="offset" stackId="g" fill="transparent" />
          <Bar dataKey="duration" stackId="g" radius={[3, 3, 3, 3]}>
            {chartData.map((_, i) => (
              <Cell key={i} fill={i % 2 === 0 ? '#7c3aed' : '#a78bfa'} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
};

// ─── Module Form ─────────────────────────────────────────────────────────────

const getDefaultDependenciesAndSequencing = (contentType: string, selected: string[]) => {
  const deps: Record<string, string> = {};
  const seq: Record<string, boolean> = {};

  // All selected deliverables have sequential sub-deliverables by default
  selected.forEach(d => {
    seq[d] = true;
  });

  // Logical chain of dependencies
  // ILT / VILT
  if (contentType === 'ILT' || contentType === 'VILT') {
    if (selected.includes('LDD') && selected.includes('HLDD')) deps['LDD'] = 'HLDD';
    if (selected.includes('PPT') && selected.includes('LDD')) deps['PPT'] = 'LDD';
    if (selected.includes('Instructor Guide') && selected.includes('PPT')) deps['Instructor Guide'] = 'PPT';
    if (selected.includes('Participant Workbook') && selected.includes('PPT')) deps['Participant Workbook'] = 'PPT';
    if (selected.includes('Review')) {
      if (selected.includes('Participant Workbook')) deps['Review'] = 'Participant Workbook';
      else if (selected.includes('Instructor Guide')) deps['Review'] = 'Instructor Guide';
      else if (selected.includes('PPT')) deps['Review'] = 'PPT';
      else if (selected.includes('LDD')) deps['Review'] = 'LDD';
    }
  }
  // WBT L1 / WBT L2 / WBT L3
  else if (contentType.startsWith('WBT')) {
    if (selected.includes('LDD') && selected.includes('HLDD')) deps['LDD'] = 'HLDD';
    if (selected.includes('Storyboarding') && selected.includes('LDD')) deps['Storyboarding'] = 'LDD';
    if (selected.includes('WBT Creation') && selected.includes('Storyboarding')) deps['WBT Creation'] = 'Storyboarding';
    if (selected.includes('Review')) {
      if (selected.includes('WBT Creation')) deps['Review'] = 'WBT Creation';
      else if (selected.includes('Storyboarding')) deps['Review'] = 'Storyboarding';
    }
  }
  // 2D Videos L1 / 2D Videos L2 / 2D Videos L3
  else if (contentType.startsWith('2D Videos')) {
    if (selected.includes('Video Creation') && selected.includes('Storyboarding')) deps['Video Creation'] = 'Storyboarding';
    if (selected.includes('Internal QA') && selected.includes('Video Creation')) deps['Internal QA'] = 'Video Creation';
    if (selected.includes('Feedback Integration') && selected.includes('Internal QA')) deps['Feedback Integration'] = 'Internal QA';
  }
  // One Pager / Interactive PDF / Pocket Card/Guide
  else if (contentType === 'One Pager' || contentType === 'Interactive PDF' || contentType === 'Pocket Card/Guide') {
    if (selected.includes('Content Crafting') && selected.includes('Storyboarding')) deps['Content Crafting'] = 'Storyboarding';
    if (selected.includes('Page Creation') && selected.includes('Storyboarding')) deps['Page Creation'] = 'Storyboarding';
    if (selected.includes('Page Design')) {
      if (selected.includes('Content Crafting')) deps['Page Design'] = 'Content Crafting';
      else if (selected.includes('Page Creation')) deps['Page Design'] = 'Page Creation';
    }
    if (selected.includes('Internal QA')) {
      if (selected.includes('Page Design')) deps['Internal QA'] = 'Page Design';
      else if (selected.includes('Content Crafting')) deps['Internal QA'] = 'Content Crafting';
    }
    if (selected.includes('Feedback Integration') && selected.includes('Internal QA')) deps['Feedback Integration'] = 'Internal QA';
  }
  // Audio
  else if (contentType === 'Audio') {
    if (selected.includes('Recording') && selected.includes('Scripting')) deps['Recording'] = 'Scripting';
  }
  // Translation
  else if (contentType === 'Translation') {
    if (selected.includes('Internal QA') && selected.includes('Script Translation')) deps['Internal QA'] = 'Script Translation';
    if (selected.includes('Integration') && selected.includes('Internal QA')) deps['Integration'] = 'Internal QA';
  }

  return { deps, seq };
};

const ModuleForm: React.FC<{
  odooModules: OdooModule[];
  templates: DeliverableTemplate[];
  users: User[];
  estimations: ContentCreationEst[];
  clientList: string[];
  allTasks: Task[];
  leaves: Leave[];
  onCreated: () => void;
  onCancel: () => void;
}> = ({ odooModules, templates, users, estimations, clientList, allTasks, leaves, onCreated, onCancel }) => {
  const { user } = useAuth();
  const [clients, setClients] = useState<string[]>(clientList);

  useEffect(() => {
    setClients(clientList);
  }, [clientList]);

  const [isAddingNewClient, setIsAddingNewClient] = useState(false);
  const [newClientInput, setNewClientInput] = useState('');
  const contentTypes = useMemo(() => {
    if (estimations.length > 0) {
      return estimations.map(e => e.contentType);
    }
    return [...new Set(templates.map(t => t.contentType))];
  }, [estimations, templates]);

  const allDeliverables = (ct: string) => {
    const fromTemplates = [...new Set(templates.filter(t => t.contentType === ct).map(t => t.deliverable))];
    if (fromTemplates.length > 0) return fromTemplates;
    return ['HLDD', 'LDD', 'Review', 'QA'];
  };

  const [form, setForm] = useState({
    id: '', name: '', client: '', contentType: contentTypes[0] ?? '',
    numModules: 1, startDate: '', endDate: '', revenue: '',
    vendorCosts: '0', toolCosts: '0',
    revenueType: 'Fixed' as 'Fixed' | 'RateCard',
    budgetAlertThreshold: '',
    useAiEstimation: false,
    unitQuantity: 1,
  });

  const selectedEst = useMemo(() => {
    return estimations.find(e => e.contentType === form.contentType);
  }, [estimations, form.contentType]);

  const [customDeliverables, setCustomDeliverables] = useState<string[]>([]);
  const [selectedDeliverables, setSelectedDeliverables] = useState<string[]>([]);
  const [deliverableDependencies, setDeliverableDependencies] = useState<Record<string, string>>({});
  const [sequentialSubDeliverables, setSequentialSubDeliverables] = useState<Record<string, boolean>>({});

  useEffect(() => {
    if (form.contentType) {
      setSelectedDeliverables(allDeliverables(form.contentType));
    }
  }, [form.contentType]);

  useEffect(() => {
    if (form.contentType && selectedDeliverables.length > 0) {
      const { deps, seq } = getDefaultDependenciesAndSequencing(form.contentType, selectedDeliverables);
      setDeliverableDependencies(deps);
      setSequentialSubDeliverables(seq);
    }
  }, [form.contentType, selectedDeliverables]);

  const [showOdoo, setShowOdoo] = useState(false);
  const [drafts, setDrafts] = useState<DraftTask[]>([]);
  const [module, setModule] = useState<Module | null>(null);
  const [collapsed, setCollapsed] = useState<Record<string, boolean>>({});
  const [planView, setPlanView] = useState<'table' | 'gantt'>('table');
  const [saving, setSaving] = useState(false);
  const [confirming, setConfirming] = useState(false);

  const handleContentTypeChange = (ct: string) => {
    const est = estimations.find(e => e.contentType === ct);
    setForm(f => ({
      ...f,
      contentType: ct,
      unitQuantity: est ? est.standardUnit : 1
    }));
    setCustomDeliverables([]);
  };

  const toggleDeliverable = (d: string) =>
    setSelectedDeliverables(prev => prev.includes(d) ? prev.filter(x => x !== d) : [...prev, d]);

  const handleOdooSelect = (op: OdooModule) => {
    const ct = contentTypes.includes(op.contentType) ? op.contentType : (contentTypes[0] ?? '');
    const preSelected = op.deliverables && op.deliverables.length > 0 ? op.deliverables : allDeliverables(ct);
    const est = estimations.find(e => e.contentType === ct);
    setForm({
      id: op.id || '',
      name: op.name,
      client: op.client,
      contentType: ct,
      numModules: 1,
      startDate: op.startDate,
      endDate: op.endDate,
      revenue: String(op.revenue),
      vendorCosts: '0',
      toolCosts: '0',
      revenueType: 'Fixed',
      budgetAlertThreshold: String(Math.round(op.revenue * 0.9)),
      useAiEstimation: false,
      unitQuantity: est ? est.standardUnit : 1,
    });
    setSelectedDeliverables(preSelected);
    setShowOdoo(false);
  };

  const generateDrafts = (f: typeof form): DraftTask[] => {
    const result: DraftTask[] = [];
    let taskCounter = 0;
    
    const userTime: Record<string, { day: number; hours: number }> = {};
    users.forEach(u => {
      userTime[u.id] = { day: 0, hours: 0 };
    });
    userTime['sme'] = { day: 0, hours: 0 };

    // Sort selectedDeliverables based on deliverableDependencies topologically
    const orderedDeliverables: string[] = [];
    const remaining = new Set(selectedDeliverables);
    let addedAny = true;
    while (remaining.size > 0 && addedAny) {
      addedAny = false;
      for (const d of selectedDeliverables) {
        if (!remaining.has(d)) continue;
        const pred = deliverableDependencies[d];
        if (!pred || !remaining.has(pred) || orderedDeliverables.includes(pred)) {
          orderedDeliverables.push(d);
          remaining.delete(d);
          addedAny = true;
          break;
        }
      }
    }
    if (remaining.size > 0) {
      remaining.forEach(d => orderedDeliverables.push(d));
    }

    const deliverableEnd: Record<string, { day: number; hour: number }> = {};

    orderedDeliverables.forEach((D) => {
      const pred = deliverableDependencies[D];
      let startDay = 0;
      let startHour = 0;
      if (pred && deliverableEnd[pred] !== undefined) {
        startDay = deliverableEnd[pred].day;
        startHour = deliverableEnd[pred].hour;
      }

      const templatesForD = templates.filter(t => t.contentType === f.contentType && t.deliverable === D);
      const isSequentialSub = sequentialSubDeliverables[D] ?? false;

      let currentSubStart = { day: startDay, hour: startHour };
      let maxEndForD = { day: startDay, hour: startHour };

      templatesForD.forEach((t) => {
        let factor = 1.0;
        if (selectedEst) {
          factor = f.unitQuantity / selectedEst.standardUnit;
        } else {
          factor = f.numModules;
        }
        
        const totalHours = Math.round(t.defaultHours * factor * 10) / 10;
        if (totalHours <= 0) return;

        const userId = assignByRole(t.roleRequired, users, result);
        
        let remainingHours = totalHours;
        if (!userTime[userId]) {
          userTime[userId] = { day: 0, hours: 0 };
        }

        let day = Math.max(userTime[userId].day, currentSubStart.day);
        let hoursWorkedOnDay = 0;
        if (day === userTime[userId].day && day === currentSubStart.day) {
          hoursWorkedOnDay = Math.max(userTime[userId].hours, currentSubStart.hour);
        } else if (day === userTime[userId].day) {
          hoursWorkedOnDay = userTime[userId].hours;
        } else if (day === currentSubStart.day) {
          hoursWorkedOnDay = currentSubStart.hour;
        }

        if (hoursWorkedOnDay >= 8) {
          day++;
          hoursWorkedOnDay = 0;
        }

        let endDay = day;
        let endHour = hoursWorkedOnDay;

        if (remainingHours <= (8 - hoursWorkedOnDay)) {
          endDay = day;
          endHour = hoursWorkedOnDay + remainingHours;
          userTime[userId].day = endDay;
          userTime[userId].hours = endHour;

          result.push({
            id: `draft-${taskCounter++}`,
            moduleId: '',
            deliverable: t.deliverable,
            subDeliverable: t.subDeliverable,
            assignedUserId: userId,
            estimatedHours: round2(remainingHours),
            dueDate: addWorkDays(f.startDate, endDay),
            status: 'To Do',
            smeName: t.roleRequired === 'SME' ? '' : undefined,
          });
        } else {
          const firstPartHours = round2(8 - hoursWorkedOnDay);
          let totalParts = 0;
          if (firstPartHours > 0) {
            totalParts = 1 + Math.ceil((remainingHours - firstPartHours) / 8);
          } else {
            totalParts = Math.ceil(remainingHours / 8);
          }

          let partNumber = 1;
          
          if (firstPartHours > 0) {
            endDay = day;
            endHour = 8;
            userTime[userId].day = endDay;
            userTime[userId].hours = endHour;

            result.push({
              id: `draft-${taskCounter++}`,
              moduleId: '',
              deliverable: t.deliverable,
              subDeliverable: `${t.subDeliverable} (Part ${partNumber}/${totalParts})`,
              assignedUserId: userId,
              estimatedHours: round2(firstPartHours),
              dueDate: addWorkDays(f.startDate, endDay),
              status: 'To Do',
              smeName: t.roleRequired === 'SME' ? '' : undefined,
            });

            remainingHours = round2(remainingHours - firstPartHours);
            partNumber++;
          }

          while (remainingHours > 0) {
            day++;
            const partHours = round2(Math.min(8, remainingHours));
            endDay = day;
            endHour = partHours;
            userTime[userId].day = endDay;
            userTime[userId].hours = endHour;

            result.push({
              id: `draft-${taskCounter++}`,
              moduleId: '',
              deliverable: t.deliverable,
              subDeliverable: `${t.subDeliverable} (Part ${partNumber}/${totalParts})`,
              assignedUserId: userId,
              estimatedHours: round2(partHours),
              dueDate: addWorkDays(f.startDate, endDay),
              status: 'To Do',
              smeName: t.roleRequired === 'SME' ? '' : undefined,
            });

            remainingHours = round2(remainingHours - partHours);
            partNumber++;
          }
        }

        const isTimeLater = (a: { day: number, hour: number }, b: { day: number, hour: number }) => {
          if (a.day !== b.day) return a.day > b.day;
          return a.hour > b.hour;
        };

        if (isTimeLater({ day: endDay, hour: endHour }, maxEndForD)) {
          maxEndForD = { day: endDay, hour: endHour };
        }

        if (isSequentialSub) {
          currentSubStart = { day: endDay, hour: endHour };
        }
      });

      // Custom deliverable handling
      if (templatesForD.length === 0) {
        let factor = 1.0;
        if (selectedEst) {
          factor = f.unitQuantity / selectedEst.standardUnit;
        } else {
          factor = f.numModules;
        }
        
        const totalHours = Math.round(8 * factor * 10) / 10;
        if (totalHours > 0) {
          const userId = users.find(u => u.role === 'ID')?.id ?? users[0]?.id ?? '';
          
          let remainingHours = totalHours;
          if (!userTime[userId]) {
            userTime[userId] = { day: 0, hours: 0 };
          }

          let day = Math.max(userTime[userId].day, currentSubStart.day);
          let hoursWorkedOnDay = 0;
          if (day === userTime[userId].day && day === currentSubStart.day) {
            hoursWorkedOnDay = Math.max(userTime[userId].hours, currentSubStart.hour);
          } else if (day === userTime[userId].day) {
            hoursWorkedOnDay = userTime[userId].hours;
          } else if (day === currentSubStart.day) {
            hoursWorkedOnDay = currentSubStart.hour;
          }

          if (hoursWorkedOnDay >= 8) {
            day++;
            hoursWorkedOnDay = 0;
          }

          let endDay = day;
          let endHour = hoursWorkedOnDay;

          if (remainingHours <= (8 - hoursWorkedOnDay)) {
            endDay = day;
            endHour = hoursWorkedOnDay + remainingHours;
            userTime[userId].day = endDay;
            userTime[userId].hours = endHour;

            result.push({
              id: `draft-custom-gen-${taskCounter++}-${Date.now()}`,
              moduleId: '',
              deliverable: D,
              subDeliverable: D,
              assignedUserId: userId,
              estimatedHours: round2(remainingHours),
              dueDate: addWorkDays(f.startDate, endDay),
              status: 'To Do',
              smeName: undefined,
            });
          } else {
            const firstPartHours = round2(8 - hoursWorkedOnDay);
            let totalParts = 0;
            if (firstPartHours > 0) {
              totalParts = 1 + Math.ceil((remainingHours - firstPartHours) / 8);
            } else {
              totalParts = Math.ceil(remainingHours / 8);
            }

            let partNumber = 1;
            
            if (firstPartHours > 0) {
              endDay = day;
              endHour = 8;
              userTime[userId].day = endDay;
              userTime[userId].hours = endHour;

              result.push({
                id: `draft-custom-gen-${taskCounter++}-${Date.now()}`,
                moduleId: '',
                deliverable: D,
                subDeliverable: `${D} (Part ${partNumber}/${totalParts})`,
                assignedUserId: userId,
                estimatedHours: round2(firstPartHours),
                dueDate: addWorkDays(f.startDate, endDay),
                status: 'To Do',
                smeName: undefined,
              });

              remainingHours = round2(remainingHours - firstPartHours);
              partNumber++;
            }

            while (remainingHours > 0) {
              day++;
              const partHours = round2(Math.min(8, remainingHours));
              endDay = day;
              endHour = partHours;
              userTime[userId].day = endDay;
              userTime[userId].hours = endHour;

              result.push({
                id: `draft-custom-gen-${taskCounter++}-${Date.now()}`,
                moduleId: '',
                deliverable: D,
                subDeliverable: `${D} (Part ${partNumber}/${totalParts})`,
                assignedUserId: userId,
                estimatedHours: round2(partHours),
                dueDate: addWorkDays(f.startDate, endDay),
                status: 'To Do',
                smeName: undefined,
              });

              remainingHours = round2(remainingHours - partHours);
              partNumber++;
            }
          }

          const isTimeLater = (a: { day: number, hour: number }, b: { day: number, hour: number }) => {
            if (a.day !== b.day) return a.day > b.day;
            return a.hour > b.hour;
          };

          if (isTimeLater({ day: endDay, hour: endHour }, maxEndForD)) {
            maxEndForD = { day: endDay, hour: endHour };
          }
        }
      }

      deliverableEnd[D] = maxEndForD;
    });

    return result;
  };

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name || !form.name.trim()) {
      alert('Please enter a Module Name.');
      return;
    }
    if (!form.startDate || !form.endDate) return;

    let clientVal = form.client;
    if (isAddingNewClient) {
      const val = newClientInput.trim();
      if (!val) {
        alert('Please enter a client name.');
        return;
      }
      clientVal = val;
      if (!clients.includes(val)) {
        setClients(prev => [...prev, val].sort());
      }
      setForm(f => ({ ...f, client: val }));
      setNewClientInput('');
      setIsAddingNewClient(false);
    }

    if (!clientVal) {
      alert('Please select or enter a client.');
      return;
    }

    if (!form.revenue || Number(form.revenue) <= 0 || isNaN(Number(form.revenue))) {
      alert('Planned Revenue must be greater than 0.');
      return;
    }

    const d = generateDrafts({ ...form, client: clientVal });
    if (d.length === 0) {
      alert('No templates found for the selected deliverables. Please select at least one deliverable.');
      return;
    }
    if (d.some(t => t.dueDate > form.endDate)) {
      alert(`Cannot generate deliverable plan because the required tasks extend beyond the suggested end date of ${form.endDate}. Please extend the End Date.`);
      return;
    }
    setSaving(true);
    try {
      const { id: customIdInput, ...formRest } = form;
      const finalId = customIdInput?.trim() || undefined;
      const proj = await api.createModule({
        id: finalId,
        status: 'Active',
        ...formRest,
        sdm: user?.name,
        createdByUserId: user?.id,
        client: clientVal,
        numModules: Number(form.numModules),
        revenue: form.revenue ? Number(form.revenue) : undefined,
        vendorCosts: form.vendorCosts ? Number(form.vendorCosts) : 0,
        toolCosts: form.toolCosts ? Number(form.toolCosts) : 0,
        budgetAlertThreshold: form.budgetAlertThreshold ? Number(form.budgetAlertThreshold) : undefined,
        revenueType: form.revenueType,
        selectedDeliverables,
        useAiEstimation: form.useAiEstimation,
        unitQuantity: Number(form.unitQuantity),
        deliverableDependencies,
        sequentialSubDeliverables,
      });
      setModule(proj);
      setDrafts(d.map(dt => ({ ...dt, moduleId: proj.id })));
    } catch (err: any) {
      alert(err.message || 'Failed to create module');
    } finally {
      setSaving(false);
    }
  };

  const getDraftUserCapacityInfo = (userId: string, currentDraftTaskId?: string) => {
    const u = users.find(x => x.id === userId);
    if (!u) return null;

    if (!form.startDate || !form.endDate) return null;

    const days = workdaysBetween(form.startDate, form.endDate);
    const dailyHours = (u.hoursPerWeek || 40) / 5;
    const totalCapacity = days * dailyHours;

    const leaveDays = (leaves || [])
      .filter(l => l.userId === u.id)
      .reduce((sum, l) => sum + getDaysOverlap(l.startDate, l.endDate, form.startDate, form.endDate), 0);
    const leaveHours = leaveDays * dailyHours;
    const netCapacity = Math.max(0, totalCapacity - leaveHours);

    const otherAllocated = (allTasks || [])
      .filter(t => t.assignedUserId === u.id && t.dueDate >= form.startDate && t.dueDate <= form.endDate)
      .reduce((sum, t) => sum + t.estimatedHours, 0);

    const draftAllocated = drafts
      .filter(t => t.id !== currentDraftTaskId && t.assignedUserId === u.id)
      .reduce((sum, t) => sum + t.estimatedHours, 0);

    const availableBeforeThis = round2(netCapacity - otherAllocated - draftAllocated);
    
    return {
      netCapacity,
      availableBeforeThis,
    };
  };

  const handleConfirm = async () => {
    if (!module) return;
    setConfirming(true);
    try {
      await api.createTasksBulk(drafts.map(({ id: _id, ...rest }) => rest));
      await api.confirmModule(module.id);
      onCreated();
    } catch (err: any) {
      alert(err.message || 'Failed to confirm plan');
    } finally {
      setConfirming(false);
    }
  };

  const deliverableGroups = drafts.reduce<Record<string, DraftTask[]>>((acc, t) => {
    (acc[t.deliverable] = acc[t.deliverable] ?? []).push(t);
    return acc;
  }, {});

  const totalIDHrs = drafts.filter(d => users.find(u => u.id === d.assignedUserId)?.role === 'ID').reduce((s, d) => s + d.estimatedHours, 0);
  const totalGDHrs = drafts.filter(d => users.find(u => u.id === d.assignedUserId)?.role === 'GD').reduce((s, d) => s + d.estimatedHours, 0);
  const assignedNames = [...new Set(drafts.map(d => d.assignedUserId))].map(id => users.find(u => u.id === id)?.name ?? id).filter(n => n !== 'sme');
  const eligibleByRole = (role: 'ID' | 'GD') => users.filter(u => u.role === role);

  // ── plan confirmation view ──────────────────────────────────────────────────
  if (module && drafts.length > 0) {
    const planModule: Module = { ...module, startDate: form.startDate, endDate: form.endDate };
    const exceedingTasks = drafts.filter(t => t.dueDate > module.endDate);
    const hasExceedingDates = exceedingTasks.length > 0;
    return (
      <div className="space-y-4">
        {/* Summary bar */}
        <div className="bg-purple-50 border border-purple-100 rounded-xl p-4 flex flex-wrap gap-5 text-sm">
          <div><span className="text-gray-500">Module:</span> <strong>{module.name}</strong></div>
          <div><span className="text-gray-500">Dates:</span> {module.startDate} → {module.endDate}</div>
          {module.revenue && <div><span className="text-gray-500">Revenue:</span> <strong>₹{Number(module.revenue).toLocaleString('en-IN')}</strong></div>}
          <div><span className="text-gray-500">ID hrs:</span> <strong>{totalIDHrs}</strong></div>
          <div><span className="text-gray-500">GD hrs:</span> <strong>{totalGDHrs}</strong></div>
          <div><span className="text-gray-500">Team:</span> {assignedNames.join(', ')}</div>
        </div>

        {/* View toggle */}
        <div className="flex items-center gap-2">
          <span className="text-sm text-gray-500 mr-1">View:</span>
          {(['table', 'gantt'] as const).map(v => (
            <button key={v} onClick={() => setPlanView(v)}
              className={`text-sm px-3 py-1 rounded-md border transition ${planView === v ? 'bg-purple-600 text-white border-purple-600' : 'border-gray-200 text-gray-600 hover:bg-gray-50'}`}>
              {v === 'table' ? '📋 Table' : '📊 Gantt'}
            </button>
          ))}
        </div>

        {planView === 'gantt' ? (
          <div className="bg-white border border-gray-100 rounded-xl p-5">
            <GanttView module={planModule} tasks={drafts as unknown as Task[]} />
          </div>
        ) : (
          Object.entries(deliverableGroups).map(([deliv, rows]) => (
            <div key={deliv} className="bg-white border border-gray-100 rounded-xl overflow-hidden">
              <button className="w-full flex items-center justify-between px-4 py-3 bg-gray-50 text-sm font-semibold text-gray-700 hover:bg-gray-100"
                onClick={() => setCollapsed(c => ({ ...c, [deliv]: !c[deliv] }))}>
                <span>{deliv}</span>
                <span className="text-gray-400">{collapsed[deliv] ? '▶' : '▼'}</span>
              </button>
              {!collapsed[deliv] && (
                <table className="w-full text-sm">
                   <thead>
                    <tr className="text-xs text-gray-500 border-b border-gray-100">
                      <th className="text-left px-4 py-2">Sub-deliverable</th>
                      <th className="text-left px-4 py-2">Hours</th>
                      <th className="text-left px-4 py-2">Assigned To</th>
                      <th className="text-left px-4 py-2">Available Capacity</th>
                      <th className="text-left px-4 py-2">Due Date</th>
                      <th className="px-4 py-2" />
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map(row => {
                      const isSME = row.smeName !== undefined;
                      return (
                        <tr key={row.id} className="border-b border-gray-50 last:border-0 hover:bg-gray-50/50">
                          <td className="px-4 py-2">
                            <input type="text" value={row.subDeliverable}
                              onChange={e => setDrafts(prev => prev.map(d => d.id === row.id ? { ...d, subDeliverable: e.target.value } : d))}
                              className="w-full border border-gray-200 rounded px-2 py-1 text-sm text-gray-800" />
                          </td>
                          <td className="px-4 py-2">
                            <input type="number" min={0.01} step="any" value={round2(row.estimatedHours)}
                              onChange={e => {
                                const val = Number(e.target.value);
                                setDrafts(prev => prev.map(d => d.id === row.id ? { ...d, estimatedHours: isNaN(val) ? 0 : round2(val) } : d));
                              }}
                              className="w-20 border border-gray-200 rounded px-2 py-1 text-sm" />
                          </td>
                          <td className="px-4 py-2">
                            {isSME ? (
                              <div className="flex items-center gap-2">
                                <input type="text" placeholder="SME name" value={row.smeName ?? ''}
                                  onChange={e => setDrafts(prev => prev.map(d => d.id === row.id ? { ...d, smeName: e.target.value } : d))}
                                  className="border border-gray-200 rounded px-2 py-1 text-sm w-36" />
                                <button type="button" onClick={() => setDrafts(prev => prev.map(d => d.id === row.id ? { ...d, smeName: undefined, assignedUserId: users[0]?.id ?? '' } : d))}
                                  className="text-xs text-red-500 hover:underline">Cancel SME</button>
                              </div>
                            ) : (
                              <select value={row.assignedUserId}
                                onChange={e => {
                                  const val = e.target.value;
                                  if (val === 'sme') {
                                    setDrafts(prev => prev.map(d => d.id === row.id ? { ...d, assignedUserId: 'sme', smeName: '' } : d));
                                  } else {
                                    setDrafts(prev => prev.map(d => d.id === row.id ? { ...d, assignedUserId: val } : d));
                                  }
                                }}
                                className="border border-gray-200 rounded px-2 py-1 text-sm max-w-[200px]">
                                <option value="sme">SME (External)</option>
                                {(() => {
                                  const requiredRole = getRequiredRoleForTask(row.deliverable, row.subDeliverable, form.contentType, templates);
                                  return users
                                    .filter(u => u.role === requiredRole)
                                    .map(u => (
                                      <option key={u.id} value={u.id}>
                                        {u.name} ({u.role})
                                      </option>
                                    ));
                                })()}
                              </select>
                            )}
                          </td>
                          <td className="px-4 py-2 whitespace-nowrap">
                            {(() => {
                              if (isSME) return <span className="text-gray-400 text-xs">-</span>;
                              const cap = getDraftUserCapacityInfo(row.assignedUserId, row.id);
                              if (!cap) return <span className="text-gray-400 text-xs">-</span>;
                              const left = round2(cap.availableBeforeThis - row.estimatedHours);
                              const isOver = left < 0;
                              return (
                                <span className={`text-xs font-semibold ${isOver ? 'text-red-600 font-bold' : 'text-gray-700'}`}>
                                  {left}h available
                                </span>
                              );
                            })()}
                          </td>
                          <td className="px-4 py-2">
                            <input type="date" value={row.dueDate}
                              onChange={e => {
                                const val = e.target.value;
                                if (isWeekend(val)) {
                                  alert('Weekends (Saturdays and Sundays) are non-working days. Please select a weekday.');
                                  return;
                                }
                                setDrafts(prev => prev.map(d => d.id === row.id ? { ...d, dueDate: val } : d));
                              }}
                              className="border border-gray-200 rounded px-2 py-1 text-sm" />
                          </td>
                          <td className="px-4 py-2 text-right">
                            <button type="button" onClick={() => setDrafts(prev => prev.filter(d => d.id !== row.id))}
                              className="text-red-500 hover:text-red-700 text-xs font-semibold">
                              ✕ Remove
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                    <tr className="border-t border-gray-100 bg-gray-50/30">
                      <td colSpan={5} className="px-4 py-3">
                        <button type="button"
                          onClick={() => {
                            const newDraft: DraftTask = {
                              id: `draft-custom-${Date.now()}-${Math.random()}`,
                              moduleId: module.id,
                              deliverable: deliv,
                              subDeliverable: 'Custom Sub-deliverable',
                              assignedUserId: users[0]?.id ?? 'sme',
                              estimatedHours: 8,
                              dueDate: module.startDate,
                              status: 'To Do',
                              smeName: undefined,
                            };
                            setDrafts(prev => [...prev, newDraft]);
                          }}
                          className="text-xs font-semibold text-purple-600 hover:text-purple-700 flex items-center gap-1">
                          ➕ Add custom sub-deliverable under {deliv}
                        </button>
                      </td>
                    </tr>
                  </tbody>
                </table>
              )}
            </div>
          ))
        )}

        <div className="flex flex-col items-end gap-3">
          {hasExceedingDates && (
            <div className="bg-rose-50 border border-rose-200 text-rose-700 rounded-xl p-4 text-sm w-full flex items-start gap-2.5 shadow-sm mb-2 text-left">
              <span className="text-base">⚠️</span>
              <div>
                <p className="font-semibold text-rose-800">Cannot Confirm Plan</p>
                <p className="text-xs text-rose-600 mt-0.5">
                  Some tasks have due dates exceeding the project suggested end date of <strong>{module.endDate}</strong>:
                </p>
                <ul className="list-disc list-inside text-xs text-rose-600 mt-1.5 space-y-0.5">
                  {exceedingTasks.map(t => (
                    <li key={t.id}>
                      <strong>{t.deliverable} - {t.subDeliverable}</strong>: due on <strong>{t.dueDate}</strong>
                    </li>
                  ))}
                </ul>
                <p className="text-xs text-rose-500 mt-2 font-medium">
                  Please update the task due dates to be on or before {module.endDate} to confirm the plan.
                </p>
              </div>
            </div>
          )}
          <div className="flex justify-end gap-3 w-full">
            <button onClick={onCancel} className="text-sm border border-gray-200 px-4 py-2 rounded-lg hover:bg-gray-50">Cancel</button>
            {!hasExceedingDates && (
              <button onClick={handleConfirm} disabled={confirming}
                className="text-sm bg-purple-600 text-white px-6 py-2 rounded-lg hover:bg-purple-700 disabled:opacity-60">
                {confirming ? 'Confirming…' : 'Confirm Plan ✓'}
              </button>
            )}
          </div>
        </div>
      </div>
    );
  }

  // ── module creation form ───────────────────────────────────────────────────
  const deliverableOptions = [...allDeliverables(form.contentType), ...customDeliverables];
  
  // Calculate raw hours for display
  const displayHours = selectedEst 
    ? Math.round(selectedEst.hoursEst * (form.unitQuantity / selectedEst.standardUnit) * 10) / 10
    : 0;

  const previewDrafts = (form.startDate && form.endDate) ? generateDrafts(form) : [];
  const exceedingDrafts = previewDrafts.filter(t => t.dueDate > form.endDate);
  const generatedExceeds = exceedingDrafts.length > 0;

  return (
    <form onSubmit={handleGenerate} className="bg-white rounded-xl border border-gray-100 p-6 space-y-5">
      <div className="flex items-center justify-between">
        <h2 className="font-semibold text-gray-800 text-base">New Module Configuration</h2>
        {/* <button type="button" onClick={() => setShowOdoo(s => !s)}
          className="text-xs text-purple-600 border border-purple-200 px-3 py-1.5 rounded-lg hover:bg-purple-50 transition font-medium">
          Import from Odoo Pipeline
        </button> */}
      </div>
      {generatedExceeds && (
        <div className="bg-rose-50 border border-rose-200 text-rose-700 rounded-xl p-4 text-sm flex items-start gap-2.5 shadow-sm text-left">
          <span className="text-base">⚠️</span>
          <div>
            <p className="font-semibold text-rose-800">Date Overrun Detected</p>
            <p className="text-xs text-rose-600 mt-0.5">
              Based on the estimated effort and deliverables requested, the generated plan will extend beyond your suggested end date of <strong>{form.endDate}</strong>.
            </p>
            <p className="text-xs text-rose-500 mt-1 font-medium">
              Please extend the End Date or deselect some deliverables to fit the timeline.
            </p>
          </div>
        </div>
      )}
      {showOdoo && (
        <div className="bg-gray-50 border border-gray-100 rounded-lg p-3 space-y-1">
          <p className="text-xs text-gray-500 font-medium mb-2">Select an Odoo module to pre-fill:</p>
          {odooModules.filter(op => op.id !== 'p000').map(op => (
            <button key={op.id} type="button" onClick={() => handleOdooSelect(op)}
              className="w-full text-left text-sm px-3 py-2 rounded-lg hover:bg-white border border-transparent hover:border-gray-200 transition">
              <span className="font-medium">{op.name}</span>
              <span className="text-gray-400 ml-2 text-xs">{op.client} · ₹{op.revenue.toLocaleString('en-IN')}</span>
            </button>
          ))}
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div>
          <label className="text-xs font-semibold text-gray-600 block mb-1">Module Name<span className="text-red-500">*</span></label>
          <input required value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))}
            placeholder="Enter module name"
            className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-purple-500/20 focus:border-purple-500 focus:outline-none" />
          {!form.name?.trim() && (
            <p className="text-[11px] text-red-500 mt-0.5">Module Name is required</p>
          )}
        </div>
        <div>
          <label className="text-xs font-semibold text-gray-600 block mb-1">Client<span className="text-red-500">*</span></label>
          {isAddingNewClient ? (
            <div className="flex items-center gap-1">
              <input
                type="text"
                placeholder="New Client Name"
                value={newClientInput}
                onChange={e => setNewClientInput(e.target.value)}
                className="flex-1 border border-gray-200 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-purple-500/20 focus:border-purple-500 focus:outline-none"
              />
              <button
                type="button"
                onClick={async () => {
                  const val = newClientInput.trim();
                  if (val) {
                    try {
                      const res = await api.createClient({ name: val });
                      if (res.existing) {
                        alert(`${res.client.name} already exists — selected.`);
                      }
                      if (!clients.includes(res.client.name)) {
                        setClients(prev => [...prev, res.client.name].sort());
                      }
                      setForm(f => ({ ...f, client: res.client.name }));
                    } catch (err) {
                      setForm(f => ({ ...f, client: val }));
                    }
                    setNewClientInput('');
                    setIsAddingNewClient(false);
                  }
                }}
                className="p-2 bg-purple-600 hover:bg-purple-700 text-white rounded-lg text-xs font-bold transition-all shadow-sm"
                title="Add Client"
              >
                ✓
              </button>
              <button
                type="button"
                onClick={() => {
                  setIsAddingNewClient(false);
                  setNewClientInput('');
                }}
                className="p-2 bg-gray-100 hover:bg-gray-200 text-gray-600 rounded-lg text-xs font-bold transition-all"
                title="Cancel"
              >
                ✕
              </button>
            </div>
          ) : (
            <div className="flex items-center gap-2">
              <select
                required
                value={form.client}
                onChange={e => setForm(f => ({ ...f, client: e.target.value }))}
                className="flex-1 border border-gray-200 rounded-lg px-3 py-2 text-sm bg-white focus:ring-2 focus:ring-purple-500/20 focus:border-purple-500 focus:outline-none"
              >
                <option value="">-- Select Client --</option>
                {clients.map(c => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={() => setIsAddingNewClient(true)}
                className="px-3.5 py-2 bg-purple-600 hover:bg-purple-700 text-white rounded-lg text-sm font-bold transition-all shadow-sm shadow-purple-100"
                title="Add New Client"
              >
                +
              </button>
            </div>
          )}
        </div>
        <div>
          <label className="text-xs font-semibold text-gray-600 block mb-1">Content Type (Standard)</label>
          <select value={form.contentType} onChange={e => handleContentTypeChange(e.target.value)}
            className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm bg-white focus:ring-2 focus:ring-purple-500/20 focus:border-purple-500 focus:outline-none">
            {contentTypes.map(ct => <option key={ct}>{ct}</option>)}
          </select>
        </div>
        <div>
          <label className="text-xs font-semibold text-gray-600 block mb-1">
            Estimated Duration <span className="text-red-500">*</span> ({getDurationMetricUnit(form.contentType, selectedEst?.uom)})
          </label>
          <input type="number" min={0.1} step="any" required value={form.unitQuantity}
            onChange={e => {
              const val = Number(e.target.value);
              setForm(f => ({ ...f, unitQuantity: val }));
            }}
            className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-purple-500/20 focus:border-purple-500 focus:outline-none" />
          {form.unitQuantity <= 0 && (
            <p className="text-[11px] text-red-500 mt-0.5">Estimated Duration must be greater than 0</p>
          )}
        </div>

        <div>
          <label className="text-xs font-semibold text-gray-600 block mb-1">Start Date<span className="text-red-500">*</span></label>
          <input type="date" required value={form.startDate} onChange={e => {
            const val = e.target.value;
            if (isWeekend(val)) {
              alert('Weekends (Saturdays and Sundays) are non-working days. Please select a weekday.');
              return;
            }
            setForm(f => ({ ...f, startDate: val }));
          }}
            className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-purple-500/20 focus:border-purple-500 focus:outline-none" />
        </div>
        <div>
          <label className="text-xs font-semibold text-gray-600 block mb-1">End Date<span className="text-red-500">*</span></label>
          <input type="date" required value={form.endDate} onChange={e => {
            const val = e.target.value;
            if (isWeekend(val)) {
              alert('Weekends (Saturdays and Sundays) are non-working days. Please select a weekday.');
              return;
            }
            setForm(f => ({ ...f, endDate: val }));
          }}
            className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-purple-500/20 focus:border-purple-500 focus:outline-none" />
        </div>
        <div>
          <label className="text-xs font-semibold text-gray-600 block mb-1">Revenue Type</label>
          <select value={form.revenueType} onChange={e => setForm(f => ({ ...f, revenueType: e.target.value as 'Fixed' | 'RateCard' }))}
            className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm bg-white h-[38px] focus:ring-2 focus:ring-purple-500/20 focus:border-purple-500 focus:outline-none">
            <option value="Fixed">Fixed Amount</option>
          </select>
        </div>
        <div>
          <label className="text-xs font-semibold text-gray-600 block mb-1">Planned Revenue (₹ INR)<span className="text-red-500">*</span></label>
          <div className="relative">
            <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 text-sm">₹</span>
            <input type="number" min={0.01} step="any" required value={form.revenue} placeholder="e.g. 150000"
              onChange={e => setForm(f => ({ ...f, revenue: e.target.value }))}
              className="w-full border border-gray-200 rounded-lg pl-7 pr-3 py-2 text-sm focus:ring-2 focus:ring-purple-500/20 focus:border-purple-500 focus:outline-none" />
          </div>
          {form.revenue !== '' && Number(form.revenue) <= 0 && (
            <p className="text-[11px] text-red-500 mt-0.5">Planned Revenue must be greater than 0</p>
          )}
        </div>
        <div>
          <label className="text-xs font-semibold text-gray-600 block mb-1">Vendor Costs (₹ INR)</label>
          <div className="relative">
            <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 text-sm">₹</span>
            <input type="number" min={0} value={form.vendorCosts} placeholder="e.g. 20000"
              onChange={e => setForm(f => ({ ...f, vendorCosts: e.target.value }))}
              className="w-full border border-gray-200 rounded-lg pl-7 pr-3 py-2 text-sm focus:ring-2 focus:ring-purple-500/20 focus:border-purple-500 focus:outline-none" />
          </div>
        </div>
        {/* <div>
          <label className="text-xs font-semibold text-gray-600 block mb-1">Tool Costs (₹ INR)</label>
          <div className="relative">
            <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 text-sm">₹</span>
            <input type="number" min={0} value={form.toolCosts} placeholder="e.g. 5000"
              onChange={e => setForm(f => ({ ...f, toolCosts: e.target.value }))}
              className="w-full border border-gray-200 rounded-lg pl-7 pr-3 py-2 text-sm focus:ring-2 focus:ring-purple-500/20 focus:border-purple-500 focus:outline-none" />
          </div>
        </div> */}
        {/* <div>
          <label className="text-xs font-semibold text-gray-600 block mb-1">Budget Alert Threshold (₹ INR)</label>
          <div className="relative">
            <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 text-sm">₹</span>
            <input type="number" min={0} value={form.budgetAlertThreshold} placeholder="e.g. 135000"
              onChange={e => setForm(f => ({ ...f, budgetAlertThreshold: e.target.value }))}
              className="w-full border border-gray-200 rounded-lg pl-7 pr-3 py-2 text-sm focus:ring-2 focus:ring-purple-500/20 focus:border-purple-500 focus:outline-none" />
          </div>
        </div> */}
      </div>



      {/* Deliverables checklist */}
      {deliverableOptions.length > 0 && (
        <div className="space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-gray-100 pb-2">
            <label className="text-xs font-semibold text-gray-700">
              Deliverables Promised to Client
            </label>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
            {deliverableOptions.map(d => (
              <label key={d} className="flex items-center gap-2 text-sm cursor-pointer p-2 rounded-lg hover:bg-gray-50 border border-transparent hover:border-gray-100 select-none">
                <input type="checkbox" checked={selectedDeliverables.includes(d)} onChange={() => toggleDeliverable(d)}
                  className="rounded text-purple-600 focus:ring-purple-500" />
                <span className={selectedDeliverables.includes(d) ? 'text-gray-800' : 'text-gray-400 line-through'}>{d}</span>
              </label>
            ))}
          </div>
          
          <div className="bg-purple-50 border border-purple-100 rounded-xl p-3.5 flex items-center justify-between shadow-sm mt-3">
            <span className="text-xs font-semibold text-purple-900">Estimated Total Hours Required:</span>
            <span className="text-sm font-bold text-purple-700 bg-purple-100/80 px-3 py-1 rounded-lg border border-purple-200">
              {(() => {
                if (!selectedDeliverables || selectedDeliverables.length === 0) return 0;
                const factor = selectedEst ? (form.unitQuantity / selectedEst.standardUnit) : form.numModules;
                let sum = 0;
                selectedDeliverables.forEach(d => {
                  const templatesForD = templates.filter(t => t.contentType === form.contentType && t.deliverable === d);
                  templatesForD.forEach(t => {
                    sum += Math.round(t.defaultHours * factor * 10) / 10;
                  });
                });
                return Math.round(sum * 10) / 10;
              })()} Hours
            </span>
          </div>
        </div>
      )}



      <div className="flex justify-end">
        <button type="submit" disabled={saving || generatedExceeds || !form.name?.trim() || !form.revenue || Number(form.revenue) <= 0}
          className="bg-purple-600 text-white px-6 py-2 rounded-lg text-sm hover:bg-purple-700 disabled:opacity-60">
          {saving ? 'Generating…' : 'Generate Deliverable Plan →'}
        </button>
      </div>
    </form>
  );
};

// ─── View Plan Modal ──────────────────────────────────────────────────────────

const ViewPlanModal: React.FC<{
  module: Module;
  tasks: Task[];
  allTasks: Task[];
  timeLogs: TimeLog[];
  leaves: Leave[];
  users: User[];
  templates: DeliverableTemplate[];
  onClose: () => void;
  onRefresh: () => void;
}> = ({ module, tasks, allTasks, timeLogs, leaves, users, templates, onClose, onRefresh }) => {
  const { user } = useAuth();
  const canEdit = canUserEditModule(module, user);
  const [tab, setTab] = useState<'plan' | 'gantt'>('plan');
  const [editingTask, setEditingTask] = useState<string | null>(null);
  const [editForm, setEditForm] = useState<Partial<Task>>({});
  const [addingTo, setAddingTo] = useState<string | null>(null);
  
  const grouped = tasks.reduce<Record<string, Task[]>>((acc, t) => {
    (acc[t.deliverable] = acc[t.deliverable] ?? []).push(t);
    return acc;
  }, {});
  const totalHrs = tasks.reduce((s, t) => s + t.estimatedHours, 0);

  const totalLoggedHrs = tasks.reduce((sum, t) => {
    const taskLogs = timeLogs.flatMap(l => l.entries || []).filter(e => e.taskId === t.id);
    return sum + taskLogs.reduce((s, e) => s + (e.hours || 0), 0);
  }, 0);

  const getUserCapacityInfo = (userId: string, currentTaskEstHours: number, excludeTaskId?: string) => {
    const u = users.find(x => x.id === userId);
    if (!u) return null;

    const days = workdaysBetween(module.startDate, module.endDate);
    const dailyHours = (u.hoursPerWeek || 40) / 5;
    const totalCapacity = days * dailyHours;

    const leaveDays = leaves
      .filter(l => l.userId === u.id)
      .reduce((sum, l) => sum + getDaysOverlap(l.startDate, l.endDate, module.startDate, module.endDate), 0);
    const leaveHours = leaveDays * dailyHours;
    const netCapacity = Math.max(0, totalCapacity - leaveHours);

    const otherAllocated = allTasks
      .filter(t => t.id !== (excludeTaskId ?? editingTask) && t.assignedUserId === u.id && t.dueDate >= module.startDate && t.dueDate <= module.endDate)
      .reduce((sum, t) => sum + t.estimatedHours, 0);

    const available = round2(netCapacity - otherAllocated - currentTaskEstHours);
    return {
      netCapacity,
      allocated: otherAllocated + currentTaskEstHours,
      available
    };
  };

  const startEdit = (t: Task) => {
    if (!module.confirmed || !canEdit) return;
    setEditingTask(t.id);
    setEditForm(t);
  };

  const saveEdit = async () => {
    if (!editingTask || !module.confirmed || !canEdit) return;
    await api.updateTask(editingTask, editForm);
    setEditingTask(null);
    onRefresh();
  };

  const handleDeleteTask = async (taskId: string) => {
    if (!canEdit) return;
    const taskLogs = timeLogs.flatMap(l => l.entries || []).filter(e => e.taskId === taskId);
    const loggedHours = taskLogs.reduce((s, e) => s + (e.hours || 0), 0);
    if (loggedHours > 0) {
      if (!window.confirm(`Warning: This deliverable has ${loggedHours} logged hours against it. Are you sure you want to delete it?`)) return;
    } else {
      if (!window.confirm("Are you sure you want to delete this task?")) return;
    }
    try {
      await api.deleteTask(taskId);
      setEditingTask(null);
      onRefresh();
    } catch (err) {
      alert("Failed to delete task: " + (err as Error).message);
    }
  };

  const handleAddTask = async (deliverable: string) => {
    if (!module.confirmed || !canEdit) return;
    setAddingTo(deliverable);
    try {
      await api.createTasksBulk([{
        moduleId: module.id,
        deliverable,
        subDeliverable: `Additional Task`,
        assignedUserId: users[0]?.id || '',
        estimatedHours: 8,
        dueDate: module.endDate,
        status: 'To Do'
      }]);
      onRefresh();
    } finally {
      setAddingTo(null);
    }
  };

  return createPortal(
    <div className="fixed inset-0 bg-black/40 z-50 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl shadow-xl w-full max-w-[92vw] max-h-[92vh] flex flex-col overflow-hidden">
        <div className="px-6 py-4 border-b border-gray-100 flex items-center justify-between">
          <div>
            <h2 className="font-semibold text-gray-800 flex items-center gap-2">
              <span>{module.name}</span>
              <span className="text-xs bg-purple-50 text-purple-700 px-2 py-0.5 rounded border border-purple-100 font-medium">SDM: {module.sdm || 'Unassigned'}</span>
            </h2>
            <p className="text-xs text-gray-500 mt-0.5">
              {module.client} · {totalLoggedHrs}h logged / {totalHrs}h planned
              {module.revenue ? ` · ₹${Number(module.revenue).toLocaleString('en-IN')}` : ''}
              {!module.confirmed && <span className="ml-2 text-amber-600 font-bold bg-amber-50 px-2 py-0.5 rounded">DRAFT PLAN</span>}
              {!canEdit && <span className="ml-2 text-gray-500 font-medium bg-gray-100 px-2 py-0.5 rounded border border-gray-200">READ ONLY</span>}
            </p>
          </div>
          <div className="flex items-center gap-3">
            <div className="flex gap-1">
              {(['plan', 'gantt'] as const).map(v => (
                <button key={v} onClick={() => setTab(v)}
                  className={`text-xs px-3 py-1 rounded-md border transition ${tab === v ? 'bg-purple-600 text-white border-purple-600' : 'border-gray-200 text-gray-600'}`}>
                  {v === 'plan' ? '📋 Plan' : '📊 Gantt'}
                </button>
              ))}
            </div>
            <button onClick={onClose} className="text-gray-400 hover:text-gray-600 text-xl leading-none">&times;</button>
          </div>
        </div>

        <div className="flex-1 overflow-auto px-6 py-4">
          {tab === 'gantt' ? (
            <GanttView module={module} tasks={tasks} />
          ) : (
            <div className="space-y-6">
              {Object.entries(grouped).map(([deliv, rows]) => (
                <div key={deliv} className="bg-white border border-gray-100 rounded-xl overflow-hidden shadow-sm">
                  <div className="px-4 py-3 bg-gray-50 border-b border-gray-100 flex justify-between items-center">
                    <h3 className="text-sm font-bold text-gray-800">{deliv}</h3>
                    {module.confirmed && (
                      <button 
                        onClick={() => handleAddTask(deliv)}
                        disabled={addingTo === deliv}
                        className="text-xs font-semibold text-purple-600 hover:text-purple-800 transition"
                      >
                        {addingTo === deliv ? 'Adding...' : '+ Add Task / Person'}
                      </button>
                    )}
                  </div>
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="text-[10px] text-gray-400 uppercase tracking-wider bg-white border-b border-gray-100">
                        <th className="text-left px-4 py-2">Sub-deliverable</th>
                        <th className="text-left px-4 py-2">Assigned</th>
                        <th className="text-left px-4 py-2">Available Capacity</th>
                        <th className="text-left px-4 py-2 w-32">Logged / Planned</th>
                        <th className="text-left px-4 py-2 w-32">Due Date</th>
                        <th className="text-left px-4 py-2">Status</th>
                        {module.confirmed && <th className="text-right px-4 py-2 w-16">Action</th>}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-50">
                      {rows.map(row => {
                        const isEditing = editingTask === row.id;
                        return (
                          <tr key={row.id} className="hover:bg-gray-50/50 transition-colors">
                            <td className="px-4 py-2">
                              {isEditing ? (
                                <input 
                                  value={editForm.subDeliverable || ''} 
                                  onChange={e => setEditForm(f => ({ ...f, subDeliverable: e.target.value }))}
                                  className="w-full border border-gray-200 rounded px-2 py-1 text-xs" 
                                />
                              ) : (
                                <span className="font-medium text-gray-800">{row.subDeliverable}</span>
                              )}
                            </td>
                            <td className="px-4 py-2">
                              {isEditing ? (
                                <div className="flex items-center gap-1">
                                  <select 
                                    value={editForm.assignedUserId || ''}
                                    onChange={e => setEditForm(f => ({ ...f, assignedUserId: e.target.value }))}
                                    className="flex-1 border border-gray-200 rounded px-2 py-1 text-xs min-w-0"
                                  >
                                    <option value="">Unassigned</option>
                                    {(() => {
                                      const requiredRole = getRequiredRoleForTask(row.deliverable, editForm.subDeliverable || row.subDeliverable, module.contentType, templates);
                                      return users
                                        .filter(u => u.role === requiredRole)
                                        .map(u => (
                                          <option key={u.id} value={u.id}>
                                            {u.name} ({u.role})
                                          </option>
                                        ));
                                    })()}
                                  </select>
                                  {editForm.assignedUserId && (
                                    <button
                                      type="button"
                                      onClick={() => setEditForm(f => ({ ...f, assignedUserId: '' }))}
                                      className="text-red-500 hover:text-red-700 font-bold px-1.5 py-0.5 rounded border border-red-200 bg-red-50 hover:bg-red-100 text-[10px]"
                                      title="Unassign"
                                    >
                                      ✕
                                    </button>
                                  )}
                                </div>
                              ) : (
                                <span className="text-gray-600">{row.smeName ? row.smeName : (users.find(u => u.id === row.assignedUserId)?.name ?? '—')}</span>
                              )}
                            </td>
                            <td className="px-4 py-2 whitespace-nowrap">
                              {(() => {
                                const uId = isEditing ? editForm.assignedUserId : row.assignedUserId;
                                const estHrs = isEditing ? editForm.estimatedHours : row.estimatedHours;
                                if (!uId || row.smeName) return <span className="text-gray-400 text-xs">-</span>;
                                const info = getUserCapacityInfo(uId, estHrs || 0, row.id);
                                if (!info) return <span className="text-gray-400 text-xs">-</span>;
                                const isOver = info.available < 0;
                                return (
                                  <span className={`text-xs font-semibold ${isOver ? 'text-rose-600 font-bold' : 'text-gray-700'}`}>
                                    {info.available}h available
                                  </span>
                                );
                              })()}
                            </td>
                            <td className="px-4 py-2 font-mono text-gray-600">
                              {isEditing ? (
                                <input 
                                  type="number" min={1}
                                  value={editForm.estimatedHours || 0} 
                                  onChange={e => setEditForm(f => ({ ...f, estimatedHours: Number(e.target.value) }))}
                                  className="w-full border border-gray-200 rounded px-2 py-1 text-xs" 
                                />
                              ) : (
                                <span>{timeLogs.flatMap(l => l.entries || []).filter(e => e.taskId === row.id).reduce((sum, entry) => sum + (entry.hours || 0), 0)}h / {row.estimatedHours}h</span>
                              )}
                            </td>
                            <td className="px-4 py-2">
                              {isEditing ? (
                                <input 
                                  type="date"
                                  value={editForm.dueDate || ''} 
                                  onChange={e => {
                                    const val = e.target.value;
                                    if (isWeekend(val)) {
                                      alert('Weekends (Saturdays and Sundays) are non-working days. Please select a weekday.');
                                      return;
                                    }
                                    setEditForm(f => ({ ...f, dueDate: val }));
                                  }}
                                  className="w-full border border-gray-200 rounded px-2 py-1 text-xs" 
                                />
                              ) : (
                                <span className="text-gray-500 text-xs">{row.dueDate}</span>
                              )}
                            </td>
                            <td className="px-4 py-2">
                              {isEditing ? (
                                <select 
                                  value={editForm.status || 'To Do'}
                                  onChange={e => setEditForm(f => ({ ...f, status: e.target.value as 'To Do' | 'In Progress' | 'Done' }))}
                                  className="w-full border border-gray-200 rounded px-2 py-1 text-xs"
                                >
                                  <option value="To Do">To Do</option>
                                  <option value="In Progress">In Progress</option>
                                  <option value="Done">Done</option>
                                </select>
                              ) : (
                                <span className={`text-[10px] font-bold px-2.5 py-0.5 rounded-full ${row.status === 'Done' ? 'bg-green-100 text-green-700' : row.status === 'In Progress' ? 'bg-amber-100 text-amber-700' : 'bg-gray-100 text-gray-600'}`}>
                                  {row.status}
                                </span>
                              )}
                            </td>
                            {module.confirmed && canEdit && (
                              <td className="px-4 py-2 text-right">
                                {isEditing ? (
                                  <div className="flex justify-end gap-1">
                                    <button onClick={() => setEditingTask(null)} className="text-xs px-2 py-1 border border-gray-200 rounded text-gray-500 hover:bg-gray-100">Cancel</button>
                                    <button onClick={saveEdit} className="text-xs px-2 py-1 bg-purple-600 text-white rounded hover:bg-purple-700">Save</button>
                                    <button 
                                      type="button" 
                                      onClick={() => handleDeleteTask(row.id)} 
                                      className="text-xs px-2 py-1 bg-red-50 text-red-600 border border-red-200 rounded hover:bg-red-100 font-semibold"
                                      title="Delete Task"
                                    >
                                      ✕ Delete
                                    </button>
                                  </div>
                                ) : (
                                  <button onClick={() => startEdit(row)} className="text-xs font-semibold text-gray-500 hover:text-purple-600 transition">
                                    Edit
                                  </button>
                                )}
                              </td>
                            )}
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>,
    document.body
  );
};

const EditModuleModal: React.FC<{
  module: Module;
  onClose: () => void;
  onSaved: () => void;
  clients: string[];
}> = ({ module, onClose, onSaved }) => {
  const [form, setForm] = useState({
    startDate: module.startDate,
    endDate: module.endDate,
    actualRevenue: String(module.actualRevenue ?? module.revenue ?? 0),
    actualDuration: String(module.actualDuration ?? ''),
    vendorCosts: String(module.vendorCosts ?? 0),
    status: module.status,
  });
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await api.updateModule(module.id, {
        startDate: form.startDate,
        endDate: form.endDate,
        actualRevenue: form.actualRevenue ? Number(form.actualRevenue) : 0,
        actualDuration: form.actualDuration ? Number(form.actualDuration) : undefined,
        vendorCosts: form.vendorCosts ? Number(form.vendorCosts) : 0,
        status: form.status,
      });
      onSaved();
    } finally {
      setSaving(false);
    }
  };

  return createPortal(
    <div className="fixed inset-0 bg-black/40 z-50 flex items-center justify-center p-4">
      <form onSubmit={handleSubmit} className="bg-white rounded-2xl shadow-xl w-full max-w-md overflow-hidden">
        <div className="px-6 py-4 border-b border-gray-100 flex items-center justify-between">
          <h3 className="font-semibold text-gray-800">Edit Module Settings</h3>
          <button type="button" onClick={onClose} className="text-gray-400 hover:text-gray-600 text-xl leading-none">&times;</button>
        </div>
        <div className="px-6 py-5 space-y-4 max-h-[70vh] overflow-y-auto">
          {/* Read-Only Locked Fields */}
          <div className="bg-gray-50 border border-gray-100 rounded-xl p-3.5 space-y-2 text-xs">
            <div className="flex justify-between">
              <span className="text-gray-500">Module Name:</span>
              <span className="font-semibold text-gray-800">{module.name}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-500">Client:</span>
              <span className="font-semibold text-gray-800">{module.client}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-500">Estimated Duration:</span>
              <span className="font-semibold text-gray-800">{module.estimatedDuration ?? module.unitQuantity ?? module.numModules} {getDurationMetricUnit(module.contentType)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-500">Planned Revenue:</span>
              <span className="font-semibold text-purple-700">₹{Number(module.plannedRevenue ?? module.revenue ?? 0).toLocaleString('en-IN')}</span>
            </div>
          </div>

          <div>
            <label className="text-xs font-medium text-gray-600 block mb-1">Module Status</label>
            <select value={form.status} onChange={e => setForm(f => ({ ...f, status: e.target.value }))}
              className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm">
              <option value="Draft">Draft</option>
              <option value="Active">Active</option>
              <option value="On Hold">On Hold</option>
              <option value="Completed">Completed</option>
            </select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-medium text-gray-600 block mb-1">Start Date</label>
              <input type="date" required value={form.startDate} onChange={e => {
                const val = e.target.value;
                if (isWeekend(val)) {
                  alert('Weekends (Saturdays and Sundays) are non-working days. Please select a weekday.');
                  return;
                }
                setForm(f => ({ ...f, startDate: val }));
              }}
                className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="text-xs font-medium text-gray-600 block mb-1">End Date</label>
              <input type="date" required value={form.endDate} onChange={e => {
                const val = e.target.value;
                if (isWeekend(val)) {
                  alert('Weekends (Saturdays and Sundays) are non-working days. Please select a weekday.');
                  return;
                }
                setForm(f => ({ ...f, endDate: val }));
              }}
                className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm" />
            </div>
          </div>
          <div>
            <label className="text-xs font-medium text-gray-600 block mb-1">Actual Revenue (₹ INR)</label>
            <input type="number" min={0} value={form.actualRevenue} onChange={e => setForm(f => ({ ...f, actualRevenue: e.target.value }))}
              className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm" placeholder="e.g. 150000" />
          </div>
          <div>
            <label className="text-xs font-medium text-gray-600 block mb-1">Actual Duration ({getDurationMetricUnit(module.contentType)})</label>
            <input type="number" min={0} value={form.actualDuration} onChange={e => setForm(f => ({ ...f, actualDuration: e.target.value }))}
              className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm" placeholder="Actual hours spent" />
          </div>
          <div>
            <label className="text-xs font-medium text-gray-600 block mb-1">Vendor Costs (₹ INR)</label>
            <input type="number" min={0} value={form.vendorCosts} onChange={e => setForm(f => ({ ...f, vendorCosts: e.target.value }))}
              className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm" />
          </div>
        </div>
        <div className="px-6 py-4 border-t border-gray-100 flex justify-end gap-2">
          <button type="button" onClick={onClose} className="text-sm border border-gray-200 px-4 py-2 rounded-lg hover:bg-gray-50">Cancel</button>
          <button type="submit" disabled={saving} className="text-sm bg-purple-600 text-white px-5 py-2 rounded-lg hover:bg-purple-700 disabled:opacity-60">
            {saving ? 'Saving…' : 'Save Changes'}
          </button>
        </div>
      </form>
    </div>,
    document.body
  );
};

// ─── Modules Page ────────────────────────────────────────────────────────────

const STATUS_BADGE: Record<string, string> = {
  Draft: 'bg-gray-100 text-gray-600 border border-gray-200',
  Active: 'bg-blue-50 text-blue-700 border border-blue-100',
  'On Hold': 'bg-amber-50 text-amber-700 border border-amber-100',
  Completed: 'bg-green-50 text-green-700 border border-green-100',
};

const Modules: React.FC = () => {
  const { user } = useAuth();
  const isLead = user?.role === 'ContentLead' || user?.role === 'Leadership';
  const [modules, setModules] = useState<Module[]>([]);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [users, setUsers] = useState<User[]>([]);
  const [odoo, setOdoo] = useState<OdooModule[]>([]);
  const [dbClients, setDbClients] = useState<import('../types').Client[]>([]);
  const [excelData, setExcelData] = useState<any>(null);
  const [templates, setTemplates] = useState<DeliverableTemplate[]>([]);
  const [estimations, setEstimations] = useState<ContentCreationEst[]>([]);
  const [showForm, setShowForm] = useState(false);
  const [viewPlan, setViewPlan] = useState<Module | null>(null);
  const [editModule, setEditModule] = useState<Module | null>(null);

  const [submissions, setSubmissions] = useState<Submission[]>([]);
  const [overrunRequests, setOverrunRequests] = useState<OverrunRequest[]>([]);
  const [leaves, setLeaves] = useState<Leave[]>([]);
  const [timeLogs, setTimeLogs] = useState<TimeLog[]>([]);

  const clientList = useMemo(() => {
    const clientsSet = new Set<string>();
    const dummyNames = new Set(['acme corp', 'globalbank', 'healthco']);

    dbClients.forEach(c => {
      if (c.name && !dummyNames.has(c.name.trim().toLowerCase())) {
        clientsSet.add(c.name.trim());
      }
    });
    modules.forEach(m => {
      if (m.client && !dummyNames.has(m.client.trim().toLowerCase())) {
        clientsSet.add(m.client.trim());
      }
    });
    if (excelData && excelData.project_tracker) {
      excelData.project_tracker.forEach((exProj: any) => {
        if (exProj.client_name && exProj.client_name.trim()) {
          const name = exProj.client_name.trim();
          if (!dummyNames.has(name.toLowerCase())) {
            clientsSet.add(name);
          }
        }
      });
    }
    return Array.from(clientsSet).sort();
  }, [dbClients, modules, excelData]);

  const [editingTasksState, setEditingTasksState] = useState<Record<string, { assignedUserId: string; dueDate: string; estimatedHours: number }>>({});
  const [reviewState, setReviewState] = useState<Record<string, { qaScore: number; qaFeedback: string }>>({});
  const [savingAction, setSavingAction] = useState<string | null>(null);
  const [expandedModules, setExpandedModules] = useState<Record<string, boolean>>({});
  const [statusFilter, setStatusFilter] = useState<string>('All');
  const [clientFilter, setClientFilter] = useState<string>('');
  const [moduleFilter, setModuleFilter] = useState<string>('');
  const [modulesPage, setModulesPage] = useState<number>(1);
  const MODULES_PER_PAGE = 15;

  useEffect(() => {
    setModulesPage(1);
  }, [statusFilter, clientFilter, moduleFilter]);

  const filteredModulesList = useMemo(() => {
    return modules.filter(p => {
      if (p.id === 'P000') return false;
      if (clientFilter && !p.client.toLowerCase().includes(clientFilter.toLowerCase())) return false;
      if (moduleFilter && !p.name.toLowerCase().includes(moduleFilter.toLowerCase()) && !p.id.toLowerCase().includes(moduleFilter.toLowerCase())) return false;
      if (statusFilter === 'All') return true;
      if (statusFilter === 'Delayed') return p.status === 'Delayed';
      if (statusFilter === 'Completed') return p.status === 'Completed' || p.status === 'Closed';
      if (statusFilter === 'In Progress' || statusFilter === 'Active' || statusFilter === 'Ongoing') {
        return ['In Progress', 'Active', 'Ongoing', 'On Track', 'IN PROGRESS', 'ACTIVE'].includes(p.status);
      }
      return p.status === statusFilter;
    });
  }, [modules, statusFilter, clientFilter, moduleFilter]);

  const totalModulePages = Math.ceil(filteredModulesList.length / MODULES_PER_PAGE) || 1;
  const safeModulePage = Math.min(Math.max(1, modulesPage), totalModulePages);
  const paginatedModulesList = useMemo(() => {
    const start = (safeModulePage - 1) * MODULES_PER_PAGE;
    return filteredModulesList.slice(start, start + MODULES_PER_PAGE);
  }, [filteredModulesList, safeModulePage]);

  const load = async () => {
    const [p, t, u, o, tmpl, subs, ovrs, lvs, logs, ests, clis, exData] = await Promise.all([
      api.getModules(),
      api.getTasks(),
      api.getUsers(),
      api.getOdooModules(),
      api.getTemplates(),
      api.getSubmissions(),
      api.getOverrunRequests(),
      api.getLeaves(),
      api.getTimeLogs(),
      api.getContentCreationEst(),
      api.getClients(),
      api.getExcelData().catch(() => null),
    ]);
    setModules(  [...p].sort(
    (a, b) =>
      new Date(b.createdAt).getTime() -
      new Date(a.createdAt).getTime()
  ));
    setTasks(t);
    setUsers(u.filter(x => ['ID', 'GD'].includes(x.role)));
    setOdoo(o);
    setTemplates(tmpl);
    setSubmissions(subs);
    setOverrunRequests(ovrs);
    setLeaves(lvs);
    setTimeLogs(logs);
    setEstimations(ests);
    setDbClients(clis || []);
    setExcelData(exData);

    // Initialize editing tasks and reviews states
    const initEdit: Record<string, { assignedUserId: string; dueDate: string; estimatedHours: number }> = {};
    t.forEach(task => {
      initEdit[task.id] = {
        assignedUserId: task.assignedUserId,
        dueDate: task.dueDate,
        estimatedHours: task.estimatedHours,
      };
    });
    setEditingTasksState(initEdit);

    const initRev: Record<string, { qaScore: number; qaFeedback: string }> = {};
    subs.forEach(s => {
      initRev[s.id] = {
        qaScore: s.qaScore ?? 0,
        qaFeedback: s.qaFeedback ?? '',
      };
    });
    setReviewState(initRev);
  };

  useEffect(() => { load(); }, []);

  // Inline Actions Handlers
  const handleUpdateTaskInline = async (taskId: string) => {
    const state = editingTasksState[taskId];
    if (!state) return;
    setSavingAction(taskId);
    try {
      await api.updateTask(taskId, {
        assignedUserId: state.assignedUserId,
        dueDate: state.dueDate,
        estimatedHours: Number(state.estimatedHours),
      });
      await load();
    } catch (err: any) {
      alert(err.message || 'Failed to update task');
    } finally {
      setSavingAction(null);
    }
  };

  const handleReviewSubmissionInline = async (subId: string, qaStatus: 'Approved' | 'Changes Required') => {
    const state = reviewState[subId];
    if (!state) return;
    if (state.qaScore < 1 || state.qaScore > 10) {
      alert('Mandatory Requirement: Please provide a valid Quality Score (1-10) before completing the review.');
      return;
    }
    if (!state.qaFeedback.trim()) {
      alert('Mandatory Requirement: Written feedback assessment is required for completing the review.');
      return;
    }
    setSavingAction(subId);
    try {
      await api.updateSubmission(subId, {
        qaStatus,
        qaScore: state.qaScore,
        qaFeedback: state.qaFeedback,
      });
      await load();
    } catch (err: any) {
      alert(err.message || 'Failed to submit review');
    } finally {
      setSavingAction(null);
    }
  };

  const handleOverrunRequestInline = async (ovrId: string, status: 'Approved' | 'Rejected') => {
    setSavingAction(ovrId);
    try {
      await api.updateOverrunRequest(ovrId, status);
      await load();
    } catch (err: any) {
      alert(err.message || 'Failed to update overrun request');
    } finally {
      setSavingAction(null);
    }
  };

  const handleWaiveQa = async (taskId: string) => {
    setSavingAction(taskId);
    try {
      await api.updateTask(taskId, { flaggedNoQa: false });
      await load();
    } catch (err: any) {
      alert(err.message || 'Failed to waive QA');
    } finally {
      setSavingAction(null);
    }
  };

  const getModuleTasks = (pid: string) => tasks.filter(t => t.moduleId === pid);
  const getModuleTasksOrDraft = (p: Module) => {
    const dbTasks = getModuleTasks(p.id);
    if (dbTasks.length > 0) return dbTasks;
    return generateDraftTasksForModule(p, templates, users);
  };
  const getAssignedNames = (p: Module) => {
    const ids = [...new Set(getModuleTasksOrDraft(p).map(t => t.assignedUserId))];
    return ids.map(id => users.find(u => u.id === id)?.name ?? id).filter(n => n !== 'sme' && n !== '').join(', ');
  };

  const handleDelete = async (pid: string) => {
    if (window.confirm('Are you sure you want to delete this module? This will also delete all associated tasks.')) {
      try {
        await api.deleteModule(pid);
        load();
      } catch (err: any) {
        alert(err.message || 'Failed to delete module');
      }
    }
  };

  const renderPriorityActionQueue = (moduleId?: string) => {
    // 1. Overdue Tasks
    let overdueTasks = tasks.filter(t => t.status !== 'Done' && t.dueDate < todayStr);
    if (moduleId) overdueTasks = overdueTasks.filter(t => t.moduleId === moduleId);

    // 2. Capacity Conflicts (next 7 days)
    const next7DaysEnd = addDays(todayStr, 6);
    let capacityConflicts = users.map(u => {
      const totalCapHours = u.hoursPerWeek;
      const leaveHours = leaves
        .filter(l => l.userId === u.id)
        .reduce((sum, l) => {
          const overlapDays = getDaysOverlap(l.startDate, l.endDate, todayStr, next7DaysEnd);
          return sum + (overlapDays * 8);
        }, 0);
      const netCapacity = Math.max(0, totalCapHours - leaveHours);

      const uTasks = tasks.filter(t => 
        t.assignedUserId === u.id && 
        t.status !== 'Done' && 
        t.dueDate >= todayStr && 
        t.dueDate <= next7DaysEnd
      );
      const allocatedHours = uTasks.reduce((s, t) => s + t.estimatedHours, 0);
      const utilPct = netCapacity > 0 ? Math.round((allocatedHours / netCapacity) * 100) : (allocatedHours > 0 ? 999 : 0);
      
      return { user: u, netCapacity, allocatedHours, utilPct, tasks: uTasks };
    }).filter(c => c.utilPct > 100);

    if (moduleId) {
      capacityConflicts = capacityConflicts.filter(c => c.tasks.some(t => t.moduleId === moduleId));
    }

    // 3. Pending Quality Reviews
    let pendingReviews = submissions.filter(s => {
      const m = modules.find(mod => mod.id === s.moduleId);
      return s.qaStatus === 'Pending' && canUserEditModule(m, user);
    });
    if (moduleId) pendingReviews = pendingReviews.filter(s => s.moduleId === moduleId);

    // 4. Pending Overruns
    let pendingOverruns = overrunRequests.filter(o => {
      const m = modules.find(mod => mod.id === o.moduleId);
      return o.status === 'Pending' && canUserEditModule(m, user);
    });
    if (moduleId) pendingOverruns = pendingOverruns.filter(o => o.moduleId === moduleId);

    // 5. Done without QA Review
    let completedNoQaTasks = tasks.filter(t => {
      const m = modules.find(mod => mod.id === t.moduleId);
      return t.status === 'Done' && t.flaggedNoQa && canUserEditModule(m, user);
    });
    if (moduleId) completedNoQaTasks = completedNoQaTasks.filter(t => t.moduleId === moduleId);

    const totalActions = overdueTasks.length + capacityConflicts.length + pendingReviews.length + pendingOverruns.length + completedNoQaTasks.length;

    if (totalActions === 0) return null;

    return (
      <div className="bg-gradient-to-br from-purple-50 to-indigo-50 border border-purple-100 rounded-xl p-5 shadow-sm space-y-4 mb-6">
        <div className="flex items-center justify-between">
          <h2 className="font-bold text-sm text-purple-900 uppercase tracking-wide flex items-center gap-1.5">
            <span>⚡</span> Priority Action Queue
            <span className="bg-purple-200 text-purple-800 text-xs px-2 py-0.5 rounded-full font-bold">{totalActions}</span>
          </h2>
          <span className="text-xs text-purple-600">Urgent items requiring your action</span>
        </div>

        <div className="space-y-3 max-h-[350px] overflow-y-auto pr-1">
          {/* Overdue Tasks */}
          {overdueTasks.map(t => {
            const projName = modules.find(p => p.id === t.moduleId)?.name ?? 'Unknown';
            const editState = editingTasksState[t.id] ?? { assignedUserId: t.assignedUserId, dueDate: t.dueDate, estimatedHours: t.estimatedHours };
            return (
              <div key={t.id} className="bg-white rounded-lg p-3 border border-red-100 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-3 text-xs animate-fade-in">
                <div>
                  <span className="bg-red-100 text-red-700 px-2 py-0.5 rounded font-bold mr-2">OVERDUE TASK</span>
                  <strong>{t.subDeliverable}</strong> <span className="text-gray-400">({projName})</span>
                  <div className="text-gray-500 mt-1">
                    Assigned: {users.find(u => u.id === t.assignedUserId)?.name ?? t.assignedUserId} · Due: <span className="text-red-600 font-medium">{t.dueDate}</span>
                  </div>
                </div>
                <div className="flex items-center gap-2 flex-wrap">
                  <select 
                    value={editState.assignedUserId}
                    onChange={e => setEditingTasksState(prev => ({ ...prev, [t.id]: { ...prev[t.id], assignedUserId: e.target.value } }))}
                    className="border border-gray-200 rounded px-2 py-1 bg-gray-50 focus:bg-white text-xs"
                  >
                    {(() => {
                      const tModule = modules.find(m => m.id === t.moduleId);
                      const contentType = tModule?.contentType || '';
                      const requiredRole = getRequiredRoleForTask(t.deliverable, t.subDeliverable, contentType, templates);
                      
                      return users
                        .filter(u => u.role === requiredRole)
                        .map(u => {
                          const totalCapHours = u.hoursPerWeek;
                          const leaveHours = leaves
                            .filter(l => l.userId === u.id)
                            .reduce((sum, l) => {
                              const overlapDays = getDaysOverlap(l.startDate, l.endDate, todayStr, next7DaysEnd);
                              return sum + (overlapDays * 8);
                            }, 0);
                          const netCapacity = Math.max(0, totalCapHours - leaveHours);
                          const uTasks = tasks.filter(x => 
                            x.assignedUserId === u.id && 
                            x.status !== 'Done' && 
                            x.dueDate >= todayStr && 
                            x.dueDate <= next7DaysEnd &&
                            x.id !== t.id
                          );
                          const allocatedHours = uTasks.reduce((s, x) => s + x.estimatedHours, 0);
                          const left = netCapacity - allocatedHours - t.estimatedHours;
                          
                          return (
                            <option key={u.id} value={u.id}>
                              {u.name} ({u.role}) ({left}h left)
                            </option>
                          );
                        });
                    })()}
                  </select>
                  <input 
                    type="date"
                    value={editState.dueDate}
                    onChange={e => {
                      const val = e.target.value;
                      if (isWeekend(val)) {
                        alert('Weekends (Saturdays and Sundays) are non-working days. Please select a weekday.');
                        return;
                      }
                      setEditingTasksState(prev => ({ ...prev, [t.id]: { ...prev[t.id], dueDate: val } }));
                    }}
                    className="border border-gray-200 rounded px-2 py-1 bg-gray-50 focus:bg-white text-xs"
                  />
                  <button 
                    onClick={() => handleUpdateTaskInline(t.id)}
                    disabled={savingAction === t.id}
                    className="bg-purple-600 hover:bg-purple-700 text-white font-medium px-3 py-1 rounded disabled:opacity-60 transition"
                  >
                    Reallocate
                  </button>
                </div>
              </div>
            );
          })}

          {/* Capacity Conflicts */}
          {capacityConflicts.map(c => (
            <div key={c.user.id} className="bg-white rounded-lg p-3 border border-amber-100 shadow-sm space-y-2 text-xs">
              <div className="flex items-center justify-between">
                <div>
                  <span className="bg-amber-100 text-amber-700 px-2 py-0.5 rounded font-bold mr-2">CAPACITY CONFLICT</span>
                  <strong>{c.user.name}</strong> is overallocated in the next 7 days.
                </div>
                <span className="text-amber-600 font-bold">{c.allocatedHours}h allocated / {c.netCapacity}h capacity ({c.utilPct}%)</span>
              </div>
              <div className="bg-amber-50/50 rounded p-2 space-y-2">
                <p className="text-[10px] text-gray-500 font-semibold uppercase tracking-wider">Contributing Tasks:</p>
                {c.tasks.map(t => {
                  const projName = modules.find(p => p.id === t.moduleId)?.name ?? 'Unknown';
                  const editState = editingTasksState[t.id] ?? { assignedUserId: t.assignedUserId, dueDate: t.dueDate, estimatedHours: t.estimatedHours };
                  return (
                    <div key={t.id} className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-amber-100/50 pb-1.5 last:border-0 last:pb-0">
                      <div>
                        <strong>{t.subDeliverable}</strong> <span className="text-gray-400">({projName})</span>
                        <div className="text-[10px] text-gray-500">Est: {t.estimatedHours}h · Due: {t.dueDate}</div>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <select 
                          value={editState.assignedUserId}
                          onChange={e => setEditingTasksState(prev => ({ ...prev, [t.id]: { ...prev[t.id], assignedUserId: e.target.value } }))}
                          className="border border-gray-200 rounded px-1.5 py-0.5 bg-white text-[10px]"
                        >
                          {(() => {
                            const tModule = modules.find(m => m.id === t.moduleId);
                            const requiredRole = getRequiredRoleForTask(t.deliverable, t.subDeliverable, tModule?.contentType || '', templates);
                            
                            return users
                              .filter(u => u.role === requiredRole)
                              .map(u => (
                                <option key={u.id} value={u.id}>
                                  {u.name}
                                </option>
                              ));
                          })()}
                        </select>
                        <input 
                          type="number"
                          value={editState.estimatedHours}
                          onChange={e => setEditingTasksState(prev => ({ ...prev, [t.id]: { ...prev[t.id], estimatedHours: Number(e.target.value) } }))}
                          className="border border-gray-200 rounded px-1.5 py-0.5 bg-white text-[10px] w-12"
                        />
                        <input 
                          type="date"
                          value={editState.dueDate}
                          onChange={e => {
                            const val = e.target.value;
                            if (isWeekend(val)) {
                              alert('Weekends (Saturdays and Sundays) are non-working days. Please select a weekday.');
                              return;
                            }
                            setEditingTasksState(prev => ({ ...prev, [t.id]: { ...prev[t.id], dueDate: val } }));
                          }}
                          className="border border-gray-200 rounded px-1.5 py-0.5 bg-white text-[10px]"
                        />
                        <button 
                          onClick={() => handleUpdateTaskInline(t.id)}
                          disabled={savingAction === t.id}
                          className="bg-purple-600 hover:bg-purple-700 text-white font-medium px-2 py-0.5 rounded text-[10px] disabled:opacity-60 transition"
                        >
                          Update
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ))}

          {/* Pending Reviews */}
          {pendingReviews.map(s => {
            const projName = modules.find(p => p.id === s.moduleId)?.name ?? 'Unknown';
            const author = users.find(u => u.id === s.userId)?.name ?? s.userId;
            const state = reviewState[s.id] ?? { qaScore: 0, qaFeedback: '' };
            return (
              <div key={s.id} className="bg-white rounded-lg p-3 border border-purple-100 shadow-sm space-y-2 text-xs">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1">
                  <div>
                    <span className="bg-purple-100 text-purple-700 px-2 py-0.5 rounded font-bold mr-2">PENDING QA REVIEW</span>
                    <strong>{s.subDeliverable}</strong> <span className="text-gray-400">({projName})</span>
                  </div>
                  <div className="text-gray-400">Submitted by: {author} · File: <strong className="text-gray-600">{s.fileName}</strong></div>
                </div>
                {s.notes && <p className="text-[11px] text-gray-500 italic bg-gray-50 p-1.5 rounded">"{s.notes}"</p>}
                <div className="flex items-center gap-2 flex-wrap pt-1">
                  <input 
                    type="number" min={1} max={10} placeholder="Score 1-10"
                    value={state.qaScore || ''}
                    onChange={e => setReviewState(prev => ({ ...prev, [s.id]: { ...prev[s.id], qaScore: Number(e.target.value) } }))}
                    className="border border-gray-200 rounded px-2 py-1 text-xs w-24"
                  />
                  <input 
                    type="text" placeholder="Assessment / feedback details..."
                    value={state.qaFeedback}
                    onChange={e => setReviewState(prev => ({ ...prev, [s.id]: { ...prev[s.id], qaFeedback: e.target.value } }))}
                    className="border border-gray-200 rounded px-2 py-1 text-xs flex-1 min-w-[200px]"
                  />
                  <div className="flex gap-1">
                    <button 
                      onClick={() => handleReviewSubmissionInline(s.id, 'Approved')}
                      disabled={savingAction === s.id}
                      className="bg-green-600 hover:bg-green-700 text-white font-medium px-3 py-1 rounded disabled:opacity-60 transition"
                    >
                      Approve
                    </button>
                    <button 
                      onClick={() => handleReviewSubmissionInline(s.id, 'Changes Required')}
                      disabled={savingAction === s.id}
                      className="bg-red-600 hover:bg-red-700 text-white font-medium px-3 py-1 rounded disabled:opacity-60 transition"
                    >
                      Rework
                    </button>
                  </div>
                </div>
              </div>
            );
          })}

          {/* Pending Overruns */}
          {pendingOverruns.map(o => {
            const taskObj = tasks.find(t => t.id === o.taskId);
            const projName = modules.find(p => p.id === o.moduleId)?.name ?? 'Unknown';
            const requester = users.find(u => u.id === o.userId)?.name ?? o.userId;
            return (
              <div key={o.id} className="bg-white rounded-lg p-3 border border-blue-100 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-3 text-xs">
                <div>
                  <span className="bg-blue-100 text-blue-700 px-2 py-0.5 rounded font-bold mr-2">OVERRUN REQUEST</span>
                  <strong>{taskObj?.subDeliverable ?? 'Task'}</strong> <span className="text-gray-400">({projName})</span>
                  <div className="text-gray-600 mt-1">
                    Requested by: <strong>{requester}</strong> · New Effort: <strong className="text-purple-600">{o.requestedHours}h</strong> (current estimate: {taskObj?.estimatedHours ?? 0}h)
                  </div>
                  <p className="text-[11px] text-gray-500 italic mt-1 bg-gray-50 p-1.5 rounded">Justification: "{o.justification}"</p>
                </div>
                <div className="flex gap-2">
                  <button 
                    onClick={() => handleOverrunRequestInline(o.id, 'Approved')}
                    disabled={savingAction === o.id}
                    className="bg-green-600 hover:bg-green-700 text-white font-medium px-3 py-1 rounded disabled:opacity-60 transition"
                  >
                    Approve
                  </button>
                  <button 
                    onClick={() => handleOverrunRequestInline(o.id, 'Rejected')}
                    disabled={savingAction === o.id}
                    className="bg-red-600 hover:bg-red-700 text-white font-medium px-3 py-1 rounded disabled:opacity-60 transition"
                  >
                    Reject
                  </button>
                </div>
              </div>
            );
          })}

          {/* Completed tasks without QA Review */}
          {completedNoQaTasks.map(t => {
            const projName = modules.find(p => p.id === t.moduleId)?.name ?? 'Unknown';
            return (
              <div key={t.id} className="bg-white rounded-lg p-3 border border-red-100 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
                <div>
                  <span className="bg-red-100 text-red-700 px-2 py-0.5 rounded font-bold mr-2">QA REVIEW ESCALATION</span>
                  <strong>{t.subDeliverable}</strong> <span className="text-gray-400">({projName})</span>
                  <div className="text-gray-500 mt-1">
                    Completed by {users.find(u => u.id === t.assignedUserId)?.name ?? t.assignedUserId} without uploading a QA Review submission!
                  </div>
                </div>
                <button 
                  onClick={() => handleWaiveQa(t.id)}
                  disabled={savingAction === t.id}
                  className="border border-purple-200 text-purple-700 hover:bg-purple-50 font-medium px-3 py-1.5 rounded disabled:opacity-60 transition"
                >
                  Waive QA Review Requirement
                </button>
              </div>
            );
          })}
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-6">
      {isLead && renderPriorityActionQueue()}
      
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-4">
          <div className="flex items-center gap-2">
            <label className="text-sm text-gray-500 font-medium">Status:</label>
            <select
              value={statusFilter}
              onChange={e => setStatusFilter(e.target.value)}
              className="px-2.5 py-1.5 text-xs border border-gray-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-purple-500 bg-white"
            >
              <option value="All">All Statuses</option>
              <option value="In Progress">In Progress</option>
              <option value="Completed">Completed</option>
              <option value="Delayed">Delayed</option>
            </select>
          </div>
          <div className="flex items-center gap-2">
            <label className="text-sm text-gray-500 font-medium">Client:</label>
            <input
              type="text"
              placeholder="Filter by client..."
              value={clientFilter}
              onChange={e => setClientFilter(e.target.value)}
              className="px-2.5 py-1.5 text-xs border border-gray-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-purple-500 bg-white"
            />
          </div>
          <div className="flex items-center gap-2">
            <label className="text-sm text-gray-500 font-medium">Module:</label>
            <input
              type="text"
              placeholder="Search module name or ID..."
              value={moduleFilter}
              onChange={e => setModuleFilter(e.target.value)}
              className="px-2.5 py-1.5 text-xs border border-gray-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-purple-500 bg-white"
            />
          </div>
        </div>
        {isLead && (
          <button onClick={() => setShowForm(s => !s)} className="bg-purple-600 text-white px-4 py-2 rounded-lg text-sm hover:bg-purple-700">
            {showForm ? '✕ Cancel' : '+ New Module'}
          </button>
        )}
      </div>

      {showForm && (
        <ModuleForm odooModules={odoo} templates={templates} users={users} estimations={estimations}
          clientList={clientList} allTasks={tasks} leaves={leaves}
          onCreated={() => { setShowForm(false); load(); }}
          onCancel={() => setShowForm(false)} />
      )}



      <div className="bg-white rounded-xl border border-gray-100 overflow-hidden">
        <table className="w-full text-sm">
          <thead>
            <tr className="text-xs text-gray-500 border-b border-gray-100 bg-gray-50">
              <th className="text-left px-4 py-3">Module</th>
              <th className="text-left px-4 py-3">Client</th>
              <th className="text-left px-4 py-3">SDM</th>
              <th className="text-left px-4 py-3">Dates</th>
              <th className="text-left px-4 py-3">Revenue / Costs</th>
              <th className="text-left px-4 py-3">Status</th>
              <th className="text-left px-4 py-3">Logged / Planned</th>
              <th className="text-left px-4 py-3">Team</th>
              <th className="px-4 py-3" />
            </tr>
          </thead>
          <tbody>
            {filteredModulesList.length === 0 && (
              <tr><td colSpan={9} className="px-4 py-8 text-center text-gray-400">No modules found matching filter.</td></tr>
            )}
            {paginatedModulesList.map(p => {
              const ptasks = getModuleTasksOrDraft(p);
              const totalEstHrs = ptasks.reduce((s, t) => s + t.estimatedHours, 0);
              const totalLoggedHrs = ptasks.reduce((s, t) => {
                const taskLogs = timeLogs.flatMap(l => l.entries).filter(e => e.taskId === t.id);
                return s + taskLogs.reduce((a, e) => a + e.hours, 0);
              }, 0);
              const isOverrun = totalLoggedHrs >= totalEstHrs && totalEstHrs > 0;
              const isOverrunRisk = totalLoggedHrs >= totalEstHrs * 0.8 && totalLoggedHrs < totalEstHrs && totalEstHrs > 0;

              const resourceCost = ptasks.reduce((sum, t) => {
                const uObj = users.find(u => u.id === t.assignedUserId);
                const rate = uObj ? uObj.hourlyRate : 40;
                const taskLogs = timeLogs.flatMap(l => l.entries).filter(e => e.taskId === t.id);
                const hrs = taskLogs.reduce((a, e) => a + e.hours, 0);
                return sum + (hrs * rate);
              }, 0);
              const totalCost = resourceCost + (p.vendorCosts ?? 0) + (p.toolCosts ?? 0);
              const margin = (p.revenue ?? 0) - totalCost;

              const budgetThreshold = p.budgetAlertThreshold ?? 0;
              const hasBudgetAlert = budgetThreshold > 0 && totalCost >= budgetThreshold;
              const hasExceededBudget = (p.revenue ?? 0) > 0 && totalCost > (p.revenue ?? 0);
              const hasNoQaFlag = ptasks.some(t => t.flaggedNoQa);
              const totalTasks = ptasks.length;
              const doneTasks = ptasks.filter(t => t.status === 'Done').length;
              const pctComplete = totalTasks ? Math.round((doneTasks / totalTasks) * 100) : 0;
              const dynamicStatus = getModuleProgressStatus(p, ptasks);

              // Group by deliverable
              const groupedDelivs = ptasks.reduce<Record<string, { done: number; total: number }>>((acc, t) => {
                if (!acc[t.deliverable]) acc[t.deliverable] = { done: 0, total: 0 };
                acc[t.deliverable].total++;
                if (t.status === 'Done') acc[t.deliverable].done++;
                return acc;
              }, {});

              // Helper to safely add days
              const addDaysToDate = (dateStr: string, days: number) => {
                try {
                  const d = new Date(dateStr);
                  d.setDate(d.getDate() + days);
                  return d.toISOString().split('T')[0];
                } catch {
                  return dateStr;
                }
              };
              
              const overdueTasks = ptasks.filter(t => t.status !== 'Done' && t.dueDate < todayStr);
              const pendingTasks = ptasks.filter(t => t.status === 'To Do' && t.dueDate >= todayStr);
              const inProgressTasks = ptasks.filter(t => t.status === 'In Progress' && t.dueDate >= todayStr);
              const qrTasks = ptasks.filter(t => {
                const sub = submissions.find(s => s.taskId === t.id);
                return (sub?.qaStatus === 'Pending' || sub?.qaStatus === 'In Review') && t.dueDate >= todayStr;
              });

              const kanbanPending = pendingTasks.map(t => ({
                id: t.id, title: t.subDeliverable, deliverable: t.deliverable,
                assigned: users.find(u => u.id === t.assignedUserId)?.name ?? t.assignedUserId,
                hours: `${t.estimatedHours}h`, dueDate: t.dueDate, isDummy: false
              }));

              const kanbanInProgress = inProgressTasks.map(t => {
                const logged = timeLogs.reduce((acc, log) => {
                  const entry = log.entries?.find(e => e.taskId === t.id);
                  return acc + (entry ? entry.hours : 0);
                }, 0);
                return {
                  id: t.id, title: t.subDeliverable, deliverable: t.deliverable,
                  assigned: users.find(u => u.id === t.assignedUserId)?.name ?? t.assignedUserId,
                  hours: `${t.estimatedHours}h`, loggedHours: logged, dueDate: t.dueDate, isDummy: false
                };
              });

              const kanbanQr = qrTasks.map(t => {
                const logged = timeLogs.reduce((acc, log) => {
                  const entry = log.entries?.find(e => e.taskId === t.id);
                  return acc + (entry ? entry.hours : 0);
                }, 0);
                return {
                  id: t.id, title: t.subDeliverable, deliverable: t.deliverable,
                  assigned: users.find(u => u.id === t.assignedUserId)?.name ?? t.assignedUserId,
                  hours: `${t.estimatedHours}h`, loggedHours: logged, dueDate: t.dueDate, isDummy: false
                };
              });

              const kanbanOverdue = overdueTasks.map(t => {
                const logged = timeLogs.reduce((acc, log) => {
                  const entry = log.entries?.find(e => e.taskId === t.id);
                  return acc + (entry ? entry.hours : 0);
                }, 0);
                return {
                  id: t.id, title: t.subDeliverable, deliverable: t.deliverable,
                  assigned: users.find(u => u.id === t.assignedUserId)?.name ?? t.assignedUserId,
                  hours: `${t.estimatedHours}h`, loggedHours: logged, dueDate: t.dueDate, isDummy: false
                };
              });

              // Chart data
              const chartData = [{ name: p.name, Planned: totalEstHrs, Logged: totalLoggedHrs }];

              return (
                <React.Fragment key={p.id}>
                  <tr className={`border-b border-gray-50 last:border-0 transition-colors ${expandedModules[p.id] ? 'bg-purple-50/40' : 'hover:bg-gray-50/50'}`}>
                    <td className="px-4 py-3 font-medium">
                      <div className="flex items-center">
                        {p.confirmed && (
                          <button
                            type="button"
                            onClick={() => setExpandedModules(prev => ({ ...prev, [p.id]: !prev[p.id] }))}
                            className="mr-2 text-gray-400 hover:text-purple-600 focus:outline-none transition transform duration-200"
                            style={{ transform: expandedModules[p.id] ? 'rotate(90deg)' : 'rotate(0deg)' }}
                            title="View progress details"
                          >
                            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M9 5l7 7-7 7" />
                            </svg>
                          </button>
                        )}
                        <div className="flex flex-col gap-1">
                          <span className="font-medium text-gray-900">{p.name}</span>
                          
                          {/* Alert Badges Row */}
                          {(hasNoQaFlag || hasExceededBudget || (!hasExceededBudget && hasBudgetAlert)) && (
                            <div className="flex flex-wrap items-center gap-1.5 mt-0.5">
                              {hasNoQaFlag && (
                                <span className="bg-red-100 text-red-600 text-[10px] px-1.5 py-0.5 rounded font-bold" title="Tasks marked Done without QA Review!">
                                  ⚠️ NO-QA DONE
                                </span>
                              )}
                              {hasExceededBudget && (
                                <span className="bg-red-100 text-red-600 text-[10px] px-1.5 py-0.5 rounded font-bold animate-pulse" title="Total cost exceeds revenue!">
                                  🚨 BUDGET EXCEEDED
                                </span>
                              )}
                              {!hasExceededBudget && hasBudgetAlert && (
                                <span className="bg-amber-100 text-amber-700 text-[10px] px-1.5 py-0.5 rounded font-bold animate-pulse" title="Costs hit budget alert threshold!">
                                  🚨 BUDGET THRESHOLD HIT
                                </span>
                              )}
                            </div>
                          )}
                          
                          <span className="text-[10px] text-gray-400 font-normal mt-0.5">ID: {p.id}</span>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-gray-600">{p.client}</td>
                    <td className="px-4 py-3 text-xs whitespace-nowrap">
                      <span className="bg-purple-50 text-purple-700 px-2 py-0.5 rounded font-medium border border-purple-100/80">
                        {p.sdm || 'Unassigned'}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-gray-500 text-xs whitespace-nowrap">{p.startDate}<br />{p.endDate}</td>
                    <td className="px-4 py-3 text-gray-700 text-xs">
                      <div className="flex flex-col gap-0.5">
                        <span>Rev: <strong>₹{Number(p.revenue ?? 0).toLocaleString('en-IN')}</strong> <span className="text-[10px] text-gray-400 font-normal">({p.revenueType ?? 'Fixed'})</span></span>
                        <span className="text-gray-400">Vendor: ₹{Number(p.vendorCosts ?? 0).toLocaleString('en-IN')}</span>
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${
                        ['Completed', 'Closed'].includes(p.status) ? 'bg-emerald-50 text-emerald-700 border border-emerald-200' :
                        ['Active', 'Ongoing', 'In Progress', 'On Track'].includes(p.status) ? 'bg-sky-50 text-sky-700 border border-sky-200' :
                        p.status === 'Delayed' ? 'bg-rose-50 text-rose-700 border border-rose-200 font-bold animate-pulse' :
                        'bg-gray-50 text-gray-600 border border-gray-200'
                      }`}>
                        {['Active', 'Ongoing', 'In Progress', 'On Track'].includes(p.status) ? 'In Progress' : p.status}
                      </span>
                    </td>
                    <td className="px-4 py-3 font-mono text-gray-600">{totalLoggedHrs}h / {totalEstHrs}h</td>
                    <td className="px-4 py-3 text-gray-500 text-xs whitespace-nowrap">
                      {getAssignedNames(p) ? (
                        <div className="flex flex-col gap-0.5">
                          {getAssignedNames(p).split(', ').map((name, i) => (
                            <span key={i}>{name}</span>
                          ))}
                        </div>
                      ) : '—'}
                    </td>
                    <td className="px-4 py-3 text-right space-x-2">
                      <button onClick={() => setViewPlan(p)} className="text-xs text-purple-600 hover:underline font-medium">
                        {p.confirmed ? 'View Plan' : 'View Draft Plan'}
                      </button>
                      {(() => {
                        const canEdit = canUserEditModule(p, user);
                        if (!isLead) return null;
                        if (canEdit) {
                          return (
                            <>
                              <button onClick={() => setEditModule(p)} className="text-xs text-gray-500 hover:text-purple-600 border border-gray-200 px-2 py-1 rounded hover:bg-gray-50">
                                Edit
                              </button>
                              <button onClick={() => handleDelete(p.id)} className="text-xs text-red-500 hover:text-red-700 border border-red-200 px-2 py-1 rounded hover:bg-red-50">
                                Delete
                              </button>
                            </>
                          );
                        }
                        return (
                          <span className="text-[10px] text-gray-400 border border-gray-100 px-2 py-1 rounded bg-gray-50 font-medium">
                            Read Only
                          </span>
                        );
                      })()}
                    </td>
                  </tr>

                  {p.confirmed && expandedModules[p.id] && (
                    <tr className="bg-purple-50/40 border-b border-purple-100/30">
                      <td colSpan={9} className="px-6 py-5">
                        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 text-sm">
                          {/* Summary Card */}
                          <div className="bg-white rounded-xl border border-purple-100/50 p-4 space-y-3 shadow-sm">
                            <div className="flex items-center justify-between">
                              <h3 className="font-semibold text-gray-800">Progress Overview</h3>
                              <span className={`text-xs px-2.5 py-0.5 rounded-full font-medium ${STATUS_COLOR[dynamicStatus] ?? 'bg-gray-100 text-gray-600'}`}>
                                {dynamicStatus}
                              </span>
                            </div>
                            
                            <div className="space-y-2">
                              <div>
                                <div className="flex justify-between text-xs text-gray-500 mb-1">
                                  <span>Tasks Complete</span>
                                  <span className="font-bold text-gray-800">{doneTasks} / {totalTasks}</span>
                                </div>
                                <ProgressBar value={pctComplete} color="bg-green-500" />
                              </div>
                              
                              <div className="grid grid-cols-2 gap-2 pt-2 border-t border-gray-50">
                                <div>
                                  <p className="text-[10px] text-gray-400">Planned Effort</p>
                                  <p className="font-semibold text-gray-700">{totalEstHrs} hrs</p>
                                </div>
                                <div>
                                  <p className="text-[10px] text-gray-400">Logged Effort</p>
                                  <p className="font-semibold text-gray-700">{totalLoggedHrs} hrs</p>
                                </div>
                              </div>
                            </div>
                          </div>

                          {/* Chart Card */}
                          <div className="bg-white rounded-xl border border-purple-100/50 p-4 shadow-sm flex flex-col justify-between">
                            <h3 className="font-semibold text-gray-800 mb-2">Planned vs Logged Hours</h3>
                            <div className="h-28 flex-1">
                              <ResponsiveContainer width="100%" height="100%">
                                <BarChart data={chartData} layout="vertical" margin={{ left: 0, right: 10, top: 10, bottom: 5 }}>
                                  <XAxis type="number" tick={{ fontSize: 10 }} />
                                  <YAxis type="category" dataKey="name" width={0} tick={false} />
                                  <Tooltip contentStyle={{ fontSize: '11px', borderRadius: '6px' }} />
                                  <Legend wrapperStyle={{ fontSize: '10px' }} />
                                  <Bar dataKey="Planned" fill="#e9d5ff" radius={[0, 4, 4, 0]} barSize={12} />
                                  <Bar dataKey="Logged" fill="#7c3aed" radius={[0, 4, 4, 0]} barSize={12} />
                                </BarChart>
                              </ResponsiveContainer>
                            </div>
                          </div>

                          {/* Deliverables Breakdown Card */}
                          <div className="bg-white rounded-xl border border-purple-100/50 p-4 shadow-sm space-y-3 max-h-[160px] overflow-y-auto">
                            <h3 className="font-semibold text-gray-800">Breakdown by Deliverable</h3>
                            <div className="space-y-2">
                              {Object.keys(groupedDelivs).length === 0 ? (
                                <p className="text-xs text-gray-400 italic">No deliverables assigned yet.</p>
                              ) : (
                                Object.entries(groupedDelivs).map(([deliv, { done: d, total: tot }]) => (
                                  <div key={deliv} className="flex flex-col gap-0.5">
                                    <div className="flex justify-between text-xs text-gray-600">
                                      <span className="truncate max-w-[150px] font-medium">{deliv}</span>
                                      <span className="text-gray-400">{d}/{tot}</span>
                                    </div>
                                    <ProgressBar value={tot ? Math.round((d / tot) * 100) : 0} color="bg-purple-600" />
                                  </div>
                                ))
                              )}
                            </div>
                          </div>
                        </div>
                        
                        {/* Kanban Board - Task View */}
                        <div className="mt-6 border-t border-purple-100/50 pt-5">
                          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                            {/* Planned */}
                            <div className="bg-gray-50/50 p-2.5 rounded-xl border border-gray-100 min-w-[280px] flex-1 flex flex-col h-full max-h-full">
                              <div className="flex items-center justify-between mb-3 px-1">
                                <span className="font-semibold text-xs text-gray-700">Planned</span>
                                <span className="bg-gray-200/70 text-gray-700 text-[10px] px-1.5 py-0.5 rounded font-bold">{kanbanPending.length}</span>
                              </div>
                              <div className="space-y-2 max-h-[220px] overflow-y-auto pr-0.5">
                                {kanbanPending.map(c => (
                                  <div key={c.id} className="bg-white rounded-lg p-2.5 border-l-4 border-l-purple-400 border border-gray-200/60 shadow-sm hover:shadow transition flex flex-col space-y-1.5">
                                    <div className="flex items-start justify-between gap-1">
                                      <span className="font-medium text-[11px] text-gray-800 line-clamp-2 leading-tight">{c.title}</span>
                                      {c.isDummy && <span className="bg-purple-50 text-[8px] px-1 py-0.2 rounded border border-purple-100 text-purple-600 font-semibold uppercase flex-shrink-0">Mock</span>}
                                    </div>
                                    <div className="flex items-center justify-between text-[9px] text-gray-400">
                                      <span>{c.assigned}</span>
                                      <span className="font-medium text-purple-600">{c.hours}</span>
                                    </div>
                                    <div className="text-[9px] text-gray-400 text-right pt-0.5 border-t border-gray-50">
                                      Due: {c.dueDate}
                                    </div>
                                  </div>
                                ))}
                              </div>
                            </div>

                            {/* In Progress */}
                            <div className="bg-gray-50/60 rounded-xl p-3 border border-gray-200/40 flex flex-col space-y-2">
                              <div className="flex items-center justify-between pb-2 border-b border-gray-200/50 mb-1">
                                <span className="font-semibold text-xs text-amber-700">In Progress</span>
                                <span className="bg-amber-100 text-amber-700 text-[10px] px-1.5 py-0.5 rounded font-bold">{kanbanInProgress.length}</span>
                              </div>
                              <div className="space-y-2 max-h-[220px] overflow-y-auto pr-0.5">
                                {kanbanInProgress.map(c => (
                                  <div key={c.id} className="bg-white rounded-lg p-2.5 border-l-4 border-l-amber-400 border border-gray-200/60 shadow-sm hover:shadow transition flex flex-col space-y-1.5">
                                    <div className="flex items-start justify-between gap-1">
                                      <span className="font-medium text-[11px] text-gray-800 line-clamp-2 leading-tight">{c.title}</span>
                                      {c.isDummy && <span className="bg-amber-50 text-[8px] px-1 py-0.2 rounded border border-amber-100 text-amber-600 font-semibold uppercase flex-shrink-0">Mock</span>}
                                    </div>
                                    <div className="flex items-center justify-between text-[9px] text-gray-400">
                                      <span>{c.assigned}</span>
                                      <span className="font-medium text-amber-600">{c.hours}</span>
                                    </div>
                                    <div className="flex items-center justify-between text-[9px] text-gray-400 pt-0.5 border-t border-gray-50">
                                      <span className="font-bold text-purple-700">Logged: {c.loggedHours}h</span>
                                      <span>Due: {c.dueDate}</span>
                                    </div>
                                  </div>
                                ))}
                              </div>
                            </div>

                            {/* QR */}
                            <div className="bg-gray-50/60 rounded-xl p-3 border border-gray-200/40 flex flex-col space-y-2">
                              <div className="flex items-center justify-between pb-2 border-b border-gray-200/50 mb-1">
                                <span className="font-semibold text-xs text-blue-700">QR</span>
                                <span className="bg-blue-100 text-blue-700 text-[10px] px-1.5 py-0.5 rounded font-bold">{kanbanQr.length}</span>
                              </div>
                              <div className="space-y-2 max-h-[220px] overflow-y-auto pr-0.5">
                                {kanbanQr.map(c => (
                                  <div key={c.id} className="bg-white rounded-lg p-2.5 border-l-4 border-l-blue-400 border border-gray-200/60 shadow-sm hover:shadow transition flex flex-col space-y-1.5">
                                    <div className="flex items-start justify-between gap-1">
                                      <span className="font-medium text-[11px] text-gray-800 line-clamp-2 leading-tight">{c.title}</span>
                                      {c.isDummy && <span className="bg-blue-50 text-[8px] px-1 py-0.2 rounded border border-blue-100 text-blue-600 font-semibold uppercase flex-shrink-0">Mock</span>}
                                    </div>
                                    <div className="flex items-center justify-between text-[9px] text-gray-400">
                                      <span>{c.assigned}</span>
                                      <span className="font-medium text-blue-600">{c.hours}</span>
                                    </div>
                                    <div className="flex items-center justify-between text-[9px] text-gray-400 pt-0.5 border-t border-gray-50">
                                      <span className="font-bold text-purple-700">Logged: {c.loggedHours}h</span>
                                      <span>Due: {c.dueDate}</span>
                                    </div>
                                  </div>
                                ))}
                              </div>
                            </div>

                            {/* Overdue Tasks */}
                            <div className="bg-gray-50/60 rounded-xl p-3 border border-gray-200/40 flex flex-col space-y-2">
                              <div className="flex items-center justify-between pb-2 border-b border-gray-200/50 mb-1">
                                <span className="font-semibold text-xs text-red-700">Overdue Tasks</span>
                                <span className="bg-red-100 text-red-700 text-[10px] px-1.5 py-0.5 rounded font-bold">{kanbanOverdue.length}</span>
                              </div>
                              <div className="space-y-2 max-h-[220px] overflow-y-auto pr-0.5">
                                {kanbanOverdue.map(c => (
                                  <div key={c.id} className="bg-white rounded-lg p-2.5 border-l-4 border-l-red-500 border border-gray-200/60 shadow-sm hover:shadow transition flex flex-col space-y-1.5">
                                    <div className="flex items-start justify-between gap-1">
                                      <span className="font-medium text-[11px] text-gray-800 line-clamp-2 leading-tight">{c.title}</span>
                                      {c.isDummy && <span className="bg-red-50 text-[8px] px-1 py-0.2 rounded border border-red-100 text-red-600 font-semibold uppercase flex-shrink-0">Mock</span>}
                                    </div>
                                    <div className="flex items-center justify-between text-[9px] text-gray-400">
                                      <span>{c.assigned}</span>
                                      <span className="font-medium text-red-600">{c.hours}</span>
                                    </div>
                                    <div className="flex items-center justify-between text-[9px] text-gray-400 pt-0.5 border-t border-gray-50">
                                      <span className="font-bold text-purple-700">Logged: {c.loggedHours}h</span>
                                      <span>Due: {c.dueDate}</span>
                                    </div>
                                  </div>
                                ))}
                              </div>
                            </div>
                          </div>
                        </div>
                      </td>
                    </tr>
                  )}
                </React.Fragment>
              );
            })}
          </tbody>
        </table>

        {/* Pagination Controls */}
        {filteredModulesList.length > 0 && (
          <div className="px-6 py-3.5 border-t border-gray-100 bg-gray-50/60 flex flex-wrap items-center justify-between gap-3 text-xs">
            <div className="text-gray-500 font-medium">
              Showing <span className="font-bold text-gray-800">{(safeModulePage - 1) * MODULES_PER_PAGE + 1}</span> to{' '}
              <span className="font-bold text-gray-800">
                {Math.min(safeModulePage * MODULES_PER_PAGE, filteredModulesList.length)}
              </span>{' '}
              of <span className="font-bold text-gray-800">{filteredModulesList.length}</span> modules
            </div>

            <div className="flex items-center gap-1.5">
              <button
                onClick={() => setModulesPage(p => Math.max(1, p - 1))}
                disabled={safeModulePage === 1}
                className="px-3 py-1.5 rounded-lg border border-gray-200 bg-white text-gray-600 font-medium hover:bg-gray-50 disabled:opacity-40 disabled:cursor-not-allowed transition shadow-sm"
              >
                Prev
              </button>

              {(() => {
                const pages: (number | string)[] = [];
                if (totalModulePages <= 7) {
                  for (let i = 1; i <= totalModulePages; i++) pages.push(i);
                } else {
                  pages.push(1);
                  if (safeModulePage > 3) pages.push('...');
                  const start = Math.max(2, safeModulePage - 1);
                  const end = Math.min(totalModulePages - 1, safeModulePage + 1);
                  for (let i = start; i <= end; i++) {
                    if (!pages.includes(i)) pages.push(i);
                  }
                  if (safeModulePage < totalModulePages - 2) pages.push('...');
                  pages.push(totalModulePages);
                }

                return pages.map((page, idx) => {
                  if (typeof page === 'string') {
                    return (
                      <span key={`mod-ellip-${idx}`} className="px-1.5 py-1 text-gray-400 font-semibold select-none">
                        ...
                      </span>
                    );
                  }
                  return (
                    <button
                      key={page}
                      onClick={() => setModulesPage(page)}
                      className={`w-7 h-7 rounded-lg font-bold text-xs transition ${
                        safeModulePage === page
                          ? 'bg-purple-600 text-white shadow-sm shadow-purple-200'
                          : 'bg-white border border-gray-200 text-gray-700 hover:bg-gray-50'
                      }`}
                    >
                      {page}
                    </button>
                  );
                });
              })()}

              <button
                onClick={() => setModulesPage(p => Math.min(totalModulePages, p + 1))}
                disabled={safeModulePage === totalModulePages}
                className="px-3 py-1.5 rounded-lg border border-gray-200 bg-white text-gray-600 font-medium hover:bg-gray-50 disabled:opacity-40 disabled:cursor-not-allowed transition shadow-sm"
              >
                Next
              </button>
            </div>
          </div>
        )}
      </div>

      {viewPlan && (
        <ViewPlanModal
          module={viewPlan}
          tasks={getModuleTasksOrDraft(viewPlan)}
          allTasks={tasks}
          timeLogs={timeLogs}
          leaves={leaves}
          users={users}
          templates={templates}
          onClose={() => setViewPlan(null)}
          onRefresh={load}
        />
      )}

      {editModule && (
        <EditModuleModal
          module={editModule}
          clients={clientList}
          onClose={() => setEditModule(null)}
          onSaved={() => { setEditModule(null); load(); }}
        />
      )}
    </div>
  );
};

export default Modules;
