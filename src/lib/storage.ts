"use client";

import {
  FoodEntry,
  DailyGoal,
  UserSettings,
  DailySummary,
  WeeklySummary,
  ExportData,
  ImportResult,
  STORAGE_KEYS,
} from './types';

// Generic localStorage utilities
class LocalStorageManager {
  private isClient = typeof window !== 'undefined';

  private safeGetItem(key: string): string | null {
    if (!this.isClient) return null;
    try {
      return localStorage.getItem(key);
    } catch (error) {
      console.error(`Error reading from localStorage key ${key}:`, error);
      return null;
    }
  }

  private safeSetItem(key: string, value: string): boolean {
    if (!this.isClient) return false;
    try {
      localStorage.setItem(key, value);
      return true;
    } catch (error) {
      console.error(`Error writing to localStorage key ${key}:`, error);
      return false;
    }
  }

  private safeRemoveItem(key: string): boolean {
    if (!this.isClient) return false;
    try {
      localStorage.removeItem(key);
      return true;
    } catch (error) {
      console.error(`Error removing from localStorage key ${key}:`, error);
      return false;
    }
  }

  // Generic get/set methods
  get<T>(key: string, defaultValue: T): T {
    const item = this.safeGetItem(key);
    if (!item) return defaultValue;
    
    try {
      return JSON.parse(item) as T;
    } catch (error) {
      console.error(`Error parsing JSON for key ${key}:`, error);
      return defaultValue;
    }
  }

  set<T>(key: string, value: T): boolean {
    try {
      return this.safeSetItem(key, JSON.stringify(value));
    } catch (error) {
      console.error(`Error stringifying value for key ${key}:`, error);
      return false;
    }
  }

  remove(key: string): boolean {
    return this.safeRemoveItem(key);
  }

  clear(): boolean {
    if (!this.isClient) return false;
    try {
      localStorage.clear();
      return true;
    } catch (error) {
      console.error('Error clearing localStorage:', error);
      return false;
    }
  }
}

const storage = new LocalStorageManager();

// Food Entries Management
export const foodStorage = {
  getAll(): FoodEntry[] {
    return storage.get<FoodEntry[]>(STORAGE_KEYS.FOOD_ENTRIES, []);
  },

  getByDate(date: string): FoodEntry[] {
    const allEntries = this.getAll();
    return allEntries.filter(entry => entry.date === date);
  },

  getByDateRange(startDate: string, endDate: string): FoodEntry[] {
    const allEntries = this.getAll();
    return allEntries.filter(entry => 
      entry.date >= startDate && entry.date <= endDate
    );
  },

  add(entry: FoodEntry): boolean {
    const entries = this.getAll();
    entries.push(entry);
    return storage.set(STORAGE_KEYS.FOOD_ENTRIES, entries);
  },

  update(id: string, updates: Partial<FoodEntry>): boolean {
    const entries = this.getAll();
    const index = entries.findIndex(entry => entry.id === id);
    if (index === -1) return false;
    
    entries[index] = { ...entries[index], ...updates };
    return storage.set(STORAGE_KEYS.FOOD_ENTRIES, entries);
  },

  delete(id: string): boolean {
    const entries = this.getAll();
    const filteredEntries = entries.filter(entry => entry.id !== id);
    return storage.set(STORAGE_KEYS.FOOD_ENTRIES, filteredEntries);
  },

  deleteByDate(date: string): boolean {
    const entries = this.getAll();
    const filteredEntries = entries.filter(entry => entry.date !== date);
    return storage.set(STORAGE_KEYS.FOOD_ENTRIES, filteredEntries);
  },
};

// Daily Goals Management
export const goalStorage = {
  getAll(): DailyGoal[] {
    return storage.get<DailyGoal[]>(STORAGE_KEYS.DAILY_GOALS, []);
  },

  getByDate(date: string): DailyGoal | null {
    const goals = this.getAll();
    return goals.find(goal => goal.date === date) ?? null;
  },

  getCurrentGoal(): DailyGoal | null {
    const today = new Date().toISOString().split('T')[0];
    return this.getByDate(today);
  },

  set(goal: DailyGoal): boolean {
    const goals = this.getAll();
    const existingIndex = goals.findIndex(g => g.date === goal.date);
    
    if (existingIndex >= 0) {
      goals[existingIndex] = goal;
    } else {
      goals.push(goal);
    }
    
    return storage.set(STORAGE_KEYS.DAILY_GOALS, goals);
  },

  delete(date: string): boolean {
    const goals = this.getAll();
    const filteredGoals = goals.filter(goal => goal.date !== date);
    return storage.set(STORAGE_KEYS.DAILY_GOALS, filteredGoals);
  },
};

// User Settings Management
export const settingsStorage = {
  get(): UserSettings | null {
    const defaultSettings: UserSettings = {
      id: 'default',
      defaultCalorieGoal: 2000,
      units: 'metric',
      notifications: {
        enabled: false,
        breakfast: '08:00',
        lunch: '12:00',
        dinner: '18:00',
        snacks: ['10:00', '15:00'],
      },
      aiSettings: {
        enabled: true,
        autoAnalyze: true,
        confidenceThreshold: 0.7,
      },
      theme: 'system',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    
    return storage.get<UserSettings>(STORAGE_KEYS.USER_SETTINGS, defaultSettings);
  },

  set(settings: Partial<UserSettings>): boolean {
    const currentSettings = this.get();
    if (!currentSettings) return false;
    
    const updatedSettings: UserSettings = {
      ...currentSettings,
      ...settings,
      updatedAt: new Date().toISOString(),
    };
    
    return storage.set(STORAGE_KEYS.USER_SETTINGS, updatedSettings);
  },

  reset(): boolean {
    return storage.remove(STORAGE_KEYS.USER_SETTINGS);
  },
};

// Daily Summaries Management
export const summaryStorage = {
  getAll(): DailySummary[] {
    return storage.get<DailySummary[]>(STORAGE_KEYS.DAILY_SUMMARIES, []);
  },

  getByDate(date: string): DailySummary | null {
    const summaries = this.getAll();
    return summaries.find(summary => summary.date === date) ?? null;
  },

  set(summary: DailySummary): boolean {
    const summaries = this.getAll();
    const existingIndex = summaries.findIndex(s => s.date === summary.date);
    
    if (existingIndex >= 0) {
      summaries[existingIndex] = summary;
    } else {
      summaries.push(summary);
    }
    
    return storage.set(STORAGE_KEYS.DAILY_SUMMARIES, summaries);
  },

  delete(date: string): boolean {
    const summaries = this.getAll();
    const filteredSummaries = summaries.filter(summary => summary.date !== date);
    return storage.set(STORAGE_KEYS.DAILY_SUMMARIES, filteredSummaries);
  },
};

// Utility functions
export const storageUtils = {
  // Calculate daily summary from food entries
  calculateDailySummary(date: string): DailySummary {
    const foodEntries = foodStorage.getByDate(date);
    const goal = goalStorage.getByDate(date);
    
    const totalCalories = foodEntries.reduce((sum, entry) => sum + entry.calories, 0);
    const totalProtein = foodEntries.reduce((sum, entry) => 
      sum + (entry.nutritionalInfo?.protein ?? 0), 0
    );
    const totalCarbs = foodEntries.reduce((sum, entry) => 
      sum + (entry.nutritionalInfo?.carbs ?? 0), 0
    );
    const totalFat = foodEntries.reduce((sum, entry) => 
      sum + (entry.nutritionalInfo?.fat ?? 0), 0
    );
    
    const mealBreakdown = foodEntries.reduce(
      (breakdown, entry) => {
        breakdown[entry.mealType] += entry.calories;
        return breakdown;
      },
      { breakfast: 0, lunch: 0, dinner: 0, snack: 0 }
    );
    
    return {
      date,
      totalCalories,
      calorieGoal: goal?.calorieTarget ?? settingsStorage.get()?.defaultCalorieGoal ?? 2000,
      totalProtein,
      totalCarbs,
      totalFat,
      mealBreakdown,
      foodEntries,
    };
  },

  // Calculate weekly summary
  calculateWeeklySummary(startDate: Date, endDate: Date): WeeklySummary | null {
    const dailySummaries: DailySummary[] = [];
    const currentDate = new Date(startDate);
    
    while (currentDate <= endDate) {
      const dateStr = currentDate.toISOString().split('T')[0];
      const summary = this.calculateDailySummary(dateStr);
      dailySummaries.push(summary);
      currentDate.setDate(currentDate.getDate() + 1);
    }
    
    const totalCalories = dailySummaries.reduce((sum, day) => sum + day.totalCalories, 0);
    const averageCalories = totalCalories / dailySummaries.length;
    const daysOnTarget = dailySummaries.filter(day => 
      Math.abs(day.totalCalories - day.calorieGoal) <= 100
    ).length;
    const daysWithData = dailySummaries.filter(day => day.totalCalories > 0).length;
    
    return {
       weekStart: startDate.toISOString().split('T')[0],
       weekEnd: endDate.toISOString().split('T')[0],
       averageCalories,
       totalCalories,
       daysOnTarget,
       dailySummaries,
     };
  },

  // Export all data
  exportData(): ExportData {
    return {
      version: '1.0.0',
      exportDate: new Date().toISOString(),
      foodEntries: foodStorage.getAll(),
      dailyGoals: goalStorage.getAll(),
      userSettings: settingsStorage.get()!,
      dailySummaries: summaryStorage.getAll(),
    };
  },

  // Import data
  importData(data: ExportData): ImportResult {
    const result: ImportResult = {
      success: false,
      imported: {
        foodEntries: 0,
        dailyGoals: 0,
        settings: false,
      },
      errors: [],
    };

    try {
      // Import food entries
      if (data.foodEntries && Array.isArray(data.foodEntries)) {
        storage.set(STORAGE_KEYS.FOOD_ENTRIES, data.foodEntries);
        result.imported.foodEntries = data.foodEntries.length;
      }

      // Import daily goals
      if (data.dailyGoals && Array.isArray(data.dailyGoals)) {
        storage.set(STORAGE_KEYS.DAILY_GOALS, data.dailyGoals);
        result.imported.dailyGoals = data.dailyGoals.length;
      }

      // Import settings
      if (data.userSettings) {
        storage.set(STORAGE_KEYS.USER_SETTINGS, data.userSettings);
        result.imported.settings = true;
      }

      // Import summaries
      if (data.dailySummaries && Array.isArray(data.dailySummaries)) {
        storage.set(STORAGE_KEYS.DAILY_SUMMARIES, data.dailySummaries);
      }

      result.success = true;
    } catch (error) {
      result.errors.push(`Import failed: ${error}`);
    }

    return result;
  },

  // Clear all data
  clearAllData(): boolean {
    const keys = Object.values(STORAGE_KEYS);
    let success = true;
    
    keys.forEach(key => {
      if (!storage.remove(key)) {
        success = false;
      }
    });
    
    return success;
  },

  // Get storage usage info
  getStorageInfo(): { used: number; available: number; percentage: number } {
    if (typeof window === 'undefined') {
      return { used: 0, available: 0, percentage: 0 };
    }

    try {
      let used = 0;
      Object.values(STORAGE_KEYS).forEach(key => {
        const item = localStorage.getItem(key);
        if (item) {
          used += item.length;
        }
      });

      // Estimate available space (most browsers have ~5-10MB limit)
      const estimated = 5 * 1024 * 1024; // 5MB in bytes
      const percentage = (used / estimated) * 100;

      return {
        used,
        available: estimated - used,
        percentage: Math.min(percentage, 100),
      };
    } catch (error) {
      console.error('Error calculating storage info:', error);
      return { used: 0, available: 0, percentage: 0 };
    }
  },
};

// Generate unique IDs
export const generateId = (): string => {
  return `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
};

// Date utilities
export const dateUtils = {
  today(): string {
    return new Date().toISOString().split('T')[0];
  },

  formatDate(date: Date): string {
    return date.toISOString().split('T')[0];
  },

  parseDate(dateString: string): Date {
    return new Date(dateString + 'T00:00:00');
  },

  addDays(date: string, days: number): string {
    const d = this.parseDate(date);
    d.setDate(d.getDate() + days);
    return this.formatDate(d);
  },

  getWeekStart(date: string): string {
    const d = this.parseDate(date);
    const day = d.getDay();
    const diff = d.getDate() - day + (day === 0 ? -6 : 1); // Adjust when day is Sunday
    d.setDate(diff);
    return this.formatDate(d);
  },

  getWeekEnd(date: string): string {
    const weekStart = this.getWeekStart(date);
    return this.addDays(weekStart, 6);
  },
};