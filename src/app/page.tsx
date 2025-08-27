"use client";

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { motion } from 'framer-motion';
import {
  Plus,
  Camera,
  Target,
  TrendingUp,
  Calendar,
  Clock,
  Flame,
  Apple,
  Utensils,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { Badge } from '@/components/ui/badge';
import { PageWrapper } from '@/components/app-layout';
import { storageUtils, goalStorage, foodStorage } from '@/lib/storage';
import { FoodEntry, DailyGoal, DailySummary } from '@/lib/types';
import { cn } from '@/lib/utils';

interface QuickActionProps {
  icon: React.ComponentType<{ className?: string }>;
  title: string;
  description: string;
  href: string;
  variant?: 'default' | 'primary';
}

function QuickAction({ icon: Icon, title, description, href, variant = 'default' }: QuickActionProps) {
  return (
    <motion.div
      whileHover={{ scale: 1.02 }}
      whileTap={{ scale: 0.98 }}
      transition={{ type: 'spring', stiffness: 400, damping: 25 }}
    >
      <Link href={href}>
        <Card className={cn(
          'h-full cursor-pointer transition-all duration-200 hover:shadow-md',
          variant === 'primary' && 'border-primary/20 bg-primary/5'
        )}>
          <CardContent className="p-6">
            <div className="flex items-center gap-4">
              <div className={cn(
                'p-3 rounded-lg',
                variant === 'primary'
                  ? 'bg-primary text-primary-foreground'
                  : 'bg-muted'
              )}>
                <Icon className="h-6 w-6" />
              </div>
              <div className="flex-1">
                <h3 className="font-semibold text-lg">{title}</h3>
                <p className="text-sm text-muted-foreground">{description}</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </Link>
    </motion.div>
  );
}

interface RecentMealProps {
  meal: FoodEntry;
}

function RecentMeal({ meal }: RecentMealProps) {
  const timeAgo = React.useMemo(() => {
    const now = new Date();
    const mealTime = new Date(meal.timestamp);
    const diffInMinutes = Math.floor((now.getTime() - mealTime.getTime()) / (1000 * 60));
    
    if (diffInMinutes < 60) {
      return `${diffInMinutes}m ago`;
    } else if (diffInMinutes < 1440) {
      return `${Math.floor(diffInMinutes / 60)}h ago`;
    } else {
      return mealTime.toLocaleDateString();
    }
  }, [meal.timestamp]);

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="flex items-center gap-3 p-3 rounded-lg border bg-card hover:bg-accent/50 transition-colors"
    >
      <div className="p-2 bg-primary/10 rounded-lg">
        <Utensils className="h-4 w-4 text-primary" />
      </div>
      <div className="flex-1 min-w-0">
        <p className="font-medium truncate">{meal.name}</p>
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
           <span>{meal.calories} cal</span>
           <span>•</span>
           <span>{timeAgo}</span>
         </div>
      </div>
      <Badge variant="outline" className="text-xs">
        {meal.mealType}
      </Badge>
    </motion.div>
  );
}

export default function Dashboard() {
  const [dailySummary, setDailySummary] = useState<DailySummary | null>(null);
  const [dailyGoal, setDailyGoal] = useState<DailyGoal | null>(null);
  const [recentMeals, setRecentMeals] = useState<FoodEntry[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const loadDashboardData = async () => {
      try {
        // Get today's date
        const today = new Date().toISOString().split('T')[0];
        
        // Load daily summary
        const summary = storageUtils.calculateDailySummary(today);
        setDailySummary(summary);

        // Load daily goal
         const goal = goalStorage.getCurrentGoal();
         setDailyGoal(goal);

        // Load recent meals (last 5)
        const allMeals = foodStorage.getAll();
        const todayDateString = new Date().toDateString();
        const todaysMeals = allMeals
          .filter(meal => new Date(meal.timestamp).toDateString() === todayDateString)
          .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime())
          .slice(0, 5);
        setRecentMeals(todaysMeals);
      } catch (error) {
        console.error('Error loading dashboard data:', error);
      } finally {
        setIsLoading(false);
      }
    };

    loadDashboardData();
  }, []);

  const calorieProgress = dailySummary && dailyGoal
    ? Math.min((dailySummary.totalCalories / dailyGoal.calorieTarget) * 100, 100)
    : 0;

  const remainingCalories = dailyGoal && dailySummary
    ? Math.max(dailyGoal.calorieTarget - dailySummary.totalCalories, 0)
    : 0;

  if (isLoading) {
    return (
      <PageWrapper>
        <div className="space-y-6">
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
            {[...Array(4)].map((_, i) => (
              <Card key={i} className="animate-pulse">
                <CardContent className="p-6">
                  <div className="h-4 bg-muted rounded w-3/4 mb-2" />
                  <div className="h-8 bg-muted rounded w-1/2" />
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      </PageWrapper>
    );
  }

  return (
    <PageWrapper
      title="Dashboard"
      description="Track your daily nutrition and reach your goals"
    >
      <div className="space-y-8">
        {/* Stats Overview */}
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1 }}
          >
            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Calories Today</CardTitle>
                <Flame className="h-4 w-4 text-orange-500" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">
                  {dailySummary?.totalCalories ?? 0}
                </div>
                <p className="text-xs text-muted-foreground">
                  of {dailyGoal?.calorieTarget ?? 2000} goal
                </p>
                <Progress value={calorieProgress} className="mt-2" />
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
                <CardTitle className="text-sm font-medium">Remaining</CardTitle>
                <Target className="h-4 w-4 text-green-500" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">{remainingCalories}</div>
                <p className="text-xs text-muted-foreground">
                  calories left today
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
                <CardTitle className="text-sm font-medium">Meals Logged</CardTitle>
                <Apple className="h-4 w-4 text-red-500" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">{recentMeals.length}</div>
                <p className="text-xs text-muted-foreground">
                  entries today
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
                <CardTitle className="text-sm font-medium">Progress</CardTitle>
                <TrendingUp className="h-4 w-4 text-blue-500" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">{Math.round(calorieProgress)}%</div>
                <p className="text-xs text-muted-foreground">
                  of daily goal
                </p>
              </CardContent>
            </Card>
          </motion.div>
        </div>

        {/* Quick Actions */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.5 }}
        >
          <Card>
            <CardHeader>
              <CardTitle>Quick Actions</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid gap-4 md:grid-cols-2">
                <QuickAction
                  icon={Plus}
                  title="Log Food"
                  description="Add a meal or snack to your diary"
                  href="/log-food"
                  variant="primary"
                />
                <QuickAction
                  icon={Camera}
                  title="Scan Food"
                  description="Use AI to identify food from photos"
                  href="/log-food?mode=camera"
                />
                <QuickAction
                  icon={Target}
                  title="Set Goals"
                  description="Update your daily calorie targets"
                  href="/goals"
                />
                <QuickAction
                  icon={TrendingUp}
                  title="View Analytics"
                  description="See your progress and trends"
                  href="/analytics"
                />
              </div>
            </CardContent>
          </Card>
        </motion.div>

        {/* Recent Meals */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.6 }}
        >
          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <CardTitle>Recent Meals</CardTitle>
              <Link href="/calendar">
                <Button variant="outline" size="sm">
                  <Calendar className="h-4 w-4 mr-2" />
                  View All
                </Button>
              </Link>
            </CardHeader>
            <CardContent>
              {recentMeals.length > 0 ? (
                <div className="space-y-3">
                  {recentMeals.map((meal) => (
                    <RecentMeal key={meal.id} meal={meal} />
                  ))}
                </div>
              ) : (
                <div className="text-center py-8">
                  <Utensils className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
                  <h3 className="text-lg font-semibold mb-2">No meals logged today</h3>
                  <p className="text-muted-foreground mb-4">
                    Start tracking your nutrition by logging your first meal
                  </p>
                  <Link href="/log-food">
                    <Button>
                      <Plus className="h-4 w-4 mr-2" />
                      Log Your First Meal
                    </Button>
                  </Link>
                </div>
              )}
            </CardContent>
          </Card>
        </motion.div>
      </div>
    </PageWrapper>
  );
}
