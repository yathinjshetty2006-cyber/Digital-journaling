export type JournalCategory = 'Dream' | 'Gratitude' | 'SWOT' | 'Calling' | 'Decision' | 'Habit';

export type DreamCategory =
  | 'lucid'
  | 'survival'
  | 'future'
  | 'nightmare'
  | 'adventure'
  | 'emotional'
  | 'recurring'
  | 'abstract';

export interface DreamDetails {
  title: string;
  timeWokeUp: string;
  sleepQuality: 'poor' | 'fair' | 'good' | 'excellent';
  dreamCategory: DreamCategory;
  keyEmotions: string[];
  otherEmotion?: string;
  symbols: string;
  peopleOrAnimals?: string;
  places?: string;
  meaningReflection: string;
  lucidityLevel: 'fully' | 'partially' | 'not';
  realityCheckUsed?: string;
  intensity: number; // 1-10
}

export interface GratitudeDetails {
  gratefulFor: string;
  smallWin: string;
  improvementGoal: string;
}

export interface SWOTDetails {
  objective: string;
  strengths: string[];
  weaknesses: string[];
  opportunities: string[];
  threats: string[];
  strengthLevel: number; // 1-10
  weaknessImpact: number; // 1-10
  opportunityPotential: number; // 1-10
  threatSeverity: number; // 1-10
  reflection: string;
  actionPlan: {
    id: string;
    problem: string;
    action: string;
    deadline: string;
    status: 'pending' | 'in-progress' | 'completed';
  }[];
}

export interface IdentityRow {
  area: string;
  pastSelf: string;
  presentSelf: string;
  futureDirection: string;
}

export interface EmotionalRow {
  emotion: string;
  pastFrequency: string; // e.g., High, Med, Low
  presentFrequency: string;
  desiredState: string;
}

export interface CallingDetails {
  purpose: string;
  identityComparison: IdentityRow[];
  emotionalTracker: EmotionalRow[];
  callingSignals: string;
  lifeAlignment: number; // 1-10
  mentalClarity: number; // 1-10
  emotionalStability: number; // 1-10
  purposeDirection: number; // 1-10
  disciplineConsistency: number; // 1-10
  reflectionQuestions: {
    question: string;
    answer: string;
  }[];
  nextStep: string;
}

export interface OptionComparisonRow {
  id: string;
  option: string;
  benefits: string;
  risks: string;
  longTermImpact: string;
  emotionalFeeling: string;
}

export interface FactorRatingRow {
  factor: string;
  option1Rating: number; // 1-10
  option2Rating: number; // 1-10
  option3Rating: number; // 1-10;
}

export interface DecisionDetails {
  decisionTitle: string;
  optionsComparison: OptionComparisonRow[];
  decisionHeatmap: FactorRatingRow[];
  finalReflection: string;
}

export interface TriggerAnalysisRow {
  id: string;
  trigger: string;
  emotion: string;
  actionTaken: string;
  result: string;
}

export interface WeeklyVisualizationRow {
  day: string;
  energy: 'low' | 'medium' | 'high';
  focus: 'low' | 'medium' | 'high';
  mood: 'low' | 'medium' | 'high';
  discipline: 'low' | 'medium' | 'high';
}

export interface HabitDetails {
  habitName: string;
  triggerAnalysis: TriggerAnalysisRow[];
  weeklyVisualization: WeeklyVisualizationRow[];
  insight: string;
}

export interface JournalEntry {
  id: string;
  timestamp: string;
  category: JournalCategory;
  content: string; // Unified or main markdown summary
  sentiment: 'positive' | 'neutral' | 'negative';
  moodTags: string[];
  summary: string;
  moodEmoji?: string;
  favorite?: boolean;
  dreamDetails?: DreamDetails;
  gratitudeDetails?: GratitudeDetails;
  swotDetails?: SWOTDetails;
  callingDetails?: CallingDetails;
  decisionDetails?: DecisionDetails;
  habitDetails?: HabitDetails;
}

export interface JournalTemplate {
  id: string;
  category: JournalCategory;
  name: string;
  isActive: boolean;
  fields: {
    id: string;
    label: string;
    type: 'text' | 'textarea' | 'slider' | 'select' | 'table-identity' | 'table-emotional' | 'table-swot-action' | 'table-decision-options' | 'table-decision-heatmap' | 'table-habit-trigger' | 'table-habit-weekly' | 'chips' | 'grid-swot';
    placeholder?: string;
    options?: string[]; // for select or chips
    defaultValue?: any;
  }[];
}

export type BackgroundAmbiance = 
  | 'aurora' 
  | 'technical-grid' 
  | 'dot-matrix' 
  | 'parchment' 
  | 'cosmic' 
  | 'minimal';

export type AppFontMood = 'sans' | 'serif' | 'mono';
export type AiDepthLevel = 'concise' | 'deep' | 'strategic';
export type VoiceDictationLang = 'en-US' | 'en-GB' | 'es-ES' | 'fr-FR' | 'de-DE' | 'ja-JP';

export type ThemePresetId =
  | 'default-emerald'
  | 'nature-green'
  | 'ocean-blue'
  | 'lavender-dreams'
  | 'sunset-warmth'
  | 'minimalist'
  | 'forest-calm'
  | 'midnight'
  | 'custom';

export type TypographyPresetId =
  | 'modern'
  | 'elegant'
  | 'soft-friendly'
  | 'editorial'
  | 'minimal'
  | 'custom';

export type FontFamilyChoice =
  | 'Poppins'
  | 'Inter'
  | 'Lora'
  | 'Nunito'
  | 'Merriweather'
  | 'Lato';

export type TextSpacingChoice = 'tight' | 'normal' | 'relaxed' | 'wide';

export interface ThemeColorPalette {
  primary: string;
  accent: string;
  background: string;
  surface: string;
  text: string;
  mutedText: string;
}

export interface CustomTypographyConfig {
  presetId: TypographyPresetId;
  headingFont: FontFamilyChoice;
  bodyFont: FontFamilyChoice;
  fontSizePx: number; // 13 to 18
  textSpacing: TextSpacingChoice;
  lineHeight: number; // 1.4 to 1.9
}

export interface CustomThemeConfig {
  presetId: ThemePresetId;
  colors: ThemeColorPalette;
  typography: CustomTypographyConfig;
}

export interface SavedCustomTheme {
  id: string;
  name: string;
  mode: 'light' | 'dark' | 'system';
  config: CustomThemeConfig;
  createdAt: string;
}

export interface AppSettings {
  // General & Editor
  defaultCategory: JournalCategory;
  autoSaveInterval: number; // in seconds (0 = off, 30, 60, 120)
  autoScrollOnDictate: boolean;
  voiceLanguage: VoiceDictationLang;
  showMarkdownPreview: boolean;

  // Appearance & Background Ambiance (Includes all components in background)
  backgroundAmbiance: BackgroundAmbiance;
  backgroundIntensity: number; // 20-100
  backgroundAnimation: boolean;
  fontMood: AppFontMood;
  contentDensity: 'comfortable' | 'compact';
  theme: 'light' | 'dark' | 'system';
  themeConfig: CustomThemeConfig;
  savedCustomThemes: SavedCustomTheme[];

  // AI Intelligence
  aiSynthesisDepth: AiDepthLevel;
  autoSentimentAnalysis: boolean;
  weeklyReviewReminderDay: 'sunday' | 'monday' | 'friday';

  // Privacy & Data
  privacyMode: boolean; // Blurs sensitive text in public views
}

export const DEFAULT_THEME_CONFIG: CustomThemeConfig = {
  presetId: 'default-emerald',
  colors: {
    primary: '#059669',
    accent: '#10B981',
    background: '#07090D',
    surface: '#0E1017',
    text: '#F5F5F5',
    mutedText: '#A3A3A3',
  },
  typography: {
    presetId: 'modern',
    headingFont: 'Poppins',
    bodyFont: 'Inter',
    fontSizePx: 15,
    textSpacing: 'normal',
    lineHeight: 1.65,
  },
};

export const DEFAULT_APP_SETTINGS: AppSettings = {
  defaultCategory: 'Dream',
  autoSaveInterval: 60,
  autoScrollOnDictate: true,
  voiceLanguage: 'en-US',
  showMarkdownPreview: true,
  backgroundAmbiance: 'aurora',
  backgroundIntensity: 65,
  backgroundAnimation: true,
  fontMood: 'sans',
  contentDensity: 'comfortable',
  theme: 'dark',
  themeConfig: DEFAULT_THEME_CONFIG,
  savedCustomThemes: [],
  aiSynthesisDepth: 'deep',
  autoSentimentAnalysis: true,
  weeklyReviewReminderDay: 'sunday',
  privacyMode: false,
};

