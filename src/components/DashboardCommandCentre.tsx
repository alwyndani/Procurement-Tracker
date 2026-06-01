import React from "react";
import { 
  BarChart3, CheckCircle2, Clock, Layers, Activity, Filter, Search,
  TrendingUp, Briefcase, Calendar, BadgeCheck, Wallet, Percent, ChevronRight
} from "lucide-react";
import { KeraDataStore } from "../dataStore";
import { KeraProcurement, KeraERPContract } from "../types";

interface DashboardCommandCentreProps {
  store: KeraDataStore;
  fyFilter: string;
  setFyFilter: (fy: string) => void;
  quarterFilter: "All" | "Q1" | "Q2" | "Q3" | "Q4";
  setQuarterFilter: (q: "All" | "Q1" | "Q2" | "Q3" | "Q4") => void;
  componentFilter: string;
  setComponentFilter: (comp: string) => void;
  categoryFilter: string;
  setCategoryFilter: (cat: string) => void;
  statusFilter: string;
  setStatusFilter: (stat: string) => void;
  searchTerm: string;
  setSearchTerm: (term: string) => void;
  onNavigateToTab: (tab: "home" | "procurement_tracker" | "contract_tracker" | "reports") => void;
  triggerToast: (msg: string) => void;
  onSelectProcurementId?: (id: string) => void;
  onSelectContractId?: (id: string) => void;
}

export default function DashboardCommandCentre({
  store,
  fyFilter,
  setFyFilter,
  quarterFilter,
  setQuarterFilter,
  componentFilter,
  setComponentFilter,
  categoryFilter,
  setCategoryFilter,
  statusFilter,
  setStatusFilter,
  searchTerm,
  setSearchTerm,
  onNavigateToTab,
  triggerToast,
  onSelectProcurementId,
  onSelectContractId
}: DashboardCommandCentreProps) {
  
  const [dashboardTab, setDashboardTab] = React.useState<"overview" | "completed">("overview");
  const [milestonesSubTab, setMilestonesSubTab] = React.useState<"approaching" | "delayed">("approaching");
  
  const todayStr = "2026-05-27";
  const today = new Date(todayStr);

  // Helper check for FY
  const checkFYAndQuarter = (dateStr?: string): boolean => {
    if (!dateStr) return true;
    const date = new Date(dateStr);
    const year = date.getFullYear();
    const month = date.getMonth(); // 0-11
    
    let itemFY = "FY 2025-26";
    if (year === 2024 && month >= 3 || year === 2025 && month < 3) {
      itemFY = "FY 2024-25";
    } else if (year === 2025 && month >= 3 || year === 2026 && month < 3) {
      itemFY = "FY 2025-26";
    } else if (year === 2026 && month >= 3 || year === 2027 && month < 3) {
      itemFY = "FY 2026-27";
    } else if (year === 2027 && month >= 3 || year === 2028 && month < 3) {
      itemFY = "FY 2027-28";
    }

    if (fyFilter && fyFilter !== itemFY) return false;

    // Quarter match
    if (quarterFilter !== "All") {
      let q = "Q1";
      if (month >= 3 && month <= 5) q = "Q1";       // Apr-Jun
      else if (month >= 6 && month <= 8) q = "Q2";  // Jul-Sep
      else if (month >= 9 && month <= 11) q = "Q3"; // Oct-Dec
      else if (month >= 0 && month <= 2) q = "Q4";  // Jan-Mar
      if (quarterFilter !== q) return false;
    }
    return true;
  };

  // Helper search
  const checkSearch = (pName: string, ref?: string, cCode?: string, vendor?: string): boolean => {
    if (!searchTerm) return true;
    const lower = searchTerm.toLowerCase();
    return (
      pName.toLowerCase().includes(lower) ||
      (ref ? ref.toLowerCase().includes(lower) : false) ||
      (cCode ? cCode.toLowerCase().includes(lower) : false) ||
      (vendor ? vendor.toLowerCase().includes(lower) : false)
    );
  };

  // 1. FILTERED LISTS
  const filteredProcures = store.procurements.filter(p => {
    if (componentFilter !== "All" && p.sector !== componentFilter && p.component !== componentFilter) return false;
    if (categoryFilter !== "All" && p.categoryOfProcurement !== categoryFilter) return false;
    if (statusFilter !== "All") {
      const mappedStatus = p.status === "Under Evaluation (Technical)" ? "Technical Evaluation" : 
                           p.status === "Under Evaluation (Financial)" ? "Financial Evaluation" : p.status;
      if (statusFilter !== mappedStatus && statusFilter !== p.status) return false;
    }
    if (!checkFYAndQuarter(p.planningDate || p.floatingDate)) return false;
    if (!checkSearch(p.name, p.refNumber, "", p.contractorName)) return false;
    return true;
  });

  const filteredContracts = store.erpContracts.filter(c => {
    if (componentFilter !== "All" && c.component !== componentFilter) return false;
    if (categoryFilter !== "All" && c.categoryOfProcurement !== categoryFilter) return false;
    if (statusFilter !== "All") {
      if (statusFilter === "Completed" && c.status !== "Completed") return false;
      if (statusFilter === "Awarded" && c.status !== "Active" && c.status !== "LOA Issued") return false;
    }
    if (!checkFYAndQuarter(c.agreementDate || c.startDate)) return false;
    if (!checkSearch(c.packageName || "", c.tenderRefNumber, c.contractNumber, c.contractorName)) return false;
    return true;
  });

  const totalProjectCostCr = store.sectors.reduce((sum, s) => sum + s.allocated, 0);

  // 2. COUNTS AND TOTALS
  const totalProcurementPlannedCr = filteredProcures.reduce((sum, p) => sum + p.amount, 0) / 10000000;
  const totalContractValueCr = filteredContracts.reduce((sum, c) => sum + (c.totalContractAmount || c.contractValue || 0), 0) / 10000000;

  const totalExpenditureCr = filteredContracts.reduce((sum, c) => {
    const paid = c.payments
      .filter(p => p.paymentStatus === "Paid")
      .reduce((s, p) => s + (p.paidAmount || 0), 0);
    return sum + paid;
  }, 0) / 10000000;

  const contractsSignedCount = filteredContracts.length;
  const fundsUtilizationRate = totalProjectCostCr > 0 ? (totalExpenditureCr / totalProjectCostCr) * 100 : 0;

  const tendersLiveCount = filteredProcures.filter(p => p.status === "Tendered").length;
  const techEvalCount = filteredProcures.filter(p => p.status === "Under Evaluation (Technical)").length;
  const finEvalCount = filteredProcures.filter(p => p.status === "Under Evaluation (Financial)").length;
  const notTenderedCount = filteredProcures.filter(p => p.status === "Not Tendered").length;
  const retendersCount = filteredProcures.filter(p => p.status === "To be Retendered").length;
  const cancelledCount = filteredProcures.filter(p => p.status === "Tender Cancelled").length;

  const activeContractsCount = filteredContracts.filter(c => c.status === "Active" || c.status === "Extended" || c.status === "Milestone Pending").length;

  const delayedContracts = filteredContracts.filter(c => {
    const isOverdue = c.endDate ? new Date(c.endDate) < today : false;
    const hasDelayedMilestone = c.milestones.some(m => m.status !== "Completed" && m.status !== "Approved" && new Date(m.plannedDate) < today);
    return isOverdue || hasDelayedMilestone;
  });

  const nearCompletionContracts = filteredContracts.filter(c => {
    if (!c.endDate || c.status === "Completed") return false;
    const diff = (new Date(c.endDate).getTime() - today.getTime()) / (1000 * 3600 * 24);
    return diff >= 0 && diff <= 30;
  });

  const expiringGuarantees = filteredContracts.filter(c => {
    if (!c.guaranteeValidityDate || !c.guaranteeAvailable) return false;
    const diff = (new Date(c.guaranteeValidityDate).getTime() - today.getTime()) / (1000 * 3600 * 24);
    return diff >= 0 && diff <= 60;
  });

  const pendingPaymentsInvoicesCount = filteredContracts.reduce((sum, c) => {
    return sum + c.payments.filter(p => p.paymentStatus === "Invoice Raised" || p.paymentStatus === "Under Processing" || p.paymentStatus === "Overdue").length;
  }, 0);

  const overdueMilestonesCount = filteredContracts.reduce((sum, c) => {
    return sum + c.milestones.filter(m => m.status !== "Completed" && m.status !== "Approved" && new Date(m.plannedDate) < today).length;
  }, 0);

  const categoryCounts: Record<string, number> = { "Works": 0, "Goods": 0, "Consultant Service": 0, "Non-Consultant Service": 0, "Individual Consultant": 0 };
  filteredProcures.forEach(p => {
    const cat = p.categoryOfProcurement || "Goods";
    if (cat in categoryCounts) {
      categoryCounts[cat]++;
    }
  });

  // Table items
  const evaluationMonitorItems = filteredProcures.filter(p => 
    p.status === "Under Evaluation (Technical)" || p.status === "Under Evaluation (Financial)"
  );

  // Financial Snapshots
  const totalInvoicedAmt = filteredContracts.reduce((sum, c) => sum + c.payments.reduce((s, p) => s + p.totalInvoiceAmount, 0), 0);
  const totalPaidAmt = totalExpenditureCr * 10000000;
  const totalPendingPaymentsAmt = filteredContracts.reduce((sum, c) => {
    return sum + c.payments.filter(p => p.paymentStatus !== "Paid").reduce((s, p) => s + p.totalInvoiceAmount, 0);
  }, 0);
  const totalRetentionAmt = filteredContracts.reduce((sum, c) => sum + c.payments.reduce((s, p) => s + (p.retentionAmount || 0), 0), 0);

  const completedContractsList = filteredContracts.filter(c => c.status === "Completed");

  const milestonesApproaching = filteredContracts.flatMap(c => {
    return c.milestones.filter(m => {
      if (m.status === "Completed" || m.status === "Approved") return false;
      const mDate = new Date(m.plannedDate);
      const diffTime = mDate.getTime() - today.getTime();
      const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
      return diffDays >= 0 && diffDays <= 10;
    }).map(m => ({
      contractId: c.id,
      contractNumber: c.contractNumber,
      packageName: c.packageName || "Unnamed Contract",
      contractorName: c.contractorName,
      milestoneName: m.name,
      dueDate: m.plannedDate,
      daysLeft: Math.ceil((new Date(m.plannedDate).getTime() - today.getTime()) / (1000 * 60 * 60 * 24))
    }));
  });

  const milestonesDelayed = filteredContracts.flatMap(c => {
    return c.milestones.filter(m => {
      if (m.status === "Completed" || m.status === "Approved") return false;
      const mDate = new Date(m.plannedDate);
      return mDate < today;
    }).map(m => ({
      contractId: c.id,
      contractNumber: c.contractNumber,
      packageName: c.packageName || "Unnamed Contract",
      contractorName: c.contractorName,
      milestoneName: m.name,
      dueDate: m.plannedDate,
      daysOverdue: Math.ceil((today.getTime() - new Date(m.plannedDate).getTime()) / (1000 * 60 * 60 * 24))
    }));
  });

  return (
    <div className="space-y-6 font-sans">
      
      {/* TOP FILTER PANEL */}
      <div className="sticky top-0 z-20 bg-slate-50/95 backdrop-blur-md border border-slate-200 shadow-xs rounded-xl p-4 flex flex-col lg:flex-row gap-4 justify-between items-center">
        
        <div className="flex flex-wrap items-center gap-3 w-full lg:w-auto">
          <div className="flex items-center gap-1.5 text-slate-500 text-xs font-bold mr-1">
            <Filter className="w-4 h-4 text-primary" />
            <span>GLOBAL FILTERS:</span>
          </div>

          <div className="flex flex-col">
            <label className="text-[9px] text-slate-400 font-extrabold uppercase mb-0.5">Financial Year</label>
            <select
              value={fyFilter}
              onChange={(e) => setFyFilter(e.target.value)}
              className="border border-slate-200 rounded px-2 py-1 text-xs font-semibold bg-white cursor-pointer h-8 text-slate-705 focus:ring-1 focus:ring-primary focus:outline-none"
            >
              <option value="FY 2024-25">FY 2024–25</option>
              <option value="FY 2025-26">FY 2025–26</option>
              <option value="FY 2026-27">FY 2026–27</option>
              <option value="FY 2027-28">FY 2027–28</option>
            </select>
          </div>

          <div className="flex flex-col">
            <label className="text-[9px] text-slate-400 font-extrabold uppercase mb-0.5">Quarter</label>
            <select
              value={quarterFilter}
              onChange={(e) => setQuarterFilter(e.target.value as any)}
              className="border border-slate-200 rounded px-2 py-1 text-xs font-semibold bg-white cursor-pointer h-8 text-slate-705 focus:ring-1 focus:ring-primary focus:outline-none"
            >
              <option value="All">All Quarters</option>
              <option value="Q1">Q1 (Apr–Jun)</option>
              <option value="Q2">Q2 (Jul–Sep)</option>
              <option value="Q3">Q3 (Oct–Dec)</option>
              <option value="Q4">Q4 (Jan–Mar)</option>
            </select>
          </div>

          <div className="flex flex-col">
            <label className="text-[9px] text-slate-400 font-extrabold uppercase mb-0.5">Project Component / Sector</label>
            <select
              value={componentFilter}
              onChange={(e) => setComponentFilter(e.target.value)}
              className="border border-slate-200 rounded px-2 py-1 text-xs font-semibold bg-white cursor-pointer h-8 text-slate-705 focus:ring-1 focus:ring-primary focus:outline-none max-w-[180px]"
            >
              <option value="All">All Components</option>
              <option value="Component 1">Component 1: Agriculture & Water Resource</option>
              <option value="Component 2">Component 2: Climate Resilient Road Networks</option>
              <option value="Component 3">Component 3: Allied Sector & Institutional Capabilities</option>
              <option value="Component 4">Component 4: Contingency Emergency Response (CERC)</option>
            </select>
          </div>

          <div className="flex flex-col">
            <label className="text-[9px] text-slate-400 font-extrabold uppercase mb-0.5">Procurement Type</label>
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="border border-slate-200 rounded px-2 py-1 text-xs font-semibold bg-white cursor-pointer h-8 text-slate-700 focus:ring-1 focus:ring-primary focus:outline-none"
            >
              <option value="All">All Categories</option>
              <option value="Goods">Goods</option>
              <option value="Works">Works</option>
              <option value="Consultant Service">Consultant Service</option>
              <option value="Non-Consultant Service">Non-Consultant Service</option>
              <option value="Individual Consultant">Individual Consultant</option>
            </select>
          </div>

          <div className="flex flex-col">
            <label className="text-[9px] text-slate-400 font-extrabold uppercase mb-0.5">Top Status Filter</label>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="border border-slate-200 rounded px-2 py-1 text-xs font-semibold bg-white cursor-pointer h-8 text-slate-700 focus:ring-1 focus:ring-primary focus:outline-none"
            >
              <option value="All">All Milestones</option>
              <option value="Not Tendered">Planning Phase</option>
              <option value="Tendered">Tenders Live</option>
              <option value="Technical Evaluation">Technical Evaluation Stage</option>
              <option value="Financial Evaluation">Financial Evaluation Stage</option>
              <option value="Awarded">Awarded Agreements</option>
              <option value="Completed">Contracts Completed</option>
            </select>
          </div>
        </div>

        {/* Global Search Interface */}
        <div className="relative w-full lg:w-64">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
          <input
            type="text"
            placeholder="Search by vendor, code, or package..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-9 pr-3 py-1 bg-white border border-slate-200 rounded-lg text-xs leading-none h-8 font-semibold text-slate-700 placeholder-slate-400 focus:ring-1 focus:ring-primary focus:outline-none"
          />
        </div>
      </div>

      {/* EXECUTIVE KPI METRIC TILES */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        
        <div className="bg-white border border-slate-200 p-4 rounded-xl shadow-xs flex items-center justify-between hover:border-slate-300 transition-colors">
          <div className="space-y-1">
            <span className="text-[9px] font-extrabold text-slate-400 uppercase tracking-widest">Planned Outlay</span>
            <h3 className="text-xl font-bold font-mono text-slate-900">₹ {totalProcurementPlannedCr.toFixed(2)} Cr</h3>
            <p className="text-[9px] text-slate-400 flex items-center gap-1">In {filteredProcures.length} planned packages</p>
          </div>
          <div className="bg-primary/10 text-primary p-2.5 rounded-lg">
            <TrendingUp className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white border border-slate-200 p-4 rounded-xl shadow-xs flex items-center justify-between hover:border-slate-300 transition-colors">
          <div className="space-y-1">
            <span className="text-[9px] font-extrabold text-slate-400 uppercase tracking-widest">Agreements Signed</span>
            <h3 className="text-xl font-bold font-mono text-primary">₹ {totalContractValueCr.toFixed(2)} Cr</h3>
            <p className="text-[9px] text-slate-400">Total {contractsSignedCount} active/completed contracts</p>
          </div>
          <div className="bg-blue-550/10 text-primary p-2.5 rounded-lg">
            <Briefcase className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white border border-slate-200 p-4 rounded-xl shadow-xs flex items-center justify-between hover:border-slate-300 transition-colors">
          <div className="space-y-1">
            <span className="text-[9px] font-extrabold text-slate-400 uppercase tracking-widest">Cumulative Outflow</span>
            <h3 className="text-xl font-bold font-mono text-emerald-600">₹ {totalExpenditureCr.toFixed(2)} Cr</h3>
            <p className="text-[9px] text-emerald-600 font-semibold">{fundsUtilizationRate.toFixed(1)}% of total component funds</p>
          </div>
          <div className="bg-emerald-500/10 text-emerald-600 p-2.5 rounded-lg">
            <Wallet className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white border border-slate-200 p-4 rounded-xl shadow-xs flex items-center justify-between hover:border-slate-300 transition-colors">
          <div className="space-y-1">
            <span className="text-[9px] font-extrabold text-slate-400 uppercase tracking-widest">Funds Utilization Rate</span>
            <h3 className="text-xl font-bold font-mono text-slate-900">{fundsUtilizationRate.toFixed(2)}%</h3>
            <div className="w-24 bg-slate-100 h-1.5 rounded-full overflow-hidden mt-1">
              <div className="bg-emerald-500 h-full" style={{ width: fundsUtilizationRate + "%" }}></div>
            </div>
          </div>
          <div className="bg-slate-100 text-slate-650 p-2.5 rounded-lg">
            <Percent className="w-5 h-5" />
          </div>
        </div>

      </div>

      {/* Row 2: Procurement Intelligence Counts */}
      <div className="grid grid-cols-2 md:grid-cols-6 gap-3">
        <div className="bg-slate-50 border border-slate-200 rounded-xl p-3 flex flex-col justify-between h-20 hover:border-slate-300 transition-colors">
          <p className="text-[9px] font-extrabold text-slate-400 uppercase">Tenders Planned</p>
          <h3 className="text-xl font-bold font-mono text-slate-800">{notTenderedCount}</h3>
          <span className="text-[9px] text-slate-400">Planning stage</span>
        </div>
        <div className="bg-blue-50/50 border border-blue-150 rounded-xl p-3 flex flex-col justify-between h-20 hover:border-blue-200 transition-colors">
          <p className="text-[9px] font-extrabold text-blue-700 uppercase">Tenders Live</p>
          <h3 className="text-xl font-bold font-mono text-blue-600">{tendersLiveCount}</h3>
          <span className="text-[9px] text-slate-400">Floating on STEP portal</span>
        </div>
        <div className="bg-amber-50/55 border border-amber-150 rounded-xl p-3 flex flex-col justify-between h-20 hover:border-amber-250 transition-colors">
          <p className="text-[9px] font-extrabold text-amber-700 uppercase">Technical Eval</p>
          <h3 className="text-xl font-bold font-mono text-amber-600">{techEvalCount}</h3>
          <span className="text-[9px] text-slate-400">Bid opening reviews</span>
        </div>
        <div className="bg-teal-50 border border-teal-150 rounded-xl p-3 flex flex-col justify-between h-20 hover:border-teal-200 transition-colors">
          <p className="text-[9px] font-extrabold text-teal-700 uppercase">Financial Eval</p>
          <h3 className="text-xl font-bold font-mono text-teal-600">{finEvalCount}</h3>
          <span className="text-[9px] text-slate-400">L1 evaluation</span>
        </div>
        <div className="bg-slate-50 border border-slate-200 rounded-xl p-3 flex flex-col justify-between h-20 hover:border-slate-300 transition-colors">
          <p className="text-[9px] font-extrabold text-slate-400 uppercase">Retenders Needed</p>
          <h3 className="text-xl font-bold font-mono text-amber-800">{retendersCount}</h3>
          <span className="text-[9px] text-slate-400">Re-posting required</span>
        </div>
        <div className="bg-slate-50 border border-slate-200 rounded-xl p-3 flex flex-col justify-between h-20 hover:border-slate-300 transition-colors">
          <p className="text-[9px] font-extrabold text-slate-400 uppercase">Tenders Cancelled</p>
          <h3 className="text-xl font-bold font-mono text-rose-800">{cancelledCount}</h3>
          <span className="text-[9px] text-slate-400">Withdrawn packages</span>
        </div>
      </div>

      {/* Row 3: Contract Intelligence Counts */}
      <div className="grid grid-cols-2 md:grid-cols-6 gap-3">
        <div className="bg-primary/5 border border-primary/10 rounded-xl p-3 flex flex-col justify-between h-20">
          <p className="text-[9px] font-extrabold text-primary uppercase">Active Contracts</p>
          <h3 className="text-xl font-bold font-mono text-primary">{activeContractsCount}</h3>
          <span className="text-[9px] text-slate-400">Under execution</span>
        </div>
        <div className="bg-rose-50 border border-rose-200 rounded-xl p-3 flex flex-col justify-between h-20">
          <div className="flex justify-between items-center">
            <p className="text-[9px] font-extrabold text-rose-700 uppercase">Contracts Delayed</p>
            {delayedContracts.length > 0 && <span className="w-1.5 h-1.5 rounded-full bg-rose-500 animate-ping"></span>}
          </div>
          <h3 className="text-xl font-bold font-mono text-rose-600">{delayedContracts.length}</h3>
          <span className="text-[9px] text-slate-400">Overdue milestones</span>
        </div>
        <div className="bg-indigo-50 border border-indigo-200 rounded-xl p-3 flex flex-col justify-between h-20">
          <p className="text-[9px] font-extrabold text-indigo-700 uppercase">Near Completion</p>
          <h3 className="text-xl font-bold font-mono text-indigo-600">{nearCompletionContracts.length}</h3>
          <span className="text-[9px] text-slate-400">Ending in 30 days</span>
        </div>
        <div className="bg-amber-50 border border-amber-200 rounded-xl p-3 flex flex-col justify-between h-20">
          <p className="text-[9px] font-extrabold text-amber-700 uppercase">BG Expiring</p>
          <h3 className="text-xl font-bold font-mono text-amber-600">{expiringGuarantees.length}</h3>
          <span className="text-[9px] text-slate-400">Performance validity check</span>
        </div>
        <div className="bg-teal-50 border border-teal-200 rounded-xl p-3 flex flex-col justify-between h-20">
          <p className="text-[9px] font-extrabold text-teal-700 uppercase">Invoices Unpaid</p>
          <h3 className="text-xl font-bold font-mono text-teal-600">{pendingPaymentsInvoicesCount}</h3>
          <span className="text-[9px] text-slate-400">Awaiting clearance</span>
        </div>
        <div className="bg-amber-50 border border-amber-200 rounded-xl p-3 flex flex-col justify-between h-20">
          <p className="text-[9px] font-extrabold text-amber-700 uppercase">Overdue Milestones</p>
          <h3 className="text-xl font-bold font-mono text-amber-600">{overdueMilestonesCount}</h3>
          <span className="text-[9px] text-slate-400">Passed planned date</span>
        </div>
      </div>

      {/* Dynamic Tabs Selector */}
      <div className="flex border-b border-slate-200 mt-6 bg-white p-1 rounded-t-xl">
        <button
          onClick={() => setDashboardTab("overview")}
          className={`px-5 py-3 text-xs font-black uppercase tracking-wider border-b-2 transition-all flex items-center gap-2 cursor-pointer ${
            dashboardTab === "overview"
              ? "border-primary text-primary"
              : "border-transparent text-slate-500 hover:text-slate-800 hover:border-slate-300"
          }`}
        >
          <BarChart3 className="w-4 h-4" />
          Dashboard Overview
        </button>
        <button
          onClick={() => {
            setDashboardTab("completed");
            triggerToast("Viewing completed project agreements...");
          }}
          className={`relative px-5 py-3 text-xs font-black uppercase tracking-wider border-b-2 transition-all flex items-center gap-2 cursor-pointer ${
            dashboardTab === "completed"
              ? "border-primary text-primary"
              : "border-transparent text-slate-500 hover:text-slate-800 hover:border-slate-300"
          }`}
        >
          <CheckCircle2 className="w-4 h-4 text-emerald-500" />
          Contracts Completed
          {completedContractsList.length > 0 && (
            <span className="bg-emerald-500 text-white rounded-full px-1.5 py-0.5 text-[9px] font-mono leading-none">
              {completedContractsList.length}
            </span>
          )}
        </button>
      </div>

      {dashboardTab === "completed" ? (
        /* CONTRACTS COMPLETED TAB */
        <div className="bg-white border border-slate-200 border-t-0 p-6 space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="bg-slate-50 border border-slate-200 p-4 rounded-xl flex flex-col justify-between">
              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Completed Agreements</span>
              <h3 className="text-2xl font-black text-slate-900 mt-2">{completedContractsList.length}</h3>
              <p className="text-[10px] text-slate-500 mt-1">Legally and technically closed works</p>
            </div>
            <div className="bg-slate-50 border border-slate-200 p-4 rounded-xl flex flex-col justify-between">
              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Total Value Certified</span>
              <h3 className="text-2xl font-black text-emerald-600 mt-2">
                ₹ {(completedContractsList.reduce((sum, c) => sum + (c.totalContractAmount || c.contractValue || 0), 0) / 10000000).toFixed(2)} Cr
              </h3>
              <p className="text-[10px] text-slate-500 mt-1">100% of milestones approved</p>
            </div>
            <div className="bg-slate-50 border border-slate-200 p-4 rounded-xl flex flex-col justify-between">
              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Avg Contract Size</span>
              <h3 className="text-2xl font-black text-primary mt-2">
                ₹ {(completedContractsList.length > 0 
                  ? (completedContractsList.reduce((sum, c) => sum + (c.totalContractAmount || c.contractValue || 0), 0) / completedContractsList.length / 10000000) 
                  : 0).toFixed(2)} Cr
              </h3>
              <p className="text-[10px] text-slate-500 mt-1">Total completed value weight average</p>
            </div>
          </div>

          <div className="border border-slate-200 rounded-xl overflow-hidden mt-4">
            {completedContractsList.length === 0 ? (
              <div className="p-12 text-center text-slate-400 text-xs font-semibold">
                No Data Available
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs text-slate-755 border-collapse">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 text-slate-500 font-extrabold text-[10px] uppercase">
                      <th className="p-4">Contract Number & Package Details</th>
                      <th className="p-4">Component</th>
                      <th className="p-4">Contractor / Vendor</th>
                      <th className="p-4">Execution Date</th>
                      <th className="p-4">Completion Date</th>
                      <th className="p-4 text-right">Settled Amount</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 font-medium">
                    {completedContractsList.map(c => (
                      <tr key={c.id} className="hover:bg-slate-50/50">
                        <td className="p-4">
                          <p className="font-bold text-slate-900 leading-snug">{c.packageName}</p>
                          <p className="font-mono text-[9px] text-slate-400 mt-0.5">{c.contractNumber}</p>
                        </td>
                        <td className="p-4">
                          <span className="px-2 py-0.5 bg-slate-100 text-slate-600 rounded text-[10px] font-bold uppercase">
                            {c.component || "N/A"}
                          </span>
                        </td>
                        <td className="p-4">
                          <p className="font-bold text-slate-705">{c.contractorName}</p>
                          <p className="text-[9px] text-slate-400 mt-0.5">{c.contractType || "Lumber"}</p>
                        </td>
                        <td className="p-4 font-mono text-slate-500">{c.agreementDate || c.startDate || "N/A"}</td>
                        <td className="p-4 font-mono text-emerald-600 font-bold">{c.completedDate || "2026-05-15"}</td>
                        <td className="p-4 text-right font-mono font-bold text-slate-900">
                          ₹ {((c.totalContractAmount || c.contractValue || 0) / 10000000).toFixed(2)} Cr
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      ) : (
        /* MAIN DASHBOARD OVERVIEW TAB */
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          
          {/* LEFT COLUMN: LIVE EVAL BOARD & CONTRACT PERFORMANCE */}
          <div className="lg:col-span-2 space-y-6">
            
            {/* LIVE EVALUATION BOARD */}
            <div className="bg-white border border-slate-200 rounded-xl shadow-xs p-4">
              <div className="flex justify-between items-center border-b border-slate-100 pb-2 mb-3">
                <div className="flex items-center gap-1.5">
                  <Activity className="w-4.5 h-4.5 text-primary animate-pulse" />
                  <h4 className="font-display font-bold text-sm text-primary uppercase">LIVE EVALUATION BOARD (TENDER OFFICE)</h4>
                </div>
                <span className="text-[10px] text-slate-404 font-mono">Real-time World Bank scoring monitors</span>
              </div>

              {evaluationMonitorItems.length === 0 ? (
                <div className="p-8 text-center text-slate-400 text-xs font-semibold">
                  No Data Available
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs text-slate-755 border-collapse">
                    <thead>
                      <tr className="bg-slate-50 border-y border-slate-200 text-slate-500 font-extrabold text-[10px] uppercase">
                        <th className="p-3">Package Details</th>
                        <th className="p-3">Method</th>
                        <th className="p-3">Slicing Type</th>
                        <th className="p-3">Active Envelope Stage</th>
                        <th className="p-3">Board Delay</th>
                        <th className="p-3 text-right">Inspection Link</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 font-medium">
                      {evaluationMonitorItems.map(item => {
                        const isTech = item.status === "Under Evaluation (Technical)";
                        return (
                          <tr key={item.id} className="hover:bg-slate-50">
                            <td className="p-3">
                              <p className="font-bold text-slate-900 leading-snug">{item.name}</p>
                              <p className="font-mono text-[9px] text-slate-404 mt-0.5">{item.refNumber}</p>
                            </td>
                            <td className="p-3 font-semibold text-slate-600">{item.procurementMethod || "RFQ"}</td>
                            <td className="p-3 text-[10px] text-slate-404 font-mono font-bold">{item.biddingProcessType || "Single Stage - Two Envelope"}</td>
                            <td className="p-3">
                              <span className={"px-2 py-0.5 rounded text-[9px] font-black tracking-wider uppercase border " + (
                                isTech ? "bg-amber-100 text-amber-808 border-amber-200" : "bg-teal-100 text-teal-850 border-teal-200"
                              )}>
                                {isTech ? "TECHNICAL EVAL" : "FINANCIAL EVAL"}
                              </span>
                            </td>
                            <td className="p-3">
                              <span className={"font-mono font-bold uppercase text-[10px] " + (isTech ? "text-rose-600 font-extrabold animate-pulse" : "text-slate-600")}>
                                {isTech ? "18 Days (Awaiting)" : "4 Days"}
                              </span>
                            </td>
                            <td className="p-3 text-right">
                              <button
                                onClick={() => {
                                  if (onSelectProcurementId) onSelectProcurementId(item.id);
                                  onNavigateToTab("procurement_tracker");
                                  triggerToast("Redirecting to procurement step actions...");
                                }}
                                className="bg-primary/10 hover:bg-primary text-primary hover:text-white px-2.5 py-1 rounded text-[10px] font-black uppercase tracking-wide transition-colors"
                              >
                                OPEN WORKFLOWS
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            {/* CONTRACT PERFORMANCE & MONITOR BOARD */}
            <div className="bg-white border border-slate-200 rounded-xl shadow-xs p-4 space-y-4">
              <h4 className="font-display font-semibold text-sm text-primary uppercase border-b border-slate-100 pb-2">CONTRACT PERFORMANCE & COMMITMENTS</h4>
              
              <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                
                <div className="border border-slate-150 p-3 rounded-xl bg-slate-50 flex flex-col justify-between font-medium">
                  <div>
                    <h5 className="font-bold text-slate-400 text-[9px] uppercase mb-2">Registry Splits</h5>
                    <div className="space-y-1.5 font-medium text-xs">
                      {[
                        { label: "Active Execution", count: filteredContracts.filter(c => c.status === "Active").length, color: "bg-emerald-500" },
                        { label: "Completed Register", count: completedContractsList.length, color: "bg-slate-800" },
                        { label: "Delayed Milestones", count: delayedContracts.length, color: "bg-rose-500" },
                        { label: "Agreement Expired", count: filteredContracts.filter(c => c.endDate && new Date(c.endDate) < today && c.status !== "Completed").length, color: "bg-rose-800" },
                        { label: "Direct Terminated", count: filteredContracts.filter(c => c.status === "Terminated").length, color: "bg-red-800" }
                      ].map(stat => (
                        <div key={stat.label} className="flex justify-between items-center text-slate-600">
                          <span className="flex items-center gap-1.5 truncate font-medium">
                            <span className={"w-2 h-2 rounded-full " + stat.color}></span>
                            <span className="truncate">{stat.label}</span>
                          </span>
                          <span className="font-mono font-bold text-slate-850 text-[10px]">{stat.count}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="md:col-span-2 border border-slate-150 p-3 rounded-xl">
                  <h5 className="font-bold text-slate-405 text-[9px] uppercase mb-2">Milestone Completion Progress</h5>
                  <div className="space-y-2.5 max-h-36 overflow-y-auto pr-1">
                    {filteredContracts.length === 0 ? (
                      <p className="text-center text-slate-400 text-xs py-4 font-semibold">No Data Available</p>
                    ) : (
                      filteredContracts.map(c => {
                        const done = c.milestones.filter(m => m.status === "Completed" || m.status === "Approved").length;
                        const tot = c.milestones.length || 1;
                        const pct = Math.round((done / tot) * 100);
                        
                        return (
                          <div key={c.id} className="text-xs space-y-1 font-medium font-medium">
                            <div className="flex justify-between items-center">
                              <span className="font-bold text-slate-707 truncate max-w-72" title={c.packageName}>{c.packageName}</span>
                              <span className="font-mono font-bold text-primary">{pct}%</span>
                            </div>
                            <div className="flex items-center gap-2">
                              <div className="flex-1 bg-slate-100 h-2 rounded overflow-hidden flex border border-slate-200">
                                <div className="bg-primary h-full" style={{ width: pct + "%" }}></div>
                              </div>
                              <span className="text-[9px] text-slate-405 font-mono font-bold shrink-0">{done}/{tot} Deliverables</span>
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>

                <div className="border border-slate-150 p-3 rounded-xl bg-slate-50 flex flex-col justify-between">
                  <h5 className="font-bold text-slate-400 text-[9px] uppercase mb-1">Payment snapshot ledger</h5>
                  <div className="space-y-1.5 text-xs">
                    <div className="flex justify-between font-medium">
                      <span className="text-slate-550">Total Claims:</span>
                      <span className="font-mono font-bold text-slate-800">₹ {(totalInvoicedAmt / 10000000).toFixed(2)} Cr</span>
                    </div>
                    <div className="flex justify-between font-medium">
                      <span className="text-emerald-700 font-extrabold">Paid Releases:</span>
                      <span className="font-mono font-black text-emerald-800">₹ {(totalPaidAmt / 10000000).toFixed(2)} Cr</span>
                    </div>
                    <div className="flex justify-between font-medium">
                      <span className="text-rose-700 font-extrabold">Outstanding Pay:</span>
                      <span className="font-mono font-bold text-rose-600">₹ {(totalPendingPaymentsAmt / 10000000).toFixed(2)} Cr</span>
                    </div>
                    <div className="flex justify-between font-medium">
                      <span className="text-slate-550">Retention Holds:</span>
                      <span className="font-mono font-bold text-slate-700">₹ {(totalRetentionAmt / 100000).toFixed(1)} Lakhs</span>
                    </div>
                  </div>
                  <div className="border-t border-slate-250 pt-1.5 mt-2">
                    <button
                      onClick={() => {
                        onNavigateToTab("reports");
                        triggerToast("Drafting comprehensive Ledger breakdown...");
                      }}
                      className="w-full text-center text-[10px] font-bold text-primary hover:underline hover:text-secondary uppercase tracking-wide cursor-pointer"
                    >
                      Inspect Ledger Accounts
                    </button>
                  </div>
                </div>

              </div>
            </div>

          </div>

          {/* RIGHT COLUMN: MILESTONES (10 DAYS / DELAYED) & COMPONENT BUDGET PROGRESS & CATEGORY */}
          <div className="space-y-6">
            
            {/* MILESTONES CARD WITH 2 TABS */}
            <div className="bg-white border border-slate-200 rounded-xl shadow-xs p-4 space-y-4">
              <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                <h4 className="font-display font-medium text-xs font-bold text-slate-400 uppercase tracking-widest">Milestones Registry</h4>
                <Clock className="w-3.5 h-3.5 text-primary" />
              </div>

              {/* Tab selector for Milestones card */}
              <div className="flex bg-slate-100 p-1 rounded-lg">
                <button
                  onClick={() => setMilestonesSubTab("approaching")}
                  className={`flex-1 py-1.5 text-[9px] md:text-[10px] font-black uppercase tracking-wider rounded-md transition-all cursor-pointer ${
                    milestonesSubTab === "approaching"
                      ? "bg-white text-primary shadow-xs"
                      : "text-slate-500 hover:text-slate-800"
                  }`}
                >
                  Approaching (10D) ({milestonesApproaching.length})
                </button>
                <button
                  onClick={() => setMilestonesSubTab("delayed")}
                  className={`flex-1 py-1.5 text-[9px] md:text-[10px] font-black uppercase tracking-wider rounded-md transition-all cursor-pointer ${
                    milestonesSubTab === "delayed"
                      ? "bg-white text-rose-700 shadow-xs"
                      : "text-slate-500 hover:text-slate-800"
                  }`}
                >
                  Delayed / Overdue ({milestonesDelayed.length})
                </button>
              </div>

              {/* Milestones subtab content */}
              {milestonesSubTab === "approaching" ? (
                milestonesApproaching.length === 0 ? (
                  <p className="text-center text-slate-400 text-xs py-6 font-semibold">No Data Available</p>
                ) : (
                  <div className="space-y-3 max-h-56 overflow-y-auto pr-1">
                    {milestonesApproaching.map((act, idx) => (
                      <div key={idx} className="flex gap-2 text-xs leading-normal border-b border-slate-100/55 pb-2 last:border-0 last:pb-0">
                        <span className="text-[8px] px-1.5 py-0.5 rounded font-mono font-bold uppercase text-emerald-700 bg-emerald-50 h-fit w-20 text-center shrink-0">
                          {act.daysLeft <= 0 ? "TODAY" : `${act.daysLeft} DAYS LEFT`}
                        </span>
                        <div className="min-w-0 flex-1">
                          <p className="font-bold text-slate-800 line-clamp-1">{act.milestoneName}</p>
                          <p className="text-[9px] text-slate-400 truncate mt-0.5">{act.contractorName} • {act.packageName}</p>
                          <p className="text-[10px] text-primary font-semibold mt-0.5">Due: {act.dueDate}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                )
              ) : (
                milestonesDelayed.length === 0 ? (
                  <p className="text-center text-slate-400 text-xs py-6 font-semibold">No Data Available</p>
                ) : (
                  <div className="space-y-3 max-h-56 overflow-y-auto pr-1">
                    {milestonesDelayed.map((act, idx) => (
                      <div key={idx} className="flex gap-2 text-xs leading-normal border-b border-slate-100/55 pb-2 last:border-0 last:pb-0">
                        <span className="text-[8px] px-1.5 py-0.5 rounded font-mono font-bold uppercase text-rose-750 bg-rose-50 h-fit w-20 text-center shrink-0 animate-pulse">
                          {act.daysOverdue}D DELAYED
                        </span>
                        <div className="min-w-0 flex-1">
                          <p className="font-bold text-rose-955 line-clamp-1">{act.milestoneName}</p>
                          <p className="text-[9px] text-slate-400 truncate mt-0.5">{act.contractorName} • {act.packageName}</p>
                          <p className="text-[10px] text-rose-650 font-bold mt-0.5">Scheduled: {act.dueDate}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                )
              )}
            </div>

            {/* COMPONENT BUDGET VS EXPENDITURE PROGRESS MATRIX */}
            <div className="bg-white border border-slate-200 rounded-xl shadow-xs p-4 space-y-4">
              <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                <span className="font-display font-black text-[10px] text-slate-400 uppercase tracking-wider">COMPONENT PROGRESS MATRIX</span>
                <BarChart3 className="w-4 h-4 text-primary" />
              </div>

              <div className="space-y-4 pt-1">
                {store.sectors.map((sector) => {
                  const spentPct = ((sector.expended / sector.allocated) * 100).toFixed(1);
                  return (
                    <div key={sector.name} className="space-y-1 font-medium text-xs">
                      <div className="flex justify-between items-center">
                        <span className="font-black text-slate-700">{sector.name}</span>
                        <span className="font-mono text-[9px] font-bold text-emerald-600">{spentPct}% Expended</span>
                      </div>
                      <div className="w-full bg-slate-100 h-2 rounded-full overflow-hidden border border-slate-200">
                        <div 
                          className="bg-emerald-500 h-full rounded-full transition-all" 
                          style={{ width: `${Math.min(100, parseFloat(spentPct))}%` }}
                        ></div>
                      </div>
                      <div className="flex justify-between text-[9px] text-slate-400 font-mono">
                        <span>Paid: <strong className="text-slate-700">₹{sector.expended} Cr</strong></span>
                        <span>Budget: <strong>₹{sector.allocated} Cr</strong></span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* CATEGORY SHARE LIST */}
            <div className="bg-white border border-slate-200 rounded-xl shadow-xs p-4 space-y-3">
              <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                <span className="font-display font-black text-[10px] text-slate-400 uppercase">CATEGORY SHARE</span>
                <Layers className="w-4 h-4 text-primary" />
              </div>

              <div className="space-y-3 pt-1">
                {Object.entries(categoryCounts).map(([catName, val]) => {
                  const maxS = Math.max(...Object.values(categoryCounts)) || 1;
                  const ratioPct = (val / maxS) * 105;
                  return (
                    <div key={catName} className="space-y-1 font-medium">
                      <div className="flex justify-between items-center text-xs">
                        <span className="font-bold text-slate-605 truncate">{catName}</span>
                        <span className="font-mono font-bold text-slate-800 text-[10px]">{val}</span>
                      </div>
                      <div className="w-full h-2 bg-slate-50 border border-slate-205 rounded">
                        <div className="h-full bg-secondary transition-all" style={{ width: ratioPct + "%" }}></div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

          </div>

        </div>
      )}
    </div>
  );
}
