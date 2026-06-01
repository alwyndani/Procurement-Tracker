import React, { useState, useEffect } from "react";
import { 
  ArrowLeft, Check, Save, Edit, X, RefreshCw, Calendar, 
  MapPin, Phone, Mail, FileText, Plus, AlertOctagon, 
  Trash2, AlertTriangle, Scale, HelpCircle, CheckCircle2, ShieldAlert
} from "lucide-react";
import { 
  KeraERPContract, KeraContractMilestone, KeraContractDeliverable, 
  KeraContractPayment, KeraContractAmendment, KeraManpowerMember, KeraManpowerReplacement
} from "../types";

export interface ContractDetailsProps {
  contract: KeraERPContract;
  onBack: () => void;
  onSaveContract: (updated: KeraERPContract) => void;
  onDeleteContract?: (id: string) => void;
  triggerToast: (msg: string) => void;
}

export default function ContractDetails({ contract, onBack, onSaveContract, onDeleteContract, triggerToast }: ContractDetailsProps) {
  // Navigation internal tabs - allow dynamic tab names such as manpower
  const [activeSubTab, setActiveSubTab] = useState<"general" | "guarantee" | "milestones" | "deliverables" | "payments" | "amendments" | "closure" | "manpower">("general");
  
  // Local mutable state
  const [current, setCurrent] = useState<KeraERPContract>({ ...contract });
  
  // Editing state for sections - initially Read-Only after save!
  const [isEditingTab, setIsEditingTab] = useState<{ [key: string]: boolean }>({
    general: false,
    guarantee: false,
    milestones: false,
    deliverables: false,
    payments: false,
    amendments: false,
    manpower: false,
    closure: false,
  });

  // Toggle editing state for Basic Information (Sec 1)
  const [isEditingBasic, setIsEditingBasic] = useState(false);

  // Popup confirmation & entire contract deletion modal states
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);

  // Core Audit Logs Array State
  const [auditLogs, setAuditLogs] = useState<{ id: string; timestamp: string; action: string; section: string; details: string }[]>(() => {
    return [
      { id: "log_init", timestamp: new Date(Date.now() - 36 * 3600 * 1000).toISOString().replace("T", " ").slice(0, 19), action: "Registry Opened", section: "ERP Core", details: "Contract details opened and initialized in read-only lock." }
    ];
  });

  const addAuditLog = (action: string, section: string, details: string) => {
    const newLog = {
      id: `log_${Date.now()}`,
      timestamp: new Date().toISOString().replace("T", " ").slice(0, 19),
      action,
      section,
      details
    };
    setAuditLogs(prev => [newLog, ...prev]);
  };

  // Selected amendment ID for dedicated creation / view form
  const [selectedAmendmentId, setSelectedAmendmentId] = useState<string | null>(null);

  useEffect(() => {
    setCurrent({ ...contract });
  }, [contract]);

  // Sync basic calculated values
  const handleCalculateTotalAmount = () => {
    const val = Number(current.contractValue) || 0;
    const gst = Number(current.gstAmount) || 0;
    setCurrent(prev => ({
      ...prev,
      totalContractAmount: val + gst
    }));
  };

  // Indian Rupee currency format (absolute numbers, e.g. ₹ 8.50 Lakhs / ₹ 2.45 Cr)
  const formatINR = (value?: number) => {
    if (value === undefined || value === null || isNaN(value)) return "₹ 0";
    if (value >= 10000000) {
      return `₹ ${(value / 10000000).toFixed(2)} Cr`;
    }
    return `₹ ${(value / 100000).toFixed(2)} Lakhs`;
  };

  // Helper relative date differences in days
  const getDaysDifference = (d1Str: string, d2Str: string): number => {
    if (!d1Str || !d2Str) return 0;
    const d1 = new Date(d1Str);
    const d2 = new Date(d2Str);
    const diffTime = d1.getTime() - d2.getTime();
    return Math.max(0, Math.ceil(diffTime / (1000 * 60 * 60 * 24)));
  };

  // Automatically compute delay days
  const calculateMilestoneDelay = (m: KeraContractMilestone): number => {
    const todayStr = new Date().toISOString().split("T")[0];
    if (m.actualDate) {
      // Completed, delayed relative to planned Date
      return getDaysDifference(m.actualDate, m.plannedDate);
    } else {
      // Pending, check if planned Date is exceeded relative to standard local time
      if (todayStr > m.plannedDate) {
        return getDaysDifference(todayStr, m.plannedDate);
      }
    }
    return 0;
  };

  // Check performance guarantee expiry (within 30 days)
  const isGuaranteeExpiring = () => {
    if (!current.guaranteeAvailable || !current.guaranteeValidityDate) return false;
    const today = new Date();
    const expiry = new Date(current.guaranteeValidityDate);
    const diffTime = expiry.getTime() - today.getTime();
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
    return diffDays > 0 && diffDays <= 30;
  };

  // Form Handlers
  const handleSaveAll = () => {
    onSaveContract(current);
    triggerToast("Contract master ledger successfully written to state storage!");
  };

  // MILESTONE CONTROLS
  const isTimeBasedConsultancy = 
    current.contractType?.toLowerCase().includes("time based") || 
    current.contractType?.toLowerCase().includes("time-based") ||
    current.categoryOfProcurement?.toLowerCase().includes("consultant");

  const renderActionBar = (tabKey: string, sectionTitle: string) => {
    const isEditing = isEditingTab[tabKey];
    return (
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 bg-slate-50 border border-slate-200/60 rounded-xl mb-4 font-sans">
        <div className="flex items-center gap-2">
          {isEditing ? (
            <span className="flex items-center gap-1.5 px-2.5 py-1 text-[9px] uppercase font-black tracking-widest bg-amber-50 border border-amber-250 text-amber-800 rounded-md animate-pulse">
              <span className="w-1.5 h-1.5 rounded-full bg-amber-500"></span>
              ✏️ Editing Active
            </span>
          ) : (
            <span className="flex items-center gap-1.5 px-2.5 py-1 text-[9px] uppercase font-black tracking-widest bg-slate-150 border border-slate-250 text-slate-700 rounded-md">
              <span className="w-1.5 h-1.5 rounded-full bg-slate-400"></span>
              🔒 Read Only (Saved)
            </span>
          )}
          <span className="text-[11px] text-slate-500 font-bold font-sans">
            {sectionTitle} Section Controls
          </span>
        </div>
        <div className="flex items-center gap-2">
          {!isEditing ? (
            <button
              type="button"
              onClick={() => {
                setIsEditingTab(prev => ({ ...prev, [tabKey]: true }));
                addAuditLog("Edit Unlocked", sectionTitle, `User opened the locking system for ${sectionTitle} ledger revisions.`);
              }}
              className="px-3.5 py-1.5 bg-sky-50 hover:bg-sky-100 text-sky-800 border border-sky-200 text-[10px] font-black uppercase tracking-wider rounded-lg flex items-center gap-1.5 transition-all cursor-pointer"
            >
              <Edit className="w-3 h-3 text-sky-600" />
              <span>Edit Section</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => {
                setIsEditingTab(prev => ({ ...prev, [tabKey]: false }));
                onSaveContract(current);
                addAuditLog("Committed & Saved", sectionTitle, `Changes applied to state system parameters.`);
                triggerToast(`${sectionTitle} section saved!`);
              }}
              className="px-3.5 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white text-[10px] font-black uppercase tracking-wider rounded-lg flex items-center gap-1.5 transition-all cursor-pointer shadow-3xs"
            >
              <Check className="w-3.5 h-3.5 text-emerald-300" />
              <span>Save Section</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => {
              addAuditLog("Excision Submitted", sectionTitle, `Requested delete action on active registry id "${current.id}".`);
              setShowDeleteConfirm(true);
            }}
            className="px-4 py-1.5 bg-rose-50 hover:bg-rose-100 text-rose-800 border border-rose-250 text-[10px] font-black uppercase tracking-wider rounded-lg flex items-center gap-1.5 transition-all cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5 text-rose-600" />
            <span>Delete Contract</span>
          </button>
        </div>
      </div>
    );
  };

  const handleAddMilestone = () => {
    const newMilestone: KeraContractMilestone = {
      id: `ms_${Date.now()}`,
      name: "",
      type: "Deliverable",
      plannedDate: new Date().toISOString().split("T")[0],
      status: "Pending",
      remarks: "",
      delayDays: 0,
      paymentPercentage: 0,
      value: 0
    };
    setCurrent(prev => ({
      ...prev,
      milestones: [...prev.milestones, newMilestone]
    }));
  };

  const handleUpdateMilestone = (id: string, field: keyof KeraContractMilestone, val: any) => {
    setCurrent(prev => {
      const updated = prev.milestones.map(m => {
        if (m.id === id) {
          const updatedM = { ...m, [field]: val };
          
          // Smart Auto Calculation for Milestone Amount from Payment Percentage (%)
          if (field === "paymentPercentage") {
            const pct = Number(val) || 0;
            const contractAmt = prev.totalContractAmount || prev.contractValue || 0;
            updatedM.value = Math.round(contractAmt * (pct / 100));
          }
          
          if (field === "value") {
            const numVal = Number(val) || 0;
            const contractAmt = prev.totalContractAmount || prev.contractValue || 0;
            if (contractAmt > 0) {
              updatedM.paymentPercentage = Math.round((numVal / contractAmt) * 1000) / 10;
            }
          }

          updatedM.delayDays = calculateMilestoneDelay(updatedM);
          
          if (field === "actualDate" || field === "plannedDate" || field === "status") {
            const todayStr = new Date().toISOString().split("T")[0];
            if (updatedM.status !== "Completed" && updatedM.status !== "Approved" && todayStr > updatedM.plannedDate) {
              updatedM.status = "Delayed";
            }
          }
          return updatedM;
        }
        return m;
      });
      return { ...prev, milestones: updated };
    });
  };

  const handleDeleteMilestone = (id: string) => {
    setCurrent(prev => ({
      ...prev,
      milestones: prev.milestones.filter(m => m.id !== id)
    }));
  };

  // DELIVERABLE CONTROLS
  const handleAddDeliverable = () => {
    const newDeliv: KeraContractDeliverable = {
      id: `deliv_${Date.now()}`,
      name: "",
      submissionDate: new Date().toISOString().split("T")[0],
      approvalDate: "",
      approvedBy: "",
      status: "Pending",
      fileName: "",
      returnDate: "",
      returnRemarks: ""
    };
    setCurrent(prev => ({
      ...prev,
      deliverables: [...prev.deliverables, newDeliv]
    }));
  };

  // Clone deliverable for Re-submission logic
  const handleResubmitDeliverable = (source: KeraContractDeliverable) => {
    const newDeliv: KeraContractDeliverable = {
      id: `deliv_resub_${Date.now()}`,
      name: `${source.name}`,
      submissionDate: new Date().toISOString().split("T")[0],
      approvalDate: "",
      approvedBy: "",
      status: "Submitted",
      fileName: source.fileName ? `Resub_${source.fileName}` : "",
      returnDate: "",
      returnRemarks: ""
    };
    setCurrent(prev => ({
      ...prev,
      deliverables: [...prev.deliverables, newDeliv]
    }));
    triggerToast(`New submission entry created under deliverable "${source.name}"!`);
    addAuditLog("Re-submission Spawned", "Deliverable Audit", `Created Resubmission entry for deliverable "${source.name}" to satisfy audit timelines.`);
  };

  const handleUpdateDeliverable = (id: string, field: keyof KeraContractDeliverable, val: any) => {
    setCurrent(prev => {
      const updated = prev.deliverables.map(d => {
        if (d.id === id) {
          return { ...d, [field]: val };
        }
        return d;
      });
      return { ...prev, deliverables: updated };
    });
  };

  const handleDeleteDeliverable = (id: string) => {
    setCurrent(prev => ({
      ...prev,
      deliverables: prev.deliverables.filter(d => d.id !== id)
    }));
  };

  // PAYMENT / INVOICE CONTROLS
  const handleAddPayment = () => {
    const newPay: KeraContractPayment = {
      id: `pay_${Date.now()}`,
      invoiceNumber: `INV-${Date.now().toString().slice(-4)}`,
      invoiceDate: new Date().toISOString().split("T")[0],
      invoiceAmount: 0,
      gstAmount: 0,
      totalInvoiceAmount: 0,
      dueDate: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString().split("T")[0],
      paymentStatus: "Invoice Raised",
      retentionAmount: 0,
      tdsDeduction: 0
    };
    setCurrent(prev => ({
      ...prev,
      payments: [...prev.payments, newPay]
    }));
  };

  const handleUpdatePayment = (id: string, field: keyof KeraContractPayment, val: any) => {
    setCurrent(prev => {
      const updated = prev.payments.map(p => {
        if (p.id === id) {
          const updatedPay = { ...p, [field]: val };
          
          if (field === "invoiceAmount" || field === "gstAmount") {
            const amt = Number(updatedPay.invoiceAmount) || 0;
            const gst = Number(updatedPay.gstAmount) || 0;
            updatedPay.totalInvoiceAmount = amt + gst;
          }

          if (field === "paidAmount") {
            const paid = Number(val) || 0;
            if (paid >= updatedPay.totalInvoiceAmount) {
              updatedPay.paymentStatus = "Paid";
            } else if (paid > 0) {
              updatedPay.paymentStatus = "Partially Paid";
            }
          }

          return updatedPay;
        }
        return p;
      });
      return { ...prev, payments: updated };
    });
  };

  const handleDeletePayment = (id: string) => {
    setCurrent(prev => ({
      ...prev,
      payments: prev.payments.filter(p => p.id !== id)
    }));
  };

  // AMENDMENT CONTROLS
  const handleAddAmendment = () => {
    const newId = `am_${Date.now()}`;
    const newAmend: KeraContractAmendment = {
      id: newId,
      number: `AM-${current.amendments.length + 1}`,
      date: new Date().toISOString().split("T")[0],
      value: current.totalContractAmount || current.contractValue,
      endDate: current.endDate || "",
      reason: "",
      extensionPeriodDays: 0,
      // Default dynamic builders
      amendmentTypes: ["Time"],
      daysExtension: 30,
      prevEndDate: current.endDate || "",
      newEndDate: new Date(Date.parse(current.endDate || Date()) + 30*24*3600*1000).toISOString().split("T")[0],
      extensionReason: "General extension",
      amountChange: 0,
      gstChange: 0,
      financialRemarks: "",
      scopeChangeType: "",
      scopeDetails: "",
      scopeTimeImplication: false,
      scopeFinancialImplication: false,
      supportingDocName: ""
    };
    setCurrent(prev => ({
      ...prev,
      amendments: [...prev.amendments, newAmend]
    }));
    setSelectedAmendmentId(newId);
  };

  const handleUpdateAmendment = (id: string, field: keyof KeraContractAmendment, val: any) => {
    setCurrent(prev => {
      const updated = prev.amendments.map(am => {
        if (am.id === id) {
          const updatedAm = { ...am, [field]: val };
          
          if (field === "endDate" && current.endDate) {
            updatedAm.extensionPeriodDays = getDaysDifference(updatedAm.endDate, current.endDate);
          }
          return updatedAm;
        }
        return am;
      });
      return { ...prev, amendments: updated };
    });
  };

  const handleApplyAmendment = (am: KeraContractAmendment) => {
    setCurrent(prev => ({
      ...prev,
      totalContractAmount: am.value,
      contractValue: Math.round(am.value / 1.18),
      gstAmount: Math.round(am.value - (am.value / 1.18)),
      endDate: am.endDate,
      status: "Extended"
    }));
    triggerToast(`Amendment ${am.number} applied successfully! Contract variables revised.`);
    addAuditLog("Amendment Implemented", "Amendments & Scope", `Variation Order ${am.number} triggered. Completion target extended to ${am.endDate}. Revised Outlay ₹${am.value.toLocaleString()}.`);
  };

  const handleDeleteAmendment = (id: string) => {
    setCurrent(prev => ({
      ...prev,
      amendments: prev.amendments.filter(am => am.id !== id)
    }));
    if (selectedAmendmentId === id) setSelectedAmendmentId(null);
  };

  // MANPOWER CONTROLS
  const handleAddManpower = () => {
    const newMan: KeraManpowerMember = {
      id: `man_${Date.now()}`,
      position: "",
      maxScore: 100,
      proposedCv: "",
      marks: 0,
      joiningStatus: "Not Joined",
      replacements: []
    };
    setCurrent(prev => ({
      ...prev,
      manpowerRegister: [...(prev.manpowerRegister || []), newMan]
    }));
  };

  const handleUpdateManpower = (id: string, field: keyof KeraManpowerMember, val: any) => {
    setCurrent(prev => {
      const updated = (prev.manpowerRegister || []).map(m => {
        if (m.id === id) {
          return { ...m, [field]: val };
        }
        return m;
      });
      return { ...prev, manpowerRegister: updated };
    });
  };

  const handleDeleteManpower = (id: string) => {
    setCurrent(prev => ({
      ...prev,
      manpowerRegister: (prev.manpowerRegister || []).filter(m => m.id !== id)
    }));
  };

  const handleAddReplacement = (manpowerId: string) => {
    setCurrent(prev => {
      const updated = (prev.manpowerRegister || []).map(m => {
        if (m.id === manpowerId) {
          const newRep: KeraManpowerReplacement = {
            id: `rep_${Date.now()}`,
            replacementCv: "",
            marks: 0,
            joiningStatus: "Not Joined",
            status: "Pending approval"
          };
          return {
            ...m,
            replacements: [...(m.replacements || []), newRep]
          };
        }
        return m;
      });
      return { ...prev, manpowerRegister: updated };
    });
  };

  const handleUpdateReplacement = (manpowerId: string, repId: string, field: keyof KeraManpowerReplacement, val: any) => {
    setCurrent(prev => {
      const updated = (prev.manpowerRegister || []).map(m => {
        if (m.id === manpowerId) {
          const reps = (m.replacements || []).map(r => {
            if (r.id === repId) {
              const updatedR = { ...r, [field]: val };
              if (field === "marks") {
                const repMarks = Number(val) || 0;
                if (repMarks >= m.marks) {
                  updatedR.status = "Approved";
                } else {
                  updatedR.status = "Pending approval";
                }
              }
              return updatedR;
            }
            return r;
          });
          return { ...m, replacements: reps };
        }
        return m;
      });
      return { ...prev, manpowerRegister: updated };
    });
  };

  const handleDeleteReplacement = (manpowerId: string, repId: string) => {
    setCurrent(prev => {
      const updated = (prev.manpowerRegister || []).map(m => {
        if (m.id === manpowerId) {
          return {
            ...m,
            replacements: (m.replacements || []).filter(r => r.id !== repId)
          };
        }
        return m;
      });
      return { ...prev, manpowerRegister: updated };
    });
  };

  // FINANCIAL PERFORMANCE OVERALL COMPUTATION
  const computedPaid = current.payments.reduce((sum, p) => sum + (p.paidAmount || 0), 0);
  const computedInvoiceRaised = current.payments.reduce((sum, p) => sum + (p.totalInvoiceAmount || 0), 0);
  const remainingValue = (current.totalContractAmount || current.contractValue || 0) - computedPaid;
  const utilizationPercent = current.totalContractAmount ? ((computedPaid / current.totalContractAmount) * 105).toFixed(1) : "0";
  const overpaymentRisk = computedInvoiceRaised > (current.totalContractAmount || 0);

  return (
    <div className="space-y-4">
      
      {/* Detail view header bar */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between pb-3 border-b border-slate-200">
        <div className="flex items-center gap-3">
          <button 
            type="button"
            onClick={onBack}
            className="p-1.5 hover:bg-slate-100 rounded-lg border border-slate-200 text-slate-600 transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-[10px] uppercase font-mono font-bold tracking-widest text-slate-400">Master Record Console</span>
              <span className={`px-2 py-0.5 rounded-full border text-[9px] font-black tracking-wide ${
                current.status === "Active" ? "bg-emerald-50 text-emerald-800 border-emerald-200" :
                current.status === "Terminated" ? "bg-rose-50 text-rose-800 border-rose-250" : "bg-slate-100 border-slate-300"
              }`}>
                {current.status}
              </span>
            </div>
            <h2 className="text-sm font-semibold text-slate-900 font-sans tracking-tight leading-none mt-1">
              {current.contractNumber} / {current.packageName}
            </h2>
          </div>
        </div>

        {/* Global Save Trigger Button */}
        <div className="flex items-center gap-2 mt-3 sm:mt-0">
          <button
            type="button"
            onClick={handleSaveAll}
            className="px-3.5 py-1.5 bg-indigo-650 hover:bg-indigo-750 text-white text-[11px] font-black uppercase tracking-wider rounded-lg flex items-center gap-1.5 transition-all cursor-pointer shadow-sm"
          >
            <Save className="w-3.5 h-3.5 text-emerald-400" />
            <span>Save Ledger Changes</span>
          </button>
        </div>
      </div>

      {/* Expiry / Alarms Indicators banner */}
      {(isGuaranteeExpiring() || overpaymentRisk) && (
        <div className="p-3 bg-rose-50 border border-rose-200 text-rose-800 rounded-lg flex items-start gap-2.5 font-sans">
          <ShieldAlert className="w-4.5 h-4.5 text-rose-600 mt-0.5 flex-shrink-0" />
          <div className="space-y-0.5 text-xs">
            <span className="font-extrabold block">CRITICAL INTEGRITY ALERTS:</span>
            {isGuaranteeExpiring() && <span className="block">• [GUARANTEE EXPIRY] Performance Bank Guarantee validation dates expire soon! Please request renewal.</span>}
            {overpaymentRisk && <span className="block">• [OVERPAYMENT EXPOSURE] Aggregate invoice balances processed (₹{(computedInvoiceRaised/100000).toFixed(2)} Lakhs) exceed initial contracted reserves!</span>}
          </div>
        </div>
      )}

      {/* Tabs Menu navigation */}
      <div className="flex bg-slate-100 p-1 rounded-xl gap-1 border border-slate-200 select-none overflow-x-auto no-scrollbar">
        <button
          onClick={() => setActiveSubTab("general")}
          className={`flex-1 min-w-[125px] text-center py-2 text-xs font-bold rounded-lg transition-all cursor-pointer ${activeSubTab === "general" ? "bg-white text-primary shadow-2xs border-b-2 border-primary" : "text-slate-600 hover:text-primary hover:bg-slate-50"}`}
        >
          1. Basic Contract Info
        </button>
        <button
          onClick={() => setActiveSubTab("guarantee")}
          className={`flex-1 min-w-[125px] text-center py-2 text-xs font-bold rounded-lg transition-all cursor-pointer ${activeSubTab === "guarantee" ? "bg-white text-primary shadow-2xs border-b-2 border-primary" : "text-slate-600 hover:text-primary hover:bg-slate-50"}`}
        >
          2. Guarantee & Securities
        </button>
        <button
          onClick={() => setActiveSubTab("milestones")}
          className={`flex-1 min-w-[125px] text-center py-2 text-xs font-bold rounded-lg transition-all cursor-pointer ${activeSubTab === "milestones" ? "bg-white text-primary shadow-2xs border-b-2 border-primary" : "text-slate-600 hover:text-primary hover:bg-slate-50"}`}
        >
          3. Milestones Ledger
        </button>
        <button
          onClick={() => setActiveSubTab("deliverables")}
          className={`flex-1 min-w-[125px] text-center py-2 text-xs font-bold rounded-lg transition-all cursor-pointer ${activeSubTab === "deliverables" ? "bg-white text-primary shadow-2xs border-b-2 border-primary" : "text-slate-600 hover:text-primary hover:bg-slate-50"}`}
        >
          4. Deliverables Audit
        </button>
        <button
          onClick={() => setActiveSubTab("payments")}
          className={`flex-1 min-w-[125px] text-center py-2 text-xs font-bold rounded-lg transition-all cursor-pointer ${activeSubTab === "payments" ? "bg-white text-primary shadow-2xs border-b-2 border-primary" : "text-slate-600 hover:text-primary hover:bg-slate-50"}`}
        >
          5. Payments Ledger
        </button>
        <button
          onClick={() => setActiveSubTab("amendments")}
          className={`flex-1 min-w-[125px] text-center py-2 text-xs font-bold rounded-lg transition-all cursor-pointer ${activeSubTab === "amendments" ? "bg-white text-primary shadow-2xs border-b-2 border-primary" : "text-slate-600 hover:text-primary hover:bg-slate-50"}`}
        >
          6. Amendments / Scope
        </button>
        {isTimeBasedConsultancy && (
          <button
            onClick={() => setActiveSubTab("manpower")}
            className={`flex-1 min-w-[135px] text-center py-2 text-xs font-bold rounded-lg transition-all cursor-pointer bg-red-50/50 ${activeSubTab === "manpower" ? "bg-white text-primary shadow-2xs border-b-2 border-primary" : "text-slate-600 hover:text-primary hover:bg-slate-50"}`}
          >
            👥 7. Manpower deployment
          </button>
        )}
        <button
          onClick={() => setActiveSubTab("closure")}
          className={`flex-1 min-w-[125px] text-center py-2 text-xs font-bold rounded-lg transition-all cursor-pointer ${activeSubTab === "closure" ? "bg-white text-primary shadow-2xs border-b-2 border-primary" : "text-slate-600 hover:text-primary hover:bg-slate-50"}`}
        >
          🏁 {isTimeBasedConsultancy ? "8. Lifecycle Closure" : "7. Lifecycle Closure"}
        </button>
      </div>

      {/* TAB CONTENT GRID */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-xs min-h-[300px]">
        
        {/* SUBTAB 1: GENERAL */}
        {activeSubTab === "general" && (
          <div className="space-y-6">
            <div className="flex justify-between items-center border-b border-slate-100 pb-2">
              <h3 className="text-xs font-extrabold text-slate-900 uppercase">Section 1: Basic Contract Information</h3>
              <button
                type="button"
                onClick={() => setIsEditingBasic(!isEditingBasic)}
                className="px-2.5 py-1 bg-slate-100 hover:bg-slate-200 text-slate-800 text-[10px] font-bold rounded-md flex items-center gap-1 cursor-pointer transition-all border border-slate-250"
              >
                {isEditingBasic ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Edit className="w-3.5 h-3.5 text-slate-600" />}
                <span>{isEditingBasic ? "Finish Editing" : "✏️ Modify Basic fields"}</span>
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 font-sans">
              
              {/* Left Column: Read Only fields synchronised from Procurement module */}
              <div className="space-y-3.5 p-3.5 bg-slate-50/50 rounded-xl border border-slate-200">
                <span className="block text-[10px] uppercase font-bold tracking-wider text-slate-450 border-b border-slate-100 pb-1">Fetched Procurement Award Core</span>
                
                <div>
                  <label className="text-[10px] text-slate-500 font-bold uppercase">Linked Package / Scope Title</label>
                  <p className="text-xs font-semibold text-slate-800 mt-0.5">{current.packageName || "N/A"}</p>
                </div>
                <div>
                  <label className="text-[10px] text-slate-500 font-bold uppercase">Primary Tender Reference</label>
                  <p className="text-xs font-mono font-medium text-slate-800 mt-0.5">{current.tenderRefNumber || "N/A"}</p>
                </div>
                <div>
                  <label className="text-[10px] text-slate-500 font-bold uppercase">Sector Component</label>
                  <p className="text-xs font-semibold text-slate-800 mt-0.5">{current.component || "N/A"}</p>
                </div>
                <div>
                  <label className="text-[10px] text-slate-500 font-bold uppercase">Procurement Classification & Method</label>
                  <p className="text-xs font-semibold text-indigo-805 mt-0.5">
                    {current.categoryOfProcurement || "Goods"} - <span className="font-mono font-bold">{current.procurementMethod || "RFQ"}</span>
                  </p>
                </div>
                <div>
                  <label className="text-[10px] text-slate-500 font-bold uppercase">Awarded L1 Bidder / Contractor</label>
                  <p className="text-xs font-black text-slate-900 mt-0.5">{current.contractorName || "N/A"}</p>
                </div>
              </div>

              {/* Right Column: Editable Basic values */}
              <div className="space-y-4">
                <span className="block text-[10px] uppercase font-bold tracking-wider text-slate-450 border-b border-slate-100 pb-1">Configure Sign-off Details</span>
                
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div>
                    <label className="block text-[10px] font-bold text-slate-500 uppercase">Contract Registry ID</label>
                    <input 
                      type="text" 
                      value={current.contractNumber}
                      onChange={e => setCurrent({...current, contractNumber: e.target.value})}
                      disabled={!isEditingBasic}
                      className="w-full mt-1 border border-slate-350 rounded px-2.5 py-1.5 focus:outline-none text-[11px] font-mono font-bold"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold text-slate-500 uppercase">Contract Payment Type</label>
                    <select
                      value={current.contractType}
                      onChange={e => setCurrent({...current, contractType: e.target.value})}
                      disabled={!isEditingBasic}
                      className="w-full mt-1 border border-slate-350 rounded px-2.5 py-1.5 bg-white text-[11px] font-bold text-slate-800"
                    >
                      <option value="Lump Sum">Lump Sum</option>
                      <option value="Time Based">Time Based</option>
                      <option value="Item Rate">Item Rate</option>
                      <option value="Turnkey">Turnkey</option>
                      <option value="EPC">EPC</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                  <div>
                    <label className="block text-[10px] font-bold text-slate-500 uppercase">Contract Value (Excl GST)</label>
                    <input 
                      type="number" 
                      value={current.contractValue}
                      onChange={e => setCurrent({...current, contractValue: Number(e.target.value)})}
                      onBlur={handleCalculateTotalAmount}
                      disabled={!isEditingBasic}
                      className="w-full mt-1 border border-slate-350 rounded px-2.5 py-1.5 focus:outline-none text-[11px] font-mono font-medium"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold text-slate-500 uppercase">GST Surcharge</label>
                    <input 
                      type="number" 
                      value={current.gstAmount || 0}
                      onChange={e => setCurrent({...current, gstAmount: Number(e.target.value)})}
                      onBlur={handleCalculateTotalAmount}
                      disabled={!isEditingBasic}
                      className="w-full mt-1 border border-slate-350 rounded px-2.5 py-1.5 focus:outline-none text-[11px] font-mono font-slate-700"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold text-slate-500 uppercase">Commited Value (Incl GST)</label>
                    <p className="mt-2.5 text-xs font-mono font-black text-slate-900 border-b border-dashed border-slate-300 pb-1">
                      {formatINR(current.totalContractAmount)}
                    </p>
                  </div>
                </div>

                {/* Calendar sign dates */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                  <div>
                    <label className="block text-[10px] font-bold text-slate-500 uppercase">Agreement Date</label>
                    <input 
                      type="date" 
                      value={current.agreementDate || ""}
                      onChange={e => setCurrent({...current, agreementDate: e.target.value})}
                      disabled={!isEditingBasic}
                      className="w-full mt-1 border border-slate-350 rounded px-2 py-1 focus:outline-none text-[10px] font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold text-slate-500 uppercase">Start Date</label>
                    <input 
                      type="date" 
                      value={current.startDate || ""}
                      onChange={e => setCurrent({...current, startDate: e.target.value})}
                      disabled={!isEditingBasic}
                      className="w-full mt-1 border border-slate-350 rounded px-2 py-1 focus:outline-none text-[10px] font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold text-slate-500 uppercase">End Date</label>
                    <input 
                      type="date" 
                      value={current.endDate || ""}
                      onChange={e => setCurrent({...current, endDate: e.target.value})}
                      disabled={!isEditingBasic}
                      className="w-full mt-1 border border-slate-350 rounded px-2 py-1 focus:outline-none text-[10px] font-mono"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 pt-1.5">
                  <div>
                    <label className="block text-[10px] font-bold text-slate-500 uppercase">Defect Liability Period (Works ONLY)</label>
                    <div className="flex items-center gap-1 mt-1">
                      <input 
                        type="number" 
                        placeholder="e.g. 12"
                        value={current.defectLiabilityPeriodMonths || ""}
                        onChange={e => setCurrent({...current, defectLiabilityPeriodMonths: Number(e.target.value)})}
                        disabled={!isEditingBasic}
                        className="w-16 border border-slate-350 rounded px-2.5 py-1 focus:outline-none text-xs text-center font-mono"
                      />
                      <span className="text-[11px] text-slate-500 font-bold">Months</span>
                    </div>
                  </div>
                </div>

              </div>

            </div>

            {/* Contractor physical contact settings */}
            <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl font-sans text-xs space-y-3.5">
              <span className="text-[10px] uppercase font-black text-slate-450 tracking-wider">Contractor Delivery Address & Communications</span>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div>
                  <label className="block text-[9px] uppercase font-bold text-slate-400">Postal physical location Address</label>
                  <textarea 
                    rows={2}
                    placeholder="Physical address for correspondence..."
                    value={current.address || ""}
                    onChange={e => setCurrent({...current, address: e.target.value})}
                    disabled={!isEditingBasic}
                    className="w-full mt-1 border border-slate-300 rounded px-2 py-1.5 text-xs text-slate-800"
                  />
                </div>
                <div>
                  <label className="block text-[9px] uppercase font-bold text-slate-400">Official Electronic Email</label>
                  <input 
                    type="email" 
                    placeholder="e.g. director@contractor.com"
                    value={current.email || ""}
                    onChange={e => setCurrent({...current, email: e.target.value})}
                    disabled={!isEditingBasic}
                    className="w-full mt-1 border border-slate-300 rounded px-2.5 py-1.5 text-xs text-slate-800"
                  />
                </div>
                <div>
                  <label className="block text-[9px] uppercase font-bold text-slate-400">Registered Telephone Contact</label>
                  <input 
                    type="text" 
                    placeholder="e.g. +91 94475 22001"
                    value={current.phone || ""}
                    onChange={e => setCurrent({...current, phone: e.target.value})}
                    disabled={!isEditingBasic}
                    className="w-full mt-1 border border-slate-300 rounded px-2.5 py-1.5 text-xs text-slate-800"
                  />
                </div>
              </div>
            </div>
          </div>
        )}

        {/* SUBTAB 2: GUARANTEE */}
        {activeSubTab === "guarantee" && (
          <div className="space-y-6">
            <div className="border-b border-slate-100 pb-2">
              <h3 className="text-xs font-extrabold text-slate-900 uppercase">Section 2: Performance Guarantee & Securities</h3>
            </div>

            <div className="space-y-4 font-sans">
              
              {/* Checkbox trigger: Security Active */}
              <label className="flex items-center gap-2.5 cursor-pointer font-bold select-none text-xs">
                <input
                  type="checkbox"
                  checked={current.guaranteeAvailable || false}
                  onChange={e => setCurrent({...current, guaranteeAvailable: e.target.checked})}
                  className="w-4 h-4 text-primary border-slate-350 rounded focus:ring-primary"
                />
                <span className="text-slate-800 text-xs">Performance Security/Guarantee Availed with KERA?</span>
              </label>

              {current.guaranteeAvailable && (
                <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl gap-4 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 animate-in fade-in-25 duration-100">
                  
                  <div>
                    <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">Type of Performance Security <span className="text-red-500">*</span></label>
                    <select
                      value={current.guaranteeType || ""}
                      onChange={e => setCurrent({...current, guaranteeType: e.target.value as any})}
                      className="w-full border border-slate-350 bg-white rounded px-2.5 py-1.5 text-[11px] font-bold text-slate-800"
                    >
                      <option value="">-- Choose Type --</option>
                      <option value="Bank Guarantee">Bank Guarantee (BG)</option>
                      <option value="Insurance Guarantee">Insurance Guarantee</option>
                      <option value="Security Deposit">Direct Security Deposit</option>
                      <option value="Performance Bond">Performance Bond</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">Guarantee Bond Number <span className="text-red-500">*</span></label>
                    <input 
                      type="text" 
                      placeholder="e.g. BG-SBI-2026-904"
                      value={current.guaranteeNumber || ""}
                      onChange={e => setCurrent({...current, guaranteeNumber: e.target.value})}
                      className="w-full border border-slate-350 rounded px-2.5 py-1.5 focus:outline-none text-[11px] font-mono"
                    />
                  </div>

                  <div>
                    <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">Guarantee Value Amount (₹) <span className="text-red-500">*</span></label>
                    <input 
                      type="number" 
                      placeholder="Security amount..."
                      value={current.guaranteeAmount || ""}
                      onChange={e => setCurrent({...current, guaranteeAmount: Number(e.target.value)})}
                      className="w-full border border-slate-350 rounded px-2.5 py-1.5 focus:outline-none text-[11px] font-mono"
                    />
                  </div>

                  <div>
                    <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">Security Validity Expiry <span className="text-red-500">*</span></label>
                    <input 
                      type="date" 
                      value={current.guaranteeValidityDate || ""}
                      onChange={e => setCurrent({...current, guaranteeValidityDate: e.target.value})}
                      className="w-full border border-slate-350 rounded px-2.5 py-1.5 focus:outline-none text-[11px]"
                    />
                  </div>

                  <div>
                    <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">Issuing Bank/Insurer <span className="text-red-500">*</span></label>
                    <input 
                      type="text" 
                      placeholder="e.g. SBI Main Branch, Trivandrum"
                      value={current.guaranteeBank || ""}
                      onChange={e => setCurrent({...current, guaranteeBank: e.target.value})}
                      className="w-full border border-slate-350 rounded px-2.5 py-1.5 focus:outline-none text-[11px]"
                    />
                  </div>

                  <div className="flex items-center pt-5">
                    <label className="flex items-center gap-2 cursor-pointer font-bold text-[11px] text-slate-700">
                      <input 
                        type="checkbox" 
                        checked={current.guaranteeAdditionalDeposit || false}
                        onChange={e => setCurrent({...current, guaranteeAdditionalDeposit: e.target.checked})}
                        className="w-4 h-4 text-primary border-slate-350 rounded focus:ring-primary"
                      />
                      <span>Additional Security Deposit (ASD) enforced?</span>
                    </label>
                  </div>

                </div>
              )}

              {/* Security Alerts and Reminders explanation */}
              <div className="p-3 bg-indigo-50 border border-indigo-100/80 rounded-xl space-y-1.5">
                <span className="text-[9px] tracking-widest uppercase font-mono font-bold text-indigo-700 block">Performance Guarantee Expiry reminder service</span>
                <p className="text-[11px] text-slate-600 leading-relaxed">
                  KERA ERP audit rules run automatic scans for security expirations. When the guarantee expiry date is within <strong>30 days</strong> of scheduling, active dashboard compliance banners are generated automatically to prompt the contract supervisor for refund or BG renewal.
                </p>
              </div>

            </div>
          </div>
        )}

        {/* SUBTAB 3: MILESTONES */}
        {activeSubTab === "milestones" && (
          <div className="space-y-6">
            <div className="flex justify-between items-center border-b border-slate-100 pb-2">
              <h3 className="text-xs font-extrabold text-slate-900 uppercase">Section 3: Contract Milestones Tracker</h3>
              {isEditingTab.milestones && (
                <button
                  type="button"
                  onClick={handleAddMilestone}
                  className="px-3 py-1 bg-primary hover:bg-slate-950 text-emerald-400 hover:text-white text-[10px] font-black uppercase tracking-wider rounded-lg flex items-center gap-1 cursor-pointer transition-all shadow-3xs"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add Milestone</span>
                </button>
              )}
            </div>

            {renderActionBar("milestones", "Milestones Ledger")}

            {/* Smart Milestones Auto Balance Stats Panel */}
            {(() => {
              const totalMilsPct = current.milestones.reduce((acc, m) => acc + (m.paymentPercentage || 0), 0);
              const remainingMilsPct = Math.max(0, 100 - totalMilsPct);
              const exceedsLimit = totalMilsPct > 100;

              return (
                <div className="space-y-4 font-sans text-xs">
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div className="p-3 bg-slate-50 border border-slate-200/60 rounded-xl">
                      <span className="block text-slate-500 font-bold uppercase text-[9px]">Sum of Milestone Payment %</span>
                      <span className="block text-[17px] font-black font-mono text-slate-900 mt-1">{totalMilsPct.toFixed(1)} %</span>
                    </div>

                    <div className="p-3 bg-slate-50 border border-slate-200/60 rounded-xl">
                      <span className="block text-slate-500 font-bold uppercase text-[9px]">Remaining Milestone %</span>
                      <span className="block text-[17px] font-black font-mono text-indigo-700 mt-1">{remainingMilsPct.toFixed(1)} %</span>
                    </div>

                    <div className="p-3 bg-slate-50 border border-slate-200/60 rounded-xl">
                      <span className="block text-slate-500 font-bold uppercase text-[9px]">Validation Cap Limit</span>
                      <span className="block text-[17px] font-black font-mono text-emerald-700 mt-1">100.0 % Maximum</span>
                    </div>
                  </div>

                  {exceedsLimit && (
                    <div className="p-3.5 bg-rose-50 border border-rose-200 rounded-xl text-rose-800 font-bold flex items-center gap-2.5 animate-bounce">
                      <AlertTriangle className="w-4 h-4 text-rose-600 flex-shrink-0" />
                      <div>
                        <span className="block text-xs uppercase font-black tracking-wide">Validation Rule Violation:</span>
                        <p className="font-semibold text-[11px] text-rose-750">Total milestone payment exceeds contract value.</p>
                      </div>
                    </div>
                  )}
                </div>
              );
            })()}

            <div className="space-y-4">
              <div className="overflow-x-auto text-[11px] border border-slate-205 rounded-xl font-sans">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-slate-50 text-slate-500 uppercase tracking-wider text-[9px] font-black border-b border-slate-200">
                      <th className="p-3 w-10 text-center">Sl.No</th>
                      <th className="p-3">Milestone Name</th>
                      <th className="p-3" style={{width: '120px'}}>Milestone Type</th>
                      <th className="p-3" style={{width: '110px'}}>Planned Date</th>
                      <th className="p-3 px-3 text-right" style={{width: '95px'}}>Payment %</th>
                      <th className="p-3 px-4 text-right" style={{width: '135px'}}>Milestone Amount</th>
                      <th className="p-3" style={{width: '110px'}}>Actual Completion Date</th>
                      <th className="p-3 text-center" style={{width: '115px'}}>Status</th>
                      <th className="p-3 text-center w-10">Delete</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {current.milestones.length === 0 ? (
                      <tr>
                        <td colSpan={9} className="p-8 text-center text-slate-400 font-medium whitespace-normal">
                          No milestones added yet. Unlock the controls panel above to begin adding milestones.
                        </td>
                      </tr>
                    ) : (
                      current.milestones.map((m, idx) => (
                        <tr key={m.id} className="hover:bg-slate-50/50">
                          <td className="p-3 text-center text-slate-400 font-mono">{idx + 1}</td>
                          <td className="p-3">
                            <input 
                              type="text" 
                              placeholder="Milestone title... (e.g., General Kick-off, Final hand-over)"
                              value={m.name}
                              disabled={!isEditingTab.milestones}
                              onChange={e => handleUpdateMilestone(m.id, "name", e.target.value)}
                              className="w-full border-b border-transparent hover:border-slate-300 focus:border-primary focus:outline-none bg-transparent py-1 font-bold text-slate-800 disabled:opacity-85"
                            />
                            <input 
                              type="text" 
                              placeholder="Remarks/verification reference..."
                              value={m.remarks || ""}
                              disabled={!isEditingTab.milestones}
                              onChange={e => handleUpdateMilestone(m.id, "remarks", e.target.value)}
                              className="w-full border-none focus:outline-none bg-transparent py-0.5 text-[9px] text-slate-450 font-mono mt-0.5 disabled:opacity-85"
                            />
                          </td>
                          <td className="p-3">
                            <select
                              value={m.type}
                              disabled={!isEditingTab.milestones}
                              onChange={e => handleUpdateMilestone(m.id, "type", e.target.value as any)}
                              className="w-full border border-slate-200 rounded px-1.5 py-1 bg-white disabled:opacity-85 disabled:bg-slate-50"
                            >
                              <option value="Deliverable">Deliverable</option>
                              <option value="Payment Linked">Payment Linked</option>
                              <option value="Time Linked">Time Linked</option>
                            </select>
                          </td>
                          <td className="p-3">
                            <input 
                              type="date" 
                              value={m.plannedDate}
                              disabled={!isEditingTab.milestones}
                              onChange={e => handleUpdateMilestone(m.id, "plannedDate", e.target.value)}
                              className="w-full border border-slate-200 rounded px-1.5 py-0.5 font-mono disabled:opacity-85 disabled:bg-slate-50"
                            />
                          </td>
                          <td className="p-3">
                            <input 
                              type="number" 
                              min="0"
                              max="100"
                              step="0.1"
                              placeholder="%"
                              value={m.paymentPercentage || ""}
                              disabled={!isEditingTab.milestones}
                              onChange={e => handleUpdateMilestone(m.id, "paymentPercentage", Number(e.target.value))}
                              className="w-full text-right border border-slate-200 rounded px-1.5 py-0.5 font-mono font-bold text-slate-700 disabled:opacity-85 disabled:bg-slate-50"
                            />
                          </td>
                          <td className="p-3">
                            <input 
                              type="number" 
                              placeholder="₹"
                              value={m.value || ""}
                              disabled={!isEditingTab.milestones}
                              onChange={e => handleUpdateMilestone(m.id, "value", Number(e.target.value))}
                              className="w-full text-right border border-slate-200 rounded px-1.5 py-0.5 font-mono text-emerald-800 disabled:opacity-85 disabled:bg-slate-50"
                            />
                          </td>
                          <td className="p-3">
                            <input 
                              type="date" 
                              value={m.actualDate || ""}
                              disabled={!isEditingTab.milestones}
                              onChange={e => handleUpdateMilestone(m.id, "actualDate", e.target.value)}
                              className="w-full border border-slate-200 rounded px-1.5 py-0.5 font-mono bg-emerald-50/20 disabled:opacity-85"
                            />
                          </td>
                          <td className="p-3">
                            <select
                              value={m.status}
                              disabled={!isEditingTab.milestones}
                              onChange={e => handleUpdateMilestone(m.id, "status", e.target.value as any)}
                              className={`w-full border border-slate-200 rounded px-1.5 py-1 bg-white font-bold text-[10px] uppercase text-center disabled:opacity-85 ${
                                m.status === "Completed" ? "text-emerald-700 bg-emerald-50" :
                                m.status === "Delayed" ? "text-rose-700 bg-rose-50 animate-pulse" : "text-slate-700"
                              }`}
                            >
                              <option value="Pending">Pending</option>
                              <option value="In Progress">In Progress</option>
                              <option value="Submitted">Submitted</option>
                              <option value="Approved">Approved</option>
                              <option value="Delayed">Delayed</option>
                              <option value="Completed">Completed</option>
                            </select>
                          </td>
                          <td className="p-3 text-center">
                            {isEditingTab.milestones && (
                              <button
                                type="button"
                                onClick={() => handleDeleteMilestone(m.id)}
                                className="p-1 hover:bg-rose-50 text-rose-500 rounded transition-colors cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* SUBTAB 4: DELIVERABLES */}
        {activeSubTab === "deliverables" && (
          <div className="space-y-6">
            <div className="flex justify-between items-center border-b border-slate-100 pb-2">
              <h3 className="text-xs font-extrabold text-slate-900 uppercase">Section 4: Deliverables-Audit Registry</h3>
              {isEditingTab.deliverables && (
                <button
                  type="button"
                  onClick={handleAddDeliverable}
                  className="px-3 py-1 bg-primary hover:bg-slate-950 text-emerald-400 hover:text-white text-[10px] font-black uppercase tracking-wider rounded-lg flex items-center gap-1 cursor-pointer transition-all shadow-3xs"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add Deliverable Record</span>
                </button>
              )}
            </div>

            {renderActionBar("deliverables", "Deliverables Audit")}

            <div className="space-y-4">
              <div className="overflow-x-auto text-[11px] border border-slate-205 rounded-xl font-sans">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-slate-50 text-slate-500 uppercase tracking-wider text-[9px] font-black border-b border-slate-200">
                      <th className="p-3 w-10 text-center">No</th>
                      <th className="p-3">Deliverable Name / Target Specification</th>
                      <th className="p-3" style={{width: '115px'}}>Submission Date</th>
                      <th className="p-3" style={{width: '215px'}}>Status & Controls</th>
                      <th className="p-3" style={{width: '235px'}}>Audit Approvals / Returned Ledger</th>
                      <th className="p-3 text-center w-10">Delete</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {current.deliverables.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="p-8 text-center text-slate-400 font-medium">
                          No deliverables registered. Click "Edit Section" to configure lifecycle deliverable audits.
                        </td>
                      </tr>
                    ) : (
                      current.deliverables.map((d, idx) => {
                        const isApproved = d.status === "Approved";
                        const isReturned = d.status === "Returned" || d.status === "Revision Required";

                        return (
                          <tr key={d.id} className="hover:bg-slate-50/50">
                            <td className="p-3 text-center text-slate-400 font-mono align-top pt-4">{idx + 1}</td>
                            <td className="p-3 align-top">
                              <input 
                                type="text" 
                                placeholder="e.g. Inception Design, Draft Report..."
                                value={d.name}
                                disabled={!isEditingTab.deliverables}
                                onChange={e => handleUpdateDeliverable(d.id, "name", e.target.value)}
                                className="w-full border-b border-transparent hover:border-slate-300 focus:border-primary focus:outline-none bg-transparent py-1 font-bold text-slate-800 disabled:opacity-85"
                              />
                              <div className="flex items-center gap-1.5 mt-1.5">
                                <span className="text-[9px] text-slate-400 font-bold uppercase">Attachment File:</span>
                                <input 
                                  type="text" 
                                  placeholder="eg: Inception_v2.pdf"
                                  value={d.fileName || ""}
                                  disabled={!isEditingTab.deliverables}
                                  onChange={e => handleUpdateDeliverable(d.id, "fileName", e.target.value)}
                                  className="border border-slate-200 rounded px-1.5 py-0.5 font-mono text-[9px] text-slate-600 disabled:opacity-85"
                                />
                              </div>
                            </td>
                            <td className="p-3 align-top pt-4">
                              <input 
                                type="date" 
                                value={d.submissionDate || ""}
                                disabled={!isEditingTab.deliverables}
                                onChange={e => handleUpdateDeliverable(d.id, "submissionDate", e.target.value)}
                                className="w-full border border-slate-200 rounded px-1.5 py-0.5 font-mono disabled:opacity-85"
                              />
                            </td>
                            <td className="p-3 align-top pt-4 space-y-2">
                              <select
                                value={d.status}
                                disabled={!isEditingTab.deliverables}
                                onChange={e => handleUpdateDeliverable(d.id, "status", e.target.value as any)}
                                className="w-full border border-slate-250 bg-white rounded px-1.5 py-1 text-[10px] uppercase font-black"
                              >
                                <option value="Pending">Pending</option>
                                <option value="Submitted">Submitted</option>
                                <option value="Approved">Approved</option>
                                <option value="Returned">Returned</option>
                              </select>

                              {isReturned && (
                                <button
                                  type="button"
                                  onClick={() => handleResubmitDeliverable(d)}
                                  className="w-full py-1 bg-amber-600 hover:bg-amber-700 text-white font-bold uppercase text-[9px] rounded-md tracking-wider flex items-center justify-center gap-1 cursor-pointer transition-all shadow-3xs"
                                >
                                  <RefreshCw className="w-2.5 h-2.5" />
                                  <span>Spawn Re-Submission</span>
                                </button>
                              )}
                            </td>
                            <td className="p-3 align-top pt-4 space-y-2.5 bg-slate-50/40">
                              {isApproved && (
                                <div className="space-y-1.5 animate-in slide-in-from-top-1 duration-100">
                                  <div className="flex items-center gap-1 text-[9px] uppercase font-extrabold text-indigo-700">
                                    <span className="w-1.5 h-1.5 rounded-full bg-indigo-505 animate-ping"></span>
                                    <span>Approval Date & Officer *</span>
                                  </div>
                                  <input 
                                    type="date" 
                                    value={d.approvalDate || ""}
                                    required
                                    disabled={!isEditingTab.deliverables}
                                    onChange={e => handleUpdateDeliverable(d.id, "approvalDate", e.target.value)}
                                    className="w-full border border-slate-200 rounded px-1.5 py-0.5 font-mono text-[10px] bg-white"
                                  />
                                  <input 
                                    type="text" 
                                    placeholder="Approving Officer Name..."
                                    value={d.approvedBy || ""}
                                    required
                                    disabled={!isEditingTab.deliverables}
                                    onChange={e => handleUpdateDeliverable(d.id, "approvedBy", e.target.value)}
                                    className="w-full border border-slate-200 rounded px-1.5 py-0.5 text-[10px] bg-white font-bold"
                                  />
                                </div>
                              )}

                              {isReturned && (
                                <div className="space-y-1.5 animate-in slide-in-from-top-1 duration-100">
                                  <div className="flex items-center gap-1 text-[9px] uppercase font-extrabold text-rose-700">
                                    <span className="w-1.5 h-1.5 rounded-full bg-rose-505 animate-ping"></span>
                                    <span>Return Date & Return Remarks *</span>
                                  </div>
                                  <input 
                                    type="date" 
                                    value={d.returnDate || ""}
                                    required
                                    disabled={!isEditingTab.deliverables}
                                    onChange={e => handleUpdateDeliverable(d.id, "returnDate", e.target.value)}
                                    className="w-full border border-slate-200 rounded px-1.5 py-0.5 font-mono text-[10px] bg-white text-rose-800"
                                  />
                                  <textarea 
                                    rows={1}
                                    placeholder="Provide reasons for returned audit..."
                                    value={d.returnRemarks || ""}
                                    required
                                    disabled={!isEditingTab.deliverables}
                                    onChange={e => handleUpdateDeliverable(d.id, "returnRemarks", e.target.value)}
                                    className="w-full border border-slate-200 rounded px-1.5 py-1 text-[10px] bg-white text-rose-800"
                                  />
                                </div>
                              )}

                              {!isApproved && !isReturned && (
                                <span className="text-[10px] text-slate-400 font-medium italic block py-4 text-center">
                                  Select Status Approved or Returned to unlock verification inputs.
                                </span>
                              )}
                            </td>
                            <td className="p-3 text-center align-top pt-4">
                              {isEditingTab.deliverables && (
                                <button
                                  type="button"
                                  onClick={() => handleDeleteDeliverable(d.id)}
                                  className="p-1 hover:bg-rose-50 text-rose-500 rounded transition-colors cursor-pointer"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* SUBTAB 5: PAYMENTS */}
        {activeSubTab === "payments" && (
          <div className="space-y-6">
            <div className="flex justify-between items-center border-b border-slate-100 pb-2">
              <h3 className="text-xs font-extrabold text-slate-900 uppercase">Section 5: Invoice & Payment Register</h3>
              {isEditingTab.payments && (
                <button
                  type="button"
                  onClick={handleAddPayment}
                  className="px-3 py-1 bg-primary hover:bg-slate-950 text-emerald-400 hover:text-white text-[10px] font-black uppercase tracking-wider rounded-lg flex items-center gap-1 cursor-pointer transition-all shadow-3xs"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Record Invoice</span>
                </button>
              )}
            </div>

            {renderActionBar("payments", "Payments Ledger")}

            {/* Smart Financial Indicators */}
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-3.5 font-sans mb-4">
              <div className="p-3 bg-slate-50 border border-slate-205 rounded-lg text-xs">
                <span className="block text-slate-400 font-bold uppercase text-[9px]">Aggregate Disbursed Amount</span>
                <span className="block text-lg font-black font-mono text-slate-900 mt-1">{formatINR(computedPaid)}</span>
              </div>
              <div className="p-3 bg-slate-50 border border-slate-205 rounded-lg text-xs">
                <span className="block text-slate-400 font-bold uppercase text-[9px]">Awaiting Outstandings</span>
                <span className="block text-lg font-black font-mono text-amber-705 mt-1">{formatINR(Math.max(0, computedInvoiceRaised - computedPaid))}</span>
              </div>
              <div className="p-3 bg-slate-50 border border-slate-205 rounded-lg text-xs">
                <span className="block text-slate-400 font-bold uppercase text-[9px]">Unspent Contract Balance</span>
                <span className="block text-lg font-black font-mono text-indigo-705 mt-1">{formatINR(remainingValue)}</span>
              </div>
              <div className="p-3 bg-slate-50 border border-slate-205 rounded-lg text-xs">
                <span className="block text-slate-400 font-bold uppercase text-[9px]">Total Utilization Percentage</span>
                <span className="block text-lg font-black font-mono text-emerald-705 mt-1">{utilizationPercent} %</span>
              </div>
            </div>

            {/* Invoices register ledger */}
            <div className="space-y-4">
              <div className="overflow-x-auto text-[11px] border border-slate-205 rounded-xl font-sans">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-slate-50 text-slate-500 uppercase tracking-wider text-[9px] font-black border-b border-slate-200">
                      <th className="p-3 w-10 text-center">No</th>
                      <th className="p-3" style={{width: '120px'}}>Invoice Number</th>
                      <th className="p-3" style={{width: '95px'}}>Invoice Date</th>
                      <th className="p-3 text-right" style={{width: '105px'}}>Base (₹)</th>
                      <th className="p-3 text-right" style={{width: '105px'}}>GST (₹)</th>
                      <th className="p-3 text-right" style={{width: '115px'}}>Total Outlay (₹)</th>
                      <th className="p-3" style={{width: '120px'}}>Linked Milestone</th>
                      <th className="p-3" style={{width: '95px'}}>Due Date</th>
                      <th className="p-3" style={{width: '95px'}}>Release Date</th>
                      <th className="p-3 text-right" style={{width: '105px'}}>Paid Amount (₹)</th>
                      <th className="p-3 text-center" style={{width: '110px'}}>Status</th>
                      <th className="p-3 text-center w-10">Delete</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {current.payments.length === 0 ? (
                      <tr>
                        <td colSpan={12} className="p-8 text-center text-slate-400 font-medium whitespace-normal">
                          No invoice entries recorded. Unlock editing mode to claim payment outlays.
                        </td>
                      </tr>
                    ) : (
                      current.payments.map((p, idx) => (
                        <tr key={p.id} className="hover:bg-slate-50/50">
                          <td className="p-3 text-center text-slate-400 font-mono">{idx + 1}</td>
                          <td className="p-3">
                            <input 
                              type="text" 
                              value={p.invoiceNumber}
                              disabled={!isEditingTab.payments}
                              onChange={e => handleUpdatePayment(p.id, "invoiceNumber", e.target.value)}
                              className="w-full border border-slate-200 rounded px-1.5 py-0.5 font-mono font-bold disabled:opacity-85 disabled:bg-slate-50"
                            />
                          </td>
                          <td className="p-3">
                            <input 
                              type="date" 
                              value={p.invoiceDate}
                              disabled={!isEditingTab.payments}
                              onChange={e => handleUpdatePayment(p.id, "invoiceDate", e.target.value)}
                              className="w-full border border-slate-200 rounded px-1 py-0.5 font-mono disabled:opacity-85 disabled:bg-slate-50"
                            />
                          </td>
                          <td className="p-3">
                            <input 
                              type="number" 
                              value={p.invoiceAmount || ""}
                              disabled={!isEditingTab.payments}
                              onChange={e => handleUpdatePayment(p.id, "invoiceAmount", Number(e.target.value))}
                              className="w-full text-right border border-slate-200 rounded px-1 py-0.5 font-mono disabled:opacity-85 disabled:bg-slate-50"
                            />
                          </td>
                          <td className="p-3">
                            <input 
                              type="number" 
                              value={p.gstAmount || ""}
                              disabled={!isEditingTab.payments}
                              onChange={e => handleUpdatePayment(p.id, "gstAmount", Number(e.target.value))}
                              className="w-full text-right border border-slate-200 rounded px-1 py-0.5 font-mono disabled:opacity-85 disabled:bg-slate-50"
                            />
                          </td>
                          <td className="p-3 text-right font-mono font-bold text-slate-900 pr-5">
                            {formatINR(p.totalInvoiceAmount)}
                          </td>
                          <td className="p-3">
                            <select
                              value={p.linkedMilestoneId || ""}
                              disabled={!isEditingTab.payments}
                              onChange={e => handleUpdatePayment(p.id, "linkedMilestoneId", e.target.value)}
                              className="w-full border border-slate-200 rounded px-1 py-0.5 bg-white text-[10px] disabled:opacity-50"
                            >
                              <option value="">-- Choose Milestone --</option>
                              {current.milestones.map(m => (
                                <option key={m.id} value={m.id}>{m.name}</option>
                              ))}
                            </select>
                          </td>
                          <td className="p-3">
                            <input 
                              type="date" 
                              value={p.dueDate}
                              disabled={!isEditingTab.payments}
                              onChange={e => handleUpdatePayment(p.id, "dueDate", e.target.value)}
                              className="w-full border border-slate-200 rounded px-1 py-0.5 font-mono disabled:opacity-85 disabled:bg-slate-50"
                            />
                          </td>
                          <td className="p-3">
                            <input 
                              type="date" 
                              value={p.releaseDate || ""}
                              disabled={!isEditingTab.payments}
                              onChange={e => handleUpdatePayment(p.id, "releaseDate", e.target.value)}
                              className="w-full border border-slate-200 rounded px-1 py-0.5 font-mono bg-emerald-50/20 disabled:opacity-85"
                            />
                          </td>
                          <td className="p-3">
                            <input 
                              type="number" 
                              placeholder="Paid ₹"
                              value={p.paidAmount || ""}
                              disabled={!isEditingTab.payments}
                              onChange={e => handleUpdatePayment(p.id, "paidAmount", Number(e.target.value))}
                              className="w-full text-right border border-slate-200 rounded px-1 py-0.5 font-mono font-bold text-emerald-800 disabled:opacity-85 disabled:bg-slate-50"
                            />
                          </td>
                          <td className="p-3">
                            <select
                              value={p.paymentStatus}
                              disabled={!isEditingTab.payments}
                              onChange={e => handleUpdatePayment(p.id, "paymentStatus", e.target.value as any)}
                              className="w-full border border-slate-200 rounded px-1 py-0.5 bg-white font-bold text-[9px] uppercase text-center disabled:opacity-50"
                            >
                              <option value="Invoice Raised">Invoice Raised</option>
                              <option value="Under Processing">Under Processing</option>
                              <option value="Paid">Paid</option>
                              <option value="Partially Paid">Partially Paid</option>
                              <option value="Overdue">Overdue</option>
                            </select>
                          </td>
                          <td className="p-3 text-center">
                            {isEditingTab.payments && (
                              <button
                                type="button"
                                onClick={() => handleDeletePayment(p.id)}
                                className="p-1 hover:bg-rose-50 text-rose-500 rounded transition-colors cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* SUBTAB 6: AMENDMENTS */}
        {activeSubTab === "amendments" && (
          <div className="space-y-6">
            <div className="flex justify-between items-center border-b border-slate-100 pb-2">
              <h3 className="text-xs font-extrabold text-slate-900 uppercase">Section 6: Contract Extension / Amendments & Variation Orders</h3>
              <button
                type="button"
                onClick={handleAddAmendment}
                className="px-3 py-1 bg-primary hover:bg-slate-950 text-emerald-400 hover:text-white text-[10px] font-black uppercase tracking-wider rounded-lg flex items-center gap-1 cursor-pointer transition-all shadow-3xs"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Amendment Proposal</span>
              </button>
            </div>

            <div className="space-y-4">
              <div className="overflow-x-auto text-[11px] border border-slate-205 rounded-xl font-sans">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-slate-50 text-slate-500 uppercase tracking-wider text-[9px] font-black border-b border-slate-200">
                      <th className="p-3 w-10 text-center">No</th>
                      <th className="p-3">Amendment Code</th>
                      <th className="p-3" style={{width: '110px'}}>Issued date</th>
                      <th className="p-3 text-right" style={{width: '140px'}}>Revised Total Amount (₹)</th>
                      <th className="p-3" style={{width: '115px'}}>Revised End Date</th>
                      <th className="p-3 text-center" style={{width: '90px'}}>period Extension</th>
                      <th className="p-3">Reason / Variation Scope Justification</th>
                      <th className="p-3 text-center" style={{width: '95px'}}>Apply Link</th>
                      <th className="p-3 text-center w-10">Delete</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {current.amendments.length === 0 ? (
                      <tr>
                        <td colSpan={9} className="p-8 text-center text-slate-400 font-medium">
                          No processed variation amendments on record.
                        </td>
                      </tr>
                    ) : (
                      current.amendments.map((am, idx) => (
                        <tr key={am.id} className="hover:bg-slate-50/50">
                          <td className="p-3 text-center text-slate-400 font-mono">{idx + 1}</td>
                          <td className="p-3">
                            <input 
                              type="text" 
                              value={am.number}
                              onChange={e => handleUpdateAmendment(am.id, "number", e.target.value)}
                              className="w-full border border-slate-200 rounded px-1.5 py-0.5 font-mono font-bold"
                            />
                          </td>
                          <td className="p-3">
                            <input 
                              type="date" 
                              value={am.date}
                              onChange={e => handleUpdateAmendment(am.id, "date", e.target.value)}
                              className="w-full border border-slate-200 rounded px-1 py-0.5 font-mono"
                            />
                          </td>
                          <td className="p-3">
                            <input 
                              type="number" 
                              value={am.value}
                              onChange={e => handleUpdateAmendment(am.id, "value", Number(e.target.value))}
                              className="w-full text-right border border-slate-200 rounded px-1 py-0.5 font-mono font-bold text-slate-800"
                            />
                          </td>
                          <td className="p-3">
                            <input 
                              type="date" 
                              value={am.endDate}
                              onChange={e => handleUpdateAmendment(am.id, "endDate", e.target.value)}
                              className="w-full border border-slate-200 rounded px-1 py-0.5 font-mono"
                            />
                          </td>
                          <td className="p-3 text-center font-mono font-bold text-slate-600">
                            {am.extensionPeriodDays ? `${am.extensionPeriodDays} Days` : "-"}
                          </td>
                          <td className="p-3">
                            <input 
                              type="text" 
                              placeholder="Scope increase, time extension, variation orders..."
                              value={am.reason}
                              onChange={e => handleUpdateAmendment(am.id, "reason", e.target.value)}
                              className="w-full border border-slate-205 rounded px-2 py-0.5"
                            />
                          </td>
                          <td className="p-3 text-center">
                            <button
                              type="button"
                              onClick={() => handleApplyAmendment(am)}
                              className="px-2.5 py-1 bg-emerald-600 hover:bg-emerald-700 font-black text-white rounded text-[9px] uppercase tracking-wide cursor-pointer transition-all"
                            >
                              Apply
                            </button>
                          </td>
                          <td className="p-3 text-center">
                            <button
                              type="button"
                              onClick={() => handleDeleteAmendment(am.id)}
                              className="p-1 hover:bg-rose-50 text-rose-500 rounded transition-colors cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* SUBTAB 7: MANPOWER DEPLOYMENT REGISTER */}
        {activeSubTab === "manpower" && (
          <div className="space-y-6">
            <div className="flex justify-between items-center border-b border-slate-100 pb-2">
              <h3 className="text-xs font-extrabold text-slate-900 uppercase">Section 7: Manpower Deployment Register</h3>
              {isEditingTab.manpower && (
                <button
                  type="button"
                  onClick={handleAddManpower}
                  className="px-3 py-1 bg-primary hover:bg-slate-950 text-emerald-400 hover:text-white text-[10px] font-black uppercase tracking-wider rounded-lg flex items-center gap-1 cursor-pointer transition-all shadow-3xs"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add Key Personnel Position</span>
                </button>
              )}
            </div>

            {renderActionBar("manpower", "Manpower Deployment")}

            <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl space-y-1 text-slate-650 mb-2 font-sans">
              <p className="font-extrabold text-xs text-slate-900">👥 Key Personnel Deployment Register</p>
              <p className="text-[11px] font-medium leading-relaxed">
                This tracks critical consultant positions and personnel deployment as specified in the RFP. 
                Our smart valuation system checks replacement scores instantly. 
                If <span className="font-bold text-slate-800">Replacement Marks ≥ Proposed CV Marks</span>, status is marked as <span className="text-emerald-700 font-bold">Approved</span>; otherwise, an alert warning is triggered requiring manual override or administrative approval.
              </p>
            </div>

            <div className="space-y-4">
              <div className="overflow-x-auto text-[11px] border border-slate-205 rounded-xl font-sans">
                <table className="w-full text-left border-collapse table-fixed" style={{ minWidth: "1600px" }}>
                  <thead>
                    <tr className="bg-slate-50 text-slate-500 uppercase tracking-wider text-[9px] font-black border-b border-slate-200">
                      <th className="p-3 w-12 text-center">Sl.No</th>
                      <th className="p-3" style={{ width: "220px" }}>Position as per RFP</th>
                      <th className="p-3 text-right" style={{ width: "95px" }}>Max Score</th>
                      <th className="p-3" style={{ width: "160px" }}>Proposed CV</th>
                      <th className="p-3 text-right" style={{ width: "95px" }}>Marks</th>
                      <th className="p-3 animate-pulse text-indigo-700 border-r border-indigo-100/50" style={{ width: "120px" }}>Joining Status</th>
                      <th className="p-3 text-center" style={{ width: "110px" }}>Joining Date</th>
                      <th className="p-3 text-center border-r border-slate-200" style={{ width: "110px" }}>Relieved Date</th>
                      
                      <th className="p-3 text-emerald-700" style={{ width: "170px" }}>Replacement CV</th>
                      <th className="p-3 text-right text-emerald-700" style={{ width: "95px" }}>Marks</th>
                      <th className="p-3" style={{ width: "240px" }}>Replacement Accepted</th>
                      <th className="p-3 text-emerald-700" style={{ width: "120px" }}>Joining Status</th>
                      <th className="p-3 text-center text-emerald-700" style={{ width: "110px" }}>Joining Date</th>
                      <th className="p-3 text-center" style={{ width: "110px" }}>Relieved Date</th>
                      <th className="p-3 text-center w-12">Delete</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 divide-x-0">
                    {(current.manpowerRegister || []).length === 0 ? (
                      <tr>
                        <td colSpan={15} className="p-8 text-center text-slate-400 font-medium whitespace-normal">
                          No manpower positions listed yet. Unlock the controls panel above and click "Add Key Personnel Position" to begin tracking personnel and validation replacements under this consultancy.
                        </td>
                      </tr>
                    ) : (
                      (current.manpowerRegister || []).map((m, mIdx) => {
                        const reps = m.replacements || [];
                        if (reps.length === 0) {
                          return (
                            <tr key={m.id} className="hover:bg-slate-50/50 align-top">
                              {/* Primary personnel columns */}
                              <td className="p-3 text-center text-slate-400 font-mono font-bold text-[11px] border-r border-slate-100">{mIdx + 1}</td>
                              <td className="p-3 border-r border-slate-100">
                                <input 
                                  type="text"
                                  placeholder="e.g. Team Leader"
                                  value={m.position}
                                  disabled={!isEditingTab.manpower}
                                  onChange={e => handleUpdateManpower(m.id, "position", e.target.value)}
                                  className="w-full border border-slate-200 rounded px-1.5 py-0.5 font-bold text-slate-800 disabled:opacity-85 disabled:bg-slate-50 text-[11px]"
                                />
                              </td>
                              <td className="p-3 border-r border-slate-100">
                                <input 
                                  type="number"
                                  placeholder="100"
                                  value={m.maxScore}
                                  disabled={!isEditingTab.manpower}
                                  onChange={e => handleUpdateManpower(m.id, "maxScore", Number(e.target.value))}
                                  className="w-full text-right border border-slate-200 rounded px-1.5 py-0.5 font-mono text-[11px] disabled:opacity-85 disabled:bg-slate-50"
                                />
                              </td>
                              <td className="p-3 border-r border-slate-100">
                                <input 
                                  type="text"
                                  placeholder="Name of consultant"
                                  value={m.proposedCv}
                                  disabled={!isEditingTab.manpower}
                                  onChange={e => handleUpdateManpower(m.id, "proposedCv", e.target.value)}
                                  className="w-full border border-slate-200 rounded px-2 py-0.5 text-[11px] font-bold text-slate-800 disabled:opacity-85 disabled:bg-slate-50"
                                />
                              </td>
                              <td className="p-3 border-r border-slate-100">
                                <input 
                                  type="number"
                                  placeholder="Score"
                                  value={m.marks}
                                  disabled={!isEditingTab.manpower}
                                  onChange={e => handleUpdateManpower(m.id, "marks", Number(e.target.value))}
                                  className="w-full text-right border border-slate-200 rounded px-1.5 py-0.5 font-mono text-[11px] disabled:opacity-85 disabled:bg-slate-50"
                                />
                              </td>
                              <td className="p-3 border-r border-indigo-100/50 bg-indigo-50/10">
                                <select
                                  value={m.joiningStatus}
                                  disabled={!isEditingTab.manpower}
                                  onChange={e => handleUpdateManpower(m.id, "joiningStatus", e.target.value)}
                                  className="w-full border border-slate-200 bg-white rounded px-1.5 py-0.5 text-[11px] disabled:opacity-50"
                                >
                                  <option value="Joined">Joined</option>
                                  <option value="Not Joined">Not Joined</option>
                                </select>
                              </td>
                              <td className="p-3 border-r border-slate-100">
                                <input 
                                  type="date"
                                  value={m.joiningDate || ""}
                                  disabled={!isEditingTab.manpower}
                                  onChange={e => handleUpdateManpower(m.id, "joiningDate", e.target.value)}
                                  className="w-full border border-slate-200 rounded px-1 py-0.5 font-mono text-[11px] disabled:opacity-85 disabled:bg-slate-50"
                                />
                              </td>
                              <td className="p-3 border-r border-slate-200">
                                <input 
                                  type="date"
                                  value={m.relievedDate || ""}
                                  disabled={!isEditingTab.manpower}
                                  onChange={e => handleUpdateManpower(m.id, "relievedDate", e.target.value)}
                                  className="w-full border border-slate-200 rounded px-1 py-0.5 font-mono text-[11px] disabled:opacity-85 disabled:bg-slate-50"
                                />
                                {isEditingTab.manpower && (
                                  <div className="mt-2">
                                    <button
                                      type="button"
                                      onClick={() => handleAddReplacement(m.id)}
                                      className="w-full py-1 bg-indigo-50 hover:bg-slate-950 hover:text-white text-indigo-700 font-extrabold uppercase text-[9px] rounded-md tracking-wider flex items-center justify-center gap-1 cursor-pointer transition-all border border-indigo-200"
                                    >
                                      <Plus className="w-2.5 h-2.5 text-emerald-500" />
                                      <span>+ Add Replacement</span>
                                    </button>
                                  </div>
                                )}
                              </td>

                              {/* No replacement registered placeholders */}
                              <td colSpan={6} className="p-4 text-center text-slate-400 font-bold italic text-[11px] bg-slate-50/20 align-middle">
                                <div className="flex items-center justify-center gap-1">
                                  <span>No replacements registered on this position.</span>
                                  {isEditingTab.manpower && (
                                    <span className="text-[10px] text-primary underline cursor-pointer" onClick={() => handleAddReplacement(m.id)}>
                                      Click "+ Add Replacement" to initiate change.
                                    </span>
                                  )}
                                </div>
                              </td>

                              {/* Delete button personnel */}
                              <td className="p-3 text-center align-middle">
                                {isEditingTab.manpower && (
                                  <button
                                    type="button"
                                    onClick={() => handleDeleteManpower(m.id)}
                                    className="p-1 hover:bg-rose-50 text-rose-500 rounded transition-colors cursor-pointer"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                )}
                              </td>
                            </tr>
                          );
                        } else {
                          // Render spanned row for each replacement
                          return (
                            <React.Fragment key={m.id}>
                              {reps.map((rep, repIdx) => {
                                const repMarks = rep.marks || 0;
                                const proposedMarks = m.marks || 0;
                                const isAccepted = repMarks >= proposedMarks;

                                const isFirst = repIdx === 0;

                                return (
                                  <tr key={rep.id} className="hover:bg-slate-50/50 align-top border-b border-slate-100">
                                    {isFirst && (
                                      <>
                                        <td rowSpan={reps.length} className="p-3 text-center text-slate-400 font-mono font-bold text-[11px] border-r border-slate-100 bg-white">{mIdx + 1}</td>
                                        <td rowSpan={reps.length} className="p-3 border-r border-slate-100 bg-white">
                                          <input 
                                            type="text"
                                            placeholder="e.g. Team Leader"
                                            value={m.position}
                                            disabled={!isEditingTab.manpower}
                                            onChange={e => handleUpdateManpower(m.id, "position", e.target.value)}
                                            className="w-full border border-slate-205 rounded px-2 py-0.5 font-bold text-slate-800 disabled:opacity-85 disabled:bg-slate-50"
                                          />
                                        </td>
                                        <td rowSpan={reps.length} className="p-3 border-r border-slate-100 bg-white">
                                          <input 
                                            type="number"
                                            placeholder="100"
                                            value={m.maxScore}
                                            disabled={!isEditingTab.manpower}
                                            onChange={e => handleUpdateManpower(m.id, "maxScore", Number(e.target.value))}
                                            className="w-full text-right border border-slate-200 rounded px-1.5 py-0.5 font-mono text-[11px] disabled:opacity-85 disabled:bg-slate-50"
                                          />
                                        </td>
                                        <td rowSpan={reps.length} className="p-3 border-r border-slate-100 bg-white">
                                          <input 
                                            type="text"
                                            placeholder="Name of consultant"
                                            value={m.proposedCv}
                                            disabled={!isEditingTab.manpower}
                                            onChange={e => handleUpdateManpower(m.id, "proposedCv", e.target.value)}
                                            className="w-full border border-slate-200 rounded px-2 py-0.5 text-[11px] font-bold text-slate-800 disabled:opacity-85 disabled:bg-slate-50"
                                          />
                                        </td>
                                        <td rowSpan={reps.length} className="p-3 border-r border-slate-100 bg-white">
                                          <input 
                                            type="number"
                                            placeholder="Score"
                                            value={m.marks}
                                            disabled={!isEditingTab.manpower}
                                            onChange={e => handleUpdateManpower(m.id, "marks", Number(e.target.value))}
                                            className="w-full text-right border border-slate-200 rounded px-1.5 py-0.5 font-mono text-[11px] disabled:opacity-85 disabled:bg-slate-50"
                                          />
                                        </td>
                                        <td rowSpan={reps.length} className="p-3 border-r border-indigo-100/50 bg-indigo-50/10 bg-white">
                                          <select
                                            value={m.joiningStatus}
                                            disabled={!isEditingTab.manpower}
                                            onChange={e => handleUpdateManpower(m.id, "joiningStatus", e.target.value)}
                                            className="w-full border border-slate-200 bg-white rounded px-1.5 py-0.5 text-[11px] disabled:opacity-50"
                                          >
                                            <option value="Joined">Joined</option>
                                            <option value="Not Joined">Not Joined</option>
                                          </select>
                                        </td>
                                        <td rowSpan={reps.length} className="p-3 border-r border-slate-100 bg-white">
                                          <input 
                                            type="date"
                                            value={m.joiningDate || ""}
                                            disabled={!isEditingTab.manpower}
                                            onChange={e => handleUpdateManpower(m.id, "joiningDate", e.target.value)}
                                            className="w-full border border-slate-200 rounded px-1 py-0.5 font-mono text-[11px] disabled:opacity-85 disabled:bg-slate-50"
                                          />
                                        </td>
                                        <td rowSpan={reps.length} className="p-3 border-r border-slate-200 bg-white">
                                          <input 
                                            type="date"
                                            value={m.relievedDate || ""}
                                            disabled={!isEditingTab.manpower}
                                            onChange={e => handleUpdateManpower(m.id, "relievedDate", e.target.value)}
                                            className="w-full border border-slate-200 rounded px-1 py-0.5 font-mono text-[11px] disabled:opacity-85 disabled:bg-slate-50"
                                          />
                                          {isEditingTab.manpower && (
                                            <div className="mt-2">
                                              <button
                                                type="button"
                                                onClick={() => handleAddReplacement(m.id)}
                                                className="w-full py-1 bg-indigo-50 hover:bg-slate-950 hover:text-white text-indigo-700 font-extrabold uppercase text-[9px] rounded-md tracking-wider flex items-center justify-center gap-1 cursor-pointer transition-all border border-indigo-200"
                                              >
                                                <Plus className="w-2.5 h-2.5 text-emerald-500" />
                                                <span>+ Add Replacement</span>
                                              </button>
                                            </div>
                                          )}
                                        </td>
                                      </>
                                    )}

                                    {/* REPLACEMENT CV FIELDS */}
                                    <td className="p-3 bg-indigo-50/5 border-r border-slate-100">
                                      <input 
                                        type="text"
                                        placeholder="Name of replacement..."
                                        value={rep.replacementCv}
                                        disabled={!isEditingTab.manpower}
                                        onChange={e => handleUpdateReplacement(m.id, rep.id, "replacementCv", e.target.value)}
                                        className="w-full border border-slate-200 rounded px-2 py-0.5 text-[11px] font-bold text-slate-800 disabled:opacity-85 disabled:bg-slate-50"
                                      />
                                    </td>
                                    <td className="p-3 bg-indigo-50/5 border-r border-slate-100">
                                      <input 
                                        type="number"
                                        placeholder="Score"
                                        value={rep.marks}
                                        disabled={!isEditingTab.manpower}
                                        onChange={e => handleUpdateReplacement(m.id, rep.id, "marks", Number(e.target.value))}
                                        className="w-full text-right border border-slate-200 rounded px-1.5 py-0.5 font-mono text-[11px] disabled:opacity-85 disabled:bg-slate-50"
                                      />
                                    </td>
                                    <td className="p-2 border-r border-slate-100 bg-indigo-50/5 align-middle">
                                      {isAccepted ? (
                                        <div className="p-1 px-1.5 bg-emerald-50 border border-emerald-250 rounded text-emerald-800 flex flex-col gap-0.5">
                                          <span className="text-[10px] uppercase font-black flex items-center gap-1 text-emerald-700">
                                            <Check className="w-3 h-3 text-emerald-600" />
                                            <span>Accepted</span>
                                          </span>
                                          <span className="text-[9px] text-slate-500 font-mono font-bold leading-none">
                                            Status: Approved
                                          </span>
                                        </div>
                                      ) : (
                                        <div className="p-1.5 bg-rose-50 border border-rose-200 rounded text-rose-800 flex flex-col gap-1">
                                          <span className="text-[10px] uppercase font-black flex items-center gap-1 text-rose-700">
                                            <AlertTriangle className="w-3.5 h-3.5 text-rose-600 animate-pulse" />
                                            <span>Warning</span>
                                          </span>
                                          <span className="text-[9px] text-rose-700 font-extrabold leading-normal">
                                            Replacement CV score lower than originally proposed CV. Approval required.
                                          </span>
                                          <span className="text-[9px] text-slate-500 font-mono font-bold leading-none">
                                            Status: Pending approval
                                          </span>
                                        </div>
                                      )}
                                    </td>
                                    <td className="p-3 bg-indigo-50/5 border-r border-slate-100">
                                      <select
                                        value={rep.joiningStatus}
                                        disabled={!isEditingTab.manpower}
                                        onChange={e => handleUpdateReplacement(m.id, rep.id, "joiningStatus", e.target.value)}
                                        className="w-full border border-slate-200 bg-white rounded px-1.5 py-0.5 text-[11px] disabled:opacity-50"
                                      >
                                        <option value="Joined">Joined</option>
                                        <option value="Not Joined">Not Joined</option>
                                      </select>
                                    </td>
                                    <td className="p-3 bg-indigo-50/5 border-r border-slate-100">
                                      <input 
                                        type="date"
                                        value={rep.joiningDate || ""}
                                        disabled={!isEditingTab.manpower}
                                        onChange={e => handleUpdateReplacement(m.id, rep.id, "joiningDate", e.target.value)}
                                        className="w-full border border-slate-200 rounded px-1 py-0.5 font-mono text-[11px] disabled:opacity-85 disabled:bg-slate-50"
                                      />
                                    </td>
                                    <td className="p-3 bg-indigo-50/5 border-r border-slate-200">
                                      <input 
                                        type="date"
                                        value={rep.relievedDate || ""}
                                        disabled={!isEditingTab.manpower}
                                        onChange={e => handleUpdateReplacement(m.id, rep.id, "relievedDate", e.target.value)}
                                        className="w-full border border-slate-200 rounded px-1 py-0.5 font-mono text-[11px] disabled:opacity-85 disabled:bg-slate-50"
                                      />
                                    </td>

                                    {/* Action buttons */}
                                    <td className="p-3 text-center align-middle">
                                      {isEditingTab.manpower && (
                                        <div className="flex flex-col gap-1.5 items-center justify-center">
                                          <button
                                            type="button"
                                            onClick={() => handleDeleteReplacement(m.id, rep.id)}
                                            title="Delete Replacement CV"
                                            className="p-1 hover:bg-rose-55 hover:text-rose-600 text-rose-455 rounded transition-colors cursor-pointer"
                                          >
                                            <Trash2 className="w-3.5 h-3.5 text-rose-500" />
                                          </button>
                                          {isFirst && (
                                            <button
                                              type="button"
                                              onClick={() => handleDeleteManpower(m.id)}
                                              title="Delete entire Personnel Position"
                                              className="p-1 hover:bg-rose-100 hover:text-rose-700 text-rose-500 rounded transition-colors cursor-pointer"
                                            >
                                              <Trash2 className="w-4 h-4" />
                                            </button>
                                          )}
                                        </div>
                                      )}
                                    </td>
                                  </tr>
                                );
                              })}
                            </React.Fragment>
                          );
                        }
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* SUBTAB 7: CLOSURE */}
        {activeSubTab === "closure" && (
          <div className="space-y-6">
            <div className="border-b border-slate-100 pb-2">
              <h3 className="text-xs font-extrabold text-slate-900 uppercase">Section 7 & 8: Lifecycle Completion / Termination controls</h3>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 font-sans">
              
              {/* Box 1: Completion */}
              <div className="p-4 bg-emerald-50/50 border border-emerald-200 rounded-xl space-y-4">
                <label className="flex items-center gap-2 cursor-pointer font-bold select-none text-xs">
                  <input
                    type="checkbox"
                    checked={current.status === "Completed" || current.status === "Closed" || !!current.completedDate}
                    onChange={e => {
                      const complete = e.target.checked;
                      setCurrent(prev => ({
                        ...prev,
                        status: complete ? "Completed" : "Active",
                        completedDate: complete ? new Date().toISOString().split("T")[0] : undefined
                      }));
                    }}
                    className="w-4 h-4 text-emerald-650 border-slate-350 rounded focus:ring-emerald-500"
                  />
                  <span className="text-emerald-800 font-black uppercase text-[11px] tracking-wide">Signal Completion Sign-off?</span>
                </label>

                {(current.status === "Completed" || current.status === "Closed") && (
                  <div className="space-y-3 pt-2 text-xs text-slate-800 animate-in slide-in-from-top-1 duration-100">
                    <div>
                      <label className="block text-[9px] uppercase font-bold text-slate-500">Actual completion Date</label>
                      <input 
                        type="date" 
                        value={current.completedDate || ""}
                        onChange={e => setCurrent({...current, completedDate: e.target.value})}
                        className="w-full mt-1 border border-slate-300 rounded px-2.5 py-1"
                      />
                    </div>
                    <div>
                      <label className="block text-[9px] uppercase font-bold text-slate-500">Completion audit Certificate Date</label>
                      <input 
                        type="date" 
                        value={current.completionCertificateDate || ""}
                        onChange={e => setCurrent({...current, completionCertificateDate: e.target.value})}
                        className="w-full mt-1 border border-slate-300 rounded px-2.5 py-1"
                      />
                    </div>
                    <div>
                      <label className="block text-[9px] uppercase font-bold text-slate-500">Final outturn Contract value (Disbursed)</label>
                      <input 
                        type="number" 
                        value={current.finalContractAmount || ""}
                        onChange={e => setCurrent({...current, finalContractAmount: Number(e.target.value)})}
                        className="w-full mt-1 border border-slate-300 rounded px-2.5 py-1 font-mono"
                      />
                    </div>
                    <div>
                      <label className="block text-[9px] uppercase font-bold text-slate-500">Liquidated Damages (LD) applied (If any delay infractions)</label>
                      <input 
                        type="number" 
                        value={current.liquidatedDamages || ""}
                        onChange={e => setCurrent({...current, liquidatedDamages: Number(e.target.value)})}
                        placeholder="Rupees..."
                        className="w-full mt-1 border border-slate-300 rounded px-2.5 py-1 font-mono text-rose-700"
                      />
                    </div>
                    <div>
                      <label className="block text-[9px] uppercase font-bold text-slate-500">Closing Remarks</label>
                      <textarea 
                        rows={2}
                        value={current.completionRemarks || ""}
                        onChange={e => setCurrent({...current, completionRemarks: e.target.value})}
                        className="w-full mt-1 border border-slate-300 rounded px-2 py-1"
                      />
                    </div>
                  </div>
                )}
              </div>

              {/* Box 2: Termination */}
              <div className="p-4 bg-rose-50/50 border border-rose-220 rounded-xl space-y-4">
                <div className="flex justify-between items-center pb-2 border-b border-rose-200">
                  <span className="text-rose-800 font-extrabold uppercase text-[11px] tracking-wide flex items-center gap-1">
                    <AlertOctagon className="w-4 h-4 text-rose-600 animate-pulse" />
                    <span>Emergency Contract Termination</span>
                  </span>
                  {current.status !== "Terminated" && (
                    <button
                      type="button"
                      onClick={() => {
                        setCurrent(prev => ({
                          ...prev,
                          status: "Terminated",
                          terminatedDate: new Date().toISOString().split("T")[0]
                        }));
                        triggerToast("Contract terminated immediately. Primary assets logged into recovery list.");
                      }}
                      className="px-3 py-1 bg-rose-600 hover:bg-rose-700 font-black text-white text-[10px] rounded uppercase cursor-pointer"
                    >
                      ☠️ Terminate now
                    </button>
                  )}
                </div>

                {current.status === "Terminated" && (
                  <div className="space-y-3 text-xs text-slate-800 animate-in slide-in-from-top-1 duration-100">
                    <div className="p-2 bg-rose-100 border border-rose-250 text-[11px] font-bold text-rose-900 rounded">
                      ⚠️ CONTRACT TERMINATED. RECORD MUST BE AUDITED.
                    </div>
                    <div>
                      <label className="block text-[9px] uppercase font-bold text-slate-550">Termination execution Date</label>
                      <input 
                        type="date" 
                        value={current.terminatedDate || ""}
                        onChange={e => setCurrent({...current, terminatedDate: e.target.value})}
                        className="w-full mt-1 border border-slate-300 rounded px-2.5 py-1 font-mono"
                      />
                    </div>
                    <div>
                      <label className="block text-[9px] uppercase font-bold text-slate-550">Legal grounds / Reason for Termination</label>
                      <select
                        value={current.terminationReason || ""}
                        onChange={e => setCurrent({...current, terminationReason: e.target.value as any})}
                        className="w-full mt-1 border border-slate-300 rounded px-2.5 py-1 bg-white"
                      >
                        <option value="">-- Choose Grounds --</option>
                        <option value="Poor performance">Deficient / Poor Contractor Performance</option>
                        <option value="Non-performance">Non-Performance Breach of milestones</option>
                        <option value="Administrative reasons">Administrative/Policy redirection</option>
                        <option value="Mutual agreement">Amicable / Mutual agreement</option>
                        <option value="Force majeure">Force Majeure / Climatic disasters</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-[9px] uppercase font-bold text-slate-550">Tender security recovery balance balance claim target (₹)</label>
                      <input 
                        type="number" 
                        value={current.terminationRecoveryAmount || ""}
                        onChange={e => setCurrent({...current, terminationRecoveryAmount: Number(e.target.value)})}
                        placeholder="Penalties, bank claims..."
                        className="w-full mt-1 border border-slate-300 rounded px-2.5 py-1 font-mono text-rose-800"
                      />
                    </div>
                    <div>
                      <label className="block text-[9px] uppercase font-bold text-slate-550">Auditor Legal Remarks</label>
                      <textarea 
                        rows={2}
                        value={current.terminationRemarks || ""}
                        onChange={e => setCurrent({...current, terminationRemarks: e.target.value})}
                        className="w-full mt-1 border border-slate-300 rounded px-2 py-1"
                      />
                    </div>
                  </div>
                )}
              </div>

            </div>
          </div>
        )}

      </div>

    </div>
  );
}
