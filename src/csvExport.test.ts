import { describe, expect, it } from "vitest";
import { buildSingleEntryJsonExport } from "./csvExport";
import { JournalEntry } from "./types";

describe("buildSingleEntryJsonExport", () => {
  it("builds valid formatted JSON containing the individual entry data and deterministic filename", () => {
    const entry: JournalEntry = {
      id: "abc12345-6789-def0",
      timestamp: "2026-11-28T16:10:00.000Z",
      category: "Dream",
      content: "Flew over a crystalline mountain ridge at dawn.",
      sentiment: "positive",
      moodTags: ["#lucid", "#calm"],
      summary: "Peaceful lucid flight reflection.",
      favorite: true,
      readLater: false,
      dreamDetails: {
        title: "Crystalline Ridge",
        timeWokeUp: "06:30",
        sleepQuality: "excellent",
        dreamCategory: "lucid",
        keyEmotions: ["calm", "awe"],
        symbols: "mountains, dawn",
        meaningReflection: "Sense of clarity and freedom.",
        lucidityLevel: "fully",
        intensity: 9,
      },
    };

    const exportedAt = new Date("2026-11-28T18:00:00.000Z");
    const { filename, json } = buildSingleEntryJsonExport(entry, exportedAt);

    expect(filename).toMatch(/^journal-entry-dream-\d{4}-\d{2}-\d{2}-abc12345\.json$/);

    const parsed = JSON.parse(json);
    expect(parsed.exportMetadata).toEqual({
      exportedAt: "2026-11-28T18:00:00.000Z",
      exportType: "SingleEntry",
      app: "Synergistic Journaling System",
      version: "1.0.0",
      entryId: "abc12345-6789-def0",
      category: "Dream",
    });
    expect(parsed.entry).toEqual(entry);
  });
});
