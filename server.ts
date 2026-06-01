import dotenv from "dotenv";
// Initialize environment variables first thing before other imports
dotenv.config();

import express from "express";
import path from "path";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI } from "@google/genai";
import { 
  connectToDatabase, 
  getDatabaseState, 
  saveDatabaseState, 
  resetDatabaseState 
} from "./database";
import jwt from "jsonwebtoken";
import cookieParser from "cookie-parser";

let aiClient: GoogleGenAI | null = null;

function getGeminiClient(): GoogleGenAI {
  if (!aiClient) {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      throw new Error("GEMINI_API_KEY environment variable is required but missing.");
    }
    aiClient = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          "User-Agent": "aistudio-build",
        },
      },
    });
  }
  return aiClient;
}

async function startServer() {
  // Connect to the KERA Database (MongoDB or local JSON fallback)
  await connectToDatabase();

  const app = express();
  const PORT = 3000;

  app.use(express.json());
  app.use(cookieParser());

  const JWT_SECRET = process.env.JWT_SECRET || "default_fallback_secret";

  // Login route
  app.post("/api/login", (req, res) => {
    const { username, password } = req.body;
    if (username === process.env.ADMIN_USERNAME && password === process.env.ADMIN_PASSWORD) {
      const token = jwt.sign({ username }, JWT_SECRET, { expiresIn: '24h' });
      
      res.cookie("kera_auth_token", token, {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "lax",
        maxAge: 24 * 60 * 60 * 1000, // 24 hours
      });
      
      return res.json({ success: true, username });
    }
    return res.status(401).json({ error: "Invalid credentials" });
  });

  // Logout route
  app.post("/api/logout", (req, res) => {
    res.clearCookie("kera_auth_token", {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
    });
    return res.json({ success: true });
  });

  // JWT Middleware
  const authenticateToken = (req: express.Request, res: express.Response, next: express.NextFunction) => {
    const token = req.cookies?.kera_auth_token;
    
    if (!token) return res.status(401).json({ error: "Unauthorized" });
    
    jwt.verify(token, JWT_SECRET, (err: any, user: any) => {
      if (err) return res.status(403).json({ error: "Forbidden" });
      (req as any).user = user;
      next();
    });
  };

  // Check auth status
  app.get("/api/auth/status", authenticateToken, (req, res) => {
    res.json({ authenticated: true, user: (req as any).user });
  });

  // Unified database fetch route
  app.get("/api/db", authenticateToken, async (req, res) => {
    try {
      const state = await getDatabaseState();
      return res.json(state);
    } catch (error: any) {
      console.error("Database fetch error:", error);
      return res.status(500).json({ error: "Failed to fetch database state", details: error.message });
    }
  });

  // Unified database save route
  app.post("/api/db", authenticateToken, async (req, res) => {
    try {
      const success = await saveDatabaseState(req.body);
      if (success) {
        return res.json({ status: "success", message: "Database state synchronized successfully." });
      } else {
        return res.status(500).json({ error: "Failed to write database state" });
      }
    } catch (error: any) {
      console.error("Database save error:", error);
      return res.status(500).json({ error: "Failed to save state", details: error.message });
    }
  });

  // Unified database reset route
  app.post("/api/db/reset", authenticateToken, async (req, res) => {
    try {
      const defaultState = await resetDatabaseState();
      return res.json({ status: "success", message: "Database reset to factory seeds completed.", state: defaultState });
    } catch (error: any) {
      console.error("Database reset error:", error);
      return res.status(500).json({ error: "Failed to reset database", details: error.message });
    }
  });

  // Exec Briefing API calling Gemini model
  app.post("/api/briefing", authenticateToken, async (req, res) => {
    try {
      let { metrics, query } = req.body;
      
      // If client didn't supply metrics, compile them from the live database state directly!
      if (!metrics) {
        const dbState = await getDatabaseState();
        const totalCost = dbState.sectors.reduce((s, sec) => s + sec.allocated, 0);
        const exp = dbState.sectors.reduce((s, sec) => s + sec.expended, 0);
        metrics = {
          totalProjectCost: totalCost,
          expenditure: exp,
          contractsSigned: dbState.erpContracts.filter(c => c.status !== "Terminated").length,
          tendersLive: dbState.procurements.filter(p => p.status === "Tendered").length,
          tendersUnderEvaluation: dbState.procurements.filter(p => p.status.startsWith("Under Evaluation")).length,
          procurementDelay: dbState.alerts.filter(a => a.type === "CRITICAL" || a.type === "OVERDUE").length,
          sectors: dbState.sectors,
          finances: {
            totalBudget: dbState.finances.totalBudget > 0 ? dbState.finances.totalBudget : totalCost,
            availableBalance: Math.max(0, (dbState.finances.totalBudget > 0 ? dbState.finances.totalBudget : totalCost) - exp)
          }
        };
      }
      
      const client = getGeminiClient();

      const detailsPrompt = `
You are the Lead World Bank Governance & Procurement Advisor for the Kerala Climate Resilient Agri-Value Chain Modernization (KERA) Project—a high-stakes initiative facilitating $285M in resilient agricultural modernization efforts.
You are generating a crisp, high-level briefing note for the State Chief Secretary and senior World Bank stakeholders based on the current live project database figures.

Selected parameters of comparison:
- Overall Project Cost: ₹ ${metrics?.totalProjectCost || "2365"} Cr
- Recorded Expenditure: ₹ ${metrics?.expenditure || "320"} Cr
- Signed Executed Contracts: ${metrics?.contractsSigned || "24"} contracts
- Active Tenders Bidding Live: ${metrics?.tendersLive || "07"}
- Under Evaluation Tenders: ${metrics?.tendersUnderEvaluation || "05"}
- Environmental & Procurement Delay Bottlenecks: ${metrics?.procurementDelay || "08"} items
- Budget & Balance metrics: Budget of ₹ ${metrics?.finances?.totalBudget || "2300"} Cr with ₹ ${metrics?.finances?.availableBalance || "1900"} Cr remaining available.

Sectors of operations active:
${(metrics?.sectors || []).map((s: any) => `- ${s.name}: Allocated ₹ ${s.allocated} Cr, Expended: ₹ ${s.expended} Cr`).join("\n")}

User Specific Executive Question/Risk Simulation:
"${query || "Please provide an executive summary of our overall performance, identify key vulnerabilities in procurement, and offer 3 clear strategic actions."}"

Provide your briefing in clean, professional Markdown. Use professional design terminology matching an "authoritative, resilient, and data-driven" tone. 
Structure the response with these exact header sections:
### 📊 EXECUTIVE SITUATION BRIEFING
(Provide a 2-3 sentence strategic executive summary. Mention that this is generated for the KERA Project)

### ⚠️ IDENTIFIED PROCUREMENT RISK VULNERABILITY
(Highlight key potential bottlenecks e.g. delay-to-expenditure ratios or tenders stalling in Planning/Evaluation phase based on the stats)

### 💡 STRATEGIC MITIGATION RECOMMENDATIONS
(Include exactly 3 highly actionable, KERA-specific recommendations styled in elegant bold markdown bullets. Refer to Kerala state administrative agencies, World Bank compliance pathways, or technical evaluation fast-tracks where relevant)

Make the summary extremely high-quality, devoid of generic fluff, listing precise numbers and actionable state parameters.
`;

      const response = await client.models.generateContent({
        model: "gemini-3.5-flash",
        contents: detailsPrompt,
      });

      return res.json({ text: response.text });
    } catch (error: any) {
      console.error("Gemini briefing generation error:", error);
      return res.status(500).json({ 
        error: error.message || "Failed to make contact with Gemini Server",
        details: "Please verify GEMINI_API_KEY is properly set in Settings > Secrets."
      });
    }
  });

  // AI Search & Smart Reporting API
  app.post("/api/search", authenticateToken, async (req, res) => {
    try {
      let { query, database } = req.body;
      
      // If client didn't supply database state, read it directly from the live backend server/MongoDB!
      if (!database) {
        database = await getDatabaseState();
      }

      const client = getGeminiClient();

      const systemPrompt = `
You are the KERA Project ERP Intelligent AI Assistant, fully integrated with the Kerala Climate Resilient Agri-Value Chain Modernization (KERA) Project Database.
You analyze raw procurement and contract records in real time and generate authoritative, smart, data-driven insights and structured tabular reports based on user requests.

Active Database State snapshot:
- Procurements list: ${JSON.stringify(database?.procurements || [])}
- ERP Contracts list: ${JSON.stringify(database?.erpContracts || [])}
- Sectors/Components list: ${JSON.stringify(database?.sectors || [])}
- Active Alerts list: ${JSON.stringify(database?.alerts || [])}
- Financial state: ${JSON.stringify(database?.finances || {})}

Analyze the database state snapshot carefully. If there are no records (i.e. those lists are empty or budgets are 0), politely inform the user that the ERP datastore is currently empty (or starts in a clean database state) and encourage them to enter records (such as initiating a procurement plan or executing a contract agreement in the trackers) to begin querying.

If there is data, answer the user's plain English query in a clear, professional World Bank Lead Auditor tone.
The user is asking: "${query}"

Structure your response cleanly using structured Markdown.
Rules for formatting:
1. Always use elegant display headers (using ###, ## or #), bold parameters, and clear bullet lists.
2. If the user asks for a report, comparison, or listing, generate a beautifully aligned Markdown table with clear column headers (e.g. | Serial No. | Package Ref | Package Name | Status | Value | Contractor | etc.).
3. Under any list or table, always add a "### 🧠 SMART COGNITIVE REPORTING INSIGHT" section giving exactly two highly professional, strategic insights.
4. Do not include random technical logs or code details. Focus purely on clean, human-readable executive insights.
`;

      const response = await client.models.generateContent({
        model: "gemini-3.5-flash",
        contents: systemPrompt,
      });

      return res.json({ text: response.text });
    } catch (error: any) {
      console.error("Gemini search generation error:", error);
      return res.status(500).json({
        error: error.message || "Failed to make contact with Gemini Server",
        details: "Please verify GEMINI_API_KEY is properly set in Secrets."
      });
    }
  });

  // Client static assets & SPA serving via Vite
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`[KERA SERVER] Running seamlessly at http://localhost:${PORT}`);
  });
}

startServer();
