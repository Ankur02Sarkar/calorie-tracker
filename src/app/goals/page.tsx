'use client';

import { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { Target, Save, RotateCcw, TrendingUp, Activity, Zap } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Progress } from '@/components/ui/progress';
import { Badge } from '@/components/ui/badge';
import { goalStorage, storageUtils } from '@/lib/storage';
import { DailyGoal, DailySummary } from '@/lib/types';
import { cn } from '@/lib/utils';

interface GoalFormData {
  calorieTarget: number;
  proteinTarget: number;
  carbTarget: number;
  fatTarget: number;
  activityLevel: 'sedentary' | 'lightly_active' | 'moderately_active' | 'very_active' | 'extremely_active';
}

const ACTIVITY_LEVELS = {
  sedentary: { label: 'Sedentary', description: 'Little or no exercise', multiplier: 1.2 },
  lightly_active: { label: 'Lightly Active', description: 'Light exercise 1-3 days/week', multiplier: 1.375 },
  moderately_active: { label: 'Moderately Active', description: 'Moderate exercise 3-5 days/week', multiplier: 1.55 },
  very_active: { label: 'Very Active', description: 'Hard exercise 6-7 days/week', multiplier: 1.725 },
  extremely_active: { label: 'Extremely Active', description: 'Very hard exercise, physical job', multiplier: 1.9 },
};

const GOAL_PRESETS = {
  weight_loss: {
    name: 'Weight Loss',
    description: 'Moderate calorie deficit for sustainable weight loss',
    calorieAdjustment: -500,
    macroSplit: { protein: 30, carbs: 40, fat: 30 },
  },
  maintenance: {
    name: 'Maintenance',
    description: 'Maintain current weight with balanced nutrition',
    calorieAdjustment: 0,
    macroSplit: { protein: 25, carbs: 45, fat: 30 },
  },
  muscle_gain: {
    name: 'Muscle Gain',
    description: 'Moderate calorie surplus for lean muscle growth',
    calorieAdjustment: 300,
    macroSplit: { protein: 35, carbs: 40, fat: 25 },
  },
};

export default function GoalsPage() {
  const [currentGoal, setCurrentGoal] = useState<DailyGoal | null>(null);
  const [formData, setFormData] = useState<GoalFormData>({
    calorieTarget: 2000,
    proteinTarget: 150,
    carbTarget: 200,
    fatTarget: 65,
    activityLevel: 'moderately_active',
  });
  const [todaySummary, setTodaySummary] = useState<DailySummary | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);

  // Load current goal and today's progress
  const loadData = () => {
    setIsLoading(true);
    
    const goal = goalStorage.getCurrentGoal();
    if (goal) {
      setCurrentGoal(goal);
      setFormData({
        calorieTarget: goal.calorieTarget,
        proteinTarget: goal.proteinTarget || 150,
        carbTarget: goal.carbsTarget || 200,
        fatTarget: goal.fatTarget || 65,
        activityLevel: 'moderately_active', // Default since not stored in DailyGoal
      });
    }
    
    const today = new Date().toISOString().split('T')[0];
    const summary = storageUtils.calculateDailySummary(today);
    setTodaySummary(summary);
    
    setIsLoading(false);
  };

  // Handle form input changes
  const handleInputChange = (field: keyof GoalFormData, value: string | number) => {
    setFormData(prev => ({ ...prev, [field]: value }));
    setHasUnsavedChanges(true);
  };

  // Apply goal preset
  const applyPreset = (presetKey: keyof typeof GOAL_PRESETS) => {
    const preset = GOAL_PRESETS[presetKey];
    const baseCalories = calculateBaseCalories();
    const targetCalories = baseCalories + preset.calorieAdjustment;
    
    // Calculate macros based on preset split
    const proteinCalories = targetCalories * (preset.macroSplit.protein / 100);
    const carbCalories = targetCalories * (preset.macroSplit.carbs / 100);
    const fatCalories = targetCalories * (preset.macroSplit.fat / 100);
    
    setFormData(prev => ({
      ...prev,
      calorieTarget: Math.round(targetCalories),
      proteinTarget: Math.round(proteinCalories / 4), // 4 calories per gram
      carbTarget: Math.round(carbCalories / 4), // 4 calories per gram
      fatTarget: Math.round(fatCalories / 9), // 9 calories per gram
    }));
    setHasUnsavedChanges(true);
  };

  // Calculate base calories (simplified BMR calculation)
  const calculateBaseCalories = () => {
    // Using a simplified approach - in a real app, you'd want user's age, weight, height, gender
    const baseBMR = 1800; // Approximate average
    const activityMultiplier = ACTIVITY_LEVELS[formData.activityLevel].multiplier;
    return Math.round(baseBMR * activityMultiplier);
  };

  // Save goal
  const saveGoal = async () => {
    setIsSaving(true);
    
    try {
      const today = new Date().toISOString().split('T')[0];
      const newGoal: DailyGoal = {
          id: currentGoal?.id || `goal-${Date.now()}`,
          date: today,
          calorieTarget: formData.calorieTarget,
          proteinTarget: formData.proteinTarget,
          carbsTarget: formData.carbTarget,
          fatTarget: formData.fatTarget,
          createdAt: currentGoal?.createdAt || new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        };
      
      goalStorage.set(newGoal);
      setCurrentGoal(newGoal);
      setHasUnsavedChanges(false);
      
      // Refresh today's summary to reflect new goals
      const summary = storageUtils.calculateDailySummary(today);
      setTodaySummary(summary);
    } catch (error) {
      console.error('Failed to save goal:', error);
    } finally {
      setIsSaving(false);
    }
  };

  // Reset to current saved goal
  const resetForm = () => {
    if (currentGoal) {
      setFormData({
        calorieTarget: currentGoal.calorieTarget,
        proteinTarget: currentGoal.proteinTarget || 150,
        carbTarget: currentGoal.carbsTarget || 200,
        fatTarget: currentGoal.fatTarget || 65,
        activityLevel: 'moderately_active', // Default since not stored in DailyGoal
      });
    }
    setHasUnsavedChanges(false);
  };

  // Calculate progress percentages
  const getProgress = (current: number, target: number) => {
    return target > 0 ? Math.min((current / target) * 100, 100) : 0;
  };

  // Get progress status
  const getProgressStatus = (current: number, target: number) => {
    const percentage = (current / target) * 100;
    if (percentage < 80) return { status: 'under', color: 'bg-blue-500' };
    if (percentage <= 110) return { status: 'good', color: 'bg-green-500' };
    return { status: 'over', color: 'bg-red-500' };
  };

  useEffect(() => {
    loadData();
  }, []);

  if (isLoading) {
    return (
      <div className="container mx-auto px-4 py-6 max-w-4xl">
        <div className="flex items-center justify-center h-64">
          <div className="text-muted-foreground">Loading goals...</div>
        </div>
      </div>
    );
  }

  return (
    <div className="container mx-auto px-4 py-6 max-w-4xl">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5 }}
      >
        {/* Header */}
        <div className="flex items-center gap-3 mb-6">
          <div className="p-2 bg-primary/10 rounded-lg">
            <Target className="h-6 w-6 text-primary" />
          </div>
          <div>
            <h1 className="text-2xl font-bold">Goal Management</h1>
            <p className="text-muted-foreground">Set and track your daily nutrition targets</p>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Goal Settings */}
          <div className="lg:col-span-2 space-y-6">
            {/* Quick Presets */}
            <Card>
              <CardHeader>
                <CardTitle>Quick Goal Presets</CardTitle>
                <CardDescription>
                  Choose a preset based on your primary objective
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  {Object.entries(GOAL_PRESETS).map(([key, preset]) => (
                    <motion.button
                      key={key}
                      whileHover={{ scale: 1.02 }}
                      whileTap={{ scale: 0.98 }}
                      onClick={() => applyPreset(key as keyof typeof GOAL_PRESETS)}
                      className="p-4 text-left border rounded-lg hover:border-primary/50 transition-colors"
                    >
                      <div className="font-medium">{preset.name}</div>
                      <div className="text-sm text-muted-foreground mt-1">
                        {preset.description}
                      </div>
                      <div className="text-xs text-primary mt-2">
                        {preset.calorieAdjustment > 0 ? '+' : ''}{preset.calorieAdjustment} calories
                      </div>
                    </motion.button>
                  ))}
                </div>
              </CardContent>
            </Card>

            {/* Calorie Target */}
            <Card>
              <CardHeader>
                <CardTitle>Daily Calorie Target</CardTitle>
                <CardDescription>
                  Set your daily calorie goal based on your activity level
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="calories">Calorie Target</Label>
                    <Input
                      id="calories"
                      type="number"
                      value={formData.calorieTarget}
                      onChange={(e) => handleInputChange('calorieTarget', parseInt(e.target.value) || 0)}
                      min="1000"
                      max="5000"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="activity">Activity Level</Label>
                    <select
                      id="activity"
                      value={formData.activityLevel}
                      onChange={(e) => handleInputChange('activityLevel', e.target.value)}
                      className="w-full px-3 py-2 border border-input bg-background rounded-md text-sm"
                    >
                      {Object.entries(ACTIVITY_LEVELS).map(([key, level]) => (
                        <option key={key} value={key}>
                          {level.label}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
                <div className="text-sm text-muted-foreground">
                  {ACTIVITY_LEVELS[formData.activityLevel].description}
                </div>
              </CardContent>
            </Card>

            {/* Macronutrient Targets */}
            <Card>
              <CardHeader>
                <CardTitle>Macronutrient Targets</CardTitle>
                <CardDescription>
                  Fine-tune your protein, carbohydrate, and fat goals
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="protein">Protein (g)</Label>
                    <Input
                      id="protein"
                      type="number"
                      value={formData.proteinTarget}
                      onChange={(e) => handleInputChange('proteinTarget', parseInt(e.target.value) || 0)}
                      min="0"
                      max="500"
                    />
                    <div className="text-xs text-muted-foreground">
                      {Math.round((formData.proteinTarget * 4 / formData.calorieTarget) * 100)}% of calories
                    </div>
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="carbs">Carbohydrates (g)</Label>
                    <Input
                      id="carbs"
                      type="number"
                      value={formData.carbTarget}
                      onChange={(e) => handleInputChange('carbTarget', parseInt(e.target.value) || 0)}
                      min="0"
                      max="1000"
                    />
                    <div className="text-xs text-muted-foreground">
                      {Math.round((formData.carbTarget * 4 / formData.calorieTarget) * 100)}% of calories
                    </div>
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="fat">Fat (g)</Label>
                    <Input
                      id="fat"
                      type="number"
                      value={formData.fatTarget}
                      onChange={(e) => handleInputChange('fatTarget', parseInt(e.target.value) || 0)}
                      min="0"
                      max="300"
                    />
                    <div className="text-xs text-muted-foreground">
                      {Math.round((formData.fatTarget * 9 / formData.calorieTarget) * 100)}% of calories
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Action Buttons */}
            <div className="flex items-center gap-3">
              <Button
                onClick={saveGoal}
                disabled={!hasUnsavedChanges || isSaving}
                className="flex items-center gap-2"
              >
                <Save className="h-4 w-4" />
                {isSaving ? 'Saving...' : 'Save Goals'}
              </Button>
              
              {hasUnsavedChanges && (
                <Button
                  variant="outline"
                  onClick={resetForm}
                  className="flex items-center gap-2"
                >
                  <RotateCcw className="h-4 w-4" />
                  Reset
                </Button>
              )}
              
              {hasUnsavedChanges && (
                <Badge variant="secondary" className="ml-auto">
                  Unsaved changes
                </Badge>
              )}
            </div>
          </div>

          {/* Today's Progress */}
          <div>
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Activity className="h-5 w-5" />
                  Today's Progress
                </CardTitle>
                <CardDescription>
                  Your current progress toward daily goals
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-6">
                {todaySummary ? (
                  <>
                    {/* Calories */}
                    <div className="space-y-2">
                      <div className="flex items-center justify-between text-sm">
                        <span className="font-medium">Calories</span>
                        <span className="text-muted-foreground">
                          {todaySummary.totalCalories} / {formData.calorieTarget}
                        </span>
                      </div>
                      <Progress 
                        value={getProgress(todaySummary.totalCalories, formData.calorieTarget)} 
                        className="h-2"
                      />
                      <div className="flex items-center justify-between text-xs">
                        <span className={cn(
                          "font-medium",
                          getProgressStatus(todaySummary.totalCalories, formData.calorieTarget).status === 'good' 
                            ? 'text-green-600' 
                            : getProgressStatus(todaySummary.totalCalories, formData.calorieTarget).status === 'under'
                            ? 'text-blue-600'
                            : 'text-red-600'
                        )}>
                          {Math.round(getProgress(todaySummary.totalCalories, formData.calorieTarget))}%
                        </span>
                        <span className="text-muted-foreground">
                          {formData.calorieTarget - todaySummary.totalCalories > 0 
                            ? `${formData.calorieTarget - todaySummary.totalCalories} remaining`
                            : `${todaySummary.totalCalories - formData.calorieTarget} over`
                          }
                        </span>
                      </div>
                    </div>

                    {/* Protein */}
                    <div className="space-y-2">
                      <div className="flex items-center justify-between text-sm">
                        <span className="font-medium">Protein</span>
                        <span className="text-muted-foreground">
                          {Math.round(todaySummary.totalProtein)}g / {formData.proteinTarget}g
                        </span>
                      </div>
                      <Progress 
                        value={getProgress(todaySummary.totalProtein, formData.proteinTarget)} 
                        className="h-2"
                      />
                      <div className="text-xs text-muted-foreground">
                        {Math.round(getProgress(todaySummary.totalProtein, formData.proteinTarget))}% of target
                      </div>
                    </div>

                    {/* Carbs */}
                    <div className="space-y-2">
                      <div className="flex items-center justify-between text-sm">
                        <span className="font-medium">Carbohydrates</span>
                        <span className="text-muted-foreground">
                          {Math.round(todaySummary.totalCarbs)}g / {formData.carbTarget}g
                        </span>
                      </div>
                      <Progress 
                        value={getProgress(todaySummary.totalCarbs, formData.carbTarget)} 
                        className="h-2"
                      />
                      <div className="text-xs text-muted-foreground">
                        {Math.round(getProgress(todaySummary.totalCarbs, formData.carbTarget))}% of target
                      </div>
                    </div>

                    {/* Fat */}
                    <div className="space-y-2">
                      <div className="flex items-center justify-between text-sm">
                        <span className="font-medium">Fat</span>
                        <span className="text-muted-foreground">
                          {Math.round(todaySummary.totalFat)}g / {formData.fatTarget}g
                        </span>
                      </div>
                      <Progress 
                        value={getProgress(todaySummary.totalFat, formData.fatTarget)} 
                        className="h-2"
                      />
                      <div className="text-xs text-muted-foreground">
                        {Math.round(getProgress(todaySummary.totalFat, formData.fatTarget))}% of target
                      </div>
                    </div>

                    {/* Quick Stats */}
                    <div className="pt-4 border-t space-y-3">
                      <div className="flex items-center justify-between text-sm">
                        <span className="text-muted-foreground">Meals logged</span>
                        <span className="font-medium">
                          {Object.values(todaySummary.mealBreakdown).filter(cal => cal > 0).length}
                        </span>
                      </div>
                      <div className="flex items-center justify-between text-sm">
                        <span className="text-muted-foreground">Goal achievement</span>
                        <Badge 
                          variant={getProgressStatus(todaySummary.totalCalories, formData.calorieTarget).status === 'good' ? 'default' : 'secondary'}
                        >
                          {getProgressStatus(todaySummary.totalCalories, formData.calorieTarget).status === 'good' ? 'On Track' : 
                           getProgressStatus(todaySummary.totalCalories, formData.calorieTarget).status === 'under' ? 'Under Target' : 'Over Target'}
                        </Badge>
                      </div>
                    </div>
                  </>
                ) : (
                  <div className="text-center text-muted-foreground py-8">
                    <Zap className="h-8 w-8 mx-auto mb-2 opacity-50" />
                    <p>No data logged today</p>
                    <p className="text-xs">Start logging meals to see progress</p>
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        </div>
      </motion.div>
    </div>
  );
}