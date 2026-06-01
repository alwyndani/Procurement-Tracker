import React, { useState } from "react";
import { Search, Eye, Filter, Sparkles, RefreshCw } from "lucide-react";
import { KeraERPContract } from "../types";

export interface ContractTrackerTableProps {
  contracts: KeraERPContract[];
  onSelectContract: (contract: KeraERPContract) => void;
  onSync: () => void;
}

export default function ContractTrackerTable({ contracts, onSelectContract, onSync }: ContractTrackerTableProps) {
  const [filterStatus, setFilterStatus] = useState<string>("ALL");
  const [search, setSearch] = useState("");

  // Indian Rupee currency format (absolute numbers, e.g. ₹ 8.50 Lakhs / ₹ 2.45 Cr)
  const formatINR = (value: number) => {
    if (value === undefined || value === null) return "₹ 0";
    if (value >= 10000000) {
      return `₹ ${(value / 10000000).toFixed(2)} Cr`;
    }
    return `₹ ${(value / 100000).toFixed(2)} Lakhs`;
  };

  const statuses = [
    { label: "All Statuses", value: "ALL" },
    { label: "Agreement Pending", value: "Agreement Pending" },
    { label: "Active", value: "Active" },
    { label: "Milestone Pending", value: "Milestone Pending" },
    { label: "Invoice Pending", value: "Invoice Pending" },
    { label: "Payment Pending", value: "Payment Pending" },
    { label: "Extended", value: "Extended" },
    { label: "Completed", value: "Completed" },
    { label: "Terminated", value: "Terminated" },
    { label: "Closed", value: "Closed" }
  ];

  // Colors mapping for status tags
  const getStatusStyle = (status: string) => {
    switch (status) {
      case "Agreement Pending":
        return "bg-amber-50 text-amber-800 border-amber-200";
      case "Active":
        return "bg-emerald-50 text-emerald-800 border-emerald-200";
      case "Milestone Pending":
        return "bg-indigo-50 text-indigo-805 border-indigo-200";
      case "Invoice Pending":
        return "bg-blue-50 text-blue-800 border-blue-200";
      case "Payment Pending":
        return "bg-sky-50 text-sky-800 border-sky-200";
      case "Extended":
        return "bg-violet-50 text-violet-800 border-violet-200";
      case "Completed":
        return "bg-teal-50 text-teal-850 border-teal-200";
      case "Terminated":
        return "bg-rose-50 text-rose-800 border-rose-200";
      case "Closed":
        return "bg-slate-100 text-slate-800 border-slate-300";
      default:
        return "bg-slate-50 text-slate-600 border-slate-200";
    }
  };

  // Filter & Search logic
  const filtered = contracts.filter(c => {
    const matchesStatus = filterStatus === "ALL" || c.status === filterStatus;
    const matchesSearch = 
      c.contractNumber.toLowerCase().includes(search.toLowerCase()) ||
      (c.packageName || "").toLowerCase().includes(search.toLowerCase()) ||
      c.contractorName.toLowerCase().includes(search.toLowerCase()) ||
      (c.tenderRefNumber || "").toLowerCase().includes(search.toLowerCase());
    return matchesStatus && matchesSearch;
  });

  return (
    <div className="bg-white border border-slate-250 rounded-xl overflow-hidden shadow-xs font-sans">
      
      {/* Search and Action Bar */}
      <div className="p-4 bg-slate-50 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        
        {/* Search */}
        <div className="relative max-w-sm flex-1">
          <Search className="absolute left-2.5 top-2.5 w-4 h-4 text-slate-400" />
          <input 
            type="text"
            placeholder="Search reference numbers, contractors, packages..."
            value={search}
            onChange={e => setSearch(e.target.value)}
            className="w-full pl-9 pr-3 py-1.5 border border-slate-300 rounded-lg text-xs focus:outline-none focus:ring-1 focus:ring-primary bg-white"
          />
        </div>

        {/* Database Award Synchronizer Trigger */}
        <div className="flex items-center gap-2">
          <button 
            type="button"
            onClick={onSync}
            className="px-3 py-1.5 bg-primary hover:bg-indigo-700 text-emerald-400 hover:text-white text-[11px] font-black uppercase tracking-wider rounded-lg flex items-center gap-1.5 transition-all cursor-pointer shadow-3xs"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Synchronize Award Logs</span>
          </button>
        </div>

      </div>

      {/* Pill Badges status Filter */}
      <div className="px-4 py-2 bg-white border-b border-slate-100 flex items-center gap-1.5 overflow-x-auto select-none no-scrollbar">
        <span className="text-[9px] uppercase font-bold text-slate-400 tracking-wider flex items-center gap-1">
          <Filter className="w-3 h-3 text-slate-400" />
          Status:
        </span>
        {statuses.map(item => (
          <button
            key={item.value}
            onClick={() => setFilterStatus(item.value)}
            className={`px-2.5 py-1 rounded-md text-[10px] font-bold tracking-wide transition-all border whitespace-nowrap cursor-pointer ${filterStatus === item.value ? "bg-primary text-white border-primary" : "bg-slate-50 hover:bg-slate-100 text-slate-600 border-slate-200"}`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {/* Grid Content */}
      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs border-collapse">
          <thead>
            <tr className="bg-slate-50/75 text-slate-500 uppercase tracking-wider text-[9px] font-black border-b border-slate-200">
              <th className="px-4 py-3 text-center w-12">Sl.No</th>
              <th className="px-4 py-3">Contract Number</th>
              <th className="px-4 py-3">Package / Scope</th>
              <th className="px-4 py-3">Contract Partner</th>
              <th className="px-4 py-3 text-right">Value (₹)</th>
              <th className="px-4 py-3 text-center">Type</th>
              <th className="px-4 py-3 text-center">Status</th>
              <th className="px-4 py-3 text-center">Duration Dates</th>
              <th className="px-4 py-3 text-center w-24">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {filtered.length === 0 ? (
              <tr>
                <td colSpan={9} className="px-4 py-12 text-center text-slate-400 text-xs font-bold font-sans">
                  No Data Available
                </td>
              </tr>
            ) : (
              filtered.map((item, index) => (
                <tr 
                  key={item.id}
                  className="hover:bg-slate-50/50 transition-colors cursor-pointer group"
                  onClick={() => onSelectContract(item)}
                >
                  <td className="px-4 py-3 text-center text-slate-400 font-mono">{index + 1}</td>
                  <td className="px-4 py-3">
                    <span className="font-mono font-black text-slate-900 bg-slate-100 border border-slate-200/60 px-2 py-0.5 rounded text-[11px] group-hover:text-primary group-hover:border-primary/45 transition-all">
                      {item.contractNumber}
                    </span>
                  </td>
                  <td className="px-4 py-3 min-w-[200px]">
                    <span className="block font-sans font-bold text-slate-800 leading-tight">{item.packageName || "Untitled Procurement"}</span>
                    {item.tenderRefNumber && <span className="block text-[9px] text-slate-400 font-mono mt-0.5">Tender: {item.tenderRefNumber}</span>}
                  </td>
                  <td className="px-4 py-3 font-medium text-slate-700">{item.contractorName}</td>
                  <td className="px-4 py-3 text-right font-mono font-extrabold text-slate-900">{formatINR(item.totalContractAmount || item.contractValue)}</td>
                  <td className="px-4 py-3 text-center">
                    <span className="px-2 py-0.5 bg-slate-100 border border-slate-200 rounded text-[10px] text-slate-700 font-mono font-medium">
                      {item.contractType}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-center">
                    <span className={`px-2 py-0.5 rounded-full border text-[10px] font-bold tracking-wide ${getStatusStyle(item.status)}`}>
                      {item.status}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-center text-slate-500 font-mono text-[10px] whitespace-nowrap">
                    {item.startDate ? `${item.startDate} to ${item.endDate || "N/A"}` : <span className="text-slate-400">Not Set</span>}
                  </td>
                  <td className="px-4 py-3 text-center" onClick={e => e.stopPropagation()}>
                    <button
                      onClick={() => onSelectContract(item)}
                      className="px-2.5 py-1 bg-white border border-slate-250 hover:bg-slate-50 hover:border-slate-400 rounded-lg shadow-3xs flex items-center gap-1 text-[11px] font-bold text-slate-800 mx-auto transition-all cursor-pointer"
                    >
                      <Eye className="w-3 h-3 text-slate-550" />
                      Manage
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
