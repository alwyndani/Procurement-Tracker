import React from "react";
import { TrendingUp, BadgeCheck, AlertTriangle, PlayCircle, Loader2, Briefcase } from "lucide-react";
import { DashboardMetrics } from "../types";
import { motion } from "motion/react";

interface MetricsGridProps {
  metrics: DashboardMetrics;
}

export default function MetricsGrid({ metrics }: MetricsGridProps) {
  const containerVariants = {
    hidden: { opacity: 0 },
    show: {
      opacity: 1,
      transition: {
        staggerChildren: 0.08,
      },
    },
  };

  const itemVariants = {
    hidden: { opacity: 0, y: 15 },
    show: { opacity: 1, y: 0, transition: { type: "spring", stiffness: 260, damping: 25 } },
  };

  // Safe division to prevent NaNs or infinities
  const expenditurePercentage = metrics.totalProjectCost > 0 
    ? ((metrics.expenditure / metrics.totalProjectCost) * 100).toFixed(1) 
    : "0.0";

  return (
    <motion.section 
      variants={containerVariants}
      initial="hidden"
      animate="show"
      className="grid grid-cols-2 lg:grid-cols-3 gap-4"
    >
      {/* KPI 1: Total Project Cost */}
      <motion.div 
        variants={itemVariants}
        className="bg-surface-container-lowest border border-slate-200 p-4 rounded-xl flex flex-col justify-between shadow-xs hover:border-primary-container transition-all"
      >
        <p className="font-sans text-xs font-semibold text-slate-500 uppercase tracking-wider">Total Project Cost</p>
        <div className="my-2">
          <h3 className="font-display text-2xl lg:text-3xl font-bold text-primary tracking-tight">
            ₹ {metrics.totalProjectCost.toLocaleString("en-IN")}
            <span className="text-xs font-mono font-medium ml-1 text-slate-400">Cr</span>
          </h3>
          <p className="text-[10px] sm:text-xs font-mono font-semibold text-slate-500 mt-0.5">
            $ {(metrics.totalProjectCost * 0.1205).toFixed(1)}M USD equivalent
          </p>
        </div>
        <div className="text-[11px] text-slate-500 flex items-center gap-1">
          <TrendingUp className="w-3.5 h-3.5 text-secondary flex-shrink-0" />
          <span className="font-medium text-secondary">Approved Value</span>
        </div>
      </motion.div>

      {/* KPI 2: Expenditure */}
      <motion.div 
        variants={itemVariants}
        className="bg-surface-container-lowest border border-slate-200 p-4 rounded-xl flex flex-col justify-between shadow-xs hover:border-primary-container transition-all"
      >
        <div className="flex justify-between items-start">
          <p className="font-sans text-xs font-semibold text-slate-500 uppercase tracking-wider">Expenditure</p>
          <span className="text-[11px] font-mono font-bold text-primary bg-primary-container/10 px-1.5 py-0.5 rounded">
            {expenditurePercentage}%
          </span>
        </div>
        <div className="my-2">
          <h3 className="font-display text-2xl lg:text-3xl font-bold text-primary tracking-tight">
            ₹ {metrics.expenditure.toLocaleString("en-IN")}
            <span className="text-xs font-mono font-medium ml-1 text-slate-400">Cr</span>
          </h3>
          <p className="text-[10px] sm:text-xs font-mono font-semibold text-slate-500 mt-0.5">
            $ {(metrics.expenditure * 0.1205).toFixed(1)}M USD equivalent
          </p>
        </div>
        <div className="w-full bg-slate-100 h-1.5 rounded-full overflow-hidden mt-1">
          <div 
            className="bg-primary h-full transition-all duration-500" 
            style={{ width: `${Math.min(100, parseFloat(expenditurePercentage))}%` }}
          ></div>
        </div>
      </motion.div>

      {/* KPI 3: Contracts Signed */}
      <motion.div 
        variants={itemVariants}
        className="bg-surface-container-lowest border border-slate-200 p-4 rounded-xl flex flex-col justify-between shadow-xs transition-all"
      >
        <p className="font-sans text-xs font-semibold text-slate-500 uppercase tracking-wider">Contracts Signed</p>
        <div className="flex items-end justify-between my-2">
          <h3 className="font-display text-3xl font-bold text-primary tracking-tight">
            {metrics.contractsSigned}
          </h3>
          <BadgeCheck className="w-6 h-6 text-secondary fill-secondary-container/30" />
        </div>
        <p className="text-[11px] text-slate-500 font-medium">Executed to date</p>
      </motion.div>

      {/* KPI 3.5: Total Contract Value */}
      <motion.div 
        variants={itemVariants}
        className="bg-surface-container-lowest border border-slate-200 p-4 rounded-xl flex flex-col justify-between shadow-xs hover:border-primary-container transition-all"
      >
        <p className="font-sans text-xs font-semibold text-slate-500 uppercase tracking-wider">Total Contract Value</p>
        <div className="my-2">
          <h3 className="font-display text-2xl lg:text-3xl font-bold text-primary tracking-tight">
            ₹ {metrics.totalContractValue.toLocaleString("en-IN")}
            <span className="text-xs font-mono font-medium ml-1 text-slate-400">Cr</span>
          </h3>
          <p className="text-[10px] sm:text-xs font-mono font-semibold text-slate-500 mt-0.5">
            $ {(metrics.totalContractValue * 0.1205).toFixed(1)}M USD equivalent
          </p>
        </div>
        <div className="text-[11px] text-slate-500 flex items-center gap-1">
          <Briefcase className="w-3.5 h-3.5 text-secondary flex-shrink-0" />
          <span className="font-medium text-slate-500 text-[10px]">Active agreements total</span>
        </div>
      </motion.div>

      {/* KPI 4: Tenders Live */}
      <motion.div 
        variants={itemVariants}
        className="bg-surface-container-lowest border border-slate-200 p-4 rounded-xl flex flex-col justify-between shadow-xs relative overflow-hidden"
      >
        <div className="absolute top-0 right-0 px-2.5 py-0.5 bg-secondary text-white text-[8px] font-mono tracking-widest font-bold rounded-bl flex items-center gap-1">
          <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-ping"></span>
          LIVE
        </div>
        <p className="font-sans text-xs font-semibold text-slate-500 uppercase tracking-wider">Tenders Live</p>
        <div className="my-2">
          <h3 className="font-display text-3xl font-bold text-primary tracking-tight">
            {metrics.tendersLive.toString().padStart(2, "0")}
          </h3>
        </div>
        <p className="text-[11px] text-slate-500 font-medium">Active bidding window</p>
      </motion.div>

      {/* KPI 5: Tenders Under Evaluation */}
      <motion.div 
        variants={itemVariants}
        className="bg-surface-container-lowest border border-slate-200 p-4 rounded-xl flex flex-col justify-between shadow-xs"
      >
        <p className="font-sans text-xs font-semibold text-slate-500 uppercase tracking-wider">Tenders Under Evaluation</p>
        <div className="flex items-center justify-between my-2">
          <h3 className="font-display text-3xl font-bold text-primary tracking-tight">
            {metrics.tendersUnderEvaluation.toString().padStart(2, "0")}
          </h3>
          <div className="flex gap-4">
            <div className="text-center border-r border-slate-100 pr-3">
              <p className="text-[9px] text-slate-400 uppercase font-mono font-bold tracking-wider">Tech</p>
              <p className="font-display text-lg font-bold text-primary">{metrics.evaluationTech}</p>
            </div>
            <div className="text-center">
              <p className="text-[9px] text-slate-400 uppercase font-mono font-bold tracking-wider">Fin</p>
              <p className="font-display text-lg font-bold text-on-secondary-container">{metrics.evaluationFin}</p>
            </div>
          </div>
        </div>
        <p className="text-[11px] text-slate-500 font-medium">Qualification screening active</p>
      </motion.div>

      {/* KPI 6: Critical Alerts */}
      <motion.div 
        variants={itemVariants}
        className="bg-error-container border border-red-200/40 p-4 rounded-xl shadow-xs col-span-2 lg:col-span-3 flex items-center justify-between"
      >
        <div>
          <p className="font-sans text-xs font-semibold text-on-error-container uppercase tracking-wider">Critical Alerts</p>
          <div className="my-1 flex items-baseline gap-1.5">
            <h3 className="font-display text-3xl font-black text-on-error-container tracking-tight">
              {metrics.criticalAlerts}
            </h3>
            <span className="text-xs text-red-700 font-medium">Immediate Actions</span>
          </div>
        </div>
        <div className="w-10 h-10 rounded-full bg-warning text-white flex items-center justify-center shadow-md animate-pulse">
          <AlertTriangle className="w-5 h-5" />
        </div>
      </motion.div>
    </motion.section>
  );
}
