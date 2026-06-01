import React, { useState } from "react";
import { X, Send, AlertOctagon, HelpCircle, HardHat, FileText, CheckCircle } from "lucide-react";
import { KeraTender, KeraAlert, KeraContract } from "../types";

interface GenericModalProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  children: React.ReactNode;
}

export function GenericModal({ isOpen, onClose, title, children }: GenericModalProps) {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-100 flex items-center justify-center p-4 bg-primary/40 backdrop-blur-xs font-sans">
      <div className="bg-white rounded-xl shadow-2xl border border-slate-200 w-full max-w-md overflow-hidden animate-in fade-in zoom-in-95 duration-200">
        
        {/* Header */}
        <div className="bg-primary px-5 py-4 flex justify-between items-center text-white">
          <h3 className="font-display font-bold text-base tracking-tight">{title}</h3>
          <button 
            onClick={onClose}
            className="p-1.5 rounded-full hover:bg-white/10 text-white/80 hover:text-white transition-all cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Form Body */}
        <div className="p-6">{children}</div>
      </div>
    </div>
  );
}

// Subcomponent: Add Tender Form
interface AddTenderFormProps {
  onClose: () => void;
  onSubmit: (tender: Omit<KeraTender, "id" | "dateUpdated">) => void;
}

export function AddTenderForm({ onClose, onSubmit }: AddTenderFormProps) {
  const [pkgNum, setPkgNum] = useState("Pkg #");
  const [title, setTitle] = useState("");
  const [sector, setSector] = useState<any>("Component 1");
  const [status, setStatus] = useState<any>("Planning");
  const [cost, setCost] = useState("");
  const [errorCode, setErrorCode] = useState("");

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!pkgNum || pkgNum === "Pkg #" || !title || !cost) {
      setErrorCode("All fields are required.");
      return;
    }
    const costNum = parseFloat(cost);
    if (isNaN(costNum) || costNum <= 0) {
      setErrorCode("Please supply a valid post cost value.");
      return;
    }

    onSubmit({
      packageNumber: pkgNum,
      title,
      sector,
      status,
      cost: costNum,
    });
    onClose();
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4 text-slate-800">
      {errorCode && (
        <div className="p-3 bg-red-50 border border-red-200 text-xs text-red-600 rounded">
          {errorCode}
        </div>
      )}

      <div>
        <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-1">Package / Code</label>
        <input 
          type="text" 
          value={pkgNum} 
          onChange={e => setPkgNum(e.target.value)} 
          placeholder="e.g. Pkg #48" 
          className="w-full border border-slate-200 rounded px-3 py-2 text-sm focus:outline-emerald-500"
          required
        />
      </div>

      <div>
        <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-1">Operational Title</label>
        <input 
          type="text" 
          value={title} 
          onChange={e => setTitle(e.target.value)} 
          placeholder="e.g. Hill Highway Flood Resilient Walls" 
          className="w-full border border-slate-200 rounded px-3 py-2 text-sm focus:outline-emerald-500"
          required
        />
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-1">Sectors</label>
          <select 
            value={sector} 
            onChange={e => setSector(e.target.value)}
            className="w-full border border-slate-200 rounded px-3 py-2 text-sm bg-white"
          >
            <option value="Component 1">Component 1</option>
            <option value="Component 2">Component 2</option>
            <option value="Component 3">Component 3</option>
            <option value="Component 4">Component 4</option>
          </select>
        </div>
        <div>
          <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-1">Status</label>
          <select 
            value={status} 
            onChange={e => setStatus(e.target.value)}
            className="w-full border border-slate-200 rounded px-3 py-2 text-sm bg-white"
          >
            <option value="Planning">Planning</option>
            <option value="Live">Live Bidding</option>
            <option value="Evaluation">Evaluation</option>
          </select>
        </div>
      </div>

      <div>
        <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-1">Estimated Cost (₹ Cr)</label>
        <input 
          type="number" 
          value={cost} 
          onChange={e => setCost(e.target.value)} 
          placeholder="e.g. 145" 
          className="w-full border border-slate-200 rounded px-3 py-2 text-sm focus:outline-emerald-500"
          required
        />
        {cost && !isNaN(Number(cost)) && (
          <p className="text-[10px] font-mono font-bold text-slate-500 mt-1">
            ≈ $ {(Number(cost) * 0.1205).toFixed(2)}M USD equivalent
          </p>
        )}
      </div>

      <div className="flex gap-2 justify-end pt-3 border-t border-slate-100">
        <button 
          type="button" 
          onClick={onClose}
          className="px-4 py-2 text-xs border border-slate-200 rounded hover:bg-slate-50 cursor-pointer font-semibold"
        >
          Cancel
        </button>
        <button 
          type="submit"
          className="px-4 py-2 text-xs bg-primary hover:bg-primary-container text-white rounded cursor-pointer font-bold flex items-center gap-1.5"
        >
          <Send className="w-3.5 h-3.5" />
          Publish Tender
        </button>
      </div>
    </form>
  );
}

// Subcomponent: Add Alert Form
interface AddAlertFormProps {
  onClose: () => void;
  onSubmit: (alert: Omit<KeraAlert, "id">) => void;
}

export function AddAlertForm({ onClose, onSubmit }: AddAlertFormProps) {
  const [type, setType] = useState<any>("CRITICAL");
  const [title, setTitle] = useState("");
  const [pkgNumber, setPkgNumber] = useState("");
  const [packageTitle, setPackageTitle] = useState("");
  const [detail, setDetail] = useState("");
  const [timeLabel, setTimeLabel] = useState("Just added");

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title || !pkgNumber || !packageTitle || !detail) return;

    onSubmit({
      type,
      title,
      packageNumber: pkgNumber,
      packageTitle,
      detail,
      timeLabel,
    });
    onClose();
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4 text-slate-800">
      <div>
        <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-1">Issue Severity</label>
        <select 
          value={type} 
          onChange={e => setType(e.target.value)}
          className="w-full border border-slate-200 rounded px-3 py-2 text-sm bg-white"
        >
          <option value="CRITICAL">🔥 CRITICAL</option>
          <option value="OVERDUE">⏱️ OVERDUE</option>
          <option value="WARNING">⚠️ WARNING</option>
          <option value="INFO">ℹ️ INFO</option>
        </select>
      </div>

      <div>
        <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-1">Alert Title</label>
        <input 
          type="text" 
          value={title} 
          onChange={e => setTitle(e.target.value)} 
          placeholder="e.g. Audit Discrepancy Found" 
          className="w-full border border-slate-200 rounded px-3 py-2 text-sm"
          required
        />
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-1">Pkg Code</label>
          <input 
            type="text" 
            value={pkgNumber} 
            onChange={e => setPkgNumber(e.target.value)} 
            placeholder="e.g. Pkg #04" 
            className="w-full border border-slate-200 rounded px-3 py-2 text-sm-0"
            required
          />
        </div>
        <div>
          <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-1">Delay Duration</label>
          <input 
            type="text" 
            value={timeLabel} 
            onChange={e => setTimeLabel(e.target.value)} 
            placeholder="e.g. 5 days overdue" 
            className="w-full border border-slate-200 rounded px-3 py-2 text-sm"
            required
          />
        </div>
      </div>

      <div>
        <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-1">Package Title Connection</label>
        <input 
          type="text" 
          value={packageTitle} 
          onChange={e => setPackageTitle(e.target.value)} 
          placeholder="e.g. Canal Solar Extension" 
          className="w-full border border-slate-200 rounded px-3 py-2 text-sm"
          required
        />
      </div>

      <div>
        <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-1">Detailed Explanation</label>
        <textarea 
          value={detail} 
          onChange={e => setDetail(e.target.value)} 
          placeholder="Detailed description of the impediment and corrective action..." 
          className="w-full border border-slate-200 rounded px-3 py-2 text-sm h-20"
          required
        />
      </div>

      <div className="flex gap-2 justify-end pt-3 border-t border-slate-100">
        <button 
          type="button" 
          onClick={onClose}
          className="px-4 py-2 text-xs border border-slate-200 rounded hover:bg-slate-50 cursor-pointer font-semibold"
        >
          Cancel
        </button>
        <button 
          type="submit"
          className="px-4 py-2 text-xs bg-red-650 bg-red-600 hover:bg-red-700 text-white rounded cursor-pointer font-bold flex items-center gap-1.5"
        >
          <AlertOctagon className="w-3.5 h-3.5" />
          Broadcast Alert
        </button>
      </div>
    </form>
  );
}

// Subcomponent: Draft Contract Agreement Form
interface DraftContractFormProps {
  onClose: () => void;
  onSubmit: (contract: Omit<KeraContract, "id">) => void;
}

export function DraftContractForm({ onClose, onSubmit }: DraftContractFormProps) {
  const [pkgNum, setPkgNum] = useState("Pkg #");
  const [title, setTitle] = useState("");
  const [contractor, setContractor] = useState("");
  const [value, setValue] = useState("");
  const [sector, setSector] = useState<any>("Component 1");
  const [progress, setProgress] = useState("10");

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!pkgNum || !title || !contractor || !value) return;

    onSubmit({
      packageNumber: pkgNum,
      title,
      contractor,
      value: parseFloat(value) || 20,
      dateSigned: new Date().toISOString().split("T")[0],
      status: "In Progress",
      sector,
      progressPercentage: parseInt(progress) || 10,
    });
    onClose();
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4 text-slate-800">
      <div>
        <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-1">Contract / Package Code</label>
        <input 
          type="text" 
          value={pkgNum} 
          onChange={e => setPkgNum(e.target.value)} 
          placeholder="Pkg #44" 
          className="w-full border border-slate-200 rounded px-3 py-2 text-sm"
          required
        />
      </div>

      <div>
        <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-1">Project Agreement Title</label>
        <input 
          type="text" 
          value={title} 
          onChange={e => setTitle(e.target.value)} 
          placeholder="Neyyar Canal Bridge" 
          className="w-full border border-slate-200 rounded px-3 py-2 text-sm"
          required
        />
      </div>

      <div>
        <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-1">Contractor / Industrial Partner</label>
        <input 
          type="text" 
          value={contractor} 
          onChange={e => setContractor(e.target.value)} 
          placeholder="Tata Infrastructure Ltd" 
          className="w-full border border-slate-200 rounded px-3 py-2 text-sm"
          required
        />
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-1">Operational Sector</label>
          <select 
            value={sector} 
            onChange={e => setSector(e.target.value)}
            className="w-full border border-slate-200 rounded px-3 py-2 text-sm bg-white"
          >
            <option value="Component 1">Component 1</option>
            <option value="Component 2">Component 2</option>
            <option value="Component 3">Component 3</option>
            <option value="Component 4">Component 4</option>
          </select>
        </div>

        <div>
          <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-1">Initial Mobilization %</label>
          <input 
            type="number" 
            value={progress} 
            onChange={e => setProgress(e.target.value)} 
            placeholder="10" 
            min="0" max="100"
            className="w-full border border-slate-200 rounded px-3 py-2 text-sm"
            required
          />
        </div>
      </div>

      <div>
        <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-1">Contract Value (₹ Cr)</label>
        <input 
          type="number" 
          value={value} 
          onChange={e => setValue(e.target.value)} 
          placeholder="e.g. 78.4" 
          className="w-full border border-slate-200 rounded px-3 py-2 text-sm"
          required
        />
        {value && !isNaN(Number(value)) && (
          <p className="text-[10px] font-mono font-bold text-slate-500 mt-1">
            ≈ $ {(Number(value) * 0.1205).toFixed(2)}M USD equivalent
          </p>
        )}
      </div>

      <div className="flex gap-2 justify-end pt-3 border-t border-slate-100">
        <button 
          type="button" 
          onClick={onClose}
          className="px-4 py-2 text-xs border border-slate-200 rounded hover:bg-slate-50 cursor-pointer font-semibold"
        >
          Cancel
        </button>
        <button 
          type="submit"
          className="px-4 py-2 text-xs bg-emerald-600 hover:bg-emerald-700 text-white rounded cursor-pointer font-bold flex items-center gap-1.5"
        >
          <CheckCircle className="w-3.5 h-3.5" />
          Execute Contract
        </button>
      </div>
    </form>
  );
}
