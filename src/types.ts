export interface KeraSector {
  name: string;
  allocated: number; // in Cr
  expended: number;  // in Cr
}

export interface KeraTender {
  id: string;
  packageNumber: string;
  title: string;
  sector: "Component 1" | "Component 2" | "Component 3" | "Component 4";
  status: "Planning" | "Live" | "Evaluation" | "Signed";
  subStatus?: "Technical" | "Financial";
  cost: number; // in Cr
  dateUpdated: string;
  daysDelayed?: number;
}

export interface KeraContract {
  id: string;
  packageNumber: string;
  title: string;
  contractor: string;
  value: number; // in Cr
  dateSigned: string;
  status: "Completed" | "In Progress" | "Disputed" | "Terminated";
  sector: "Component 1" | "Component 2" | "Component 3" | "Component 4";
  progressPercentage: number;
  terminationReason?: string;
}

export interface KeraAlert {
  id: string;
  type: "CRITICAL" | "OVERDUE" | "WARNING" | "INFO";
  title: string;
  packageNumber: string;
  packageTitle: string;
  detail: string;
  timeLabel: string; // e.g., "5 days delayed", "Due since yesterday"
}

export interface KeraFinances {
  totalBudget: number;       // in Cr
  availableBalance: number;  // in Cr
}

export interface DashboardMetrics {
  totalProjectCost: number;
  expenditure: number;
  contractsSigned: number;
  tendersLive: number;
  tendersUnderEvaluation: number;
  evaluationTech: number;
  evaluationFin: number;
  criticalAlerts: number;
  totalContractValue: number;
  tenderPlanning: number;
  tenderLive: number;
  tenderEvaluation: number;
  tenderSigned: number;
  procurementTotal: number;
  procurementDone: number;
  procurementDelay: number;
  sectors: KeraSector[];
  finances: KeraFinances;
}

export interface KeraProcurementDoc {
  id: string;
  name: string;
  status: "Approved" | "Uploaded" | "Pending" | "Verification Required";
  dateUpdated: string;
}

export interface KeraProcurementMilestone {
  id: string;
  title: string;
  status: "Completed" | "In Progress" | "Pending";
  dueDate: string;
}

export interface KeraProcurementPayment {
  id: string;
  description: string;
  amount: number; // in absolute ₹ rupees
  status: "Paid" | "Pending" | "Under Process";
  date: string;
}

export interface KeraProcurement {
  id: string;
  refNumber: string;
  name: string;
  amount: number; // absolute ₹ rupees
  status: "Not Tendered" | "Tendered" | "Under Evaluation (Technical)" | "Under Evaluation (Financial)" | "Awarded" | "Tender Cancelled" | "To be Retendered" | "Partially Awarded";
  sector: "Component 1" | "Component 2" | "Component 3" | "Component 4";
  component?: string; // e.g. "Irrigation", "Roads", "Buildings", "Energy", etc.
  description: string;
  planningDate: string;
  floatingDate?: string;
  techEvalDate?: string;
  finEvalDate?: string;
  awardDate?: string;
  contractorName?: string;
  documents: KeraProcurementDoc[];
  milestones: KeraProcurementMilestone[];
  payments: KeraProcurementPayment[];
  
  // Package evaluation additions
  evaluationType?: "Total Evaluation" | "Package Evaluation";
  numPackages?: number;
  packages?: KeraProcurementPackage[];
  
  // SECTION 2: ADDITIONAL procurement-related details
  procurementThroughStep?: boolean;
  stepRefNumber?: string;
  reviewType?: "Prior Review" | "Post Review" | "";
  marketApproach?: string;
  competitionType?: "Open" | "Limited" | "";
  marketCoverage?: "National" | "International" | "";
  vendorOrigin?: "National" | "International" | "";
  categoryOfProcurement?: "Consultant Service" | "Non-Consultant Service" | "Individual Consultant" | "Goods" | "Works" | "";
  procurementMethod?: string;
  procurementProcess?: "Qualification Method" | "Post Qualification" | "Pre Qualification" | "";
  biddingProcessType?: "Single Stage – One Envelope" | "Single Stage – Two Envelope" | "Two Stage Bidding" | "";
  contractType?: "Lump Sum" | "Time Based" | "Item Rate" | "Turnkey" | "EPC" | "";
  bidValidityPeriod?: number;
  bidValidityEndDate?: string;
  bidValidityExtensionNeeded?: boolean;
  revisedBidValidityEndDate?: string;
  bidExtensions?: KeraBidExtension[];
  plannedTenderDate?: string;
  plannedAwardDate?: string;
  plannedContractSigningDate?: string;

  // QCBS Framework Fields
  minQualifyingTechnicalScore?: number;
  techWeightage?: number;
  finWeightage?: number;
  maxSpecificExperience?: number;
  maxMethodology?: number;
  maxKeyPersonnel?: number;
  maxTransferOfKnowledge?: number;
  maxParticipationByNationals?: number;
  isTransferOfKnowledgeEnabled?: boolean;
  isParticipationByNationalsEnabled?: boolean;

  // SECTION 3: TENDER DETAILS
  tenderPublished?: boolean;
  tenderPublishDate?: string;
  preBidDate?: string;
  tenderOpeningDate?: string;

  // SECTION 4: CORRIGENDUM DETAILS
  corrigendumIssued?: boolean;
  corrigendumType?: "Date Corrigendum" | "Other Corrigendum" | "";
  extendedTenderOpeningDate?: string;
  corrigendumRemarks?: string;
  corrigendumDetailsText?: string;
  corrigendumIssueDate?: string;
  corrigenda?: KeraCorrigendum[];

  // SECTION 5: EVALUATION DETAILS
  numBidders?: number;
  bidders?: KeraBidder[];
  techEvalApprovalDate?: string;
  financialOpeningDate?: string;
  financialEvalApprovalDate?: string;

  // SECTION 6: LETTER OF AWARD (LOA)
  loaNegotiation?: "Yes" | "No" | "";
  loaNegotiatedAmount?: number;
  loaNegotiationRemarks?: string;
  loaNumber?: string;
  loaDate?: string;
  loaAmount?: number;
  loaSaved?: boolean;
  contractCreatedId?: string;

  // Tender Cancellation / Outcome details
  cancellationType?: "Cancel" | "Cancel & Retender" | "";
  cancellationReason?: string;
  cancellationDate?: string;
  retenderRefNumber?: string;
  retenderDate?: string;
  retenderReason?: string;
}

export interface KeraBidExtension {
  id: string;
  previousValidity: string;
  revisedValidity: string;
  approvalDate: string;
  remarks: string;
}

export interface KeraBidder {
  id: string;
  name: string;
  address: string;
  email: string;
  phone: string;
  techStatus?: "Responsive" | "Non Responsive" | "";
  quotedAmount?: number;
  gstPercent?: number; // e.g. 18
  totalAmount?: number;

  // QCBS Evaluation Matrices
  specificExperience?: number;
  methodology?: number;
  keyPersonnel?: number;
  transferOfKnowledge?: number;
  participationByNationals?: number;
  totalTechnicalScore?: number;
  techStatusQCBS?: "Qualified" | "Not Qualified" | "";
  financialProposalAmount?: number;
  financialScore?: number;
  combinedScore?: number;
  combinedRank?: number;
}

export interface KeraProcurementPackage {
  id: string;
  name: string;
  amount?: number;
  numBidders?: number;
  bidders?: KeraBidder[];
  techEvalApprovalDate?: string;
  financialOpeningDate?: string;
  financialEvalApprovalDate?: string;

  // LOA
  loaNegotiation?: "Yes" | "No" | "";
  loaNegotiatedAmount?: number;
  loaNegotiationRemarks?: string;
  loaNumber?: string;
  loaDate?: string;
  loaAmount?: number;
  loaSaved?: boolean;

  // No bidder / cancellation outcome
  cancellationType?: "Cancel" | "Cancel & Retender" | "";
  cancellationReason?: string;
  cancellationDate?: string;
  retenderRefNumber?: string;
  retenderDate?: string;
  retenderReason?: string;

  // Active contract record index
  contractCreatedId?: string;
}

export interface KeraContractMilestone {
  id: string;
  name: string;
  type: "Deliverable" | "Payment Linked" | "Time Linked" | "";
  plannedDate: string;
  actualDate?: string;
  value?: number; // absolute Rupees
  status: "Pending" | "In Progress" | "Submitted" | "Approved" | "Delayed" | "Completed" | "";
  remarks?: string;
  delayDays?: number;
  paymentPercentage?: number; // Payment percentage (%)
}

export interface KeraContractDeliverable {
  id: string;
  name: string;
  submissionDate?: string;
  approvalDate?: string;
  approvedBy?: string;
  status: "Pending" | "Submitted" | "Accepted" | "Approved" | "Returned" | "Rejected" | "Revision Required" | "";
  fileName?: string;
  returnDate?: string;
  returnRemarks?: string;
}

export interface KeraContractPayment {
  id: string;
  invoiceNumber: string;
  invoiceDate: string;
  invoiceAmount: number;
  gstAmount: number;
  totalInvoiceAmount: number;
  linkedMilestoneId?: string;
  dueDate: string;
  releaseDate?: string;
  paidAmount?: number;
  paymentStatus: "Invoice Raised" | "Under Processing" | "Paid" | "Partially Paid" | "Overdue";
  retentionAmount?: number;
  tdsDeduction?: number;
}

export interface KeraContractAmendment {
  id: string;
  number: string;
  date: string;
  value: number; // Revised contract value
  endDate: string; // Revised contract end date
  reason: string;
  extensionPeriodDays?: number;
  
  // Custom multi-type fields
  amendmentTypes?: string[]; // e.g., ["Time", "Amount", "Scope"]
  // Case 1: Time
  daysExtension?: number;
  prevEndDate?: string;
  newEndDate?: string;
  extensionReason?: string;
  // Case 2: Amount
  amountChange?: number; // (+ or -)
  gstChange?: number;
  financialRemarks?: string;
  // Case 3: Scope
  scopeChangeType?: "Scope Increased" | "Scope Reduced" | "";
  scopeDetails?: string;
  scopeTimeImplication?: boolean;
  scopeAdditionalDays?: number;
  scopeRevisedEndDate?: string;
  scopeFinancialImplication?: boolean;
  scopeAdditionalAmount?: number;
  scopeGst?: number;
  scopeUpdatedAmount?: number;
  supportingDocName?: string;
}

export interface KeraManpowerReplacement {
  id: string;
  replacementCv: string;
  marks: number;
  joiningStatus: "Joined" | "Not Joined";
  joiningDate?: string;
  relievedDate?: string;
  status: "Approved" | "Pending approval";
}

export interface KeraManpowerMember {
  id: string;
  position: string;
  maxScore: number;
  proposedCv: string;
  marks: number;
  joiningStatus: "Joined" | "Not Joined";
  joiningDate?: string;
  relievedDate?: string;
  replacements?: KeraManpowerReplacement[];
}

export interface KeraERPContract {
  id: string;
  contractNumber: string;
  procurementId: string; // link to KeraProcurement
  packageId?: string; // set if package-wise contract
  packageName?: string; // cached or computed package title
  tenderRefNumber?: string;
  component?: string;
  categoryOfProcurement?: string;
  procurementMethod?: string;
  contractorName: string;
  address?: string;
  email?: string;
  phone?: string;
  contractValue: number; // absolute Rupees
  gstAmount?: number;
  totalContractAmount: number;
  contractType: string; // e.g. "Lump Sum", "Time Based", "Item Rate", "Turnkey", "EPC"
  agreementDate?: string;
  startDate?: string;
  endDate?: string;
  defectLiabilityPeriodMonths?: number;
  status: "LOA Issued" | "Agreement Pending" | "Active" | "Milestone Pending" | "Invoice Pending" | "Payment Pending" | "Extended" | "Completed" | "Terminated" | "Closed";
  
  // Guarantee
  guaranteeAvailable?: boolean;
  guaranteeType?: "Bank Guarantee" | "Insurance Guarantee" | "Security Deposit" | "Performance Bond" | "";
  guaranteeNumber?: string;
  guaranteeAmount?: number;
  guaranteeValidityDate?: string;
  guaranteeBank?: string;
  guaranteeAdditionalDeposit?: boolean;

  // Trackers
  milestones: KeraContractMilestone[];
  deliverables: KeraContractDeliverable[];
  payments: KeraContractPayment[];
  amendments: KeraContractAmendment[];
  manpowerRegister?: KeraManpowerMember[];

  // Completion Block
  completedDate?: string;
  completionCertificateDate?: string;
  finalContractAmount?: number;
  liquidatedDamages?: number;
  finalPaymentDate?: string;
  completionRemarks?: string;

  // Termination Block
  terminatedDate?: string;
  terminationReason?: "Poor performance" | "Non-performance" | "Administrative reasons" | "Mutual agreement" | "Force majeure" | "";
  terminationRecoveryAmount?: number;
  terminationRemarks?: string;
}

export interface KeraCorrigendum {
  id: string;
  type: "Date Corrigendum" | "Other Corrigendum";
  extendedTenderOpeningDate?: string;
  description?: string;
  date?: string;
}

export interface KeraReportFilter {
  field: string;
  condition: "equals" | "contains" | "greater_than" | "less_than" | "between";
  value: string;
  value2?: string; // for between conditions
}

export interface SavedReportTemplate {
  id: string;
  name: string;
  module: "Procurement" | "Contract" | "Financial";
  fields: string[];
  filters: KeraReportFilter[];
  groupBy?: string;
  sortBy?: string;
  sortOrder?: "asc" | "desc";
  createdAt: string;
}



