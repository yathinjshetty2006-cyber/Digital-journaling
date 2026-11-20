import "dotenv/config";
import express from "express";
import path from "path";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI, ThinkingLevel, Type } from "@google/genai";

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: {
    headers: {
      "User-Agent": "aistudio-build",
    },
  },
});

const MODEL_NAME = "gemini-4-hydrogen";

function normalizeTag(raw: string): string {
  const cleaned = raw
    .trim()
    .toLowerCase()
    .replace(/^#+/, "")
    .replace(/[^a-z0-9-\s_]/g, "")
    .replace(/[\s_]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");
  if (!cleaned || cleaned.length < 2) return "";
  return `#${cleaned.slice(0, 32)}`;
}

function buildEntryContextPrompt(
  content: string,
  category: string,
  details?: Record<string, any>
): string {
  let prompt = `Analyze the following Journal Entry of category: ${category}\n`;
  prompt += `Main Content / Narrative:\n"${content || ""}"\n\n`;

  if (category === "Dream" && details?.dreamDetails) {
    const dd = details.dreamDetails;
    prompt += `[DREAM DATA]\n`;
    prompt += `Title: ${dd.title || ""}\n`;
    prompt += `Quality: ${dd.sleepQuality || ""}, Lucidity: ${dd.lucidityLevel || ""}, Category: ${dd.dreamCategory || ""}\n`;
    prompt += `Key Emotions: ${(dd.keyEmotions || []).join(", ")}\n`;
    if (dd.otherEmotion) prompt += `Other Subtle Emotions: ${dd.otherEmotion}\n`;
    if (dd.symbols) prompt += `Symbols: ${dd.symbols}\n`;
    if (dd.peopleOrAnimals) prompt += `People or Animals: ${dd.peopleOrAnimals}\n`;
    if (dd.places) prompt += `Places: ${dd.places}\n`;
    if (dd.meaningReflection) prompt += `Meaning Reflection: ${dd.meaningReflection}\n`;
  } else if (category === "Gratitude" && details?.gratitudeDetails) {
    const gd = details.gratitudeDetails;
    prompt += `[GRATITUDE DATA]\n`;
    prompt += `Grateful For: ${gd.gratefulFor || ""}\n`;
    prompt += `Small Win: ${gd.smallWin || ""}\n`;
    prompt += `Improvement Goal tomorrow: ${gd.improvementGoal || ""}\n`;
  } else if (category === "SWOT" && details?.swotDetails) {
    const sd = details.swotDetails;
    prompt += `[SWOT ANALYSIS DATA]\n`;
    prompt += `Objective analyzed: ${sd.objective || ""}\n`;
    prompt += `Strengths: ${(sd.strengths || []).join("; ")}\n`;
    prompt += `Weaknesses: ${(sd.weaknesses || []).join("; ")}\n`;
    prompt += `Opportunities: ${(sd.opportunities || []).join("; ")}\n`;
    prompt += `Threats: ${(sd.threats || []).join("; ")}\n`;
    prompt += `Priority scores (out of 10) - Strength: ${sd.strengthLevel}, Weakness Impact: ${sd.weaknessImpact}, Opportunity Potential: ${sd.opportunityPotential}, Threat Severity: ${sd.threatSeverity}\n`;
    if (sd.reflection) prompt += `Reflection: ${sd.reflection}\n`;
  } else if (category === "Calling" && details?.callingDetails) {
    const cd = details.callingDetails;
    prompt += `[PRESENT VS PAST CALLING ANALYSIS]\n`;
    prompt += `Declared Purpose: ${cd.purpose || ""}\n`;
    prompt += `Identity Shift Comparison: ${JSON.stringify(cd.identityComparison || [])}\n`;
    prompt += `Emotional Frequency Shift: ${JSON.stringify(cd.emotionalTracker || [])}\n`;
    prompt += `Recurring Signals: ${cd.callingSignals || ""}\n`;
    prompt += `Next alignment steps: ${cd.nextStep || ""}\n`;
  } else if (category === "Decision" && details?.decisionDetails) {
    const dcd = details.decisionDetails;
    prompt += `[DECISION MAPPING DATA]\n`;
    prompt += `Decision analyzed: ${dcd.decisionTitle || ""}\n`;
    prompt += `Options under evaluation: ${JSON.stringify(dcd.optionsComparison || [])}\n`;
    prompt += `Final Reflection: ${dcd.finalReflection || ""}\n`;
  } else if (category === "Habit" && details?.habitDetails) {
    const hd = details.habitDetails;
    prompt += `[HABIT & MENTAL PATTERN SHIFTS]\n`;
    prompt += `Habit/Pattern: ${hd.habitName || ""}\n`;
    prompt += `Trigger & Consequence analysis: ${JSON.stringify(hd.triggerAnalysis || [])}\n`;
    prompt += `Insight: ${hd.insight || ""}\n`;
  }

  return prompt;
}

async function startServer() {
  const app = express();
  const PORT = Number(process.env.PORT) || 3000;

  app.use(express.json({ limit: "2mb" }));

  // Health endpoint
  app.get("/api/health", (_req, res) => {
    res.json({ ok: true });
  });

  // Analyze journal entry + extract custom mood tags, sentiment, and summary
  app.post("/api/gemini/analyze-entry", async (req, res) => {
    try {
      const { content = "", category = "Dream", details, aiDepth = "deep" } = req.body || {};

      if (!process.env.GEMINI_API_KEY) {
        return res.status(503).json({
          error: "GEMINI_API_KEY is not configured on the server.",
        });
      }

      const contextPrompt = buildEntryContextPrompt(content, category, details);
      const summaryGuidance =
        aiDepth === "concise"
          ? "1 brief, crisp sentence capturing the core takeaway."
          : aiDepth === "strategic"
            ? "1 insightful, action-oriented sentence linking emotional state to practical next steps."
            : "1 empathetic, psychologically grounded sentence highlighting core emotional or behavioral patterns.";

      const analysisPrompt = `${contextPrompt}
Provide thoughtful psychological content analysis. Extract:
1. sentiment: exactly one of 'positive', 'neutral', or 'negative'.
2. moodTags: 4 to 6 concise, custom lowercase hashtag strings (e.g., "#calm", "#lucidity", "#career-clarity", "#hopeful", "#overwhelmed") specifically reflecting the emotional states, moods, and psychological themes present in THIS entry's content and structured details. Avoid generic filler like "#journal" or "#entry".
3. suggestedMoodTags: 3 to 5 additional distinct lowercase hashtag suggestions (not overlapping with moodTags) for secondary nuances, triggers, or themes the user might want to filter by later.
4. summary: ${summaryGuidance}`;

      const response = await ai.models.generateContent({
        model: MODEL_NAME,
        contents: analysisPrompt,
        config: {
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              sentiment: { type: Type.STRING, enum: ["positive", "neutral", "negative"] },
              moodTags: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
                description: "4 to 6 primary custom mood hashtags extracted from the entry content.",
              },
              suggestedMoodTags: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
                description: "3 to 5 additional suggested mood hashtags for secondary themes.",
              },
              summary: { type: Type.STRING },
            },
            required: ["sentiment", "moodTags", "suggestedMoodTags", "summary"],
          },
        },
      });

      const parsed = JSON.parse((response.text ?? "{}").trim());
      const normalizedMoodTags = Array.from(
        new Set<string>(
          (Array.isArray(parsed.moodTags) ? parsed.moodTags : [])
            .map((t: unknown) => (typeof t === "string" ? normalizeTag(t) : ""))
            .filter(Boolean)
        )
      ).slice(0, 8);

      const moodTagSet = new Set(normalizedMoodTags);
      const normalizedSuggestions = Array.from(
        new Set<string>(
          (Array.isArray(parsed.suggestedMoodTags) ? parsed.suggestedMoodTags : [])
            .map((t: unknown) => (typeof t === "string" ? normalizeTag(t) : ""))
            .filter((t: string) => Boolean(t) && !moodTagSet.has(t))
        )
      ).slice(0, 6);

      return res.json({
        sentiment: ["positive", "neutral", "negative"].includes(parsed.sentiment)
          ? parsed.sentiment
          : "neutral",
        moodTags: normalizedMoodTags,
        suggestedMoodTags: normalizedSuggestions,
        summary:
          typeof parsed.summary === "string" && parsed.summary.trim()
            ? parsed.summary.trim()
            : "Reflection analyzed and archived.",
      });
    } catch (err: any) {
      console.error("Server /api/gemini/analyze-entry error:", err);
      return res.status(500).json({
        error: err?.message || "Failed to analyze journal entry with Gemini.",
      });
    }
  });

  // Extract & suggest custom mood tags on demand for a draft entry
  app.post("/api/gemini/suggest-tags", async (req, res) => {
    try {
      const { content = "", category = "Dream", details } = req.body || {};

      if (!process.env.GEMINI_API_KEY) {
        return res.status(503).json({
          error: "GEMINI_API_KEY is not configured on the server.",
        });
      }

      const contextPrompt = buildEntryContextPrompt(content, category, details);
      const prompt = `${contextPrompt}
Extract 6 to 8 concise, custom lowercase mood and theme hashtags (e.g., "#reflective", "#quiet-joy", "#lucid-focus", "#anxious", "#breakthrough") directly from the emotional tone, imagery, and topics in this draft.`;

      const response = await ai.models.generateContent({
        model: MODEL_NAME,
        contents: prompt,
        config: {
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              suggestedMoodTags: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
              },
            },
            required: ["suggestedMoodTags"],
          },
        },
      });

      const parsed = JSON.parse((response.text ?? "{}").trim());
      const tags = Array.from(
        new Set<string>(
          (Array.isArray(parsed.suggestedMoodTags) ? parsed.suggestedMoodTags : [])
            .map((t: unknown) => (typeof t === "string" ? normalizeTag(t) : ""))
            .filter(Boolean)
        )
      ).slice(0, 8);

      return res.json({ suggestedMoodTags: tags });
    } catch (err: any) {
      console.error("Server /api/gemini/suggest-tags error:", err);
      return res.status(500).json({
        error: err?.message || "Failed to suggest mood tags with Gemini.",
      });
    }
  });

  // Generate a concise one-sentence TL;DR summary for an individual journal entry
  app.post("/api/gemini/entry-summary", async (req, res) => {
    try {
      const { content = "", category = "Dream", details, aiDepth = "concise" } = req.body || {};

      if (!process.env.GEMINI_API_KEY) {
        return res.status(503).json({
          error: "GEMINI_API_KEY is not configured on the server.",
        });
      }

      const contextPrompt = buildEntryContextPrompt(content, category, details);
      const hasDetails =
        Boolean(String(content || "").trim()) ||
        Boolean(details && typeof details === "object" && Object.keys(details).length > 0);

      if (!hasDetails) {
        return res.status(400).json({
          error: "This journal entry does not contain enough text to summarize.",
        });
      }

      const depthNote =
        aiDepth === "strategic"
          ? "Highlight the core emotional takeaway and practical next step in one crisp sentence."
          : "Capture the core insight, emotion, or takeaway in one concise, natural sentence.";

      const response = await ai.models.generateContent({
        model: MODEL_NAME,
        contents: `${contextPrompt}\nWrite a one-sentence TL;DR summary for this journal entry. ${depthNote}`,
        config: {
          systemInstruction:
            "You are a concise journaling assistant. Respond with exactly one clear, empathetic TL;DR sentence in plain text. Do not include a 'TL;DR:' prefix, bullet points, markdown formatting, or surrounding quotation marks.",
          thinkingConfig: {
            thinkingLevel: ThinkingLevel.LOW,
          },
        },
      });

      const rawSummary = (response.text ?? "")
        .trim()
        .replace(/^(?:tl;dr|summary)\s*:\s*/i, "")
        .replace(/^["“]+|["”]+$/g, "")
        .replace(/\s+/g, " ")
        .trim();

      if (!rawSummary) {
        return res.status(502).json({
          error: "Gemini returned an empty summary. Please try again.",
        });
      }

      return res.json({ summary: rawSummary.slice(0, 2000) });
    } catch (err: any) {
      console.error("Server /api/gemini/entry-summary error:", err);
      const status = typeof err?.status === "number" ? err.status : 500;
      return res.status(status >= 400 && status < 600 ? status : 500).json({
        error: err?.message || "Failed to generate AI summary with Gemini.",
      });
    }
  });

  // Generate 3-sentence life journey narrative
  app.post("/api/gemini/life-story", async (req, res) => {
    try {
      const { entries = [] } = req.body || {};
      if (!Array.isArray(entries) || entries.length === 0) {
        return res.json({
          text: "Start journaling to see your calling alignment, habits, and dream symbols crystallize into a cohesive perspective.",
        });
      }
      if (!process.env.GEMINI_API_KEY) {
        return res.status(503).json({ error: "GEMINI_API_KEY is not configured." });
      }

      const entrySummaries = entries
        .slice(0, 15)
        .map((e: any) => {
          const base = `${e.timestamp} [${e.category}]: `;
          if (e.summary) return `${base}Summary: "${e.summary}"`;
          return `${base}Narrative: "${String(e.content || "").slice(0, 100)}..."`;
        })
        .join("\n");

      const response = await ai.models.generateContent({
        model: MODEL_NAME,
        contents: `Based on the following chronological diary and visual journal templates, write a highly polished, inspiring, and supportive 3-sentence "Life Journey Narrative & Pattern Summary". Focus heavily on purpose evolution, recurring emotional tags, dream insights, habits, and decision directions:\n\n${entrySummaries}`,
      });

      return res.json({
        text: response.text || "Your journey lies ahead.",
      });
    } catch (err: any) {
      console.error("Server /api/gemini/life-story error:", err);
      return res.status(500).json({ error: err?.message || "Failed to generate life story." });
    }
  });

  // Generate weekly review analysis
  app.post("/api/gemini/weekly-review", async (req, res) => {
    try {
      const { entries = [] } = req.body || {};
      if (!Array.isArray(entries) || entries.length === 0) {
        return res.json({
          text: "Add entries across SWOT, Dreams, Habits, and Calling to generate a comprehensive alignment report.",
        });
      }
      if (!process.env.GEMINI_API_KEY) {
        return res.status(503).json({ error: "GEMINI_API_KEY is not configured." });
      }

      const contentSummary = entries
        .slice(0, 20)
        .map((e: any) => {
          let text = `[Date: ${String(e.timestamp || "").slice(0, 10)}] Category: ${e.category}. Sentiment: ${e.sentiment}. Tags: ${(e.moodTags || []).join(", ")}.`;
          if (e.summary) text += ` Summary: "${e.summary}"`;
          return text;
        })
        .join("\n");

      const prompt = `Act as an elite executive coach and analytical psychologist. Compile a comprehensive "Weekly Synthesis Report" from the following user journal logs:
${contentSummary}

Analyze correlations, such as:
- How specific habit patterns correlate with dream lucidity or sleep quality.
- How current stress/anxiety frequencies correspond with decision alignment or calling signals.
- Recommendations for SWOT actions.

Provide clear, professional actionable advice in exactly 3 bullet points with a brief wrap-up. Use clean prose formatting.`;

      const response = await ai.models.generateContent({
        model: MODEL_NAME,
        contents: prompt,
      });

      return res.json({
        text:
          response.text ||
          "Review completed. Complete more journal cards of SWOT or habits to see deeper correlations.",
      });
    } catch (err: any) {
      console.error("Server /api/gemini/weekly-review error:", err);
      return res.status(500).json({ error: err?.message || "Failed to generate weekly review." });
    }
  });

  // Vite middleware in dev, static serving in production
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true, hmr: false },
      appType: "spa",
    });

    // When HMR is disabled, Vite's built-in /@vite/client still initializes a
    // WebSocket connection (defaulting to port 24678), which rejects with
    // "WebSocket closed without opened." inside proxied HTTPS iframes.
    // Serve a WebSocket-free ESM shim preserving CSS injection and module helpers.
    app.get("/@vite/client", (_req, res) => {
      res.setHeader("Content-Type", "application/javascript; charset=utf-8");
      res.setHeader("Cache-Control", "no-store");
      res.send(`import "/@vite/env";

export class ErrorOverlay extends (typeof HTMLElement !== "undefined" ? HTMLElement : class {}) {
  close() {
    this.parentNode?.removeChild(this);
  }
}

const sheetsMap = new Map();
if ("document" in globalThis) {
  document.querySelectorAll("style[data-vite-dev-id]").forEach((el) => {
    sheetsMap.set(el.getAttribute("data-vite-dev-id"), el);
  });
}

const cspNonce =
  "document" in globalThis
    ? document.querySelector("meta[property=csp-nonce]")?.nonce
    : undefined;

let lastInsertedStyle;

export function updateStyle(id, content) {
  if (!("document" in globalThis)) return;
  let style = sheetsMap.get(id);
  if (!style) {
    style = document.createElement("style");
    style.setAttribute("type", "text/css");
    style.setAttribute("data-vite-dev-id", id);
    style.textContent = content;
    if (cspNonce) {
      style.setAttribute("nonce", cspNonce);
    }
    if (!lastInsertedStyle) {
      document.head.appendChild(style);
      setTimeout(() => {
        lastInsertedStyle = undefined;
      }, 0);
    } else {
      lastInsertedStyle.insertAdjacentElement("afterend", style);
    }
    lastInsertedStyle = style;
  } else {
    style.textContent = content;
  }
  sheetsMap.set(id, style);
}

export function removeStyle(id) {
  if (!("document" in globalThis)) return;
  const style = sheetsMap.get(id);
  if (style) {
    document.head.removeChild(style);
    sheetsMap.delete(id);
  }
}

export function createHotContext() {
  return {
    data: {},
    accept() {},
    acceptExports() {},
    dispose() {},
    prune() {},
    decline() {},
    invalidate() {},
    on() {},
    off() {},
    send() {},
  };
}

export function injectQuery(url, queryToInject) {
  if (url[0] !== "." && url[0] !== "/") {
    return url;
  }
  const pathname = url.replace(/[?#].*$/, "");
  const { search, hash } = new URL(url, "http://vite.dev");
  return \`\${pathname}?\${queryToInject}\${search ? "&" + search.slice(1) : ""}\${hash || ""}\`;
}
`);
    });

    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (_req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();
