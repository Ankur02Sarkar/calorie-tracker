// Core data types for the calorie tracker

export interface FoodEntry {
  id: string;
  name: string;
  calories: number;
  quantity: number;
  unit: string; // 'grams', 'pieces', 'cups', etc.
  mealType: 'breakfast' | 'lunch' | 'dinner' | 'snack';
  timestamp: string; // ISO string
  date: string; // YYYY-MM-DD format
  aiAnalyzed?: boolean;
  confidence?: number; // 0-1 for AI confidence
  nutritionalInfo?: NutritionalInfo;
  imageUrl?: string;
}

export interface NutritionalInfo {
  protein: number; // grams
  carbs: number; // grams
  fat: number; // grams
  fiber: number; // grams
  sugar: number; // grams
  sodium: number; // mg
}

export interface DailyGoal {
  id: string;
  date: string; // YYYY-MM-DD format
  calorieTarget: number;
  proteinTarget?: number;
  carbsTarget?: number;
  fatTarget?: number;
  createdAt: string;
  updatedAt: string;
}

export interface UserSettings {
  id: string;
  defaultCalorieGoal: number;
  units: 'metric' | 'imperial';
  notifications: {
    enabled: boolean;
    breakfast: string; // HH:MM format
    lunch: string;
    dinner: string;
    snacks: string[];
  };
  aiSettings: {
    enabled: boolean;
    autoAnalyze: boolean;
    confidenceThreshold: number; // 0-1
  };
  theme: 'light' | 'dark' | 'system';
  createdAt: string;
  updatedAt: string;
}

export interface DailySummary {
  date: string; // YYYY-MM-DD format
  totalCalories: number;
  calorieGoal: number;
  totalProtein: number;
  totalCarbs: number;
  totalFat: number;
  mealBreakdown: {
    breakfast: number;
    lunch: number;
    dinner: number;
    snack: number;
  };
  foodEntries: FoodEntry[];
}

export interface WeeklySummary {
  weekStart: string; // YYYY-MM-DD format (Monday)
  weekEnd: string; // YYYY-MM-DD format (Sunday)
  averageCalories: number;
  totalCalories: number;
  daysOnTarget: number;
  dailySummaries: DailySummary[];
}

export interface AIAnalysisResult {
  foodName: string;
  calories: number;
  confidence: number;
  nutritionalInfo: NutritionalInfo;
  suggestions: string[];
  warnings: string[];
}

// Storage keys
export const STORAGE_KEYS = {
  FOOD_ENTRIES: 'calorie-tracker-food-entries',
  DAILY_GOALS: 'calorie-tracker-daily-goals',
  USER_SETTINGS: 'calorie-tracker-user-settings',
  DAILY_SUMMARIES: 'calorie-tracker-daily-summaries',
  OFFLINE_QUEUE: 'calorie-tracker-offline-queue',
  AI_CACHE: 'calorie-tracker-ai-cache',
} as const;

// Utility types
export type MealType = FoodEntry['mealType'];
export type StorageKey = typeof STORAGE_KEYS[keyof typeof STORAGE_KEYS];

// API types for AI integration
export interface AIRequest {
  imageBase64?: string;
  foodDescription?: string;
  mealType: MealType;
  context?: {
    timeOfDay: string;
    previousMeals: FoodEntry[];
  };
}

export interface AIResponse {
  success: boolean;
  data?: AIAnalysisResult;
  error?: string;
  rateLimited?: boolean;
}

// Notification types
export interface NotificationSchedule {
  id: string;
  type: MealType;
  time: string; // HH:MM format
  enabled: boolean;
  message: string;
}

// Export/Import types
export interface ExportData {
  version: string;
  exportDate: string;
  foodEntries: FoodEntry[];
  dailyGoals: DailyGoal[];
  userSettings: UserSettings;
  dailySummaries: DailySummary[];
}

export interface ImportResult {
  success: boolean;
  imported: {
    foodEntries: number;
    dailyGoals: number;
    settings: boolean;
  };
  errors: string[];
}