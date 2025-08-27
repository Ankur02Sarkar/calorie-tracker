'use client';

import { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { ChevronLeft, ChevronRight, Calendar as CalendarIcon, TrendingUp, TrendingDown, Minus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { foodStorage, goalStorage, storageUtils } from '@/lib/storage';
import { DailySummary, FoodEntry } from '@/lib/types';
import { cn } from '@/lib/utils';

interface CalendarDay {
  date: string;
  day: number;
  isCurrentMonth: boolean;
  isToday: boolean;
  summary?: DailySummary;
}

interface CalendarMonth {
  year: number;
  month: number;
  days: CalendarDay[];
}

const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December'
];

const DAYS_OF_WEEK = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export default function CalendarPage() {
  const [currentDate, setCurrentDate] = useState(new Date());
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const [calendarData, setCalendarData] = useState<CalendarMonth | null>(null);
  const [selectedDayData, setSelectedDayData] = useState<{
    summary: DailySummary;
    foods: FoodEntry[];
  } | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  // Generate calendar data for the current month
  const generateCalendarData = (date: Date): CalendarMonth => {
    const year = date.getFullYear();
    const month = date.getMonth();
    
    // First day of the month
    const firstDay = new Date(year, month, 1);
    const lastDay = new Date(year, month + 1, 0);
    
    // Start from the first Sunday of the week containing the first day
    const startDate = new Date(firstDay);
    startDate.setDate(startDate.getDate() - startDate.getDay());
    
    // End at the last Saturday of the week containing the last day
    const endDate = new Date(lastDay);
    endDate.setDate(endDate.getDate() + (6 - endDate.getDay()));
    
    const days: CalendarDay[] = [];
    const today = new Date().toISOString().split('T')[0];
    
    const currentCalendarDate = new Date(startDate);
    while (currentCalendarDate <= endDate) {
      const dateStr = currentCalendarDate.toISOString().split('T')[0];
      const isCurrentMonth = currentCalendarDate.getMonth() === month;
      
      // Get summary for this date
      let summary: DailySummary | undefined;
      if (isCurrentMonth) {
        summary = storageUtils.calculateDailySummary(dateStr);
      }
      
      days.push({
        date: dateStr,
        day: currentCalendarDate.getDate(),
        isCurrentMonth,
        isToday: dateStr === today,
        summary,
      });
      
      currentCalendarDate.setDate(currentCalendarDate.getDate() + 1);
    }
    
    return { year, month, days };
  };

  // Load calendar data
  const loadCalendarData = () => {
    setIsLoading(true);
    const data = generateCalendarData(currentDate);
    setCalendarData(data);
    setIsLoading(false);
  };

  // Load selected day data
  const loadSelectedDayData = (date: string) => {
    const summary = storageUtils.calculateDailySummary(date);
    const foods = foodStorage.getByDate(date);
    
    setSelectedDayData({ summary, foods });
  };

  // Navigate to previous month
  const goToPreviousMonth = () => {
    const newDate = new Date(currentDate);
    newDate.setMonth(newDate.getMonth() - 1);
    setCurrentDate(newDate);
  };

  // Navigate to next month
  const goToNextMonth = () => {
    const newDate = new Date(currentDate);
    newDate.setMonth(newDate.getMonth() + 1);
    setCurrentDate(newDate);
  };

  // Go to today
  const goToToday = () => {
    setCurrentDate(new Date());
    setSelectedDate(null);
    setSelectedDayData(null);
  };

  // Handle day selection
  const handleDaySelect = (day: CalendarDay) => {
    if (!day.isCurrentMonth) return;
    
    setSelectedDate(day.date);
    loadSelectedDayData(day.date);
  };

  // Get calorie status for a day
  const getCalorieStatus = (summary?: DailySummary) => {
    if (!summary || summary.totalCalories === 0) {
      return { status: 'none', color: 'bg-muted' };
    }
    
    const percentage = (summary.totalCalories / summary.calorieGoal) * 100;
    
    if (percentage < 80) {
      return { status: 'under', color: 'bg-blue-500' };
    } else if (percentage <= 110) {
      return { status: 'target', color: 'bg-green-500' };
    } else {
      return { status: 'over', color: 'bg-red-500' };
    }
  };

  // Get trend icon
  const getTrendIcon = (summary?: DailySummary) => {
    if (!summary || summary.totalCalories === 0) {
      return <Minus className="h-3 w-3" />;
    }
    
    const percentage = (summary.totalCalories / summary.calorieGoal) * 100;
    
    if (percentage < 90) {
      return <TrendingDown className="h-3 w-3 text-blue-600" />;
    } else if (percentage <= 110) {
      return <TrendingUp className="h-3 w-3 text-green-600" />;
    } else {
      return <TrendingUp className="h-3 w-3 text-red-600" />;
    }
  };

  // Load data when component mounts or current date changes
  useEffect(() => {
    loadCalendarData();
  }, [currentDate]);

  if (isLoading || !calendarData) {
    return (
      <div className="container mx-auto px-4 py-6 max-w-6xl">
        <div className="flex items-center justify-center h-64">
          <div className="text-muted-foreground">Loading calendar...</div>
        </div>
      </div>
    );
  }

  return (
    <div className="container mx-auto px-4 py-6 max-w-6xl">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5 }}
      >
        {/* Header */}
        <div className="flex items-center gap-3 mb-6">
          <div className="p-2 bg-primary/10 rounded-lg">
            <CalendarIcon className="h-6 w-6 text-primary" />
          </div>
          <div>
            <h1 className="text-2xl font-bold">Calendar View</h1>
            <p className="text-muted-foreground">Track your daily calorie intake history</p>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Calendar */}
          <div className="lg:col-span-2">
            <Card>
              <CardHeader>
                <div className="flex items-center justify-between">
                  <CardTitle className="text-xl">
                    {MONTHS[calendarData.month]} {calendarData.year}
                  </CardTitle>
                  <div className="flex items-center gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={goToPreviousMonth}
                    >
                      <ChevronLeft className="h-4 w-4" />
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={goToToday}
                    >
                      Today
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={goToNextMonth}
                    >
                      <ChevronRight className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              </CardHeader>
              <CardContent>
                {/* Days of week header */}
                <div className="grid grid-cols-7 gap-1 mb-2">
                  {DAYS_OF_WEEK.map((day) => (
                    <div
                      key={day}
                      className="p-2 text-center text-sm font-medium text-muted-foreground"
                    >
                      {day}
                    </div>
                  ))}
                </div>

                {/* Calendar grid */}
                <div className="grid grid-cols-7 gap-1">
                  {calendarData.days.map((day, index) => {
                    const { color } = getCalorieStatus(day.summary);
                    const isSelected = selectedDate === day.date;
                    
                    return (
                      <motion.button
                        key={day.date}
                        initial={{ opacity: 0, scale: 0.8 }}
                        animate={{ opacity: 1, scale: 1 }}
                        transition={{ delay: index * 0.01 }}
                        onClick={() => handleDaySelect(day)}
                        disabled={!day.isCurrentMonth}
                        className={cn(
                          "relative p-2 h-16 rounded-lg border transition-all duration-200",
                          "hover:border-primary/50 focus:outline-none focus:ring-2 focus:ring-primary/20",
                          day.isCurrentMonth
                            ? "bg-background border-border"
                            : "bg-muted/30 border-transparent text-muted-foreground cursor-not-allowed",
                          day.isToday && "ring-2 ring-primary/30 border-primary",
                          isSelected && "bg-primary/10 border-primary"
                        )}
                      >
                        <div className="flex flex-col items-center justify-center h-full">
                          <span className={cn(
                            "text-sm font-medium",
                            day.isToday && "text-primary font-bold"
                          )}>
                            {day.day}
                          </span>
                          
                          {day.isCurrentMonth && day.summary && day.summary.totalCalories > 0 && (
                            <div className="flex items-center gap-1 mt-1">
                              <div className={cn("w-2 h-2 rounded-full", color)} />
                              {getTrendIcon(day.summary)}
                            </div>
                          )}
                        </div>
                      </motion.button>
                    );
                  })}
                </div>

                {/* Legend */}
                <div className="flex items-center justify-center gap-4 mt-4 pt-4 border-t">
                  <div className="flex items-center gap-2 text-sm">
                    <div className="w-3 h-3 rounded-full bg-blue-500" />
                    <span className="text-muted-foreground">Under target</span>
                  </div>
                  <div className="flex items-center gap-2 text-sm">
                    <div className="w-3 h-3 rounded-full bg-green-500" />
                    <span className="text-muted-foreground">On target</span>
                  </div>
                  <div className="flex items-center gap-2 text-sm">
                    <div className="w-3 h-3 rounded-full bg-red-500" />
                    <span className="text-muted-foreground">Over target</span>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Selected Day Details */}
          <div>
            {selectedDayData ? (
              <motion.div
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ duration: 0.3 }}
              >
                <Card>
                  <CardHeader>
                    <CardTitle className="text-lg">
                      {new Date(selectedDate!).toLocaleDateString('en-US', {
                        weekday: 'long',
                        year: 'numeric',
                        month: 'long',
                        day: 'numeric',
                      })}
                    </CardTitle>
                    <CardDescription>
                      Daily nutrition summary
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    {/* Calorie Summary */}
                    <div className="p-4 bg-muted/50 rounded-lg">
                      <div className="flex items-center justify-between mb-2">
                        <span className="text-sm font-medium">Calories</span>
                        <Badge variant={selectedDayData.summary.totalCalories <= selectedDayData.summary.calorieGoal ? 'default' : 'destructive'}>
                          {Math.round((selectedDayData.summary.totalCalories / selectedDayData.summary.calorieGoal) * 100)}%
                        </Badge>
                      </div>
                      <div className="text-2xl font-bold">
                        {selectedDayData.summary.totalCalories}
                        <span className="text-sm font-normal text-muted-foreground ml-1">
                          / {selectedDayData.summary.calorieGoal}
                        </span>
                      </div>
                    </div>

                    {/* Macros */}
                    {(selectedDayData.summary.totalProtein > 0 || 
                      selectedDayData.summary.totalCarbs > 0 || 
                      selectedDayData.summary.totalFat > 0) && (
                      <div className="space-y-2">
                        <h4 className="font-medium">Macronutrients</h4>
                        <div className="grid grid-cols-3 gap-2 text-sm">
                          <div className="text-center p-2 bg-muted/30 rounded">
                            <div className="font-medium">{Math.round(selectedDayData.summary.totalProtein)}g</div>
                            <div className="text-muted-foreground">Protein</div>
                          </div>
                          <div className="text-center p-2 bg-muted/30 rounded">
                            <div className="font-medium">{Math.round(selectedDayData.summary.totalCarbs)}g</div>
                            <div className="text-muted-foreground">Carbs</div>
                          </div>
                          <div className="text-center p-2 bg-muted/30 rounded">
                            <div className="font-medium">{Math.round(selectedDayData.summary.totalFat)}g</div>
                            <div className="text-muted-foreground">Fat</div>
                          </div>
                        </div>
                      </div>
                    )}

                    {/* Meal Breakdown */}
                    <div className="space-y-2">
                      <h4 className="font-medium">Meal Breakdown</h4>
                      <div className="space-y-1">
                        {Object.entries(selectedDayData.summary.mealBreakdown).map(([meal, calories]) => (
                          <div key={meal} className="flex items-center justify-between text-sm">
                            <span className="capitalize">{meal}</span>
                            <span className="font-medium">{calories} cal</span>
                          </div>
                        ))}
                      </div>
                    </div>

                    {/* Food Entries */}
                    {selectedDayData.foods.length > 0 && (
                      <div className="space-y-2">
                        <h4 className="font-medium">Food Entries ({selectedDayData.foods.length})</h4>
                        <div className="space-y-2 max-h-48 overflow-y-auto">
                          {selectedDayData.foods.map((food) => (
                            <div key={food.id} className="p-2 bg-muted/30 rounded text-sm">
                              <div className="font-medium">{food.name}</div>
                              <div className="text-muted-foreground">
                                {food.calories} cal • {food.quantity} {food.unit}
                              </div>
                              <Badge variant="outline" className="text-xs mt-1">
                                {food.mealType}
                              </Badge>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </CardContent>
                </Card>
              </motion.div>
            ) : (
              <Card>
                <CardContent className="flex items-center justify-center h-64">
                  <div className="text-center text-muted-foreground">
                    <CalendarIcon className="h-12 w-12 mx-auto mb-2 opacity-50" />
                    <p>Select a day to view details</p>
                  </div>
                </CardContent>
              </Card>
            )}
          </div>
        </div>
      </motion.div>
    </div>
  );
}