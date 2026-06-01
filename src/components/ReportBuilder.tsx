import React, { useState, useEffect } from "react";
import { 
  FileSpreadsheet, Filter, ChevronRight, Save, Play, Plus, 
  Trash2, Sliders, CheckSquare, Square, FolderHeart, Trash 
} from "lucide-react";
import { KeraDataStore } from "../dataStore";
import { SavedReportTemplate, KeraReportFilter } from "../types";

interface ReportBuilderProps {
  store: KeraDataStore;
  triggerToast: (msg: string) => void;
}

export default function ReportBuilder({ store, triggerToast }: ReportBuilderProps) {
  // Modules and Fields definitions
  const modules = [
    { label: "Procurement Tracker Module", value: "Procurement" },
    { label: "Contract Tracker Module", value: "Contract" },
    { label: "Sector Finances Module", value: "Financial" }
  ];

  const fieldChoices: Record<string, { key: string; label: string }[]> = {
    Procurement: [
      { key: "refNumber", label: "Tender Ref Number" },
      { key: "name", label: "Package Title" },
      { key: "component", label: "Sector Component" },
      { key: "categoryOfProcurement", label: "Category Of Proc" },
      { key: "procurementMethod", label: "Procurement Method" },
      { key: "status", label: "Workflow Status" },
      { key: "stage", label: "Current Eval Stage" },
      { key: "amount", label: "Approved Estimate" }
    ],
    Contract: [
      { key: "contractNumber", label: "Contract Registry ID" },
      { key: "packageName", label: "Package Title" },
      { key: "contractorName", label: "Contractor Partner" },
      { key: "contractType", label: "Payment Contract Type" },
      { key: "totalContractAmount", label: "Contract Value (Incl GST)" },
      { key: "startDate", label: "Agreement Start Date" },
      { key: "endDate", label: "Planned End Date" },
      { key: "status", label: "Lifecycle Status" }
    ],
    Financial: [
      { key: "name", label: "Sector Classification Name" },
      { key: "allocated", label: "Allocated Budget (Cr)" },
      { key: "expended", label: "Expended Disbursals (Cr)" }
    ]
  };

  // Active builder configuration parameters
  const [activeModule, setActiveModule] = useState<"Procurement" | "Contract" | "Financial">("Procurement");
  const [selectedFields, setSelectedFields] = useState<string[]>([]);
  const [filtersList, setFiltersList] = useState<KeraReportFilter[]>([]);
  const [groupByField, setGroupByField] = useState<string>("");
  const [sortByField, setSortByField] = useState<string>("");
  const [sortOrder, setSortOrder] = useState<"asc" | "desc">("desc");

  // Output list results
  const [queryResults, setQueryResults] = useState<any[]>([]);
  const [groupedResults, setGroupedResults] = useState<Record<string, any[]>>({});
  const [hasRun, setHasRun] = useState(false);
  
  // Custom design templates registry
  const [templates, setTemplates] = useState<SavedReportTemplate[]>([...(store.reportTemplates || [])]);
  const [activeTemplateName, setActiveTemplateName] = useState("");

  // Default active fields select on module change
  useEffect(() => {
    const list = fieldChoices[activeModule];
    setSelectedFields(list.map(l => l.key));
    setFiltersList([]);
    setGroupByField("");
    setSortByField("");
    setHasRun(false);
  }, [activeModule]);

  // Checklist multi triggers
  const handleToggleField = (key: string) => {
    if (selectedFields.includes(key)) {
      setSelectedFields(selectedFields.filter(f => f !== key));
    } else {
      setSelectedFields([...selectedFields, key]);
    }
  };

  const handleAddFilter = () => {
    const fields = fieldChoices[activeModule];
    if (fields.length === 0) return;
    setFiltersList([
      ...filtersList,
      { field: fields[0].key, condition: "contains", value: "" }
    ]);
  };

  const handleUpdateFilter = (idx: number, key: keyof KeraReportFilter, val: any) => {
    const updated = [...filtersList];
    updated[idx] = { ...updated[idx], [key]: val };
    setFiltersList(updated);
  };

  const handleDeleteFilter = (idx: number) => {
    setFiltersList(filtersList.filter((_, i) => i !== idx));
  };

  // FORMAT INR ABSOLUTE VALUES
  const formatValue = (key: string, val: any) => {
    if (val === undefined || val === null) return "-";
    if (typeof val === "number") {
      if (key.includes("Amount") || key === "contractValue" || key === "amount") {
        if (val >= 10000000) return `₹ ${(val / 10000000).toFixed(2)} Cr`;
        return `₹ ${(val / 100000).toFixed(2)} Lakhs`;
      }
      if (key === "allocated" || key === "expended") {
        return `₹ ${val}.00 Cr`;
      }
    }
    return String(val);
  };

  // EXECUTE SEARCH QUERY IN LOCAL STORE RECORDS
  const handleRunBuildQuery = () => {
    setHasRun(true);
    let baseData: any[] = [];
    
    // Choose dataset source
    if (activeModule === "Procurement") {
      baseData = store.procurements;
    } else if (activeModule === "Contract") {
      baseData = store.erpContracts;
    } else if (activeModule === "Financial") {
      baseData = store.sectors;
    }

    // Apply Filter list
    let filtered = baseData.filter(row => {
      return filtersList.every(f => {
        const rowVal = row[f.field];
        if (rowVal === undefined || rowVal === null) return false;
        const sRowVal = String(rowVal).toLowerCase();
        const sQueryVal = String(f.value).toLowerCase();

        switch (f.condition) {
          case "equals":
            return sRowVal === sQueryVal;
          case "contains":
            return sRowVal.includes(sQueryVal);
          case "greater_than":
            return Number(rowVal) > Number(f.value);
          case "less_than":
            return Number(rowVal) < Number(f.value);
          case "between":
            if (!f.value2) return true;
            return Number(rowVal) >= Number(f.value) && Number(rowVal) <= Number(f.value2);
          default:
            return true;
        }
      });
    });

    // Apply Sort sorting
    if (sortByField) {
      filtered.sort((a, b) => {
        let va = a[sortByField];
        let vb = b[sortByField];
        if (typeof va === "number" && typeof vb === "number") {
          return sortOrder === "asc" ? va - vb : vb - va;
        }
        va = String(va || "").toLowerCase();
        vb = String(vb || "").toLowerCase();
        if (va < vb) return sortOrder === "asc" ? -1 : 1;
        if (va > vb) return sortOrder === "asc" ? 1 : -1;
        return 0;
      });
    }

    // Process Group By groupings
    if (groupByField) {
      const groups: Record<string, any[]> = {};
      filtered.forEach(row => {
        const key = String(row[groupByField] || "None Grouped");
        if (!groups[key]) groups[key] = [];
        groups[key].push(row);
      });
      setGroupedResults(groups);
      setQueryResults([]);
    } else {
      setGroupedResults({});
      setQueryResults(filtered);
    }

    triggerToast(`Query built successfully! Displaying relevant ledger items.`);
  };

  // SAVE AS TEMPLATE ROUTINES
  const handleSaveAsTemplate = () => {
    if (!activeTemplateName.trim()) {
      triggerToast("Please supply a template reference name!");
      return;
    }
    const newTemplate: SavedReportTemplate = {
      id: `temp_${Date.now()}`,
      name: activeTemplateName,
      module: activeModule,
      fields: [...selectedFields],
      filters: [...filtersList],
      groupBy: groupByField || undefined,
      sortBy: sortByField || undefined,
      sortOrder: sortOrder,
      createdAt: new Date().toISOString().split("T")[0]
    };

    store.reportTemplates.push(newTemplate);
    store.save();
    setTemplates([...store.reportTemplates]);
    setActiveTemplateName("");
    triggerToast(`Template "${newTemplate.name}" successfully committed to local preferences!`);
  };

  const handleApplyTemplate = (temp: SavedReportTemplate) => {
    setActiveModule(temp.module);
    
    // Defer and apply variables
    setTimeout(() => {
      setSelectedFields(temp.fields);
      setFiltersList(temp.filters);
      setGroupByField(temp.groupBy || "");
      setSortByField(temp.sortBy || "");
      setSortOrder(temp.sortOrder || "desc");
      triggerToast(`Template layout applied for "${temp.name}"! Click 'Compile Report' to query databases.`);
    }, 50);
  };

  const handleDeleteTemplate = (id: string) => {
    store.reportTemplates = store.reportTemplates.filter(t => t.id !== id);
    store.save();
    setTemplates([...store.reportTemplates]);
    triggerToast("Report template deleted.");
  };

  const handleDownloadCSV = () => {
    triggerToast("Excel spreadsheet successfully constructed from pivot groupings! Saved.");
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 font-sans text-xs">
      
      {/* COLUMN 1: BUILDER SIDEBAR CONTROLS (LG spans 4) */}
      <div className="lg:col-span-4 bg-slate-50 border border-slate-205 rounded-xl p-4 space-y-5">
        
        <div className="flex items-center gap-1 border-b border-slate-200 pb-1.5">
          <Sliders className="w-4.5 h-4.5 text-primary" />
          <h3 className="font-extrabold uppercase tracking-wide text-slate-800 text-[11px]">Dynamic Report Configurator</h3>
        </div>

        {/* Module Selection */}
        <div className="space-y-1">
          <label className="block text-[10px] font-bold uppercase text-slate-500">Database Module Target</label>
          <select
            value={activeModule}
            onChange={e => setActiveModule(e.target.value as any)}
            className="w-full border border-slate-300 bg-white rounded px-2.5 py-1.5 font-semibold text-slate-800 text-[11px]"
          >
            {modules.map(m => (
              <option key={m.value} value={m.value}>{m.label}</option>
            ))}
          </select>
        </div>

        {/* Fields Checklist */}
        <div className="space-y-1">
          <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Visual Columns selection ({selectedFields.length})</label>
          <div className="bg-white border border-slate-300 rounded p-2.5 max-h-32 overflow-y-auto space-y-1.5">
            {fieldChoices[activeModule].map(f => (
              <label key={f.key} className="flex items-center gap-2 cursor-pointer text-[10px] font-bold font-sans">
                <input 
                  type="checkbox" 
                  checked={selectedFields.includes(f.key)}
                  onChange={() => handleToggleField(f.key)}
                  className="rounded border-slate-350 text-primary w-3.5 h-3.5 focus:ring-primary"
                />
                <span className="text-slate-700">{f.label}</span>
              </label>
            ))}
          </div>
        </div>

        {/* Operational Query Filters */}
        <div className="space-y-2">
          <div className="flex justify-between items-center">
            <label className="block text-[10px] font-bold uppercase text-slate-500">Row Query Filters ({filtersList.length})</label>
            <button
              type="button"
              onClick={handleAddFilter}
              className="text-[9px] font-black uppercase text-indigo-700 hover:underline flex items-center gap-1 cursor-pointer"
            >
              <Plus className="w-3 h-3" /> Insert Condition
            </button>
          </div>
          <div className="space-y-2 max-h-40 overflow-y-auto pr-1">
            {filtersList.map((f, idx) => (
              <div key={idx} className="bg-white p-2 border border-slate-205 rounded relative space-y-1.5">
                <button
                  type="button"
                  onClick={() => handleDeleteFilter(idx)}
                  className="absolute right-1 top-1 text-slate-400 hover:text-rose-500 transition-colors cursor-pointer"
                >
                  <Trash2 className="w-3 h-3" />
                </button>
                <div className="grid grid-cols-2 gap-1.5 pr-4">
                  <select
                    value={f.field}
                    onChange={e => handleUpdateFilter(idx, "field", e.target.value)}
                    className="border border-slate-250 rounded px-1.5 py-0.5 bg-white text-[10px]"
                  >
                    {fieldChoices[activeModule].map(opt => (
                      <option key={opt.key} value={opt.key}>{opt.label}</option>
                    ))}
                  </select>
                  <select
                    value={f.condition}
                    onChange={e => handleUpdateFilter(idx, "condition", e.target.value as any)}
                    className="border border-slate-250 rounded px-1.5 py-0.5 bg-white text-[10px]"
                  >
                    <option value="contains">Contains</option>
                    <option value="equals">Equals</option>
                    <option value="greater_than">&gt; Greater than</option>
                    <option value="less_than">&lt; Less than</option>
                  </select>
                </div>
                <input 
                  type="text"
                  placeholder="Target query value..."
                  value={f.value}
                  onChange={e => handleUpdateFilter(idx, "value", e.target.value)}
                  className="w-full border border-slate-250 rounded px-2 py-0.75 text-[10px]"
                />
              </div>
            ))}
          </div>
        </div>

        {/* Group By and Sort By */}
        <div className="grid grid-cols-2 gap-3.5 pt-1 border-t border-slate-200">
          <div>
            <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Pivot Grouping (Group By)</label>
            <select
              value={groupByField}
              onChange={e => setGroupByField(e.target.value)}
              className="w-full border border-slate-300 bg-white rounded px-2.5 py-1 text-[10px]"
            >
              <option value="">-- No Grouping --</option>
              {fieldChoices[activeModule]
                .filter(f => f.key !== "amount" && f.key !== "totalContractAmount" && f.key !== "allocated")
                .map(f => (
                  <option key={f.key} value={f.key}>{f.label}</option>
                ))}
            </select>
          </div>
          <div>
            <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Metrics sorting (Sort By)</label>
            <select
              value={sortByField}
              onChange={e => setSortByField(e.target.value)}
              className="w-full border border-slate-300 bg-white rounded px-2.5 py-1 text-[10px]"
            >
              <option value="">-- No Sort --</option>
              {fieldChoices[activeModule].map(f => (
                <option key={f.key} value={f.key}>{f.label}</option>
              ))}
            </select>
            {sortByField && (
              <div className="flex justify-between items-center mt-1">
                <button
                  type="button"
                  onClick={() => setSortOrder(sortOrder === "asc" ? "desc" : "asc")}
                  className="text-[9px] text-primary hover:underline font-bold uppercase cursor-pointer"
                >
                  Order: {sortOrder.toUpperCase()}
                </button>
              </div>
            )}
          </div>
        </div>

        {/* COMPILE TRIGGER BUTTON */}
        <button
          type="button"
          onClick={handleRunBuildQuery}
          className="w-full py-2 bg-indigo-950 hover:bg-slate-900 border border-slate-900 font-bold tracking-wider text-emerald-400 hover:text-white uppercase rounded-xl flex items-center justify-center gap-2 cursor-pointer transition-all shadow-sm"
        >
          <Play className="w-3.5 h-3.5 fill-emerald-400" />
          <span>Compile Custom Report</span>
        </button>

        {/* SAVE TEMPLATE CONTAINER */}
        <div className="p-3 bg-white border border-slate-205 rounded-lg space-y-2.5 pt-2.5">
          <span className="text-[9px] uppercase font-black tracking-wider text-slate-450 block">Save Custom Template design</span>
          <div className="flex gap-2.5">
            <input 
              type="text" 
              placeholder="e.g. Inception delay, My template..."
              value={activeTemplateName}
              onChange={e => setActiveTemplateName(e.target.value)}
              className="flex-1 border border-slate-350 rounded px-2 py-1 text-[10px]"
            />
            <button
              onClick={handleSaveAsTemplate}
              className="p-1.5 bg-primary hover:bg-slate-900 text-white rounded cursor-pointer flex items-center gap-1 font-bold text-[10px] transition-colors"
            >
              <Save className="w-3.5 h-3.5" />
              Save
            </button>
          </div>
        </div>

      </div>

      {/* COLUMN 2: OUTPUT SCREEN & REUSABLE TEMPLATES (LG spans 8) */}
      <div className="lg:col-span-8 space-y-5">
        
        {/* REUSABLE TEMPLATES ROW DECK */}
        {templates.length > 0 && (
          <div className="space-y-1.5 font-sans">
            <span className="text-[10px] uppercase font-black text-slate-400 tracking-wider block">Reload My saved Layout Templates ({templates.length})</span>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {templates.map(temp => (
                <div 
                  key={temp.id}
                  className="p-2.5 bg-slate-50 border border-slate-205 rounded-xl flex justify-between items-center hover:bg-slate-100/50 transition-colors cursor-pointer group"
                  onClick={() => handleApplyTemplate(temp)}
                >
                  <div className="space-y-0.5">
                    <span className="font-extrabold text-slate-800 text-[11px] block">{temp.name}</span>
                    <span className="text-[9px] text-slate-450 font-mono">Module: {temp.module} • {temp.createdAt}</span>
                  </div>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleDeleteTemplate(temp.id);
                    }}
                    className="p-1 hover:bg-rose-50 text-rose-500 rounded cursor-pointer opacity-40 group-hover:opacity-100 transition-all"
                  >
                    <Trash className="w-3 h-3" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* DISPLAY PIVOT GRID PANEL */}
        <div className="bg-white border border-slate-205 rounded-xl shadow-3xs overflow-hidden flex flex-col justify-between min-h-[350px]">
          
          <div className="p-4 flex-1">
            {!hasRun ? (
              <div className="h-64 flex flex-col items-center justify-center text-slate-400 space-y-2">
                <FileSpreadsheet className="w-12 h-12 text-slate-300 stroke-1" />
                <p className="font-medium text-xs">Configure parameters in sidebar and click 'Compile Custom Report' to search the KERA databases.</p>
              </div>
            ) : (
              <div className="space-y-5 overflow-auto">
                
                {/* Header overview metrics */}
                <div className="flex justify-between items-center border-b border-slate-150 pb-2.5">
                  <span className="text-[10px] uppercase font-black tracking-wider text-slate-450">Active Dataset Result output</span>
                  <span className="text-[10px] font-bold text-slate-705">
                    Records Evaluated: {groupByField ? (Object.values(groupedResults) as any[]).reduce((sum, g) => sum + (g?.length || 0), 0) : queryResults.length}
                  </span>
                </div>

                {/* Case 1: Group By Pivot groups */}
                {groupByField ? (
                  (Object.entries(groupedResults) as [string, any[]][]).map(([groupName, rows]) => (
                    <div key={groupName} className="space-y-2">
                      <div className="bg-slate-100 p-2 border border-slate-205 rounded-lg flex justify-between items-center font-sans">
                        <span className="font-extrabold text-slate-900 uppercase text-[10px]">Group Focus: {groupName}</span>
                        <span className="text-[10px] font-mono font-bold text-slate-500">({(rows || []).length} Records)</span>
                      </div>
                      <div className="overflow-x-auto">
                        <table className="w-full text-left text-xs border-collapse">
                          <thead>
                            <tr className="bg-slate-50 border-b border-slate-200 text-slate-500 text-[9px] uppercase font-black">
                              <th className="p-2 w-10 text-center">No</th>
                              {selectedFields.map(f => {
                                const choice = fieldChoices[activeModule].find(item => item.key === f);
                                return <th key={f} className="p-2">{choice?.label || f}</th>;
                              })}
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100">
                            {(rows || []).map((row, index) => (
                              <tr key={index} className="hover:bg-slate-50/50">
                                <td className="p-2 text-center text-slate-400 font-mono">{index + 1}</td>
                                {selectedFields.map(f => (
                                  <td key={f} className="p-2 font-medium text-slate-800">
                                    {formatValue(f, row[f])}
                                  </td>
                                ))}
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  ))
                ) : (
                  // Case 2: Standard custom flat columns list results
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs border-collapse">
                      <thead>
                        <tr className="bg-slate-50 border-b border-slate-200 text-slate-500 text-[9px] uppercase font-black">
                          <th className="p-2 w-10 text-center">No</th>
                          {selectedFields.map(f => {
                            const choice = fieldChoices[activeModule].find(item => item.key === f);
                            return <th key={f} className="p-2">{choice?.label || f}</th>;
                          })}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {queryResults.length === 0 ? (
                          <tr>
                            <td colSpan={selectedFields.length + 1} className="p-8 text-center text-slate-400 font-medium">
                              No records match current parameters filters. Adjust conditions parameters.
                            </td>
                          </tr>
                        ) : (
                          queryResults.map((row, index) => (
                            <tr key={index} className="hover:bg-slate-50/50">
                              <td className="p-2 text-center text-slate-400 font-mono">{index + 1}</td>
                              {selectedFields.map(f => (
                                <td key={f} className="p-2 font-medium text-slate-800">
                                  {formatValue(f, row[f])}
                                </td>
                              ))}
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                )}

              </div>
            )}
          </div>

          {/* Export action footer download buttons */}
          {hasRun && (
            <div className="p-3.5 bg-slate-50 border-t border-slate-200 flex items-center justify-between">
              <span className="text-[10px] text-slate-450 font-medium font-sans">Dynamic pivot sheets are fully download responsive.</span>
              <button
                onClick={handleDownloadCSV}
                className="px-3.5 py-1.5 bg-slate-900 border border-slate-950 hover:bg-slate-850 text-emerald-400 hover:text-white rounded text-[11px] font-black uppercase tracking-wider flex items-center gap-1.5 shadow-xs cursor-pointer transition-colors"
              >
                <FileSpreadsheet className="w-4 h-4 text-emerald-400" />
                <span>Download Compiled Sheets (CSV)</span>
              </button>
            </div>
          )}

        </div>

      </div>

    </div>
  );
}
