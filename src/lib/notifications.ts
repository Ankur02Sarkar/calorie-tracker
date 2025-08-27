"use client";

import { NotificationSchedule } from './types';
import { storageUtils, goalStorage, settingsStorage } from './storage';

// Notification permission status
export type NotificationPermission = 'default' | 'granted' | 'denied';

// Notification types
export type NotificationType = 'meal-reminder' | 'goal-reminder' | 'weekly-summary';

interface NotificationData {
  type: NotificationType;
  title: string;
  body: string;
  icon?: string;
  badge?: string;
  tag?: string;
  data?: any;
  actions?: Array<{
    action: string;
    title: string;
    icon?: string;
  }>;
}

interface ScheduledNotification {
  id: string;
  type: NotificationType;
  scheduledTime: Date;
  data: NotificationData;
  recurring?: boolean;
  days?: number[]; // 0-6 (Sunday-Saturday)
}

// Notification Manager Class
export class NotificationManager {
  private static instance: NotificationManager;
  private registration: ServiceWorkerRegistration | null = null;
  private scheduledNotifications: Map<string, ScheduledNotification> = new Map();

  private constructor() {
    this.initializeServiceWorker();
    this.loadScheduledNotifications();
  }

  static getInstance(): NotificationManager {
    if (!NotificationManager.instance) {
      NotificationManager.instance = new NotificationManager();
    }
    return NotificationManager.instance;
  }

  // Initialize service worker
  private async initializeServiceWorker() {
    if (typeof window === 'undefined' || !('serviceWorker' in navigator)) {
      console.warn('Service Worker not supported');
      return;
    }

    try {
      this.registration = await navigator.serviceWorker.ready;
      console.log('Service Worker ready for notifications');
    } catch (error) {
      console.error('Service Worker initialization failed:', error);
    }
  }

  // Request notification permission
  async requestPermission(): Promise<NotificationPermission> {
    if (!('Notification' in window)) {
      console.warn('Notifications not supported');
      return 'denied';
    }

    if (Notification.permission === 'granted') {
      return 'granted';
    }

    if (Notification.permission === 'denied') {
      return 'denied';
    }

    try {
      const permission = await Notification.requestPermission();
      return permission as NotificationPermission;
    } catch (error) {
      console.error('Permission request failed:', error);
      return 'denied';
    }
  }

  // Check if notifications are supported and permitted
  isSupported(): boolean {
    return (
      typeof window !== 'undefined' &&
      'Notification' in window &&
      'serviceWorker' in navigator
    );
  }

  // Check current permission status
  getPermissionStatus(): NotificationPermission {
    if (!this.isSupported()) return 'denied';
    return Notification.permission as NotificationPermission;
  }

  // Show immediate notification
  async showNotification(data: NotificationData): Promise<boolean> {
    if (!this.registration || this.getPermissionStatus() !== 'granted') {
      console.warn('Cannot show notification: permission not granted or service worker not ready');
      return false;
    }

    try {
      await this.registration.showNotification(data.title, {
        body: data.body,
        icon: data.icon || '/icons/icon-192x192.png',
        badge: data.badge || '/icons/icon-72x72.png',
        tag: data.tag,
        data: data.data,
        requireInteraction: true,
        silent: false,
      } as any);
      return true;
    } catch (error) {
      console.error('Failed to show notification:', error);
      return false;
    }
  }

  // Schedule a notification
  async scheduleNotification(
    id: string,
    scheduledTime: Date,
    data: NotificationData,
    recurring = false,
    days?: number[]
  ): Promise<boolean> {
    if (this.getPermissionStatus() !== 'granted') {
      console.warn('Cannot schedule notification: permission not granted');
      return false;
    }

    const notification: ScheduledNotification = {
      id,
      type: data.type,
      scheduledTime,
      data,
      recurring,
      days,
    };

    this.scheduledNotifications.set(id, notification);
    this.saveScheduledNotifications();

    // Set up the actual scheduling
    this.setupNotificationTimer(notification);

    return true;
  }

  // Cancel a scheduled notification
  cancelNotification(id: string): boolean {
    if (this.scheduledNotifications.has(id)) {
      this.scheduledNotifications.delete(id);
      this.saveScheduledNotifications();
      return true;
    }
    return false;
  }

  // Get all scheduled notifications
  getScheduledNotifications(): ScheduledNotification[] {
    return Array.from(this.scheduledNotifications.values());
  }

  // Setup notification timer
  private setupNotificationTimer(notification: ScheduledNotification) {
    const now = new Date();
    const scheduledTime = new Date(notification.scheduledTime);
    const delay = scheduledTime.getTime() - now.getTime();

    if (delay <= 0) {
      // If the time has passed, handle recurring or remove
      if (notification.recurring && notification.days) {
        this.scheduleNextRecurring(notification);
      } else {
        this.cancelNotification(notification.id);
      }
      return;
    }

    // Schedule the notification
    setTimeout(async () => {
      await this.showNotification(notification.data);
      
      // Handle recurring notifications
      if (notification.recurring && notification.days) {
        this.scheduleNextRecurring(notification);
      } else {
        this.cancelNotification(notification.id);
      }
    }, delay);
  }

  // Schedule next recurring notification
  private scheduleNextRecurring(notification: ScheduledNotification) {
    if (!notification.days || notification.days.length === 0) return;

    const now = new Date();
    const currentDay = now.getDay();
    const currentTime = now.getHours() * 60 + now.getMinutes();
    const scheduledTime = new Date(notification.scheduledTime);
    const scheduledMinutes = scheduledTime.getHours() * 60 + scheduledTime.getMinutes();

    let nextDay = -1;
    let daysToAdd = 0;

    // Find next scheduled day
    for (let i = 0; i < 7; i++) {
      const checkDay = (currentDay + i) % 7;
      if (notification.days.includes(checkDay)) {
        if (i === 0 && currentTime < scheduledMinutes) {
          // Today, but time hasn't passed yet
          nextDay = checkDay;
          daysToAdd = 0;
          break;
        } else if (i > 0) {
          // Future day
          nextDay = checkDay;
          daysToAdd = i;
          break;
        }
      }
    }

    if (nextDay === -1) return; // No valid day found

    // Calculate next notification time
    const nextNotificationTime = new Date(now);
    nextNotificationTime.setDate(now.getDate() + daysToAdd);
    nextNotificationTime.setHours(scheduledTime.getHours());
    nextNotificationTime.setMinutes(scheduledTime.getMinutes());
    nextNotificationTime.setSeconds(0);
    nextNotificationTime.setMilliseconds(0);

    // Update the scheduled notification
    notification.scheduledTime = nextNotificationTime;
    this.scheduledNotifications.set(notification.id, notification);
    this.saveScheduledNotifications();

    // Setup timer for next occurrence
    this.setupNotificationTimer(notification);
  }

  // Load scheduled notifications from storage
  private loadScheduledNotifications() {
    try {
      const stored = localStorage.getItem('scheduled-notifications');
      if (stored) {
        const notifications: ScheduledNotification[] = JSON.parse(stored);
        notifications.forEach(notification => {
          // Convert string dates back to Date objects
          notification.scheduledTime = new Date(notification.scheduledTime);
          this.scheduledNotifications.set(notification.id, notification);
          
          // Setup timer if notification is still valid
          if (notification.scheduledTime > new Date() || notification.recurring) {
            this.setupNotificationTimer(notification);
          }
        });
      }
    } catch (error) {
      console.error('Failed to load scheduled notifications:', error);
    }
  }

  // Save scheduled notifications to storage
  private saveScheduledNotifications() {
    try {
      const notifications = Array.from(this.scheduledNotifications.values());
      localStorage.setItem('scheduled-notifications', JSON.stringify(notifications));
    } catch (error) {
      console.error('Failed to save scheduled notifications:', error);
    }
  }

  // Clear all notifications
  clearAllNotifications() {
    this.scheduledNotifications.clear();
    this.saveScheduledNotifications();
  }
}

// Singleton instance
export const notificationManager = NotificationManager.getInstance();

// Notification utilities
export const notificationUtils = {
  // Create meal reminder notification
  createMealReminder(
    mealType: 'breakfast' | 'lunch' | 'dinner' | 'snack',
    customMessage?: string
  ): NotificationData {
    const messages = {
      breakfast: 'Time for breakfast! Start your day with a healthy meal.',
      lunch: 'Lunch time! Don\'t forget to log your meal.',
      dinner: 'Dinner time! What\'s on your plate tonight?',
      snack: 'Snack time! Consider a healthy option.',
    };

    return {
      type: 'meal-reminder',
      title: `${mealType.charAt(0).toUpperCase() + mealType.slice(1)} Reminder`,
      body: customMessage || messages[mealType],
      icon: '/icons/icon-192x192.png',
      tag: `meal-${mealType}`,
      actions: [
        {
          action: 'log-food',
          title: 'Log Food',
          icon: '/icons/icon-72x72.png',
        },
        {
          action: 'dismiss',
          title: 'Dismiss',
        },
      ],
      data: { mealType },
    };
  },

  // Create goal reminder notification
  createGoalReminder(remainingCalories: number): NotificationData {
    const isOverGoal = remainingCalories < 0;
    const absRemaining = Math.abs(remainingCalories);

    return {
      type: 'goal-reminder',
      title: isOverGoal ? 'Goal Exceeded' : 'Goal Progress',
      body: isOverGoal
        ? `You've exceeded your daily goal by ${absRemaining} calories.`
        : `You have ${absRemaining} calories remaining for today.`,
      icon: '/icons/icon-192x192.png',
      tag: 'goal-reminder',
      data: { remainingCalories },
    };
  },

  // Create weekly summary notification
  createWeeklySummary(averageCalories: number, goalMet: number): NotificationData {
    return {
      type: 'weekly-summary',
      title: 'Weekly Summary',
      body: `This week: ${averageCalories} avg calories/day. Goal met ${goalMet}/7 days.`,
      icon: '/icons/icon-192x192.png',
      tag: 'weekly-summary',
      actions: [
        {
          action: 'view-analytics',
          title: 'View Analytics',
        },
      ],
    };
  },

  // Schedule meal reminders based on user settings
  async scheduleMealReminders(schedule: NotificationSchedule): Promise<boolean> {
    if (!schedule.enabled) {
      // Cancel existing meal reminders
      ['breakfast', 'lunch', 'dinner', 'snack'].forEach(meal => {
        notificationManager.cancelNotification(`meal-${meal}`);
      });
      return true;
    }

    const permission = await notificationManager.requestPermission();
    if (permission !== 'granted') {
      return false;
    }

    // For now, create a simple meal schedule based on the notification schedule
    // This is a simplified implementation - in a real app you'd have a more complex schedule system
    const meals = [
      { type: 'breakfast', time: '08:00', days: [1,2,3,4,5,6,0] },
      { type: 'lunch', time: '12:00', days: [1,2,3,4,5,6,0] },
      { type: 'dinner', time: '18:00', days: [1,2,3,4,5,6,0] },
    ];

    for (const meal of meals) {
      if (!meal.time) continue;

      const [hours, minutes] = meal.time.split(':').map(Number);
      const scheduledTime = new Date();
      scheduledTime.setHours(hours, minutes, 0, 0);

      // If time has passed today, schedule for tomorrow
      if (scheduledTime <= new Date()) {
        scheduledTime.setDate(scheduledTime.getDate() + 1);
      }

      const notificationData = notificationUtils.createMealReminder(
        meal.type as 'breakfast' | 'lunch' | 'dinner' | 'snack'
      );

      await notificationManager.scheduleNotification(
        `meal-${meal.type}`,
        scheduledTime,
        notificationData,
        true, // recurring
        meal.days
      );
    }

    return true;
  },

  // Check and send goal reminders
  async checkGoalProgress(): Promise<void> {
    try {
      const today = new Date().toISOString().split('T')[0];
      const dailySummary = storageUtils.calculateDailySummary(today);
      const goals = goalStorage.getCurrentGoal();

      if (!dailySummary || !goals) return;

      const remainingCalories = goals.calorieTarget - dailySummary.totalCalories;
      const now = new Date();
      const hour = now.getHours();

      // Send reminder in the evening if significantly over/under goal
      if (hour >= 18 && hour <= 21) {
        if (Math.abs(remainingCalories) > 200) {
          const notificationData = notificationUtils.createGoalReminder(remainingCalories);
          await notificationManager.showNotification(notificationData);
        }
      }
    } catch (error) {
      console.error('Failed to check goal progress:', error);
    }
  },

  // Send weekly summary
  async sendWeeklySummary(): Promise<void> {
    try {
      const endDate = new Date();
      const startDate = new Date(endDate);
      startDate.setDate(startDate.getDate() - 6);

      const weeklySummary = storageUtils.calculateWeeklySummary(startDate, endDate);
      if (!weeklySummary) return;

      const notificationData = notificationUtils.createWeeklySummary(
        Math.round(weeklySummary.averageCalories),
        weeklySummary.daysOnTarget
      );

      await notificationManager.showNotification(notificationData);
    } catch (error) {
      console.error('Failed to send weekly summary:', error);
    }
  },

  // Initialize notification system
  async initialize(): Promise<boolean> {
    if (!notificationManager.isSupported()) {
      console.warn('Notifications not supported on this device');
      return false;
    }

    const permission = await notificationManager.requestPermission();
    if (permission !== 'granted') {
      console.warn('Notification permission not granted');
      return false;
    }

    // Load and apply user notification settings
    const settings = settingsStorage.get();
    if (settings?.notifications?.enabled) {
      // Create a simple notification schedule for meal reminders
      const schedule: NotificationSchedule = {
        id: 'meal-reminders',
        type: 'breakfast',
        time: '08:00',
        enabled: true,
        message: 'Time for your meal!'
      };
      await notificationUtils.scheduleMealReminders(schedule);
    }

    return true;
  },
};

// Export for use in service worker
if (typeof window !== 'undefined') {
  (window as any).notificationUtils = notificationUtils;
}