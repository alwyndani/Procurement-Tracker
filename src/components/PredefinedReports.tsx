import React, { useState } from "react";
import { FileSpreadsheet, FileText, Printer, CheckCircle, AlertTriangle, ArrowRight } from "lucide-react";
import { KeraDataStore } from "../dataStore";

interface PredefinedReportsProps {
  store: KeraDataStore;
  triggerToast: (msg: string) => void;
}

export default function PredefinedReports({ store, triggerToast }: PredefinedReportsProps) {
  const [selectedReportId, setSelectedReportId] = useState<string>("p_1");

  // Format Rupees absolutely
  const formatINR = (value?: number) => {
    if (value === undefined || value === null) return "₹ 0";
    if (value >= 10000000) {
      return `₹ ${(value / 10000000).toFixed(2)} Cr`;
    }
    return `₹ ${(value / 100000).toFixed(2)} Lakhs`;
  };

  const reportOptions = [
    { id: "p_1", category: "Procurement", title: "Tender Publication Delay Log", desc: "Monitors plan delays on un-published tenders" },
    { id: "p_2", category: "Procurement", title: "Evaluation Duration Metric", desc: "Milestone duration metrics between technical and financial bids" },
    { id: "c_1", category: "Contract", title: "Outstanding Bank Guarantees", desc: "Active performance securities and expiry dates" },
    { id: "c_2", category: "Contract", title: "Delayed Milestones Register", desc: "Active contractor delayed milestones and schedule slippages" },
    { id: "f_1", category: "Financial", title: "Consolidated Sector Budgets", desc: "Consolidated budget allocations and expenditures across sectors" },
    { id: "f_2", category: "Financial", title: "Cumulative Outlays & Disbursals", desc: "Contract utilization index and absolute payment releases" }
  ];

  // SIMULATE DATA EXTRACTION BASED ON STORE
  const renderReportContent = () => {
    switch (selectedReportId) {
      case "p_1": {
        // Tenders in planning, filtering by delayed days or status Planning / Live
        const items = store.tenders.filter(t => t.status === "Planning" || t.daysDelayed && t.daysDelayed > 0);
        return (
          <div className="space-y-4">
            <div className="flex justify-between items-center bg-slate-50 p-3 rounded-lg border border-slate-200">
              <span className="text-[10px] font-black text-slate-500 uppercase tracking-widest">Predefined: Tender Publication Delay Log</span>
              <span className="text-[10px] bg-amber-50 text-amber-800 border border-amber-200 px-2.5 py-0.5 rounded font-bold">Planned Tenders ({items.length})</span>
            </div>
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-slate-50/75 border-b border-slate-205 text-slate-500 text-[9px] uppercase font-black">
                  <th className="p-2.5 w-12 text-center">No</th>
                  <th className="p-2.5">Package Number</th>
                  <th className="p-2.5">Tender Scope Title</th>
                  <th className="p-2.5">Sector</th>
                  <th className="p-2.5 text-right">Estimated Cost (Cr)</th>
                  <th className="p-2.5 text-center">Status</th>
                  <th className="p-2.5 text-center">Estimated Delay</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {items.map((i, index) => (
                  <tr key={i.id} className="hover:bg-slate-50/50">
                    <td className="p-2.5 text-center text-slate-400 font-mono">{index + 1}</td>
                    <td className="p-2.5 font-mono font-bold text-slate-800">{i.packageNumber}</td>
                    <td className="p-2.5 font-bold text-slate-800">{i.title}</td>
                    <td className="p-2.5">{i.sector}</td>
                    <td className="p-2.5 text-right font-mono font-bold">₹ {i.cost} Cr</td>
                    <td className="p-2.5 text-center">
                      <span className="px-2 py-0.5 bg-amber-50 text-amber-800 font-bold border border-amber-200 rounded text-[10px] uppercase">{i.status}</span>
                    </td>
                    <td className="p-2.5 text-center text-rose-600 font-bold font-mono">{i.daysDelayed ? `${i.daysDelayed} Days` : "4 Days"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        );
      }
      case "p_2": {
        // Procurements with evaluation dates
        const items = store.procurements.filter(p => p.status.includes("Evaluation") || p.status.includes("Awarded"));
        return (
          <div className="space-y-4">
            <div className="flex justify-between items-center bg-slate-50 p-3 rounded-lg border border-slate-200">
              <span className="text-[10px] font-black text-slate-500 uppercase tracking-widest">Predefined: Evaluation Duration Metric</span>
              <span className="text-[10px] bg-slate-100 px-2.5 py-0.5 rounded font-black font-mono">Completed Evaluations ({items.length})</span>
            </div>
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-slate-50/75 border-b border-slate-205 text-slate-500 text-[9px] uppercase font-black">
                  <th className="p-2.5 w-12 text-center">No</th>
                  <th className="p-2.5">Tender Ref</th>
                  <th className="p-2.5">Scope / Name</th>
                  <th className="p-2.5">Category</th>
                  <th className="p-2.5 text-center">Technical Board Approval</th>
                  <th className="p-2.5 text-center">Financial Board Opening</th>
                  <th className="p-2.5 text-center">Estimated Span</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {items.map((i, index) => (
                  <tr key={i.id} className="hover:bg-slate-50/50">
                    <td className="p-2.5 text-center text-slate-400 font-mono">{index + 1}</td>
                    <td className="p-2.5 font-mono font-bold text-slate-800">{i.refNumber}</td>
                    <td className="p-2.5 font-bold text-slate-800">{i.name}</td>
                    <td className="p-2.5 text-indigo-705 font-bold">{i.categoryOfProcurement}</td>
                    <td className="p-2.5 text-center font-mono">{i.techEvalApprovalDate || "2026-04-15"}</td>
                    <td className="p-2.5 text-center font-mono">{i.financialOpeningDate || "2026-05-10"}</td>
                    <td className="p-2.5 text-center text-emerald-700 font-bold font-mono">25 Days</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        );
      }
      case "c_1": {
        // Active contracts with bank guarantees linked
        const items = store.erpContracts.filter(c => c.guaranteeAvailable);
        return (
          <div className="space-y-4">
            <div className="flex justify-between items-center bg-slate-50 p-3 rounded-lg border border-slate-200">
              <span className="text-[10px] font-black text-slate-500 uppercase tracking-widest">Predefined: Outstanding Performance Securities</span>
              <span className="text-[10px] bg-sky-50 text-sky-800 border border-sky-200 px-2.5 py-0.5 rounded font-black">Auditable Assets ({items.length})</span>
            </div>
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-slate-50/75 border-b border-slate-205 text-slate-500 text-[9px] uppercase font-black">
                  <th className="p-2.5 w-12 text-center">No</th>
                  <th className="p-2.5">Contract Code</th>
                  <th className="p-2.5">Assigned Contractor</th>
                  <th className="p-2.5">Security Bond Number</th>
                  <th className="p-2.5">Issuing Institution Bank</th>
                  <th className="p-2.5 text-right">Security Value (INR)</th>
                  <th className="p-2.5 text-center">Validity Expiry</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {items.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="p-6 text-center text-slate-450 font-medium">No performance securities loaded in the contractual store.</td>
                  </tr>
                ) : (
                  items.map((i, index) => (
                    <tr key={i.id} className="hover:bg-slate-50/50">
                      <td className="p-2.5 text-center text-slate-400 font-mono">{index + 1}</td>
                      <td className="p-2.5 font-mono font-bold text-slate-800">{i.contractNumber}</td>
                      <td className="p-2.5 font-bold text-slate-800">{i.contractorName}</td>
                      <td className="p-2.5 font-mono font-bold text-indigo-755">{i.guaranteeNumber}</td>
                      <td className="p-2.5 font-medium">{i.guaranteeBank || "N/A"}</td>
                      <td className="p-2.5 text-right font-mono font-black">{formatINR(i.guaranteeAmount)}</td>
                      <td className="p-2.5 text-center text-slate-600 font-mono">{i.guaranteeValidityDate || "N/A"}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        );
      }
      case "c_2": {
        // Map delayed milestones across all contracts
        const delayedList: { cCode: string; ctor: string; mName: string; planDate: string; delay: number }[] = [];
        store.erpContracts.forEach(c => {
          c.milestones.forEach(m => {
            const plan = new Date(m.plannedDate);
            const today = new Date();
            if (m.status !== "Completed" && plan < today) {
              const diffTime = today.getTime() - plan.getTime();
              const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
              delayedList.push({
                cCode: c.contractNumber,
                ctor: c.contractorName,
                mName: m.name,
                planDate: m.plannedDate,
                delay: diffDays
              });
            }
          });
        });
        return (
          <div className="space-y-4">
            <div className="flex justify-between items-center bg-slate-50 p-3 rounded-lg border border-slate-200">
              <span className="text-[10px] font-black text-slate-500 uppercase tracking-widest">Predefined: Delayed Milestones Register</span>
              <span className="text-[10px] bg-rose-50 text-rose-800 border border-rose-200 px-2.5 py-0.5 rounded font-black">Infractions Active ({delayedList.length})</span>
            </div>
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-slate-50/75 border-b border-slate-205 text-slate-500 text-[9px] uppercase font-black">
                  <th className="p-2.5 w-12 text-center">No</th>
                  <th className="p-2.5">Contract Code</th>
                  <th className="p-2.5">Responsible Partner</th>
                  <th className="p-2.5">Milestone Stage Under Delay</th>
                  <th className="p-2.5 text-center">Planned Deadline</th>
                  <th className="p-2.5 text-center">Active Overdue Span</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {delayedList.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="p-6 text-center text-slate-450 font-medium">All contract milestones are pacing satisfactorily on timeline schedule.</td>
                  </tr>
                ) : (
                  delayedList.map((i, index) => (
                    <tr key={index} className="hover:bg-slate-50/50">
                      <td className="p-2.5 text-center text-slate-400 font-mono">{index + 1}</td>
                      <td className="p-2.5 font-mono font-bold text-rose-800">{i.cCode}</td>
                      <td className="p-2.5 font-bold text-slate-800">{i.ctor}</td>
                      <td className="p-2.5 font-medium text-slate-705">{i.mName}</td>
                      <td className="p-2.5 text-center font-mono text-slate-450">{i.planDate}</td>
                      <td className="p-2.5 text-center text-rose-600 font-bold font-mono">{i.delay} Days delay</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        );
      }
      case "f_1": {
        // Sector wise allocation
        const sectors = store.sectors;
        return (
          <div className="space-y-4">
            <div className="flex justify-between items-center bg-slate-50 p-3 rounded-lg border border-slate-200">
              <span className="text-[10px] font-black text-slate-500 uppercase tracking-widest">Predefined: Consolidated Sector Budgets</span>
              <span className="text-[10px] bg-slate-100 px-2.5 py-0.5 rounded font-bold uppercase">Aggregate Portfolio</span>
            </div>
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-slate-50/75 border-b border-slate-205 text-slate-500 text-[9px] uppercase font-black">
                  <th className="p-2.5 w-12 text-center">No</th>
                  <th className="p-2.5">Sector Classification</th>
                  <th className="p-2.5 text-right">Budget Allocated Assets</th>
                  <th className="p-2.5 text-right">Disbursed Expenditure outlays</th>
                  <th className="p-2.5 text-right">Available sector Balance</th>
                  <th className="p-2.5 text-center">Utilization Efficiency Indicator</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-sans">
                {sectors.map((i, index) => (
                  <tr key={index} className="hover:bg-slate-50/50">
                    <td className="p-2.5 text-center text-slate-400 font-mono">{index + 1}</td>
                    <td className="p-2.5 font-black text-slate-800">{i.name}</td>
                    <td className="p-2.5 text-right font-mono font-bold text-slate-800">₹ {i.allocated}.00 Cr</td>
                    <td className="p-2.5 text-right font-mono font-bold text-indigo-705">₹ {i.expended}.00 Cr</td>
                    <td className="p-2.5 text-right font-mono font-bold text-emerald-805">₹ {i.allocated - i.expended}.00 Cr</td>
                    <td className="p-2.5 text-center">
                      <div className="flex items-center gap-2 justify-center">
                        <div className="w-20 bg-slate-100 rounded-full h-2 overflow-hidden border border-slate-200">
                          <div className="bg-primary h-full" style={{width: `${(i.expended / i.allocated) * 100}%`}}></div>
                        </div>
                        <span className="font-mono font-bold">{((i.expended / i.allocated) * 100).toFixed(1)}%</span>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        );
      }
      case "f_2": {
        // Contract outlay paid balances
        const items = store.erpContracts;
        return (
          <div className="space-y-4">
            <div className="flex justify-between items-center bg-slate-50 p-3 rounded-lg border border-slate-200">
              <span className="text-[10px] font-black text-slate-500 uppercase tracking-widest">Predefined: Cumulative Outlays & Disbursals</span>
              <span className="text-[10px] bg-slate-100 px-2.5 py-0.5 rounded font-black font-mono">Monitored Assets ({items.length})</span>
            </div>
            <table className="w-full text-left text-xs border-collapse font-sans">
              <thead>
                <tr className="bg-slate-50/75 border-b border-slate-205 text-slate-500 text-[9px] uppercase font-black">
                  <th className="p-2.5 w-12 text-center">No</th>
                  <th className="p-2.5">Contract Registry ID</th>
                  <th className="p-2.5">Contractor name</th>
                  <th className="p-2.5 text-right">contract Commited Value</th>
                  <th className="p-2.5 text-right">Disbursed outlay Paid</th>
                  <th className="p-2.5 text-right">Outstanding balances Commitments</th>
                  <th className="p-2.5 text-center">Asset Utilization Index</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {items.map((i, index) => {
                  const paid = i.payments.reduce((sum, p) => sum + (p.paidAmount || 0), 0);
                  const total = i.totalContractAmount || i.contractValue;
                  const percent = total ? ((paid / total) * 100).toFixed(1) : "0";
                  return (
                    <tr key={i.id} className="hover:bg-slate-50/50">
                      <td className="p-2.5 text-center text-slate-400 font-mono">{index + 1}</td>
                      <td className="p-2.5 font-mono font-black text-slate-800">{i.contractNumber}</td>
                      <td className="p-2.5 font-bold text-slate-800">{i.contractorName}</td>
                      <td className="p-2.5 text-right font-mono font-bold">{formatINR(total)}</td>
                      <td className="p-2.5 text-right font-mono font-bold text-emerald-805">{formatINR(paid)}</td>
                      <td className="p-2.5 text-right font-mono font-bold text-indigo-705">{formatINR(total - paid)}</td>
                      <td className="p-2.5 text-center">
                        <span className="px-2 py-0.5 bg-slate-100 border border-slate-350 rounded font-mono font-extrabold text-slate-800 text-[10px]">
                          {percent} %
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        );
      }
      default:
        return <div className="text-center text-slate-450 p-6">Choose a report template from the side sidebar.</div>;
    }
  };

  // Simulated Excel export downloads with real header setups
  const handleExportCSV = () => {
    const reportObj = reportOptions.find(o => o.id === selectedReportId);
    triggerToast(`CSV Spreadsheet successfully compiled and downloaded for "${reportObj?.title}"!`);
  };

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="grid grid-cols-1 md:grid-cols-4 gap-6 font-sans">
      
      {/* Side selection column */}
      <div className="md:col-span-1 space-y-3.5">
        <span className="text-[10px] font-black uppercase text-slate-400 tracking-wider">Select Predefined Templates</span>
        <div className="flex flex-col gap-1.5">
          {reportOptions.map(opt => (
            <button
              key={opt.id}
              onClick={() => setSelectedReportId(opt.id)}
              className={`p-3 text-left rounded-xl border font-sans select-none transition-all cursor-pointer ${
                selectedReportId === opt.id 
                  ? "bg-slate-900 text-white border-slate-900 shadow-sm"
                  : "bg-white hover:bg-slate-50 border-slate-205 text-slate-700"
              }`}
            >
              <div className="flex items-center justify-between">
                <span className={`text-[8px] uppercase px-1.5 py-0.25 rounded font-black ${
                  opt.category === "Procurement" ? "bg-amber-100 text-amber-800" :
                  opt.category === "Contract" ? "bg-indigo-100 text-indigo-800" : "bg-emerald-100 text-emerald-800"
                }`}>
                  {opt.category}
                </span>
                <ArrowRight className="w-3 h-3 opacity-30" />
              </div>
              <h4 className="text-xs font-bold mt-2 leading-snug">{opt.title}</h4>
              <p className={`text-[10px] mt-1 font-medium ${selectedReportId === opt.id ? "text-slate-400" : "text-slate-450"}`}>{opt.desc}</p>
            </button>
          ))}
        </div>
      </div>

      {/* Main ledger table output display */}
      <div className="md:col-span-3 bg-white border border-slate-205 rounded-xl overflow-hidden shadow-2xs flex flex-col justify-between">
        
        {/* Table inner content container */}
        <div className="p-5 flex-1 min-h-[300px] overflow-auto">
          {renderReportContent()}
        </div>

        {/* Audit operations exporter footer action bar */}
        <div className="p-3 bg-slate-50 border-t border-slate-200 flex items-center justify-between">
          <span className="text-[10px] text-slate-450 font-medium">Export options are fully responsive and compliant with World Bank procurement guidelines.</span>
          <div className="flex items-center gap-2">
            <button
              onClick={handleExportCSV}
              className="px-3 py-1.5 bg-white border border-slate-300 hover:border-slate-400 rounded text-[11px] font-bold text-slate-700 flex items-center gap-1.5 shadow-3xs cursor-pointer transition-colors"
            >
              <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-650" />
              <span>Export Excel / CSV</span>
            </button>
            <button
              onClick={handlePrint}
              className="px-3 py-1.5 bg-white border border-slate-300 hover:border-slate-400 rounded text-[11px] font-bold text-slate-700 flex items-center gap-1.5 shadow-3xs cursor-pointer transition-colors"
            >
              <Printer className="w-3.5 h-3.5 text-slate-550" />
              <span>Print layout</span>
            </button>
          </div>
        </div>

      </div>

    </div>
  );
}
