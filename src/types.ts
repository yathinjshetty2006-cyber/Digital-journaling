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

export interface JournalAudioNote {
  dataUrl: string;
  mimeType: string;
  durationSeconds: number;
  recordedAt: string;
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
  readLater?: boolean;
  isRead?: boolean;
  audioNote?: JournalAudioNote;
  dreamDetails?: DreamDetails;
  gratitudeDetails?: GratitudeDetails;
  swotDetails?: SWOTDetails;
  callingDetails?: CallingDetails;
  decisionDetails?: DecisionDetails;
  habitDetails?: HabitDetails;
}

export type CoreMoodEmotion =
  | 'calm'
  | 'energized'
  | 'hopeful'
  | 'reflective'
  | 'tired'
  | 'stressed';

export interface DailyMoodCheckIn {
  id: string;
  dateKey: string;
  emotion: CoreMoodEmotion;
  sentiment: 'positive' | 'neutral' | 'negative';
  intensity: number; // 1-5
  note?: string;
  recordedAt: string;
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
export type ReadingSpeed = 'slow' | 'average' | 'fast';
export type ReminderWeekday = 0 | 1 | 2 | 3 | 4 | 5 | 6;
export type ReminderChannel = 'in-app' | 'browser' | 'both';

export interface NotificationReminderSettings {
  moodCheckInEnabled: boolean;
  moodCheckInTime: string; // HH:MM (24h)
  moodCheckInDays: ReminderWeekday[];
  journalReflectionEnabled: boolean;
  journalReflectionTime: string; // HH:MM (24h)
  journalReflectionDays: ReminderWeekday[];
  onlyRemindIfPending: boolean;
  deliveryChannel: ReminderChannel;
  quietHoursEnabled: boolean;
  quietHoursStart: string; // HH:MM (24h)
  quietHoursEnd: string; // HH:MM (24h)
}

export type MembershipPlanId = 'free' | 'plus_monthly';
export type SubscriptionStatus = 'free' | 'active' | 'pending_verification' | 'cancelled';
export type PaymentCollectionMethod = 'upi' | 'payment_link' | 'razorpay_key';

export interface MerchantPaymentConfig {
  planName: string;
  priceInr: number;
  currency: 'INR';
  interval: 'month';
  payeeName: string;
  upiId: string;
  paymentLinkUrl: string;
  bankLabel: string;
  preferredMethod: PaymentCollectionMethod;
  isConfigured: boolean;
  updatedAt: string;
}

export interface CustomerMembership {
  id: string;
  planId: MembershipPlanId;
  planName: string;
  amountInr: number;
  currency: 'INR';
  interval: 'month';
  status: SubscriptionStatus;
  paymentMethodLabel: string;
  upiTransactionRef?: string;
  startedAt: string;
  renewsAt: string;
}

export type PaymentReceiptStatus = 'verified' | 'pending_verification' | 'simulated';

export interface PaymentReceipt {
  id: string;
  invoiceNumber: string;
  planId: MembershipPlanId;
  planName: string;
  amountInr: number;
  currency: 'INR';
  status: PaymentReceiptStatus;
  paymentMethodLabel: string;
  referenceCode?: string;
  payeeName: string;
  upiId?: string;
  issuedAt: string;
  periodStart: string;
  periodEnd: string;
  note?: string;
}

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
  readingSpeed: ReadingSpeed;
  dailyReadingGoalMinutes: number; // Daily reading goal in minutes per category (1-120)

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

  // Wellness Goal Tracking
  dailyWellnessGoal: number; // Daily journal entry target (1-20)
  dailyWellnessGoalFocus: string; // Optional short wellness intention label

  // Daily Reminders & Notifications
  reminders: NotificationReminderSettings;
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
  readingSpeed: 'average',
  dailyReadingGoalMinutes: 5,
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
  dailyWellnessGoal: 1,
  dailyWellnessGoalFocus: '',
  reminders: {
    moodCheckInEnabled: true,
    moodCheckInTime: '09:00',
    moodCheckInDays: [0, 1, 2, 3, 4, 5, 6],
    journalReflectionEnabled: true,
    journalReflectionTime: '20:00',
    journalReflectionDays: [0, 1, 2, 3, 4, 5, 6],
    onlyRemindIfPending: true,
    deliveryChannel: 'in-app',
    quietHoursEnabled: false,
    quietHoursStart: '22:00',
    quietHoursEnd: '07:00',
  },
};

