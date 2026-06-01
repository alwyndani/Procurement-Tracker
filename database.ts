import { MongoClient, Db } from "mongodb";
import * as fs from "fs";
import * as path from "path";
import dotenv from "dotenv";
import { 
  KeraSector, 
  KeraTender, 
  KeraContract, 
  KeraAlert, 
  KeraFinances, 
  KeraProcurement, 
  KeraERPContract, 
  SavedReportTemplate 
} from "./src/types";

// Load environment variables immediately
dotenv.config();

// High-fidelity seed data representing the state parameters matching the KERA project
const SECTORS_SEED: KeraSector[] = [
  { name: "Component 1", allocated: 1150, expended: 340 },
  { name: "Component 2", allocated: 850, expended: 210 },
  { name: "Component 3", allocated: 265, expended: 85 },
  { name: "Component 4", allocated: 100, expended: 0 },
];

const PROCUREMENTS_SEED: KeraProcurement[] = [
  {
    id: "p_1",
    refNumber: "KERA-P01/2024",
    name: "Establishment of Smart Climate-Control Greenhouses in Idukki",
    amount: 152000000, // 15.2 Cr
    status: "Tendered",
    sector: "Component 1",
    component: "Greenhouse Tech",
    description: "High-efficiency automated greenhouses for high-altitude spice-growers training initiative.",
    planningDate: "2024-04-15",
    floatingDate: "2024-06-20",
    documents: [
      { id: "d_1", name: "Procurement Plan v2.pdf", status: "Approved", dateUpdated: "2024-05-01" }
    ],
    milestones: [
      { id: "ms_101", title: "Site Identification & Clearance", status: "Completed", dueDate: "2024-05-30" }
    ],
    payments: []
  },
  {
    id: "p_2",
    refNumber: "KERA-P02/2024",
    name: "Micro-Irrigation Solar Power Pump Distribution - Phase 1",
    amount: 284300000, // 28.43 Cr
    status: "Under Evaluation (Technical)",
    sector: "Component 1",
    component: "Irrigation Support",
    description: "Installation of community-based micro-drip networks spanning coastal Wayanad and Palakkad zones.",
    planningDate: "2024-05-01",
    floatingDate: "2024-07-15",
    techEvalDate: "2024-09-02",
    documents: [],
    milestones: [
      { id: "ms_102", title: "Tender Bid Opening", status: "Completed", dueDate: "2024-08-30" }
    ],
    payments: []
  },
  {
    id: "p_3",
    refNumber: "KERA-P03/2024",
    name: "Reconstruction of 12 Major Agri-Access Rural Roads",
    amount: 412000000, // 41.2 Cr
    status: "Awarded",
    sector: "Component 2",
    component: "Agri-Access Roads",
    description: "Paving of climate-supportive access paths connecting remote farming clusters to regional markets.",
    planningDate: "2024-06-10",
    floatingDate: "2024-08-05",
    awardDate: "2024-11-20",
    contractorName: "Kerala Bridge & Roadways Ltd",
    documents: [],
    milestones: [
      { id: "ms_103", title: "Mobilization Advance Release", status: "Completed", dueDate: "2024-12-05" }
    ],
    payments: []
  },
  {
    id: "p_4",
    refNumber: "KERA-P04/2024",
    name: "Digital Agricultural Register & Advisory App Module",
    amount: 42000000, // 4.2 Cr
    status: "Not Tendered",
    sector: "Component 3",
    component: "Extension Digitalization",
    description: "Design and rollout of cloud advisory system to deliver real-time rain alerts and crop diseases forecasting.",
    planningDate: "2024-10-01",
    documents: [],
    milestones: [
      { id: "ms_104", title: "Software Architecture Design Approval", status: "In Progress", dueDate: "2024-12-25" }
    ],
    payments: []
  }
];

const ERP_CONTRACTS_SEED: KeraERPContract[] = [
  {
    id: "ec_1",
    contractNumber: "KERA-CON-001",
    procurementId: "p_3",
    packageName: "Reconstruction of 12 Major Agri-Access Rural Roads",
    contractorName: "Kerala Bridge & Roadways Ltd",
    contractValue: 412000000,
    totalContractAmount: 486160000,
    contractType: "Item Rate",
    agreementDate: "2024-11-28",
    startDate: "2024-12-01",
    endDate: "2026-06-01",
    status: "Active",
    milestones: [
      { id: "km_1", name: "Mobilization Works", type: "Deliverable", plannedDate: "2024-12-15", status: "Completed", value: 41200000 }
    ],
    deliverables: [
      { id: "kd_1", name: "Mobilization Layout Report", status: "Approved", submissionDate: "2024-12-10" }
    ],
    payments: [
      { id: "kp_1", invoiceNumber: "INV-101", invoiceDate: "2024-12-05", invoiceAmount: 41200000, gstAmount: 7416000, totalInvoiceAmount: 48616000, paymentStatus: "Paid", ReleaseDate: "2024-12-12" } as any
    ],
    amendments: []
  }
];

const ALERTS_SEED: KeraAlert[] = [
  {
    id: "al_1",
    type: "OVERDUE",
    title: "Technical Evaluation Delayed",
    packageNumber: "KERA-P02/2024",
    packageTitle: "Micro-Irrigation Solar Power Pump Distribution - Phase 1",
    detail: "Bids evaluation overdue by 12 days. Requires fast-track technical clearances from state board.",
    timeLabel: "12 days delayed"
  },
  {
    id: "al_2",
    type: "WARNING",
    title: "Access Road Environmental Hazard Warning",
    packageNumber: "KERA-P03/2024",
    packageTitle: "Reconstruction of 12 Major Agri-Access Rural Roads",
    detail: "Seasonal landslip and flood concerns flagged near Sector 4 sub-path.",
    timeLabel: "3 days ago"
  }
];

const TENDERS_SEED: KeraTender[] = [
  {
    id: "t_101",
    packageNumber: "KERA-P01/2024",
    title: "Establishment of Smart Climate-Control Greenhouses in Idukki",
    sector: "Component 1",
    status: "Live",
    cost: 15.2,
    dateUpdated: "2024-06-20"
  },
  {
    id: "t_102",
    packageNumber: "KERA-P02/2024",
    title: "Micro-Irrigation Solar Power Pump Distribution - Phase 1",
    sector: "Component 1",
    status: "Evaluation",
    cost: 28.43,
    dateUpdated: "2024-09-02"
  }
];

const CONTRACTS_SEED: KeraContract[] = [
  {
    id: "c_101",
    packageNumber: "KERA-P03/2024",
    title: "Reconstruction of 12 Major Agri-Access Rural Roads",
    contractor: "Kerala Bridge & Roadways Ltd",
    value: 41.2,
    dateSigned: "2024-11-28",
    status: "In Progress",
    sector: "Component 2",
    progressPercentage: 15
  }
];

const FINANCES_SEED: KeraFinances = {
  totalBudget: 2365, // in Cr
  availableBalance: 1730, // in Cr
};

export interface KeraDatabaseState {
  sectors: KeraSector[];
  tenders: KeraTender[];
  contracts: KeraContract[];
  alerts: KeraAlert[];
  finances: KeraFinances;
  procurements: KeraProcurement[];
  erpContracts: KeraERPContract[];
  reportTemplates: SavedReportTemplate[];
}

const DEFAULT_STATE: KeraDatabaseState = {
  sectors: SECTORS_SEED,
  tenders: TENDERS_SEED,
  contracts: CONTRACTS_SEED,
  alerts: ALERTS_SEED,
  finances: FINANCES_SEED,
  procurements: PROCUREMENTS_SEED,
  erpContracts: ERP_CONTRACTS_SEED,
  reportTemplates: []
};

// File-based database file path
const LOCAL_DB_PATH = path.join(process.cwd(), "kera_db.json");

// MongoDB settings
let mongoClient: MongoClient | null = null;
let mongoConnected = false;

// Connect to MongoDB
export async function connectToDatabase(): Promise<boolean> {
  const uri = process.env.MONGODB_URI;

  if (!uri) {
    console.log("[KERA DATABASE] MONGODB_URI is not provided. Initializing file-based local JSON store.");
    // Ensure file exists
    if (!fs.existsSync(LOCAL_DB_PATH)) {
      fs.writeFileSync(LOCAL_DB_PATH, JSON.stringify(DEFAULT_STATE, null, 2), "utf8");
      console.log(`[KERA DATABASE] Created local database file with seeds at ${LOCAL_DB_PATH}`);
    }
    return false;
  }

  try {
    console.log("[KERA DATABASE] Connecting to MongoDB database...");
    mongoClient = new MongoClient(uri);
    await mongoClient.connect();
    mongoConnected = true;
    console.log("[KERA DATABASE] Connected successfully to MongoDB engine!");
    
    // Seed database if it's empty
    const db = mongoClient.db("kera");
    const count = await db.collection("sectors").countDocuments();
    if (count === 0) {
      console.log("[KERA DATABASE] MongoDB is empty. Seeding defaults...");
      await db.collection("sectors").insertMany(DEFAULT_STATE.sectors);
      await db.collection("tenders").insertMany(DEFAULT_STATE.tenders);
      await db.collection("contracts").insertMany(DEFAULT_STATE.contracts);
      await db.collection("alerts").insertMany(DEFAULT_STATE.alerts);
      await db.collection("finances").insertOne(DEFAULT_STATE.finances);
      await db.collection("procurements").insertMany(DEFAULT_STATE.procurements);
      await db.collection("erpContracts").insertMany(DEFAULT_STATE.erpContracts);
      console.log("[KERA DATABASE] Seeding completed beautifully in MongoDB!");
    }
    return true;
  } catch (error) {
    console.error("[KERA DATABASE] MongoDB connection error! Falling back to local JSON store:", error);
    mongoConnected = false;
    if (!fs.existsSync(LOCAL_DB_PATH)) {
      fs.writeFileSync(LOCAL_DB_PATH, JSON.stringify(DEFAULT_STATE, null, 2), "utf8");
    }
    return false;
  }
}

// Get the state of the whole database
export async function getDatabaseState(): Promise<KeraDatabaseState> {
  if (mongoConnected && mongoClient) {
    try {
      const db = mongoClient.db("kera");
      const sectors = await db.collection("sectors").find({}).toArray();
      const tenders = await db.collection("tenders").find({}).toArray();
      const contracts = await db.collection("contracts").find({}).toArray();
      const alerts = await db.collection("alerts").find({}).toArray();
      const financesDoc = await db.collection("finances").findOne({});
      const procurements = await db.collection("procurements").find({}).toArray();
      const erpContracts = await db.collection("erpContracts").find({}).toArray();
      const reportTemplates = await db.collection("reportTemplates").find({}).toArray();

      // Clear _id fields of Mongo standard objects dynamically
      const sanitize = (arr: any[]) => arr.map(item => {
        const { _id, ...rest } = item;
        return rest;
      });

      return {
        sectors: sanitize(sectors) as KeraSector[],
        tenders: sanitize(tenders) as KeraTender[],
        contracts: sanitize(contracts) as KeraContract[],
        alerts: sanitize(alerts) as KeraAlert[],
        finances: financesDoc ? { totalBudget: financesDoc.totalBudget, availableBalance: financesDoc.availableBalance } : DEFAULT_STATE.finances,
        procurements: sanitize(procurements) as KeraProcurement[],
        erpContracts: sanitize(erpContracts) as KeraERPContract[],
        reportTemplates: sanitize(reportTemplates) as SavedReportTemplate[]
      };
    } catch (e) {
      console.error("[KERA DATABASE] Failed to read from MongoDB, falling back to local file:", e);
    }
  }

  // File fallback
  try {
    const raw = fs.readFileSync(LOCAL_DB_PATH, "utf8");
    return JSON.parse(raw);
  } catch (e) {
    console.error("[KERA DATABASE] Error reading local file-based database, returning default seed:", e);
    return DEFAULT_STATE;
  }
}

// Save the state of the unified database
export async function saveDatabaseState(state: Partial<KeraDatabaseState>): Promise<boolean> {
  // Update state in file-based store
  let currentState = DEFAULT_STATE;
  try {
    if (fs.existsSync(LOCAL_DB_PATH)) {
      currentState = JSON.parse(fs.readFileSync(LOCAL_DB_PATH, "utf8"));
    }
  } catch (e) {}

  const newState = {
    ...currentState,
    ...state
  };

  try {
    fs.writeFileSync(LOCAL_DB_PATH, JSON.stringify(newState, null, 2), "utf8");
  } catch (e) {
    console.error("[KERA DATABASE] Failed to write fallback JSON DB file:", e);
  }

  // Update MongoDB collections
  if (mongoConnected && mongoClient) {
    try {
      const db = mongoClient.db("kera");
      
      if (state.sectors) {
        await db.collection("sectors").deleteMany({});
        await db.collection("sectors").insertMany(state.sectors);
      }
      if (state.tenders) {
        await db.collection("tenders").deleteMany({});
        if (state.tenders.length > 0) await db.collection("tenders").insertMany(state.tenders);
      }
      if (state.contracts) {
        await db.collection("contracts").deleteMany({});
        if (state.contracts.length > 0) await db.collection("contracts").insertMany(state.contracts);
      }
      if (state.alerts) {
        await db.collection("alerts").deleteMany({});
        if (state.alerts.length > 0) await db.collection("alerts").insertMany(state.alerts);
      }
      if (state.finances) {
        await db.collection("finances").deleteMany({});
        await db.collection("finances").insertOne(state.finances);
      }
      if (state.procurements) {
        await db.collection("procurements").deleteMany({});
        if (state.procurements.length > 0) await db.collection("procurements").insertMany(state.procurements);
      }
      if (state.erpContracts) {
        await db.collection("erpContracts").deleteMany({});
        if (state.erpContracts.length > 0) await db.collection("erpContracts").insertMany(state.erpContracts);
      }
      if (state.reportTemplates) {
        await db.collection("reportTemplates").deleteMany({});
        if (state.reportTemplates.length > 0) await db.collection("reportTemplates").insertMany(state.reportTemplates);
      }

      console.log("[KERA DATABASE] Successfully synchronized state with MongoDB collections!");
      return true;
    } catch (error) {
      console.error("[KERA DATABASE] MongoDB write error occurred:", error);
      return false;
    }
  }

  return true;
}

// Reset the entire KERA database to factory seeds
export async function resetDatabaseState(): Promise<KeraDatabaseState> {
  try {
    fs.writeFileSync(LOCAL_DB_PATH, JSON.stringify(DEFAULT_STATE, null, 2), "utf8");
  } catch (e) {}

  if (mongoConnected && mongoClient) {
    try {
      const db = mongoClient.db("kera");
      await db.collection("sectors").deleteMany({});
      await db.collection("tenders").deleteMany({});
      await db.collection("contracts").deleteMany({});
      await db.collection("alerts").deleteMany({});
      await db.collection("finances").deleteMany({});
      await db.collection("procurements").deleteMany({});
      await db.collection("erpContracts").deleteMany({});
      await db.collection("reportTemplates").deleteMany({});

      await db.collection("sectors").insertMany(DEFAULT_STATE.sectors);
      await db.collection("tenders").insertMany(DEFAULT_STATE.tenders);
      await db.collection("contracts").insertMany(DEFAULT_STATE.contracts);
      await db.collection("alerts").insertMany(DEFAULT_STATE.alerts);
      await db.collection("finances").insertOne(DEFAULT_STATE.finances);
      await db.collection("procurements").insertMany(DEFAULT_STATE.procurements);
      await db.collection("erpContracts").insertMany(DEFAULT_STATE.erpContracts);
      
      console.log("[KERA DATABASE] MongoDB restated successfully to factory defaults.");
    } catch (e) {
      console.error("[KERA DATABASE] Fail in MongoDB reset sequence:", e);
    }
  }

  return DEFAULT_STATE;
}
