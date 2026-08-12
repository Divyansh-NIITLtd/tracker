import React, { useEffect, useState, useMemo } from 'react';
import {
  BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Legend,
  CartesianGrid, LineChart, Line, Cell
} from 'recharts';
import { api } from '../api';
import { ModuleSummary, UserSummary } from '../types';
import { useAuth } from '../context/AuthContext';

// Color maps for module status badges
const STATUS_COLOR: Record<string, string> = {
  'Draft': 'bg-gray-100 text-gray-700 border-gray-200',
  'Active': 'bg-sky-50 text-sky-700 border-sky-200',
  'On Hold': 'bg-amber-50 text-amber-700 border-amber-200',
  'Closed': 'bg-emerald-50 text-emerald-700 border-emerald-200',
  'Completed': 'bg-emerald-50 text-emerald-700 border-emerald-200',
  'On Track': 'bg-emerald-50 text-emerald-700 border-emerald-200',
  'At Risk': 'bg-amber-50 text-amber-700 border-amber-200',
  'Delayed': 'bg-rose-50 text-rose-700 border-rose-200',
};

interface ToolLicense {
  name: string;
  licenses: number;
  costPerMonth: number;
  remarks: string;
}

interface VendorDisbursement {
  moduleId: string;
  moduleName: string;
  client: string;
  vendorName: string;
  amount: number;
  paid: number;
  status: 'Paid' | 'Partially Paid' | 'Pending';
}

const ContentLeadAnalytics: React.FC = () => {
  const { user } = useAuth();
  // Main database state
  const [modules, setModules] = useState<ModuleSummary[]>([]);
  const [users, setUsers] = useState<UserSummary[]>([]);
  const [excelData, setExcelData] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  // Tab State
  const [activeTab, setActiveTab] = useState<'overview' | 'cost' | 'tracker'>('overview');
  const [activeCostSubTab, setActiveCostSubTab] = useState<'team' | 'tool' | 'vendor'>('team');
  const [activeTrackerSubTab, setActiveTrackerSubTab] = useState<'module' | 'client'>('module');

  // Filter States
  const [timeframe, setTimeframe] = useState<'weekly' | 'monthly' | 'quarterly' | 'yearly'>('monthly');
  const [teamTypeFilter, setTeamTypeFilter] = useState<string>('All');
  const [teamDeptFilter, setTeamDeptFilter] = useState<string>('All');
  const [moduleClientFilter, setModuleClientFilter] = useState<string>('All');
  const [moduleStatusFilter, setModuleStatusFilter] = useState<string>('All');
  const [overviewStatusFilter, setOverviewStatusFilter] = useState<string>('All');

  // Search State
  const [teamSearch, setTeamSearch] = useState('');
  const [moduleSearch, setModuleSearch] = useState('');

  // Interactive Tools Cost State
  const [toolsList, setToolsList] = useState<ToolLicense[]>([
    { name: 'Adobe Creative Cloud', licenses: 7, costPerMonth: 6100, remarks: 'Graphic Designers licenses' },
    { name: 'Articulate 360', licenses: 6, costPerMonth: 1000, remarks: 'Instructional Designers authoring tools' }
  ]);
  const [showAddToolModal, setShowAddToolModal] = useState(false);
  const [newToolName, setNewToolName] = useState('');
  const [newToolLicenses, setNewToolLicenses] = useState(1);
  const [newToolCost, setNewToolCost] = useState(0);
  const [newToolRemarks, setNewToolRemarks] = useState('');

  // Interactive Vendor Payment State
  const [vendorList, setVendorList] = useState<VendorDisbursement[]>([]);
  const [selectedVendorPayment, setSelectedVendorPayment] = useState<VendorDisbursement | null>(null);
  const [paymentAmountInput, setPaymentAmountInput] = useState('');

  // Fetch initial summary from API
  useEffect(() => {
    setLoading(true);
    Promise.all([
      api.getAnalyticsSummary(),
      api.getExcelData()
    ]).then(([d, excel]) => {
      setModules(d.modules);
      setUsers(d.users);
      setExcelData(excel);
      setLoading(false);

      // Initialize vendor costs list from fetched modules
      const vendors = d.modules.map((p): VendorDisbursement => {
        const cost = (p as any).vendorCosts ?? 0;
        const isClosed = p.status === 'Closed' || p.status === 'Completed';
        const paidAmount = isClosed ? cost : Math.round(cost * 0.6);
        return {
          moduleId: p.id,
          moduleName: p.name,
          client: p.client,
          vendorName: p.client === 'Mars Snacking' ? 'ContentCraft Studio' : (p.client === 'Reliance' ? 'Digital Asset Creators' : 'TVS Media Partner'),
          amount: cost,
          paid: paidAmount,
          status: cost === 0 ? 'Paid' : (paidAmount === cost ? 'Paid' : (paidAmount > 0 ? 'Partially Paid' : 'Pending'))
        };
      });
      setVendorList(vendors.filter(v => v.amount > 0));
    }).catch(err => {
      console.error("Failed to load analytics summary", err);
      setLoading(false);
    });
  }, []);

  // MONTHLY P&L DATA (Imported directly from Excel sheet)
  const monthlyPLData = useMemo(() => {
    if (!excelData || !excelData.monthly_pl) return [];

    const monthNamesStd = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

    const formatMonthName = (dateStr: string): string => {
      if (!dateStr) return '';
      const cleaned = dateStr.replace(' 00:00:00', '').trim();
      const parts = cleaned.split('-');
      if (parts.length >= 2) {
        const year = parts[0];
        const monthNum = parseInt(parts[1], 10);
        if (monthNum >= 1 && monthNum <= 12) {
          return `${monthNamesStd[monthNum - 1]} ${year}`;
        }
      }
      return dateStr;
    };

    return excelData.monthly_pl.map((row: any) => {
      return {
        month: formatMonthName(row.month),
        revenue: Number(row.revenue) || 0,
        fte_retainer_cost: Number(row.fte_retainer_cost) || 0,
        sow_cost: Number(row.sow_cost) || 0,
        team_cost: Number(row.team_cost) || 0,
        vendor_cost: Number(row.vendor_cost) || 0,
        tool_cost: Number(row.tool_cost) || 0,
        total_cost: Number(row.total_cost) || 0,
        gross_profit: Number(row.gross_profit) || 0,
        net_margin_pct: Number(row.net_margin_pct) || 0,
        projects_delivered: Number(row.projects_delivered) || 0,
        revenue_growth: row.revenue_growth !== null && row.revenue_growth !== undefined ? Number(row.revenue_growth) : null,
        cost_growth: row.cost_growth !== null && row.cost_growth !== undefined ? Number(row.cost_growth) : null,
        profit_growth: row.profit_growth !== null && row.profit_growth !== undefined ? Number(row.profit_growth) : null,
      };
    });
  }, [excelData]);

  // Recalculate dynamic totals when modules/tools change
  const totalToolCostMonthly = useMemo(() => {
    return toolsList.reduce((sum, t) => sum + (t.licenses * t.costPerMonth), 0);
  }, [toolsList]);

  // Module Client List
  const clientsList = useMemo(() => {
    return Array.from(new Set(modules.map(p => p.client)));
  }, [modules]);

  // TIMEFRAME GROUPING MATHEMATICS
  // Distributes Excel P&L revenue, team costs, vendor costs, and tool costs over the selected timeframe periods
  const getGroupedTimelineData = useMemo(() => {
    if (monthlyPLData.length === 0) return [];

    if (timeframe === 'yearly') {
      let rev = 0, res = 0, ven = 0, tool = 0;
      monthlyPLData.forEach((row: any) => {
        rev += row.revenue;
        res += row.team_cost;
        ven += row.vendor_cost;
        tool += row.tool_cost;
      });
      return [{
        name: 'FY 2026-27',
        Revenue: Math.round(rev),
        Resource: Math.round(res),
        Vendor: Math.round(ven),
        Tools: Math.round(tool),
        TotalCost: Math.round(res + ven + tool),
        Profit: Math.round(rev - (res + ven + tool))
      }];
    }

    if (timeframe === 'quarterly') {
      const quarters = [
        { name: 'Q1 FY26 (Apr-Jun)', months: ['Apr', 'May', 'Jun'], rev: 0, res: 0, ven: 0, tool: 0 },
        { name: 'Q2 FY26 (Jul-Sep)', months: ['Jul', 'Aug', 'Sep'], rev: 0, res: 0, ven: 0, tool: 0 },
        { name: 'Q3 FY26 (Oct-Dec)', months: ['Oct', 'Nov', 'Dec'], rev: 0, res: 0, ven: 0, tool: 0 },
        { name: 'Q4 FY26 (Jan-Mar)', months: ['Jan', 'Feb', 'Mar'], rev: 0, res: 0, ven: 0, tool: 0 },
      ];

      monthlyPLData.forEach((row: any) => {
        if (!row.month) return;
        const [mName] = row.month.split(' ');
        quarters.forEach(q => {
          if (q.months.includes(mName)) {
            q.rev += row.revenue;
            q.res += row.team_cost;
            q.ven += row.vendor_cost;
            q.tool += row.tool_cost;
          }
        });
      });

      return quarters.map(q => ({
        name: q.name,
        Revenue: Math.round(q.rev),
        Resource: Math.round(q.res),
        Vendor: Math.round(q.ven),
        Tools: Math.round(q.tool),
        TotalCost: Math.round(q.res + q.ven + q.tool),
        Profit: Math.round(q.rev - (q.res + q.ven + q.tool))
      }));
    }

    if (timeframe === 'monthly') {
      // Map directly from monthly PL data
      return monthlyPLData.map((row: any) => ({
        name: row.month,
        Revenue: Math.round(row.revenue),
        Resource: Math.round(row.team_cost),
        Vendor: Math.round(row.vendor_cost),
        Tools: Math.round(row.tool_cost),
        TotalCost: Math.round(row.total_cost),
        Profit: Math.round(row.gross_profit)
      }));
    }

    if (timeframe === 'weekly') {
      const weeks = [
        { name: 'W1 (May 01)', start: '2026-05-01', end: '2026-05-07', rev: 0, res: 0, ven: 0, tool: 0 },
        { name: 'W2 (May 08)', start: '2026-05-08', end: '2026-05-14', rev: 0, res: 0, ven: 0, tool: 0 },
        { name: 'W3 (May 15)', start: '2026-05-15', end: '2026-05-21', rev: 0, res: 0, ven: 0, tool: 0 },
        { name: 'W4 (May 22)', start: '2026-05-22', end: '2026-05-28', rev: 0, res: 0, ven: 0, tool: 0 },
        { name: 'W5 (May 29)', start: '2026-05-29', end: '2026-06-04', rev: 0, res: 0, ven: 0, tool: 0 },
        { name: 'W6 (Jun 05)', start: '2026-06-05', end: '2026-06-11', rev: 0, res: 0, ven: 0, tool: 0 },
        { name: 'W7 (Jun 12)', start: '2026-06-12', end: '2026-06-18', rev: 0, res: 0, ven: 0, tool: 0 },
        { name: 'W8 (Jun 19)', start: '2026-06-19', end: '2026-06-26', rev: 0, res: 0, ven: 0, tool: 0 },
      ];

      const daysInMonthMap: Record<string, number> = {
        Apr: 30, May: 31, Jun: 30, Jul: 31, Aug: 31, Sep: 30, Oct: 31, Nov: 30, Dec: 31, Jan: 31, Feb: 28, Mar: 31
      };

      weeks.forEach(w => {
        const wStart = new Date(w.start);
        const wEnd = new Date(w.end);
        
        let curr = new Date(wStart);
        while (curr <= wEnd) {
          const mNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
          const mName = mNames[curr.getMonth()];
          const mYear = curr.getFullYear();
          const targetMonthStr = `${mName} ${mYear}`;
          
          const monthData = monthlyPLData.find((r: any) => r.month === targetMonthStr);
          if (monthData) {
            const daysInMonth = daysInMonthMap[mName] || 30;
            w.rev += monthData.revenue / daysInMonth;
            w.res += monthData.team_cost / daysInMonth;
            w.ven += monthData.vendor_cost / daysInMonth;
            w.tool += monthData.tool_cost / daysInMonth;
          }
          curr.setDate(curr.getDate() + 1);
        }
      });

      return weeks.map(w => ({
        name: w.name,
        Revenue: Math.round(w.rev),
        Resource: Math.round(w.res),
        Vendor: Math.round(w.ven),
        Tools: Math.round(w.tool),
        TotalCost: Math.round(w.res + w.ven + w.tool),
        Profit: Math.round(w.rev - (w.res + w.ven + w.tool))
      }));
    }

    return [];
  }, [monthlyPLData, timeframe]);

  // Aggregate values based on current timeframe selection
  const timeframeTotals = useMemo(() => {
    const data = getGroupedTimelineData;
    const rev = data.reduce((s: number, p: any) => s + p.Revenue, 0);
    const cost = data.reduce((s: number, p: any) => s + p.TotalCost, 0);
    const res = data.reduce((s: number, p: any) => s + p.Resource, 0);
    const ven = data.reduce((s: number, p: any) => s + p.Vendor, 0);
    const tools = data.reduce((s: number, p: any) => s + p.Tools, 0);
    const margin = rev - cost;
    const marginPct = rev > 0 ? Math.round((margin / rev) * 100) : 0;
    return { rev, cost, res, ven, tools, margin, marginPct };
  }, [getGroupedTimelineData]);

  // Quality Trend Data
  const qualityTrendData = useMemo(() => {
    return modules.map(p => ({
      name: p.id,
      title: p.name,
      Quality: p.avgQuality ?? 0
    }));
  }, [modules]);

  // TEAM COST SUB-TAB DATA COMPUTATION
  const filteredUsers = useMemo(() => {
    return users.filter(u => {
      const matchesSearch = u.name.toLowerCase().includes(teamSearch.toLowerCase()) || 
                            (u.employeeId && u.employeeId.toLowerCase().includes(teamSearch.toLowerCase())) ||
                            u.role.toLowerCase().includes(teamSearch.toLowerCase());
      
      const typeVal = (u as any).type ?? 'FTE';
      const deptVal = (u as any).dept ?? 'Auto';

      const matchesType = teamTypeFilter === 'All' || typeVal === teamTypeFilter;
      const matchesDept = teamDeptFilter === 'All' || deptVal === teamDeptFilter;

      return matchesSearch && matchesType && matchesDept;
    });
  }, [users, teamSearch, teamTypeFilter, teamDeptFilter]);

  const teamTotals = useMemo(() => {
    const activeCount = filteredUsers.length;
    const monthlyCTC = filteredUsers.reduce((s, u) => s + ((u as any).monthlyCTC ?? 0), 0);
    const loggedHrs = filteredUsers.reduce((s, u) => s + u.hoursLogged, 0);
    const accruedCost = filteredUsers.reduce((s, u) => s + (u.hoursLogged * ((u as any).hourlyRate ?? 40)), 0);
    return { activeCount, monthlyCTC, loggedHrs, accruedCost };
  }, [filteredUsers]);

  // TOOL COST INTERACTION HANDLER
  const handleAddTool = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newToolName.trim()) return;
    setToolsList(prev => [
      ...prev,
      {
        name: newToolName,
        licenses: newToolLicenses,
        costPerMonth: newToolCost,
        remarks: newToolRemarks || 'Simulated license addition'
      }
    ]);
    // Reset Form
    setNewToolName('');
    setNewToolLicenses(1);
    setNewToolCost(0);
    setNewToolRemarks('');
    setShowAddToolModal(false);
  };

  const handleRemoveTool = (index: number) => {
    setToolsList(prev => prev.filter((_, i) => i !== index));
  };

  const totalToolAnnualCost = useMemo(() => totalToolCostMonthly * 12, [totalToolCostMonthly]);

  // VENDOR COST PAYMENT DIALOG
  const handleOpenVendorPayment = (disb: VendorDisbursement) => {
    setSelectedVendorPayment(disb);
    setPaymentAmountInput(Math.round(disb.amount - disb.paid).toString());
  };

  const handleSubmitPayment = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedVendorPayment) return;
    const payVal = parseFloat(paymentAmountInput);
    if (isNaN(payVal) || payVal <= 0) return;

    setVendorList(prev => prev.map(v => {
      if (v.moduleId === selectedVendorPayment.moduleId) {
        const newPaid = Math.min(v.amount, v.paid + payVal);
        return {
          ...v,
          paid: newPaid,
          status: newPaid === v.amount ? 'Paid' : 'Partially Paid'
        };
      }
      return v;
    }));

    setSelectedVendorPayment(null);
  };

  // Vendor Accrued Values
  const vendorTotals = useMemo(() => {
    const totalAlloc = vendorList.reduce((s, v) => s + v.amount, 0);
    const totalPaid = vendorList.reduce((s, v) => s + v.paid, 0);
    const totalBalance = totalAlloc - totalPaid;
    return { totalAlloc, totalPaid, totalBalance };
  }, [vendorList]);

  // MODULE TRACKER GRID COMPUTATION
  const filteredModulesForTracker = useMemo(() => {
    return modules.filter(p => {
      const matchesSearch = p.name.toLowerCase().includes(moduleSearch.toLowerCase()) ||
                            p.id.toLowerCase().includes(moduleSearch.toLowerCase()) ||
                            p.client.toLowerCase().includes(moduleSearch.toLowerCase());
      
      const matchesClient = moduleClientFilter === 'All' || p.client === moduleClientFilter;
      const matchesStatus = moduleStatusFilter === 'All' || p.status === moduleStatusFilter;

      return matchesSearch && matchesClient && matchesStatus;
    });
  }, [modules, moduleSearch, moduleClientFilter, moduleStatusFilter]);

  const trackerTotals = useMemo(() => {
    const rev = filteredModulesForTracker.reduce((s, p) => s + (p.revenue ?? 0), 0);
    const res = filteredModulesForTracker.reduce((s, p) => s + ((p as any).resourceCost ?? 0), 0);
    const ven = filteredModulesForTracker.reduce((s, p) => s + ((p as any).vendorCosts ?? 0), 0);
    const tool = filteredModulesForTracker.reduce((s, p) => s + ((p as any).toolCosts ?? 0), 0);
    const totalCost = res + ven + tool;
    const profit = rev - totalCost;
    const margin = rev > 0 ? Math.round((profit / rev) * 100) : 0;
    return { rev, totalCost, profit, margin };
  }, [filteredModulesForTracker]);

  // CLIENT TRACKER AGGREGATION
  const clientAggregatedData = useMemo(() => {
    const clients: Record<string, {
      name: string;
      delivered: number;
      ongoing: number;
      revenue: number;
      resourceCost: number;
      vendorCosts: number;
      toolCosts: number;
    }> = {};

    modules.forEach(p => {
      if (!clients[p.client]) {
        clients[p.client] = {
          name: p.client,
          delivered: 0,
          ongoing: 0,
          revenue: 0,
          resourceCost: 0,
          vendorCosts: 0,
          toolCosts: 0
        };
      }

      const cl = clients[p.client];
      if (p.status === 'Closed' || p.status === 'Completed') cl.delivered += 1;
      else cl.ongoing += 1;

      cl.revenue += p.revenue ?? 0;
      cl.resourceCost += (p as any).resourceCost ?? 0;
      cl.vendorCosts += (p as any).vendorCosts ?? 0;
      cl.toolCosts += (p as any).toolCosts ?? 0;
    });

    return Object.values(clients).map(cl => {
      const totalCost = cl.resourceCost + cl.vendorCosts + cl.toolCosts;
      const profit = cl.revenue - totalCost;
      const marginPct = cl.revenue > 0 ? Math.round((profit / cl.revenue) * 100) : 0;
      return {
        ...cl,
        totalCost,
        profit,
        marginPct
      };
    });
  }, [modules]);

  const utilisationColor = (pct: number) =>
    pct > 100 ? '#f43f5e' : pct >= 80 ? '#f59e0b' : '#10b981';

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[400px] space-y-4">
        <div className="animate-spin rounded-full h-12 w-12 border-4 border-purple-500 border-t-transparent"></div>
        <p className="text-gray-500 font-medium animate-pulse">Loading Leadership Analytics Dashboard...</p>
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-fade-in">
      {/* HEADER WITH CATEGORY NAVIGATION TABS */}
      {user?.role !== 'ContentLead' && (
        <div className="relative overflow-hidden bg-gradient-to-r from-[#0b203e] to-[#25103f] rounded-2xl p-6 text-white shadow-lg border border-[#3c1e5c]/40">
        {/* Glow accent */}
        <div className="absolute right-0 top-0 w-80 h-80 bg-purple-500/10 rounded-full blur-3xl pointer-events-none"></div>
        
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 relative z-10">
          <div>
            <h1 className="text-2xl font-extrabold tracking-tight bg-clip-text bg-gradient-to-r from-white via-purple-100 to-purple-200">
              Leadership Dashboard
            </h1>
            <p className="text-xs text-purple-200/70 mt-1 max-w-xl">
              Cross-portfolio insights covering revenue attribution, multi-layered cost centers, module health monitoring, and client financial delivery.
            </p>
          </div>
          
          {/* Main Category Tabs */}
          <div className="flex bg-[#0f172a]/60 p-1.5 rounded-xl border border-white/10 self-start md:self-auto">
            <button
              onClick={() => setActiveTab('overview')}
              className={`flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold tracking-wide transition-all duration-200 ${activeTab === 'overview' ? 'bg-[#743f95] text-white shadow-sm' : 'text-gray-300 hover:text-white'}`}
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z"/></svg>
              Overview
            </button>
            <button
              onClick={() => setActiveTab('cost')}
              className={`flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold tracking-wide transition-all duration-200 ${activeTab === 'cost' ? 'bg-[#743f95] text-white shadow-sm' : 'text-gray-300 hover:text-white'}`}
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z"/></svg>
              Cost Centers
            </button>
            <button
              onClick={() => setActiveTab('tracker')}
              className={`flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold tracking-wide transition-all duration-200 ${activeTab === 'tracker' ? 'bg-[#743f95] text-white shadow-sm' : 'text-gray-300 hover:text-white'}`}
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-3 7h3m-3 4h3m-6-4h.01M9 16h.01"/></svg>
              Trackers
            </button>
          </div>
        </div>

        {/* Dynamic Sub-tab navigation menu under parent categories */}
        {activeTab === 'cost' && (
          <div className="flex gap-4 mt-5 border-t border-white/10 pt-4 animate-fade-in">
            {['team', 'tool', 'vendor'].map(sub => (
              <button
                key={sub}
                onClick={() => setActiveCostSubTab(sub as any)}
                className={`text-xs font-bold uppercase tracking-wider pb-1 border-b-2 transition-all duration-150 ${activeCostSubTab === sub ? 'border-purple-300 text-white' : 'border-transparent text-purple-200/60 hover:text-white'}`}
              >
                {sub === 'team' ? 'Team Cost CTC' : sub === 'tool' ? 'License Tools Cost' : 'Vendor Costs'}
              </button>
            ))}
          </div>
        )}

        {activeTab === 'tracker' && (
          <div className="flex gap-4 mt-5 border-t border-white/10 pt-4 animate-fade-in">
            {['module', 'client'].map(sub => (
              <button
                key={sub}
                onClick={() => setActiveTrackerSubTab(sub as any)}
                className={`text-xs font-bold uppercase tracking-wider pb-1 border-b-2 transition-all duration-150 ${activeTrackerSubTab === sub ? 'border-purple-300 text-white' : 'border-transparent text-purple-200/60 hover:text-white'}`}
              >
                {sub === 'module' ? 'Module Tracker' : 'Client Financial Tracker'}
              </button>
            ))}
          </div>
        )}
      </div>
      )}

      {/* ------------------------------------------------------------- */}
      {/* 1. OVERVIEW CATEGORY TAB VIEW */}
      {/* ------------------------------------------------------------- */}
      {activeTab === 'overview' && (
        <div className="space-y-6">
          
          {/* Top Filter and Global Date Grouping Selector */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-4 rounded-xl border border-gray-100 shadow-sm">
            <span className="text-sm font-semibold text-gray-700">Financial Timeframe Filter:</span>
            <div className="flex bg-gray-100 p-1 rounded-lg border border-gray-200/60 self-start sm:self-auto">
              {(['weekly', 'monthly', 'quarterly', 'yearly'] as const).map(tf => (
                <button
                  key={tf}
                  onClick={() => setTimeframe(tf)}
                  className={`px-3.5 py-1.5 rounded-md text-xs font-semibold capitalize transition-all ${timeframe === tf ? 'bg-white text-purple-700 shadow-sm font-bold' : 'text-gray-500 hover:text-gray-700'}`}
                >
                  {tf}
                </button>
              ))}
            </div>
          </div>

          {/* Timeframe Filtered KPI Grid */}
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <div className="bg-white rounded-xl border border-gray-100 p-5 shadow-sm hover-card relative overflow-hidden">
              <div className="absolute right-0 top-0 w-24 h-24 bg-purple-500/5 rounded-full -mr-6 -mt-6"></div>
              <p className="text-xs text-gray-400 font-semibold uppercase tracking-wider flex items-center gap-1">
                Total Revenue 
                <span className="text-[10px] text-gray-300 font-normal">({timeframe})</span>
              </p>
              <p className="text-2xl font-black text-gray-800 mt-2">₹{timeframeTotals.rev.toLocaleString('en-IN')}</p>
              <span className="text-[10px] text-emerald-600 font-semibold flex items-center gap-1 mt-1">
                <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M9 11l3-3m0 0l3 3m-3-3v8m0-13a9 9 0 110 18 9 9 0 010-18z"/></svg>
                Contractual Attributions
              </span>
            </div>

            <div className="bg-white rounded-xl border border-gray-100 p-5 shadow-sm hover-card relative overflow-hidden">
              <div className="absolute right-0 top-0 w-24 h-24 bg-rose-500/5 rounded-full -mr-6 -mt-6"></div>
              <p className="text-xs text-gray-400 font-semibold uppercase tracking-wider flex items-center gap-1">
                Total Cost
                <span className="text-[10px] text-gray-300 font-normal">({timeframe})</span>
              </p>
              <p className="text-2xl font-black text-gray-800 mt-2">₹{timeframeTotals.cost.toLocaleString('en-IN')}</p>
              <div className="flex gap-2 text-[9px] text-gray-400 mt-2 border-t border-gray-50 pt-1.5">
                <span className="bg-purple-50 px-1 py-0.5 rounded text-purple-700 font-medium">Team: ₹{Math.round(timeframeTotals.res/1000)}k</span>
                <span className="bg-pink-50 px-1 py-0.5 rounded text-pink-700 font-medium">Vend: ₹{Math.round(timeframeTotals.ven/1000)}k</span>
                <span className="bg-rose-50 px-1 py-0.5 rounded text-rose-700 font-medium">Tool: ₹{Math.round(timeframeTotals.tools/1000)}k</span>
              </div>
            </div>

            <div className="bg-white rounded-xl border border-gray-100 p-5 shadow-sm hover-card relative overflow-hidden">
              <div className="absolute right-0 top-0 w-24 h-24 bg-green-500/5 rounded-full -mr-6 -mt-6"></div>
              <p className="text-xs text-gray-400 font-semibold uppercase tracking-wider flex items-center gap-1">
                Net Margin
                <span className="text-[10px] text-gray-300 font-normal">({timeframe})</span>
              </p>
              <p className={`text-2xl font-black mt-2 ${timeframeTotals.margin >= 0 ? 'text-emerald-600' : 'text-rose-500'}`}>
                ₹{timeframeTotals.margin.toLocaleString('en-IN')}
              </p>
              <span className="text-[10px] text-gray-400 mt-1 block">Revenue minus all Cost Accruals</span>
            </div>

            <div className="bg-white rounded-xl border border-gray-100 p-5 shadow-sm hover-card relative overflow-hidden">
              <div className="absolute right-0 top-0 w-24 h-24 bg-sky-500/5 rounded-full -mr-6 -mt-6"></div>
              <p className="text-xs text-gray-400 font-semibold uppercase tracking-wider">Margin Percentage</p>
              <div className="flex items-baseline gap-2 mt-2">
                <span className={`text-2xl font-black ${timeframeTotals.marginPct >= 30 ? 'text-emerald-600' : timeframeTotals.marginPct >= 10 ? 'text-amber-500' : 'text-rose-500'}`}>
                  {timeframeTotals.marginPct}%
                </span>
                <span className="text-xs text-gray-400 font-medium">avg profitability</span>
              </div>
              <div className="w-full bg-gray-100 rounded-full h-2 mt-3">
                <div 
                  className={`h-2 rounded-full transition-all duration-500 ${timeframeTotals.marginPct >= 30 ? 'bg-emerald-500' : timeframeTotals.marginPct >= 10 ? 'bg-amber-400' : 'bg-rose-500'}`} 
                  style={{ width: `${Math.max(0, Math.min(timeframeTotals.marginPct, 100))}%` }} 
                />
              </div>
            </div>
          </div>



          {/* MAIN CHARTS SECTION */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            
            {/* Chart 1: Revenue vs Cost Trend */}
            <div className="bg-white rounded-xl border border-gray-100 p-5 shadow-sm lg:col-span-2">
              <div className="flex items-center justify-between mb-4">
                <h2 className="font-bold text-sm text-gray-700">Monthly Revenue vs Accrued Operational Costs</h2>
                <div className="flex items-center gap-1.5 text-[10px] text-gray-400 font-medium">
                  <span className="inline-block w-2.5 h-2.5 bg-[#0b203e] rounded-sm"></span> Revenue
                  <span className="inline-block w-2.5 h-2.5 bg-[#c084fc] rounded-sm ml-1.5"></span> Team Cost
                  <span className="inline-block w-2.5 h-2.5 bg-[#f472b6] rounded-sm ml-1.5"></span> Vendor
                  <span className="inline-block w-2.5 h-2.5 bg-[#fb7185] rounded-sm ml-1.5"></span> Tools
                </div>
              </div>
              <ResponsiveContainer width="100%" height={260}>
                <BarChart data={getGroupedTimelineData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#f8fafc" />
                  <XAxis dataKey="name" tick={{ fontSize: 10, fill: '#64748b' }} />
                  <YAxis tick={{ fontSize: 10, fill: '#64748b' }} tickFormatter={v => `₹${(v/1000).toFixed(0)}k`} />
                  <Tooltip formatter={(v: number) => `₹${v.toLocaleString('en-IN')}`} />
                  <Bar dataKey="Resource" stackId="costs" fill="#c084fc" name="Team CTC Cost" />
                  <Bar dataKey="Vendor" stackId="costs" fill="#f472b6" name="Vendor Cost" />
                  <Bar dataKey="Tools" stackId="costs" fill="#fb7185" name="Tool License Cost" />
                  <Bar dataKey="Revenue" fill="#0b203e" radius={[4, 4, 0, 0]} name="Module Revenue" />
                </BarChart>
              </ResponsiveContainer>
            </div>

            {/* Chart 2: Module Quality Scores */}
            <div className="bg-white rounded-xl border border-gray-100 p-5 shadow-sm">
              <h2 className="font-bold text-sm text-gray-700 mb-4">Average Quality Score by Module ID</h2>
              <ResponsiveContainer width="100%" height={260}>
                <BarChart data={qualityTrendData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#f8fafc" />
                  <XAxis dataKey="name" tick={{ fontSize: 9, fill: '#64748b' }} />
                  <YAxis domain={[0, 10]} tick={{ fontSize: 10, fill: '#64748b' }} />
                  <Tooltip formatter={(v: number) => `${v} / 10`} labelFormatter={(label) => {
                    const p = modules.find(x => x.id === label);
                    return p ? p.name : label;
                  }} />
                  <Bar dataKey="Quality" radius={[3, 3, 0, 0]}>
                    {
                      qualityTrendData.map((entry, index) => {
                        const val = entry.Quality;
                        const fill = val >= 9.0 ? '#10b981' : val >= 8.0 ? '#743f95' : val > 0 ? '#f59e0b' : '#cbd5e1';
                        return <Cell key={`cell-${index}`} fill={fill} />;
                      })
                    }
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
              <div className="flex justify-center gap-4 text-[9px] text-gray-400 mt-2">
                <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-emerald-500"></span> Excellent (&gt;=9.0)</span>
                <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-[#743f95]"></span> Target (8.0 - 8.9)</span>
                <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-amber-500"></span> Warning (&lt;8.0)</span>
              </div>
            </div>
          </div>

          {/* MODULE HEALTH SUMMARY list */}
          <div className="bg-white rounded-xl border border-gray-100 p-5 shadow-sm">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-4">
              <h2 className="font-bold text-sm text-gray-700">Active Module Progress & Cost Overrun Signals</h2>
              <select
                value={overviewStatusFilter}
                onChange={e => setOverviewStatusFilter(e.target.value)}
                className="px-2.5 py-1.5 text-xs border border-gray-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-purple-500 bg-white"
              >
                <option value="All">All Statuses</option>
                <option value="Active">Active / Ongoing</option>
                <option value="Completed">Completed / Closed</option>
                <option value="Delayed">Delayed / Overdue</option>
              </select>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {modules.filter(p => {
                if (overviewStatusFilter === 'All') return true;
                if (overviewStatusFilter === 'Delayed') return (p.daysToDeadline <= 0 || p.status === 'Delayed') && p.status !== 'Completed' && p.status !== 'Closed';
                if (overviewStatusFilter === 'Completed') return p.status === 'Completed' || p.status === 'Closed';
                if (overviewStatusFilter === 'Active') return p.status === 'Active' || p.status === 'On Track';
                return p.status === overviewStatusFilter;
              }).map(p => {
                const totalCost = (p as any).totalCost ?? 0;
                const threshold = p.budgetAlertThreshold ?? 0;
                const thresholdHit = threshold > 0 && totalCost >= threshold;
                const exceeded = (p.revenue ?? 0) > 0 && totalCost > (p.revenue ?? 0);

                return (
                  <div key={p.id} className={`p-4 rounded-xl border transition-all ${exceeded ? 'border-red-200 bg-rose-50/5' : thresholdHit ? 'border-amber-200 bg-amber-50/5' : 'border-gray-100 bg-white'} shadow-sm`}>
                    <div className="flex items-start justify-between">
                      <div>
                        <h3 className="font-bold text-xs text-gray-800 flex items-center gap-1 flex-wrap">
                          {p.id}: {p.name}
                          {exceeded && <span className="bg-rose-100 text-rose-600 text-[8px] font-bold px-1 py-0.5 rounded">EXCEEDED</span>}
                          {!exceeded && thresholdHit && <span className="bg-amber-100 text-amber-700 text-[8px] font-bold px-1 py-0.5 rounded">LIMIT HIT</span>}
                        </h3>
                        <p className="text-[10px] text-gray-400 mt-0.5">{p.client} | {p.contentType}</p>
                      </div>
                      <span className={`text-[9px] px-2 py-0.5 rounded-full font-bold border ${STATUS_COLOR[p.status] ?? 'bg-gray-100 text-gray-700'}`}>
                        {p.status}
                      </span>
                    </div>

                    <div className="mt-3">
                      <div className="flex justify-between text-[9px] text-gray-400 mb-1">
                        <span>Progress: {p.pctComplete}%</span>
                        <span>{p.daysToDeadline > 0 ? `${p.daysToDeadline}d left` : 'Overdue'}</span>
                      </div>
                      <div className="w-full bg-gray-100 rounded-full h-1.5">
                        <div className="bg-purple-500 h-1.5 rounded-full" style={{ width: `${p.pctComplete}%` }} />
                      </div>
                    </div>

                    <div className="mt-3 pt-2.5 border-t border-gray-100 flex justify-between text-[10px] text-gray-500">
                      <span>Accrued Cost: <strong>₹{Math.round(totalCost).toLocaleString('en-IN')}</strong></span>
                      <span className={(p as any).margin >= 0 ? 'text-emerald-600 font-bold' : 'text-rose-500 font-bold'}>
                        ₹{Math.round((p as any).margin ?? 0).toLocaleString('en-IN')}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* ------------------------------------------------------------- */}
      {/* 2. COST CATEGORY TAB VIEW */}
      {/* ------------------------------------------------------------- */}
      {activeTab === 'cost' && (
        <div className="space-y-6">
          
          {/* A. SUB-TAB: TEAM COST (Spreadsheet table and employee profiles) */}
          {activeCostSubTab === 'team' && (
            <div className="space-y-6 animate-fade-in">
              {/* Filters Panel */}
              <div className="bg-white p-4 rounded-xl border border-gray-100 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div className="flex flex-wrap items-center gap-3">
                  <input
                    type="text"
                    placeholder="Search by Employee or Role..."
                    value={teamSearch}
                    onChange={e => setTeamSearch(e.target.value)}
                    className="px-3 py-1.5 text-xs border border-gray-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-purple-500 w-56"
                  />
                  
                  {/* Type Filter */}
                  <select
                    value={teamTypeFilter}
                    onChange={e => setTeamTypeFilter(e.target.value)}
                    className="px-2.5 py-1.5 text-xs border border-gray-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-purple-500 bg-white"
                  >
                    <option value="All">All Types</option>
                    <option value="FTE">FTE (Full Time)</option>
                    <option value="Retainer">Retainer</option>
                    <option value="SOW">SOW Contractor</option>
                  </select>

                  {/* Dept Filter */}
                  <select
                    value={teamDeptFilter}
                    onChange={e => setTeamDeptFilter(e.target.value)}
                    className="px-2.5 py-1.5 text-xs border border-gray-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-purple-500 bg-white"
                  >
                    <option value="All">All Departments</option>
                    <option value="Auto">Auto</option>
                    <option value="Non - Auto">Non-Auto</option>
                    <option value="West">West</option>
                  </select>
                </div>

                <div className="text-xs text-gray-400">
                  Showing <strong>{filteredUsers.length}</strong> of 21 team members
                </div>
              </div>

              {/* Cost Summary Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
                <div className="bg-white rounded-xl border border-gray-100 p-4 shadow-sm">
                  <span className="text-[10px] text-gray-400 font-bold uppercase">Active Filtered Headcount</span>
                  <p className="text-xl font-bold text-gray-800 mt-1">{teamTotals.activeCount}</p>
                </div>
                <div className="bg-white rounded-xl border border-gray-100 p-4 shadow-sm">
                  <span className="text-[10px] text-gray-400 font-bold uppercase">Total Monthly CTC (FTE/Ret)</span>
                  <p className="text-xl font-bold text-gray-800 mt-1">₹{teamTotals.monthlyCTC.toLocaleString('en-IN')}</p>
                </div>
                <div className="bg-white rounded-xl border border-gray-100 p-4 shadow-sm">
                  <span className="text-[10px] text-gray-400 font-bold uppercase">Hours Logged (Accrued)</span>
                  <p className="text-xl font-bold text-gray-800 mt-1">{teamTotals.loggedHrs}h</p>
                </div>
                <div className="bg-white rounded-xl border border-gray-100 p-4 shadow-sm">
                  <span className="text-[10px] text-gray-400 font-bold uppercase">Total Accrued Cost</span>
                  <p className="text-xl font-bold text-purple-700 mt-1">₹{teamTotals.accruedCost.toLocaleString('en-IN')}</p>
                </div>
              </div>

              {/* Spreadsheet-style Data Grid */}
              <div className="bg-white rounded-xl border border-gray-100 overflow-hidden shadow-sm">
                <div className="overflow-x-auto">
                  <table className="w-full text-xs">
                    <thead>
                      <tr className="bg-gray-50 border-b border-gray-100 text-gray-400 uppercase text-[10px] font-bold">
                        <th className="text-left px-4 py-3">Employee ID / Role</th>
                        <th className="text-left px-4 py-3">Employee Name</th>
                        <th className="text-left px-4 py-3">Type</th>
                        <th className="text-left px-4 py-3">Department</th>
                        <th className="text-right px-4 py-3">Monthly CTC</th>
                        <th className="text-right px-4 py-3">Daily Rate</th>
                        <th className="text-right px-4 py-3">Hourly Rate</th>
                        <th className="text-center px-4 py-3">Logged Hours</th>
                        <th className="text-right px-4 py-3">Accrued Cost</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-50">
                      {filteredUsers.map(u => {
                        const mCtc = (u as any).monthlyCTC ?? 0;
                        const daily = (u as any).dailyCost ?? 0;
                        const hourly = (u as any).hourlyRate ?? 0;
                        const hrs = u.hoursLogged;
                        const total = hrs * hourly;

                        return (
                          <tr key={u.userId} className="hover:bg-purple-50/20 transition-colors">
                            <td className="px-4 py-3 font-semibold text-gray-700">{u.employeeId || 'N/A'}</td>
                            <td className="px-4 py-3 font-medium text-gray-900">{u.name}</td>
                            <td className="px-4 py-3">
                              <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                                u.type === 'FTE' ? 'bg-blue-100 text-blue-700' :
                                u.type === 'Retainer' ? 'bg-purple-100 text-purple-700' :
                                'bg-amber-100 text-amber-700'
                              }`}>
                                {u.type || 'FTE'}
                              </span>
                            </td>
                            <td className="px-4 py-3 text-gray-500">{u.dept || 'Auto'}</td>
                            <td className="px-4 py-3 text-right font-mono text-gray-600">{mCtc > 0 ? `₹${mCtc.toLocaleString('en-IN')}` : '—'}</td>
                            <td className="px-4 py-3 text-right font-mono text-gray-600">{daily > 0 ? `₹${daily.toLocaleString('en-IN')}` : '—'}</td>
                            <td className="px-4 py-3 text-right font-mono text-gray-600">₹{hourly.toLocaleString('en-IN')}</td>
                            <td className="px-4 py-3 text-center font-bold text-gray-700">{hrs}h</td>
                            <td className="px-4 py-3 text-right font-mono font-bold text-purple-700">₹{Math.round(total).toLocaleString('en-IN')}</td>
                          </tr>
                        );
                      })}
                      {filteredUsers.length === 0 && (
                        <tr>
                          <td colSpan={9} className="px-4 py-8 text-center text-gray-400">No team members match the search and filter selections.</td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* FTE vs SOW Split Insights */}
              <div className="bg-gray-50 p-4 rounded-xl border border-gray-200/60 flex items-center justify-between text-xs text-gray-600">
                <span><strong>FTE / Retainer Resource Rule:</strong> Standard Hourly Cost is computed as Monthly CTC / (22 days * 8 hours) = 176 working hours.</span>
                <span><strong>SOW Contractor Rule:</strong> Daily billing rate is computed as Hourly Cost * 8.</span>
              </div>
            </div>
          )}

          {/* B. SUB-TAB: TOOL COST (Licenses lists and simulation) */}
          {activeCostSubTab === 'tool' && (
            <div className="space-y-6 animate-fade-in">
              <div className="flex items-center justify-between bg-white p-4 rounded-xl border border-gray-100 shadow-sm">
                <div>
                  <h3 className="font-bold text-sm text-gray-800">Operational Software & Design Tool Licenses</h3>
                  <p className="text-xs text-gray-400">License allocations for content creators (Adobe CC, Articulate 360, etc.)</p>
                </div>
                <button
                  onClick={() => setShowAddToolModal(true)}
                  className="bg-purple-600 text-white text-xs font-bold px-3 py-2 rounded-lg hover:bg-purple-700 transition flex items-center gap-1.5"
                >
                  <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M12 4v16m8-8H4"/></svg>
                  Simulate License Addition
                </button>
              </div>

              {/* Tool Cost Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="bg-white rounded-xl border border-gray-100 p-5 shadow-sm">
                  <span className="text-[10px] text-gray-400 font-bold uppercase">Total Monthly Tool Cost</span>
                  <p className="text-2xl font-black text-gray-800 mt-1.5">₹{totalToolCostMonthly.toLocaleString('en-IN')}</p>
                </div>
                <div className="bg-white rounded-xl border border-gray-100 p-5 shadow-sm">
                  <span className="text-[10px] text-gray-400 font-bold uppercase">Total Licenses Allocated</span>
                  <p className="text-2xl font-black text-gray-800 mt-1.5">
                    {toolsList.reduce((sum, t) => sum + t.licenses, 0)}
                  </p>
                </div>
                <div className="bg-white rounded-xl border border-gray-100 p-5 shadow-sm">
                  <span className="text-[10px] text-gray-400 font-bold uppercase">Annual Moduleion Cost</span>
                  <p className="text-2xl font-black text-purple-700 mt-1.5">₹{totalToolAnnualCost.toLocaleString('en-IN')}</p>
                </div>
              </div>

              {/* Tool Cost List Table */}
              <div className="bg-white rounded-xl border border-gray-100 overflow-hidden shadow-sm">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="bg-gray-50 border-b border-gray-100 text-gray-400 uppercase text-[10px] font-bold">
                      <th className="text-left px-4 py-3">Tool Name</th>
                      <th className="text-center px-4 py-3">License Count</th>
                      <th className="text-right px-4 py-3">Cost per License/Month</th>
                      <th className="text-right px-4 py-3">Total Monthly Cost</th>
                      <th className="text-right px-4 py-3">Total Annual Cost</th>
                      <th className="text-left px-4 py-3">Remarks / Usage</th>
                      <th className="text-center px-4 py-3">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-50">
                    {toolsList.map((t, idx) => {
                      const monthly = t.licenses * t.costPerMonth;
                      const annual = monthly * 12;

                      return (
                        <tr key={idx} className="hover:bg-purple-50/20 transition-colors">
                          <td className="px-4 py-3 font-bold text-gray-900">{t.name}</td>
                          <td className="px-4 py-3 text-center font-semibold text-gray-700">{t.licenses}</td>
                          <td className="px-4 py-3 text-right font-mono text-gray-600">₹{t.costPerMonth.toLocaleString('en-IN')}</td>
                          <td className="px-4 py-3 text-right font-mono font-bold text-gray-800">₹{monthly.toLocaleString('en-IN')}</td>
                          <td className="px-4 py-3 text-right font-mono font-bold text-purple-700">₹{annual.toLocaleString('en-IN')}</td>
                          <td className="px-4 py-3 text-gray-500">{t.remarks}</td>
                          <td className="px-4 py-3 text-center">
                            <button
                              onClick={() => handleRemoveTool(idx)}
                              className="text-rose-500 hover:text-rose-700 font-bold text-[10px] uppercase"
                            >
                              Delete
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {/* SIMULATION LICENSE MODAL DIALOG */}
              {showAddToolModal && (
                <div className="fixed inset-0 bg-gray-900/60 backdrop-blur-sm flex items-center justify-center z-50 animate-fade-in">
                  <div className="bg-white rounded-xl shadow-xl border border-gray-100 max-w-sm w-full p-5 space-y-4">
                    <div className="flex items-center justify-between border-b border-gray-100 pb-2.5">
                      <h3 className="font-bold text-sm text-gray-800">Simulate Software Addition</h3>
                      <button onClick={() => setShowAddToolModal(false)} className="text-gray-400 hover:text-gray-600 font-bold text-base">&times;</button>
                    </div>
                    
                    <form onSubmit={handleAddTool} className="space-y-3.5 text-xs">
                      <div>
                        <label className="block text-gray-500 font-medium mb-1">Software Name</label>
                        <input
                          type="text"
                          required
                          placeholder="e.g. Canva Pro, Figma, Zoom"
                          value={newToolName}
                          onChange={e => setNewToolName(e.target.value)}
                          className="w-full px-3 py-2 border border-gray-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-purple-500"
                        />
                      </div>

                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <label className="block text-gray-500 font-medium mb-1">Licenses</label>
                          <input
                            type="number"
                            min={1}
                            required
                            value={newToolLicenses}
                            onChange={e => setNewToolLicenses(parseInt(e.target.value) || 1)}
                            className="w-full px-3 py-2 border border-gray-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-purple-500"
                          />
                        </div>
                        <div>
                          <label className="block text-gray-500 font-medium mb-1">Cost / License / Mo</label>
                          <input
                            type="number"
                            min={0}
                            required
                            value={newToolCost}
                            onChange={e => setNewToolCost(parseInt(e.target.value) || 0)}
                            className="w-full px-3 py-2 border border-gray-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-purple-500"
                          />
                        </div>
                      </div>

                      <div>
                        <label className="block text-gray-500 font-medium mb-1">Remarks / Team Use</label>
                        <textarea
                          placeholder="e.g. Marketing team design work"
                          value={newToolRemarks}
                          onChange={e => setNewToolRemarks(e.target.value)}
                          className="w-full px-3 py-1.5 border border-gray-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-purple-500 h-16"
                        />
                      </div>

                      <div className="flex gap-2 justify-end pt-2 border-t border-gray-100">
                        <button
                          type="button"
                          onClick={() => setShowAddToolModal(false)}
                          className="px-3 py-2 border border-gray-200 rounded-lg hover:bg-gray-50 font-semibold"
                        >
                          Cancel
                        </button>
                        <button
                          type="submit"
                          className="px-3 py-2 bg-purple-600 text-white rounded-lg hover:bg-purple-700 font-bold"
                        >
                          Add License
                        </button>
                      </div>
                    </form>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* C. SUB-TAB: VENDOR COST (Module tracking and disbursements) */}
          {activeCostSubTab === 'vendor' && (
            <div className="space-y-6 animate-fade-in">
              <div className="bg-white p-4 rounded-xl border border-gray-100 shadow-sm">
                <h3 className="font-bold text-sm text-gray-800">Vendor Cost Allocations & Liabilities</h3>
                <p className="text-xs text-gray-400">Payment disbursements and outstanding balances for external graphic design and media sub-contractors.</p>
              </div>

              {/* Vendor totals */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="bg-white rounded-xl border border-gray-100 p-5 shadow-sm">
                  <span className="text-[10px] text-gray-400 font-bold uppercase">Total Vendor Budget Allocations</span>
                  <p className="text-2xl font-black text-gray-800 mt-1.5">₹{vendorTotals.totalAlloc.toLocaleString('en-IN')}</p>
                </div>
                <div className="bg-white rounded-xl border border-gray-100 p-5 shadow-sm">
                  <span className="text-[10px] text-gray-400 font-bold uppercase">Total Vendor Amount Paid</span>
                  <p className="text-2xl font-black text-emerald-600 mt-1.5">₹{vendorTotals.totalPaid.toLocaleString('en-IN')}</p>
                </div>
                <div className="bg-white rounded-xl border border-gray-100 p-5 shadow-sm">
                  <span className="text-[10px] text-gray-400 font-bold uppercase">Outstanding Vendor liabilities</span>
                  <p className="text-2xl font-black text-rose-500 mt-1.5">₹{vendorTotals.totalBalance.toLocaleString('en-IN')}</p>
                </div>
              </div>

              {/* Vendor Disbursement Grid */}
              <div className="bg-white rounded-xl border border-gray-100 overflow-hidden shadow-sm">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="bg-gray-50 border-b border-gray-100 text-gray-400 uppercase text-[10px] font-bold">
                      <th className="text-left px-4 py-3">Module ID</th>
                      <th className="text-left px-4 py-3">Module Title</th>
                      <th className="text-left px-4 py-3">Client</th>
                      <th className="text-left px-4 py-3">Sub-Contractor Vendor</th>
                      <th className="text-right px-4 py-3">Allocated Amount</th>
                      <th className="text-right px-4 py-3">Paid Amount</th>
                      <th className="text-right px-4 py-3">Outstanding Balance</th>
                      <th className="text-center px-4 py-3">Payment Status</th>
                      <th className="text-center px-4 py-3">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-50">
                    {vendorList.map(v => (
                      <tr key={v.moduleId} className="hover:bg-purple-50/20 transition-colors">
                        <td className="px-4 py-3 font-semibold text-gray-600">{v.moduleId}</td>
                        <td className="px-4 py-3 font-bold text-gray-900">{v.moduleName}</td>
                        <td className="px-4 py-3 text-gray-500">{v.client}</td>
                        <td className="px-4 py-3 text-gray-700">{v.vendorName}</td>
                        <td className="px-4 py-3 text-right font-mono font-semibold text-gray-800">₹{v.amount.toLocaleString('en-IN')}</td>
                        <td className="px-4 py-3 text-right font-mono text-emerald-600">₹{v.paid.toLocaleString('en-IN')}</td>
                        <td className="px-4 py-3 text-right font-mono font-bold text-rose-500">₹{(v.amount - v.paid).toLocaleString('en-IN')}</td>
                        <td className="px-4 py-3 text-center">
                          <span className={`px-2 py-0.5 rounded text-[10px] font-bold border ${
                            v.status === 'Paid' ? 'bg-emerald-50 text-emerald-700 border-emerald-100' :
                            v.status === 'Partially Paid' ? 'bg-amber-50 text-amber-700 border-amber-100' :
                            'bg-rose-50 text-rose-700 border-rose-100'
                          }`}>
                            {v.status}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-center">
                          {v.amount - v.paid > 0 ? (
                            <button
                              onClick={() => handleOpenVendorPayment(v)}
                              className="bg-purple-50 text-purple-700 border border-purple-200 hover:bg-purple-100 text-[10px] font-bold px-2.5 py-1 rounded"
                            >
                              Record Payment
                            </button>
                          ) : (
                            <span className="text-[10px] text-gray-400">Settled</span>
                          )}
                        </td>
                      </tr>
                    ))}
                    {vendorList.length === 0 && (
                      <tr>
                        <td colSpan={9} className="px-4 py-8 text-center text-gray-400">No active vendor cost allocations found in current modules database.</td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>

              {/* RECORD VENDOR PAYMENT DIALOG */}
              {selectedVendorPayment && (
                <div className="fixed inset-0 bg-gray-900/60 backdrop-blur-sm flex items-center justify-center z-50 animate-fade-in">
                  <div className="bg-white rounded-xl shadow-xl border border-gray-100 max-w-sm w-full p-5 space-y-4">
                    <div className="flex items-center justify-between border-b border-gray-100 pb-2.5">
                      <h3 className="font-bold text-sm text-gray-800">Record Vendor Payment</h3>
                      <button onClick={() => setSelectedVendorPayment(null)} className="text-gray-400 hover:text-gray-600 font-bold text-base">&times;</button>
                    </div>

                    <form onSubmit={handleSubmitPayment} className="space-y-4 text-xs">
                      <div>
                        <p className="text-gray-400 font-medium">Module</p>
                        <p className="font-bold text-gray-700 mt-0.5">{selectedVendorPayment.moduleId}: {selectedVendorPayment.moduleName}</p>
                      </div>
                      
                      <div className="grid grid-cols-2 gap-3 text-gray-500">
                        <div>
                          <span>Allocated Amount:</span>
                          <span className="block font-bold text-gray-700 mt-0.5">₹{selectedVendorPayment.amount.toLocaleString('en-IN')}</span>
                        </div>
                        <div>
                          <span>Already Paid:</span>
                          <span className="block font-bold text-emerald-600 mt-0.5">₹{selectedVendorPayment.paid.toLocaleString('en-IN')}</span>
                        </div>
                      </div>

                      <div>
                        <label className="block text-gray-500 font-medium mb-1">Disbursement Payment Amount (₹)</label>
                        <input
                          type="number"
                          min={1}
                          max={selectedVendorPayment.amount - selectedVendorPayment.paid}
                          required
                          value={paymentAmountInput}
                          onChange={e => setPaymentAmountInput(e.target.value)}
                          className="w-full px-3 py-2 border border-gray-200 rounded-lg font-mono focus:outline-none focus:ring-1 focus:ring-purple-500"
                        />
                        <span className="text-[10px] text-gray-400 mt-1 block">Maximum remaining liability: ₹{(selectedVendorPayment.amount - selectedVendorPayment.paid).toLocaleString('en-IN')}</span>
                      </div>

                      <div className="flex gap-2 justify-end pt-2 border-t border-gray-100">
                        <button
                          type="button"
                          onClick={() => setSelectedVendorPayment(null)}
                          className="px-3 py-2 border border-gray-200 rounded-lg hover:bg-gray-50 font-semibold"
                        >
                          Cancel
                        </button>
                        <button
                          type="submit"
                          className="px-3 py-2 bg-emerald-600 text-white rounded-lg hover:bg-emerald-700 font-bold"
                        >
                          Apply Payment
                        </button>
                      </div>
                    </form>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* ------------------------------------------------------------- */}
      {/* 3. TRACKER CATEGORY TAB VIEW */}
      {/* ------------------------------------------------------------- */}
      {activeTab === 'tracker' && (
        <div className="space-y-6">
          
          {/* A. MODULE TRACKER SUB-TAB VIEW */}
          {activeTrackerSubTab === 'module' && (
            <div className="space-y-6 animate-fade-in">
              
              {/* Tracker filters */}
              <div className="bg-white p-4 rounded-xl border border-gray-100 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div className="flex flex-wrap items-center gap-3">
                  <input
                    type="text"
                    placeholder="Search Modules ID, title, or client..."
                    value={moduleSearch}
                    onChange={e => setModuleSearch(e.target.value)}
                    className="px-3 py-1.5 text-xs border border-gray-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-purple-500 w-56"
                  />

                  {/* Client Filter */}
                  <select
                    value={moduleClientFilter}
                    onChange={e => setModuleClientFilter(e.target.value)}
                    className="px-2.5 py-1.5 text-xs border border-gray-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-purple-500 bg-white"
                  >
                    <option value="All">All Clients</option>
                    {clientsList.map(c => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>

                  {/* Status Filter */}
                  <select
                    value={moduleStatusFilter}
                    onChange={e => setModuleStatusFilter(e.target.value)}
                    className="px-2.5 py-1.5 text-xs border border-gray-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-purple-500 bg-white"
                  >
                    <option value="All">All Status</option>
                    <option value="Active">Active / In Progress</option>
                    <option value="Closed">Closed / Completed</option>
                    <option value="On Hold">On Hold</option>
                  </select>
                </div>

                <div className="text-[10px] text-gray-400">
                  Grid aggregates: <strong>{filteredModulesForTracker.length}</strong> items
                </div>
              </div>

              {/* Aggregation summary cards */}
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
                <div className="bg-white rounded-xl border border-gray-100 p-4 shadow-sm">
                  <span className="text-[10px] text-gray-400 font-bold uppercase">Filtered Module Revenue</span>
                  <p className="text-xl font-bold text-gray-800 mt-1">₹{trackerTotals.rev.toLocaleString('en-IN')}</p>
                </div>
                <div className="bg-white rounded-xl border border-gray-100 p-4 shadow-sm">
                  <span className="text-[10px] text-gray-400 font-bold uppercase">Filtered Total Costs</span>
                  <p className="text-xl font-bold text-gray-800 mt-1">₹{trackerTotals.totalCost.toLocaleString('en-IN')}</p>
                </div>
                <div className="bg-white rounded-xl border border-gray-100 p-4 shadow-sm">
                  <span className="text-[10px] text-gray-400 font-bold uppercase">Operating Profitability</span>
                  <p className={`text-xl font-bold mt-1 ${trackerTotals.profit >= 0 ? 'text-emerald-600' : 'text-rose-500'}`}>
                    ₹{trackerTotals.profit.toLocaleString('en-IN')}
                  </p>
                </div>
                <div className="bg-white rounded-xl border border-gray-100 p-4 shadow-sm">
                  <span className="text-[10px] text-gray-400 font-bold uppercase">Filtered Gross Margin %</span>
                  <p className={`text-xl font-bold mt-1 ${trackerTotals.margin >= 30 ? 'text-emerald-600' : trackerTotals.margin >= 10 ? 'text-amber-500' : 'text-rose-500'}`}>
                    {trackerTotals.margin}%
                  </p>
                </div>
              </div>

              {/* Data Grid table */}
              <div className="bg-white rounded-xl border border-gray-100 overflow-hidden shadow-sm">
                <div className="overflow-x-auto">
                  <table className="w-full text-xs">
                    <thead>
                      <tr className="bg-gray-50 border-b border-gray-100 text-gray-400 uppercase text-[10px] font-bold">
                        <th className="text-left px-4 py-3">Module ID</th>
                        <th className="text-left px-4 py-3">Client</th>
                        <th className="text-left px-4 py-3">Module Title</th>
                        <th className="text-center px-3 py-3">Status</th>
                        <th className="text-center px-3 py-3">Planned Hrs</th>
                        <th className="text-center px-3 py-3">Actual Hrs</th>
                        <th className="text-center px-3 py-3">Efficiency</th>
                        <th className="text-right px-4 py-3">Revenue (₹)</th>
                        <th className="text-right px-4 py-3">Team Cost (₹)</th>
                        <th className="text-right px-4 py-3">Vendor (₹)</th>
                        <th className="text-right px-4 py-3">Total Cost (₹)</th>
                        <th className="text-right px-4 py-3">Profitability (₹)</th>
                        <th className="text-center px-4 py-3">Module Margin</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-50">
                      {filteredModulesForTracker.map(p => {
                        const planned = p.plannedHours;
                        const actual = p.loggedHours;
                        const eff = planned > 0 ? Math.round((actual / planned) * 100) : 0;
                        
                        const rev = p.revenue ?? 0;
                        const resCost = (p as any).resourceCost ?? 0;
                        const venCost = (p as any).vendorCosts ?? 0;
                        const toolCost = (p as any).toolCosts ?? 0;
                        const totalCost = resCost + venCost + toolCost;
                        const profit = rev - totalCost;
                        const margin = rev > 0 ? Math.round((profit / rev) * 100) : 0;
                        
                        const isOverrun = actual > planned;

                        return (
                          <tr key={p.id} className="hover:bg-purple-50/20 transition-colors">
                            <td className="px-4 py-3 font-semibold text-gray-700">{p.id}</td>
                            <td className="px-4 py-3 font-medium text-gray-500">{p.client}</td>
                            <td className="px-4 py-3 font-bold text-gray-900">{p.name}</td>
                            <td className="px-3 py-3 text-center">
                              <span className={`px-2 py-0.5 rounded-full text-[9px] font-bold border ${STATUS_COLOR[p.status] ?? 'bg-gray-100 text-gray-700'}`}>
                                {p.status}
                              </span>
                            </td>
                            <td className="px-3 py-3 text-center font-mono">{planned}h</td>
                            <td className="px-3 py-3 text-center font-mono">
                              <span className={isOverrun ? 'text-rose-500 font-semibold' : 'text-gray-700'}>
                                {actual}h
                              </span>
                            </td>
                            <td className="px-3 py-3 text-center">
                              <span className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                                eff > 100 ? 'bg-rose-100 text-rose-700' :
                                eff >= 80 ? 'bg-amber-100 text-amber-700' :
                                'bg-emerald-100 text-emerald-700'
                              }`}>
                                {eff}%
                              </span>
                            </td>
                            <td className="px-4 py-3 text-right font-mono font-semibold text-gray-800">₹{rev.toLocaleString('en-IN')}</td>
                            <td className="px-4 py-3 text-right font-mono text-gray-600">₹{Math.round(resCost).toLocaleString('en-IN')}</td>
                            <td className="px-4 py-3 text-right font-mono text-gray-600">₹{Math.round(venCost).toLocaleString('en-IN')}</td>
                            <td className="px-4 py-3 text-right font-mono text-gray-800">₹{Math.round(totalCost).toLocaleString('en-IN')}</td>
                            <td className="px-4 py-3 text-right font-mono font-bold">
                              <span className={profit >= 0 ? 'text-emerald-600' : 'text-rose-500'}>
                                ₹{Math.round(profit).toLocaleString('en-IN')}
                              </span>
                            </td>
                            <td className="px-4 py-3 text-center">
                              <div className="flex items-center justify-center gap-1.5">
                                <span className={`text-[10px] font-bold ${
                                  margin >= 30 ? 'text-emerald-600' :
                                  margin >= 10 ? 'text-amber-500' :
                                  'text-rose-500'
                                }`}>
                                  {margin}%
                                </span>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                      {filteredModulesForTracker.length === 0 && (
                        <tr>
                          <td colSpan={13} className="px-4 py-8 text-center text-gray-400">No module records found in trackers matching active filters.</td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* OVERRUN ALERTS & ACTIONABLE WORKSPACE WARNINGS */}
              <div className="bg-rose-50 rounded-xl border border-rose-100 p-5 space-y-3">
                <h4 className="text-xs font-bold text-rose-950 uppercase tracking-wider flex items-center gap-1.5">
                  <svg className="w-4 h-4 text-rose-600" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"/></svg>
                  Operational Overrun Risk Warnings
                </h4>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs text-rose-800">
                  {modules.filter(p => p.loggedHours > p.plannedHours).map(p => (
                    <div key={p.id} className="flex items-start gap-1.5 bg-white p-2.5 rounded-lg border border-rose-100/60 shadow-sm">
                      <span className="bg-rose-100 text-rose-700 font-bold px-1.5 py-0.5 rounded text-[9px] mt-0.5">HOURS OVERRUN</span>
                      <p>Module <strong>{p.id}</strong> has logged <strong>{p.loggedHours}h</strong> exceeding planned estimate of <strong>{p.plannedHours}h</strong> (+{Math.round((p.loggedHours/p.plannedHours)*100)-100}% variance).</p>
                    </div>
                  ))}
                  {modules.filter(p => ((p as any).resourceCost + (p as any).vendorCosts) > (p.revenue ?? 0)).map(p => (
                    <div key={p.id} className="flex items-start gap-1.5 bg-white p-2.5 rounded-lg border border-rose-100/60 shadow-sm">
                      <span className="bg-rose-100 text-rose-700 font-bold px-1.5 py-0.5 rounded text-[9px] mt-0.5">MARGIN DEFICIT</span>
                      <p>Module <strong>{p.id}</strong> direct costs (₹{Math.round((p as any).resourceCost + (p as any).vendorCosts).toLocaleString('en-IN')}) exceed total module revenue (₹{(p.revenue ?? 0).toLocaleString('en-IN')}).</p>
                    </div>
                  ))}
                  {modules.filter(p => p.loggedHours > p.plannedHours).length === 0 && modules.filter(p => ((p as any).resourceCost + (p as any).vendorCosts) > (p.revenue ?? 0)).length === 0 && (
                    <p className="text-gray-400 italic col-span-2">No active overrun warnings or deficit flags across current modules.</p>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* B. CLIENT TRACKER SUB-TAB VIEW */}
          {activeTrackerSubTab === 'client' && (
            <div className="space-y-6 animate-fade-in">
              <div className="bg-white p-4 rounded-xl border border-gray-100 shadow-sm">
                <h3 className="font-bold text-sm text-gray-800">Client Revenue vs Cost Accountings</h3>
                <p className="text-xs text-gray-400">Aggregated client metrics covering gross contract revenue, operational team expenditure, and final gross profit margins.</p>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                {/* Client table summary */}
                <div className="bg-white rounded-xl border border-gray-100 overflow-hidden shadow-sm lg:col-span-2">
                  <table className="w-full text-xs">
                    <thead>
                      <tr className="bg-gray-50 border-b border-gray-100 text-gray-400 uppercase text-[10px] font-bold">
                        <th className="text-left px-4 py-3">Client Name</th>
                        <th className="text-center px-4 py-3">Delivered</th>
                        <th className="text-center px-4 py-3">Ongoing</th>
                        <th className="text-right px-4 py-3">Revenue (₹)</th>
                        <th className="text-right px-4 py-3">Team Cost (₹)</th>
                        <th className="text-right px-4 py-3">Vendor Costs (₹)</th>
                        <th className="text-right px-4 py-3">Gross Profit (₹)</th>
                        <th className="text-center px-4 py-3">Gross Margin</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-50">
                      {clientAggregatedData.map(c => (
                        <tr key={c.name} className="hover:bg-purple-50/20 transition-colors">
                          <td className="px-4 py-3 font-bold text-gray-900">{c.name}</td>
                          <td className="px-4 py-3 text-center font-bold text-emerald-600">{c.delivered}</td>
                          <td className="px-4 py-3 text-center font-bold text-sky-600">{c.ongoing}</td>
                          <td className="px-4 py-3 text-right font-mono font-bold">₹{c.revenue.toLocaleString('en-IN')}</td>
                          <td className="px-4 py-3 text-right font-mono text-gray-600">₹{Math.round(c.resourceCost).toLocaleString('en-IN')}</td>
                          <td className="px-4 py-3 text-right font-mono text-gray-600">₹{Math.round(c.vendorCosts).toLocaleString('en-IN')}</td>
                          <td className="px-4 py-3 text-right font-mono font-bold text-emerald-700">₹{Math.round(c.profit).toLocaleString('en-IN')}</td>
                          <td className="px-4 py-3 text-center">
                            <span className={`px-2 py-0.5 rounded font-bold text-[10px] ${
                              c.marginPct >= 30 ? 'bg-emerald-100 text-emerald-700' :
                              c.marginPct >= 10 ? 'bg-amber-100 text-amber-700' :
                              'bg-rose-100 text-rose-700'
                            }`}>
                              {c.marginPct}%
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {/* Profitability Donut/Horizontal chart */}
                <div className="bg-white rounded-xl border border-gray-100 p-5 shadow-sm">
                  <h4 className="font-bold text-sm text-gray-700 mb-4">Client Profit Margin % Comparison</h4>
                  <ResponsiveContainer width="100%" height={200}>
                    <BarChart data={clientAggregatedData} layout="vertical">
                      <CartesianGrid strokeDasharray="3 3" stroke="#f8fafc" />
                      <XAxis type="number" domain={[0, 100]} tick={{ fontSize: 10, fill: '#64748b' }} />
                      <YAxis dataKey="name" type="category" tick={{ fontSize: 10, fill: '#64748b' }} width={80} />
                      <Tooltip formatter={(v: number) => `${v}%`} />
                      <Bar dataKey="marginPct" fill="#743f95" radius={[0, 4, 4, 0]} name="Margin %" />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>

              {/* Client Performance Insights */}
              <div className="bg-purple-50/50 rounded-xl border border-purple-100/60 p-5">
                <h4 className="text-xs font-bold text-purple-950 uppercase tracking-wider mb-2.5">Portfolio Concentration & Client Analysis</h4>
                <ul className="space-y-2 text-xs text-gray-700">
                  <li className="flex items-start gap-1.5">
                    <span className="text-purple-700 font-bold mt-0.5">&bull;</span>
                    <span><strong>Mars Snacking:</strong> High profitability partner. Large modules lead to strong margin yields because of skilled in-house ID assignments.</span>
                  </li>
                  <li className="flex items-start gap-1.5">
                    <span className="text-purple-700 font-bold mt-0.5">&bull;</span>
                    <span><strong>Reliance:</strong> Revenue leader. Represents a high-volume client but utilizes a higher percentage of SOW contractor hours and vendor outsourcing, resulting in slightly lower profit margin ratios.</span>
                  </li>
                  <li className="flex items-start gap-1.5">
                    <span className="text-purple-700 font-bold mt-0.5">&bull;</span>
                    <span><strong>TVS:</strong> Stable performance. Module timelines are tightly met, leading to negligible cost overrun margins.</span>
                  </li>
                </ul>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default ContentLeadAnalytics;
