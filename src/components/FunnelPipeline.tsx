import React from "react";
import { DashboardMetrics } from "../types";
import { GitCommit, TrendingUp } from "lucide-react";

interface FunnelPipelineProps {
  metrics: DashboardMetrics;
}

export default function FunnelPipeline({ metrics }: FunnelPipelineProps) {
  return (
    <section className="bg-surface-container-lowest border border-slate-200 p-5 rounded-xl shadow-xs overflow-hidden">
      <div className="flex justify-between items-center mb-6">
        <h2 className="font-display font-bold text-lg text-primary">Tender Status Pipeline</h2>
        <div className="flex items-center gap-1 text-[10px] uppercase font-mono font-bold text-slate-400 bg-slate-50 px-2 py-1 rounded">
          <GitCommit className="w-3.5 h-3.5" />
          Contract Stage Flow
        </div>
      </div>

      <div className="relative pt-2">
        {/* Horizontal flex of chevrons */}
        <div className="flex flex-col sm:flex-row items-stretch justify-between gap-3 sm:gap-1.5">
          
          {/* Phase 1: Planning */}
          <div className="flex-1 flex flex-col items-center">
            <div className="w-full h-11 bg-blue-150 bg-blue-50 border border-blue-100 hover:bg-blue-100 flex items-center justify-center rounded-l-lg sm:rounded-l-full relative transition-colors">
              <span className="text-primary font-display font-black text-sm relative z-10">
                {metrics.tenderPlanning.toString().padStart(2, "0")}
              </span>
              {/* Desktop CSS triangle arrow chevron clip */}
              <div className="hidden sm:block absolute -right-3.5 top-[-1px] bottom-[-1px] w-4 bg-inherit border-t border-r border-blue-100 rotate-45 translate-x-1.5 z-10 rounded-tr-sm"></div>
            </div>
            <span className="text-[10px] text-slate-500 mt-2 sm:mt-3.5 font-bold uppercase tracking-wider text-center">Planning</span>
          </div>

          {/* Phase 2: Live */}
          <div className="flex-1 flex flex-col items-center">
            <div className="w-full h-11 bg-slate-100/80 border border-slate-200/50 hover:bg-slate-150 flex items-center justify-center relative transition-colors">
              <span className="text-primary font-display font-black text-sm relative z-10">
                {metrics.tenderLive.toString().padStart(2, "0")}
              </span>
              <div className="hidden sm:block absolute -right-3.5 top-[-1px] bottom-[-1px] w-4 bg-inherit border-t border-r border-slate-200/50 rotate-45 translate-x-1.5 z-10 rounded-tr-sm"></div>
            </div>
            <span className="text-[10px] text-slate-500 mt-2 sm:mt-3.5 font-bold uppercase tracking-wider text-center">Live Bidding</span>
          </div>

          {/* Phase 3: Evaluation */}
          <div className="flex-1 flex flex-col items-center">
            <div className="w-full h-11 bg-emerald-50 border border-emerald-100 hover:bg-emerald-100/70 flex items-center justify-center relative transition-colors">
              <span className="text-secondary font-display font-black text-sm relative z-10">
                {metrics.tenderEvaluation.toString().padStart(2, "0")}
              </span>
              <div className="hidden sm:block absolute -right-3.5 top-[-1px] bottom-[-1px] w-4 bg-inherit border-t border-r border-emerald-100 rotate-45 translate-x-1.5 z-10 rounded-tr-sm"></div>
            </div>
            <span className="text-[10px] text-slate-500 mt-2 sm:mt-3.5 font-bold uppercase tracking-wider text-center">Evaluation</span>
          </div>

          {/* Phase 4: Signed */}
          <div className="flex-1 flex flex-col items-center">
            <div className="w-full h-11 bg-secondary text-white hover:bg-opacity-95 flex items-center justify-center rounded-r-lg sm:rounded-r-full relative transition-colors shadow-sm">
              <span className="font-display font-black text-sm relative z-10">
                {metrics.tenderSigned.toString().padStart(2, "0")}
              </span>
            </div>
            <span className="text-[10px] text-secondary mt-2 sm:mt-3.5 font-bold uppercase tracking-wider text-center">Contracts Signed</span>
          </div>

        </div>
      </div>
    </section>
  );
}
