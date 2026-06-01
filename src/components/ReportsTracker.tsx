import React, { useState } from "react";
import { Sliders, Award, FileStack, TrendingUp, Sparkles } from "lucide-react";
import { KeraDataStore } from "../dataStore";
import ReportBuilder from "./ReportBuilder";
import PredefinedReports from "./PredefinedReports";

export interface ReportsTrackerProps {
  store: KeraDataStore;
  triggerToast: (msg: string) => void;
}

export default function ReportsTracker({ store, triggerToast }: ReportsTrackerProps) {
  // Navigation tabs: Custom builder or preloaded audit lists
  const [activeTab, setActiveTab] = useState<"builder" | "predefined">("predefined");

  return (
    <div className="space-y-6">
      
      {/* Title header */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <h1 className="text-xl font-black text-slate-800 tracking-tight leading-none flex items-center gap-2">
            <span>KERA Advanced Audit Reporting Engine</span>
            <span className="px-1.5 py-0.25 bg-amber-50 border border-amber-200 text-amber-800 rounded text-[9px] uppercase font-black uppercase tracking-widest flex items-center gap-0.5">
              <Sparkles className="w-2.5 h-2.5 animate-pulse text-amber-600" /> Secure Audit
            </span>
          </h1>
          <p className="text-xs text-slate-450 font-medium font-sans mt-1">
            World Bank compliant dynamic pivot tables, consolidated sector ledger layouts, and custom spreadsheet template builders.
          </p>
        </div>
      </div>

      {/* Reports category choice slider navigation */}
      <div className="flex border-b border-slate-205 select-none font-sans">
        <button
          onClick={() => setActiveTab("predefined")}
          className={`px-5 py-3 text-xs font-black tracking-wide uppercase transition-all flex items-center gap-2 cursor-pointer border-b-2 ${
            activeTab === "predefined" 
              ? "border-slate-800 text-slate-900 bg-slate-50/50" 
              : "border-transparent text-slate-550 hover:text-slate-800"
          }`}
        >
          <Award className="w-4 h-4 text-slate-650" />
          <span>Predefined Compliance Reports</span>
        </button>
        <button
          onClick={() => setActiveTab("builder")}
          className={`px-5 py-3 text-xs font-black tracking-wide uppercase transition-all flex items-center gap-2 cursor-pointer border-b-2 ${
            activeTab === "builder" 
              ? "border-slate-800 text-slate-900 bg-slate-50/50" 
              : "border-transparent text-slate-550 hover:text-slate-800"
          }`}
        >
          <Sliders className="w-4 h-4 text-slate-650" />
          <span>Custom Excel Pivot Builder</span>
        </button>
      </div>

      {/* Main view container */}
      <div className="animate-in fade-in duration-100">
        {activeTab === "builder" ? (
          <ReportBuilder store={store} triggerToast={triggerToast} />
        ) : (
          <PredefinedReports store={store} triggerToast={triggerToast} />
        )}
      </div>

    </div>
  );
}
