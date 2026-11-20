import { JournalTemplate } from "../types";

export const DEFAULT_TEMPLATES: JournalTemplate[] = [
  {
    id: "default-dream",
    category: "Dream",
    name: "Dream Reflection Template",
    isActive: true,
    fields: [
      {
        id: "dream-title",
        label: "Dream Title",
        type: "text",
        placeholder: "Give your memory a title...",
        defaultValue: ""
      },
      {
        id: "dream-time-woke",
        label: "Time Woke Up",
        type: "text",
        placeholder: "e.g. 7:15 AM",
        defaultValue: ""
      },
      {
        id: "dream-sleep-qual",
        label: "Sleep Quality",
        type: "select",
        options: ["poor", "fair", "good", "excellent"],
        defaultValue: "good"
      },
      {
        id: "dream-cat",
        label: "Dream Category",
        type: "select",
        options: [
          "lucid",
          "survival",
          "future",
          "nightmare",
          "adventure",
          "emotional",
          "recurring",
          "abstract"
        ],
        defaultValue: "lucid"
      },
      {
        id: "dream-desc",
        label: "Dream Description (Memory Narrative)",
        type: "textarea",
        placeholder: "Write down everything you can recall before it fades...",
        defaultValue: ""
      },
      {
        id: "dream-emotions",
        label: "Key Emotions Handled",
        type: "chips",
        options: ["Fear", "Happiness", "Curiosity", "Confusion", "Excitement", "Peace", "Stress", "Guilt", "Awe"],
        defaultValue: []
      },
      {
        id: "dream-other-emotion",
        label: "Other Emotions",
        type: "text",
        placeholder: "Any subtle undertones...",
        defaultValue: ""
      },
      {
        id: "dream-symbols",
        label: "Symbols (like elements, recurring icons)",
        type: "textarea",
        placeholder: "List prominent archetypes, natural elements (water, fire), recurring objects...",
        defaultValue: ""
      },
      {
        id: "dream-people-animals",
        label: "People or Animals",
        type: "textarea",
        placeholder: "List characters, family, friends, strangers, animals, or symbolic creatures...",
        defaultValue: ""
      },
      {
        id: "dream-places",
        label: "Places (Locations)",
        type: "textarea",
        placeholder: "List environments, specific rooms, buildings, landscapes, or cities...",
        defaultValue: ""
      },
      {
        id: "dream-meaning",
        label: "Possible Meaning or Reflection",
        type: "textarea",
        placeholder: "What message might your subconscious mind be communicating here?",
        defaultValue: ""
      },
      {
        id: "dream-lucidity",
        label: "Lucidity Awareness Level",
        type: "select",
        options: ["Fully Aware", "Partially Aware", "Not Aware"],
        defaultValue: "Not Aware"
      },
      {
        id: "dream-rc",
        label: "Reality Check Used (Optional)",
        type: "text",
        placeholder: "e.g. counting fingers, clocks, hand examination",
        defaultValue: ""
      },
      {
        id: "dream-intensity",
        label: "Dream Sensory Intensity Rating",
        type: "slider",
        placeholder: "1-10 scale",
        defaultValue: 5
      }
    ]
  },
  {
    id: "default-gratitude",
    category: "Gratitude",
    name: "Standard Gratitude Points",
    isActive: true,
    fields: [
      {
        id: "grat-points",
        label: "Today's Gratitude Points",
        type: "textarea",
        placeholder: "List 2-3 specific things you appreciated today and why...",
        defaultValue: ""
      },
      {
        id: "grat-win",
        label: "Small Win Today",
        type: "textarea",
        placeholder: "What went right (even the tiny progress metrics)?",
        defaultValue: ""
      },
      {
        id: "grat-goal",
        label: "One Thing I Want to Improve Tomorrow",
        type: "text",
        placeholder: "A simple micro-step for tomorrow...",
        defaultValue: ""
      }
    ]
  },
  {
    id: "default-swot",
    category: "SWOT",
    name: "SWOT Strategic Grid",
    isActive: true,
    fields: [
      {
        id: "swot-objective",
        label: "Objective or Situation",
        type: "text",
        placeholder: "What decision, situation, habit, or project are you analyzing?",
        defaultValue: ""
      },
      {
        id: "swot-grid",
        label: "SWOT Matrix Input",
        type: "grid-swot",
        defaultValue: {
          strengths: ["", "", ""],
          weaknesses: ["", "", ""],
          opportunities: ["", "", ""],
          threats: ["", "", ""]
        }
      },
      {
        id: "swot-strength-lvl",
        label: "Strength Level",
        type: "slider",
        defaultValue: 5
      },
      {
        id: "swot-weakness-impact",
        label: "Weakness Impact Scale",
        type: "slider",
        defaultValue: 5
      },
      {
        id: "swot-opp-potential",
        label: "Opportunity Potential Score",
        type: "slider",
        defaultValue: 5
      },
      {
        id: "swot-threat-sev",
        label: "Threat Severity Score",
        type: "slider",
        defaultValue: 5
      },
      {
        id: "swot-reflection",
        label: "SWOT Pattern Summary & Reflections",
        type: "textarea",
        placeholder: "What conclusions are immediately evident looking at this landscape?",
        defaultValue: ""
      },
      {
        id: "swot-action-plan",
        label: "Action Plan Grid",
        type: "table-swot-action",
        defaultValue: [
          { id: "ap-1", problem: "Weakness 1", action: "Implementation item", deadline: "Target Date", status: "pending" }
        ]
      }
    ]
  },
  {
    id: "default-calling",
    category: "Calling",
    name: "Past vs Present Alignment Analysis",
    isActive: true,
    fields: [
      {
        id: "calling-purpose",
        label: "Primary Core Purpose",
        type: "textarea",
        placeholder: "Define what long-term values, fields, and activities create a feeling of flow and deep utility...",
        defaultValue: ""
      },
      {
        id: "calling-identity-table",
        label: "Identity Comparison Matrix",
        type: "table-identity",
        defaultValue: [
          { area: "Interests", pastSelf: "", presentSelf: "", futureDirection: "" },
          { area: "Skills", pastSelf: "", presentSelf: "", futureDirection: "" },
          { area: "Goals", pastSelf: "", presentSelf: "", futureDirection: "" },
          { area: "Mindset", pastSelf: "", presentSelf: "", futureDirection: "" },
          { area: "Energy", pastSelf: "", presentSelf: "", futureDirection: "" },
          { area: "Habits", pastSelf: "", presentSelf: "", futureDirection: "" },
          { area: "Social Circle", pastSelf: "", presentSelf: "", futureDirection: "" },
          { area: "Purpose", pastSelf: "", presentSelf: "", futureDirection: "" }
        ]
      },
      {
        id: "calling-emotion-table",
        label: "Emotional Frequency Tracker",
        type: "table-emotional",
        defaultValue: [
          { emotion: "Anxiety", pastFrequency: "Medium", presentFrequency: "Medium", desiredState: "Low" },
          { emotion: "Confidence", pastFrequency: "Medium", presentFrequency: "Medium", desiredState: "High" },
          { emotion: "Curiosity", pastFrequency: "Medium", presentFrequency: "Medium", desiredState: "High" },
          { emotion: "Motivation", pastFrequency: "Medium", presentFrequency: "Medium", desiredState: "High" },
          { emotion: "Peace", pastFrequency: "Medium", presentFrequency: "Medium", desiredState: "High" }
        ]
      },
      {
        id: "calling-signals",
        label: "Athenticity Calling Signals",
        type: "textarea",
        placeholder: "List recurring interests, childhood scripts, feedback, or gut instincts that consistently reappear...",
        defaultValue: ""
      },
      {
        id: "calling-life-align",
        label: "Current Live Alignment Index",
        type: "slider",
        defaultValue: 6
      },
      {
        id: "calling-mental-clarity",
        label: "Mental Clarity Level",
        type: "slider",
        defaultValue: 5
      },
      {
        id: "calling-emo-stability",
        label: "Emotional Stability Level",
        type: "slider",
        defaultValue: 5
      },
      {
        id: "calling-purpose-dir",
        label: "Purpose Direction Clarity",
        type: "slider",
        defaultValue: 5
      },
      {
        id: "calling-disc-consistency",
        label: "Discipline Consistency",
        type: "slider",
        defaultValue: 5
      },
      {
        id: "calling-refl-questions",
        label: "Critical Reflection Prompt Questions",
        type: "textarea",
        placeholder: "Reflect on this: What changed most? What patterns keep repeating? What am I ignoring?",
        defaultValue: ""
      },
      {
        id: "calling-next-step",
        label: "Immediate Next Pragmatic Action",
        type: "text",
        placeholder: "One action to move closer to your target direction...",
        defaultValue: ""
      }
    ]
  },
  {
    id: "default-decision",
    category: "Decision",
    name: "Weighted Decision Matrix",
    isActive: true,
    fields: [
      {
        id: "dec-title",
        label: "Decision Title",
        type: "text",
        placeholder: "e.g. Career Transition vs Remaining",
        defaultValue: ""
      },
      {
        id: "dec-options",
        label: "Option Landscape Comparison",
        type: "table-decision-options",
        defaultValue: [
          { id: "o-1", option: "Option 1", benefits: "", risks: "", longTermImpact: "", emotionalFeeling: "" },
          { id: "o-2", option: "Option 2", benefits: "", risks: "", longTermImpact: "", emotionalFeeling: "" }
        ]
      },
      {
        id: "dec-heatmap",
        label: "Decision Heatmap Rating Matrix",
        type: "table-decision-heatmap",
        defaultValue: [
          { factor: "Logic & Rationality", option1Rating: 5, option2Rating: 5, option3Rating: 5 },
          { factor: "Emotional Fit & Gut Feeling", option1Rating: 5, option2Rating: 5, option3Rating: 5 },
          { factor: "Growth & Learning Potential", option1Rating: 5, option2Rating: 5, option3Rating: 5 },
          { factor: "Financial/Resource Impact", option1Rating: 5, option2Rating: 5, option3Rating: 5 },
          { factor: "Mental & Physical Health Impact", option1Rating: 5, option2Rating: 5, option3Rating: 5 },
          { factor: "Sustainability & Vitality", option1Rating: 5, option2Rating: 5, option3Rating: 5 }
        ]
      },
      {
        id: "dec-final-refl",
        label: "Final Analytical Choice Alignments",
        type: "textarea",
        placeholder: "Which choice strikes the optimal balance of longevity, values, and energy?",
        defaultValue: ""
      }
    ]
  },
  {
    id: "default-habit",
    category: "Habit",
    name: "Trigger Mechanism & Weekly Habit Journal",
    isActive: true,
    fields: [
      {
        id: "habit-name",
        label: "Habit or Mental Pattern Under Analysis",
        type: "text",
        placeholder: "Name of the loop, behavior, or dynamic...",
        defaultValue: ""
      },
      {
        id: "habit-trigger-analysis",
        label: "Trigger-Response Loop Charting",
        type: "table-habit-trigger",
        defaultValue: [
          { id: "tr-1", trigger: "Context (e.g. isolation, late evening)", emotion: "Anxiety, boredom", actionTaken: "Mindless scrolling", result: "Fatigue, delayed sleep quality" }
        ]
      },
      {
        id: "habit-weekly",
        label: "Weekly Pattern Tracker",
        type: "table-habit-weekly",
        defaultValue: [
          { day: "Monday", energy: "medium", focus: "medium", mood: "medium", discipline: "medium" },
          { day: "Tuesday", energy: "medium", focus: "medium", mood: "medium", discipline: "medium" },
          { day: "Wednesday", energy: "medium", focus: "medium", mood: "medium", discipline: "medium" },
          { day: "Thursday", energy: "medium", focus: "medium", mood: "medium", discipline: "medium" },
          { day: "Friday", energy: "medium", focus: "medium", mood: "medium", discipline: "medium" },
          { day: "Saturday", energy: "medium", focus: "medium", mood: "medium", discipline: "medium" },
          { day: "Sunday", energy: "medium", focus: "medium", mood: "medium", discipline: "medium" }
        ]
      },
      {
        id: "habit-insight",
        label: "Core Behavioral Insights",
        type: "textarea",
        placeholder: "What structural triggers, cognitive gaps, or environment adjustments have become clear?",
        defaultValue: ""
      }
    ]
  }
];
