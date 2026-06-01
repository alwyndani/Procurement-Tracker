import React from "react";
import { 
  FileText, CheckCircle, AlertTriangle, Clock, 
  DollarSign, Landmark, HelpCircle, TrendingUp
} from "lucide-react";
import { KeraERPContract } from "../types";

interface ContractDashboardProps {
  contracts: KeraERPContract[];
  onSelectContract: (contract: KeraERPContract) => void;
}

export default function ContractDashboard({ contracts, onSelectContract }: ContractDashboardProps) {
  const today = new Date();

  // Helper date parsing
  const isWithin30Days = (dateStr?: string) => {
    if (!dateStr) return false;
    const date = new Date(dateStr);
    const diffTime = date.getTime() - today.getTime();
    if (diffTime < 0) return false; // Already expired or today
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
    return diffDays <= 30;
  };

  // Metrics calculation
  const totalContracts = contracts.length;
  
  const activeContracts = contracts.filter(c => 
    ["Active", "Extended", "Milestone Pending", "Invoice Pending", "Payment Pending"].includes(c.status)
  ).length;

  const completedContracts = contracts.filter(c => 
    ["Completed", "Closed"].includes(c.status)
  ).length;

  // Delayed contracts: has delayed milestone
  const delayedContracts = contracts.filter(c => {
    if (c.status === "Terminated") return false;
    return c.milestones.some(m => {
      if (m.status === "Completed") return false;
      const planned = new Date(m.plannedDate);
      return planned < today;
    });
  }).length;

  // Payment pending contracts: has invoice raised or under processing
  const paymentPendingContracts = contracts.filter(c => 
    c.payments.some(p => ["Invoice Raised", "Under Processing", "Partially Paid"].includes(p.paymentStatus))
  ).length;

  // Milestone pending: has pending or progress milestones
  const milestonePendingContracts = contracts.filter(c => 
    c.milestones.some(m => ["Pending", "In Progress", "Submitted"].includes(m.status))
  ).length;

  // Expiring guarantees: valid guarantee with expiry within 30 days
  const expiringGuarantees = contracts.filter(c => 
    c.guaranteeAvailable && c.guaranteeValidityDate && isWithin30Days(c.guaranteeValidityDate)
  ).length;

  // Dynamic calculations for overall financial stats
  const totalValue = contracts.reduce((sum, c) => sum + (c.totalContractAmount || c.contractValue || 0), 0);
  const totalPaid = contracts.reduce((sum, c) => {
    const paid = c.payments.reduce((pSum, p) => pSum + (p.paidAmount || 0), 0);
    return sum + paid;
  }, 0);

  // Active Warnings array
  const alertsList: { id: string; type: string; msg: string; contract: KeraERPContract }[] = [];
  contracts.forEach(c => {
    if (c.guaranteeAvailable && c.guaranteeValidityDate && isWithin30Days(c.guaranteeValidityDate)) {
      alertsList.push({
        id: `g_exp_${c.id}`,
        type: "GUARANTEE_EXPIRY",
        msg: `Performance Bank Guarantee (${c.guaranteeNumber || "N/A"}) is expiring within 30 days on ${c.guaranteeValidityDate}`,
        contract: c
      });
    }
    if (c.endDate && new Date(c.endDate) < today && !["Completed", "Closed", "Terminated"].includes(c.status)) {
      alertsList.push({
        id: `c_exp_${c.id}`,
        type: "CONTRACT_EXPIRY",
        msg: `Contract End Date (${c.endDate}) has passed, but the status is still ${c.status}. Extension required.`,
        contract: c
      });
    }
    c.milestones.forEach(m => {
      if (m.status !== "Completed" && new Date(m.plannedDate) < today) {
        alertsList.push({
          id: `m_del_${c.id}_${m.id}`,
          type: "MILESTONE_DELAY",
          msg: `Milestone "${m.name}" planned for ${m.plannedDate} is delayed. Check compliance.`,
          contract: c
        });
      }
    });
    c.payments.forEach(p => {
      if (["Invoice Raised", "Under Processing"].includes(p.paymentStatus) && new Date(p.dueDate) < today) {
        alertsList.push({
          id: `p_due_${c.id}_${p.id}`,
          type: "INVOICE_OVERDUE",
          msg: `Invoice ${p.invoiceNumber} (₹${(p.totalInvoiceAmount / 100000).toFixed(2)} Lakhs) has exceeded payment due date ${p.dueDate}`,
          contract: c
        });
      }
    });
  });

  return (
    <div className="space-y-5">
      {/* Metrics Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-7 gap-3 font-sans">
        
        {/* Total Contracts */}
        <div className="p-3 bg-white rounded-xl border border-slate-250 shadow-2xs flex flex-col justify-between hover:scale-101 hover:shadow-xs transition-all">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-bold text-slate-500 uppercase tracking-widest">Total Register</span>
            <div className="p-1 bg-slate-100 rounded-lg text-slate-600">
              <FileText className="w-3.5 h-3.5" />
            </div>
          </div>
          <div className="mt-2.5">
            <span className="block text-2xl font-black text-slate-900 leading-none">{totalContracts}</span>
            <span className="text-[9px] text-slate-400 font-medium">Contracts generated</span>
          </div>
        </div>

        {/* Active Contracts */}
        <div className="p-3 bg-white rounded-xl border border-emerald-105 shadow-2xs flex flex-col justify-between hover:scale-101 hover:shadow-xs transition-all">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-bold text-emerald-700 uppercase tracking-widest">Active Contracts</span>
            <div className="p-1 bg-emerald-50 rounded-lg text-emerald-600">
              <TrendingUp className="w-3.5 h-3.5" />
            </div>
          </div>
          <div className="mt-2.5">
            <span className="block text-2xl font-black text-emerald-800 leading-none">{activeContracts}</span>
            <span className="text-[9px] text-emerald-600/70 font-medium">{((activeContracts / (totalContracts || 1)) * 100).toFixed(0)}% execution rate</span>
          </div>
        </div>

        {/* Completed Contracts */}
        <div className="p-3 bg-white rounded-xl border border-slate-250 shadow-2xs flex flex-col justify-between hover:scale-101 hover:shadow-xs transition-all">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-bold text-indigo-700 uppercase tracking-widest">Completed</span>
            <div className="p-1 bg-indigo-50 rounded-lg text-indigo-600">
              <CheckCircle className="w-3.5 h-3.5" />
            </div>
          </div>
          <div className="mt-2.5">
            <span className="block text-2xl font-black text-indigo-800 leading-none">{completedContracts}</span>
            <span className="text-[9px] text-indigo-600/70 font-medium">Signed-off fully</span>
          </div>
        </div>

        {/* Delayed Milestone Contracts */}
        <div className="p-3 bg-white rounded-xl border border-rose-105 shadow-2xs flex flex-col justify-between hover:scale-101 hover:shadow-xs transition-all">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-bold text-rose-700 uppercase tracking-widest">Delayed</span>
            <div className="p-1 bg-rose-50 rounded-lg text-rose-600">
              <Clock className="w-3.5 h-3.5 animate-pulse" />
            </div>
          </div>
          <div className="mt-2.5">
            <span className="block text-2xl font-black text-rose-800 leading-none">{delayedContracts}</span>
            <span className="text-[9px] text-rose-600/70 font-medium">Schedule slips detected</span>
          </div>
        </div>

        {/* Invoice pending */}
        <div className="p-3 bg-white rounded-xl border border-amber-105 shadow-2xs flex flex-col justify-between hover:scale-101 hover:shadow-xs transition-all">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-bold text-amber-700 uppercase tracking-widest">Payment Due</span>
            <div className="p-1 bg-amber-50 rounded-lg text-amber-600">
              <DollarSign className="w-3.5 h-3.5" />
            </div>
          </div>
          <div className="mt-2.5">
            <span className="block text-2xl font-black text-amber-800 leading-none">{paymentPendingContracts}</span>
            <span className="text-[9px] text-amber-600/70 font-medium">Invoices in pipeline</span>
          </div>
        </div>

        {/* Milestones Pending */}
        <div className="p-3 bg-white rounded-xl border border-slate-250 shadow-2xs flex flex-col justify-between hover:scale-101 hover:shadow-xs transition-all">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-bold text-slate-500 uppercase tracking-widest">Milestones Lacking</span>
            <div className="p-1 bg-slate-100 rounded-lg text-slate-600">
              <HelpCircle className="w-3.5 h-3.5" />
            </div>
          </div>
          <div className="mt-2.5">
            <span className="block text-2xl font-black text-slate-800 leading-none">{milestonePendingContracts}</span>
            <span className="text-[9px] text-slate-400 font-medium">Not verified yet</span>
          </div>
        </div>

        {/* Expiring Guarantees */}
        <div className="p-3 bg-white rounded-xl border border-sky-105 shadow-2xs flex flex-col justify-between hover:scale-101 hover:shadow-xs transition-all">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-bold text-sky-700 uppercase tracking-widest">Expiring Sec</span>
            <div className="p-1 bg-sky-50 rounded-lg text-sky-600">
              <Landmark className="w-3.5 h-3.5" />
            </div>
          </div>
          <div className="mt-2.5">
            <span className="block text-2xl font-black text-sky-800 leading-none">{expiringGuarantees}</span>
            <span className="text-[9px] text-sky-600/70 font-medium">Validity &lt; 30 days</span>
          </div>
        </div>

      </div>

      {/* Aggregate financial summary indicator */}
      <div className="p-4 bg-gradient-to-r from-slate-900 to-indigo-950 text-white rounded-xl border border-indigo-900 shadow-md flex justify-between items-center flex-wrap gap-4 font-sans">
        <div className="space-y-1">
          <span className="block text-[8px] uppercase tracking-widest text-indigo-300 font-mono font-bold">Consolidated KERA Portfolio Finances</span>
          <h2 className="text-sm font-semibold tracking-wide flex items-center gap-1">
            <span>Portfolio Utilization Index Summary</span>
          </h2>
        </div>
        <div className="flex items-center gap-6">
          <div className="text-right">
            <span className="block text-[9px] text-slate-400 uppercase">Commited Contracted Assets</span>
            <span className="block text-sm font-bold font-mono">₹ {(totalValue / 10000000).toFixed(2)} Cr</span>
          </div>
          <div className="text-right">
            <span className="block text-[9px] text-slate-400 uppercase font-sans">Total Disbursed Outlay</span>
            <span className="block text-sm font-bold font-mono text-emerald-400">₹ {(totalPaid / 10000000).toFixed(2)} Cr</span>
          </div>
          <div className="text-right">
            <span className="block text-[9px] text-slate-400 uppercase">Net Utilization</span>
            <span className="block text-sm font-black font-mono text-indigo-300">
              {totalValue ? ((totalPaid / totalValue) * 100).toFixed(1) : "0.0"} %
            </span>
          </div>
        </div>
      </div>

      {/* Alerts Board if any exist */}
      {alertsList.length > 0 && (
        <div className="p-4 bg-rose-50/70 border border-rose-200/80 rounded-xl space-y-2.5 font-sans">
          <h4 className="text-xs font-black text-rose-800 uppercase tracking-wider flex items-center gap-1.5">
            <AlertTriangle className="w-4 h-4 text-rose-600" />
            <span>CONTRACT COMPLIANCE ALERT CENTRE ({alertsList.length})</span>
          </h4>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2 text-[11px] max-h-36 overflow-y-auto">
            {alertsList.map((alert) => (
              <div 
                key={alert.id} 
                onClick={() => onSelectContract(alert.contract)}
                className="p-2 bg-white border border-rose-100 hover:border-rose-300 rounded shadow-3xs cursor-pointer flex justify-between items-center group transition-all"
              >
                <div className="space-y-0.5 min-w-0 pr-2">
                  <span className="font-bold text-rose-900 block truncate">{alert.msg}</span>
                  <span className="text-[10px] text-slate-500 font-mono">Contract Number: {alert.contract.contractNumber}</span>
                </div>
                <span className="text-[9px] text-rose-500 font-bold group-hover:underline flex-shrink-0">Solve ➜</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
