import React, { useState, useMemo, useEffect } from "react";
import { 
  Search, SlidersHorizontal, Plus, FileText, CheckCircle2, 
  X, Briefcase, AlertCircle, Filter, ArrowUp, ArrowDown, 
  Upload, PlusCircle, DollarSign, CheckCircle, Clock, Coins, Award, ListTodo,
  ClipboardList, Edit2, Trash, Download, AlertTriangle, FileSpreadsheet
} from "lucide-react";
import * as XLSX from "xlsx";
import { KeraDataStore } from "../dataStore";
import { KeraProcurement, KeraProcurementDoc, KeraProcurementMilestone, KeraProcurementPayment, KeraBidder, KeraProcurementPackage, KeraCorrigendum, KeraBidExtension } from "../types";
import EvaluationSection from "./EvaluationSection";

interface ProcurementTrackerProps {
  store: KeraDataStore;
  triggerToast: (msg: string) => void;
  selectedProcurementId?: string | null;
  onSelectProcurementId?: (id: string | null) => void;
}

// Status dropdown list as specified
const STATUS_OPTIONS = [
  "Not Tendered",
  "Tendered",
  "Under Evaluation (Technical)",
  "Under Evaluation (Financial)",
  "Awarded",
  "Tender Cancelled",
  "To be Retendered"
] as const;

const SECTOR_OPTIONS = ["Component 1", "Component 2", "Component 3", "Component 4"] as const;

export function getStatusColor(status: string) {
  switch (status) {
    case "Not Tendered":
      return { bg: "bg-amber-50", text: "text-amber-700", border: "border-amber-200/60", dot: "bg-amber-400" };
    case "Tendered":
      return { bg: "bg-indigo-50", text: "text-indigo-700", border: "border-indigo-250", dot: "bg-indigo-500" };
    case "Under Evaluation (Technical)":
      return { bg: "bg-blue-50", text: "text-blue-700", border: "border-blue-250", dot: "bg-blue-500" };
    case "Under Evaluation (Financial)":
      return { bg: "bg-purple-50", text: "text-purple-700", border: "border-purple-250", dot: "bg-purple-500" };
    case "Awarded":
      return { bg: "bg-emerald-50", text: "text-emerald-700", border: "border-emerald-250", dot: "bg-emerald-500" };
    case "Tender Cancelled":
      return { bg: "bg-rose-50", text: "text-rose-700", border: "border-rose-250", dot: "bg-rose-500" };
    case "To be Retendered":
      return { bg: "bg-orange-50", text: "text-orange-700", border: "border-orange-250", dot: "bg-orange-500" };
    default:
      return { bg: "bg-slate-50", text: "text-slate-705", border: "border-slate-200", dot: "bg-slate-400" };
  }
}

export function formatINR(val: number) {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  }).format(val);
}

export function computeAutoStatus(p: KeraProcurement): KeraProcurement["status"] {
  if (p.evaluationType === "Package Evaluation" && p.packages && p.packages.length > 0) {
    const total = p.packages.length;
    const awardedCount = p.packages.filter(pkg => pkg.loaSaved).length;
    const cancelledOrRetenderCount = p.packages.filter(pkg => pkg.numBidders === 0 && pkg.cancellationType).length;
    
    if (awardedCount === total) {
      return "Awarded";
    }
    if (awardedCount + cancelledOrRetenderCount === total) {
      if (awardedCount > 0) {
        return "Partially Awarded";
      }
      // If none awarded and all cancelled/retendered
      const hasRetender = p.packages.some(pkg => pkg.cancellationType === "Cancel & Retender");
      return hasRetender ? "To be Retendered" : "Tender Cancelled";
    }
    if (awardedCount > 0) {
      return "Partially Awarded";
    }
    const hasFinOpening = p.packages.some(pkg => pkg.financialOpeningDate && pkg.financialOpeningDate.trim() !== "");
    if (hasFinOpening) {
      return "Under Evaluation (Financial)";
    }
    const hasTechApproval = p.packages.some(pkg => pkg.techEvalApprovalDate && pkg.techEvalApprovalDate.trim() !== "");
    if (hasTechApproval) {
      return "Under Evaluation (Technical)";
    }
    if (p.tenderPublishDate && p.tenderPublishDate.trim() !== "") {
      return "Tendered";
    }
    return "Not Tendered";
  }

  if (p.cancellationType === "Cancel") {
    return "Tender Cancelled";
  }
  if (p.cancellationType === "Cancel & Retender") {
    return "To be Retendered";
  }
  if (p.loaSaved) {
    return "Awarded";
  }
  if (p.financialOpeningDate && p.financialOpeningDate.trim() !== "") {
    return "Under Evaluation (Financial)";
  }
  if (
    (p.tenderOpeningDate && p.tenderOpeningDate.trim() !== "") ||
    (p.extendedTenderOpeningDate && p.extendedTenderOpeningDate.trim() !== "")
  ) {
    return "Under Evaluation (Technical)";
  }
  if (p.tenderPublishDate && p.tenderPublishDate.trim() !== "") {
    return "Tendered";
  }
  return "Not Tendered";
}

export function getProcurementMethods(category: string): string[] {
  if (category === "Consultant Service" || category === "Individual Consultant") {
    return [
      "QCBS",
      "QBS",
      "CQS",
      "FBS",
      "LCS",
      "Individual Consultant Selection",
      "Direct Selection"
    ];
  } else if (category === "Goods" || category === "Works" || category === "Non-Consultant Service") {
    return [
      "RFQ",
      "RFB",
      "Open Tender",
      "Limited Tender",
      "Direct Selection"
    ];
  }
  return [];
}

export function getContractTypes(category: string): string[] {
  if (category === "Consultant Service" || category === "Individual Consultant") {
    return ["Lump Sum", "Time Based"];
  } else if (category === "Goods" || category === "Works" || category === "Non-Consultant Service") {
    return ["Item Rate", "Lump Sum", "Turnkey", "EPC"];
  }
  return ["Lump Sum", "Time Based", "Item Rate", "Turnkey", "EPC"];
}

export default function ProcurementTracker({ store, triggerToast, selectedProcurementId, onSelectProcurementId }: ProcurementTrackerProps) {
  // Sync state with store
  const [procurements, setProcurements] = useState<KeraProcurement[]>([...store.procurements]);

  // Hook to handle deep-linked selection from the executive dashboard
  useEffect(() => {
    if (selectedProcurementId) {
      const match = procurements.find(p => p.id === selectedProcurementId);
      if (match) {
        setDetailedProcurement(match);
      }
    }
  }, [selectedProcurementId, procurements]);

  // Search & filter states
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedStatus, setSelectedStatus] = useState<string>("All");
  const [selectedSector, setSelectedSector] = useState<string>("All");
  const [minAmount, setMinAmount] = useState<number>(0);
  const [maxAmount, setMaxAmount] = useState<number>(150000000); // 15 Cr INR default slider cap

  // Sorting state
  const [sortField, setSortField] = useState<"slNo" | "amount" | "status" | "refNumber" | null>(null);
  const [sortDirection, setSortDirection] = useState<"asc" | "desc">("asc");

  // Pagination state
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 10;

  // Active detail modal/page item
  const [detailedProcurement, setDetailedProcurement] = useState<KeraProcurement | null>(null);
  const [activeTab, setActiveTab] = useState<"overview" | "timeline" | "docs" | "milestones" | "payments">("overview");

  // Create plan modal open representation
  const [isCreateOpen, setIsCreateOpen] = useState(false);

  // Excel bulk import center expansion and status feedback handlers
  const [isXlsImportOpen, setIsXlsImportOpen] = useState(false);
  const [xlsFeedback, setXlsFeedback] = useState<{ type: "success" | "error" | null, message: string, plansCount: number }>({ type: null, message: "", plansCount: 0 });

  // Component dropdown state
  const [componentOptions, setComponentOptions] = useState<string[]>([
    "Component 1",
    "Component 2",
    "Component 3",
    "Component 4",
    "Others"
  ]);

  // Form states for creating a plan
  const [newRef, setNewRef] = useState("");
  const [newName, setNewName] = useState("");
  const [newAmount, setNewAmount] = useState("");
  const [newStatus, setNewStatus] = useState<string>("Not Tendered");
  const [newComponent, setNewComponent] = useState("Component 1");
  const [isAddingComponent, setIsAddingComponent] = useState(false);
  const [newCustomComponent, setNewCustomComponent] = useState("");
  const [newDesc, setNewDesc] = useState("");
  const [newPlanningDate, setNewPlanningDate] = useState(new Date().toISOString().split("T")[0]);

  // EDIT MODES FOR PROCUREMENT DETAILS PAGE
  const [isEditingBasic, setIsEditingBasic] = useState(false);
  const [editPkgName, setEditPkgName] = useState("");
  const [editTenderRef, setEditTenderRef] = useState("");
  const [editComponent, setEditComponent] = useState("");
  const [editAmount, setEditAmount] = useState("");
  const [editStatus, setEditStatus] = useState("");
  const [isAddingComponentEdit, setIsAddingComponentEdit] = useState(false);
  const [newCustomComponentEdit, setNewCustomComponentEdit] = useState("");

  const [isEditingDetails, setIsEditingDetails] = useState(false);
  const [stepChecked, setStepChecked] = useState(false);
  const [stepRefNumber, setStepRefNumber] = useState("");
  const [reviewType, setReviewType] = useState<"Prior Review" | "Post Review" | "">("");
  const [marketApproach, setMarketApproach] = useState<string>("");
  const [competitionTypeInput, setCompetitionTypeInput] = useState<"Open" | "Limited" | "">("");
  const [marketCoverageInput, setMarketCoverageInput] = useState<"National" | "International" | "">("");
  const [vendorOriginInput, setVendorOriginInput] = useState<"National" | "International" | "">("");
  const [categoryOfProcurement, setCategoryOfProcurement] = useState<"Consultant Service" | "Non-Consultant Service" | "Individual Consultant" | "Goods" | "Works" | "">("");
  const [procurementMethod, setProcurementMethod] = useState<string>("");
  const [procurementProcess, setProcurementProcess] = useState<"Qualification Method" | "Post Qualification" | "Pre Qualification" | "">("");
  const [biddingProcessType, setBiddingProcessType] = useState<"Single Stage – One Envelope" | "Single Stage – Two Envelope" | "Two Stage Bidding" | "">("Single Stage – One Envelope");
  const [contractType, setContractType] = useState<string>("");
  const [bidValidityInput, setBidValidityInput] = useState<string>("");
  const [plannedTenderDateInput, setPlannedTenderDateInput] = useState<string>("");
  const [plannedAwardDateInput, setPlannedAwardDateInput] = useState<string>("");
  const [plannedContractSigningInput, setPlannedContractSigningInput] = useState<string>("");

  // SECTION 3: TENDER DETAILS
  const [isEditingTender, setIsEditingTender] = useState(false);
  const [tenderPublishedInput, setTenderPublishedInput] = useState(false);
  const [tenderPublishDateInput, setTenderPublishDateInput] = useState("");
  const [preBidDateInput, setPreBidDateInput] = useState("");
  const [tenderOpeningDateInput, setTenderOpeningDateInput] = useState("");
  const [bidValidityEndDateInput, setBidValidityEndDateInput] = useState("");

  // Bid Validity Extension states (Technical Evaluation)
  const [bidValidityExtensionNeededInput, setBidValidityExtensionNeededInput] = useState(false);
  const [revisedBidValidityEndDateInput, setRevisedBidValidityEndDateInput] = useState("");
  const [extApprovalDateInput, setExtApprovalDateInput] = useState("");
  const [extRemarksInput, setExtRemarksInput] = useState("");
  const [bidExtensionsInput, setBidExtensionsInput] = useState<KeraBidExtension[]>([]);

  // SMART DEFAULTS FOR MARKET APPROACH BASED ON PROCUREMENT METHOD
  useEffect(() => {
    if (!isEditingDetails) return;
    
    if (procurementMethod === "RFQ") {
      setCompetitionTypeInput("Open");
      setMarketCoverageInput("National");
    } else if (procurementMethod === "RFB") {
      setCompetitionTypeInput("Open");
      // Check package size (e.g., 1 Crore INR scale or similar)
      const packageAmt = detailedProcurement?.amount || 0;
      if (packageAmt >= 10000000) { // >= 1 Crore INR
        setMarketCoverageInput("International");
      } else {
        setMarketCoverageInput("National");
      }
    } else if (procurementMethod === "QCBS" || (categoryOfProcurement && categoryOfProcurement.includes("Consultant"))) {
      setCompetitionTypeInput("Open");
      setMarketCoverageInput("International");
    } else if (procurementMethod === "Direct Selection") {
      setCompetitionTypeInput("Limited");
      if (vendorOriginInput) {
        setMarketCoverageInput(vendorOriginInput);
      } else {
        setMarketCoverageInput("National");
      }
    }
  }, [procurementMethod, vendorOriginInput, isEditingDetails, detailedProcurement?.amount, categoryOfProcurement]);

  // SECTION 4: CORRIGENDUM DETAILS
  const [isEditingCorrigendum, setIsEditingCorrigendum] = useState(false);
  const [corrigendumIssuedInput, setCorrigendumIssuedInput] = useState(false);
  const [corrigendumTypeInput, setCorrigendumTypeInput] = useState<"Date Corrigendum" | "Other Corrigendum" | "">("");
  const [extendedTenderOpeningInput, setExtendedTenderOpeningInput] = useState("");
  const [corrigendumRemarksInput, setCorrigendumRemarksInput] = useState("");
  const [corrigendumDetailsTextInput, setCorrigendumDetailsTextInput] = useState("");
  const [corrigendumIssueDateInput, setCorrigendumIssueDateInput] = useState("");
  const [corrigendaList, setCorrigendaList] = useState<KeraCorrigendum[]>([]);
  const [editingCorrigendumId, setEditingCorrigendumId] = useState<string | null>(null);

  // SECTION 5: EVALUATION DETAILS
  const [isEditingEval, setIsEditingEval] = useState(false);
  const [techSectionOpen, setTechSectionOpen] = useState(true);
  const [finSectionOpen, setFinSectionOpen] = useState(false);
  const [evaluationTypeInput, setEvaluationTypeInput] = useState<"Total Evaluation" | "Package Evaluation">("Total Evaluation");
  const [numPackagesInput, setNumPackagesInput] = useState<number>(0);
  const [packagesInput, setPackagesInput] = useState<KeraProcurementPackage[]>([]);
  const [activePackageIndex, setActivePackageIndex] = useState<number>(0);
  const [activePkgBidderTabIndex, setActivePkgBidderTabIndex] = useState<number>(0);

  const [numBiddersInput, setNumBiddersInput] = useState(0);
  const [biddersInput, setBiddersInput] = useState<KeraBidder[]>([]);
  const [techEvalApprovalDateInput, setTechEvalApprovalDateInput] = useState("");
  const [financialOpeningDateInput, setFinancialOpeningDateInput] = useState("");
  const [financialEvalApprovalDateInput, setFinancialEvalApprovalDateInput] = useState("");
  const [activeBidderTabIndex, setActiveBidderTabIndex] = useState(0);

  // SECTION 6: LETTER OF AWARD (LOA)
  const [isEditingLOA, setIsEditingLOA] = useState(false);
  const [loaNegotiationInput, setLoaNegotiationInput] = useState<"Yes" | "No" | "">("");
  const [loaNegotiatedAmountInput, setLoaNegotiatedAmountInput] = useState("");
  const [loaNegotiationRemarksInput, setLoaNegotiationRemarksInput] = useState("");
  const [loaNumberInput, setLoaNumberInput] = useState("");
  const [loaDateInput, setLoaDateInput] = useState("");
  const [loaAmountInput, setLoaAmountInput] = useState("");
  const [loaSavedInput, setLoaSavedInput] = useState(false);

  // SECTION 7: AUTO CONTRACT CREATION
  const [isEditingContractCreate, setIsEditingContractCreate] = useState(false);
  const [contractorNameInput, setContractorNameInput] = useState("");
  const [contractorAddressInput, setContractorAddressInput] = useState("");
  const [contractorEmailInput, setContractorEmailInput] = useState("");
  const [contractorPhoneInput, setContractorPhoneInput] = useState("");
  const [contractStartDateInput, setContractStartDateInput] = useState("");
  const [contractEndDateInput, setContractEndDateInput] = useState("");
  const [defectLiabilityInput, setDefectLiabilityInput] = useState("12");
  const [bankGuaranteeNumInput, setBankGuaranteeNumInput] = useState("");
  const [bankGuaranteeAmtInput, setBankGuaranteeAmtInput] = useState("");
  const [bankGuaranteeBankInput, setBankGuaranteeBankInput] = useState("");
  const [perfSecurityApplicableInput, setPerfSecurityApplicableInput] = useState(true);

  // Cancellation Modal state
  const [isCancelModalOpen, setIsCancelModalOpen] = useState(false);
  const [cancellationTypeInput, setCancellationTypeInput] = useState<"Cancel" | "Cancel & Retender">("Cancel");
  const [cancellationReasonInput, setCancellationReasonInput] = useState("");
  const [cancellationDateInput, setCancellationDateInput] = useState("");
  const [retenderRefNumberInput, setRetenderRefNumberInput] = useState("");
  const [retenderDateInput, setRetenderDateInput] = useState("");
  const [retenderReasonInput, setRetenderReasonInput] = useState("");


  // Sub-items creation buffers
  const [newDocName, setNewDocName] = useState("");
  const [newDocStatus, setNewDocStatus] = useState<KeraProcurementDoc["status"]>("Uploaded");

  const [newMTitle, setNewMTitle] = useState("");
  const [newMDue, setNewMDue] = useState("");

  const [newPDesc, setNewPDesc] = useState("");
  const [newPAmount, setNewPAmount] = useState("");
  const [newPStatus, setNewPStatus] = useState<KeraProcurementPayment["status"]>("Paid");

  const [showFilters, setShowFilters] = useState(false);

  // Scaler helper functions for Packages evaluation
  const handleNumPackagesChange = (count: number) => {
    setNumPackagesInput(count);
    setPackagesInput(prev => {
      const updated = [...prev];
      if (updated.length < count) {
        for (let i = updated.length; i < count; i++) {
          updated.push({
            id: `pkg_${Date.now()}_${i}_${Math.floor(Math.random() * 1000)}`,
            name: `Package ${i + 1}`,
            amount: 0,
            numBidders: 0,
            bidders: [],
            techEvalApprovalDate: "",
            financialOpeningDate: "",
            financialEvalApprovalDate: "",
            loaNegotiation: "No",
            loaNegotiatedAmount: undefined,
            loaNegotiationRemarks: "",
            loaNumber: "",
            loaDate: "",
            loaAmount: 0,
            loaSaved: false,
          });
        }
      } else if (updated.length > count) {
        return updated.slice(0, count);
      }
      return updated;
    });
    setActivePackageIndex(0);
  };

  const updatePackageField = (index: number, key: keyof KeraProcurementPackage, value: any) => {
    setPackagesInput(prev => {
      const updated = [...prev];
      if (updated[index]) {
        updated[index] = {
          ...updated[index],
          [key]: value
        };
      }
      return updated;
    });
  };

  const handlePackageNumBiddersChange = (pkgIdx: number, count: number) => {
    setPackagesInput(prev => {
      const updated = [...prev];
      const pkg = updated[pkgIdx];
      if (pkg) {
        const revisedBidders = [...(pkg.bidders || [])];
        if (revisedBidders.length < count) {
          for (let b = revisedBidders.length; b < count; b++) {
            revisedBidders.push({
              id: `bidder_${Date.now()}_${pkgIdx}_${b}_${Math.floor(Math.random() * 1000)}`,
              name: `Bidder ${b + 1}`,
              address: "",
              email: "",
              phone: "",
              techStatus: "Responsive",
              quotedAmount: 0,
              gstPercent: 18,
              totalAmount: 0
            });
          }
        } else if (revisedBidders.length > count) {
          revisedBidders.splice(count);
        }
        updated[pkgIdx] = {
          ...pkg,
          numBidders: count,
          bidders: revisedBidders
        };
      }
      return updated;
    });
    setActivePkgBidderTabIndex(0);
  };

  const updatePackageBidderField = (pkgIdx: number, bidderIdx: number, key: keyof KeraBidder, value: any) => {
    setPackagesInput(prev => {
      const updated = [...prev];
      const pkg = updated[pkgIdx];
      if (pkg && pkg.bidders && pkg.bidders[bidderIdx]) {
        const revisedBidders = [...pkg.bidders];
        revisedBidders[bidderIdx] = {
          ...revisedBidders[bidderIdx],
          [key]: value
        };
        // Auto-compute total amount for package bidder
        if (key === "quotedAmount" || key === "gstPercent") {
          const q = Number(key === "quotedAmount" ? value : revisedBidders[bidderIdx].quotedAmount || 0);
          const gst = Number(key === "gstPercent" ? value : revisedBidders[bidderIdx].gstPercent || 0);
          revisedBidders[bidderIdx].totalAmount = q + gst;
        }
        updated[pkgIdx] = {
          ...pkg,
          bidders: revisedBidders
        };
      }
      return updated;
    });
  };

  const getPackageL1Bidder = (pkg: KeraProcurementPackage): KeraBidder | null => {
    if (!pkg.bidders || pkg.bidders.length === 0) return null;
    const responsives = pkg.bidders.filter(b => b.techStatus === "Responsive");
    if (responsives.length === 0) return null;
    return responsives.reduce((min, curr) => {
      const minAmt = min.totalAmount || min.quotedAmount || 0;
      const currAmt = curr.totalAmount || curr.quotedAmount || 0;
      return currAmt < minAmt ? curr : min;
    }, responsives[0]);
  };

  const getPackageL1BidderName = (pkg: KeraProcurementPackage): string => {
    const l1 = getPackageL1Bidder(pkg);
    return l1 ? l1.name : "N/A";
  };

  const getPackageL1TotalAmount = (pkg: KeraProcurementPackage): number => {
    const l1 = getPackageL1Bidder(pkg);
    if (!l1) return 0;
    return l1.totalAmount || l1.quotedAmount || 0;
  };

  // --- BULK EXCEL IMPORT CENTER METHODS ---
  const downloadProcurementTemplate = () => {
    const headerRow = [
      {
        "Ref Number": "PROC-2026-001",
        "Procurement Name": "Design and Supply of Micro-Irrigation Kits",
        "Est. Budget Amount (₹)": 45000000,
        "Component Classification": "Component 1",
        "Sector Component Name": "Irrigation",
        "Description of Works": "Procurement of smart low-flow drip pipes and solar pumps",
        "Planning Date (YYYY-MM-DD)": "2026-06-15",
        "Category of Procurement": "Goods"
      },
      {
        "Ref Number": "PROC-2026-002",
        "Procurement Name": "Supervision Consultancy for Climate-Resilient Roads",
        "Est. Budget Amount (₹)": 15000000,
        "Component Classification": "Component 2",
        "Sector Component Name": "Roads",
        "Description of Works": "Consultancy and on-site engineering supervision service",
        "Planning Date (YYYY-MM-DD)": "2026-07-01",
        "Category of Procurement": "Consultant Service"
      }
    ];

    const worksheet = XLSX.utils.json_to_sheet(headerRow);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, "Procurement Plans Template");
    XLSX.writeFile(workbook, "KERA_Procurement_Template.xlsx");
    triggerToast("Excel Procurement Template file downloaded successfully!");
  };

  const handleExcelUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const data = new Uint8Array(event.target?.result as ArrayBuffer);
        const workbook = XLSX.read(data, { type: 'array' });
        const sheetName = workbook.SheetNames[0];
        const worksheet = workbook.Sheets[sheetName];
        const jsonData = XLSX.utils.sheet_to_json(worksheet) as any[];

        if (!jsonData || jsonData.length === 0) {
          setXlsFeedback({
            type: "error",
            message: "The uploaded workbook sheet has no rows of data.",
            plansCount: 0
          });
          triggerToast("🚨 Import Failed! Sheet is empty.");
          return;
        }

        const newImportedPlans: KeraProcurement[] = jsonData.map((row: any, i: number) => {
          const randId = Math.floor(1000 + Math.random() * 9000);
          const refNum = row["Ref Number"] || `PROC-XLS-${randId}`;
          const nameVal = row["Procurement Name"] || `Imported Contract Package #${i + 1}`;
          const amountVal = Number(row["Est. Budget Amount (₹)"]) || 0;
          const componentVal = row["Component Classification"] || "Component 1";
          const sectorVal = row["Sector Component Name"] || "Others";
          const desc = row["Description of Works"] || "Imported via bulk procurement tracker spreadsheet upload";
          const planDate = row["Planning Date (YYYY-MM-DD)"] || new Date().toISOString().split('T')[0];
          const classOfProc = row["Category of Procurement"] || "Goods";

          return {
            id: `imp_${Date.now()}_${i}_${Math.random().toString(36).substr(2, 5)}`,
            refNumber: String(refNum),
            name: String(nameVal),
            amount: amountVal,
            status: "Not Tendered",
            sector: componentVal as any,
            component: String(sectorVal),
            description: String(desc),
            planningDate: String(planDate),
            categoryOfProcurement: classOfProc as any,
            documents: [],
            milestones: [],
            payments: [],
            bidders: []
          };
        });

        const consolidatedCurrentList = [...procurements, ...newImportedPlans];
        handleSaveStore(consolidatedCurrentList);

        setXlsFeedback({
          type: "success",
          message: `Double success! Successfully verified and imported ${newImportedPlans.length} packages.`,
          plansCount: newImportedPlans.length
        });
        triggerToast(`🎉 Excel Bulk Import successful! ${newImportedPlans.length} plans loaded.`);
      } catch (err: any) {
        console.error(err);
        setXlsFeedback({
          type: "error",
          message: "Internal parser issue. Make sure your columns are: Ref Number, Procurement Name, Est. Budget Amount (₹), Component Classification, Sector Component Name, Description of Works, Planning Date (YYYY-MM-DD), Category of Procurement",
          plansCount: 0
        });
        triggerToast("🚨 Excel Parse Error. Please verify cells format.");
      }
    };
    reader.readAsArrayBuffer(file);
    e.target.value = "";
  };

  // Save changes wrapper
  const handleSaveStore = (updatedList: KeraProcurement[]) => {
    const updatedWithAutoStatus = updatedList.map(p => ({
      ...p,
      status: computeAutoStatus(p)
    }));
    store.procurements = updatedWithAutoStatus;
    store.save();
    setProcurements([...updatedWithAutoStatus]);
    
    // Also sync details overlay object in place
    if (detailedProcurement) {
      const match = updatedWithAutoStatus.find(p => p.id === detailedProcurement.id);
      if (match) {
        setDetailedProcurement(match);
      }
    }
  };

  const getStepStatus = (stepName: string, p: KeraProcurement) => {
    if (p.cancellationType) {
      return "cancelled";
    }
    switch (stepName) {
      case "Created":
        return "completed";
      case "Tendered":
        return p.tenderPublished ? "completed" : "active";
      case "Technical Evaluation":
        return p.techEvalApprovalDate ? "completed" : (p.tenderPublished ? "active" : "pending");
      case "Financial Evaluation":
        return p.financialEvalApprovalDate ? "completed" : (p.techEvalApprovalDate ? "active" : "pending");
      case "Awarded":
        return p.loaSaved ? "completed" : (p.financialEvalApprovalDate ? "active" : "pending");
      case "Contract Generated":
        return p.contractCreatedId ? "completed" : (p.loaSaved ? "active" : "pending");
      default:
        return "pending";
    }
  };

  const handleOpenDetails = (item: KeraProcurement) => {
    setDetailedProcurement(item);
    setActiveTab("overview");

    // Section 1 basic info buffers
    setEditPkgName(item.name);
    setEditTenderRef(item.refNumber);
    setEditComponent(item.component || item.sector || "Component 1");
    setEditAmount(String(item.amount));
    setEditStatus(item.status);

    // Section 2 procurement details buffers
    setStepChecked(!!item.procurementThroughStep);
    setStepRefNumber(item.stepRefNumber || "");
    setReviewType(item.reviewType || "");
    setMarketApproach(item.marketApproach || "");
    setCategoryOfProcurement(item.categoryOfProcurement || "");
    setProcurementMethod(item.procurementMethod || "");
    setProcurementProcess(item.procurementProcess || "");
    setBiddingProcessType(item.biddingProcessType || "Single Stage – One Envelope");
    setContractType(item.contractType || "");

    // Section 3 tender details buffers
    setTenderPublishedInput(!!item.tenderPublished);
    setTenderPublishDateInput(item.tenderPublishDate || "");
    setPreBidDateInput(item.preBidDate || "");
    setTenderOpeningDateInput(item.tenderOpeningDate || "");
    setIsEditingTender(false);

    // Section 4 corrigendum details buffers
    setCorrigendumIssuedInput(!!item.corrigendumIssued);
    setCorrigendumTypeInput(item.corrigendumType || "");
    setExtendedTenderOpeningInput(item.extendedTenderOpeningDate || "");
    setCorrigendumRemarksInput(item.corrigendumRemarks || "");
    setCorrigendumDetailsTextInput(item.corrigendumDetailsText || "");
    setCorrigendumIssueDateInput(item.corrigendumIssueDate || "");
    setIsEditingCorrigendum(false);

    // Section 5 evaluation details buffers
    setEvaluationTypeInput(item.evaluationType || "Total Evaluation");
    setNumPackagesInput(item.numPackages || 0);
    setPackagesInput(item.packages || []);
    setActivePackageIndex(0);
    setActivePkgBidderTabIndex(0);

    setNumBiddersInput(item.numBidders || 0);
    setBiddersInput(item.bidders || []);
    setTechEvalApprovalDateInput(item.techEvalApprovalDate || "");
    setFinancialOpeningDateInput(item.financialOpeningDate || "");
    setFinancialEvalApprovalDateInput(item.financialEvalApprovalDate || "");
    setIsEditingEval(false);
    setActiveBidderTabIndex(0);

    // Section 6 LOA buffers
    setLoaNegotiationInput(item.loaNegotiation || "");
    setLoaNegotiatedAmountInput(item.loaNegotiatedAmount ? String(item.loaNegotiatedAmount) : "");
    setLoaNegotiationRemarksInput(item.loaNegotiationRemarks || "");
    setLoaNumberInput(item.loaNumber || "");
    setLoaDateInput(item.loaDate || "");
    setLoaAmountInput(item.loaAmount ? String(item.loaAmount) : "");
    setLoaSavedInput(!!item.loaSaved);
    setIsEditingLOA(false);
  };

  const getL1TotalAmount = (proc: KeraProcurement) => {
    if (!proc.bidders || proc.bidders.length === 0) return 0;
    const reps = proc.bidders.filter(b => b.techStatus !== "Non Responsive" && (Number(b.quotedAmount) || 0) > 0);
    if (reps.length === 0) return 0;
    const sorted = [...reps].sort((a, b) => {
      const tA = (Number(a.quotedAmount) || 0) + ((Number(a.quotedAmount) || 0) * (a.gstPercent !== undefined ? Number(a.gstPercent) : 18) / 100);
      const tB = (Number(b.quotedAmount) || 0) + ((Number(b.quotedAmount) || 0) * (b.gstPercent !== undefined ? Number(b.gstPercent) : 18) / 100);
      return tA - tB;
    });
    const l1 = sorted[0];
    return (Number(l1.quotedAmount) || 0) + ((Number(l1.quotedAmount) || 0) * (l1.gstPercent !== undefined ? Number(l1.gstPercent) : 18) / 100);
  };

  const handleCreateRetender = (proc: KeraProcurement) => {
    const newId = "p_retender_" + Date.now();
    const retenderRef = proc.retenderRefNumber || `${proc.refNumber}-R1`;
    
    const newRecord: KeraProcurement = {
      id: newId,
      refNumber: retenderRef,
      name: proc.name,
      amount: proc.amount,
      status: "Not Tendered",
      sector: proc.sector,
      component: proc.component,
      description: `Retender of package ${proc.refNumber}. ${proc.retenderReason || ""}`,
      planningDate: proc.retenderDate || new Date().toISOString().split("T")[0],
      documents: [
        { id: "d_init_" + Date.now(), name: "Procurement Plan Core Draft (Retender)", status: "Approved", dateUpdated: new Date().toISOString().split("T")[0] }
      ],
      milestones: [
        { id: "m_init_0_" + Date.now(), title: "Allocation Review in State Register", status: "Completed", dueDate: new Date().toISOString().split("T")[0] },
        { id: "m_init_1_" + Date.now(), title: "Tender Specifications Freeze", status: "Pending", dueDate: new Date().toISOString().split("T")[0] }
      ],
      payments: [],
      
      // Copy Section 2: Procurement Details
      procurementThroughStep: proc.procurementThroughStep,
      stepRefNumber: proc.stepRefNumber,
      reviewType: proc.reviewType,
      marketApproach: proc.marketApproach,
      categoryOfProcurement: proc.categoryOfProcurement,
      procurementMethod: proc.procurementMethod,
      procurementProcess: proc.procurementProcess,
      biddingProcessType: proc.biddingProcessType,
      contractType: proc.contractType,
      
      // Clear bidder details, evaluations, tender dates, corrigendum, and LOA details!
      numBidders: undefined,
      bidders: undefined,
      techEvalApprovalDate: undefined,
      financialOpeningDate: undefined,
      financialEvalApprovalDate: undefined,
      tenderPublished: undefined,
      tenderPublishDate: undefined,
      preBidDate: undefined,
      tenderOpeningDate: undefined,
      corrigendumIssued: undefined,
      corrigendumType: undefined,
      extendedTenderOpeningDate: undefined,
      corrigendumRemarks: undefined,
      corrigendumDetailsText: undefined,
      corrigendumIssueDate: undefined,
      loaNegotiation: undefined,
      loaNegotiatedAmount: undefined,
      loaNegotiationRemarks: undefined,
      loaNumber: undefined,
      loaDate: undefined,
      loaAmount: undefined,
      loaSaved: undefined,
    };

    const updated = [newRecord, ...procurements];
    handleSaveStore(updated);
    triggerToast(`Successfully created Retender package with Ref: ${retenderRef}`);
    
    // Open the new package detailed view automatically!
    setDetailedProcurement(newRecord);
    
    // Section 1 basic info buffers
    setEditPkgName(newRecord.name);
    setEditTenderRef(newRecord.refNumber);
    setEditComponent(newRecord.component || newRecord.sector || "Component 1");
    setEditAmount(String(newRecord.amount));
    setEditStatus(newRecord.status);

    // Section 2 procurement details buffers
    setStepChecked(!!newRecord.procurementThroughStep);
    setStepRefNumber(newRecord.stepRefNumber || "");
    setReviewType(newRecord.reviewType || "");
    setMarketApproach(newRecord.marketApproach || "");
    setCategoryOfProcurement(newRecord.categoryOfProcurement || "");
    setProcurementMethod(newRecord.procurementMethod || "");
    setProcurementProcess(newRecord.procurementProcess || "");
    setBiddingProcessType(newRecord.biddingProcessType || "Single Stage – One Envelope");
    setContractType(newRecord.contractType || "");

    // Clean Section 3-6 buffers
    setTenderPublishedInput(false);
    setTenderPublishDateInput("");
    setPreBidDateInput("");
    setTenderOpeningDateInput("");
    setIsEditingTender(false);

    setCorrigendumIssuedInput(false);
    setCorrigendumTypeInput("");
    setExtendedTenderOpeningInput("");
    setCorrigendumRemarksInput("");
    setCorrigendumDetailsTextInput("");
    setCorrigendumIssueDateInput("");
    setIsEditingCorrigendum(false);

    setEvaluationTypeInput("Total Evaluation");
    setNumPackagesInput(0);
    setPackagesInput([]);
    setActivePackageIndex(0);
    setActivePkgBidderTabIndex(0);

    setNumBiddersInput(0);
    setBiddersInput([]);
    setTechEvalApprovalDateInput("");
    setFinancialOpeningDateInput("");
    setFinancialEvalApprovalDateInput("");
    setIsEditingEval(false);
    setActiveBidderTabIndex(0);

    setLoaNegotiationInput("");
    setLoaNegotiatedAmountInput("");
    setLoaNegotiationRemarksInput("");
    setLoaNumberInput("");
    setLoaDateInput("");
    setLoaAmountInput("");
    setLoaSavedInput(false);
    setIsEditingLOA(false);
  };

  const handleNumBiddersChange = (count: number) => {
    setNumBiddersInput(count);
    setBiddersInput(prev => {
      const updated = [...prev];
      if (updated.length < count) {
        for (let i = updated.length; i < count; i++) {
          updated.push({
            id: `bidder-${Date.now()}-${i}`,
            name: "",
            address: "",
            email: "",
            phone: "",
            techStatus: "Responsive",
            quotedAmount: 0,
            gstPercent: 18,
            totalAmount: 0
          });
        }
      } else if (updated.length > count) {
        return updated.slice(0, count);
      }
      return updated;
    });
  };


  // Save/Create Plan helper
  const executeCreatePlan = (andAddNew: boolean) => {
    if (!newRef.trim() || !newName.trim() || !newAmount.trim()) {
      triggerToast("Package Name, Tender Reference Number, and Package Amount are required.");
      return;
    }

    // Only allow numeric digits
    const cleanedAmountStr = newAmount.replace(/[^\d]/g, "");
    const amountVal = parseFloat(cleanedAmountStr);
    if (isNaN(amountVal) || amountVal <= 0) {
      triggerToast("Validation error: Package Amount must contain numeric values only.");
      return;
    }

    // Map component to closest compatible sector for backwards compatibility
    let guessedSector: "Component 1" | "Component 2" | "Component 3" | "Component 4" = "Component 1";
    if (["Component 1", "Component 2", "Component 3", "Component 4"].includes(newComponent)) {
      guessedSector = newComponent as any;
    }

    const newRecord: KeraProcurement = {
      id: "p_" + Date.now(),
      refNumber: newRef.trim(),
      name: newName.trim(),
      amount: amountVal,
      status: newStatus as any,
      sector: guessedSector,
      component: newComponent,
      description: newDesc.trim() || `${newName.trim()} package planned for ${newComponent} operations under KERA guidelines.`,
      planningDate: newPlanningDate,
      documents: [
        { id: "d_init_" + Date.now(), name: "Procurement Plan Core Draft", status: "Approved", dateUpdated: newPlanningDate }
      ],
      milestones: [
        { id: "m_init_0_" + Date.now(), title: "Allocation Review in State Register", status: "Completed", dueDate: newPlanningDate },
        { id: "m_init_1_" + Date.now(), title: "Tender Specifications Freeze", status: "Pending", dueDate: newPlanningDate }
      ],
      payments: []
    };

    const updated = [newRecord, ...procurements];
    handleSaveStore(updated);
    triggerToast(`Successfully saved plan: ${newRecord.refNumber}`);

    // Reset fields
    setNewRef("");
    setNewName("");
    setNewAmount("");
    setNewStatus("Not Tendered");
    setNewComponent("Component 1");
    setNewDesc("");
    setIsAddingComponent(false);

    if (!andAddNew) {
      setIsCreateOpen(false);
    }
  };

  // Status rapid change update
  const handleInlineStatusChange = (id: string, status: KeraProcurement["status"]) => {
    const updated = procurements.map(p => {
      if (p.id === id) {
        let floatingDate = p.floatingDate;
        let techEvalDate = p.techEvalDate;
        let finEvalDate = p.finEvalDate;
        let awardDate = p.awardDate;
        const todayStr = new Date().toISOString().split("T")[0];

        if (status !== "Not Tendered" && !floatingDate) {
          floatingDate = todayStr;
        }
        if ((status === "Under Evaluation (Financial)" || status === "Awarded") && !techEvalDate) {
          techEvalDate = todayStr;
        }
        if (status === "Awarded" && !finEvalDate) {
          finEvalDate = todayStr;
          awardDate = todayStr;
        }

        return { ...p, status, floatingDate, techEvalDate, finEvalDate, awardDate };
      }
      return p;
    });
    handleSaveStore(updated);
    triggerToast(`Updated package status to "${status}"`);
  };

  // Subitem mutations
  const handleAddDoc = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newDocName.trim() || !detailedProcurement) return;

    const newDoc: KeraProcurementDoc = {
      id: "doc_" + Date.now(),
      name: newDocName.trim(),
      status: newDocStatus,
      dateUpdated: new Date().toISOString().split("T")[0]
    };

    const updated = procurements.map(p => {
      if (p.id === detailedProcurement.id) {
        return { ...p, documents: [...p.documents, newDoc] };
      }
      return p;
    });
    handleSaveStore(updated);
    setNewDocName("");
    triggerToast(`Added Document: "${newDoc.name}"`);
  };

  const handleAddMilestone = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newMTitle.trim() || !detailedProcurement) return;

    const newMilestone: KeraProcurementMilestone = {
      id: "ms_" + Date.now(),
      title: newMTitle.trim(),
      status: "Pending",
      dueDate: newMDue || new Date().toISOString().split("T")[0]
    };

    const updated = procurements.map(p => {
      if (p.id === detailedProcurement.id) {
        return { ...p, milestones: [...p.milestones, newMilestone] };
      }
      return p;
    });
    handleSaveStore(updated);
    setNewMTitle("");
    setNewMDue("");
    triggerToast(`Scheduled Milestone: "${newMilestone.title}"`);
  };

  const handleToggleMilestone = (milestoneId: string) => {
    if (!detailedProcurement) return;
    const updated = procurements.map(p => {
      if (p.id === detailedProcurement.id) {
        const nextMilestones = p.milestones.map(m => {
          if (m.id === milestoneId) {
            const nextStatus: typeof m.status = m.status === "Completed" ? "Pending" : m.status === "Pending" ? "In Progress" : "Completed";
            return { ...m, status: nextStatus };
          }
          return m;
        });
        return { ...p, milestones: nextMilestones };
      }
      return p;
    });
    handleSaveStore(updated);
  };

  const handleAddPayment = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newPDesc.trim() || !newPAmount.trim() || !detailedProcurement) return;
    const payAmt = parseFloat(newPAmount);
    if (isNaN(payAmt) || payAmt <= 0) return;

    const newPay: KeraProcurementPayment = {
      id: "pay_" + Date.now(),
      description: newPDesc.trim(),
      amount: payAmt,
      status: newPStatus,
      date: new Date().toISOString().split("T")[0]
    };

    const updated = procurements.map(p => {
      if (p.id === detailedProcurement.id) {
        return { ...p, payments: [...p.payments, newPay] };
      }
      return p;
    });
    handleSaveStore(updated);
    setNewPDesc("");
    setNewPAmount("");
    triggerToast("Recorded payment entry successfully.");
  };

  // Sorting action
  const requestSort = (field: "slNo" | "amount" | "status" | "refNumber") => {
    let direction: "asc" | "desc" = "asc";
    if (sortField === field && sortDirection === "asc") {
      direction = "desc";
    }
    setSortField(field);
    setSortDirection(direction);
  };

  // Complete search and filters processing
  const processedProcurements = useMemo(() => {
    // 1. Sl.No maps to initial index + 1
    const mapped = procurements.map((item, index) => ({
      ...item,
      slNo: index + 1
    }));

    // 2. Filter records
    const filtered = mapped.filter(item => {
      const matchSearch = 
        item.refNumber.toLowerCase().includes(searchQuery.toLowerCase()) ||
        item.name.toLowerCase().includes(searchQuery.toLowerCase());
      
      const matchStatus = selectedStatus === "All" || item.status === selectedStatus;
      const matchSector = selectedSector === "All" || item.sector === selectedSector;
      const matchAmount = item.amount >= minAmount && item.amount <= maxAmount;

      return matchSearch && matchStatus && matchSector && matchAmount;
    });

    // 3. Sort records
    if (sortField) {
      filtered.sort((a, b) => {
        let valA: any = a[sortField];
        let valB: any = b[sortField];

        if (sortField === "status") {
          valA = a.status;
          valB = b.status;
        }

        if (valA < valB) return sortDirection === "asc" ? -1 : 1;
        if (valA > valB) return sortDirection === "asc" ? 1 : -1;
        return 0;
      });
    }

    return filtered;
  }, [procurements, searchQuery, selectedStatus, selectedSector, minAmount, maxAmount, sortField, sortDirection]);

  // Aggregate stats
  const totalFilteredAmount = useMemo(() => {
    return processedProcurements.reduce((sum, item) => sum + item.amount, 0);
  }, [processedProcurements]);

  // Pagination processing
  const totalPages = Math.ceil(processedProcurements.length / itemsPerPage) || 1;
  const paginatedProcurements = useMemo(() => {
    const startIndex = (currentPage - 1) * itemsPerPage;
    return processedProcurements.slice(startIndex, startIndex + itemsPerPage);
  }, [processedProcurements, currentPage]);

  return (
    <div className="space-y-6">
      
      {/* Top action sticky widget with quick key facts */}
      <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-5 transition-all">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-primary font-bold">
            <Briefcase className="w-4 h-4" />
            <span className="text-xs uppercase tracking-wider font-mono">ERP Workspace</span>
          </div>
          <h2 className="text-xl md:text-2xl font-display font-extrabold text-slate-900 tracking-tight">KERA Procurement Tracker</h2>
          <p className="text-xs text-slate-500">
            Intelligent Excel-integrated pipeline mapping tenders, milestones, document checklists, and payments.
          </p>
        </div>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
          <button
            onClick={() => setIsXlsImportOpen(!isXlsImportOpen)}
            className="w-full sm:w-auto px-4 py-3 rounded-xl bg-slate-50 hover:bg-slate-100 text-slate-750 text-xs font-bold border border-slate-250 shadow-3xs transition-all cursor-pointer flex items-center justify-center gap-2"
          >
            <FileSpreadsheet className="w-4 h-4 text-emerald-600" />
            <span>📂 Bulk Excel Import Center</span>
          </button>

          <button
            onClick={() => setIsCreateOpen(true)}
            className="w-full sm:w-auto px-5 py-3 rounded-xl bg-primary hover:bg-slate-900 text-white text-xs font-bold shadow-md hover:shadow-lg transition-all cursor-pointer flex items-center justify-center gap-2 sticky top-4 z-10"
          >
            <Plus className="w-4 h-4 text-emerald-400" />
            Create Procurement Plan
          </button>
        </div>
      </div>

      {/* BULK EXCEL IMPORT CENTER EXPANDABLE PANEL */}
      {isXlsImportOpen && (
        <div className="bg-slate-50 border border-slate-200 p-5 rounded-2xl space-y-4 font-sans text-xs animate-in fade-in-50 duration-200">
          <div className="flex flex-col md:flex-row justify-between items-start md:items-center border-b border-slate-200 pb-3 gap-3">
            <div>
              <h3 className="text-sm font-extrabold text-slate-900 tracking-tight flex items-center gap-1.5">
                <FileSpreadsheet className="w-5 h-5 text-emerald-600" />
                <span>Bulk Spreadsheet Import Workspace</span>
              </h3>
              <p className="text-slate-500 font-medium text-[11px] mt-0.5">
                Upload procurement planning packages from a spreadsheet workbook. Columns parsed: ID, Ref Number, Name, Budget etc.
              </p>
            </div>
            <button
              type="button"
              onClick={downloadProcurementTemplate}
              className="px-3 py-1.5 bg-white hover:bg-slate-50 text-slate-755 font-bold border border-slate-300 rounded-lg flex items-center gap-1.5 transition-all text-[11px] cursor-pointer shadow-3xs"
            >
              <Download className="w-3.5 h-3.5 text-indigo-600" />
              <span>Download Excel Template</span>
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {/* Upload form container */}
            <div className="p-4 bg-white border border-slate-200 rounded-xl space-y-3 flex flex-col justify-center">
              <span className="block text-[10px] font-extrabold text-slate-400 uppercase tracking-widest">Select Spreadsheet File</span>
              <div className="border-2 border-dashed border-slate-250 hover:border-emerald-500 rounded-xl p-6 text-center transition-all relative cursor-pointer group bg-slate-50/20">
                <input
                  type="file"
                  accept=".xlsx, .xls"
                  onChange={handleExcelUpload}
                  className="absolute inset-0 w-full h-full opacity-0 cursor-pointer z-10"
                />
                <div className="space-y-1.5 pointer-events-none">
                  <Upload className="w-8 h-8 text-slate-400 mx-auto group-hover:text-emerald-500 transition-colors" />
                  <p className="text-slate-650 font-extrabold">Drag and drop file here, or click to explore</p>
                  <p className="text-slate-400 text-[10px] font-mono">Supported extensions: .xlsx, .xls (Max 15MB)</p>
                </div>
              </div>
            </div>

            {/* Instruction guidelines panel */}
            <div className="p-4 bg-white border border-slate-200 rounded-xl flex flex-col justify-between space-y-3">
              <div>
                <span className="block text-[10px] font-extrabold text-slate-400 uppercase tracking-widest">Import Workflow Instructions</span>
                <ul className="mt-2 space-y-1 text-slate-550 text-[11px] list-disc list-inside leading-relaxed font-semibold">
                  <li>Download the pre-formatted Excel workbook template above.</li>
                  <li>Incorporate your custom packages specifying budget outlays, categories, dates.</li>
                  <li>Ensure numeric fields like estimated budget contain plain integer formatting.</li>
                  <li>Upload the saved file. The workflow validates column alignments and loads records automatically.</li>
                </ul>
              </div>

              {xlsFeedback.type && (
                <div className={`p-3 rounded-lg border flex items-center gap-2.5 animate-in slide-in-from-bottom-2 ${
                  xlsFeedback.type === "success" ? "bg-emerald-50 border-emerald-250 text-emerald-800" : "bg-rose-50 border-rose-250 text-rose-800"
                }`}>
                  {xlsFeedback.type === "success" ? <CheckCircle className="w-4 h-4 flex-shrink-0 text-emerald-600" /> : <AlertTriangle className="w-4 h-4 flex-shrink-0 text-rose-600" />}
                  <span className="font-bold text-[11px] leading-snug">{xlsFeedback.message}</span>
                </div>
              )}
            </div>
          </div>
        </div>
      )}


      {/* Search and Filters Drawer */}
      <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-3xs space-y-3">
        <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
          
          {/* Main search input */}
          <div className="flex-1 relative">
            <Search className="absolute left-3 top-2.5 w-4 h-4 text-slate-400" />
            <input
              type="text"
              placeholder="Search by tender reference or procurement name..."
              value={searchQuery}
              onChange={e => { setSearchQuery(e.target.value); setCurrentPage(1); }}
              className="w-full bg-slate-50 border border-slate-200 rounded-lg pl-9 pr-4 py-2 text-xs focus:outline-none focus:ring-1 focus:ring-primary focus:bg-white text-slate-800"
            />
            {searchQuery && (
              <button 
                onClick={() => setSearchQuery("")}
                className="absolute right-3 top-2.5 text-slate-400 hover:text-slate-600"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <div className="flex items-center gap-2">
            {/* Sector filters */}
            <select
              value={selectedSector}
              onChange={e => { setSelectedSector(e.target.value); setCurrentPage(1); }}
              className="bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-xs text-slate-700 bg-white"
            >
              <option value="All">All Sectors</option>
              {SECTOR_OPTIONS.map(s => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>

            {/* Status filters */}
            <select
              value={selectedStatus}
              onChange={e => { setSelectedStatus(e.target.value); setCurrentPage(1); }}
              className="bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-xs text-slate-700 bg-white"
            >
              <option value="All">All Statuses</option>
              {STATUS_OPTIONS.map(opt => (
                <option key={opt} value={opt}>{opt}</option>
              ))}
            </select>

            {/* Visual drawer toggle */}
            <button
              onClick={() => setShowFilters(!showFilters)}
              className={`px-3 py-2 rounded-lg border text-xs font-semibold cursor-pointer flex items-center gap-1.5 transition-all ${showFilters ? "bg-primary text-white border-primary" : "bg-slate-50 hover:bg-slate-100 text-slate-600 border-slate-200"}`}
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              <span>Range Filters</span>
            </button>
          </div>

        </div>

        {/* Detailed slider controls */}
        {showFilters && (
          <div className="pt-3 border-t border-slate-100 grid grid-cols-1 md:grid-cols-2 gap-4 animate-in slide-in-from-top-1.5 duration-150">
            <div className="space-y-1.5">
              <div className="flex justify-between text-[11px] font-bold text-slate-500 uppercase">
                <span>Min Amount: {formatINR(minAmount)}</span>
              </div>
              <input 
                type="range"
                min="0"
                max="100000000"
                step="500000"
                value={minAmount}
                onChange={e => { setMinAmount(Number(e.target.value)); setCurrentPage(1); }}
                className="w-full accent-primary h-1.5 bg-slate-100 rounded-lg appearance-auto"
              />
            </div>
            <div className="space-y-1.5">
              <div className="flex justify-between text-[11px] font-bold text-slate-500 uppercase">
                <span>Max Amount: {formatINR(maxAmount)}</span>
              </div>
              <input 
                type="range"
                min="1000000"
                max="150000000"
                step="1000000"
                value={maxAmount}
                onChange={e => { setMaxAmount(Number(e.target.value)); setCurrentPage(1); }}
                className="w-full accent-primary h-1.5 bg-slate-100 rounded-lg appearance-auto"
              />
            </div>
          </div>
        )}
      </div>

      {/* Intelligent excel register styled with clean cell frames */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden font-sans">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse table-fixed min-w-[700px]">
            
            {/* Headings */}
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-slate-500 font-bold text-xs">
                
                {/* Sl No */}
                <th 
                  onClick={() => requestSort("slNo")}
                  className="w-16 py-3 px-4 cursor-pointer hover:bg-slate-100/50 hover:text-slate-900 select-none transition-colors border-r border-slate-200/60"
                >
                  <div className="flex items-center gap-1.5 justify-center">
                    <span>Sl.No</span>
                    {sortField === "slNo" ? (sortDirection === "asc" ? <ArrowUp className="w-3 h-3" /> : <ArrowDown className="w-3 h-3" />) : null}
                  </div>
                </th>

                {/* Tender Reference Number */}
                <th 
                  onClick={() => requestSort("refNumber")}
                  className="w-56 py-3 px-4 cursor-pointer hover:bg-slate-100/50 hover:text-slate-900 select-none transition-colors border-r border-slate-200/60"
                >
                  <div className="flex items-center gap-1.5">
                    <span>Tender Reference Number</span>
                    {sortField === "refNumber" ? (sortDirection === "asc" ? <ArrowUp className="w-3 h-3" /> : <ArrowDown className="w-3 h-3" />) : null}
                  </div>
                </th>

                {/* Package Name */}
                <th className="py-3 px-4 border-r border-slate-200/60">
                  Procurement Package Name
                </th>

                {/* Package Amount */}
                <th 
                  onClick={() => requestSort("amount")}
                  className="w-48 py-3 px-4 cursor-pointer hover:bg-slate-100/50 hover:text-slate-900 select-none text-right transition-colors border-r border-slate-200/60 font-mono"
                >
                  <div className="flex items-center gap-1.5 justify-end">
                    <span>Package Amount</span>
                    {sortField === "amount" ? (sortDirection === "asc" ? <ArrowUp className="w-3 h-3" /> : <ArrowDown className="w-3 h-3" />) : null}
                  </div>
                </th>

                {/* Status Column */}
                <th 
                  onClick={() => requestSort("status")}
                  className="w-64 py-3 px-4 cursor-pointer hover:bg-slate-100/50 hover:text-slate-900 select-none transition-colors"
                >
                  <div className="flex items-center gap-1.5">
                    <span>Status (Click to Switch)</span>
                    {sortField === "status" ? (sortDirection === "asc" ? <ArrowUp className="w-3 h-3" /> : <ArrowDown className="w-3 h-3" />) : null}
                  </div>
                </th>

              </tr>
            </thead>

            {/* List Body */}
            <tbody>
              {paginatedProcurements.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-12 text-center text-slate-400 text-xs font-semibold">
                    No Data Available
                  </td>
                </tr>
              ) : (
                paginatedProcurements.map((item) => {
                  const badge = getStatusColor(item.status);
                  return (
                    <tr 
                      key={item.id}
                      className="border-b border-slate-150 hover:bg-slate-50/75 transition-colors duration-150 text-xs"
                    >
                      {/* Sl.No auto sequential */}
                      <td className="py-3 px-4 text-center font-mono font-semibold text-slate-500 border-r border-slate-200/60 bg-slate-50/30">
                        {item.slNo}
                      </td>

                      {/* Reference Code */}
                      <td className="py-3 px-4 font-mono font-bold text-slate-700 tracking-tight border-r border-slate-200/60 truncate">
                        {item.refNumber}
                      </td>

                      {/* Package Title (Clickable) */}
                      <td className="py-3 px-4 border-r border-slate-200/60 truncate">
                        <button
                          onClick={() => handleOpenDetails(item)}
                          className="text-left font-semibold text-primary hover:text-emerald-600 hover:underline cursor-pointer block truncate w-full"
                          title="Click to view full ERP parameters"
                        >
                          {item.name}
                        </button>
                        <span className="text-[10px] text-slate-400 font-mono mt-0.5 block">{item.sector} • Planning date: {item.planningDate}</span>
                      </td>

                      {/* Currency Format */}
                      <td className="py-3 px-4 text-right font-mono font-bold text-slate-900 border-r border-slate-200/60">
                        {formatINR(item.amount)}
                      </td>

                      {/* Badge / Interactive Status Select */}
                      <td className="py-3 px-4" onClick={(e) => e.stopPropagation()}>
                        <div className="flex items-center gap-2">
                          <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-bold border ${badge.bg} ${badge.text} ${badge.border}`}>
                            <span className={`w-1.5 h-1.5 rounded-full ${badge.dot}`} />
                            {item.status}
                          </span>
                          
                          {/* Speed dropdown changer inside the cell safely nested */}
                          <select
                            value={item.status}
                            onChange={(e) => handleInlineStatusChange(item.id, e.target.value as any)}
                            className="bg-transparent text-slate-400 border-none hover:text-primary py-0.5 text-[10px] cursor-pointer outline-none focus:ring-0 max-w-[28px]"
                            title="Quick switch status"
                          >
                            {STATUS_OPTIONS.map(opt => (
                              <option key={opt} value={opt} className="bg-white text-slate-800 text-xs">
                                {opt}
                              </option>
                            ))}
                          </select>
                        </div>
                      </td>

                    </tr>
                  );
                })
              )}
            </tbody>


          </table>
        </div>

        {/* Clean Pagination Footrail */}
        <div className="bg-slate-50 px-6 py-4 flex items-center justify-between border-t border-slate-200">
          <div className="text-xs text-slate-500">
            Showing <strong className="font-bold text-slate-700">{Math.min(processedProcurements.length, (currentPage - 1) * itemsPerPage + 1)}-{Math.min(processedProcurements.length, currentPage * itemsPerPage)}</strong> of <strong className="font-bold text-slate-700">{processedProcurements.length}</strong> records
          </div>
          <div className="flex gap-2">
            <button
              onClick={() => setCurrentPage(prev => Math.max(1, prev - 1))}
              disabled={currentPage === 1}
              className="px-3.5 py-1.5 border border-slate-200 rounded-lg text-xs font-semibold hover:bg-slate-100 disabled:opacity-40 disabled:cursor-not-allowed transition-all cursor-pointer bg-white"
            >
              Previous
            </button>
            <button
              onClick={() => setCurrentPage(prev => Math.min(totalPages, prev + 1))}
              disabled={currentPage === totalPages}
              className="px-3.5 py-1.5 border border-slate-200 rounded-lg text-xs font-semibold hover:bg-slate-100 disabled:opacity-40 disabled:cursor-not-allowed transition-all cursor-pointer bg-white"
            >
              Next
            </button>
          </div>
        </div>

      </div>

      {/* CREATE PLANNING MODAL */}
      {isCreateOpen && (
        <div className="fixed inset-0 z-110 flex items-center justify-center p-4 bg-primary/40 backdrop-blur-xs font-sans">
          <div className="bg-white rounded-xl shadow-2xl border border-slate-200 w-full max-w-md overflow-hidden animate-in fade-in zoom-in-95 duration-200">
            <div className="bg-primary px-5 py-4 flex justify-between items-center text-white">
              <h3 className="font-display font-bold text-base tracking-tight">Create Procurement Plan</h3>
              <button 
                onClick={() => setIsCreateOpen(false)}
                className="p-1.5 rounded-full hover:bg-white/10 text-white/80 hover:text-white transition-all cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            
            <form onSubmit={(e) => { e.preventDefault(); executeCreatePlan(false); }} className="p-6 space-y-4 text-slate-800 text-xs">
              <div>
                <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1">Package Name <span className="text-red-500">*</span></label>
                <input
                  type="text"
                  placeholder="Example: Supply of Gas Chromatograph"
                  value={newName}
                  onChange={e => setNewName(e.target.value)}
                  className="w-full border border-slate-250 rounded px-3 py-2 text-xs focus:ring-1 focus:ring-primary focus:outline-none"
                  required
                />
              </div>

              <div>
                <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1">Tender Reference Number <span className="text-red-500">*</span></label>
                <input
                  type="text"
                  placeholder="Example: KERA/LAB/2026/01"
                  value={newRef}
                  onChange={e => setNewRef(e.target.value)}
                  className="w-full border border-slate-250 rounded px-3 py-2 text-xs focus:ring-1 focus:ring-primary focus:outline-none font-mono"
                  required
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1">Component <span className="text-red-500">*</span></label>
                  <select
                    value={newComponent}
                    onChange={e => setNewComponent(e.target.value)}
                    className="w-full border border-slate-250 rounded px-3 py-2 text-xs bg-white focus:ring-1 focus:ring-primary focus:outline-none"
                    required
                  >
                    {componentOptions.map(opt => (
                      <option key={opt} value={opt}>{opt}</option>
                    ))}
                  </select>

                  {/* Inline customized component builder */}
                  {isAddingComponent ? (
                    <div className="flex gap-1.5 mt-1.5 border p-2 rounded bg-slate-50">
                      <input
                        type="text"
                        placeholder="Custom component..."
                        value={newCustomComponent}
                        onChange={e => setNewCustomComponent(e.target.value)}
                        className="border border-slate-300 rounded px-2 py-1 text-[11px] bg-white flex-1"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          if (newCustomComponent.trim()) {
                            const val = newCustomComponent.trim();
                            if (!componentOptions.includes(val)) {
                              setComponentOptions(prev => [...prev, val]);
                            }
                            setNewComponent(val);
                            setIsAddingComponent(false);
                            setNewCustomComponent("");
                          }
                        }}
                        className="bg-primary text-white text-[10px] px-2 py-1 rounded font-bold"
                      >
                        Add
                      </button>
                      <button
                        type="button"
                        onClick={() => setIsAddingComponent(false)}
                        className="bg-slate-200 text-slate-700 text-[10px] px-2 py-1 rounded"
                      >
                        X
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setIsAddingComponent(true)}
                      className="text-[10px] text-primary hover:underline font-bold mt-1 inline-block"
                    >
                      + Add Component
                    </button>
                  )}
                </div>

                <div>
                  <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1">Status</label>
                  <select
                    value={newStatus}
                    onChange={e => setNewStatus(e.target.value)}
                    className="w-full border border-slate-250 rounded px-3 py-2 text-xs bg-white focus:ring-1 focus:ring-primary focus:outline-none"
                  >
                    {STATUS_OPTIONS.map(st => (
                      <option key={st} value={st}>{st}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1">Package Amount (₹ Rupees) <span className="text-red-500">*</span></label>
                <input
                  type="text"
                  placeholder="e.g. 500000"
                  value={newAmount}
                  onChange={e => setNewAmount(e.target.value.replace(/[^\d]/g, ""))}
                  className="w-full border border-slate-250 rounded px-3 py-2 text-xs font-mono focus:ring-1 focus:ring-primary focus:outline-none"
                  required
                />
                {newAmount && (
                  <span className="text-[10px] text-emerald-600 font-bold block mt-1">
                    Formatted: {formatINR(Number(newAmount))}
                  </span>
                )}
              </div>

              <div className="pt-4 border-t border-slate-100 flex flex-wrap gap-2 justify-end">
                <button
                  type="button"
                  onClick={() => setIsCreateOpen(false)}
                  className="px-4 py-2 border border-slate-200 hover:bg-slate-50 rounded text-xs font-semibold cursor-pointer text-slate-650"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-primary hover:bg-emerald-700 text-white rounded text-xs font-black flex items-center gap-1.5 cursor-pointer shadow-3xs"
                >
                  Save Procurement Plan
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* DETAIL MODAL PANEL - FULL OVERLAY PROCUREMENT DETAILS PAGE */}
      {detailedProcurement && (
        <div className="fixed inset-0 z-100 flex items-center justify-center p-4 bg-primary/40 backdrop-blur-xs font-sans overflow-y-auto">
          <div className="bg-white rounded-2xl shadow-3xl border border-slate-200 w-full max-w-4xl overflow-hidden my-8 animate-in fade-in zoom-in-95 duration-200">
            
            {/* Header branding */}
            <div className="bg-slate-900 px-6 py-5 flex justify-between items-center text-white">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <span className="text-[10px] uppercase font-mono font-black tracking-widest text-emerald-400 bg-emerald-950 px-2.5 py-0.5 rounded">Procurement Details Page</span>
                  <span className="text-white/40">•</span>
                  <span className="text-xs font-mono font-bold tracking-tight text-slate-300">{detailedProcurement.refNumber}</span>
                </div>
                <h3 className="font-display font-extrabold text-sm md:text-lg leading-tight truncate max-w-2xl">{detailedProcurement.name}</h3>
              </div>
              <button 
                onClick={() => {
                  setDetailedProcurement(null);
                  setIsEditingBasic(false);
                  setIsEditingDetails(false);
                  if (onSelectProcurementId) onSelectProcurementId(null);
                }}
                className="p-2 rounded-full hover:bg-white/10 text-white/80 hover:text-white transition-all cursor-pointer flex items-center gap-1.5 text-xs font-bold"
              >
                <span>Back to Table</span>
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Main Interactive Container */}
            <div className="p-6 max-h-[78vh] overflow-y-auto text-slate-800 text-xs space-y-6">
                
                {/* WORKFLOW PROGRESS TRACKER STEPPER */}
                <div className="bg-slate-50 border border-slate-200/80 rounded-xl p-4 font-sans shadow-3xs text-slate-800 text-left">
                  <span className="block text-[9px] uppercase font-extrabold tracking-widest text-slate-400 font-mono mb-3">
                    World Bank Procurement Lifecycle Progress Tracker
                  </span>

                  <div className="grid grid-cols-2 md:grid-cols-6 gap-2">
                    {[
                      { label: "Created", key: "Created" },
                      { label: "Tendered", key: "Tendered" },
                      { label: "Tech Evaluation", key: "Technical Evaluation" },
                      { label: "Fin Evaluation", key: "Financial Evaluation" },
                      { label: "Awarded (LOA)", key: "Awarded" },
                      { label: "Contract Generated", key: "Contract Generated" }
                    ].map((step, idx) => {
                      const stat = getStepStatus(step.key, detailedProcurement);
                      
                      let bgClass = "bg-slate-100 border-slate-200 text-slate-500";
                      let dotClass = "bg-slate-300";
                      let labelClass = "text-slate-500 font-medium";

                      if (stat === "completed") {
                        bgClass = "bg-emerald-50 border-emerald-250 text-emerald-800 shadow-3xs font-bold";
                        dotClass = "bg-emerald-500";
                        labelClass = "text-emerald-900 font-bold";
                      } else if (stat === "active") {
                        bgClass = "bg-sky-50 border-sky-300 text-sky-800 shadow-3xs animate-pulse font-extrabold";
                        dotClass = "bg-sky-500";
                        labelClass = "text-sky-900 font-black";
                      } else if (stat === "cancelled") {
                        bgClass = "bg-rose-50 border-rose-200 text-rose-800 font-semibold";
                        dotClass = "bg-rose-500";
                        labelClass = "text-rose-900 line-through";
                      }

                      return (
                        <div key={step.key} className={`p-2 rounded-lg border flex flex-col justify-between h-14 ${bgClass} transition-all`}>
                          <div className="flex items-center justify-between">
                            <span className="text-[10px] font-mono tracking-tighter">0{idx + 1}</span>
                            <span className={`w-1.5 h-1.5 rounded-full ${dotClass}`}></span>
                          </div>
                          <span className={`text-[10px] uppercase truncate ${labelClass}`}>{step.label}</span>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* TENDER OUTCOME ACTIONS PANEL */}
                {detailedProcurement.tenderPublishDate && (
                  <div className="p-4 rounded-xl border flex flex-col md:flex-row md:items-center justify-between gap-4 shadow-3xs transition-all bg-gradient-to-r from-rose-50 to-slate-50 border-rose-100">
                    <div className="space-y-1 text-left">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-black uppercase text-rose-800 tracking-wider">🚨 Tender Actions Panel</span>
                        {detailedProcurement.cancellationType && (
                          <span className="bg-rose-600 text-white font-black text-[9px] px-2 py-0.5 rounded uppercase font-mono tracking-widest">
                            {detailedProcurement.cancellationType === "Cancel" ? "Cancelled" : "To be Retendered"}
                          </span>
                        )}
                      </div>
                      <p className="text-slate-600 text-[11px] leading-relaxed max-w-2xl font-medium">
                        {detailedProcurement.cancellationType 
                          ? `This procurement tender was marked as cancelled on ${detailedProcurement.cancellationDate || detailedProcurement.retenderDate}. Reason: "${detailedProcurement.cancellationReason || detailedProcurement.retenderReason}"`
                          : "Tender is active. You can cancel or archive this tender at any point if required."
                        }
                      </p>
                    </div>

                    {!detailedProcurement.cancellationType ? (
                      <button
                        onClick={() => {
                          setCancellationTypeInput("Cancel");
                          setCancellationReasonInput("");
                          setCancellationDateInput(new Date().toISOString().split("T")[0]);
                          setRetenderRefNumberInput(`${detailedProcurement.refNumber}-R1`);
                          setRetenderDateInput(new Date().toISOString().split("T")[0]);
                          setRetenderReasonInput("");
                          setIsCancelModalOpen(true);
                        }}
                        className="px-4 py-2 bg-rose-600 hover:bg-rose-700 text-white font-bold rounded-lg text-xs cursor-pointer flex items-center gap-1.5 shadow-sm hover:scale-102 transition-all shrink-0"
                      >
                        <span>❌ Cancel Tender</span>
                      </button>
                    ) : (
                      detailedProcurement.status === "To be Retendered" && (
                        <button
                          onClick={() => handleCreateRetender(detailedProcurement)}
                          className="px-4 py-2 bg-orange-600 hover:bg-orange-700 text-white font-bold rounded-lg text-xs cursor-pointer flex items-center gap-1.5 shadow-sm hover:scale-102 transition-all shrink-0"
                        >
                          <span>🔄 + Create Retender Package</span>
                        </button>
                      )
                    )}
                  </div>
                )}

                {/* SECTION 1: BASIC INFORMATION (Modifiable Anytime) */}
                <div className="bg-white rounded-xl border border-slate-200 shadow-3xs p-5 space-y-4">
                  <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                    <div className="flex items-center gap-2">
                      <ClipboardList className="w-4 h-4 text-primary" />
                      <h4 className="font-bold text-slate-900 uppercase tracking-wider text-[11px]">Section 1: Basic Information</h4>
                    </div>
                    {!isEditingBasic && !detailedProcurement.cancellationType && (
                      <button
                        onClick={() => {
                          setEditPkgName(detailedProcurement.name);
                          setEditTenderRef(detailedProcurement.refNumber);
                          setEditComponent(detailedProcurement.component || detailedProcurement.sector || "Component 1");
                          setEditAmount(String(detailedProcurement.amount));
                          setEditStatus(detailedProcurement.status);
                          setIsEditingBasic(true);
                        }}
                        className="px-3 py-1.5 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-primary text-[11px] font-black tracking-wide flex items-center gap-1.5 cursor-pointer transition-all"
                      >
                        <Edit2 className="w-3 h-3 text-primary" />
                        Edit Info
                      </button>
                    )}
                  </div>

                  {isEditingBasic ? (
                    // SECTION 1: EDIT MODE
                    <div className="space-y-3.1">
                      <div>
                        <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">Package Name</label>
                        <input
                          type="text"
                          value={editPkgName}
                          onChange={e => setEditPkgName(e.target.value)}
                          className="w-full border border-slate-350 rounded px-2.5 py-1.5 focus:outline-none focus:ring-1 focus:ring-primary text-xs"
                          required
                        />
                      </div>

                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">Tender Reference Number</label>
                          <input
                            type="text"
                            value={editTenderRef}
                            onChange={e => setEditTenderRef(e.target.value)}
                            className="w-full border border-slate-350 rounded px-2.5 py-1.5 focus:outline-none focus:ring-1 focus:ring-primary text-[11px] font-mono"
                            required
                          />
                        </div>
                        <div>
                          <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">Status</label>
                          <div className="w-full bg-slate-100 border border-slate-300 rounded px-2.5 py-1.5 text-xs text-slate-600 font-bold select-none">
                            {editStatus} <span className="text-[9px] font-normal text-slate-400 block">(System-driven automatically)</span>
                          </div>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                          <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">Component</label>
                          <div className="space-y-1.5">
                            <select
                              value={editComponent}
                              onChange={e => setEditComponent(e.target.value)}
                              className="w-full border border-slate-350 rounded px-2.5 py-1.5 focus:outline-none focus:ring-1 focus:ring-primary text-xs bg-white"
                            >
                              {componentOptions.map(opt => (
                                <option key={opt} value={opt}>{opt}</option>
                              ))}
                            </select>
                            
                            {/* Inline custom Component adder */}
                            {isAddingComponentEdit ? (
                              <div className="flex gap-1.5 mt-1 border p-2 rounded bg-slate-50">
                                <input
                                  type="text"
                                  placeholder="New sector / component..."
                                  value={newCustomComponentEdit}
                                  onChange={e => setNewCustomComponentEdit(e.target.value)}
                                  className="border border-slate-300 bg-white rounded px-2 py-1 text-[11px]"
                                />
                                <button
                                  type="button"
                                  onClick={() => {
                                    if (newCustomComponentEdit.trim()) {
                                      const cleanComp = newCustomComponentEdit.trim();
                                      if (!componentOptions.includes(cleanComp)) {
                                        setComponentOptions(prev => [...prev, cleanComp]);
                                      }
                                      setEditComponent(cleanComp);
                                      setNewCustomComponentEdit("");
                                      setIsAddingComponentEdit(false);
                                      triggerToast(`Added custom component: ${cleanComp}`);
                                    }
                                  }}
                                  className="px-2.5 py-1 bg-primary text-white rounded text-[10px] font-bold"
                                >
                                  Add
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setIsAddingComponentEdit(false);
                                    setNewCustomComponentEdit("");
                                  }}
                                  className="px-2 py-1 bg-slate-200 rounded text-[10px]"
                                >
                                  Close
                                </button>
                              </div>
                            ) : (
                              <button
                                type="button"
                                onClick={() => setIsAddingComponentEdit(true)}
                                className="text-[10px] text-primary hover:underline font-bold flex items-center gap-1 mt-1"
                              >
                                <Plus className="w-3 h-3" /> Add Component
                              </button>
                            )}
                          </div>
                        </div>
                        <div>
                          <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">Package Amount (₹ Rupees)</label>
                          <input
                            type="text"
                            value={editAmount}
                            onChange={e => setEditAmount(e.target.value.replace(/[^\d]/g, ""))}
                            className="w-full border border-slate-350 rounded px-2.5 py-1.5 focus:outline-none focus:ring-1 focus:ring-primary text-xs font-mono font-bold"
                          />
                          {editAmount && (
                            <span className="text-[10px] text-emerald-600 font-bold block mt-1 tracking-tight">
                              Formatted: {formatINR(Number(editAmount))}
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="pt-3 border-t border-slate-100 flex gap-2 justify-end">
                        <button
                          type="button"
                          onClick={() => setIsEditingBasic(false)}
                          className="px-3.5 py-1.5 border border-slate-250 bg-white hover:bg-slate-50 text-[11px] font-bold rounded cursor-pointer"
                        >
                          Cancel
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            if (!editPkgName.trim() || !editTenderRef.trim() || !editAmount.trim()) {
                              triggerToast("Validation error: Package Name, Tender Reference number and amount are required.");
                              return;
                            }
                            const cleanVal = parseFloat(editAmount);
                            if (isNaN(cleanVal) || cleanVal <= 0) {
                              triggerToast("Validation error: Package Amount must be positive numeric digits.");
                              return;
                            }
                            const updated = procurements.map(p => {
                              if (p.id === detailedProcurement.id) {
                                return {
                                  ...p,
                                  name: editPkgName.trim(),
                                  refNumber: editTenderRef.trim(),
                                  component: editComponent,
                                  amount: cleanVal,
                                  status: editStatus as any
                                };
                              }
                              return p;
                            });
                            handleSaveStore(updated);
                            setIsEditingBasic(false);
                            triggerToast("Section 1: Basic Information updated successfully!");
                          }}
                          className="px-3.5 py-1.5 bg-primary text-white text-[11px] font-bold rounded hover:bg-emerald-700 cursor-pointer"
                        >
                          Save Basic Information
                        </button>
                      </div>
                    </div>
                  ) : (
                    // SECTION 1: READ ONLY
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div>
                        <span className="block text-[10px] text-slate-400 font-bold uppercase tracking-wider">Package Name</span>
                        <div className="text-xs font-bold text-slate-900 mt-0.5">{detailedProcurement.name}</div>
                      </div>
                      <div>
                        <span className="block text-[10px] text-slate-400 font-bold uppercase tracking-wider">Tender Reference Number</span>
                        <div className="text-xs font-mono font-bold text-slate-700 mt-0.5">{detailedProcurement.refNumber}</div>
                      </div>
                      <div>
                        <span className="block text-[10px] text-slate-400 font-bold uppercase tracking-wider">Component / Sector</span>
                        <div className="text-xs font-semibold text-slate-800 mt-0.5">{detailedProcurement.component || detailedProcurement.sector}</div>
                      </div>
                      <div>
                        <span className="block text-[10px] text-slate-400 font-bold uppercase tracking-wider">Package Amount</span>
                        <div className="text-xs font-mono font-black text-primary mt-0.5">{formatINR(detailedProcurement.amount)}</div>
                      </div>
                      <div className="md:col-span-2">
                        <span className="block text-[10px] text-slate-400 font-bold uppercase tracking-wider">Planning Status</span>
                        <span className="inline-flex items-center gap-1.5 px-3 py-1 mt-1 rounded-full text-[10px] font-bold border bg-slate-50 text-slate-700 border-slate-200">
                          <span className="w-1.5 h-1.5 rounded-full bg-slate-400" />
                          {detailedProcurement.status}
                        </span>
                      </div>
                    </div>
                  )}
                </div>

                {/* SECTION 2: PROCUREMENT DETAILS */}
                <div className="bg-slate-50 rounded-xl border border-slate-250 p-5 space-y-4">
                  <div className="flex items-center justify-between border-b border-slate-200/60 pb-3">
                    <div className="flex items-center gap-2">
                      <SlidersHorizontal className="w-4 h-4 text-emerald-600" />
                      <h4 className="font-bold text-slate-900 uppercase tracking-wider text-[11px]">Section 2: Procurement Details</h4>
                    </div>
                    {!isEditingDetails && !detailedProcurement.cancellationType && (
                      <button
                        onClick={() => {
                          setStepChecked(!!detailedProcurement.procurementThroughStep);
                          setStepRefNumber(detailedProcurement.stepRefNumber || "");
                          setReviewType(detailedProcurement.reviewType || "");
                          setMarketApproach(detailedProcurement.marketApproach || "");
                          setCompetitionTypeInput(detailedProcurement.competitionType || "");
                          setMarketCoverageInput(detailedProcurement.marketCoverage || "");
                          setVendorOriginInput(detailedProcurement.vendorOrigin || "");
                          setCategoryOfProcurement(detailedProcurement.categoryOfProcurement || "");
                          setProcurementMethod(detailedProcurement.procurementMethod || "");
                          setProcurementProcess(detailedProcurement.procurementProcess || "");
                          setBiddingProcessType(detailedProcurement.biddingProcessType || "Single Stage – One Envelope");
                          setContractType(detailedProcurement.contractType || "");
                          setBidValidityInput(detailedProcurement.bidValidityPeriod ? String(detailedProcurement.bidValidityPeriod) : "");
                          setPlannedTenderDateInput(detailedProcurement.plannedTenderDate || "");
                          setPlannedAwardDateInput(detailedProcurement.plannedAwardDate || "");
                          setPlannedContractSigningInput(detailedProcurement.plannedContractSigningDate || "");
                          setIsEditingDetails(true);
                        }}
                        className="px-3 py-1.5 rounded-lg border border-emerald-200 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 text-[11px] font-black tracking-wide flex items-center gap-1.5 cursor-pointer transition-all"
                      >
                        <Edit2 className="w-3 h-3 text-emerald-700" />
                        Edit Details
                      </button>
                    )}
                  </div>

                  {isEditingDetails ? (
                    // SECTION 2: EDIT MODE
                    <div className="space-y-4">
                      
                      {/* 1. STEP Reference Number */}
                      <div className="p-3 bg-white border border-slate-200 rounded-lg shadow-2xs space-y-2.5">
                         <label className="flex items-center gap-2 cursor-pointer font-bold select-none text-xs">
                           <input
                             type="checkbox"
                             checked={stepChecked}
                             onChange={e => setStepChecked(e.target.checked)}
                             className="w-4 h-4 text-primary border-slate-350 rounded focus:ring-primary"
                           />
                           <span>Procurement through STEP</span>
                         </label>
                         
                         {stepChecked && (
                           <div className="pt-2 animate-in slide-in-from-top-1 duration-150">
                             <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">STEP Reference Number <span className="text-red-500">*</span></label>
                             <input
                               type="text"
                               placeholder="e.g. WB-KERA-STEP-2026-001"
                               value={stepRefNumber}
                               onChange={e => setStepRefNumber(e.target.value)}
                               className="w-full border border-slate-350 rounded px-2.5 py-1.5 focus:outline-none focus:ring-1 focus:ring-primary text-[11px] font-mono font-semibold"
                               required={stepChecked}
                             />
                             <p className="text-[9px] text-slate-400 mt-1">Example: WB-KERA-STEP-2026-001. Must be unique.</p>
                           </div>
                         )}
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        {/* 2. Review Type */}
                        <div>
                          <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">Review Type <span className="text-red-500">*</span></label>
                          <select
                            value={reviewType}
                            onChange={e => setReviewType(e.target.value as any)}
                            className="w-full border border-slate-350 bg-white rounded px-2.5 py-1.5 focus:outline-none text-[11px] font-semibold text-slate-800"
                            required
                          >
                            <option value="">-- Choose Review Type --</option>
                            <option value="Prior Review">Prior Review</option>
                            <option value="Post Review">Post Review</option>
                          </select>
                        </div>

                        {/* Market Approach Breakdown */}
                        <div className="md:col-span-2 p-3 bg-slate-100/50 border border-slate-200 rounded-lg space-y-3">
                          <span className="block text-[10px] uppercase font-mono font-black tracking-widest text-slate-500">Market Approach Setup</span>
                          
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                            <div>
                              <label className="block text-[10px] font-black text-slate-600 uppercase mb-1">Competition Type <span className="text-red-500">*</span></label>
                              <div className="flex gap-4 p-2 bg-white border border-slate-300 rounded-lg">
                                {[
                                  { label: "Open Competition", value: "Open" },
                                  { label: "Limited Competition", value: "Limited" }
                                ].map(opt => (
                                  <label key={opt.value} className="flex items-center gap-1.5 cursor-pointer font-black text-xs text-slate-755 hover:text-slate-900">
                                    <input
                                      type="radio"
                                      name="compTypeEdit"
                                      checked={competitionTypeInput === opt.value}
                                      onChange={() => setCompetitionTypeInput(opt.value as any)}
                                      disabled={procurementMethod === "Direct Selection"}
                                      className="text-emerald-600 focus:ring-emerald-500 h-4 w-4"
                                    />
                                    <span>{opt.label}</span>
                                  </label>
                                ))}
                              </div>
                            </div>

                            <div>
                              <label className="block text-[10px] font-black text-slate-600 uppercase mb-1">Market Coverage <span className="text-red-500">*</span></label>
                              <div className="flex gap-4 p-2 bg-white border border-slate-300 rounded-lg">
                                {[
                                  { label: "National Market", value: "National" },
                                  { label: "International Market", value: "International" }
                                ].map(opt => (
                                  <label key={opt.value} className="flex items-center gap-1.5 cursor-pointer font-black text-xs text-slate-755 hover:text-slate-900">
                                    <input
                                      type="radio"
                                      name="marketCoverageEdit"
                                      checked={marketCoverageInput === opt.value}
                                      onChange={() => setMarketCoverageInput(opt.value as any)}
                                      disabled={procurementMethod === "Direct Selection"}
                                      className="text-emerald-600 focus:ring-emerald-500 h-4 w-4"
                                    />
                                    <span>{opt.label}</span>
                                  </label>
                                ))}
                              </div>
                            </div>

                            {procurementMethod === "Direct Selection" && (
                              <div className="md:col-span-2 animate-in fade-in duration-200">
                                <label className="block text-[10px] font-black text-slate-600 uppercase mb-1">Vendor/Consultant Origin <span className="text-red-500">*</span></label>
                                <select
                                  value={vendorOriginInput}
                                  onChange={e => {
                                    const orig = e.target.value as any;
                                    setVendorOriginInput(orig);
                                    if (orig) setMarketCoverageInput(orig);
                                  }}
                                  className="w-full border border-slate-350 bg-white rounded px-2.5 py-1.5 focus:outline-none text-[11px] font-semibold text-slate-800"
                                  required
                                >
                                  <option value="">-- Choose Origin (Sets Coverage) --</option>
                                  <option value="National">National (Local Vendor)</option>
                                  <option value="International">International (Global Vendor)</option>
                                </select>
                                <p className="text-[9.5px] text-amber-900 mt-1 font-bold">💡 Direct Selection auto-locks Competition to Limited and sets Coverage to match Origin.</p>
                              </div>
                            )}

                            <div className="md:col-span-2">
                              <span className="block text-[9.5px] text-slate-455 font-black uppercase tracking-wider mb-1">Market Approach Summary</span>
                              <div className="w-full border border-slate-200 bg-slate-100 text-slate-800 px-3 py-1.5 rounded font-mono font-extrabold text-[11px]">
                                {competitionTypeInput && marketCoverageInput 
                                  ? `${competitionTypeInput} ${marketCoverageInput}` 
                                  : "Pending Configuration"}
                              </div>
                            </div>
                          </div>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        {/* 4. Category of Procurement */}
                        <div>
                          <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">Category of Procurement <span className="text-red-500">*</span></label>
                          <select
                            value={categoryOfProcurement}
                            onChange={e => {
                              const cat = e.target.value as any;
                              setCategoryOfProcurement(cat);
                              
                              // SMART LOGIC: Reset dependent fields
                              setProcurementMethod("");
                              setContractType("");
                            }}
                            className="w-full border border-slate-350 bg-white rounded px-2.5 py-1.5 focus:outline-none text-[11px] font-semibold text-slate-800"
                            required
                          >
                            <option value="">-- Choose Category --</option>
                            <option value="Consultant Service">Consultant Service</option>
                            <option value="Non-Consultant Service">Non-Consultant Service</option>
                            <option value="Individual Consultant">Individual Consultant</option>
                            <option value="Goods">Goods</option>
                            <option value="Works">Works</option>
                          </select>
                        </div>

                        {/* 5. Procurement Method */}
                        <div>
                          <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">Procurement Method <span className="text-red-500">*</span></label>
                          <select
                            value={procurementMethod}
                            onChange={e => {
                              const method = e.target.value;
                              setProcurementMethod(method);
                              
                              // SMART LOGIC RULES
                              // Rule 1: If QCBS -> Automatically suggest Single Stage – Two Envelope
                              if (method === "QCBS") {
                                setBiddingProcessType("Single Stage – Two Envelope");
                              }
                              // Rule 2: If RFQ -> Automatically suggest Single Stage – One Envelope
                              else if (method === "RFQ") {
                                setBiddingProcessType("Single Stage – One Envelope");
                              }
                            }}
                            className="w-full border border-slate-350 bg-white rounded px-2.5 py-1.5 focus:outline-none text-[11px] font-semibold text-slate-800"
                            disabled={!categoryOfProcurement}
                            required
                          >
                            <option value="">
                              {categoryOfProcurement ? "-- Choose Method --" : "-- Select Category First --"}
                            </option>
                            {categoryOfProcurement && getProcurementMethods(categoryOfProcurement).map(m => (
                              <option key={m} value={m}>{m}</option>
                            ))}
                          </select>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        {/* 6. Procurement Process */}
                        <div>
                          <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">Procurement Process <span className="text-red-500">*</span></label>
                          <select
                            value={procurementProcess}
                            onChange={e => setProcurementProcess(e.target.value as any)}
                            className="w-full border border-slate-350 bg-white rounded px-2.5 py-1.5 focus:outline-none text-[11px] font-semibold text-slate-800"
                            required
                          >
                            <option value="">-- Choose Procurement Process --</option>
                            <option value="Prequalification">Prequalification</option>
                            <option value="Postqualification">Postqualification</option>
                          </select>
                        </div>

                        {/* 7. Bidding Stage / Envelope Type */}
                        <div>
                          <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">Bidding Process Type <span className="text-red-500">*</span></label>
                          <select
                            value={biddingProcessType}
                            onChange={e => setBiddingProcessType(e.target.value as any)}
                            className="w-full border border-slate-350 bg-white rounded px-2.5 py-1.5 focus:outline-none text-[11px] font-semibold text-slate-800"
                            required
                          >
                            <option value="Single Stage – One Envelope">Single Stage – One Envelope</option>
                            <option value="Single Stage – Two Envelope">Single Stage – Two Envelope</option>
                            <option value="Two Stage Bidding">Two Stage Bidding</option>
                          </select>
                        </div>
                      </div>

                      {/* 8. Contract Type */}
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div>
                          <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">Contract Type <span className="text-red-500">*</span></label>
                          <select
                            value={contractType}
                            onChange={e => setContractType(e.target.value)}
                            className="w-full border border-slate-350 bg-white rounded px-2.5 py-1.5 focus:outline-none text-[11px] text-slate-800 font-semibold"
                            disabled={!categoryOfProcurement}
                            required
                          >
                            <option value="">
                              {categoryOfProcurement ? "-- Choose Contract Type --" : "-- Select Category First --"}
                            </option>
                            {categoryOfProcurement && getContractTypes(categoryOfProcurement).map(ct => (
                              <option key={ct} value={ct}>{ct}</option>
                            ))}
                          </select>
                        </div>

                        {/* Bid Validity Period */}
                        <div>
                          <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">Bid Validity Period (Days)</label>
                          <input
                            type="number"
                            min="0"
                            placeholder="e.g. 120"
                            value={bidValidityInput}
                            onChange={e => setBidValidityInput(e.target.value)}
                            className="w-full border border-slate-350 rounded px-2.5 py-1.5 focus:outline-none focus:ring-1 focus:ring-primary text-[11px] font-semibold"
                          />
                          <p className="text-[9px] text-slate-400 mt-1">Optional, typical value is 90 or 120 Days.</p>
                        </div>
                      </div>

                      {/* Estimated Procurement Timeline */}
                      <div className="p-3 bg-slate-100/70 border border-slate-200 rounded-lg space-y-3">
                        <h5 className="text-[10px] font-extrabold text-slate-600 uppercase tracking-widest">Estimated Procurement Timeline (For Delay Analytics)</h5>
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                          <div>
                            <label className="block text-[9px] font-bold text-slate-500 uppercase mb-1">Planned Tender Date</label>
                            <input
                              type="date"
                              value={plannedTenderDateInput}
                              onChange={e => setPlannedTenderDateInput(e.target.value)}
                              className="w-full border border-slate-300 rounded px-2 py-1 focus:outline-none bg-white text-[11px]"
                            />
                          </div>
                          <div>
                            <label className="block text-[9px] font-bold text-slate-500 uppercase mb-1">Planned Award Date</label>
                            <input
                              type="date"
                              value={plannedAwardDateInput}
                              onChange={e => setPlannedAwardDateInput(e.target.value)}
                              className="w-full border border-slate-300 rounded px-2 py-1 focus:outline-none bg-white text-[11px]"
                            />
                          </div>
                          <div>
                            <label className="block text-[9px] font-bold text-slate-500 uppercase mb-1">Planned Contract Signing</label>
                            <input
                              type="date"
                              value={plannedContractSigningInput}
                              onChange={e => setPlannedContractSigningInput(e.target.value)}
                              className="w-full border border-slate-300 rounded px-2 py-1 focus:outline-none bg-white text-[11px]"
                            />
                          </div>
                        </div>
                      </div>

                      <div className="pt-3 border-t border-slate-200 flex gap-2 justify-end">
                        <button
                          type="button"
                          onClick={() => setIsEditingDetails(false)}
                          className="px-3.5 py-1.5 border border-slate-250 bg-white text-slate-600 hover:bg-slate-50 rounded text-[11px] font-bold cursor-pointer"
                        >
                          Cancel
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            // Validations
                            if (!reviewType) {
                              triggerToast("Error: Review Type is a mandatory selection field.");
                              return;
                            }
                            if (!competitionTypeInput) {
                              triggerToast("Error: Competition Type is a mandatory selection field.");
                              return;
                            }
                            if (!marketCoverageInput) {
                              triggerToast("Error: Market Coverage is a mandatory selection field.");
                              return;
                            }
                            if (!categoryOfProcurement) {
                              triggerToast("Error: Category of Procurement is a mandatory selection field.");
                              return;
                            }
                            if (!procurementMethod) {
                              triggerToast("Error: Procurement Method is a mandatory selection field.");
                              return;
                            }
                            if (!procurementProcess) {
                              triggerToast("Error: Procurement Process (qualification) is a mandatory selection field.");
                              return;
                            }
                            if (!biddingProcessType) {
                              triggerToast("Error: Bidding Process Type is a mandatory selection field.");
                              return;
                            }
                            if (!contractType) {
                              triggerToast("Error: Contract Type is a mandatory selection field.");
                              return;
                            }

                            if (stepChecked) {
                              if (!stepRefNumber.trim()) {
                                triggerToast("Error: Please specify the STEP Reference Number.");
                                return;
                              }
                              // Verify uniqueness across all elements
                              const isDup = procurements.some(p => p.id !== detailedProcurement.id && p.procurementThroughStep && p.stepRefNumber?.toLowerCase() === stepRefNumber.trim().toLowerCase());
                              if (isDup) {
                                triggerToast("Validation error: STEP Reference Number is already assigned to another package. Must be unique.");
                                return;
                              }
                            }

                            const combinedMarketApproach = `${competitionTypeInput} ${marketCoverageInput}`;

                            const updated = procurements.map(p => {
                              if (p.id === detailedProcurement.id) {
                                return {
                                  ...p,
                                  procurementThroughStep: stepChecked,
                                  stepRefNumber: stepChecked ? stepRefNumber.trim() : "",
                                  reviewType: reviewType as any,
                                  marketApproach: combinedMarketApproach,
                                  competitionType: competitionTypeInput,
                                  marketCoverage: marketCoverageInput,
                                  vendorOrigin: vendorOriginInput,
                                  categoryOfProcurement: categoryOfProcurement as any,
                                  procurementMethod,
                                  procurementProcess,
                                  biddingProcessType,
                                  contractType,
                                  bidValidityPeriod: bidValidityInput ? parseInt(bidValidityInput) : undefined,
                                  plannedTenderDate: plannedTenderDateInput || undefined,
                                  plannedAwardDate: plannedAwardDateInput || undefined,
                                  plannedContractSigningDate: plannedContractSigningInput || undefined
                                };
                              }
                              return p;
                            });
                            handleSaveStore(updated);
                            setIsEditingDetails(false);
                            triggerToast("Section 2: Procurement Details recorded successfully!");
                          }}
                          className="px-3.5 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded text-[11px] font-black cursor-pointer"
                        >
                          Save Procurement Details
                        </button>
                      </div>

                    </div>
                  ) : (
                    // SECTION 2: READ ONLY
                    <div className="space-y-4 font-sans">
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div>
                          <span className="block text-[10px] text-slate-455 font-bold uppercase tracking-wider">Procurement through STEP</span>
                          <div className="text-xs font-semibold text-slate-800 mt-0.5">
                            {detailedProcurement.procurementThroughStep ? (
                              <span className="text-emerald-700 font-bold">✓ Yes</span>
                            ) : (
                              <span className="text-slate-400">✗ No</span>
                            )}
                          </div>
                        </div>

                        {detailedProcurement.procurementThroughStep && (
                          <div>
                            <span className="block text-[10px] text-slate-455 font-bold uppercase tracking-wider font-sans">STEP Reference Number</span>
                            <div className="text-xs font-mono font-black text-emerald-800 mt-0.5 bg-emerald-50 border border-emerald-200/50 px-2.5 py-1 rounded-md inline-block">{detailedProcurement.stepRefNumber || "Not Provided"}</div>
                          </div>
                        )}

                        <div>
                          <span className="block text-[10px] text-slate-455 font-bold uppercase tracking-wider">Review Type</span>
                          <div className="text-xs font-mono font-semibold text-slate-850 mt-0.5">{detailedProcurement.reviewType || "Not Specified (Click edit to setup)"}</div>
                        </div>

                        <div>
                          <span className="block text-[10px] text-slate-455 font-bold uppercase tracking-wider">Market Approach</span>
                          <div className="text-xs font-semibold text-slate-800 mt-0.5 bg-slate-100 border border-slate-200/60 px-2 py-0.5 rounded-md inline-block">{detailedProcurement.marketApproach || "Not Specified"}</div>
                        </div>

                        <div>
                          <span className="block text-[10px] text-slate-455 font-bold uppercase tracking-wider">Category of Procurement</span>
                          <div className="text-xs font-semibold text-slate-800 mt-0.5">{detailedProcurement.categoryOfProcurement || "Not Selected"}</div>
                        </div>

                        <div>
                          <span className="block text-[10px] text-slate-455 font-bold uppercase tracking-wider">Procurement Method</span>
                          <div className="text-xs font-mono text-indigo-700 font-black mt-0.5">{detailedProcurement.procurementMethod || "Not Selected"}</div>
                        </div>

                        <div>
                          <span className="block text-[10px] text-slate-455 font-bold uppercase tracking-wider">Procurement Process</span>
                          <div className="text-xs font-semibold text-slate-800 mt-0.5">{detailedProcurement.procurementProcess || "Not Selected"}</div>
                        </div>

                        <div>
                          <span className="block text-[10px] text-slate-455 font-bold uppercase tracking-wider">Bidding Process Type</span>
                          <div className="text-xs font-semibold text-slate-800 mt-0.5">{detailedProcurement.biddingProcessType || "Single Stage – One Envelope"}</div>
                        </div>

                         <div>
                           <span className="block text-[10px] text-slate-455 font-bold uppercase tracking-wider">Contract Type</span>
                           <div className="text-xs font-mono font-bold text-slate-800 mt-0.5">{detailedProcurement.contractType || "Not Selected"}</div>
                         </div>

                         <div>
                           <span className="block text-[10px] text-slate-455 font-bold uppercase tracking-wider">Bid Validity Period</span>
                           <div className="text-xs font-semibold text-slate-800 mt-0.5">
                             {detailedProcurement.bidValidityPeriod ? (
                               <span>{detailedProcurement.bidValidityPeriod} Days</span>
                             ) : (
                               <span className="text-slate-400">Not Specified</span>
                             )}
                           </div>
                         </div>
                       </div>

                       {/* Timeline Display */}
                       {(detailedProcurement.plannedTenderDate || detailedProcurement.plannedAwardDate || detailedProcurement.plannedContractSigningDate) && (
                         <div className="p-3 bg-slate-100/50 border border-slate-200/60 rounded-lg space-y-2">
                           <span className="block text-[9px] uppercase font-extrabold tracking-widest text-slate-500 font-mono">Estimated Procurement Timeline</span>
                           <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                             <div>
                               <span className="block text-[9px] text-slate-455 font-bold">Planned Tender Date</span>
                               <span className="text-xs font-mono font-semibold text-slate-850 mt-0.5">{detailedProcurement.plannedTenderDate || "Not Set"}</span>
                             </div>
                             <div>
                               <span className="block text-[9px] text-slate-455 font-bold">Planned Award Date</span>
                               <span className="text-xs font-mono font-semibold text-slate-850 mt-0.5">{detailedProcurement.plannedAwardDate || "Not Set"}</span>
                             </div>
                             <div>
                               <span className="block text-[9px] text-slate-455 font-bold">Planned Contract Signing</span>
                               <span className="text-xs font-mono font-semibold text-slate-850 mt-0.5">{detailedProcurement.plannedContractSigningDate || "Not Set"}</span>
                             </div>
                           </div>
                         </div>
                       )}

                      {/* UX Guidance Callout */}
                      <div className="p-3 bg-indigo-50/50 border border-indigo-100 rounded-lg flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 shadow-3xs">
                        <div className="space-y-0.5">
                          <span className="block text-[9px] uppercase font-bold tracking-widest text-indigo-700 font-mono">Next Integrated Workflow</span>
                          <span className="block text-[11px] text-slate-700 font-medium font-sans">Procurement configuration complete. Please proceed to Tender Details.</span>
                        </div>
                        <button 
                          onClick={() => {
                            const section3 = document.getElementById("section-3-tender-heading");
                            if (section3) {
                              section3.scrollIntoView({ behavior: "smooth" });
                            } else {
                              triggerToast("Proceed to Section 3: Tender Details below!");
                            }
                          }}
                          className="self-start sm:self-center px-3 py-1 bg-indigo-600 hover:bg-indigo-700 font-sans font-bold tracking-wide text-white text-[10px] rounded uppercase flex items-center gap-1 transition-all cursor-pointer shadow-3xs"
                        >
                          Go to Tender details ➔
                        </button>
                      </div>
                    </div>
                  )}
                </div>

                {/* SECTION 3: TENDER DETAILS */}
                <div className="bg-white rounded-xl border border-slate-200 shadow-3xs p-5 space-y-4">
                  <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                    <div className="flex items-center gap-2">
                      <FileText className="w-4 h-4 text-sky-600" />
                      <h4 className="font-bold text-slate-900 uppercase tracking-wider text-[11px]">Section 3: Tender Details</h4>
                    </div>
                    {!isEditingTender && !detailedProcurement.cancellationType && (
                      <button
                        onClick={() => {
                          setTenderPublishedInput(!!detailedProcurement.tenderPublished);
                          setTenderPublishDateInput(detailedProcurement.tenderPublishDate || "");
                          setPreBidDateInput(detailedProcurement.preBidDate || "");
                          setTenderOpeningDateInput(detailedProcurement.tenderOpeningDate || "");
                          setBidValidityEndDateInput(detailedProcurement.bidValidityEndDate || "");
                          setIsEditingTender(true);
                        }}
                        className="px-3 py-1.5 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-sky-800 text-[11px] font-black tracking-wide flex items-center gap-1.5 cursor-pointer transition-all animate-fade-in"
                      >
                        <Edit2 className="w-3 h-3 text-sky-700" />
                        Edit Tender Details
                      </button>
                    )}
                  </div>

                  {isEditingTender ? (
                    // EDIT MODE
                    <div className="space-y-4">
                      <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg">
                        <label className="flex items-center gap-2 cursor-pointer font-bold select-none text-xs text-slate-800">
                          <input
                            type="checkbox"
                            checked={tenderPublishedInput}
                            onChange={e => setTenderPublishedInput(e.target.checked)}
                            className="w-4 h-4 text-sky-600 border-slate-350 rounded focus:ring-sky-500"
                          />
                          <span>Tender Published</span>
                        </label>
                      </div>

                      {tenderPublishedInput && (
                        <div className="space-y-3.5 pt-2 animate-in fade-in duration-150">
                          <div>
                            <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1 font-mono tracking-tight">Date of Tender Publish <span className="text-red-500">*</span></label>
                            <input
                              type="date"
                              value={tenderPublishDateInput}
                              onChange={e => setTenderPublishDateInput(e.target.value)}
                              className="w-full border border-slate-350 rounded px-2.5 py-1.5 focus:outline-none focus:ring-1 focus:ring-sky-500 text-xs"
                              required
                            />
                          </div>

                          <div>
                            <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1 font-mono tracking-tight">Pre-bid Date (Optional)</label>
                            <input
                              type="date"
                              value={preBidDateInput}
                              onChange={e => setPreBidDateInput(e.target.value)}
                              className="w-full border border-slate-350 rounded px-2.5 py-1.5 focus:outline-none focus:ring-1 focus:ring-sky-500 text-xs"
                            />
                          </div>

                          <div>
                            <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1 font-mono tracking-tight">Date of Tender Opening <span className="text-red-500">*</span></label>
                            <input
                              type="date"
                              value={tenderOpeningDateInput}
                              onChange={e => setTenderOpeningDateInput(e.target.value)}
                              className="w-full border border-slate-350 rounded px-2.5 py-1.5 focus:outline-none focus:ring-1 focus:ring-sky-500 text-xs"
                              required
                            />
                            <p className="text-[9px] text-slate-400 mt-1">Validation: Must be greater than Tender Publish Date.</p>
                          </div>

                          <div>
                            <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1 font-mono tracking-tight">
                              Bid Validity End Date{" "}
                              {(detailedProcurement.procurementMethod === "RFQ" || 
                                detailedProcurement.procurementMethod === "RFB" || 
                                detailedProcurement.categoryOfProcurement === "Goods" || 
                                detailedProcurement.categoryOfProcurement === "Works" || 
                                detailedProcurement.categoryOfProcurement === "Non-Consultant Service") && (
                                <span className="text-red-500">*</span>
                              )}
                            </label>
                            <input
                              type="date"
                              value={bidValidityEndDateInput}
                              onChange={e => setBidValidityEndDateInput(e.target.value)}
                              className="w-full border border-slate-350 rounded px-2.5 py-1.5 focus:outline-none focus:ring-1 focus:ring-sky-500 text-xs text-slate-800 font-semibold"
                            />
                            <p className="text-[9px] text-slate-400 mt-1">
                              {(detailedProcurement.procurementMethod === "RFQ" || 
                                detailedProcurement.procurementMethod === "RFB" || 
                                detailedProcurement.categoryOfProcurement === "Goods" || 
                                detailedProcurement.categoryOfProcurement === "Works" || 
                                detailedProcurement.categoryOfProcurement === "Non-Consultant Service") 
                                ? "⚠️ Mandatory for RFQ, RFB, Goods, Works, or Non-Consultant Service. Must be later than opening date."
                                : "Optional for Consultancy service categories."}
                            </p>
                          </div>
                        </div>
                      )}

                      <div className="pt-3 border-t border-slate-100 flex gap-2 justify-end">
                        <button
                          type="button"
                          onClick={() => setIsEditingTender(false)}
                          className="px-3.5 py-1.5 border border-slate-250 bg-white text-slate-600 hover:bg-slate-50 rounded text-[11px] font-bold cursor-pointer"
                        >
                          Cancel
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            if (tenderPublishedInput) {
                              if (!tenderPublishDateInput) {
                                triggerToast("Error: Date of Tender Publish is required.");
                                return;
                              }
                              if (!tenderOpeningDateInput) {
                                triggerToast("Error: Date of Tender Opening is required.");
                                return;
                              }
                              if (new Date(tenderOpeningDateInput) <= new Date(tenderPublishDateInput)) {
                                triggerToast("Error: Date of Tender Opening must be greater than Tender Publish Date.");
                                return;
                              }

                              const isBidValidityMandatory = 
                                detailedProcurement.procurementMethod === "RFQ" || 
                                detailedProcurement.procurementMethod === "RFB" || 
                                detailedProcurement.categoryOfProcurement === "Goods" || 
                                detailedProcurement.categoryOfProcurement === "Works" || 
                                detailedProcurement.categoryOfProcurement === "Non-Consultant Service";

                              if (isBidValidityMandatory && !bidValidityEndDateInput) {
                                triggerToast(`Error: Bid Validity End Date is mandatory for ${detailedProcurement.procurementMethod || detailedProcurement.categoryOfProcurement || 'this procurement type'}.`);
                                return;
                              }

                              if (bidValidityEndDateInput && new Date(bidValidityEndDateInput) <= new Date(tenderOpeningDateInput)) {
                                triggerToast("Error: Bid Validity End Date must be later than Tender Opening Date.");
                                return;
                              }
                            }

                            const updated = procurements.map(p => {
                              if (p.id === detailedProcurement.id) {
                                let calculatedStatus = p.status;
                                if (tenderPublishedInput && tenderOpeningDateInput && p.status === "Not Tendered") {
                                  calculatedStatus = "Under Evaluation (Technical)";
                                }
                                return {
                                  ...p,
                                  tenderPublished: tenderPublishedInput,
                                  tenderPublishDate: tenderPublishedInput ? tenderPublishDateInput : "",
                                  preBidDate: tenderPublishedInput ? preBidDateInput : "",
                                  tenderOpeningDate: tenderPublishedInput ? tenderOpeningDateInput : "",
                                  bidValidityEndDate: tenderPublishedInput ? bidValidityEndDateInput : "",
                                  status: calculatedStatus as any
                                };
                              }
                              return p;
                            });

                            handleSaveStore(updated);
                            setIsEditingTender(false);
                            triggerToast("Section 3: Tender Details updated successfully!");
                          }}
                          className="px-3.5 py-1.5 bg-sky-600 hover:bg-sky-700 text-white rounded text-[11px] font-black cursor-pointer"
                        >
                          Save Tender Details
                        </button>
                      </div>
                    </div>
                  ) : (
                    // READ ONLY MODE
                    <div>
                      {!detailedProcurement.tenderPublished ? (
                        <div className="text-slate-400 italic text-[11px] py-1">Tender Published checkbox is currently not selected. No details recorded.</div>
                      ) : (
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 animate-in fade-in">
                          <div>
                            <span className="block text-[10px] text-slate-400 font-bold uppercase tracking-wider">Date of Tender Publish</span>
                            <div className="text-xs font-semibold text-slate-800 mt-0.5">{detailedProcurement.tenderPublishDate || "N/A"}</div>
                          </div>
                          <div>
                            <span className="block text-[10px] text-slate-400 font-bold uppercase tracking-wider">Pre-bid Date</span>
                            <div className="text-xs font-semibold text-slate-800 mt-0.5">{detailedProcurement.preBidDate || "None"}</div>
                          </div>
                          <div>
                            <span className="block text-[10px] text-slate-400 font-bold uppercase tracking-wider">Date of Tender Opening</span>
                            <div className="text-xs font-mono font-bold text-sky-700 mt-0.5">{detailedProcurement.tenderOpeningDate || "N/A"}</div>
                          </div>
                          <div>
                            <span className="block text-[10px] text-slate-400 font-bold uppercase tracking-wider">Bid Validity End Date</span>
                            {detailedProcurement.bidValidityEndDate ? (
                              <div className="flex items-center gap-1.5 mt-0.5">
                                <span className="text-xs font-mono font-black text-rose-800 bg-rose-50 border border-rose-200 px-2 py-0.5 rounded">
                                  {detailedProcurement.bidValidityEndDate}
                                </span>
                              </div>
                            ) : (
                              <div className="text-xs text-slate-400 italic mt-0.5">Not recorded / Not applicable</div>
                            )}
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </div>

                {/* SECTION 4: CORRIGENDUM DETAILS */}
                <div className="bg-white rounded-xl border border-slate-200 shadow-3xs p-5 space-y-4">
                  <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                    <div className="flex items-center gap-2">
                      <AlertCircle className="w-4 h-4 text-amber-600" />
                      <h4 className="font-bold text-slate-900 uppercase tracking-wider text-[11px]">Section 4: Corrigendum Details</h4>
                    </div>
                    {!isEditingCorrigendum && !detailedProcurement.cancellationType && (
                      <button
                        onClick={() => {
                          setCorrigendumIssuedInput(!!detailedProcurement.corrigendumIssued);
                          setCorrigendaList(detailedProcurement.corrigenda || []);
                          setCorrigendumTypeInput("");
                          setExtendedTenderOpeningInput("");
                          setCorrigendumRemarksInput("");
                          setCorrigendumDetailsTextInput("");
                          setCorrigendumIssueDateInput("");
                          setEditingCorrigendumId(null);
                          setIsEditingCorrigendum(true);
                        }}
                        className="px-3 py-1.5 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-amber-805 text-[11px] font-black tracking-wide flex items-center gap-1.5 cursor-pointer transition-all animate-fade-in"
                      >
                        <Edit2 className="w-3 h-3 text-amber-555" />
                        Edit Corrigenda
                      </button>
                    )}
                  </div>

                  {isEditingCorrigendum ? (
                    // EDIT MODE
                    <div className="space-y-4 font-sans">
                      <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg">
                        <label className="flex items-center gap-2 cursor-pointer font-bold select-none text-xs text-slate-805">
                          <input
                            type="checkbox"
                            checked={corrigendumIssuedInput}
                            onChange={e => {
                              setCorrigendumIssuedInput(e.target.checked);
                              if (!e.target.checked) {
                                setCorrigendaList([]);
                              }
                            }}
                            className="w-4 h-4 text-amber-600 border-slate-350 rounded focus:ring-amber-500"
                          />
                          <span>Corrigendum Issued</span>
                        </label>
                      </div>

                      {corrigendumIssuedInput && (
                        <div className="space-y-4 animate-in fade-in duration-150">
                          
                          {/* List of Corrigenda already added */}
                          <div>
                            <span className="block text-[10px] uppercase font-bold text-slate-450 tracking-wider mb-2">Recorded Corrigenda ({corrigendaList.length})</span>
                            {corrigendaList.length === 0 ? (
                              <div className="p-3.5 bg-amber-50/20 border border-dashed border-amber-200 rounded text-center text-slate-400 text-xs italic">
                                No corrigenda added yet. Use the form below to add corrigenda.
                              </div>
                            ) : (
                              <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
                                {corrigendaList.map((corr, idx) => (
                                  <div key={corr.id} className="p-3 bg-slate-50 border border-slate-200 rounded-lg flex items-start justify-between gap-3 text-xs">
                                    <div className="space-y-1">
                                      <div className="flex items-center gap-2">
                                        <span className="font-bold text-slate-900">#{idx + 1} {corr.type}</span>
                                        <span className="text-[10px] px-1.5 py-0.2 bg-amber-100 text-amber-800 rounded font-semibold font-mono">Issued: {corr.date || "N/A"}</span>
                                        {corr.extendedTenderOpeningDate && (
                                          <span className="text-[10px] px-1.5 py-0.2 bg-rose-50 text-rose-800 border border-rose-200 rounded font-mono font-bold">New Open: {corr.extendedTenderOpeningDate}</span>
                                        )}
                                      </div>
                                      <p className="text-slate-600 leading-snug whitespace-pre-line text-[11px]">{corr.description || "No description provided."}</p>
                                    </div>
                                    <div className="flex gap-1.5 shrink-0">
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setEditingCorrigendumId(corr.id);
                                          setCorrigendumTypeInput(corr.type);
                                          setExtendedTenderOpeningInput(corr.extendedTenderOpeningDate || "");
                                          setCorrigendumRemarksInput(corr.type === "Date Corrigendum" ? corr.description || "" : "");
                                          setCorrigendumDetailsTextInput(corr.type === "Other Corrigendum" ? corr.description || "" : "");
                                          setCorrigendumIssueDateInput(corr.date || "");
                                        }}
                                        className="p-1 text-slate-500 hover:text-blue-600 rounded hover:bg-slate-200"
                                        title="Edit this corrigendum"
                                      >
                                        <Edit2 className="w-3.5 h-3.5" />
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setCorrigendaList(prev => prev.filter(c => c.id !== corr.id));
                                          triggerToast("Deleted from list.");
                                        }}
                                        className="p-1 text-slate-500 hover:text-red-600 rounded hover:bg-slate-200"
                                        title="Delete"
                                      >
                                        <Trash className="w-3.5 h-3.5" />
                                      </button>
                                    </div>
                                  </div>
                                ))}
                              </div>
                            )}
                          </div>

                          {/* Inline Corrigendum Editor Form */}
                          <div className="p-4 bg-amber-50/20 border border-amber-200 rounded-lg space-y-3">
                            <h5 className="text-[10px] font-extrabold text-amber-800 uppercase tracking-widest flex items-center gap-1.5">
                              <span>➕ {editingCorrigendumId ? "Edit Corrigendum Entry" : "Add New Corrigendum"}</span>
                            </h5>

                            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                              <div>
                                <label className="block text-[10px] font-bold text-slate-550 uppercase mb-1">Corrigendum Type <span className="text-red-500">*</span></label>
                                <select
                                  value={corrigendumTypeInput}
                                  onChange={e => setCorrigendumTypeInput(e.target.value as any)}
                                  className="w-full border border-slate-350 bg-white rounded px-2.5 py-1.5 focus:outline-none text-xs text-slate-800 font-semibold"
                                >
                                  <option value="">-- Choose Type --</option>
                                  <option value="Date Corrigendum">Date Corrigendum (Extends opening date)</option>
                                  <option value="Other Corrigendum">Other Corrigendum (Clarification / T&C)</option>
                                </select>
                              </div>

                              <div>
                                <label className="block text-[10px] font-bold text-slate-550 uppercase mb-1">Issue Date <span className="text-red-500">*</span></label>
                                <input
                                  type="date"
                                  value={corrigendumIssueDateInput}
                                  onChange={e => setCorrigendumIssueDateInput(e.target.value)}
                                  className="w-full border border-slate-350 rounded px-2.5 py-1.5 focus:outline-none bg-white text-xs"
                                />
                              </div>
                            </div>

                            {corrigendumTypeInput === "Date Corrigendum" && (
                              <div className="grid grid-cols-1 gap-3 animate-in fade-in duration-150">
                                <div>
                                  <label className="block text-[10px] font-bold text-slate-550 uppercase mb-1">Extended Tender Opening Date <span className="text-red-500">*</span></label>
                                  <input
                                    type="date"
                                    value={extendedTenderOpeningInput}
                                    onChange={e => setExtendedTenderOpeningInput(e.target.value)}
                                    className="w-full border border-slate-350 rounded px-2.5 py-1.5 focus:outline-none bg-white text-xs"
                                  />
                                  <p className="text-[9px] text-slate-500 mt-1">Validation: Date must be greater than original Tender Opening Date ({detailedProcurement.tenderOpeningDate || "not set"}).</p>
                                </div>
                                <div>
                                  <label className="block text-[10px] font-bold text-slate-550 uppercase mb-1">Extended Description / Remarks</label>
                                  <textarea
                                    value={corrigendumRemarksInput}
                                    onChange={e => setCorrigendumRemarksInput(e.target.value)}
                                    placeholder="Brief explanation for the date extension corrigendum..."
                                    className="w-full border border-slate-350 rounded px-2.5 py-1.5 focus:outline-none bg-white text-xs h-16 resize-none"
                                  />
                                </div>
                              </div>
                            )}

                            {corrigendumTypeInput === "Other Corrigendum" && (
                              <div className="animate-in fade-in duration-150">
                                <label className="block text-[10px] font-bold text-slate-550 uppercase mb-1">Description / Modified Details <span className="text-red-500">*</span></label>
                                <textarea
                                  value={corrigendumDetailsTextInput}
                                  onChange={e => setCorrigendumDetailsTextInput(e.target.value)}
                                  placeholder="Specify the terms, clauses, or parameters corrected..."
                                  className="w-[100%] border border-slate-350 rounded px-2.5 py-1.5 focus:outline-none bg-white text-xs h-20 resize-none font-sans"
                                />
                              </div>
                            )}

                            {corrigendumTypeInput && (
                              <div className="flex gap-2 justify-end pt-1">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setCorrigendumTypeInput("");
                                    setExtendedTenderOpeningInput("");
                                    setCorrigendumRemarksInput("");
                                    setCorrigendumDetailsTextInput("");
                                    setCorrigendumIssueDateInput("");
                                    setEditingCorrigendumId(null);
                                  }}
                                  className="px-3 py-1 bg-white hover:bg-slate-100 border border-slate-200 rounded text-[10px] font-bold text-slate-600"
                                >
                                  Discard Entry
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    if (!corrigendumTypeInput) {
                                      triggerToast("Error: Select a corrigendum type.");
                                      return;
                                    }
                                    if (!corrigendumIssueDateInput) {
                                      triggerToast("Error: Corrigendum issue date is required.");
                                      return;
                                    }

                                    if (corrigendumTypeInput === "Date Corrigendum") {
                                      if (!extendedTenderOpeningInput) {
                                        triggerToast("Error: Extended tender opening date is required.");
                                        return;
                                      }
                                      
                                      const originalOpenDate = detailedProcurement.tenderOpeningDate;
                                      if (originalOpenDate) {
                                        if (new Date(extendedTenderOpeningInput) <= new Date(originalOpenDate)) {
                                          triggerToast(`Validation Error: Extended tender opening date must be greater than original date (${originalOpenDate}).`);
                                          return;
                                        }
                                      }

                                      // Compare against previously extended dates
                                      for (const other of corrigendaList) {
                                        if (other.id !== editingCorrigendumId && other.type === "Date Corrigendum" && other.extendedTenderOpeningDate) {
                                          if (new Date(extendedTenderOpeningInput) <= new Date(other.extendedTenderOpeningDate)) {
                                            triggerToast(`Validation Error: Extended date must be greater than another corrigendum's pre-extended date (${other.extendedTenderOpeningDate}).`);
                                            return;
                                          }
                                        }
                                      }
                                    } else {
                                      if (!corrigendumDetailsTextInput.trim()) {
                                        triggerToast("Error: Description details are mandatory for other corrigendum.");
                                        return;
                                      }
                                    }

                                    // Save
                                    if (editingCorrigendumId) {
                                      setCorrigendaList(prev => prev.map(c => c.id === editingCorrigendumId ? {
                                        id: c.id,
                                        type: corrigendumTypeInput as any,
                                        extendedTenderOpeningDate: corrigendumTypeInput === "Date Corrigendum" ? extendedTenderOpeningInput : undefined,
                                        description: corrigendumTypeInput === "Date Corrigendum" ? corrigendumRemarksInput.trim() : corrigendumDetailsTextInput.trim(),
                                        date: corrigendumIssueDateInput
                                      } : c));
                                      triggerToast("Corrigendum updated successfully inside list!");
                                    } else {
                                      const newCObj = {
                                        id: "corr_" + Date.now() + "_" + Math.floor(Math.random() * 1000),
                                        type: corrigendumTypeInput as any,
                                        extendedTenderOpeningDate: corrigendumTypeInput === "Date Corrigendum" ? extendedTenderOpeningInput : undefined,
                                        description: corrigendumTypeInput === "Date Corrigendum" ? corrigendumRemarksInput.trim() : corrigendumDetailsTextInput.trim(),
                                        date: corrigendumIssueDateInput
                                      };
                                      setCorrigendaList(prev => [...prev, newCObj]);
                                      triggerToast("Corrigendum appended successfully to list!");
                                    }

                                    // Reset buffer
                                    setCorrigendumTypeInput("");
                                    setExtendedTenderOpeningInput("");
                                    setCorrigendumRemarksInput("");
                                    setCorrigendumDetailsTextInput("");
                                    setCorrigendumIssueDateInput("");
                                    setEditingCorrigendumId(null);
                                  }}
                                  className="px-3.5 py-1 bg-amber-600 hover:bg-amber-700 text-white rounded text-[10px] font-black cursor-pointer"
                                >
                                  {editingCorrigendumId ? "Update Corrigendum Entry" : "Save and Append Entry"}
                                </button>
                              </div>
                            )}
                          </div>
                        </div>
                      )}

                      <div className="pt-3 border-t border-slate-100 flex gap-2 justify-end">
                        <button
                          type="button"
                          onClick={() => setIsEditingCorrigendum(false)}
                          className="px-3.5 py-1.5 border border-slate-250 bg-white text-slate-600 hover:bg-slate-50 rounded text-[11px] font-bold cursor-pointer"
                        >
                          Cancel
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            // Find latest extended tender opening date to dynamically update
                            let latestExtendedOriginalDate = "";
                            if (corrigendumIssuedInput && corrigendaList.length > 0) {
                              const dateCorrs = corrigendaList.filter(c => c.type === "Date Corrigendum" && c.extendedTenderOpeningDate);
                              if (dateCorrs.length > 0) {
                                // sort descending
                                dateCorrs.sort((a, b) => new Date(b.extendedTenderOpeningDate!).getTime() - new Date(a.extendedTenderOpeningDate!).getTime());
                                latestExtendedOriginalDate = dateCorrs[0].extendedTenderOpeningDate || "";
                              }
                            }

                            const updated = procurements.map(p => {
                              if (p.id === detailedProcurement.id) {
                                return {
                                  ...p,
                                  corrigendumIssued: corrigendumIssuedInput,
                                  // Keep single fields for compatibility
                                  corrigendumType: corrigendumIssuedInput && corrigendaList.length > 0 ? corrigendaList[0].type : "",
                                  extendedTenderOpeningDate: latestExtendedOriginalDate,
                                  corrigenda: corrigendaList
                                };
                              }
                              return p;
                            });

                            handleSaveStore(updated);
                            setIsEditingCorrigendum(false);
                            triggerToast("Section 4: Corrigenda details and timelines updated successfully!");
                          }}
                          className="px-3.5 py-1.5 bg-amber-600 hover:bg-amber-700 text-white rounded text-[11px] font-black cursor-pointer"
                        >
                          Save Corrigendum Details
                        </button>
                      </div>
                    </div>
                  ) : (
                    // READ ONLY MODE
                    <div className="font-sans text-xs">
                      {!detailedProcurement.corrigendumIssued ? (
                        <div className="text-slate-400 italic text-[11px] py-1">Corrigendum Issued checkbox is currently not selected. No corrigendum recorded.</div>
                      ) : (
                        <div className="space-y-3.5 animate-in fade-in">
                          {/* Chronological list display */}
                          {(!detailedProcurement.corrigenda || detailedProcurement.corrigenda.length === 0) ? (
                            <div className="text-slate-405 italic py-1 bg-amber-50/20 px-3 py-2 border rounded border-amber-100">
                              Corrigendum Issued is designated as true, but no entries are recorded. Click Edit to append.
                            </div>
                          ) : (
                            <div className="space-y-3">
                              <span className="block text-[10px] uppercase font-bold text-slate-500 tracking-wider">Chronological Corrigenda Timeline</span>
                              <div className="border-l-2 border-amber-200 ml-2.5 pl-4 space-y-4">
                                {detailedProcurement.corrigenda.map((corr, idx) => (
                                  <div key={corr.id} className="relative pb-1">
                                    {/* Timeline bullet dot */}
                                    <span className="absolute -left-[23px] top-1 w-3 h-3 rounded-full bg-amber-500 border-2 border-white shadow-2xs"></span>
                                    <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg hover:shadow-2xs transition-all space-y-1">
                                      <div className="flex flex-wrap items-center justify-between gap-2.5">
                                        <div className="flex items-center gap-2">
                                          <span className="font-bold text-slate-900">Corrigendum #{idx + 1}</span>
                                          <span className="px-1.5 py-0.2 bg-amber-100 rounded text-amber-800 text-[10px] font-bold">{corr.type}</span>
                                        </div>
                                        <span className="text-[10px] text-slate-450 font-mono font-bold">Issue Date: {corr.date || "N/A"}</span>
                                      </div>

                                      {corr.extendedTenderOpeningDate && (
                                        <div className="flex items-center gap-1.5 text-xs font-semibold text-rose-700 bg-rose-50 border border-rose-100/60 px-2 py-0.5 rounded w-fit my-1.5 font-mono">
                                          <span>⏰ Extended Tender Opening Date:</span>
                                          <span className="underline font-bold">{corr.extendedTenderOpeningDate}</span>
                                        </div>
                                      )}

                                      <div className="text-slate-650 leading-relaxed pl-1 whitespace-pre-line text-[11px]">{corr.description || "N/A"}</div>
                                    </div>
                                  </div>
                                ))}
                              </div>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  )}
                </div>

                {/* SECTION 5: EVALUATION DETAILS */}
                <EvaluationSection
                  detailedProcurement={detailedProcurement}
                  procurements={procurements}
                  handleSaveStore={handleSaveStore}
                  triggerToast={triggerToast}
                />
                {/* SECTION 6: LETTER OF AWARD (LOA) */}
                {detailedProcurement.financialEvalApprovalDate && (
                  <div className="bg-white rounded-xl border border-slate-200 shadow-3xs p-5 space-y-4 font-sans text-left">
                    <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                      <div className="flex items-center gap-2">
                        <Award className="w-4 h-4 text-amber-500" />
                        <h4 className="font-bold text-slate-900 uppercase tracking-wider text-[11px]">Section 6: Letter of Award (LOA)</h4>
                      </div>
                      {!isEditingLOA && !detailedProcurement.cancellationType && (
                        <button
                          onClick={() => {
                            setLoaNegotiationInput(detailedProcurement.loaNegotiation || "No");
                            setLoaNegotiatedAmountInput(detailedProcurement.loaNegotiatedAmount ? String(detailedProcurement.loaNegotiatedAmount) : "");
                            setLoaNegotiationRemarksInput(detailedProcurement.loaNegotiationRemarks || "");
                            setLoaNumberInput(detailedProcurement.loaNumber || "");
                            setLoaDateInput(detailedProcurement.loaDate || "");
                            setLoaAmountInput(detailedProcurement.loaAmount ? String(detailedProcurement.loaAmount) : "");
                            setIsEditingLOA(true);
                          }}
                          className="px-2.5 py-1 text-[10px] bg-slate-100 border hover:bg-slate-200 rounded font-bold cursor-pointer transition-all"
                        >
                          ✏️ Edit LOA Details
                        </button>
                      )}
                    </div>

                    {isEditingLOA ? (
                      <div className="space-y-4 text-left animate-in fade-in duration-150">
                        {/* Any negotiation */}
                        <div>
                          <label className="block text-[10px] font-bold text-slate-555 uppercase mb-1.5">Any Negotiation?</label>
                          <div className="flex gap-4">
                            <label className="flex items-center gap-1.5 cursor-pointer text-xs font-semibold text-slate-700">
                              <input
                                type="radio"
                                name="loaNegotiation"
                                checked={loaNegotiationInput === "Yes"}
                                onChange={() => {
                                  setLoaNegotiationInput("Yes");
                                  const l1 = getL1TotalAmount(detailedProcurement);
                                  if (!loaNegotiatedAmountInput) {
                                    setLoaNegotiatedAmountInput(String(l1));
                                    setLoaAmountInput(String(l1));
                                  }
                                }}
                                className="text-primary focus:ring-primary h-4 w-4"
                              />
                              <span>Yes</span>
                            </label>
                            <label className="flex items-center gap-1.5 cursor-pointer text-xs font-semibold text-slate-700">
                              <input
                                type="radio"
                                name="loaNegotiation"
                                checked={loaNegotiationInput === "No"}
                                onChange={() => {
                                  setLoaNegotiationInput("No");
                                  setLoaNegotiatedAmountInput("");
                                  setLoaNegotiationRemarksInput("");
                                  const l1 = getL1TotalAmount(detailedProcurement);
                                  setLoaAmountInput(String(l1));
                                }}
                                className="text-primary focus:ring-primary h-4 w-4"
                              />
                              <span>No</span>
                            </label>
                          </div>
                        </div>

                        {loaNegotiationInput === "Yes" && (
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 p-3 bg-slate-50 border rounded-lg animate-in slide-in-from-top-1">
                            <div>
                              <label className="block text-[10px] font-bold text-slate-555 uppercase mb-1">Negotiated Amount (Total with GST) <span className="text-red-500">*</span></label>
                              <input
                                type="text"
                                value={loaNegotiatedAmountInput}
                                onChange={e => {
                                  const val = e.target.value.replace(/[^\d]/g, "");
                                  setLoaNegotiatedAmountInput(val);
                                  setLoaAmountInput(val); // default sync LOA amount
                                }}
                                placeholder="e.g. 49500000"
                                className="w-full border border-slate-350 rounded px-2.5 py-1.5 focus:outline-none font-mono text-xs text-slate-800"
                                required
                              />
                              <p className="text-[9px] text-slate-450 mt-1">
                                Normally less than L1 evaluated total: <strong className="font-mono text-slate-600">{formatINR(getL1TotalAmount(detailedProcurement))}</strong>
                              </p>
                            </div>
                            <div>
                              <label className="block text-[10px] font-bold text-slate-555 uppercase mb-1">Negotiation Remarks</label>
                              <textarea
                                value={loaNegotiationRemarksInput}
                                onChange={e => setLoaNegotiationRemarksInput(e.target.value)}
                                placeholder="e.g. Price reduced after negotiation committee meet."
                                className="w-full border border-slate-350 rounded px-2.5 py-1 text-xs h-16 focus:outline-none"
                              />
                            </div>
                          </div>
                        )}

                        {/* Always visible LOA field inputs */}
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 border-t pt-4">
                          <div>
                            <label className="block text-[10px] font-bold text-slate-555 uppercase mb-1">LOA Number <span className="text-red-500">*</span></label>
                            <input
                              type="text"
                              value={loaNumberInput}
                              onChange={e => setLoaNumberInput(e.target.value)}
                              placeholder="e.g. KERA/LOA/2026/15"
                              className="w-full border border-slate-350 bg-white rounded px-2.5 py-1.5 text-xs text-slate-800 font-bold font-mono"
                              required
                            />
                          </div>

                          <div>
                            <label className="block text-[10px] font-bold text-slate-555 uppercase mb-1">LOA Date <span className="text-red-500">*</span></label>
                            <input
                              type="date"
                              value={loaDateInput}
                              onChange={e => setLoaDateInput(e.target.value)}
                              className="w-full border border-slate-350 bg-white rounded px-2.5 py-1.5 text-xs text-slate-800 focus:outline-none"
                              required
                            />
                            <p className="text-[9px] text-slate-450 mt-1">
                              Validation: Must be greater than Financial Approval Date: <strong className="font-mono">{detailedProcurement.financialEvalApprovalDate}</strong>
                            </p>
                          </div>

                          <div>
                            <label className="block text-[10px] font-bold text-slate-555 uppercase mb-1">LOA Amount (Total Contract Value) <span className="text-red-500">*</span></label>
                            <input
                              type="text"
                              value={loaAmountInput}
                              onChange={e => setLoaAmountInput(e.target.value.replace(/[^\d]/g, ""))}
                              placeholder="e.g. 49500000"
                              className="w-full border border-slate-350 bg-white rounded px-2.5 py-1.5 text-xs font-mono font-black text-rose-800"
                              required
                            />
                            {loaAmountInput && Number(loaAmountInput) !== getL1TotalAmount(detailedProcurement) && (
                              <p className="text-[9px] text-amber-600 font-bold mt-1 animate-pulse">⚠️ Warning: Amount deviates from identified L1!</p>
                            )}
                          </div>
                        </div>

                        {/* LOA buttons */}
                        <div className="pt-3 border-t flex gap-2 justify-end">
                          <button
                            type="button"
                            onClick={() => setIsEditingLOA(false)}
                            className="px-3.5 py-1.5 border border-slate-250 bg-white text-slate-600 hover:bg-slate-50 rounded text-[11px] font-bold cursor-pointer"
                          >
                            Cancel
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              if (!loaNumberInput.trim()) {
                                triggerToast("Validation error: LOA Number is required.");
                                return;
                              }
                              if (!loaDateInput) {
                                triggerToast("Validation error: LOA Date is required.");
                                return;
                              }
                              if (detailedProcurement.financialEvalApprovalDate && new Date(loaDateInput) <= new Date(detailedProcurement.financialEvalApprovalDate)) {
                                triggerToast("Validation error: LOA Date must be later than Financial Evaluation Approval Date.");
                                return;
                              }
                              if (!loaAmountInput) {
                                triggerToast("Validation error: LOA Amount is required.");
                                return;
                              }
                              if (loaNegotiationInput === "Yes") {
                                if (!loaNegotiatedAmountInput) {
                                  triggerToast("Validation error: Negotiated Amount is required for negotiation mode.");
                                  return;
                                }
                              }

                              const updated = procurements.map(p => {
                                if (p.id === detailedProcurement.id) {
                                  return {
                                    ...p,
                                    loaNegotiation: loaNegotiationInput,
                                    loaNegotiatedAmount: loaNegotiationInput === "Yes" ? Number(loaNegotiatedAmountInput) : undefined,
                                    loaNegotiationRemarks: loaNegotiationInput === "Yes" ? loaNegotiationRemarksInput.trim() : undefined,
                                    loaNumber: loaNumberInput.trim(),
                                    loaDate: loaDateInput,
                                    loaAmount: Number(loaAmountInput),
                                    loaSaved: true
                                  };
                                }
                                return p;
                              });

                              handleSaveStore(updated);
                              setIsEditingLOA(false);
                              triggerToast("Section 6: LOA Details saved successfully! Contract status upgraded to Awarded.");
                            }}
                            className="px-3.5 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded text-[11px] font-black cursor-pointer shadow-xs"
                          >
                            Save LOA Details & Award
                          </button>
                        </div>
                      </div>
                    ) : (
                      // Section 6 Read Only View
                      <div className="animate-in fade-in duration-150">
                        {detailedProcurement.loaSaved ? (
                          <div className="space-y-4">
                            <div className="p-4 bg-emerald-50/50 border border-emerald-250 rounded-xl space-y-3">
                              <span className="text-[10px] font-extrabold text-emerald-800 uppercase tracking-widest block">🎉 Letter of Award Dispatched & Finalised</span>
                              
                              <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-slate-700 font-mono text-[11px]">
                                <div>
                                  <span className="text-[9px] text-slate-450 block uppercase font-sans font-bold">LOA Reference Code</span>
                                  <span className="font-extrabold text-slate-900">{detailedProcurement.loaNumber}</span>
                                </div>
                                <div>
                                  <span className="text-[9px] text-slate-450 block uppercase font-sans font-bold">Award Date</span>
                                  <span className="font-bold text-slate-850">{detailedProcurement.loaDate}</span>
                                </div>
                                <div>
                                  <span className="text-[9px] text-slate-450 block uppercase font-sans font-bold">Final Awarded Amount</span>
                                  <span className="font-extrabold text-slate-950 text-xs text-emerald-800">{formatINR(detailedProcurement.loaAmount || 0)}</span>
                                </div>
                              </div>

                              <div className="border-t pt-2 mt-2 grid grid-cols-1 md:grid-cols-2 gap-2 text-[11px] font-sans">
                                <div>
                                  <strong className="text-slate-450 uppercase text-[9px] block">Negotiation Conducted?</strong>
                                  <span className="font-bold">{detailedProcurement.loaNegotiation || "No"}</span>
                                </div>
                                {detailedProcurement.loaNegotiation === "Yes" && (
                                  <>
                                    <div>
                                      <strong className="text-slate-450 uppercase text-[9px] block">Negotiated Amount</strong>
                                      <span className="font-bold font-mono text-emerald-800">{formatINR(detailedProcurement.loaNegotiatedAmount || 0)}</span>
                                    </div>
                                    <div className="md:col-span-2 mt-1">
                                      <strong className="text-slate-450 uppercase text-[9px] block">Negotiation Remarks</strong>
                                      <p className="text-slate-600 bg-slate-100/50 p-2 rounded text-[11px] font-mono leading-relaxed">{detailedProcurement.loaNegotiationRemarks || "No comments entered"}</p>
                                    </div>
                                  </>
                                )}
                              </div>
                            </div>
                          </div>
                        ) : (
                          <div className="text-slate-400 italic text-[11px] py-2 text-center bg-slate-50 border border-dashed rounded-lg">
                            LOA Details not configured yet. Financial evaluation is approved. Click Edit LOA Details to award the contract.
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                )}

                {/* SECTION 7: AUTO CONTRACT CREATION */}
                {detailedProcurement.loaSaved && (
                  <div className="bg-white rounded-xl border border-slate-200 shadow-3xs p-5 space-y-4 font-sans text-left animate-in fade-in">
                    <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                      <div className="flex items-center gap-2">
                        <FileText className="w-4 h-4 text-emerald-600" />
                        <h4 className="font-bold text-slate-900 uppercase tracking-wider text-[11px]">Section 7: Auto Contract Creation</h4>
                        {detailedProcurement.contractCreatedId ? (
                          <span className="bg-emerald-600 text-white text-[8px] font-extrabold uppercase px-2 py-0.5 rounded tracking-widest font-mono">Synced</span>
                        ) : (
                          <span className="bg-amber-150 text-amber-800 text-[8px] font-extrabold uppercase px-2 py-0.5 rounded tracking-widest font-mono">Draft State</span>
                        )}
                      </div>
                    </div>

                    {detailedProcurement.contractCreatedId ? (
                      // READ ONLY MODE (CONTRACT GENERATED!)
                      <div className="p-4 bg-emerald-50/50 border border-emerald-250 rounded-xl space-y-3 animate-in fade-in">
                        <span className="text-[10px] font-extrabold text-emerald-800 uppercase tracking-widest block">✅ Auto-Contract Agreement Generated & Synced</span>
                        
                        <p className="text-slate-600 text-[11px] leading-relaxed font-sans">
                          A fully binding Contract Agreement has been automatically created and synced to the **KERA Contract Monitor Module** under transaction ID <strong className="font-mono text-slate-800">{detailedProcurement.contractCreatedId}</strong>.
                        </p>

                        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 bg-white/70 p-3 rounded-lg border border-emerald-100/60 font-mono text-[11px] text-slate-700">
                          <div>
                            <span className="text-[9px] text-slate-450 block uppercase font-sans font-bold">Contract Ref Number</span>
                            <span className="font-extrabold text-slate-900">{detailedProcurement.contractCreatedId}</span>
                          </div>
                          <div>
                            <span className="text-[9px] text-slate-450 block uppercase font-sans font-bold">Contractor Unit</span>
                            <span className="font-bold text-slate-800 truncate block">{detailedProcurement.contractorName || "Identified Contractor"}</span>
                          </div>
                          <div>
                            <span className="text-[9px] text-slate-450 block uppercase font-sans font-bold">Consolidated Agreement Amount</span>
                            <span className="font-black text-rose-800">{formatINR(detailedProcurement.loaAmount || 0)}</span>
                          </div>
                        </div>

                        <div className="pt-1 flex gap-2">
                          <span className="text-[10px] text-slate-600 bg-slate-200/50 px-2 py-1 rounded font-semibold font-mono">Status: LIVE/ACTIVE</span>
                          <span className="text-[10px] text-slate-600 bg-slate-200/50 px-2 py-1 rounded font-semibold font-mono">Agreement: {detailedProcurement.loaDate || "Today"}</span>
                        </div>
                      </div>
                    ) : (
                      // GENERATION FORM
                      <div className="space-y-4 font-sans">
                        <p className="text-slate-500 text-[11.5px] leading-relaxed">
                          Save legal contract specifications to automatically transition this World Bank MDB package from an award letter into a live project agreement file on the **KERA ERP Contract Tracker**.
                        </p>

                        {!isEditingContractCreate ? (
                          <div className="p-4 bg-slate-50 border border-slate-200 rounded-lg text-center space-y-3">
                            <span className="block text-[11px] text-slate-550 font-medium font-sans">Ready to create legal transaction with prefilled variables from L1 Evaluation and Letter of Award.</span>
                            <button
                              type="button"
                              onClick={() => {
                                // Default pre-fill values from identified L1 bidder
                                let l1Name = "";
                                let l1Address = "";
                                let l1Email = "";
                                let l1Phone = "";

                                if (detailedProcurement.bidders && detailedProcurement.bidders.length > 0) {
                                  const reps = detailedProcurement.bidders.filter(b => b.techStatus !== "Non Responsive" && (b.totalAmount || b.quotedAmount));
                                  if (reps.length > 0) {
                                    reps.sort((a, b) => (a.totalAmount || a.quotedAmount || 0) - (b.totalAmount || b.quotedAmount || 0));
                                    const l1 = reps[0];
                                    l1Name = l1.name;
                                    l1Address = l1.address;
                                    l1Email = l1.email;
                                    l1Phone = l1.phone;
                                  } else {
                                    const first = detailedProcurement.bidders[0];
                                    l1Name = first.name;
                                    l1Address = first.address;
                                    l1Email = first.email;
                                    l1Phone = first.phone;
                                  }
                                }

                                setContractorNameInput(l1Name || "L1 Contractor India Ltd");
                                setContractorAddressInput(l1Address || "Plot 42-B, Industrial Park Sector 5, Cochin, Kerala");
                                setContractorEmailInput(l1Email || "contracts@l1contractor.in");
                                setContractorPhoneInput(l1Phone || "+91-98453-22114");
                                setContractStartDateInput(detailedProcurement.loaDate || new Date().toISOString().split("T")[0]);
                                
                                const sD = new Date(detailedProcurement.loaDate || new Date());
                                sD.setFullYear(sD.getFullYear() + 1);
                                setContractEndDateInput(sD.toISOString().split("T")[0]);
                                
                                setDefectLiabilityInput("12");
                                setBankGuaranteeNumInput(`BG-${Math.floor(Math.random() * 8000) + 1000}`);
                                setBankGuaranteeAmtInput(String(Math.floor((detailedProcurement.loaAmount || 0) * 0.1)));
                                setBankGuaranteeBankInput("SBI Main Branch, Trivandrum");
                                setIsEditingContractCreate(true);
                              }}
                              className="px-4 py-2 bg-slate-900 border border-slate-800 hover:bg-slate-850 text-white font-extrabold rounded-lg text-xs cursor-pointer flex items-center gap-1.5 mx-auto transition-all"
                            >
                              <span>⚙️ Open Legal Draft Form</span>
                            </button>
                          </div>
                        ) : (
                          // FORM SYSTEM
                          <div className="space-y-4 p-4 bg-slate-50 border border-slate-200 rounded-xl animate-in fade-in duration-150 text-left">
                            <h5 className="text-[10px] font-extrabold text-slate-700 uppercase tracking-widest font-mono">Legal Agreement Drafting Panel</h5>
                            
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                              <div>
                                <label className="block text-[10px] font-bold text-slate-555 uppercase mb-1 font-sans">Contractor Corporate Name <span className="text-red-500">*</span></label>
                                <input
                                  type="text"
                                  value={contractorNameInput}
                                  onChange={e => setContractorNameInput(e.target.value)}
                                  className="w-full border border-slate-350 bg-white rounded px-2.5 py-1.5 focus:outline-none text-xs text-slate-800 font-bold font-sans animate-fade-in"
                                  required
                                />
                              </div>
                              <div>
                                <label className="block text-[10px] font-bold text-slate-555 uppercase mb-1 font-sans">Agreement Signed Date <span className="text-red-500">*</span></label>
                                <input
                                  type="date"
                                  value={contractStartDateInput}
                                  onChange={e => setContractStartDateInput(e.target.value)}
                                  className="w-full border border-slate-350 bg-white rounded px-2.5 py-1.5 focus:outline-none text-xs font-sans"
                                  required
                                />
                              </div>

                              <div className="md:col-span-2">
                                <label className="block text-[10px] font-bold text-slate-555 uppercase mb-1 font-sans">Contractor Registered Address</label>
                                <input
                                  type="text"
                                  value={contractorAddressInput}
                                  onChange={e => setContractorAddressInput(e.target.value)}
                                  className="w-full border border-slate-350 bg-white rounded px-2.5 py-1.5 focus:outline-none text-xs font-sans"
                                />
                              </div>

                              <div>
                                <label className="block text-[10px] font-bold text-slate-555 uppercase mb-1 font-sans">Email Coordinates</label>
                                <input
                                  type="email"
                                  value={contractorEmailInput}
                                  onChange={e => setContractorEmailInput(e.target.value)}
                                  className="w-full border border-slate-350 bg-white rounded px-2.5 py-1.5 focus:outline-none text-xs font-mono"
                                />
                              </div>
                              <div>
                                <label className="block text-[10px] font-bold text-slate-555 uppercase mb-1 font-sans">Phone Coordinates</label>
                                <input
                                  type="text"
                                  value={contractorPhoneInput}
                                  onChange={e => setContractorPhoneInput(e.target.value)}
                                  className="w-full border border-slate-350 bg-white rounded px-2.5 py-1.5 focus:outline-none text-xs font-mono"
                                />
                              </div>

                              {/* Timelines */}
                              <div>
                                <label className="block text-[10px] font-bold text-slate-555 uppercase mb-1 font-sans">Contract Commencement Date <span className="text-red-500">*</span></label>
                                <input
                                  type="date"
                                  value={contractStartDateInput}
                                  onChange={e => setContractStartDateInput(e.target.value)}
                                  className="w-full border border-slate-350 bg-white rounded px-2.5 py-1.5 focus:outline-none text-xs font-sans"
                                  required
                                />
                              </div>
                              <div>
                                <label className="block text-[10px] font-bold text-slate-555 uppercase mb-1 font-sans">Completion Date <span className="text-red-500">*</span></label>
                                <input
                                  type="date"
                                  value={contractEndDateInput}
                                  onChange={e => setContractEndDateInput(e.target.value)}
                                  className="w-full border border-slate-350 bg-white rounded px-2.5 py-1.5 focus:outline-none text-xs font-sans"
                                  required
                               />
                              </div>

                              {(detailedProcurement.categoryOfProcurement === "Goods" || detailedProcurement.categoryOfProcurement === "Works") && (
                                <div>
                                  <label className="block text-[10px] font-bold text-slate-555 uppercase mb-1 font-sans">Defect Liability Period (Months)</label>
                                  <input
                                    type="number"
                                    value={defectLiabilityInput}
                                    onChange={e => setDefectLiabilityInput(e.target.value)}
                                    className="w-full border border-slate-350 bg-white rounded px-2.5 py-1.5 focus:outline-none text-xs font-sans"
                                  />
                                </div>
                              )}
                              <div>
                                <label className="block text-[10px] font-bold text-slate-555 uppercase mb-1 font-sans">Consolidated Contract Value (Rupees)</label>
                                <div className="p-2.5 bg-slate-100 border rounded font-mono font-black text-rose-800 text-xs">
                                  {formatINR(detailedProcurement.loaAmount || 0)}
                                </div>
                                <p className="text-[9px] text-slate-450 mt-1 font-sans">Bound to total awarded value recorded under Section 6 Letter of Award.</p>
                              </div>
                            </div>

                            {/* Performance Security Applicable Toggle */}
                            <div className="p-3 bg-white border border-slate-200 rounded-lg space-y-2 font-sans">
                              <label className="block text-[9.5px] font-extrabold uppercase tracking-widest text-slate-500 font-mono">Performance Security Applicable?</label>
                              <div className="flex flex-col sm:flex-row gap-4">
                                <label className="flex items-center gap-1.5 font-bold cursor-pointer text-xs">
                                  <input
                                    type="radio"
                                    name="perfSecurityApplicable"
                                    checked={perfSecurityApplicableInput === true}
                                    onChange={() => setPerfSecurityApplicableInput(true)}
                                    className="text-emerald-600 focus:ring-emerald-500 h-4 w-4"
                                  />
                                  <span>Yes - Performance Security Required</span>
                                </label>
                                <label className="flex items-center gap-1.5 font-bold cursor-pointer text-xs">
                                  <input
                                    type="radio"
                                    name="perfSecurityApplicable"
                                    checked={perfSecurityApplicableInput === false}
                                    onChange={() => {
                                      setPerfSecurityApplicableInput(false);
                                      setBankGuaranteeNumInput("");
                                      setBankGuaranteeAmtInput("");
                                      setBankGuaranteeBankInput("");
                                    }}
                                    className="text-emerald-600 focus:ring-emerald-500 h-4 w-4"
                                  />
                                  <span>No - Security Waived / Exemption Granted</span>
                                </label>
                              </div>
                            </div>

                            {/* Bank Guarantee section */}
                            {perfSecurityApplicableInput && (
                              <div className="p-3 bg-white border border-slate-200 rounded-lg space-y-3 font-sans animate-in slide-in-from-top-1">
                                <span className="block text-[9px] font-extrabold uppercase tracking-widest text-slate-500 font-mono">Performance Security / Bank Guarantee Detail</span>
                                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                                  <div>
                                    <label className="block text-[9px] font-bold text-slate-500 uppercase mb-0.5 font-sans">Guarantee Number</label>
                                    <input
                                      type="text"
                                      value={bankGuaranteeNumInput}
                                      onChange={e => setBankGuaranteeNumInput(e.target.value)}
                                      placeholder="e.g. BG-STATE-9921"
                                      className="w-full border border-slate-250 rounded px-2 py-1 text-xs font-mono bg-white focus:outline-none"
                                    />
                                  </div>
                                  <div>
                                    <label className="block text-[9px] font-bold text-slate-500 uppercase mb-0.5 font-sans">Guarantee Amount (Rupees)</label>
                                    <input
                                      type="text"
                                      value={bankGuaranteeAmtInput}
                                      onChange={e => setBankGuaranteeAmtInput(e.target.value.replace(/[^\d]/g, ""))}
                                      placeholder="e.g. 4500000"
                                      className="w-full border border-slate-250 rounded px-2 py-1 text-xs font-mono bg-white focus:outline-none"
                                    />
                                  </div>
                                  <div>
                                    <label className="block text-[9px] font-bold text-slate-500 uppercase mb-0.5 font-sans">Issuing Bank</label>
                                  <input
                                    type="text"
                                    value={bankGuaranteeBankInput}
                                    onChange={e => setBankGuaranteeBankInput(e.target.value)}
                                    placeholder="e.g. State Bank of India"
                                    className="w-full border border-slate-250 rounded px-2 py-1 text-xs bg-white focus:outline-none font-sans"
                                  />
                                </div>
                              </div>
                            </div>
                            )}

                            <div className="pt-2 flex justify-end gap-2 text-[11px] font-sans">
                              <button
                                type="button"
                                onClick={() => setIsEditingContractCreate(false)}
                                className="px-3.5 py-1.5 border hover:bg-slate-100 bg-white text-slate-600 rounded font-bold cursor-pointer transition-all"
                              >
                                Cancel Draft
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  if (!contractorNameInput.trim()) {
                                    triggerToast("Error: Contractor Name is required.");
                                    return;
                                  }
                                  if (!contractStartDateInput) {
                                    triggerToast("Error: Agreement commencement and signature dates are required.");
                                    return;
                                  }
                                  if (!contractEndDateInput) {
                                    triggerToast("Error: Estimated expiry date is required.");
                                    return;
                                  }

                                  const randIdNum = Math.floor(Math.random() * 80) + 10;
                                  const computedNumber = `KERA/CONT/2026/${randIdNum}`;

                                  const newERPContract = {
                                    id: `cont_${detailedProcurement.id}`,
                                    contractNumber: computedNumber,
                                    procurementId: detailedProcurement.id,
                                    packageName: detailedProcurement.name,
                                    tenderRefNumber: detailedProcurement.refNumber,
                                    component: detailedProcurement.component || "Component 1",
                                    categoryOfProcurement: detailedProcurement.categoryOfProcurement || "Works",
                                    procurementMethod: detailedProcurement.procurementMethod || "Post Qualification",
                                    contractorName: contractorNameInput.trim(),
                                    address: contractorAddressInput.trim(),
                                    email: contractorEmailInput.trim(),
                                    phone: contractorPhoneInput.trim(),
                                    contractValue: detailedProcurement.loaAmount || 0,
                                    gstAmount: Math.floor((detailedProcurement.loaAmount || 0) * 0.18),
                                    totalContractAmount: detailedProcurement.loaAmount || 0,
                                    contractType: detailedProcurement.contractType || "Lump Sum",
                                    agreementDate: contractStartDateInput,
                                    startDate: contractStartDateInput,
                                    endDate: contractEndDateInput,
                                    defectLiabilityPeriodMonths: (detailedProcurement.categoryOfProcurement === "Goods" || detailedProcurement.categoryOfProcurement === "Works") ? (Number(defectLiabilityInput) || 12) : 0,
                                    status: "Active" as const,
                                    guaranteeAvailable: perfSecurityApplicableInput && !!bankGuaranteeNumInput,
                                    guaranteeType: perfSecurityApplicableInput ? ("Bank Guarantee" as const) : ("" as const),
                                    guaranteeNumber: perfSecurityApplicableInput ? bankGuaranteeNumInput.trim() : "",
                                    guaranteeAmount: perfSecurityApplicableInput ? (Number(bankGuaranteeAmtInput) || 0) : 0,
                                    guaranteeValidityDate: perfSecurityApplicableInput ? contractEndDateInput : "",
                                    guaranteeBank: perfSecurityApplicableInput ? bankGuaranteeBankInput.trim() : "",
                                    guaranteeAdditionalDeposit: false,
                                    milestones: [
                                      {
                                        id: `cm_${detailedProcurement.id}_1`,
                                        name: "Inception Report Presentation",
                                        type: "Deliverable" as const,
                                        plannedDate: contractStartDateInput,
                                        value: Math.floor((detailedProcurement.loaAmount || 0) * 0.1),
                                        status: "Pending" as const,
                                        remarks: "Initial inception specs after commissioning."
                                      },
                                      {
                                        id: `cm_${detailedProcurement.id}_2`,
                                        name: "Physical Progress Completion Milestone 1",
                                        type: "Payment Linked" as const,
                                        plannedDate: contractEndDateInput,
                                        value: Math.floor((detailedProcurement.loaAmount || 0) * 0.5),
                                        status: "Pending" as const,
                                        remarks: "Passed milestone review for payment releases."
                                      }
                                    ],
                                    deliverables: [],
                                    payments: [],
                                    amendments: []
                                  };

                                  const currentContracts = store.erpContracts || [];
                                  if (!currentContracts.some(c => c.procurementId === detailedProcurement.id)) {
                                    store.erpContracts = [...currentContracts, newERPContract];
                                  } else {
                                    store.erpContracts = currentContracts.map(c => c.procurementId === detailedProcurement.id ? newERPContract : c);
                                  }

                                  const updated = procurements.map(p => {
                                    if (p.id === detailedProcurement.id) {
                                      return {
                                        ...p,
                                        contractCreatedId: computedNumber,
                                        contractorName: contractorNameInput.trim(),
                                        status: "Contract Generated" as any
                                      };
                                    }
                                    return p;
                                  });

                                  handleSaveStore(updated);
                                  setIsEditingContractCreate(false);
                                  triggerToast(`Section 7 Success: Auto-Contract Agreement #${computedNumber} successfully registered on Database! ${detailedProcurement.name} is now moving to execution.`);
                                }}
                                className="px-4 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded font-black cursor-pointer shadow-3xs hover:scale-101 transition-all"
                              >
                                Draft Legal Agreement & Sync
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                )}

              </div>

            {/* Modal Footrail action closures */}
            <div className="bg-slate-100 px-6 py-4 flex gap-2 justify-end border-t border-slate-200">
              <button 
                onClick={() => {
                  setDetailedProcurement(null);
                  setIsEditingBasic(false);
                  setIsEditingDetails(false);
                  if (onSelectProcurementId) onSelectProcurementId(null);
                }}
                className="px-5 py-2.5 bg-slate-900 hover:bg-slate-800 text-white rounded-lg text-xs font-black shadow-3xs cursor-pointer transition-all"
              >
                Close Procurement Details Page
              </button>
            </div>

          </div>
        </div>
      )}

      {/* Tender Cancellation Popup Modal */}
      {isCancelModalOpen && (
        <div className="fixed inset-0 z-[999] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs font-sans">
          <div className="bg-white rounded-xl shadow-2xl border border-slate-200 w-full max-w-md overflow-hidden animate-in fade-in zoom-in-95 duration-150">
            <div className="bg-slate-900 px-5 py-4 flex justify-between items-center text-white border-b">
              <span className="font-extrabold text-xs uppercase tracking-wider text-rose-400">Cancel Tender Portal</span>
              <button onClick={() => setIsCancelModalOpen(false)} className="text-white/60 hover:text-white font-bold cursor-pointer">✕</button>
            </div>
            <div className="p-5 space-y-4 text-slate-850 text-xs text-left">
              <div>
                <label className="block text-[10px] font-bold text-slate-500 uppercase mb-2">Tender Cancellation Type</label>
                <div className="flex gap-4">
                  <label className="flex items-center gap-1.5 cursor-pointer font-bold">
                    <input
                      type="radio"
                      checked={cancellationTypeInput === "Cancel"}
                      onChange={() => setCancellationTypeInput("Cancel")}
                      className="text-rose-600 focus:ring-rose-500 h-4 w-4"
                    />
                    <span>Cancel Tender (Archive)</span>
                  </label>
                  <label className="flex items-center gap-1.5 cursor-pointer font-bold">
                    <input
                      type="radio"
                      checked={cancellationTypeInput === "Cancel & Retender"}
                      onChange={() => setCancellationTypeInput("Cancel & Retender")}
                      className="text-rose-600 focus:ring-rose-500 h-4 w-4"
                    />
                    <span>Cancel & Retender</span>
                  </label>
                </div>
              </div>

              {cancellationTypeInput === "Cancel" ? (
                <div className="space-y-3 pt-1 border-t text-left">
                  <div>
                    <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">Cancellation Reason <span className="text-red-500">*</span></label>
                    <textarea
                      value={cancellationReasonInput}
                      onChange={e => setCancellationReasonInput(e.target.value)}
                      placeholder="e.g. Inadequate responses or administrative budget concerns..."
                      className="w-full border border-slate-350 bg-white rounded px-2.5 py-1.5 text-xs h-20 focus:outline-none focus:ring-1"
                      required
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">Cancellation Date <span className="text-red-500">*</span></label>
                    <input
                      type="date"
                      value={cancellationDateInput}
                      onChange={e => setCancellationDateInput(e.target.value)}
                      className="border border-slate-350 bg-white rounded px-2.5 py-1.5 text-xs focus:outline-none focus:ring-1"
                      required
                    />
                  </div>
                </div>
              ) : (
                <div className="space-y-3 pt-1 border-t text-left animate-fade-in">
                  <div>
                    <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">Retender Reference Number <span className="text-red-500">*</span></label>
                    <input
                      type="text"
                      value={retenderRefNumberInput}
                      onChange={e => setRetenderRefNumberInput(e.target.value)}
                      placeholder="e.g. KERA/PROC/2026/07-R1"
                      className="w-full border border-slate-350 bg-white rounded px-2.5 py-1.5 text-xs focus:outline-none focus:ring-1 font-mono font-bold"
                      required
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">Retender Date <span className="text-red-500">*</span></label>
                    <input
                      type="date"
                      value={retenderDateInput}
                      onChange={e => setRetenderDateInput(e.target.value)}
                      className="border border-slate-350 bg-white rounded px-2.5 py-1.5 text-xs focus:outline-none focus:ring-1"
                      required
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">Reason for Retender <span className="text-red-500">*</span></label>
                    <textarea
                      value={retenderReasonInput}
                      onChange={e => setRetenderReasonInput(e.target.value)}
                      placeholder="e.g. Single bidder response, high quote, or technical changes..."
                      className="w-full border border-slate-350 bg-white rounded px-2.5 py-1.5 text-xs h-16 focus:outline-none focus:ring-1"
                      required
                    />
                  </div>
                </div>
              )}

              <div className="pt-3 border-t flex gap-2 justify-end">
                <button
                  type="button"
                  onClick={() => setIsCancelModalOpen(false)}
                  className="px-3.5 py-1.5 border border-slate-200 bg-white hover:bg-slate-50 rounded text-xs cursor-pointer font-bold text-slate-500"
                >
                  Close
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (cancellationTypeInput === "Cancel") {
                      if (!cancellationReasonInput.trim() || !cancellationDateInput) {
                        triggerToast("Please fill of required cancellation fields (*)");
                        return;
                      }
                    } else {
                      if (!retenderRefNumberInput.trim() || !retenderDateInput || !retenderReasonInput.trim()) {
                        triggerToast("Please fill of required retender fields (*)");
                        return;
                      }
                    }

                    // Save the cancellation status
                    const updated = procurements.map(p => {
                      if (p.id === detailedProcurement.id) {
                        return {
                          ...p,
                          cancellationType: cancellationTypeInput,
                          cancellationReason: cancellationTypeInput === "Cancel" ? cancellationReasonInput.trim() : undefined,
                          cancellationDate: cancellationTypeInput === "Cancel" ? cancellationDateInput : undefined,
                          retenderRefNumber: cancellationTypeInput === "Cancel & Retender" ? retenderRefNumberInput.trim() : undefined,
                          retenderDate: cancellationTypeInput === "Cancel & Retender" ? retenderDateInput : undefined,
                          retenderReason: cancellationTypeInput === "Cancel & Retender" ? retenderReasonInput.trim() : undefined,
                        };
                      }
                      return p;
                    });

                    handleSaveStore(updated);
                    setIsCancelModalOpen(false);
                    triggerToast(`Tender status changed to: ${cancellationTypeInput === "Cancel" ? "Tender Cancelled" : "To be Retendered"}`);
                  }}
                  className="px-4 py-1.5 bg-rose-600 hover:bg-rose-700 text-white font-bold rounded shadow-sm text-xs cursor-pointer"
                >
                  Save Cancellation Action
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}
