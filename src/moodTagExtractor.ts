import { JournalCategory } from "./types";
import { normalizeTag } from "./entrySearch";

export interface ContentMoodExtractionResult {
  extractedTags: string[];
  suggestedTags: string[];
  inferredSentiment: "positive" | "neutral" | "negative";
  fallbackSummary: string;
}

interface MoodKeywordRule {
  tag: string;
  polarity: "positive" | "neutral" | "negative";
  patterns: RegExp[];
}

const MOOD_LEXICON_RULES: MoodKeywordRule[] = [
  {
    tag: "#grateful",
    polarity: "positive",
    patterns: [/\bgrateful\b/i, /\bgratitude\b/i, /\bthankful\b/i, /\bblessed\b/i, /\bappreciat/i],
  },
  {
    tag: "#happy",
    polarity: "positive",
    patterns: [/\bhappy\b/i, /\bjoy(ful)?\b/i, /\bdelight/i, /\bcheerful\b/i, /\bsmiling\b/i],
  },
  {
    tag: "#calm",
    polarity: "positive",
    patterns: [/\bcalm\b/i, /\bserene\b/i, /\bpeace(ful)?\b/i, /\btranquil\b/i, /\bstillness\b/i, /\brelax(ed|ing)?\b/i],
  },
  {
    tag: "#hopeful",
    polarity: "positive",
    patterns: [/\bhopeful\b/i, /\boptimis(m|tic)\b/i, /\bencourag/i, /\bpromising\b/i, /\blooking forward\b/i],
  },
  {
    tag: "#focused",
    polarity: "positive",
    patterns: [/\bfocus(ed)?\b/i, /\bdeep work\b/i, /\bconcentrat/i, /\bdetermined\b/i, /\bdiscipline(d)?\b/i],
  },
  {
    tag: "#inspired",
    polarity: "positive",
    patterns: [/\binspir(ed|ing|ation)\b/i, /\bcreativ(e|ity)\b/i, /\bbreakthrough\b/i, /\baha\b/i, /\bspark\b/i],
  },
  {
    tag: "#energized",
    polarity: "positive",
    patterns: [/\benergi(zed|etic)\b/i, /\bvibrant\b/i, /\brefreshed\b/i, /\bmotivat(ed|ion)\b/i, /\bexcited\b/i],
  },
  {
    tag: "#proud",
    polarity: "positive",
    patterns: [/\bproud\b/i, /\baccomplish/i, /\bmilestone\b/i, /\bsmall win\b/i, /\bvictory\b/i],
  },
  {
    tag: "#clarity",
    polarity: "positive",
    patterns: [/\bclarity\b/i, /\bclear-headed\b/i, /\balignment\b/i, /\baligned\b/i, /\bconfident\b/i],
  },
  {
    tag: "#resilient",
    polarity: "positive",
    patterns: [/\bresilien(t|ce)\b/i, /\bovercame\b/i, /\bpersistent\b/i, /\bgrounded\b/i, /\bsteady\b/i],
  },
  {
    tag: "#reflective",
    polarity: "neutral",
    patterns: [/\breflect(ive|ing|ion)?\b/i, /\bcontemplat/i, /\bponder/i, /\bintrospect/i, /\bwonder(ing)?\b/i],
  },
  {
    tag: "#curious",
    polarity: "neutral",
    patterns: [/\bcurious\b/i, /\bcuriosity\b/i, /\bexplor(e|ing)\b/i, /\bquestioning\b/i, /\bdiscover/i],
  },
  {
    tag: "#lucid",
    polarity: "neutral",
    patterns: [/\blucid\b/i, /\baware(ness)?\b/i, /\breality check\b/i, /\bvivid\b/i, /\bsymbol/i],
  },
  {
    tag: "#uncertain",
    polarity: "neutral",
    patterns: [/\buncertain\b/i, /\bunsure\b/i, /\bambivalent\b/i, /\bconflict(ed)?\b/i, /\btorn\b/i, /\bdilemma\b/i],
  },
  {
    tag: "#nostalgic",
    polarity: "neutral",
    patterns: [/\bnostalgi(a|c)\b/i, /\bmemory\b/i, /\bchildhood\b/i, /\bpast self\b/i, /\bbittersweet\b/i],
  },
  {
    tag: "#anxious",
    polarity: "negative",
    patterns: [/\banxious\b/i, /\banxiety\b/i, /\bworried\b/i, /\bworry\b/i, /\bnervous\b/i, /\brestless\b/i, /\bfear(ful)?\b/i],
  },
  {
    tag: "#stressed",
    polarity: "negative",
    patterns: [/\bstress(ed|ful)?\b/i, /\bpressur(e|ed)\b/i, /\btense\b/i, /\bdeadline\b/i, /\bpanic\b/i],
  },
  {
    tag: "#overwhelmed",
    polarity: "negative",
    patterns: [/\boverwhelm(ed|ing)?\b/i, /\btoo much\b/i, /\bchaotic\b/i, /\bscattered\b/i, /\bburnout\b/i],
  },
  {
    tag: "#tired",
    polarity: "negative",
    patterns: [/\btired\b/i, /\bexhaust(ed|ing)?\b/i, /\bfatigue(d)?\b/i, /\bdrained\b/i, /\bsleepy\b/i, /\binsomnia\b/i],
  },
  {
    tag: "#frustrated",
    polarity: "negative",
    patterns: [/\bfrustrat(ed|ing|ion)\b/i, /\birritat/i, /\bannoy(ed|ing)?\b/i, /\bstuck\b/i, /\bprocrastinat/i],
  },
  {
    tag: "#sad",
    polarity: "negative",
    patterns: [/\bsad(ness)?\b/i, /\blonely\b/i, /\bgrief\b/i, /\bdisappoint(ed|ing)?\b/i, /\bheavy\b/i, /\bdowncast\b/i],
  },
];

function slugTag(raw: string): string {
  const cleaned = raw
    .trim()
    .toLowerCase()
    .replace(/^#+/, "")
    .replace(/[^a-z0-9-\s_]/g, "")
    .replace(/[\s_]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");
  if (!cleaned || cleaned.length < 2) return "";
  return normalizeTag(`#${cleaned.slice(0, 28)}`);
}

function collectStructuredText(category: JournalCategory, details?: Record<string, any>): string[] {
  const parts: string[] = [];
  if (!details) return parts;

  if (category === "Dream" && details.dreamDetails) {
    const d = details.dreamDetails;
    parts.push(
      d.title,
      d.dreamCategory,
      d.sleepQuality,
      ...(d.keyEmotions || []),
      d.otherEmotion,
      d.symbols,
      d.peopleOrAnimals,
      d.places,
      d.meaningReflection
    );
  } else if (category === "Gratitude" && details.gratitudeDetails) {
    const g = details.gratitudeDetails;
    parts.push(g.gratefulFor, g.smallWin, g.improvementGoal);
  } else if (category === "SWOT" && details.swotDetails) {
    const s = details.swotDetails;
    parts.push(
      s.objective,
      ...(s.strengths || []),
      ...(s.weaknesses || []),
      ...(s.opportunities || []),
      ...(s.threats || []),
      s.reflection
    );
  } else if (category === "Calling" && details.callingDetails) {
    const c = details.callingDetails;
    parts.push(c.purpose, c.callingSignals, c.nextStep);
    if (Array.isArray(c.emotionalTracker)) {
      for (const row of c.emotionalTracker) {
        parts.push(row.emotion, row.desiredState);
      }
    }
    if (Array.isArray(c.reflectionQuestions)) {
      for (const q of c.reflectionQuestions) {
        parts.push(q.answer);
      }
    }
  } else if (category === "Decision" && details.decisionDetails) {
    const dec = details.decisionDetails;
    parts.push(dec.decisionTitle, dec.finalReflection);
    if (Array.isArray(dec.optionsComparison)) {
      for (const opt of dec.optionsComparison) {
        parts.push(opt.option, opt.benefits, opt.risks, opt.emotionalFeeling);
      }
    }
  } else if (category === "Habit" && details.habitDetails) {
    const h = details.habitDetails;
    parts.push(h.habitName, h.insight);
    if (Array.isArray(h.triggerAnalysis)) {
      for (const row of h.triggerAnalysis) {
        parts.push(row.trigger, row.emotion, row.actionTaken, row.result);
      }
    }
  }

  return parts.filter((p): p is string => typeof p === "string" && p.trim().length > 0);
}

/**
 * Deterministically analyzes journal narrative and structured module fields
 * to extract custom mood tags, secondary suggestions, and emotional polarity.
 * Used both for real-time draft tag suggestions and as a resilient fallback/augmenter
 * alongside server-side Gemini analysis.
 */
export function extractCustomMoodTagsFromContent(
  content: string,
  category: JournalCategory,
  details?: Record<string, any>
): ContentMoodExtractionResult {
  const textSegments = [content, ...collectStructuredText(category, details)].filter(Boolean);
  const fullText = textSegments.join(" ").trim();

  const matchedTags: string[] = [];
  const seen = new Set<string>();
  let positiveScore = 0;
  let negativeScore = 0;

  const pushTag = (raw: string) => {
    const normalized = slugTag(raw);
    if (!normalized || seen.has(normalized)) return;
    seen.add(normalized);
    matchedTags.push(normalized);
  };

  // 1. Extract explicit #hashtags already written in content
  const explicitHashtags = fullText.match(/#[a-zA-Z][a-zA-Z0-9_-]{1,24}/g) || [];
  for (const tag of explicitHashtags) {
    pushTag(tag);
  }

  // 2. Extract explicit emotion chips / fields from structured modules
  if (category === "Dream" && details?.dreamDetails) {
    const dd = details.dreamDetails;
    if (Array.isArray(dd.keyEmotions)) {
      for (const emo of dd.keyEmotions) {
        pushTag(emo);
      }
    }
    if (dd.otherEmotion) {
      for (const part of String(dd.otherEmotion).split(/[,;/]+/)) {
        if (part.trim().length >= 3 && part.trim().length <= 24) {
          pushTag(part);
        }
      }
    }
    if (dd.lucidityLevel === "fully" || dd.lucidityLevel === "partially") {
      pushTag("#lucid");
    }
    if (dd.dreamCategory) {
      pushTag(`#${dd.dreamCategory}`);
    }
  } else if (category === "Decision" && details?.decisionDetails?.optionsComparison) {
    for (const opt of details.decisionDetails.optionsComparison) {
      if (opt.emotionalFeeling && opt.emotionalFeeling.trim().length <= 24) {
        pushTag(opt.emotionalFeeling);
      }
    }
  } else if (category === "Habit" && details?.habitDetails?.triggerAnalysis) {
    for (const row of details.habitDetails.triggerAnalysis) {
      if (row.emotion && row.emotion.trim().length <= 24) {
        pushTag(row.emotion);
      }
    }
  }

  // 3. Scan text against emotional & psychological mood lexicon
  for (const rule of MOOD_LEXICON_RULES) {
    if (rule.patterns.some((rx) => rx.test(fullText))) {
      pushTag(rule.tag);
      if (rule.polarity === "positive") positiveScore += 1;
      if (rule.polarity === "negative") negativeScore += 1;
    }
  }

  // 4. Add contextual category anchors if fewer than 3 tags were extracted
  const categoryDefaults: Record<JournalCategory, string[]> = {
    Dream: ["#subconscious", "#dreamscape", "#reflective"],
    Gratitude: ["#gratitude", "#appreciation", "#mindful"],
    SWOT: ["#strategic", "#self-awareness", "#growth"],
    Calling: ["#purpose", "#alignment", "#identity"],
    Decision: ["#clarity", "#decision-making", "#perspective"],
    Habit: ["#habit-loop", "#consistency", "#behavior"],
  };

  for (const fallback of categoryDefaults[category] || ["#reflective"]) {
    if (matchedTags.length >= 4) break;
    pushTag(fallback);
  }

  // Build extra suggestions from remaining category defaults + related mood tags
  const suggestedPool: string[] = [...(categoryDefaults[category] || [])];
  if (positiveScore > negativeScore) {
    suggestedPool.push("#optimistic", "#grounded", "#momentum");
  } else if (negativeScore > positiveScore) {
    suggestedPool.push("#self-compassion", "#release", "#recovery");
  } else {
    suggestedPool.push("#mindful", "#curious", "#balanced");
  }

  const suggestedTags: string[] = [];
  const suggestedSeen = new Set<string>(matchedTags);
  for (const candidate of suggestedPool) {
    const norm = slugTag(candidate);
    if (norm && !suggestedSeen.has(norm)) {
      suggestedSeen.add(norm);
      suggestedTags.push(norm);
    }
  }

  let inferredSentiment: "positive" | "neutral" | "negative" = "neutral";
  if (category === "Gratitude" && negativeScore === 0) {
    inferredSentiment = "positive";
  } else if (positiveScore > negativeScore) {
    inferredSentiment = "positive";
  } else if (negativeScore > positiveScore) {
    inferredSentiment = "negative";
  }

  const tagPreview = matchedTags.slice(0, 3).join(", ");
  const fallbackSummary =
    fullText.length > 0
      ? `${category} reflection analyzed with key mood signals (${tagPreview}).`
      : `${category} entry recorded and indexed for reflection.`;

  return {
    extractedTags: matchedTags.slice(0, 6),
    suggestedTags: suggestedTags.slice(0, 5),
    inferredSentiment,
    fallbackSummary,
  };
}
