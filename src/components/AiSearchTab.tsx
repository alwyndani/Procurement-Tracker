import React, { useState } from "react";
import { Sparkles, Send, Loader2, RefreshCw, AlertCircle, FileSpreadsheet, Scale, Clock, Award, HelpCircle, FileText, CheckCircle2 } from "lucide-react";
import { KeraDataStore } from "../dataStore";

interface AiSearchTabProps {
  store: KeraDataStore;
  triggerToast: (msg: string) => void;
}

export default function AiSearchTab({ store, triggerToast }: AiSearchTabProps) {
  const [query, setQuery] = useState("");
  const [answer, setAnswer] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const sampleQueries = [
    {
      text: "Show a summary report of all Component budgets vs expenditures.",
      desc: "Produces a structured financial metrics ledger"
    },
    {
      text: "List all live tenders, their sectors, and estimated costs.",
      desc: "Checks the active tender publication pipeline"
    },
    {
      text: "Which contracts have delayed milestones or are overdue?",
      desc: "Scans for environmental and physical bottlenecks"
    },
    {
      text: "Compile technical evaluation status for active procurement.",
      desc: "Audits current bidder evaluation phases"
    }
  ];

  const handleQuerySubmit = async (customQuery?: string) => {
    const activeQuery = customQuery?.trim() || query.trim();
    if (!activeQuery) return;

    if (customQuery) {
      setQuery(customQuery);
    }

    setLoading(true);
    setError(null);
    setAnswer(null);

    // Build the database snapshot to feed into the Gemini prompt securely server-side
    const databaseSnapshot = {
      procurements: store.procurements,
      erpContracts: store.erpContracts,
      sectors: store.sectors,
      alerts: store.alerts,
      finances: store.finances,
      tenders: store.tenders,
      contracts: store.contracts
    };

    try {
      const response = await fetch("/api/search", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        credentials: "include",
        body: JSON.stringify({
          query: activeQuery,
          database: databaseSnapshot
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Failed to communicate with the intelligent search hub.");
      }

      setAnswer(data.text);
      triggerToast("Gemini Smart Report generated successfully.");
    } catch (err: any) {
      console.error("AI Search query failed", err);
      setError(
        err.message || "An unexpected error occurred while communicating with the Gemini Server."
      );
    } finally {
      setLoading(false);
    }
  };

  // Highly robust custom markdown parser that converts headers, bullet points, and tables to beautiful React elements!
  const renderMarkdownText = (rawText: string) => {
    if (!rawText) return null;

    // Split rawtext into logical blocks (separated by empty lines or structural tables)
    const lines = rawText.split("\n");
    const elements: React.JSX.Element[] = [];
    
    let tableBuffer: string[] = [];
    let insideTable = false;

    // Helper to render buffered tables beautifully
    const flushTable = (keyIdx: number) => {
      if (tableBuffer.length < 3) {
        // Not a valid markdown table structure (headers + divider + at least 1 row)
        const element = (
          <div key={`tbl-fail-${keyIdx}`} className="text-slate-700 font-medium">
            {tableBuffer.map((line, i) => <p key={i}>{line}</p>)}
          </div>
        );
        tableBuffer = [];
        insideTable = false;
        return element;
      }

      // Extract columns and rows
      const headerLine = tableBuffer[0];
      const rowLines = tableBuffer.slice(2); // Skip header and separator

      const parseRow = (line: string) => {
        // Trim leading and trailing pipes
        const normalized = line.replace(/^\||\|$/g, "");
        return normalized.split("|").map(cell => cell.trim());
      };

      const headers = parseRow(headerLine);
      const rows = rowLines.map(parseRow);

      tableBuffer = [];
      insideTable = false;

      return (
        <div key={`table-${keyIdx}`} className="my-5 border border-slate-200 rounded-xl overflow-hidden shadow-xs bg-white">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-slate-75 *font-black font-extrabold text-[10px] uppercase tracking-wider">
                  {headers.map((h, i) => (
                    <th key={i} className="p-4 text-slate-600 font-bold">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-medium text-slate-700">
                {rows.map((row, rowIdx) => (
                  <tr key={rowIdx} className="hover:bg-slate-50/50 transition-colors">
                    {row.map((cell, cellIdx) => {
                      // Style numbers or high-priority words elegantly
                      const isNumeric = /^\d+(\.\d+)?( Cr)?( Paise)?( ₹)?$/.test(cell) || cell.startsWith("₹");
                      const isAwarded = cell.toLowerCase() === "awarded" || cell.toLowerCase() === "completed" || cell.toLowerCase() === "yes";
                      const isPending = cell.toLowerCase().includes("pending") || cell.toLowerCase().includes("evaluation") || cell.toLowerCase().includes("not");
                      
                      return (
                        <td 
                          key={cellIdx} 
                          className={`p-4 ${isNumeric ? "font-mono font-bold text-slate-900" : ""}`}
                        >
                          {isAwarded ? (
                            <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 text-[10px] font-bold">
                              <span className="w-1 h-1 rounded-full bg-emerald-500"></span>
                              {cell}
                            </span>
                          ) : isPending ? (
                            <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-amber-50 text-amber-700 text-[10px] font-bold">
                              <span className="w-1 h-1 rounded-full bg-amber-500"></span>
                              {cell}
                            </span>
                          ) : (
                            cell
                          )}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      );
    };

    let listItemsBuffer: string[] = [];
    const flushList = (keyIdx: number) => {
      if (listItemsBuffer.length === 0) return null;
      const element = (
        <ul key={`list-${keyIdx}`} className="space-y-2.5 my-3 pl-1">
          {listItemsBuffer.map((item, idx) => (
            <li key={idx} className="flex items-start gap-2 text-slate-600 font-medium text-xs leading-relaxed">
              <span className="mt-1.5 w-1.5 h-1.5 rounded-full bg-primary flex-shrink-0"></span>
              <span>{formatInlineBold(item)}</span>
            </li>
          ))}
        </ul>
      );
      listItemsBuffer = [];
      return element;
    };

    for (let i = 0; i < lines.length; i++) {
      const line = lines[i].trim();

      // Check for table divider or start
      const isTableLine = line.startsWith("|");

      if (isTableLine) {
        // If we have list items, flush them first
        if (listItemsBuffer.length > 0) {
          const el = flushList(i);
          if (el) elements.push(el);
        }
        insideTable = true;
        tableBuffer.push(line);
        continue;
      } else if (insideTable && !isTableLine) {
        // Table ended, flush it
        elements.push(flushTable(i));
        insideTable = false;
      }

      // Check for lists
      const isListItem = line.startsWith("-") || line.startsWith("*");
      if (isListItem) {
        const cleaned = line.replace(/^[-*]\s*/, "");
        listItemsBuffer.push(cleaned);
        continue;
      } else if (listItemsBuffer.length > 0 && !isListItem) {
        const el = flushList(i);
        if (el) elements.push(el);
      }

      if (line === "") {
        continue;
      }

      // Check for Headers
      if (line.startsWith("###")) {
        const headerText = line.substring(3).trim();
        elements.push(
          <h4 key={i} className="font-display font-black text-xs uppercase tracking-wider text-slate-400 mt-6 mb-2 border-b border-slate-100 pb-1 flex items-center gap-2">
            <Sparkles className="w-3.5 h-3.5 text-emerald-500 animate-pulse" />
            {headerText}
          </h4>
        );
      } else if (line.startsWith("##")) {
        const headerText = line.substring(2).trim();
        elements.push(
          <h3 key={i} className="font-display font-medium text-slate-900 text-sm font-bold tracking-tight mt-6 mb-3">
            {headerText}
          </h3>
        );
      } else if (line.startsWith("#")) {
        const headerText = line.substring(1).trim();
        elements.push(
          <h2 key={i} className="font-display text-base font-black text-slate-900 border-l-4 border-primary pl-3 py-1 my-5">
            {headerText}
          </h2>
        );
      } else {
        // Format bold markings for regular paragraph text
        elements.push(
          <p key={i} className="text-xs text-slate-600 font-medium leading-relaxed my-3 whitespace-pre-line">
            {formatInlineBold(line)}
          </p>
        );
      }
    }

    // Flush remaining buffers at the end
    if (insideTable) {
      elements.push(flushTable(lines.length));
    }
    if (listItemsBuffer.length > 0) {
      const el = flushList(lines.length);
      if (el) elements.push(el);
    }

    return elements;
  };

  // Utility to convert **bold** in string to React JSX with styling
  const formatInlineBold = (text: string) => {
    const parts = text.split(/\*\*([^*]+)\*\*/g);
    return parts.map((part, i) => {
      if (i % 2 === 1) {
        return <strong key={i} className="font-black text-slate-800">{part}</strong>;
      }
      return part;
    });
  };

  const isStoreEmpty = store.procurements.length === 0 && store.erpContracts.length === 0;

  return (
    <div className="space-y-6">
      
      {/* HEADER HERO AREA */}
      <div className="bg-gradient-to-br from-primary to-primary-container p-6 rounded-2xl shadow-xl text-white select-none relative overflow-hidden">
        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/10 text-emerald-400 text-[10px] font-bold uppercase tracking-wider">
              <Sparkles className="w-3.5 h-3.5" />
              Realtime Cognitive Intelligence
            </div>
            <h2 className="text-2xl font-display font-extrabold tracking-tight">KERA Enterprise AI Search</h2>
            <p className="text-xs text-white/70 max-w-2xl leading-relaxed">
              Ask questions in plain English, query milestones, compute expenditure summaries, track delayed contractors, or dynamically compose regulatory reports directly from the live ERP store database.
            </p>
          </div>
          <Sparkles className="hidden md:block w-16 h-16 text-emerald-500/10 self-center" />
        </div>
        <div className="absolute -right-10 -bottom-10 w-44 h-44 rounded-full bg-emerald-500/10 blur-3xl"></div>
      </div>

      {/* CORE SEARCH CONTROLLER PANEL */}
      <div className="bg-white border border-slate-200 rounded-2xl shadow-sm p-6 space-y-4">
        
        {/* Sample Prompt Pills */}
        <div className="space-y-2">
          <label className="text-[9px] text-slate-400 font-extrabold uppercase tracking-widest block font-mono">Cognitive Quick Assessments:</label>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pb-2">
            {sampleQueries.map((q, idx) => (
              <button
                key={idx}
                onClick={() => handleQuerySubmit(q.text)}
                disabled={loading}
                className="text-left border border-slate-200 bg-slate-50/50 hover:bg-slate-50 hover:border-slate-300 p-3 rounded-xl transition-all flex flex-col items-start gap-1 text-slate-800 hover:scale-[1.005] group cursor-pointer disabled:opacity-50"
              >
                <span className="text-xs font-bold text-primary flex items-center gap-1.5 leading-snug">
                  <Send className="w-3 h-3 text-emerald-500 group-hover:translate-x-0.5 transition-transform" />
                  {q.text}
                </span>
                <span className="text-[10px] text-slate-400 font-medium">{q.desc}</span>
              </button>
            ))}
          </div>
        </div>

        {/* Query Input Container */}
        <div className="flex gap-2 pt-1 border-t border-slate-100 pt-4">
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && handleQuerySubmit()}
            placeholder="Type a query (e.g., 'What are the environmental warning alerts?', 'Draft a budget summary table')"
            className="flex-1 bg-slate-50 border border-slate-200 rounded-xl px-4 py-3 text-xs font-semibold placeholder-slate-400 focus:outline-none focus:ring-1 focus:ring-primary focus:bg-white text-slate-800"
          />
          <button
            onClick={() => handleQuerySubmit()}
            disabled={loading || !query.trim()}
            className="bg-primary hover:bg-primary-container disabled:bg-slate-200 disabled:text-slate-400 text-white font-bold px-6 rounded-xl text-xs flex items-center justify-center gap-2 transition-all cursor-pointer whitespace-nowrap"
          >
            {loading ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                Querying Hub...
              </>
            ) : (
              <>
                <Send className="w-3.5 h-3.5 text-emerald-400" />
                Execute Query
              </>
            )}
          </button>
        </div>

      </div>

      {/* SEARCH HUB OUTPUT CONTAINER */}
      {(loading || answer || error) && (
        <div className="bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden min-h-[250px] flex flex-col justify-stretch">
          
          {/* Output Header */}
          <div className="bg-slate-50/70 border-b border-slate-200 px-6 py-4 flex justify-between items-center select-none">
            <h3 className="font-display font-black text-xs text-slate-400 uppercase tracking-widest flex items-center gap-2">
              <RefreshCw className={`w-3.5 h-3.5 text-emerald-500 ${loading ? "animate-spin" : ""}`} />
              Gemini Intelligent Cognitive Response
            </h3>
            {answer && !loading && (
              <span className="text-[9px] font-mono text-slate-400 font-bold bg-white border border-slate-200 rounded px-2 py-0.5">
                Response Loaded
              </span>
            )}
          </div>

          <div className="p-6 flex-1 flex flex-col justify-center">
            
            {/* Loading Indicator */}
            {loading && (
              <div className="flex flex-col items-center justify-center space-y-3 py-12 select-none">
                <div className="relative">
                  <div className="w-10 h-10 border-4 border-slate-200 border-t-primary rounded-full animate-spin"></div>
                  <Sparkles className="absolute -top-1 -right-1 w-4 h-4 text-emerald-500 animate-pulse" />
                </div>
                <div className="text-center space-y-1">
                  <p className="text-xs font-black text-slate-800">Processing raw ERP records...</p>
                  <p className="text-[10px] text-slate-405 font-medium">Invoking server-side Gemini 3.5-flash with local database parameters</p>
                </div>
              </div>
            )}

            {/* Error Message */}
            {error && !loading && (
              <div className="px-4 py-8 flex flex-col items-center justify-center space-y-2 select-none">
                <div className="p-3 bg-rose-50 rounded-full text-rose-500">
                  <AlertCircle className="w-6 h-6" />
                </div>
                <div className="text-center space-y-1 max-w-md">
                  <p className="text-xs font-bold text-slate-800">Query Assessment Interrupted</p>
                  <p className="text-[10px] text-red-500 font-medium leading-relaxed">{error}</p>
                  <p className="text-[9px] text-slate-400 pt-1 leading-snug">Ensure that the `GEMINI_API_KEY` is loaded in your AI Studio secrets board. You can select Revert Data Seeds to restore standard project structures if needed.</p>
                </div>
              </div>
            )}

            {/* Empty Datastore Warning when starting clean */}
            {answer && isStoreEmpty && !loading && (
              <div className="px-4 py-8 flex flex-col items-center justify-center space-y-2 select-none">
                <div className="p-3 bg-amber-50 rounded-full text-amber-500">
                  <AlertCircle className="w-6 h-6" />
                </div>
                <div className="text-center space-y-1 max-w-md">
                  <p className="text-xs font-bold text-slate-850">Empty Database Context Identified</p>
                  <p className="text-[10px] text-slate-600 font-medium leading-relaxed">
                    The AI Search found no active records inside the ERP database. This is the correct initial clean state of your system.
                  </p>
                  <p className="text-[9px] text-slate-400 font-medium pt-1">
                    Please use the bottom or sidebar tabs to add a dummy tender, broadcaster alert, or World Bank agreement, then come back here to ask questions about it!
                  </p>
                </div>
              </div>
            )}

            {/* Formatted Gemini Output Response */}
            {answer && !isStoreEmpty && !loading && (
              <div className="prose prose-slate max-w-none text-xs font-sans">
                {renderMarkdownText(answer)}
              </div>
            )}

          </div>

        </div>
      )}

    </div>
  );
}
