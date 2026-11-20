import { AiDepthLevel, JournalCategory, JournalEntry } from "../types";
import { normalizeTag } from "../entrySearch";
import { extractCustomMoodTagsFromContent } from "../moodTagExtractor";

export interface JournalAnalysisResult {
  sentiment: "positive" | "neutral" | "negative";
  moodTags: string[];
  suggestedMoodTags: string[];
  summary: string;
}

export async function analyzeJournalEntry(
  content: string,
  category: JournalCategory,
  details?: {
    dreamDetails?: any;
    gratitudeDetails?: any;
    swotDetails?: any;
    callingDetails?: any;
    decisionDetails?: any;
    habitDetails?: any;
  },
  aiDepth: AiDepthLevel = "deep"
): Promise<JournalAnalysisResult> {
  const localExtraction = extractCustomMoodTagsFromContent(content, category, details);

  try {
    const response = await fetch("/api/gemini/analyze-entry", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ content, category, details, aiDepth }),
    });

    if (!response.ok) {
      throw new Error(`Analysis endpoint returned ${response.status}`);
    }

    const data = await response.json();

    // Normalize and merge AI-extracted tags with deterministic content tags
    const mergedPrimary: string[] = [];
    const seen = new Set<string>();
    const addTag = (raw: unknown) => {
      if (typeof raw !== "string") return;
      const norm = normalizeTag(raw);
      if (!norm || seen.has(norm)) return;
      seen.add(norm);
      mergedPrimary.push(norm);
    };

    if (Array.isArray(data.moodTags)) {
      data.moodTags.forEach(addTag);
    }
    // Ensure strong local content matches supplement sparse AI tag lists
    for (const localTag of localExtraction.extractedTags) {
      if (mergedPrimary.length >= 6) break;
      addTag(localTag);
    }

    const extraSuggestions: string[] = [];
    const suggestionSeen = new Set<string>(mergedPrimary);
    const pushSuggestion = (raw: unknown) => {
      if (typeof raw !== "string") return;
      const norm = normalizeTag(raw);
      if (!norm || suggestionSeen.has(norm)) return;
      suggestionSeen.add(norm);
      extraSuggestions.push(norm);
    };

    if (Array.isArray(data.suggestedMoodTags)) {
      data.suggestedMoodTags.forEach(pushSuggestion);
    }
    localExtraction.suggestedTags.forEach(pushSuggestion);

    const sentiment: "positive" | "neutral" | "negative" =
      data.sentiment === "positive" || data.sentiment === "negative" || data.sentiment === "neutral"
        ? data.sentiment
        : localExtraction.inferredSentiment;

    return {
      sentiment,
      moodTags: mergedPrimary.slice(0, 6),
      suggestedMoodTags: extraSuggestions.slice(0, 5),
      summary:
        typeof data.summary === "string" && data.summary.trim()
          ? data.summary.trim()
          : localExtraction.fallbackSummary,
    };
  } catch (error) {
    console.warn("Using deterministic content analysis fallback:", error);
    return {
      sentiment: localExtraction.inferredSentiment,
      moodTags: localExtraction.extractedTags,
      suggestedMoodTags: localExtraction.suggestedTags,
      summary: localExtraction.fallbackSummary,
    };
  }
}

export async function suggestCustomMoodTags(
  content: string,
  category: JournalCategory,
  details?: Record<string, any>
): Promise<string[]> {
  const localExtraction = extractCustomMoodTagsFromContent(content, category, details);
  const localPool = Array.from(
    new Set([...localExtraction.extractedTags, ...localExtraction.suggestedTags])
  );

  try {
    const response = await fetch("/api/gemini/suggest-tags", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ content, category, details }),
    });

    if (!response.ok) {
      return localPool;
    }

    const data = await response.json();
    const merged: string[] = [];
    const seen = new Set<string>();
    const add = (raw: unknown) => {
      if (typeof raw !== "string") return;
      const norm = normalizeTag(raw);
      if (!norm || seen.has(norm)) return;
      seen.add(norm);
      merged.push(norm);
    };

    if (Array.isArray(data.suggestedMoodTags)) {
      data.suggestedMoodTags.forEach(add);
    }
    localPool.forEach(add);
    return merged.slice(0, 10);
  } catch {
    return localPool;
  }
}

export async function generateLifeStory(entries: JournalEntry[]): Promise<string> {
  if (entries.length === 0) {
    return "Start journaling to see your calling alignment, habits, and dream symbols crystallize into a cohesive perspective.";
  }

  try {
    const response = await fetch("/api/gemini/life-story", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ entries }),
    });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const data = await response.json();
    return data.text || "Your journey lies ahead.";
  } catch (error) {
    console.error("Failed to generate life story:", error);
    return "Keep journal entries consistent to receive updated life journey narratives.";
  }
}

export async function generateWeeklyReviewAnalysis(entries: JournalEntry[]): Promise<string> {
  if (entries.length === 0) {
    return "Add entries across SWOT, Dreams, Habits, and Calling to generate a comprehensive alignment report.";
  }

  try {
    const response = await fetch("/api/gemini/weekly-review", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ entries }),
    });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const data = await response.json();
    return (
      data.text ||
      "Review completed. Complete more journal cards of SWOT or habits to see deeper correlations."
    );
  } catch (error) {
    console.error("Failed to generate weekly review:", error);
    return "Analysis service temporarily offline. Write a new entry to try again.";
  }
}

export async function generatePrompt(category: JournalCategory) {
  const prompts: Record<JournalCategory, string> = {
    Dream: "Capture dream narratives with sleep parameters, lucid tracking indicators, and symbols.",
    Gratitude: "Focus on daily appreciation, minor successes, and small steps of self-improvement.",
    SWOT: "Analyze situations, projects, or self-sabotaging habits systematically via a structured SWOT grid.",
    Calling: "Align past triggers and future goals by comparing past, present, and targeted lifepaths.",
    Decision: "Evaluate multidimensional choices using risk analyses, heatmap score comparisons, and long-term consequences.",
    Habit: "Perform trigger-response charting, visual habit tracking, and behavioral loop mapping.",
  };

  return prompts[category] || "Start recording reflections and feelings systematically.";
}

export async function generateEntryTlDrSummary(
  entry: Pick<
    JournalEntry,
    | "category"
    | "content"
    | "dreamDetails"
    | "gratitudeDetails"
    | "swotDetails"
    | "callingDetails"
    | "decisionDetails"
    | "habitDetails"
  >,
  aiDepth: AiDepthLevel = "concise"
): Promise<string> {
  const response = await fetch("/api/gemini/entry-summary", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      category: entry.category,
      content: entry.content,
      aiDepth,
      details: {
        dreamDetails: entry.dreamDetails,
        gratitudeDetails: entry.gratitudeDetails,
        swotDetails: entry.swotDetails,
        callingDetails: entry.callingDetails,
        decisionDetails: entry.decisionDetails,
        habitDetails: entry.habitDetails,
      },
    }),
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(
      typeof data?.error === "string" && data.error.trim()
        ? data.error
        : `Summary request failed (${response.status}).`
    );
  }

  const summary = typeof data?.summary === "string" ? data.summary.trim() : "";
  if (!summary) {
    throw new Error("Gemini returned an empty summary. Please try again.");
  }
  return summary;
}
