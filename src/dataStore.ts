import { DashboardMetrics, KeraSector, KeraTender, KeraContract, KeraAlert, KeraFinances, KeraProcurement, KeraERPContract, SavedReportTemplate } from "./types";

// Initial static seed data matching the screenshot exactly
export const SEED_SECTORS: KeraSector[] = [
  { name: "Component 1", allocated: 0, expended: 0 },
  { name: "Component 2", allocated: 0, expended: 0 },
  { name: "Component 3", allocated: 0, expended: 0 },
  { name: "Component 4", allocated: 0, expended: 0 },
];

export const SEED_TENDERS: KeraTender[] = [];

export const SEED_CONTRACTS: KeraContract[] = [];

export const SEED_ERP_CONTRACTS: KeraERPContract[] = [];


export const SEED_ALERTS: KeraAlert[] = [];

export const SEED_REPORT_TEMPLATES: SavedReportTemplate[] = [];

export const SEED_FINANCES: KeraFinances = {
  totalBudget: 0,
  availableBalance: 0,
};

export const SEED_PROCUREMENTS: KeraProcurement[] = [];

// Local storage helpers
const STORAGE_PREFIX = "kera_dashboard_";

export function getStoredData<T>(key: string, seed: T): T {
  try {
    const data = localStorage.getItem(STORAGE_PREFIX + key);
    return data ? JSON.parse(data) : seed;
  } catch (e) {
    return seed;
  }
}

export function setStoredData<T>(key: string, data: T): void {
  try {
    localStorage.setItem(STORAGE_PREFIX + key, JSON.stringify(data));
  } catch (e) {
    console.error(e);
  }
}

// Global mutable data class
export class KeraDataStore {
  public sectors: KeraSector[];
  public tenders: KeraTender[];
  public contracts: KeraContract[];
  public alerts: KeraAlert[];
  public finances: KeraFinances;
  public procurements: KeraProcurement[];
  public erpContracts: KeraERPContract[];
  public reportTemplates: SavedReportTemplate[];

  constructor() {
    this.sectors = getStoredData("sectors", SEED_SECTORS);
    this.tenders = getStoredData("tenders", SEED_TENDERS);
    this.contracts = getStoredData("contracts", SEED_CONTRACTS);
    this.alerts = getStoredData("alerts", SEED_ALERTS);
    this.finances = getStoredData("finances", SEED_FINANCES);
    this.procurements = getStoredData("procurements", SEED_PROCUREMENTS);
    this.erpContracts = getStoredData("erp_contracts", SEED_ERP_CONTRACTS);
    this.reportTemplates = getStoredData("report_templates", SEED_REPORT_TEMPLATES);
  }

  // Save changes locally and sync with MongoDB/JSON backend asynchronously
  public save() {
    this.saveLocal();
    this.syncToServer();
  }

  private saveLocal() {
    setStoredData("sectors", this.sectors);
    setStoredData("tenders", this.tenders);
    setStoredData("contracts", this.contracts);
    setStoredData("alerts", this.alerts);
    setStoredData("finances", this.finances);
    setStoredData("procurements", this.procurements);
    setStoredData("erp_contracts", this.erpContracts);
    setStoredData("report_templates", this.reportTemplates);
  }

  public async syncToServer() {
    try {
      const response = await fetch("/api/db", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        credentials: "include",
        body: JSON.stringify({
          sectors: this.sectors,
          tenders: this.tenders,
          contracts: this.contracts,
          alerts: this.alerts,
          finances: this.finances,
          procurements: this.procurements,
          erpContracts: this.erpContracts,
          reportTemplates: this.reportTemplates
        })
      });
      return response.ok;
    } catch (e) {
      console.warn("[KERA DATASTORE] Failed to save to remote database. Local fallback will serve updates:", e);
      return false;
    }
  }

  // Load backend database state and apply it locally
  public async loadFromServer(): Promise<boolean> {
    try {
      const response = await fetch("/api/db", {
        credentials: "include"
      });
      if (!response.ok) return false;
      const data = await response.json();
      if (data && data.sectors) {
        this.sectors = data.sectors;
        this.tenders = data.tenders || [];
        this.contracts = data.contracts || [];
        this.alerts = data.alerts || [];
        this.finances = data.finances || this.finances;
        this.procurements = data.procurements || [];
        this.erpContracts = data.erpContracts || [];
        this.reportTemplates = data.reportTemplates || [];
        this.saveLocal();
        return true;
      }
      return false;
    } catch (error) {
      console.warn("[KERA DATASTORE] Failed to populate datastore from backend API:", error);
      return false;
    }
  }

  // Remotely reset database state and refresh local structures
  public async resetToDefault() {
    try {
      const response = await fetch("/api/db/reset", {
        method: "POST",
        credentials: "include"
      });
      if (response.ok) {
        const result = await response.json();
        if (result && result.state) {
          this.sectors = result.state.sectors;
          this.tenders = result.state.tenders || [];
          this.contracts = result.state.contracts || [];
          this.alerts = result.state.alerts || [];
          this.finances = result.state.finances || this.finances;
          this.procurements = result.state.procurements || [];
          this.erpContracts = result.state.erpContracts || [];
          this.reportTemplates = result.state.reportTemplates || [];
          this.saveLocal();
          return;
        }
      }
    } catch (e) { }

    // Fallback local reset sequence if the backend server is temporarily unavailable
    this.sectors = [...SEED_SECTORS];
    this.tenders = [...SEED_TENDERS];
    this.contracts = [...SEED_CONTRACTS];
    this.alerts = [...SEED_ALERTS];
    this.finances = { ...SEED_FINANCES };
    this.procurements = JSON.parse(JSON.stringify(SEED_PROCUREMENTS));
    this.erpContracts = JSON.parse(JSON.stringify(SEED_ERP_CONTRACTS));
    this.reportTemplates = JSON.parse(JSON.stringify(SEED_REPORT_TEMPLATES));
    this.saveLocal();
  }


  // Get dynamic dashboard metrics based on FY and Quarter filter
  public getMetrics(quarterFilter: "All" | "Q1" | "Q2" | "Q3" | "Q4", fyFilter: string): DashboardMetrics {
    // 1. Calculate from sectors
    const totalProjectCost = this.sectors.reduce((sum, s) => sum + s.allocated, 0);
    const expenditure = this.sectors.reduce((sum, s) => sum + s.expended, 0);

    // 2. Count active/completed contracts
    const contractsSigned = this.erpContracts.filter(c => c.status !== "Terminated").length;

    // 3. Count tenders from procurements list based on status
    const tendersLive = this.procurements.filter(p => p.status === "Tendered").length;
    const tendersUnderEvaluation = this.procurements.filter(
      p => p.status === "Under Evaluation (Technical)" || p.status === "Under Evaluation (Financial)"
    ).length;

    const evaluationTech = this.procurements.filter(p => p.status === "Under Evaluation (Technical)").length;
    const evaluationFin = this.procurements.filter(p => p.status === "Under Evaluation (Financial)").length;

    const tenderPlanning = this.procurements.filter(p => p.status === "Not Tendered").length;
    const tenderLive = tendersLive;
    const tenderEvaluation = tendersUnderEvaluation;
    const tenderSigned = this.procurements.filter(p => p.status === "Awarded" || p.status === "Partially Awarded").length;

    const procurementTotal = this.procurements.length;
    const procurementDone = tenderSigned;

    // procurementDelay: check delayed milestones or critical alerts
    const procurementDelay = this.alerts.filter(a => a.type === "CRITICAL" || a.type === "OVERDUE").length;
    const criticalAlerts = this.alerts.filter(a => a.type === "CRITICAL" || a.type === "OVERDUE").length;

    // Calculate total contract value from ERP contracts
    const totalContractValue = this.erpContracts.reduce(
      (sum, c) => sum + (c.totalContractAmount || c.contractValue || 0),
      0
    ) / 10000000; // in Cr

    return {
      totalProjectCost,
      expenditure,
      contractsSigned,
      tendersLive,
      tendersUnderEvaluation,
      evaluationTech,
      evaluationFin,
      criticalAlerts,
      totalContractValue,
      tenderPlanning,
      tenderLive,
      tenderEvaluation,
      tenderSigned,
      procurementTotal,
      procurementDone,
      procurementDelay,
      sectors: this.sectors,
      finances: {
        totalBudget: this.finances.totalBudget > 0 ? this.finances.totalBudget : totalProjectCost,
        availableBalance: Math.max(0, (this.finances.totalBudget > 0 ? this.finances.totalBudget : totalProjectCost) - expenditure),
      }
    };
  }

  // Operation to add tender
  public addTender(tender: Omit<KeraTender, "id" | "dateUpdated">) {
    const newTender: KeraTender = {
      ...tender,
      id: "t_" + Date.now(),
      dateUpdated: new Date().toISOString().split("T")[0],
    };
    this.tenders.unshift(newTender);

    // Add corresponding alert if delayed or planning issues arise
    if (tender.status === "Planning") {
      this.alerts.unshift({
        id: "a_" + Date.now(),
        type: "CRITICAL",
        title: "Tender Publication Pending",
        packageNumber: tender.packageNumber,
        packageTitle: tender.title,
        detail: `The setup pipeline for ${tender.title} in sector ${tender.sector} has delayed launch.`,
        timeLabel: "Just added"
      });
    } else if (tender.status === "Evaluation") {
      this.alerts.unshift({
        id: "a_" + Date.now(),
        type: "OVERDUE",
        title: "Evaluation Process Incomplete",
        packageNumber: tender.packageNumber,
        packageTitle: tender.title,
        detail: `Verification of bidders in ${tender.title} is waiting on technical clearance.`,
        timeLabel: "Due since yesterday"
      });
    }

    this.save();
  }

  // Operation to add Alert
  public addAlert(alert: Omit<KeraAlert, "id">) {
    const newAlert: KeraAlert = {
      ...alert,
      id: "a_" + Date.now()
    };
    this.alerts.unshift(newAlert);
    this.save();
  }

  // Operation to add/simulate contract
  public addContract(contract: Omit<KeraContract, "id">) {
    const newContract: KeraContract = {
      ...contract,
      id: "c_" + Date.now()
    };
    this.contracts.unshift(newContract);

    // Increase project expenditure
    const correspondingSectorIndex = this.sectors.findIndex(s => s.name === contract.sector);
    if (correspondingSectorIndex !== -1) {
      this.sectors[correspondingSectorIndex].allocated += contract.value;
      this.sectors[correspondingSectorIndex].expended += (contract.value * (contract.progressPercentage / 100));
    }

    this.save();
  }
}
