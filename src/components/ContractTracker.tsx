import React, { useState } from "react";
import { KeraDataStore } from "../dataStore";
import { KeraERPContract } from "../types";
import ContractDashboard from "./ContractDashboard";
import ContractTrackerTable from "./ContractTrackerTable";
import ContractDetails from "./ContractDetails";

interface ContractTrackerProps {
  store: KeraDataStore;
  triggerToast: (msg: string) => void;
}

// Global contract synchronizer from procurement Awards
export function syncContractsFromProcurements(store: KeraDataStore): boolean {
  let changed = false;
  if (!store || !store.procurements) return false;

  store.procurements.forEach(p => {
    // Case 1: Total Evaluation Tender (not package-wise)
    if (p.evaluationType !== "Package Evaluation") {
      if (p.loaSaved) {
        // Assert sync existence
        const exists = store.erpContracts.some(c => c.procurementId === p.id && !c.packageId);
        if (!exists) {
          const contractType = p.contractType || (p.categoryOfProcurement?.includes("Consultant") ? "Lump Sum" : "Item Rate");
          
          const newContract: KeraERPContract = {
            id: `cont_${p.id}_${Date.now()}`,
            contractNumber: p.loaNumber ? `${p.loaNumber.replace("LOA", "CONT")}` : `KERA/CONT/2026/${p.refNumber.split("/").pop() || "001"}`,
            procurementId: p.id,
            packageName: p.name,
            tenderRefNumber: p.refNumber,
            component: p.component || p.sector || "Component 1",
            categoryOfProcurement: p.categoryOfProcurement || "Goods",
            procurementMethod: p.procurementMethod || "RFQ",
            contractorName: p.contractorName || "Standard Selected Vendor Ltd",
            address: "",
            email: "",
            phone: "",
            contractValue: p.loaAmount || p.loaNegotiatedAmount || p.amount,
            gstAmount: Math.round((p.loaAmount || p.amount) * 0.18),
            totalContractAmount: Math.round((p.loaAmount || p.amount) * 1.18),
            contractType: contractType,
            agreementDate: p.loaDate || new Date().toISOString().split("T")[0],
            startDate: new Date().toISOString().split("T")[0],
            endDate: new Date(Date.now() + 365 * 24 * 60 * 60 * 1000).toISOString().split("T")[0],
            status: "Agreement Pending",
            guaranteeAvailable: false,
            milestones: [],
            deliverables: [],
            payments: [],
            amendments: []
          };
          
          store.erpContracts.unshift(newContract);
          changed = true;
          
          // Add default notification alarm entry in global store
          if (typeof store.addAlert === "function") {
            store.addAlert({
              type: "INFO",
              title: "Tender Contract Initiated",
              packageNumber: p.refNumber,
              packageTitle: p.name,
              detail: `An ERP Contract tracking register has been generated for ${newContract.contractNumber} (${newContract.contractorName})`,
              timeLabel: "Auto Generated"
            });
          }
        }
      }
    } 
    // Case 2: Package Evaluation Tender (individual package-wise contracts)
    else if (p.evaluationType === "Package Evaluation" && p.packages) {
      p.packages.forEach(pkg => {
        if (pkg.loaSaved) {
          const exists = store.erpContracts.some(c => c.procurementId === p.id && c.packageId === pkg.id);
          if (!exists) {
            const contractType = p.contractType || (p.categoryOfProcurement?.includes("Consultant") ? "Lump Sum" : "Item Rate");
            
            const newContract: KeraERPContract = {
              id: `cont_${p.id}_${pkg.id}_${Date.now()}`,
              contractNumber: pkg.loaNumber ? `${pkg.loaNumber.replace("LOA", "CONT")}` : `KERA/CONT/2026/${p.refNumber.split("/").pop() || "001"}/PKG-${pkg.id}`,
              procurementId: p.id,
              packageId: pkg.id,
              packageName: `${p.name} - Package: ${pkg.name}`,
              tenderRefNumber: p.refNumber,
              component: p.component || p.sector || "Component 1",
              categoryOfProcurement: p.categoryOfProcurement || "Goods",
              procurementMethod: p.procurementMethod || "RFQ",
              contractorName: p.contractorName || "L1 Selected Bidder",
              address: "",
              email: "",
              phone: "",
              contractValue: pkg.loaAmount || pkg.loaNegotiatedAmount || pkg.amount || p.amount,
              gstAmount: Math.round((pkg.loaAmount || pkg.amount || p.amount) * 0.18),
              totalContractAmount: Math.round((pkg.loaAmount || pkg.amount || p.amount) * 1.18),
              contractType: contractType,
              agreementDate: pkg.loaDate || new Date().toISOString().split("T")[0],
              startDate: new Date().toISOString().split("T")[0],
              endDate: new Date(Date.now() + 365 * 24 * 60 * 60 * 1000).toISOString().split("T")[0],
              status: "Agreement Pending",
              guaranteeAvailable: false,
              milestones: [],
              deliverables: [],
              payments: [],
              amendments: []
            };

            store.erpContracts.unshift(newContract);
            changed = true;
            
            if (typeof store.addAlert === "function") {
              store.addAlert({
                type: "INFO",
                title: "Package Contract Created",
                packageNumber: p.refNumber,
                packageTitle: `${p.name} (${pkg.name})`,
                detail: `Contract ${newContract.contractNumber} opened for separate package evaluation tracking`,
                timeLabel: "Auto Generated"
              });
            }
          }
        }
      });
    }
  });

  if (changed) {
    store.save();
  }
  return changed;
}

export default function ContractTracker({ store, triggerToast }: ContractTrackerProps) {
  // Navigation / active selection
  const [selectedContract, setSelectedContract] = useState<KeraERPContract | null>(null);
  
  // List tracking
  const [contractsList, setContractsList] = useState<KeraERPContract[]>([...store.erpContracts]);

  // Synchronizers
  const handleSyncLogs = () => {
    const isUpdated = syncContractsFromProcurements(store);
    if (isUpdated) {
      setContractsList([...store.erpContracts]);
      triggerToast("Evaluation Award synchronizer synced newly processed LOA items! Contracts registered.");
    } else {
      triggerToast("Contract ledger registry is fully up to date with Procurement Evaluation awards.");
    }
  };

  const handleSaveContractItem = (updated: KeraERPContract) => {
    // 1. Save in global store list
    store.erpContracts = store.erpContracts.map(c => c.id === updated.id ? updated : c);
    store.save();
    
    // 2. Local state refreshing
    setContractsList([...store.erpContracts]);
    setSelectedContract(updated);
  };

  const handleDeleteContractItem = (id: string) => {
    // 1. Audit Log in global store
    const cName = store.erpContracts.find(c => c.id === id)?.packageName || "Unknown Contract";
    const cNum = store.erpContracts.find(c => c.id === id)?.contractNumber || id;
    store.addAlert({
      type: "CRITICAL",
      title: "Contract Audited & Deleted",
      packageNumber: cNum,
      packageTitle: cName,
      detail: `Administrative excision of contract record ${cNum} completed. All sub-ledgers purged from active ERP arrays.`,
      timeLabel: "Just now"
    });

    // 2. Filter list and save
    store.erpContracts = store.erpContracts.filter(c => c.id !== id);
    store.save();

    // 3. Clear selected and reload tracker
    setContractsList([...store.erpContracts]);
    setSelectedContract(null);
    triggerToast(`Contract ${cNum} permanently deleted. Audit trail written.`);
  };

  return (
    <div className="space-y-6">
      
      {/* Title block */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <h1 className="text-xl font-black text-slate-800 tracking-tight leading-none">ERP Contract Tracker Register</h1>
          <p className="text-xs text-slate-450 font-medium font-sans mt-1">
            Automated lifecycle tracking from bid award & letter of intent to milestone deliveries and financial payments.
          </p>
        </div>
      </div>

      {/* RENDER LOGIC */}
      {selectedContract ? (
        <ContractDetails
          contract={selectedContract}
          onBack={() => {
            setSelectedContract(null);
            setContractsList([...store.erpContracts]);
          }}
          onSaveContract={handleSaveContractItem}
          onDeleteContract={handleDeleteContractItem}
          triggerToast={triggerToast}
        />
      ) : (
        <div className="space-y-6 animate-in fade-in duration-100">
          {/* Top Dashboard KPI Metrics */}
          <ContractDashboard 
            contracts={contractsList} 
            onSelectContract={(c) => setSelectedContract(c)}
          />

          {/* Master Registry List Container */}
          <ContractTrackerTable 
            contracts={contractsList}
            onSelectContract={(c) => setSelectedContract(c)}
            onSync={handleSyncLogs}
          />
        </div>
      )}

    </div>
  );
}
