import React, { useState, useMemo } from "react";
import { 
  Award, 
  ChevronDown, 
  ChevronUp, 
  Plus, 
  Trash2, 
  AlertTriangle, 
  Calendar, 
  Users, 
  Sliders, 
  CheckCircle2, 
  XCircle, 
  Lock, 
  FileSpreadsheet,
  FileCheck
} from "lucide-react";
import { KeraProcurement, KeraBidder, KeraBidExtension, KeraProcurementPackage } from "../types";

interface EvaluationSectionProps {
  detailedProcurement: KeraProcurement;
  procurements: KeraProcurement[];
  handleSaveStore: (updatedProcurements: KeraProcurement[]) => void;
  triggerToast: (msg: string) => void;
}

export default function EvaluationSection({
  detailedProcurement,
  procurements,
  handleSaveStore,
  triggerToast
}: EvaluationSectionProps) {
  // Local toggles for collapsible sections
  const [techOpen, setTechOpen] = useState(true);
  const [finOpen, setFinOpen] = useState(false);

  // Edit State
  const [isEditing, setIsEditing] = useState(false);

  // Form states matching KeraProcurement fields
  const [evaluationType, setEvaluationType] = useState<"Total Evaluation" | "Package Evaluation">("Total Evaluation");
  const [bidders, setBidders] = useState<KeraBidder[]>([]);
  const [techEvalApprovalDate, setTechEvalApprovalDate] = useState("");
  const [financialOpeningDate, setFinancialOpeningDate] = useState("");
  const [financialEvalApprovalDate, setFinancialEvalApprovalDate] = useState("");

  // Bid Validity Extension Form state
  const [showExtensionForm, setShowExtensionForm] = useState(false);
  const [newRevisedDate, setNewRevisedDate] = useState("");
  const [newApprovalDate, setNewApprovalDate] = useState("");
  const [newExtRemarks, setNewExtRemarks] = useState("");
  const [bidExtensions, setBidExtensions] = useState<KeraBidExtension[]>([]);

  // QCBS Parameters (Consultancy)
  const [minQualTechScore, setMinQualTechScore] = useState(75);
  const [techWeight, setTechWeight] = useState(80);
  const [finWeight, setFinWeight] = useState(20);

  // Custom Max Scores for each of the 5 criteria (preset options)
  const [maxSpecificExperience, setMaxSpecificExperience] = useState(10);
  const [maxMethodology, setMaxMethodology] = useState(20);
  const [maxKeyPersonnel, setMaxKeyPersonnel] = useState(50);
  const [maxTransferOfKnowledge, setMaxTransferOfKnowledge] = useState(10);
  const [maxParticipationByNationals, setMaxParticipationByNationals] = useState(10);
  const [isTransferOfKnowledgeEnabled, setIsTransferOfKnowledgeEnabled] = useState(true);
  const [isParticipationByNationalsEnabled, setIsParticipationByNationalsEnabled] = useState(true);

  // Outcome/Cancellation in case of zero bidders
  const [cancellationType, setCancellationType] = useState<"Cancel" | "Cancel & Retender" | "">("");
  const [cancellationReason, setCancellationReason] = useState("");

  // Track the active bidder tab for editing scores
  const [activeBidderIndex, setActiveBidderIndex] = useState(0);

  const isConsultancy = 
    detailedProcurement.categoryOfProcurement === "Consultant Service" || 
    detailedProcurement.categoryOfProcurement === "Individual Consultant";

  const isTwoEnvelope = 
    detailedProcurement.biddingProcessType === "Single Stage – Two Envelope" || 
    isConsultancy; // Consultancy is always two-envelope / QCBS styled

  // Initialize form states when opening edit mode
  const startEditing = () => {
    setEvaluationType(detailedProcurement.evaluationType as any || "Total Evaluation");
    setBidders(detailedProcurement.bidders ? JSON.parse(JSON.stringify(detailedProcurement.bidders)) : []);
    setTechEvalApprovalDate(detailedProcurement.techEvalApprovalDate || "");
    setFinancialOpeningDate(detailedProcurement.financialOpeningDate || "");
    setFinancialEvalApprovalDate(detailedProcurement.financialEvalApprovalDate || "");
    setBidExtensions(detailedProcurement.bidExtensions || []);
    setMinQualTechScore(detailedProcurement.minQualifyingTechnicalScore || 75);
    setTechWeight(detailedProcurement.techWeightage || 80);
    setFinWeight(detailedProcurement.finWeightage || 20);
    
    // Custom presets init
    setMaxSpecificExperience(detailedProcurement.maxSpecificExperience ?? 10);
    setMaxMethodology(detailedProcurement.maxMethodology ?? 20);
    setMaxKeyPersonnel(detailedProcurement.maxKeyPersonnel ?? 50);
    setMaxTransferOfKnowledge(detailedProcurement.maxTransferOfKnowledge ?? 10);
    setMaxParticipationByNationals(detailedProcurement.maxParticipationByNationals ?? 10);
    setIsTransferOfKnowledgeEnabled(detailedProcurement.isTransferOfKnowledgeEnabled ?? true);
    setIsParticipationByNationalsEnabled(detailedProcurement.isParticipationByNationalsEnabled ?? true);

    setCancellationType(detailedProcurement.cancellationType || "");
    setCancellationReason(detailedProcurement.cancellationReason || "");
    setActiveBidderIndex(0);
    setIsEditing(true);
    triggerToast("Entered Evaluation Editing Mode");
  };

  const cancelEditing = () => {
    setIsEditing(false);
  };

  // Safe Bidder State Builders
  const setBiddersCount = (count: number) => {
    const currentList = [...bidders];
    if (count > currentList.length) {
      // Append new bidders
      const diff = count - currentList.length;
      const appended: KeraBidder[] = Array.from({ length: diff }).map((_, i) => ({
        id: `bidder-${Date.now()}-${currentList.length + i}`,
        name: `Bidder #${currentList.length + i + 1}`,
        address: "",
        email: "",
        phone: "",
        techStatus: "Responsive",
        quotedAmount: 0,
        gstPercent: 18,
        totalAmount: 0,
        // QCBS
        specificExperience: 0,
        methodology: 0,
        keyPersonnel: 0,
        transferOfKnowledge: 0,
        participationByNationals: 0,
        totalTechnicalScore: 0,
        techStatusQCBS: "Qualified",
        financialProposalAmount: 0,
        financialScore: 0,
        combinedScore: 0,
        combinedRank: 1
      }));
      setBidders([...currentList, ...appended]);
    } else if (count < currentList.length) {
      // Trim lists
      setBidders(currentList.slice(0, count));
    }
    setActiveBidderIndex(0);
  };

  // Handle addition of a bid extension
  const addBidExtension = () => {
    if (!newRevisedDate) {
      triggerToast("Error: Revised Validity End Date is required.");
      return;
    }
    if (!newApprovalDate) {
      triggerToast("Error: Approval date is required.");
      return;
    }

    const baseDate = detailedProcurement.bidValidityEndDate || detailedProcurement.tenderOpeningDate;
    if (baseDate && new Date(newRevisedDate) <= new Date(baseDate)) {
      triggerToast("Error: Revised validity date must be later than previous validity date.");
      return;
    }

    const previousDate = bidExtensions.length > 0 
      ? bidExtensions[bidExtensions.length - 1].revisedValidity 
      : (detailedProcurement.bidValidityEndDate || "");

    const ext: KeraBidExtension = {
      id: `ext-${Date.now()}`,
      previousValidity: previousDate,
      revisedValidity: newRevisedDate,
      approvalDate: newApprovalDate,
      remarks: newExtRemarks || "Routine extension approved by competent authority."
    };

    const updatedExts = [...bidExtensions, ext];
    setBidExtensions(updatedExts);
    setNewRevisedDate("");
    setNewApprovalDate("");
    setNewExtRemarks("");
    setShowExtensionForm(false);
    triggerToast(`Added Bid Extension #${updatedExts.length} successfully!`);
  };

  const removeBidExtension = (id: string) => {
    setBidExtensions(prev => prev.filter(e => e.id !== id));
    triggerToast("Bid Extension log removed.");
  };

  const handleToggleTransferOfKnowledge = (checked: boolean) => {
    setIsTransferOfKnowledgeEnabled(checked);
    setBidders(prev => prev.map(b => {
      const exp = Number(b.specificExperience || 0);
      const meth = Number(b.methodology || 0);
      const keyPers = Number(b.keyPersonnel || 0);
      const tok = checked ? Number(b.transferOfKnowledge || 0) : 0;
      const nat = isParticipationByNationalsEnabled ? Number(b.participationByNationals || 0) : 0;
      const score = exp + meth + keyPers + tok + nat;
      return {
        ...b,
        transferOfKnowledge: checked ? b.transferOfKnowledge : 0,
        totalTechnicalScore: score,
        techStatusQCBS: score >= minQualTechScore ? "Qualified" : "Not Qualified"
      };
    }));
  };

  const handleToggleParticipationByNationals = (checked: boolean) => {
    setIsParticipationByNationalsEnabled(checked);
    setBidders(prev => prev.map(b => {
      const exp = Number(b.specificExperience || 0);
      const meth = Number(b.methodology || 0);
      const keyPers = Number(b.keyPersonnel || 0);
      const tok = isTransferOfKnowledgeEnabled ? Number(b.transferOfKnowledge || 0) : 0;
      const nat = checked ? Number(b.participationByNationals || 0) : 0;
      const score = exp + meth + keyPers + tok + nat;
      return {
        ...b,
        participationByNationals: checked ? b.participationByNationals : 0,
        totalTechnicalScore: score,
        techStatusQCBS: score >= minQualTechScore ? "Qualified" : "Not Qualified"
      };
    }));
  };

  const handleMinQualTechScoreChange = (score: number) => {
    setMinQualTechScore(score);
    setBidders(prev => prev.map(b => {
      const totalScore = Number(b.totalTechnicalScore || 0);
      return {
        ...b,
        techStatusQCBS: totalScore >= score ? "Qualified" : "Not Qualified"
      };
    }));
  };

  // Bidder Input state mapper
  const updateBidderField = (index: number, key: keyof KeraBidder, val: any) => {
    const list = [...bidders];
    const bidder = { ...list[index], [key]: val };

    // Calculate sum of Technical parameters for QCBS
    if (
      key === "specificExperience" ||
      key === "methodology" ||
      key === "keyPersonnel" ||
      key === "transferOfKnowledge" ||
      key === "participationByNationals"
    ) {
      const exp = Number(bidder.specificExperience || 0);
      const meth = Number(bidder.methodology || 0);
      const keyPers = Number(bidder.keyPersonnel || 0);
      const tok = isTransferOfKnowledgeEnabled ? Number(bidder.transferOfKnowledge || 0) : 0;
      const nat = isParticipationByNationalsEnabled ? Number(bidder.participationByNationals || 0) : 0;
      
      const score = exp + meth + keyPers + tok + nat;
      bidder.totalTechnicalScore = score;
      bidder.techStatusQCBS = bidder.totalTechnicalScore >= minQualTechScore ? "Qualified" : "Not Qualified";
    }

    if (key === "quotedAmount" || key === "gstPercent") {
      const amt = Number(bidder.quotedAmount || 0);
      const gst = Number(bidder.gstPercent || 0);
      bidder.totalAmount = Math.round(amt * (1 + gst / 100));
    }

    list[index] = bidder;
    setBidders(list);
  };

  // Perform Automated Metric Calculations before Saving
  const handleSave = () => {
    // 1. Weightage check
    if (isConsultancy && (Number(techWeight) + Number(finWeight) !== 100)) {
      triggerToast("Error: Weights for Technical and Financial scoring must sum exactly to 100%.");
      return;
    }

    // Validation check against custom max scores
    if (isConsultancy) {
      for (const bidder of bidders) {
        if (Number(bidder.specificExperience || 0) > Number(maxSpecificExperience)) {
          triggerToast(`Validation error: Bidder "${bidder.name}" has ${bidder.specificExperience} marks which exceeds maximum allowed of ${maxSpecificExperience} for Specific Experience.`);
          return;
        }
        if (Number(bidder.methodology || 0) > Number(maxMethodology)) {
          triggerToast(`Validation error: Bidder "${bidder.name}" has ${bidder.methodology} marks which exceeds maximum allowed of ${maxMethodology} for Methodology.`);
          return;
        }
        if (Number(bidder.keyPersonnel || 0) > Number(maxKeyPersonnel)) {
          triggerToast(`Validation error: Bidder "${bidder.name}" has ${bidder.keyPersonnel} marks which exceeds maximum allowed of ${maxKeyPersonnel} for Key Personnel.`);
          return;
        }
        if (isTransferOfKnowledgeEnabled && Number(bidder.transferOfKnowledge || 0) > Number(maxTransferOfKnowledge)) {
          triggerToast(`Validation error: Bidder "${bidder.name}" has ${bidder.transferOfKnowledge} marks which exceeds maximum allowed of ${maxTransferOfKnowledge} for Transfer of Knowledge.`);
          return;
        }
        if (isParticipationByNationalsEnabled && Number(bidder.participationByNationals || 0) > Number(maxParticipationByNationals)) {
          triggerToast(`Validation error: Bidder "${bidder.name}" has ${bidder.participationByNationals} marks which exceeds maximum allowed of ${maxParticipationByNationals} for Participation by Nationals.`);
          return;
        }
      }
    }

    // 2. Validate dates
    if (techEvalApprovalDate && detailedProcurement.tenderOpeningDate) {
      if (new Date(techEvalApprovalDate) < new Date(detailedProcurement.tenderOpeningDate)) {
        triggerToast("Error: Technical Evaluation approval date cannot be earlier than Tender Opening date.");
        return;
      }
    }

    if (financialOpeningDate && techEvalApprovalDate) {
      if (new Date(financialOpeningDate) < new Date(techEvalApprovalDate)) {
        triggerToast("Error: Financial Opening date cannot be earlier than Technical Evaluation approval date.");
        return;
      }
    }

    if (financialEvalApprovalDate && financialOpeningDate) {
      if (new Date(financialEvalApprovalDate) < new Date(financialOpeningDate)) {
        triggerToast("Error: Financial Evaluation approval date cannot be earlier than Financial Opening date.");
        return;
      }
    }

    // 3. QCBS Score Computations & Rank assignments
    let processedBidders = [...bidders];
    if (isConsultancy && processedBidders.length > 0) {
      // Clean and recalculate all bidder technical scores with current presets first
      processedBidders = processedBidders.map(b => {
        const exp = Number(b.specificExperience || 0);
        const meth = Number(b.methodology || 0);
        const keyPers = Number(b.keyPersonnel || 0);
        const tok = isTransferOfKnowledgeEnabled ? Number(b.transferOfKnowledge || 0) : 0;
        const nat = isParticipationByNationalsEnabled ? Number(b.participationByNationals || 0) : 0;
        const totalTech = exp + meth + keyPers + tok + nat;
        return {
          ...b,
          transferOfKnowledge: isTransferOfKnowledgeEnabled ? b.transferOfKnowledge : 0,
          participationByNationals: isParticipationByNationalsEnabled ? b.participationByNationals : 0,
          totalTechnicalScore: totalTech,
          techStatusQCBS: totalTech >= minQualTechScore ? ("Qualified" as const) : ("Not Qualified" as const)
        };
      });

      // Find lowest financial proposal amount among qualified consultants
      const qualified = processedBidders.filter(b => b.techStatusQCBS === "Qualified");
      const lowestFin = qualified.length > 0 
        ? Math.min(...qualified.map(b => Number(b.financialProposalAmount || 9999999999)))
        : 0;

      processedBidders = processedBidders.map(b => {
        if (b.techStatusQCBS !== "Qualified") {
          return {
            ...b,
            financialScore: 0,
            combinedScore: 0,
            combinedRank: 99
          };
        }
        
        // Sf = (Fm / F) * 100
        const fProp = Number(b.financialProposalAmount || 0);
        const fScore = fProp > 0 ? Math.round((lowestFin / fProp) * 1000) / 10 : 0;
        
        // Combined score = (T * Tw) + (F * Fw)
        const tScore = Number(b.totalTechnicalScore || 0);
        const combScore = Math.round(((tScore * (techWeight / 100)) + (fScore * (finWeight / 100))) * 10) / 10;

        return {
          ...b,
          financialScore: fScore,
          combinedScore: combScore
        };
      });

      // Rank mapping
      const sortedQualified = [...processedBidders]
        .filter(b => b.techStatusQCBS === "Qualified")
        .sort((x, y) => (y.combinedScore || 0) - (x.combinedScore || 0));

      processedBidders = processedBidders.map(b => {
        if (b.techStatusQCBS !== "Qualified") {
          return { ...b, combinedRank: 99 };
        }
        const idx = sortedQualified.findIndex(s => s.id === b.id);
        return {
          ...b,
          combinedRank: idx + 1
        };
      });
    }

    // 4. Set final status based on progress
    let nextStatus = detailedProcurement.status;
    if (processedBidders.length > 0) {
      if (financialEvalApprovalDate || financialOpeningDate) {
        nextStatus = "Under Evaluation (Financial)";
      } else {
        nextStatus = "Under Evaluation (Technical)";
      }
    }

    // 5. Update array
    const updated = procurements.map(p => {
      if (p.id === detailedProcurement.id) {
        return {
          ...p,
          evaluationType,
          bidders: processedBidders,
          numBidders: processedBidders.length,
          techEvalApprovalDate: techEvalApprovalDate || undefined,
          financialOpeningDate: financialOpeningDate || undefined,
          financialEvalApprovalDate: financialEvalApprovalDate || undefined,
          bidValidityExtensionNeeded: bidExtensions.length > 0,
          revisedBidValidityEndDate: bidExtensions.length > 0 ? bidExtensions[bidExtensions.length - 1].revisedValidity : undefined,
          bidExtensions: bidExtensions.length > 0 ? bidExtensions : undefined,
          minQualifyingTechnicalScore: isConsultancy ? minQualTechScore : undefined,
          techWeightage: isConsultancy ? techWeight : undefined,
          finWeightage: isConsultancy ? finWeight : undefined,
          maxSpecificExperience: isConsultancy ? maxSpecificExperience : undefined,
          maxMethodology: isConsultancy ? maxMethodology : undefined,
          maxKeyPersonnel: isConsultancy ? maxKeyPersonnel : undefined,
          maxTransferOfKnowledge: isConsultancy ? maxTransferOfKnowledge : undefined,
          maxParticipationByNationals: isConsultancy ? maxParticipationByNationals : undefined,
          isTransferOfKnowledgeEnabled: isConsultancy ? isTransferOfKnowledgeEnabled : undefined,
          isParticipationByNationalsEnabled: isConsultancy ? isParticipationByNationalsEnabled : undefined,
          cancellationType: processedBidders.length === 0 ? cancellationType : undefined,
          cancellationReason: processedBidders.length === 0 ? cancellationReason : undefined,
          status: nextStatus as any
        };
      }
      return p;
    });

    handleSaveStore(updated);
    setIsEditing(false);
    triggerToast("Section 5: Evaluation & Compliance Matrices updated successfully!");
  };

  // Read-only compliance alerts or H1 checker
  const h1Analysis = useMemo(() => {
    const list = detailedProcurement.bidders || [];
    if (!isConsultancy || list.length === 0) return null;

    const qualified = list.filter(b => b.techStatusQCBS === "Qualified");
    if (qualified.length === 0) return null;

    // Highest combined score (H1)
    const sortedComb = [...qualified].sort((x, y) => (y.combinedScore || 0) - (x.combinedScore || 0));
    const h1 = sortedComb[0];

    // Lowest financial proposal price among qualified
    const sortedFin = [...qualified].sort((x, y) => (x.financialProposalAmount || 0) - (y.financialProposalAmount || 0));
    const lowestPrice = sortedFin[0];

    const isH1NotLowestPrice = h1.id !== lowestPrice.id;

    return {
      h1Name: h1.name,
      h1Score: h1.combinedScore,
      lowestPriceName: lowestPrice.name,
      lowestPriceAmt: lowestPrice.financialProposalAmount,
      isH1NotLowestPrice
    };
  }, [detailedProcurement, isConsultancy]);

  return (
    <div className="bg-white rounded-xl border border-slate-200 shadow-3xs p-5 space-y-4">
      {/* HEADER CARD */}
      <div className="flex items-center justify-between border-b border-slate-100 pb-3">
        <div className="flex items-center gap-2">
          <Award className="w-4 h-4 text-emerald-600" />
          <h4 className="font-bold text-slate-900 uppercase tracking-wider text-[11px]">Section 5: Evaluation Details</h4>
        </div>
        {!isEditing && !detailedProcurement.cancellationType && (
          <button
            onClick={startEditing}
            className="px-3 py-1.5 rounded-lg border border-emerald-200 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 text-[11px] font-black tracking-wide flex items-center gap-1.5 cursor-pointer transition-all"
          >
            Edit Evaluation details
          </button>
        )}
      </div>

      {isEditing ? (
        /* ==================== EDIT MODE PANEL ==================== */
        <div className="space-y-4">
          
          {/* A. COLLAPSIBLE TECHNICAL EVALUATION PANEL */}
          <div className="border border-slate-200 rounded-xl overflow-hidden shadow-2xs">
            <button
              type="button"
              onClick={() => setTechOpen(!techOpen)}
              className="w-full flex items-center justify-between p-3.5 bg-slate-50/70 border-b border-slate-200 hover:bg-slate-100 transition-colors text-left"
            >
              <div className="flex items-center gap-2">
                <Sliders className="w-4 h-4 text-emerald-600" />
                <span className="font-extrabold text-slate-800 text-xs uppercase tracking-wider">A. Technical Evaluation Phase</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-[10px] font-black uppercase text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200">ACTIVE</span>
                {techOpen ? <ChevronUp className="w-4 h-4 text-slate-500" /> : <ChevronDown className="w-4 h-4 text-slate-500" />}
              </div>
            </button>

            {techOpen && (
              <div className="p-4 bg-white space-y-4 animate-in slide-in-from-top-2 duration-150">
                {/* 1. Bid Validity Extensions Tracker */}
                <div className="border border-slate-200/80 rounded-lg p-3 bg-slate-50/50 space-y-3">
                  <div className="flex items-center justify-between">
                    <div>
                      <span className="block text-[10px] uppercase font-black text-rose-800 tracking-wider">Bid Validity Extensions Log</span>
                      <p className="text-[9.5px] text-slate-500">Track and serial number formal bid validity revised date approvals.</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setShowExtensionForm(!showExtensionForm)}
                      className="px-2.5 py-1 text-[10.5px] bg-sky-50 text-sky-800 hover:bg-sky-100 font-bold border border-sky-200 rounded-md flex items-center gap-1 cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      Add Extension Logs
                    </button>
                  </div>

                  {/* Extension Fields Form */}
                  {showExtensionForm && (
                     <div className="bg-white p-3 border border-slate-200 rounded-lg space-y-2.5 animate-in fade-in duration-100">
                       <h5 className="text-[10px] font-black text-slate-700 uppercase">New Extension Details</h5>
                       <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                         <div>
                           <label className="block text-[9.5px] font-bold text-slate-550 mb-0.5">Revised Validity End Date <span className="text-red-500">*</span></label>
                           <input
                             type="date"
                             value={newRevisedDate}
                             onChange={e => setNewRevisedDate(e.target.value)}
                             className="w-full border border-slate-300 rounded p-1.5 text-xs text-slate-800 font-semibold"
                           />
                         </div>
                         <div>
                           <label className="block text-[9.5px] font-bold text-slate-550 mb-0.5">Approval Date <span className="text-red-500">*</span></label>
                           <input
                             type="date"
                             value={newApprovalDate}
                             onChange={e => setNewApprovalDate(e.target.value)}
                             className="w-full border border-slate-300 rounded p-1.5 text-xs text-slate-800 font-semibold"
                           />
                         </div>
                         <div className="md:col-span-2">
                           <label className="block text-[9.5px] font-bold text-slate-550 mb-0.5">Remarks / Justification</label>
                           <input
                             type="text"
                             placeholder="e.g. Delays in completing technical analysis."
                             value={newExtRemarks}
                             onChange={e => setNewExtRemarks(e.target.value)}
                             className="w-full border border-slate-300 rounded p-1.5 text-xs"
                           />
                         </div>
                       </div>
                       <div className="flex gap-2 justify-end pt-1">
                         <button
                           type="button"
                           onClick={() => setShowExtensionForm(false)}
                           className="px-2.5 py-1 text-[10px] bg-slate-100 hover:bg-slate-200 rounded font-bold"
                         >
                           Cancel
                         </button>
                         <button
                           type="button"
                           onClick={addBidExtension}
                           className="px-2.5 py-1 text-[10px] bg-amber-600 hover:bg-amber-700 text-white font-bold rounded"
                         >
                           Confirm Extension
                         </button>
                       </div>
                     </div>
                  )}

                  {/* Existing extensions list */}
                  {bidExtensions.length > 0 ? (
                    <div className="border border-slate-200 rounded-lg overflow-x-auto bg-white">
                      <table className="w-full text-left font-sans text-xs">
                        <thead className="bg-slate-50 border-b border-slate-200 font-black text-slate-650 text-[9.5px] uppercase">
                          <tr>
                            <th className="p-2">#</th>
                            <th className="p-2">Previous End Date</th>
                            <th className="p-2">Revised End Date</th>
                            <th className="p-2">Approval Date</th>
                            <th className="p-2">Remarks</th>
                            <th className="p-2 text-center">Action</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 font-medium text-slate-800">
                          {bidExtensions.map((ext, index) => (
                            <tr key={ext.id}>
                              <td className="p-2 font-mono font-bold text-slate-500">Ext #{index + 1}</td>
                              <td className="p-2 font-mono">{ext.previousValidity || "Tender Original"}</td>
                              <td className="p-2 font-mono text-amber-900 font-black">{ext.revisedValidity}</td>
                              <td className="p-2 font-mono">{ext.approvalDate}</td>
                              <td className="p-2 italic max-w-[150px] truncate" title={ext.remarks}>{ext.remarks}</td>
                              <td className="p-2 text-center">
                                <button
                                  type="button"
                                  onClick={() => removeBidExtension(ext.id)}
                                  className="text-red-600 hover:text-red-800 p-1 cursor-pointer"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  ) : (
                    <div className="text-[10px] italic text-slate-400 p-1 text-center font-semibold bg-white rounded border border-slate-250 border-dashed">No Bid validity extensions recorded for this tender.</div>
                  )}
                </div>

                {/* 2. Evaluation Scope Config */}
                <div className="p-3.5 bg-slate-50/80 border border-slate-200 rounded-lg space-y-3">
                  <span className="block text-[10px] uppercase font-black text-slate-600 tracking-wider">Evaluation Scope Adjustments</span>
                  
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-[10.5px] font-black text-slate-700 uppercase mb-1">Evaluation Scope Method</label>
                      {detailedProcurement.categoryOfProcurement === "Non-Consultant Service" ? (
                        <div className="p-2 bg-slate-150 text-slate-700 font-black text-xs rounded border border-slate-300">
                          🔒 Total Evaluation (Required for Non-Consultancy)
                        </div>
                      ) : isConsultancy ? (
                        <div className="p-2 bg-indigo-50 text-indigo-800 font-black text-xs rounded border border-indigo-200 flex items-center gap-1">
                          🔒 QCBS Technical Scoring Framework (Consultancy)
                        </div>
                      ) : (
                        <select
                          value={evaluationType}
                          onChange={e => setEvaluationType(e.target.value as any)}
                          className="w-full border border-slate-350 bg-white rounded px-2 py-1 text-xs font-semibold"
                        >
                          <option value="Total Evaluation">Total Evaluation (Entire Tender)</option>
                          <option value="Package Evaluation">Package Evaluation (Multi-Lot Packages)</option>
                        </select>
                      )}
                    </div>

                    {isConsultancy && (
                      <div className="md:col-span-2 grid grid-cols-1 md:grid-cols-3 gap-3 p-3 bg-indigo-50/50 border border-indigo-100 rounded-lg animate-in fade-in duration-200 font-sans">
                        <div className="md:col-span-3">
                          <span className="text-[10px] uppercase font-black text-indigo-800 tracking-wider">QCBS Compliance Grid Setup</span>
                        </div>
                        <div>
                          <label className="block text-[9.5px] font-bold text-slate-600 mb-0.5">Min Qualifying Tech Score <span className="text-red-500">*</span></label>
                           <input
                             type="number"
                             min="50"
                             max="100"
                             value={minQualTechScore}
                             onChange={e => handleMinQualTechScoreChange(Number(e.target.value))}
                             className="w-full border border-slate-300 rounded p-1 text-xs text-slate-800 font-mono font-bold"
                           />
                        </div>
                        <div>
                          <label className="block text-[9.5px] font-bold text-slate-600 mb-0.5">Tech Weight (%) <span className="text-red-500">*</span></label>
                           <input
                             type="number"
                             min="0"
                             max="100"
                             value={techWeight}
                             onChange={e => {
                               const tw = Number(e.target.value);
                               setTechWeight(tw);
                               setFinWeight(Math.max(0, 100 - tw));
                             }}
                             className="w-full border border-slate-300 rounded p-1 text-xs text-slate-800 font-mono font-bold"
                           />
                        </div>
                        <div>
                          <label className="block text-[9.5px] font-bold text-slate-600 mb-0.5">Fin Weight (%) <span className="text-red-500">*</span></label>
                           <input
                             type="number"
                             min="0"
                             max="100"
                             value={finWeight}
                             onChange={e => {
                               const fw = Number(e.target.value);
                               setFinWeight(fw);
                               setTechWeight(Math.max(0, 100 - fw));
                             }}
                             className="w-full border border-slate-300 rounded p-1 text-xs text-indigo-800 font-mono font-bold"
                           />
                        </div>

                        {/* Criteria Custom Max Scores Presets Sub-grid */}
                        <div className="md:col-span-3 border-t border-indigo-150 pt-2.5 mt-1 space-y-2">
                          <div className="flex items-center justify-between">
                            <div>
                              <span className="text-[9.5px] uppercase font-black text-slate-700 tracking-wider block">QCBS Criteria Max Scores (Presets Setup)</span>
                              <span className="text-[8.5px] text-slate-500 font-normal">Preset custom marks for each head of evaluation. Optionally disable optional heads if not applicable.</span>
                            </div>
                            <div className="bg-slate-200 text-slate-800 px-2 py-0.5 rounded font-mono font-bold text-[9px] whitespace-nowrap">
                              Total Preset Max: <span className="font-extrabold text-blue-850">{
                                Number(maxSpecificExperience) + 
                                Number(maxMethodology) + 
                                Number(maxKeyPersonnel) + 
                                (isTransferOfKnowledgeEnabled ? Number(maxTransferOfKnowledge) : 0) + 
                                (isParticipationByNationalsEnabled ? Number(maxParticipationByNationals) : 0)
                              }</span> Marks
                            </div>
                          </div>

                          <div className="grid grid-cols-1 md:grid-cols-5 gap-2 pt-1 bg-white p-2.5 border rounded-lg">
                            <div>
                              <label className="block text-[9px] font-bold text-slate-600 mb-1" title="Consultant's specific experience relevant to the assignment">1. Specific Exp.</label>
                              <input
                                type="number"
                                min="1"
                                value={maxSpecificExperience}
                                onChange={e => {
                                  setMaxSpecificExperience(Number(e.target.value));
                                }}
                                className="w-full border border-slate-250 rounded p-1 text-xs font-mono font-bold bg-slate-50/50"
                              />
                            </div>

                            <div>
                              <label className="block text-[9px] font-bold text-slate-600 mb-1" title="Adequacy of the proposed work plan and methodology">2. Methodology (Req.)</label>
                              <input
                                type="number"
                                min="1"
                                value={maxMethodology}
                                onChange={e => {
                                  setMaxMethodology(Number(e.target.value));
                                }}
                                className="w-full border border-slate-250 rounded p-1 text-xs font-mono font-bold bg-slate-50/50"
                              />
                            </div>

                            <div>
                              <label className="block text-[9px] font-bold text-slate-600 mb-1" title="Key professional staff qualifications and competence">3. Key Personnel (Req.)</label>
                              <input
                                type="number"
                                min="1"
                                value={maxKeyPersonnel}
                                onChange={e => {
                                  setMaxKeyPersonnel(Number(e.target.value));
                                }}
                                className="w-full border border-slate-250 rounded p-1 text-xs font-mono font-bold bg-slate-50/50"
                              />
                            </div>

                            <div className={`p-1 border rounded bg-slate-50/10 ${!isTransferOfKnowledgeEnabled ? "opacity-60 bg-slate-55" : "border-indigo-100"}`}>
                              <div className="flex items-center gap-1.5 mb-1 justify-between">
                                <label className="text-[9px] font-extrabold text-slate-600 truncate" title="Transfer of knowledge program (training)">4. Tech Transfer</label>
                                <input
                                  type="checkbox"
                                  checked={isTransferOfKnowledgeEnabled}
                                  onChange={e => handleToggleTransferOfKnowledge(e.target.checked)}
                                  className="h-3.5 w-3.5 text-indigo-600 rounded"
                                />
                              </div>
                              <input
                                type="number"
                                min="1"
                                disabled={!isTransferOfKnowledgeEnabled}
                                value={maxTransferOfKnowledge}
                                onChange={e => setMaxTransferOfKnowledge(Number(e.target.value))}
                                className="w-full border border-slate-250 rounded p-0.5 text-xs font-mono font-bold disabled:bg-slate-100 disabled:opacity-50"
                              />
                            </div>

                            <div className={`p-1 border rounded bg-slate-50/10 ${!isParticipationByNationalsEnabled ? "opacity-60 bg-slate-55" : "border-emerald-100"}`}>
                              <div className="flex items-center gap-1.5 mb-1 justify-between">
                                <label className="text-[9px] font-extrabold text-slate-600 truncate" title="Participation by national experts (local participation)">5. Nationals Partic.</label>
                                <input
                                  type="checkbox"
                                  checked={isParticipationByNationalsEnabled}
                                  onChange={e => handleToggleParticipationByNationals(e.target.checked)}
                                  className="h-3.5 w-3.5 text-emerald-600 rounded"
                                />
                              </div>
                              <input
                                type="number"
                                min="1"
                                disabled={!isParticipationByNationalsEnabled}
                                value={maxParticipationByNationals}
                                onChange={e => setMaxParticipationByNationals(Number(e.target.value))}
                                className="w-full border border-slate-250 rounded p-0.5 text-xs font-mono font-bold disabled:bg-slate-100 disabled:opacity-50"
                              />
                            </div>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                </div>

                {/* 3. Number of Bidders */}
                <div className="space-y-3.5">
                  <div>
                    <label className="block text-[10px] font-black text-slate-600 uppercase mb-1">Set Bidder Entries Count</label>
                    <div className="flex gap-2">
                      {[0, 1, 2, 3, 4, 5, 6].map(val => (
                        <button
                          key={val}
                          type="button"
                          onClick={() => setBiddersCount(val)}
                          className={`px-3 py-1 text-xs font-mono font-bold border rounded-lg cursor-pointer transition-all ${
                            bidders.length === val 
                              ? "bg-slate-800 text-white border-slate-800" 
                              : "bg-white text-slate-700 border-slate-300 hover:bg-slate-50"
                          }`}
                        >
                          {val} Bidders
                        </button>
                      ))}
                    </div>
                  </div>

                  {bidders.length === 0 ? (
                    <div className="p-3.5 bg-rose-50 border border-rose-200/60 rounded-xl space-y-3 animate-in zoom-in-95 duration-100">
                      <span className="text-[10px] font-black uppercase text-rose-800 tracking-wider block">⚠️ ZERO BIDDERS SITUATION LOGGED</span>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                        <div>
                          <label className="block text-[9px] font-bold text-slate-550 mb-0.5 uppercase">Tender Cancel Outcome</label>
                          <select
                            value={cancellationType}
                            onChange={e => setCancellationType(e.target.value as any)}
                            className="w-full border border-slate-300 bg-white rounded p-1 text-xs"
                          >
                            <option value="">-- Choose Cancellation Choice --</option>
                            <option value="Cancel">Cancel Packages (Abort)</option>
                            <option value="Cancel & Retender">Cancel & Retender (Upload STEP re-authorization)</option>
                          </select>
                        </div>
                        <div>
                          <label className="block text-[9px] font-bold text-slate-550 mb-0.5 uppercase">Cancellation Reason Justification</label>
                          <input
                            type="text"
                            value={cancellationReason}
                            onChange={e => setCancellationReason(e.target.value)}
                            placeholder="e.g. Lack of competition, all bids rejected."
                            className="w-full border border-slate-300 rounded p-1.5 text-xs text-slate-800"
                          />
                        </div>
                      </div>
                    </div>
                  ) : (
                    /* Bidder Tabbed inputs panel */
                    <div className="border border-slate-200 rounded-xl overflow-hidden shadow-2xs">
                      {/* Bidder selector strip */}
                      <div className="flex bg-slate-100 border-b border-slate-200 p-1 gap-1 overflow-x-auto">
                        {bidders.map((b, idx) => (
                          <button
                            key={b.id}
                            type="button"
                            onClick={() => setActiveBidderIndex(idx)}
                            className={`px-3 py-1.5 rounded-md text-[10.5px] font-black uppercase tracking-tight truncate min-w-[90px] cursor-pointer transition-all ${
                              activeBidderIndex === idx 
                                ? "bg-white text-slate-900 border border-slate-300 shadow-3xs" 
                                : "text-slate-500 hover:bg-slate-50 hover:text-slate-800"
                            }`}
                          >
                            🧑‍💻 Bidder #{idx + 1}
                          </button>
                        ))}
                      </div>

                      {/* Active Bidder Editor Form */}
                      <div className="p-4 bg-white space-y-4 font-sans text-xs">
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
                          <div className="md:col-span-2">
                            <label className="block text-[9.5px] font-bold text-slate-500 mb-0.5">Bidder Legal Name <span className="text-red-500">*</span></label>
                            <input
                              type="text"
                              value={bidders[activeBidderIndex]?.name || ""}
                              onChange={e => updateBidderField(activeBidderIndex, "name", e.target.value)}
                              className="w-full border border-slate-300 rounded p-1.5 text-xs font-semibold text-slate-800"
                              required
                            />
                          </div>

                          <div>
                            <label className="block text-[9.5px] font-bold text-slate-500 mb-0.5">Technical Qualification Status</label>
                            {isConsultancy ? (
                              <div className="p-2 border border-slate-200 bg-slate-50 text-slate-600 font-bold rounded">
                                Computed by score matrix: <span className="text-indigo-800 uppercase">{bidders[activeBidderIndex]?.techStatusQCBS || "Qualified"}</span>
                              </div>
                            ) : (
                              <select
                                value={bidders[activeBidderIndex]?.techStatus || "Responsive"}
                                onChange={e => updateBidderField(activeBidderIndex, "techStatus", e.target.value)}
                                className="w-full border border-slate-300 bg-white rounded p-1 text-xs font-bold text-slate-800"
                              >
                                <option value="Responsive">Responsive (Pass)</option>
                                <option value="Non Responsive">Non Responsive (Disqualified/Fail)</option>
                              </select>
                            )}
                          </div>
                        </div>

                        {/* QCBS Interactive Scores Matrix */}
                        {isConsultancy && (
                          <div className="p-3.5 border border-indigo-150 bg-indigo-50/20 rounded-xl space-y-3 animate-in fade-in duration-200">
                             <div className="flex items-center gap-1.5 justify-between">
                               <div className="flex items-center gap-1">
                                 <Sliders className="w-3.5 h-3.5 text-indigo-700" />
                                 <span className="text-[10px] font-black uppercase text-indigo-800 tracking-wider">QCBS Technical Evaluation Scoresheet</span>
                               </div>
                               <div className="text-[9px] font-mono text-indigo-750 font-bold bg-indigo-100/55 px-2 py-0.5 rounded">
                                 Preset Total Max: {
                                    Number(maxSpecificExperience) + 
                                    Number(maxMethodology) + 
                                    Number(maxKeyPersonnel) + 
                                    (isTransferOfKnowledgeEnabled ? Number(maxTransferOfKnowledge) : 0) + 
                                    (isParticipationByNationalsEnabled ? Number(maxParticipationByNationals) : 0)
                                 } Marks
                               </div>
                             </div>

                             <div className="grid grid-cols-1 sm:grid-cols-5 gap-3.5">
                               {/* Specific Experience */}
                               <div>
                                 <label className="block text-[9px] font-bold text-slate-550 mb-0.5 whitespace-nowrap">1. Specific Exp. (Max {maxSpecificExperience})</label>
                                 <input
                                   type="number"
                                   min="0"
                                   max={maxSpecificExperience}
                                   value={bidders[activeBidderIndex]?.specificExperience || 0}
                                   onChange={e => updateBidderField(activeBidderIndex, "specificExperience", Number(e.target.value))}
                                   className={`w-full border rounded p-1 text-xs font-mono font-bold transition-all ${(bidders[activeBidderIndex]?.specificExperience || 0) > maxSpecificExperience ? 'border-rose-500 bg-rose-50 text-rose-900 shadow-xs' : 'border-slate-300'}`}
                                 />
                                 {(bidders[activeBidderIndex]?.specificExperience || 0) > maxSpecificExperience && (
                                   <span className="text-[8px] text-rose-600 font-black block mt-0.5">⚠️ Over limit of {maxSpecificExperience}</span>
                                 )}
                               </div>

                               {/* Methodology */}
                               <div>
                                 <label className="block text-[9px] font-bold text-slate-550 mb-0.5 whitespace-nowrap">2. Methodology (Max {maxMethodology})</label>
                                 <input
                                   type="number"
                                   min="0"
                                   max={maxMethodology}
                                   value={bidders[activeBidderIndex]?.methodology || 0}
                                   onChange={e => updateBidderField(activeBidderIndex, "methodology", Number(e.target.value))}
                                   className={`w-full border rounded p-1 text-xs font-mono font-bold transition-all ${(bidders[activeBidderIndex]?.methodology || 0) > maxMethodology ? 'border-rose-500 bg-rose-50 text-rose-900 shadow-xs' : 'border-slate-300'}`}
                                 />
                                 {(bidders[activeBidderIndex]?.methodology || 0) > maxMethodology && (
                                   <span className="text-[8px] text-rose-600 font-black block mt-0.5">⚠️ Over limit of {maxMethodology}</span>
                                 )}
                               </div>

                               {/* Key Personnel */}
                               <div>
                                 <label className="block text-[9px] font-bold text-slate-550 mb-0.5 whitespace-nowrap">3. Key Personnel (Max {maxKeyPersonnel})</label>
                                 <input
                                   type="number"
                                   min="0"
                                   max={maxKeyPersonnel}
                                   value={bidders[activeBidderIndex]?.keyPersonnel || 0}
                                   onChange={e => updateBidderField(activeBidderIndex, "keyPersonnel", Number(e.target.value))}
                                   className={`w-full border rounded p-1 text-xs font-mono font-bold transition-all ${(bidders[activeBidderIndex]?.keyPersonnel || 0) > maxKeyPersonnel ? 'border-rose-500 bg-rose-50 text-rose-900 shadow-xs' : 'border-slate-300'}`}
                                 />
                                 {(bidders[activeBidderIndex]?.keyPersonnel || 0) > maxKeyPersonnel && (
                                   <span className="text-[8px] text-rose-600 font-black block mt-0.5">⚠️ Over limit of {maxKeyPersonnel}</span>
                                 )}
                               </div>

                               {/* Transfer of Knowledge */}
                               <div className={!isTransferOfKnowledgeEnabled ? "opacity-55" : ""}>
                                 <label className="block text-[9px] font-bold text-slate-550 mb-0.5 whitespace-nowrap">
                                   4. Tech Transfer {isTransferOfKnowledgeEnabled ? `(Max ${maxTransferOfKnowledge})` : "(Disabled)"}
                                 </label>
                                 <input
                                   type="number"
                                   min="0"
                                   max={maxTransferOfKnowledge}
                                   disabled={!isTransferOfKnowledgeEnabled}
                                   value={isTransferOfKnowledgeEnabled ? (bidders[activeBidderIndex]?.transferOfKnowledge || 0) : 0}
                                   onChange={e => updateBidderField(activeBidderIndex, "transferOfKnowledge", Number(e.target.value))}
                                   className={`w-full border rounded p-1 text-xs font-mono font-bold transition-all disabled:bg-slate-100 disabled:text-slate-400 ${isTransferOfKnowledgeEnabled && (bidders[activeBidderIndex]?.transferOfKnowledge || 0) > maxTransferOfKnowledge ? 'border-rose-500 bg-rose-50 text-rose-900 shadow-xs' : 'border-slate-300'}`}
                                 />
                                 {isTransferOfKnowledgeEnabled && (bidders[activeBidderIndex]?.transferOfKnowledge || 0) > maxTransferOfKnowledge && (
                                   <span className="text-[8px] text-rose-600 font-black block mt-0.5">⚠️ Over limit of {maxTransferOfKnowledge}</span>
                                 )}
                               </div>

                               {/* Participation by Nationals */}
                               <div className={!isParticipationByNationalsEnabled ? "opacity-55" : ""}>
                                 <label className="block text-[9px] font-bold text-slate-550 mb-0.5 whitespace-nowrap">
                                   5. Nationals Part. {isParticipationByNationalsEnabled ? `(Max ${maxParticipationByNationals})` : "(Disabled)"}
                                 </label>
                                 <input
                                   type="number"
                                   min="0"
                                   max={maxParticipationByNationals}
                                   disabled={!isParticipationByNationalsEnabled}
                                   value={isParticipationByNationalsEnabled ? (bidders[activeBidderIndex]?.participationByNationals || 0) : 0}
                                   onChange={e => updateBidderField(activeBidderIndex, "participationByNationals", Number(e.target.value))}
                                   className={`w-full border rounded p-1 text-xs font-mono font-bold transition-all disabled:bg-slate-100 disabled:text-slate-400 ${isParticipationByNationalsEnabled && (bidders[activeBidderIndex]?.participationByNationals || 0) > maxParticipationByNationals ? 'border-rose-500 bg-rose-50 text-rose-900 shadow-xs' : 'border-slate-300'}`}
                                 />
                                 {isParticipationByNationalsEnabled && (bidders[activeBidderIndex]?.participationByNationals || 0) > maxParticipationByNationals && (
                                   <span className="text-[8px] text-rose-600 font-black block mt-0.5">⚠️ Over limit of {maxParticipationByNationals}</span>
                                 )}
                               </div>
                             </div>

                             <div className="pt-2 border-t border-slate-100 flex items-center justify-between font-mono">
                               <div className="text-[11px] font-black text-slate-755">
                                 Total Technical Score:{" "}
                                 <span className={`text-[12px] font-black ${
                                   (bidders[activeBidderIndex]?.totalTechnicalScore || 0) >= minQualTechScore 
                                     ? "text-emerald-700" 
                                     : "text-rose-700"
                                 }`}>
                                   {bidders[activeBidderIndex]?.totalTechnicalScore || 0} / {
                                      Number(maxSpecificExperience) + 
                                      Number(maxMethodology) + 
                                      Number(maxKeyPersonnel) + 
                                      (isTransferOfKnowledgeEnabled ? Number(maxTransferOfKnowledge) : 0) + 
                                      (isParticipationByNationalsEnabled ? Number(maxParticipationByNationals) : 0)
                                   }
                                 </span>
                                 <span className="text-[9.5px] font-sans font-bold text-slate-400 ml-2">
                                   (Min Qualifying: {minQualTechScore})
                                 </span>
                               </div>
                               <div className="text-[10.5px]">
                                 Status:{" "}
                                 <span className={`px-2 py-0.5 font-bold uppercase rounded text-[10px] ${
                                   (bidders[activeBidderIndex]?.totalTechnicalScore || 0) >= minQualTechScore
                                     ? "bg-emerald-50 text-emerald-800 border border-emerald-250 animate-pulse"
                                     : "bg-rose-50 text-rose-800 border border-rose-250"
                                 }`}>
                                   {(bidders[activeBidderIndex]?.totalTechnicalScore || 0) >= minQualTechScore ? "Qualified" : "Not Qualified"}
                                 </span>
                               </div>
                             </div>
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                </div>

                {/* 4. Technical Evaluation Approval Date */}
                <div>
                  <label className="block text-[10.5px] font-black text-slate-755 uppercase mb-1">Technical Evaluation Approval Date</label>
                  <div className="flex gap-2 max-w-xs">
                    <input
                      type="date"
                      value={techEvalApprovalDate}
                      onChange={e => setTechEvalApprovalDate(e.target.value)}
                      className="w-full border border-slate-350 rounded p-1.5 text-xs text-slate-800 font-mono"
                    />
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* B. COLLAPSIBLE FINANCIAL EVALUATION PANEL */}
          <div className="border border-slate-200 rounded-xl overflow-hidden shadow-2xs">
            <button
              type="button"
              onClick={() => {
                const responsiveBidders = bidders.filter(b => isConsultancy ? b.techStatusQCBS === "Qualified" : b.techStatus === "Responsive");
                if (responsiveBidders.length === 0) {
                  triggerToast("Warning: No technically responsive/qualified bidders exist yet to perform Financial Evaluation.");
                }
                setFinOpen(!finOpen);
              }}
              className="w-full flex items-center justify-between p-3.5 bg-slate-50/70 border-b border-slate-200 hover:bg-slate-100 transition-colors text-left"
            >
              <div className="flex items-center gap-2">
                <FileCheck className="w-4 h-4 text-sky-600" />
                <span className="font-extrabold text-slate-800 text-xs uppercase tracking-wider">B. Financial Evaluation Phase</span>
              </div>
              <div className="flex items-center gap-2">
                {bidders.some(b => isConsultancy ? b.techStatusQCBS === "Qualified" : b.techStatus === "Responsive") ? (
                  <span className="text-[10px] font-black uppercase text-sky-700 bg-sky-50 px-2 py-0.5 rounded-full border border-sky-200">OPEN</span>
                ) : (
                  <span className="text-[10px] font-black uppercase text-slate-500 bg-slate-100 px-2 py-0.5 rounded-full border border-slate-300 flex items-center gap-1">
                    <Lock className="w-3 h-3" /> LOCKED
                  </span>
                )}
                {finOpen ? <ChevronUp className="w-4 h-4 text-slate-500" /> : <ChevronDown className="w-4 h-4 text-slate-500" />}
              </div>
            </button>

            {finOpen && (
              <div className="p-4 bg-white space-y-4 animate-in slide-in-from-top-2 duration-150">
                
                {/* 1. Dates and opening times */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-[10.5px] font-black text-slate-755 uppercase mb-1">Date of Financial Proposal Opening</label>
                    <input
                      type="date"
                      value={financialOpeningDate}
                      onChange={e => setFinancialOpeningDate(e.target.value)}
                      className="w-full border border-slate-350 rounded p-1.5 text-xs text-slate-800 font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-[10.5px] font-black text-slate-755 uppercase mb-1">Financial Evaluation Approval Date</label>
                    <input
                      type="date"
                      value={financialEvalApprovalDate}
                      onChange={e => setFinancialEvalApprovalDate(e.target.value)}
                      className="w-full border border-slate-350 rounded p-1.5 text-xs text-slate-800 font-mono"
                    />
                  </div>
                </div>

                {/* 2. Financial Proposals Entry Grid */}
                <div className="space-y-3.5 pt-2">
                  <span className="block text-[10px] uppercase font-mono font-black tracking-widest text-slate-500">Financial Bid Comparison Sheets</span>
                  
                  {bidders.filter(b => isConsultancy ? b.techStatusQCBS === "Qualified" : b.techStatus === "Responsive").length === 0 ? (
                    <div className="p-4 bg-slate-50 border border-slate-200 rounded-lg text-center text-xs italic text-slate-400">
                      No technically responsive/qualified bidders. Complete and approve technical phase above to unlock financial sheet.
                    </div>
                  ) : (
                    <div className="space-y-4 font-sans">
                      {bidders.map((b, idx) => {
                        // Check if bidder is responsive
                        const isResp = isConsultancy ? b.techStatusQCBS === "Qualified" : b.techStatus === "Responsive";
                        if (!isResp) return null;

                        return (
                          <div key={b.id} className="p-3.5 border border-slate-200 rounded-xl bg-slate-50/50 space-y-3">
                            <div className="flex items-center justify-between border-b border-slate-200 pb-1.5">
                              <span className="font-extrabold text-xs text-slate-800">🧑‍💻 Bids: {b.name}</span>
                              <span className="text-[9.5px] font-mono text-emerald-800 font-bold bg-emerald-50 px-2 py-0.5 rounded uppercase">Passed Tech Phase</span>
                            </div>

                            {isConsultancy ? (
                              /* Consultancy financial fields */
                              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                                <div>
                                  <label className="block text-[9px] font-bold text-slate-500 mb-0.5 uppercase">Financial Proposal Amount (INR)</label>
                                  <input
                                    type="number"
                                    min="0"
                                    value={b.financialProposalAmount || 0}
                                    onChange={e => updateBidderField(idx, "financialProposalAmount", Number(e.target.value))}
                                    placeholder="e.g. 5200000"
                                    className="w-full border border-slate-300 rounded p-1 text-xs font-mono font-bold"
                                  />
                                </div>
                                <div className="p-2 bg-indigo-50 border border-indigo-100 rounded text-[10.5px] text-slate-700 font-mono">
                                  <span className="block font-bold">Computed Math Metrics</span>
                                  Financial Score (Sf): <span className="font-black text-indigo-800">{b.financialScore || 0}</span>
                                </div>
                                <div className="p-2 bg-slate-800 text-white rounded text-[10.5px] font-mono">
                                  <span className="block font-bold">Combined Weightage Score</span>
                                  Score: <span className="font-black text-amber-400">{b.combinedScore || 0}</span>
                                </div>
                              </div>
                            ) : (
                              /* Goods / Works / Non-Consultant financial fields */
                              <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
                                <div>
                                  <label className="block text-[9px] font-bold text-slate-550 mb-0.5 uppercase">Quoted Amount (Before taxes/GST)</label>
                                  <input
                                    type="number"
                                    min="0"
                                    value={b.quotedAmount || 0}
                                    onChange={e => updateBidderField(idx, "quotedAmount", Number(e.target.value))}
                                    placeholder="e.g. 4500000"
                                    className="w-full border border-slate-300 rounded p-1 text-xs font-mono font-bold"
                                  />
                                </div>
                                <div>
                                  <label className="block text-[9px] font-bold text-slate-550 mb-0.5 uppercase">GST Percentage (%)</label>
                                  <input
                                    type="number"
                                    min="0"
                                    max="30"
                                    value={b.gstPercent || 18}
                                    onChange={e => updateBidderField(idx, "gstPercent", Number(e.target.value))}
                                    className="w-full border border-slate-300 rounded p-1 text-xs font-mono font-bold"
                                  />
                                </div>
                                <div>
                                  <label className="block text-[9px] font-bold text-slate-550 mb-0.5 uppercase">Total Evaluated Amount (INR)</label>
                                  <div className="p-1.5 border border-slate-200 bg-slate-100 font-mono font-black text-slate-800 rounded">
                                    ₹{Number(b.totalAmount || 0).toLocaleString()}
                                  </div>
                                </div>
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* EDIT ACTIONS ROW */}
          <div className="pt-3 border-t border-slate-200 flex gap-2 justify-end">
            <button
              type="button"
              onClick={cancelEditing}
              className="px-3.5 py-1.5 border border-slate-250 bg-white text-slate-600 hover:bg-slate-50 rounded text-[11px] font-bold cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleSave}
              className="px-3.5 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded text-[11px] font-black cursor-pointer"
            >
              Save Evaluation Matrix
            </button>
          </div>
        </div>
      ) : (
        /* ==================== READ ONLY MODE VIEW ==================== */
        <div className="space-y-4">
          
          {/* Collapsible VIEW: Technical */}
          <div className="border border-slate-200/90 rounded-xl overflow-hidden shadow-3xs">
            <button
              type="button"
              onClick={() => setTechOpen(!techOpen)}
              className="w-full flex items-center justify-between p-3.5 bg-slate-50 border-b border-slate-300 hover:bg-slate-100 text-left transition"
            >
              <div className="flex items-center gap-2">
                <Sliders className="w-4 h-4 text-emerald-600" />
                <span className="font-extrabold text-slate-850 text-xs uppercase tracking-wider">Technical Evaluation Results</span>
              </div>
              <div className="flex items-center gap-1.5 text-slate-500">
                <span className="text-[10px] font-extrabold font-mono text-emerald-800">Approved: {detailedProcurement.techEvalApprovalDate || "N/A"}</span>
                {techOpen ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
              </div>
            </button>

            {techOpen && (
              <div className="p-4 bg-white space-y-4 animate-in fade-in text-xs font-sans">
                
                {/* Extensions summary block */}
                {detailedProcurement.bidValidityExtensionNeeded && detailedProcurement.bidExtensions && (
                  <div className="p-3 bg-amber-50 border border-amber-200 rounded-lg animate-in shake-in">
                    <div className="flex items-start gap-1.5 text-amber-900">
                      <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                      <div>
                        <span className="font-extrabold text-[10.5px] uppercase tracking-wider block">⚠️ Active Bid Validity Period Extensions Logged</span>
                        <div className="space-y-1 mt-1">
                          <p className="text-[10px]"><strong>Current Revised Date:</strong> <span className="font-mono font-black">{detailedProcurement.revisedBidValidityEndDate}</span></p>
                          <div className="border border-amber-300/40 divide-y divide-amber-200/40 bg-white/50 rounded text-[9.5px]">
                            {detailedProcurement.bidExtensions.map((e, i) => (
                              <div key={e.id} className="p-1 px-2 flex justify-between">
                                <span>Extension #{i + 1} (Approved {e.approvalDate})</span>
                                <strong>Revised: {e.revisedValidity}</strong>
                              </div>
                            ))}
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                {/* Scope adjust description */}
                <div>
                  <span className="text-[10px] uppercase font-bold text-slate-400 block tracking-wider">Evaluation Method Scope</span>
                  <div className="text-xs font-semibold text-slate-800 mt-0.5">
                    {isConsultancy ? "QCBS (Quality-and-Cost-Based Selection) Scoring Matrices" : (detailedProcurement.evaluationType || "Total Evaluation")}
                    {isConsultancy && (
                      <span className="ml-2 text-indigo-700 bg-indigo-50 border border-indigo-200 px-2 py-0.5 rounded text-[9.5px] font-mono">
                         Weights: T {detailedProcurement.techWeightage || 80}% / F {detailedProcurement.finWeightage || 20}%
                      </span>
                    )}
                  </div>
                </div>

                {/* Bidders summary comparison charts/table */}
                {detailedProcurement.bidders && detailedProcurement.bidders.length > 0 ? (
                  <div className="border border-slate-200 rounded-lg overflow-x-auto">
                    <table className="w-full text-left bg-white text-xs">
                      <thead className="bg-slate-50 border-b border-slate-200 font-bold text-slate-455 text-[9.5px] uppercase">
                        <tr>
                          <th className="p-2.5">Bidder Legal Name</th>
                          <th className="p-2.5">Category Response</th>
                          {isConsultancy && <th className="p-2.5">Tech Evaluation Score</th>}
                          <th className="p-2.5">Technical Assessment</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 text-slate-800">
                        {detailedProcurement.bidders.map(b => (
                          <tr key={b.id}>
                            <td className="p-2.5 font-bold">{b.name}</td>
                            <td className="p-2.5 capitalize">{detailedProcurement.categoryOfProcurement || "Goods / Works"}</td>
                             {isConsultancy && (
                               <td className="p-2.5 font-mono">
                                 <span className="font-extrabold text-[12px] text-indigo-700">{b.totalTechnicalScore || 0}</span> / {
                                   (detailedProcurement.maxSpecificExperience ?? 10) +
                                   (detailedProcurement.maxMethodology ?? 20) +
                                   (detailedProcurement.maxKeyPersonnel ?? 50) +
                                   ((detailedProcurement.isTransferOfKnowledgeEnabled ?? true) ? (detailedProcurement.maxTransferOfKnowledge ?? 10) : 0) +
                                   ((detailedProcurement.isParticipationByNationalsEnabled ?? true) ? (detailedProcurement.maxParticipationByNationals ?? 10) : 0)
                                 }
                               </td>
                             )}
                            <td className="p-2.5">
                              {isConsultancy ? (
                                <span className={`px-2 py-0.5 rounded text-[9.5px] font-bold ${
                                  b.techStatusQCBS === "Qualified" 
                                    ? "bg-emerald-50 text-emerald-800 border border-emerald-250" 
                                    : "bg-rose-50 text-rose-800 border border-rose-250"
                                }`}>
                                  {b.techStatusQCBS || "Qualified"}
                                </span>
                              ) : (
                                <span className={`px-2 py-0.5 rounded text-[9.5px] font-bold ${
                                  b.techStatus === "Responsive" 
                                    ? "bg-emerald-50 text-emerald-800 border border-emerald-250" 
                                    : "bg-rose-50 text-rose-800 border border-rose-250"
                                }`}>
                                  {b.techStatus || "Responsive"}
                                </span>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <div className="text-slate-400 italic text-center py-2 bg-slate-50 rounded-lg border">No bidders recorded yet. Edit to enter configuration data.</div>
                )}
              </div>
            )}
          </div>

          {/* Collapsible VIEW: Financial */}
          <div className="border border-slate-200/90 rounded-xl overflow-hidden shadow-3xs">
            <button
              type="button"
              onClick={() => setFinOpen(!finOpen)}
              className="w-full flex items-center justify-between p-3.5 bg-slate-50 border-b border-slate-300 hover:bg-slate-100 text-left transition"
            >
              <div className="flex items-center gap-2">
                <FileCheck className="w-4 h-4 text-sky-600" />
                <span className="font-extrabold text-slate-850 text-xs uppercase tracking-wider">Financial Evaluation Results</span>
              </div>
              <div className="flex items-center gap-1.5 text-slate-500 font-mono text-[10px]">
                <span>Opening: {detailedProcurement.financialOpeningDate || "N/A"}</span>
                {finOpen ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
              </div>
            </button>

            {finOpen && (
              <div className="p-4 bg-white space-y-4 animate-in fade-in text-xs font-sans">
                
                {/* 1. Compliances and validation summaries */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 border-b border-slate-100 pb-2">
                  <div>
                    <span className="text-[10px] uppercase font-bold text-slate-400 block whitespace-nowrap">Financial Approval Approval Date</span>
                    <div className="text-xs font-semibold text-slate-800 mt-0.5">{detailedProcurement.financialEvalApprovalDate || "Under evaluation"}</div>
                  </div>
                </div>

                {/* QCBS Ranking Table and H1 Warning */}
                {detailedProcurement.bidders && detailedProcurement.bidders.some(b => isConsultancy ? b.techStatusQCBS === "Qualified" : b.techStatus === "Responsive") ? (
                  <div className="space-y-4">
                    
                    {/* H1 Compliance Warning Indicator */}
                    {h1Analysis?.isH1NotLowestPrice && (
                       <div className="p-3 bg-indigo-50 border border-indigo-200 rounded-lg animate-in zoom-in-95 font-sans text-xs">
                         <div className="flex items-start gap-2 text-indigo-900">
                           <Sliders className="w-4 h-4 text-indigo-800 shrink-0 mt-0.5" />
                           <div>
                             <span className="font-black text-[11px] block text-indigo-950 uppercase">🚨 World Bank QCBS Compliance: H1 Is Not Lowest Bidder</span>
                             <p className="text-[10px] mt-0.5">
                               The consultant with the highest combined score (<strong>{h1Analysis.h1Name}</strong> - {h1Analysis.h1Score}) is not the lowest financial proposal bidder. 
                               Under standard multilateral selection rules, the client initiates contract negotiation with <strong>{h1Analysis.h1Name}</strong> based on technical superiority.
                             </p>
                           </div>
                         </div>
                       </div>
                    )}

                    <div className="border border-slate-200 rounded-lg overflow-x-auto">
                      <table className="w-full text-left bg-white text-xs">
                        <thead className="bg-slate-50 border-b border-slate-200 font-bold text-slate-455 text-[9.5px] uppercase">
                          <tr>
                            <th className="p-2.5">Bidder Legal Name</th>
                            {isConsultancy ? (
                              <>
                                <th className="p-2.5">Proposal Price</th>
                                <th className="p-2.5">Sf (Fin Score)</th>
                                <th className="p-2.5">Combined Score</th>
                                <th className="p-2.5 text-center">Rank</th>
                              </>
                            ) : (
                              <>
                                <th className="p-2.5">Quoted (Exc. GST)</th>
                                <th className="p-2.5">GST</th>
                                <th className="p-2.5">Total Evaluated Price</th>
                              </>
                            )}
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 font-medium text-slate-800">
                          {detailedProcurement.bidders
                            .filter(b => isConsultancy ? b.techStatusQCBS === "Qualified" : b.techStatus === "Responsive")
                            .sort((x, y) => {
                              if (isConsultancy) return (x.combinedRank || 1) - (y.combinedRank || 1);
                              return (x.totalAmount || 0) - (y.totalAmount || 0);
                            })
                            .map((b, idx) => (
                              <tr key={b.id} className={idx === 0 ? "bg-emerald-50/40" : ""}>
                                <td className="p-2.5 font-bold flex items-center gap-1">
                                  {b.name}
                                  {idx === 0 && (
                                    <span className="text-[9px] bg-emerald-600 text-white font-mono font-black font-sans px-1.5 rounded uppercase scaling-hud">
                                      {isConsultancy ? "H1 Consultant" : "L1 Bidder"}
                                    </span>
                                  )}
                                </td>
                                {isConsultancy ? (
                                  <>
                                    <td className="p-2.5 font-mono font-semibold">₹{Number(b.financialProposalAmount || 0).toLocaleString()}</td>
                                    <td className="p-2.5 font-mono">{b.financialScore || 0}</td>
                                    <td className="p-2.5 font-mono font-black text-indigo-800">{b.combinedScore || 0}</td>
                                    <td className="p-2.5 text-center font-bold">Rank {b.combinedRank || idx + 1}</td>
                                  </>
                                ) : (
                                  <>
                                    <td className="p-2.5 font-mono">₹{Number(b.quotedAmount || 0).toLocaleString()}</td>
                                    <td className="p-2.5 font-mono">{b.gstPercent || 18}%</td>
                                    <td className="p-2.5 font-mono font-extrabold text-sky-700">₹{Number(b.totalAmount || 0).toLocaleString()}</td>
                                  </>
                                )}
                              </tr>
                            ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                ) : (
                  <div className="text-slate-450 italic text-center py-2 bg-slate-50 border border-dashed rounded-lg">Financial bids list empty. Complete evaluation details above.</div>
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
