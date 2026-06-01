import React, { useState, useEffect } from "react";
import {
  Menu, Search, Calendar, SlidersHorizontal, ArrowRight, Hourglass,
  AlertTriangle, Bell, Wallet, FileSpreadsheet, Scale, Home, Plus,
  Sparkles, CheckCircle2, RefreshCw, Info, ChevronRight, X, UserCheck
} from "lucide-react";
import { KeraDataStore } from "./dataStore";
import { DashboardMetrics, KeraTender, KeraContract, KeraAlert } from "./types";
import DashboardCommandCentre from "./components/DashboardCommandCentre";
import { GenericModal, AddTenderForm, AddAlertForm, DraftContractForm } from "./components/Modals";
import ProcurementTracker from "./components/ProcurementTracker";
import ContractTracker from "./components/ContractTracker";
import ReportsTracker from "./components/ReportsTracker";
import AiSearchTab from "./components/AiSearchTab";
import { useAuth } from "./context/AuthContext";

// Instantialise global mutable KeraDataStore
const store = new KeraDataStore();

export default function App() {
  // Authentication state
  const { isAuthenticated, user, isLoading, login, logout } = useAuth();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [loginError, setLoginError] = useState("");
  const [isLoggingIn, setIsLoggingIn] = useState(false);

  // Navigation tabs
  const [activeTab, setActiveTab] = useState<"home" | "procurement_tracker" | "contract_tracker" | "reports" | "ai_search">("home");

  // Dynamic metrics state
  const [fyFilter, setFyFilter] = useState("FY 2024-25");
  const [quarterFilter, setQuarterFilter] = useState<"All" | "Q1" | "Q2" | "Q3" | "Q4">("All");
  const [componentFilter, setComponentFilter] = useState("All");
  const [categoryFilter, setCategoryFilter] = useState("All");
  const [statusFilter, setStatusFilter] = useState("All");
  const [selectedProcurementId, setSelectedProcurementId] = useState<string | null>(null);
  const [metrics, setMetrics] = useState<DashboardMetrics>(store.getMetrics("All", "FY 2024-25"));

  // Search parameters (applied to details tables)
  const [searchTerm, setSearchTerm] = useState("");
  const [searchOpen, setSearchOpen] = useState(false);
  const [activeToast, setActiveToast] = useState<string | null>(null);

  // Profile overlay modal
  const [profileOpen, setProfileOpen] = useState(false);

  // Modal control triggers
  const [isAddOpen, setIsAddOpen] = useState(false);
  const [addFormType, setAddFormType] = useState<"tender" | "alert" | "contract">("tender");
  const [contractStatusTab, setContractStatusTab] = useState<"signed" | "terminated">("signed");

  // Cash / Budget Reallocator Simulation states
  const [allocationFrom, setAllocationFrom] = useState("Component 3");
  const [allocationTo, setAllocationTo] = useState("Component 1");
  const [reallocateValue, setReallocateValue] = useState("50");

  // Keep state sync with data store changes
  const updateLocalMetrics = () => {
    setMetrics(store.getMetrics(quarterFilter, fyFilter));
  };

  // Initial fetch from backend MongoDB database on start
  useEffect(() => {
    if (!isAuthenticated) return;
    const initDb = async () => {
      const success = await store.loadFromServer();
      if (success) {
        updateLocalMetrics();
      }
    };
    initDb();
  }, [isAuthenticated]);

  useEffect(() => {
    updateLocalMetrics();
  }, [quarterFilter, fyFilter]);

  // Toast notifier
  const triggerToast = (msg: string) => {
    setActiveToast(msg);
    setTimeout(() => setActiveToast(null), 3500);
  };

  // Operations handlers
  const handleAddTenderSubmit = (tender: Omit<KeraTender, "id" | "dateUpdated">) => {
    store.addTender(tender);
    updateLocalMetrics();
    triggerToast(`Successfully published ${tender.packageNumber} Tender! Connected alerts generated.`);
  };

  const handleAddAlertSubmit = (alert: Omit<KeraAlert, "id">) => {
    store.addAlert(alert);
    updateLocalMetrics();
    triggerToast(`Broadcast Alert launched for ${alert.packageNumber}!`);
  };

  const handleAddContractSubmit = (contract: Omit<KeraContract, "id">) => {
    store.addContract(contract);
    updateLocalMetrics();
    triggerToast(`New World Bank Agreement signed with ${contract.contractor}!`);
  };

  const handleResolveAlert = (alertId: string, alertTitle: string) => {
    store.alerts = store.alerts.filter(a => a.id !== alertId);
    store.save();
    updateLocalMetrics();
    triggerToast(`Resolved and dismissed bottleneck: "${alertTitle}"`);
  };

  const handleSignTenderContract = (tender: KeraTender, contractor: string) => {
    // Transition tender to Signed
    const index = store.tenders.findIndex(t => t.id === tender.id);
    if (index !== -1) {
      store.tenders[index].status = "Signed";
    }

    // Insert into contracts
    const newContract: KeraContract = {
      id: "c_" + Date.now(),
      packageNumber: tender.packageNumber,
      title: tender.title,
      contractor: contractor || "Standard Government Partner",
      value: tender.cost,
      dateSigned: new Date().toISOString().split("T")[0],
      status: "In Progress",
      sector: tender.sector,
      progressPercentage: 15
    };
    store.contracts.unshift(newContract);

    // Automatically dismiss appropriate planning/evaluation alerts
    store.alerts = store.alerts.filter(a => a.packageNumber !== tender.packageNumber);

    store.save();
    updateLocalMetrics();
    triggerToast(`Tender ${tender.packageNumber} signed successfully into an active contract with ${contractor}!`);
  };

  const handleTriggerReallocate = () => {
    const val = parseFloat(reallocateValue);
    if (isNaN(val) || val <= 0) return;

    const fromSec = store.sectors.findIndex(s => s.name === allocationFrom);
    const toSec = store.sectors.findIndex(s => s.name === allocationTo);

    if (fromSec !== -1 && toSec !== -1 && fromSec !== toSec) {
      if (store.sectors[fromSec].allocated < val) {
        triggerToast(`Insufficient unallocated reserves in ${allocationFrom}!`);
        return;
      }
      store.sectors[fromSec].allocated -= val;
      store.sectors[toSec].allocated += val;
      store.save();
      updateLocalMetrics();
      triggerToast(`Reallocated ₹ ${val} Cr successfully from ${allocationFrom} to ${allocationTo}!`);
    } else {
      triggerToast("Cannot reallocate within the same sector.");
    }
  };

  const handleResetToSeeds = async () => {
    await store.resetToDefault();
    updateLocalMetrics();
    triggerToast("Dashboard data restored to default KERA standards.");
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoggingIn(true);
    setLoginError("");
    try {
      const res = await fetch("/api/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, password }),
        credentials: "include",
      });
      const data = await res.json();
      if (res.ok && data.success) {
        login(username);
      } else {
        setLoginError(data.error || "Login failed");
      }
    } catch (err) {
      setLoginError("Could not connect to server");
    } finally {
      setIsLoggingIn(false);
    }
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
        <div className="flex flex-col items-center gap-4">
          <div className="w-10 h-10 border-4 border-primary/30 border-t-primary rounded-full animate-spin"></div>
          <p className="text-sm font-bold text-slate-500 uppercase tracking-widest">Checking Authorization...</p>
        </div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
        <form onSubmit={handleLogin} className="bg-white p-8 rounded-2xl shadow-xl w-full max-w-sm space-y-5 border border-slate-100">
          <div className="text-center mb-6">
            <h1 className="font-display text-3xl font-extrabold text-primary tracking-tight">KERA</h1>
            <p className="text-xs text-slate-500 font-bold uppercase tracking-widest mt-1">Secure Executive Access</p>
          </div>
          {loginError && <div className="text-xs font-medium text-red-600 bg-red-50/80 p-3 rounded-xl border border-red-100">{loginError}</div>}
          <div className="space-y-1">
            <label className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">Username</label>
            <input type="text" value={username} onChange={e => setUsername(e.target.value)} className="w-full bg-slate-50 border border-slate-200 rounded-xl p-3 text-sm focus:outline-none focus:ring-2 focus:ring-primary/50 transition-all font-medium text-slate-800" required />
          </div>
          <div className="space-y-1">
            <label className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">Password</label>
            <input type="password" value={password} onChange={e => setPassword(e.target.value)} className="w-full bg-slate-50 border border-slate-200 rounded-xl p-3 text-sm focus:outline-none focus:ring-2 focus:ring-primary/50 transition-all font-medium text-slate-800" required />
          </div>
          <button type="submit" disabled={isLoggingIn} className="w-full bg-primary hover:bg-primary-container text-white font-bold py-3.5 rounded-xl mt-6 transition-all disabled:opacity-50 cursor-pointer text-sm shadow-md shadow-primary/20">
            {isLoggingIn ? "Authenticating Connection..." : "Login to Dashboard"}
          </button>
        </form>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 font-sans flex flex-col md:flex-row">

      {/* Toast Alert popups */}
      {activeToast && (
        <div className="fixed top-20 right-6 z-110 bg-slate-900 text-white rounded-lg px-4 py-3 shadow-2xl border border-white/10 flex items-center gap-3 animate-bounce">
          <Sparkles className="w-4 h-4 text-emerald-400" />
          <span className="text-xs font-semibold">{activeToast}</span>
        </div>
      )}

      {/* Primary Left Navigation Rail / Sidebar (Visible on Desktop / MD+) */}
      <aside className="hidden md:flex md:w-64 flex-col bg-white text-slate-800 border-r border-slate-200 flex-shrink-0 font-sans">
        {/* Brand Banner */}
        <div className="px-6 py-5 border-b border-slate-200 flex flex-col gap-1.5">
          <div className="flex items-center gap-2">
            <span className="bg-primary w-2 h-2 rounded-full inline-block animate-pulse"></span>
            <span className="text-xs font-mono font-bold tracking-widest text-primary">KERA</span>
          </div>
          <h2 className="text-lg font-display font-semibold tracking-tight text-slate-900 leading-tight">Project Dashboard</h2>
          <p className="text-[10px] text-slate-400 font-medium">Kerala Climate Resilient Agri-Value Chain Modernization (KERA) Project</p>
        </div>

        {/* System Navigation Items */}
        <nav className="flex-1 px-4 py-6 space-y-1 font-sans">
          <button
            onClick={() => setActiveTab("home")}
            className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${activeTab === "home" ? "bg-primary/10 text-primary border-l-2 border-primary pl-2.5" : "text-slate-600 hover:bg-slate-50"}`}
          >
            <Home className="w-4 h-4" />
            Dashboard
          </button>

          <button
            onClick={() => setActiveTab("procurement_tracker")}
            className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${activeTab === "procurement_tracker" ? "bg-primary/10 text-primary border-l-2 border-primary pl-2.5" : "text-slate-600 hover:bg-slate-50"}`}
          >
            <FileSpreadsheet className="w-4 h-4" />
            Procurement Tracker
          </button>

          <button
            onClick={() => setActiveTab("contract_tracker")}
            className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${activeTab === "contract_tracker" ? "bg-primary/10 text-primary border-l-2 border-primary pl-2.5" : "text-slate-600 hover:bg-slate-50"}`}
          >
            <Scale className="w-4 h-4" />
            Contract Tracker (ERP)
          </button>

          <button
            onClick={() => setActiveTab("reports")}
            className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${activeTab === "reports" ? "bg-primary/10 text-primary border-l-2 border-primary pl-2.5" : "text-slate-600 hover:bg-slate-50"}`}
          >
            <SlidersHorizontal className="w-4 h-4" />
            Audit & Reports Console
          </button>

          <button
            onClick={() => setActiveTab("ai_search")}
            className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${activeTab === "ai_search" ? "bg-primary/10 text-primary border-l-2 border-primary pl-2.5" : "text-slate-600 hover:bg-slate-50"}`}
          >
            <Sparkles className="w-4 h-4 text-emerald-550" />
            AI Search
          </button>
        </nav>

        {/* Footer Admin controls */}
        <div className="p-4 border-t border-slate-200/80 space-y-2">
          <button
            onClick={handleResetToSeeds}
            className="w-full flex items-center justify-center gap-2 border border-slate-200 hover:border-slate-300 bg-slate-50 hover:bg-slate-100 py-2 rounded text-[10px] font-mono whitespace-nowrap cursor-pointer text-slate-600 font-semibold"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            REVERT DATA SEEDS
          </button>
          <div className="text-center text-[9px] text-slate-400 font-mono">
            KERA BOARD v1.4 • FY25
          </div>
        </div>
      </aside>

      {/* Main Content Space */}
      <section className="flex-1 flex flex-col min-w-0 pb-20 md:pb-6">

        {/* Top App Bar Header */}
        <header className="sticky top-0 z-50 bg-white border-b border-slate-200 flex justify-between items-center w-full px-4 md:px-8 py-3.5 shadow-xs">
          <div className="flex items-center gap-3">
            <Menu className="w-5 h-5 text-primary md:hidden cursor-pointer" onClick={() => triggerToast("Use the bottom navigational tabs on mobile view.")} />
            <div>
              <h1 className="font-display text-lg md:text-xl font-extrabold text-primary tracking-tight">KERA</h1>
              <span className="hidden md:block text-[10px] text-slate-400 uppercase tracking-wider font-bold">Kerala Climate Resilient Agri-Value Chain Modernization (KERA) Project</span>
            </div>
          </div>

          <div className="flex items-center gap-5">
            {/* Search toggler */}
            <div className="relative flex items-center">
              {searchOpen && (
                <input
                  type="text"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder="Filter active records..."
                  className="bg-slate-100 border border-slate-200 text-xs text-primary rounded-lg pl-3 pr-8 py-1.5 w-44 md:w-56 focus:outline-none focus:ring-1 focus:ring-primary inline-block mr-2 animate-in slide-in-from-right-3"
                />
              )}
              <button
                onClick={() => setSearchOpen(!searchOpen)}
                className="text-slate-500 hover:text-primary transition-colors cursor-pointer p-1.5 rounded-full hover:bg-slate-100"
              >
                <Search className="w-4 h-4" />
              </button>
            </div>

            {/* Profile Inspector click-card */}
            <div className="relative">
              <button
                onClick={() => setProfileOpen(!profileOpen)}
                className="w-9 h-9 rounded-full bg-primary flex items-center justify-center overflow-hidden border-2 border-primary/10 hover:border-emerald-500 transition-all cursor-pointer"
              >
                <img
                  alt="Executive User Profile"
                  className="w-full h-full object-cover"
                  src="https://lh3.googleusercontent.com/aida-public/AB6AXuCEV3f4jDYa3ohuv7upxyiQ5ukwKW8uxMNNvh39ELn5X4ypJPSwFEpta8UNzUC3saJNpP65lwaHAWOCGGUE5fE1yo-2mvVisrrnsQoWu3wc4r2H3gWQgP6dyf3fi29qyCARnmAzpMPYFLRdgMy7Xc09GbEHfDrBNSrP304NyomqduAxakNdac6apUkkVyGoK72rTQ1XWkj36o2eqOrw5Sia0BMRNRHInicD9J0B20Pi7BLf8s5ZX2I-_3RY4Gj8c7tW8A8azTviPCQ"
                />
              </button>

              {/* Profile Card Overlay */}
              {profileOpen && (
                <div className="absolute right-0 mt-3 w-72 bg-white rounded-xl shadow-2xl border border-slate-200 p-5 z-80 text-slate-800 animate-in fade-in slide-in-from-top-2">
                  <div className="flex justify-between items-start mb-3">
                    <h4 className="font-display font-medium text-xs font-bold text-slate-400 capitalize">Account Access Granted</h4>
                    <button onClick={() => setProfileOpen(false)} className="text-slate-400 hover:text-slate-600">
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <div className="flex gap-3 pb-3 border-b border-slate-100">
                    <img
                      className="w-12 h-12 rounded-full object-cover border border-slate-200"
                      src="https://lh3.googleusercontent.com/aida-public/AB6AXuCEV3f4jDYa3ohuv7upxyiQ5ukwKW8uxMNNvh39ELn5X4ypJPSwFEpta8UNzUC3saJNpP65lwaHAWOCGGUE5fE1yo-2mvVisrrnsQoWu3wc4r2H3gWQgP6dyf3fi29qyCARnmAzpMPYFLRdgMy7Xc09GbEHfDrBNSrP304NyomqduAxakNdac6apUkkVyGoK72rTQ1XWkj36o2eqOrw5Sia0BMRNRHInicD9J0B20Pi7BLf8s5ZX2I-_3RY4Gj8c7tW8A8azTviPCQ"
                    />
                    <div>
                      <h4 className="font-display font-bold text-sm text-primary">{user?.username || "Admin User"}</h4>
                      <p className="text-[10px] text-slate-500 uppercase tracking-wider font-semibold">Procurement Assistant</p>
                      <p className="text-[10px] text-secondary">World Bank Agriculture Mission</p>
                    </div>
                  </div>
                  <div className="pt-3 space-y-1.5 text-[11px] text-slate-600 font-sans mb-4">
                    <div className="flex justify-between">
                      <span className="font-medium">Scope:</span>
                      <span className="font-mono text-primary font-bold">Statewide Command Access</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="font-medium">Active Zone:</span>
                      <span className="font-mono">Trivandrum State Secretariat</span>
                    </div>
                  </div>
                  
                  <button
                    onClick={logout}
                    className="w-full flex items-center justify-center gap-2 border border-red-200 hover:border-red-300 bg-red-50 hover:bg-red-100 text-red-600 py-2 rounded text-[10px] font-bold whitespace-nowrap cursor-pointer transition-colors"
                  >
                    LOGOUT FROM SESSION
                  </button>

                </div>
              )}
            </div>
          </div>
        </header>



        {/* Primary Page Content Wrapper */}
        <div className="flex-1 px-4 md:px-8 py-6 space-y-6 overflow-y-auto">

          {/* HOME PANEL */}
          {activeTab === "home" && (
            <DashboardCommandCentre
              store={store}
              fyFilter={fyFilter}
              setFyFilter={setFyFilter}
              quarterFilter={quarterFilter}
              setQuarterFilter={setQuarterFilter}
              componentFilter={componentFilter}
              setComponentFilter={setComponentFilter}
              categoryFilter={categoryFilter}
              setCategoryFilter={setCategoryFilter}
              statusFilter={statusFilter}
              setStatusFilter={setStatusFilter}
              searchTerm={searchTerm}
              setSearchTerm={setSearchTerm}
              onNavigateToTab={setActiveTab}
              triggerToast={triggerToast}
              onSelectProcurementId={setSelectedProcurementId}
            />
          )}

          {/* PROCUREMENT TRACKER TAB */}
          {activeTab === "procurement_tracker" && (
            <ProcurementTracker
              store={store}
              triggerToast={triggerToast}
              selectedProcurementId={selectedProcurementId}
              onSelectProcurementId={setSelectedProcurementId}
            />
          )}

          {/* CONTRACT TRACKER TAB */}
          {activeTab === "contract_tracker" && (
            <ContractTracker store={store} triggerToast={triggerToast} />
          )}

          {/* REPORTS TRACKER TAB */}
          {activeTab === "reports" && (
            <ReportsTracker store={store} triggerToast={triggerToast} />
          )}

          {/* AI SEARCH & COGNITIVE REPORTING TAB */}
          {activeTab === "ai_search" && (
            <AiSearchTab store={store} triggerToast={triggerToast} />
          )}

        </div>

      </section>

      {/* Floating Action Button (FAB) (Visible in bottom-right floor) */}
      <div className="fixed right-6 bottom-20 md:bottom-8 z-40">
        <button
          onClick={() => {
            setAddFormType("tender"); // default
            setIsAddOpen(true);
          }}
          className="w-14 h-14 bg-primary text-emerald-400 hover:text-white hover:scale-105 active:scale-95 text-white rounded-full flex items-center justify-center shadow-2xl cursor-pointer hover:bg-primary-container z-40 transition-all ring-4 ring-emerald-500/10"
        >
          <Plus className="w-7 h-7" />
        </button>
      </div>

      {/* Reusable Form Modals */}
      <GenericModal
        isOpen={isAddOpen}
        onClose={() => setIsAddOpen(false)}
        title={addFormType === "tender" ? "Initiate New KERA Tender" : addFormType === "alert" ? "Launch Critical Alert Broadcast" : "Execute World Bank Agreement"}
      >
        {/* Toggle form type picker inside the modal to maximize executive control */}
        <div className="flex bg-slate-100 p-1 rounded-lg gap-1 border border-slate-200 mb-4 select-none">
          <button
            type="button"
            onClick={() => setAddFormType("tender")}
            className={`flex-1 text-center py-1.5 text-[10px] font-bold rounded cursor-pointer transition-all ${addFormType === "tender" ? "bg-white text-primary shadow-xs" : "text-slate-500 hover:text-primary"}`}
          >
            Tender
          </button>
          <button
            type="button"
            onClick={() => setAddFormType("alert")}
            className={`flex-1 text-center py-1.5 text-[10px] font-bold rounded cursor-pointer transition-all ${addFormType === "alert" ? "bg-white text-primary shadow-xs" : "text-slate-500 hover:text-primary"}`}
          >
            Alert
          </button>
          <button
            type="button"
            onClick={() => setAddFormType("contract")}
            className={`flex-1 text-center py-1.5 text-[10px] font-bold rounded cursor-pointer transition-all ${addFormType === "contract" ? "bg-white text-primary shadow-xs" : "text-slate-500 hover:text-primary"}`}
          >
            Contract
          </button>
        </div>

        {addFormType === "tender" && (
          <AddTenderForm onClose={() => setIsAddOpen(false)} onSubmit={handleAddTenderSubmit} />
        )}
        {addFormType === "alert" && (
          <AddAlertForm onClose={() => setIsAddOpen(false)} onSubmit={handleAddAlertSubmit} />
        )}
        {addFormType === "contract" && (
          <DraftContractForm onClose={() => setIsAddOpen(false)} onSubmit={handleAddContractSubmit} />
        )}
      </GenericModal>



    </div>
  );
}
