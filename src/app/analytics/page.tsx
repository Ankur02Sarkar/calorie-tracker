'use client';

import { useState, useEffect, useMemo } from 'react';
import { motion } from 'framer-motion';
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  BarElement,
  Title,
  Tooltip,
  Legend,
  ArcElement,
} from 'chart.js';
import { Line, Bar, Doughnut } from 'react-chartjs-2';
import { TrendingUp, Calendar, Target, Activity } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { storageUtils, goalStorage } from '@/lib/storage';
import { DailySummary, WeeklySummary } from '@/lib/types';
import { cn } from '@/lib/utils';

// Register Chart.js components
ChartJS.register(
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  BarElement,
  Title,
  Tooltip,
  Legend,
  ArcElement
);

type ViewPeriod = 'week' | 'month' | '3months';

interface AnalyticsData {
  dailyTrends: {
    labels: string[];
    calories: number[];
    goals: number[];
  };
  weeklyAverages: {
    labels: string[];
    averageCalories: number[];
    averageGoals: number[];
  };
  macroBreakdown: {
    protein: number;
    carbs: number;
    fat: number;
  };
  mealDistribution: {
    breakfast: number;
    lunch: number;
    dinner: number;
    snacks: number;
  };
  insights: {
    averageDailyCalories: number;
    goalAchievementRate: number;
    mostActiveDay: string;
    totalDaysLogged: number;
  };
}

export default function AnalyticsPage() {
  const [viewPeriod, setViewPeriod] = useState<ViewPeriod>('month');
  const [analyticsData, setAnalyticsData] = useState<AnalyticsData | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  // Generate analytics data based on view period
  const generateAnalyticsData = (period: ViewPeriod): AnalyticsData => {
    const today = new Date();
    const days = period === 'week' ? 7 : period === 'month' ? 30 : 90;
    
    const dailyTrends = {
      labels: [] as string[],
      calories: [] as number[],
      goals: [] as number[],
    };
    
    const weeklyData: { [week: string]: DailySummary[] } = {};
    let totalProtein = 0;
    let totalCarbs = 0;
    let totalFat = 0;
    let totalMeals = {
      breakfast: 0,
      lunch: 0,
      dinner: 0,
      snacks: 0,
    };
    let totalCalories = 0;
    let daysWithGoalAchieved = 0;
    let totalDaysLogged = 0;
    let maxCaloriesDay = '';
    let maxCalories = 0;
    
    // Generate data for each day in the period
    for (let i = days - 1; i >= 0; i--) {
      const date = new Date(today);
      date.setDate(date.getDate() - i);
      const dateStr = date.toISOString().split('T')[0];
      
      const summary = storageUtils.calculateDailySummary(dateStr);
      
      // Daily trends
      dailyTrends.labels.push(
        period === 'week' 
          ? date.toLocaleDateString('en-US', { weekday: 'short' })
          : date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
      );
      dailyTrends.calories.push(summary.totalCalories);
      dailyTrends.goals.push(summary.calorieGoal);
      
      // Weekly grouping
      const weekStart = new Date(date);
      weekStart.setDate(date.getDate() - date.getDay());
      const weekKey = weekStart.toISOString().split('T')[0];
      
      if (!weeklyData[weekKey]) {
        weeklyData[weekKey] = [];
      }
      weeklyData[weekKey].push(summary);
      
      // Accumulate totals
      if (summary.totalCalories > 0) {
        totalDaysLogged++;
        totalCalories += summary.totalCalories;
        totalProtein += summary.totalProtein;
        totalCarbs += summary.totalCarbs;
        totalFat += summary.totalFat;
        
        // Meal distribution
        Object.entries(summary.mealBreakdown).forEach(([meal, calories]) => {
          if (meal in totalMeals) {
            totalMeals[meal as keyof typeof totalMeals] += calories;
          }
        });
        
        // Goal achievement
        if (summary.totalCalories >= summary.calorieGoal * 0.9 && 
            summary.totalCalories <= summary.calorieGoal * 1.1) {
          daysWithGoalAchieved++;
        }
        
        // Most active day
        if (summary.totalCalories > maxCalories) {
          maxCalories = summary.totalCalories;
          maxCaloriesDay = date.toLocaleDateString('en-US', { weekday: 'long' });
        }
      }
    }
    
    // Weekly averages
    const weeklyAverages = {
      labels: [] as string[],
      averageCalories: [] as number[],
      averageGoals: [] as number[],
    };
    
    Object.entries(weeklyData)
      .sort(([a], [b]) => a.localeCompare(b))
      .forEach(([weekStart, summaries]) => {
        const date = new Date(weekStart);
        weeklyAverages.labels.push(
          `Week of ${date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}`
        );
        
        const avgCalories = summaries.reduce((sum, s) => sum + s.totalCalories, 0) / summaries.length;
        const avgGoal = summaries.reduce((sum, s) => sum + s.calorieGoal, 0) / summaries.length;
        
        weeklyAverages.averageCalories.push(Math.round(avgCalories));
        weeklyAverages.averageGoals.push(Math.round(avgGoal));
      });
    
    // Macro breakdown (percentages)
    const totalMacroCalories = (totalProtein * 4) + (totalCarbs * 4) + (totalFat * 9);
    const macroBreakdown = {
      protein: totalMacroCalories > 0 ? Math.round((totalProtein * 4 / totalMacroCalories) * 100) : 0,
      carbs: totalMacroCalories > 0 ? Math.round((totalCarbs * 4 / totalMacroCalories) * 100) : 0,
      fat: totalMacroCalories > 0 ? Math.round((totalFat * 9 / totalMacroCalories) * 100) : 0,
    };
    
    // Meal distribution (percentages)
    const totalMealCalories = Object.values(totalMeals).reduce((sum, cal) => sum + cal, 0);
    const mealDistribution = {
      breakfast: totalMealCalories > 0 ? Math.round((totalMeals.breakfast / totalMealCalories) * 100) : 0,
      lunch: totalMealCalories > 0 ? Math.round((totalMeals.lunch / totalMealCalories) * 100) : 0,
      dinner: totalMealCalories > 0 ? Math.round((totalMeals.dinner / totalMealCalories) * 100) : 0,
      snacks: totalMealCalories > 0 ? Math.round((totalMeals.snacks / totalMealCalories) * 100) : 0,
    };
    
    return {
      dailyTrends,
      weeklyAverages,
      macroBreakdown,
      mealDistribution,
      insights: {
        averageDailyCalories: totalDaysLogged > 0 ? Math.round(totalCalories / totalDaysLogged) : 0,
        goalAchievementRate: totalDaysLogged > 0 ? Math.round((daysWithGoalAchieved / totalDaysLogged) * 100) : 0,
        mostActiveDay: maxCaloriesDay || 'No data',
        totalDaysLogged,
      },
    };
  };

  // Load analytics data
  const loadAnalyticsData = () => {
    setIsLoading(true);
    const data = generateAnalyticsData(viewPeriod);
    setAnalyticsData(data);
    setIsLoading(false);
  };

  // Chart configurations
  const chartOptions = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: {
        position: 'top' as const,
      },
    },
    scales: {
      y: {
        beginAtZero: true,
      },
    },
  };

  const doughnutOptions = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: {
        position: 'bottom' as const,
      },
    },
  };

  // Load data when component mounts or view period changes
  useEffect(() => {
    loadAnalyticsData();
  }, [viewPeriod]);

  if (isLoading || !analyticsData) {
    return (
      <div className="container mx-auto px-4 py-6 max-w-6xl">
        <div className="flex items-center justify-center h-64">
          <div className="text-muted-foreground">Loading analytics...</div>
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
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-primary/10 rounded-lg">
              <TrendingUp className="h-6 w-6 text-primary" />
            </div>
            <div>
              <h1 className="text-2xl font-bold">Analytics</h1>
              <p className="text-muted-foreground">Track your nutrition trends and insights</p>
            </div>
          </div>
          
          {/* Period Selector */}
          <div className="flex items-center gap-2">
            {(['week', 'month', '3months'] as ViewPeriod[]).map((period) => (
              <Button
                key={period}
                variant={viewPeriod === period ? 'default' : 'outline'}
                size="sm"
                onClick={() => setViewPeriod(period)}
              >
                {period === 'week' ? '7 Days' : period === 'month' ? '30 Days' : '90 Days'}
              </Button>
            ))}
          </div>
        </div>

        {/* Insights Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1 }}
          >
            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Avg Daily Calories</CardTitle>
                <Activity className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">{analyticsData.insights.averageDailyCalories}</div>
                <p className="text-xs text-muted-foreground">
                  Over {analyticsData.insights.totalDaysLogged} days logged
                </p>
              </CardContent>
            </Card>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.2 }}
          >
            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Goal Achievement</CardTitle>
                <Target className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">{analyticsData.insights.goalAchievementRate}%</div>
                <p className="text-xs text-muted-foreground">
                  Days within 10% of goal
                </p>
              </CardContent>
            </Card>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.3 }}
          >
            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Most Active Day</CardTitle>
                <Calendar className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">{analyticsData.insights.mostActiveDay}</div>
                <p className="text-xs text-muted-foreground">
                  Highest calorie intake
                </p>
              </CardContent>
            </Card>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.4 }}
          >
            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Days Logged</CardTitle>
                <TrendingUp className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">{analyticsData.insights.totalDaysLogged}</div>
                <p className="text-xs text-muted-foreground">
                  Out of {viewPeriod === 'week' ? 7 : viewPeriod === 'month' ? 30 : 90} days
                </p>
              </CardContent>
            </Card>
          </motion.div>
        </div>

        {/* Charts */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
          {/* Daily Calorie Trends */}
          <motion.div
            initial={{ opacity: 0, x: -20 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: 0.5 }}
          >
            <Card>
              <CardHeader>
                <CardTitle>Daily Calorie Trends</CardTitle>
                <CardDescription>
                  Your daily calorie intake vs. goals over time
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="h-64">
                  <Line
                    data={{
                      labels: analyticsData.dailyTrends.labels,
                      datasets: [
                        {
                          label: 'Calories Consumed',
                          data: analyticsData.dailyTrends.calories,
                          borderColor: 'hsl(var(--primary))',
                          backgroundColor: 'hsl(var(--primary) / 0.1)',
                          tension: 0.4,
                        },
                        {
                          label: 'Daily Goal',
                          data: analyticsData.dailyTrends.goals,
                          borderColor: 'hsl(var(--muted-foreground))',
                          backgroundColor: 'transparent',
                          borderDash: [5, 5],
                          tension: 0.4,
                        },
                      ],
                    }}
                    options={chartOptions}
                  />
                </div>
              </CardContent>
            </Card>
          </motion.div>

          {/* Weekly Averages */}
          <motion.div
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: 0.6 }}
          >
            <Card>
              <CardHeader>
                <CardTitle>Weekly Averages</CardTitle>
                <CardDescription>
                  Average daily calories by week
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="h-64">
                  <Bar
                    data={{
                      labels: analyticsData.weeklyAverages.labels,
                      datasets: [
                        {
                          label: 'Avg Calories',
                          data: analyticsData.weeklyAverages.averageCalories,
                          backgroundColor: 'hsl(var(--primary) / 0.8)',
                        },
                        {
                          label: 'Avg Goal',
                          data: analyticsData.weeklyAverages.averageGoals,
                          backgroundColor: 'hsl(var(--muted-foreground) / 0.5)',
                        },
                      ],
                    }}
                    options={chartOptions}
                  />
                </div>
              </CardContent>
            </Card>
          </motion.div>
        </div>

        {/* Macro and Meal Distribution */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Macro Breakdown */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.7 }}
          >
            <Card>
              <CardHeader>
                <CardTitle>Macronutrient Breakdown</CardTitle>
                <CardDescription>
                  Distribution of protein, carbs, and fat
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="h-64">
                  <Doughnut
                    data={{
                      labels: ['Protein', 'Carbohydrates', 'Fat'],
                      datasets: [
                        {
                          data: [
                            analyticsData.macroBreakdown.protein,
                            analyticsData.macroBreakdown.carbs,
                            analyticsData.macroBreakdown.fat,
                          ],
                          backgroundColor: [
                            'hsl(var(--primary))',
                            'hsl(var(--secondary))',
                            'hsl(var(--accent))',
                          ],
                        },
                      ],
                    }}
                    options={doughnutOptions}
                  />
                </div>
              </CardContent>
            </Card>
          </motion.div>

          {/* Meal Distribution */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.8 }}
          >
            <Card>
              <CardHeader>
                <CardTitle>Meal Distribution</CardTitle>
                <CardDescription>
                  Calorie distribution across meals
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="h-64">
                  <Doughnut
                    data={{
                      labels: ['Breakfast', 'Lunch', 'Dinner', 'Snacks'],
                      datasets: [
                        {
                          data: [
                            analyticsData.mealDistribution.breakfast,
                            analyticsData.mealDistribution.lunch,
                            analyticsData.mealDistribution.dinner,
                            analyticsData.mealDistribution.snacks,
                          ],
                          backgroundColor: [
                            'hsl(var(--primary))',
                            'hsl(var(--secondary))',
                            'hsl(var(--accent))',
                            'hsl(var(--muted))',
                          ],
                        },
                      ],
                    }}
                    options={doughnutOptions}
                  />
                </div>
              </CardContent>
            </Card>
          </motion.div>
        </div>
      </motion.div>
    </div>
  );
}