'use client';

import { useState } from 'react';
import { motion } from 'framer-motion';
import { Plus, Camera, Search, Clock, Utensils } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { CameraCapture } from '@/components/camera-capture';
import { foodStorage } from '@/lib/storage';
import { generateId } from '@/lib/storage';
import { FoodEntry, MealType, NutritionalInfo, AIAnalysisResult } from '@/lib/types';
import { isAIAvailable, validateAIResult } from '@/lib/ai';
import { cn } from '@/lib/utils';

interface FoodForm {
  name: string;
  calories: string;
  quantity: string;
  unit: string;
  mealType: MealType;
  protein: string;
  carbs: string;
  fat: string;
  fiber: string;
  sugar: string;
  sodium: string;
}

const initialForm: FoodForm = {
  name: '',
  calories: '',
  quantity: '1',
  unit: 'serving',
  mealType: 'breakfast',
  protein: '',
  carbs: '',
  fat: '',
  fiber: '',
  sugar: '',
  sodium: '',
};

const mealTypes: { value: MealType; label: string; icon: string }[] = [
  { value: 'breakfast', label: 'Breakfast', icon: '🌅' },
  { value: 'lunch', label: 'Lunch', icon: '☀️' },
  { value: 'dinner', label: 'Dinner', icon: '🌙' },
  { value: 'snack', label: 'Snack', icon: '🍎' },
];

const units = [
  'serving', 'grams', 'ounces', 'cups', 'pieces', 'slices', 'tablespoons', 'teaspoons'
];

const quickAddFoods = [
  { name: 'Banana', calories: 105, unit: 'piece' },
  { name: 'Apple', calories: 95, unit: 'piece' },
  { name: 'Chicken Breast', calories: 165, unit: '100g' },
  { name: 'Brown Rice', calories: 216, unit: 'cup' },
  { name: 'Greek Yogurt', calories: 100, unit: 'cup' },
  { name: 'Almonds', calories: 164, unit: '28g' },
];

export default function LogFoodPage() {
  const [form, setForm] = useState<FoodForm>(initialForm);
  const [errors, setErrors] = useState<Partial<FoodForm>>({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showCamera, setShowCamera] = useState(false);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [aiResult, setAiResult] = useState<AIAnalysisResult | null>(null);
  const [showNutrition, setShowNutrition] = useState(false);
  const [recentFoods, setRecentFoods] = useState<FoodEntry[]>([]);

  // Load recent foods on component mount
  useState(() => {
    const allFoods = foodStorage.getAll();
    const recent = allFoods
      .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime())
      .slice(0, 10);
    setRecentFoods(recent);
  });

  const validateForm = (): boolean => {
    const newErrors: Partial<FoodForm> = {};

    if (!form.name.trim()) {
      newErrors.name = 'Food name is required';
    }

    if (!form.calories || isNaN(Number(form.calories)) || Number(form.calories) <= 0) {
      newErrors.calories = 'Valid calories amount is required';
    }

    if (!form.quantity || isNaN(Number(form.quantity)) || Number(form.quantity) <= 0) {
      newErrors.quantity = 'Valid quantity is required';
    }

    // Validate nutritional info if provided
    const nutritionFields = ['protein', 'carbs', 'fat', 'fiber', 'sugar', 'sodium'];
    nutritionFields.forEach(field => {
      const value = form[field as keyof FoodForm];
      if (value && (isNaN(Number(value)) || Number(value) < 0)) {
        (newErrors as any)[field] = 'Must be a valid number';
      }
    });

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!validateForm()) return;

    setIsSubmitting(true);

    try {
      const now = new Date();
      const nutritionalInfo: NutritionalInfo | undefined = 
        form.protein || form.carbs || form.fat || form.fiber || form.sugar || form.sodium
          ? {
              protein: Number(form.protein) || 0,
              carbs: Number(form.carbs) || 0,
              fat: Number(form.fat) || 0,
              fiber: Number(form.fiber) || 0,
              sugar: Number(form.sugar) || 0,
              sodium: Number(form.sodium) || 0,
            }
          : undefined;

      const foodEntry: FoodEntry = {
        id: generateId(),
        name: form.name.trim(),
        calories: Number(form.calories),
        quantity: Number(form.quantity),
        unit: form.unit,
        mealType: form.mealType,
        timestamp: now.toISOString(),
        date: now.toISOString().split('T')[0],
        nutritionalInfo,
      };

      const success = foodStorage.add(foodEntry);
      
      if (success) {
        // Reset form
        setForm(initialForm);
        setShowNutrition(false);
        
        // Update recent foods
        const updatedFoods = foodStorage.getAll()
          .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime())
          .slice(0, 10);
        setRecentFoods(updatedFoods);
      }
    } catch (error) {
      console.error('Error adding food entry:', error);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleQuickAdd = (food: typeof quickAddFoods[0]) => {
    setForm(prev => ({
      ...prev,
      name: food.name,
      calories: food.calories.toString(),
      unit: food.unit,
    }));
  };

  const handleImageCapture = (file: File, imageUrl: string) => {
    console.log('Image captured:', file.name);
    // Keep camera open for AI analysis
  };
  
  const handleAnalysisComplete = (result: AIAnalysisResult) => {
    console.log('AI Analysis complete:', result);
    setAiResult(result);
    setShowCamera(false);
    
    // Pre-fill form with AI results if confidence is high enough
    if (validateAIResult(result, 0.7)) {
      setForm({
        name: result.foodName,
        calories: result.calories.toString(),
        protein: result.nutritionalInfo.protein.toString(),
        carbs: result.nutritionalInfo.carbs.toString(),
        fat: result.nutritionalInfo.fat.toString(),
        fiber: result.nutritionalInfo.fiber?.toString() || '',
        sugar: result.nutritionalInfo.sugar?.toString() || '',
        sodium: result.nutritionalInfo.sodium?.toString() || '',
        quantity: form.quantity,
        unit: form.unit,
        mealType: form.mealType
      });
      setShowNutrition(true);
    }
  };

  const handleRecentFoodSelect = (food: FoodEntry) => {
    setForm({
      name: food.name,
      calories: food.calories.toString(),
      quantity: food.quantity.toString(),
      unit: food.unit,
      mealType: food.mealType,
      protein: food.nutritionalInfo?.protein?.toString() || '',
      carbs: food.nutritionalInfo?.carbs?.toString() || '',
      fat: food.nutritionalInfo?.fat?.toString() || '',
      fiber: food.nutritionalInfo?.fiber?.toString() || '',
      sugar: food.nutritionalInfo?.sugar?.toString() || '',
      sodium: food.nutritionalInfo?.sodium?.toString() || '',
    });
    if (food.nutritionalInfo) {
      setShowNutrition(true);
    }
  };

  return (
    <div className="container mx-auto px-4 py-6 max-w-4xl">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5 }}
      >
        <div className="flex items-center gap-3 mb-6">
          <div className="p-2 bg-primary/10 rounded-lg">
            <Utensils className="h-6 w-6 text-primary" />
          </div>
          <div>
            <h1 className="text-2xl font-bold">Log Food</h1>
            <p className="text-muted-foreground">Add meals and track your nutrition</p>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Main Form */}
          <div className="lg:col-span-2">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Plus className="h-5 w-5" />
                  Add Food Entry
                </CardTitle>
                <CardDescription>
                  Enter food details manually or use the camera to analyze your meal
                </CardDescription>
              </CardHeader>
              <CardContent>
                <form onSubmit={handleSubmit} className="space-y-6">
                  {/* Camera and Quick Actions */}
                  <div className="space-y-4">
                    <div className="flex gap-2">
                      <Button
                        type="button"
                        variant="outline"
                        onClick={() => setShowCamera(!showCamera)}
                        className="flex-1"
                        disabled={!isAIAvailable()}
                      >
                        <Camera className="h-4 w-4 mr-2" />
                        {showCamera ? 'Hide Camera' : (isAIAvailable() ? 'Use Camera & AI' : 'AI Not Available')}
                      </Button>
                      <Button type="button" variant="outline" className="flex-1">
                        <Search className="h-4 w-4 mr-2" />
                        Search Foods
                      </Button>
                    </div>
                    
                    {!isAIAvailable() && (
                      <p className="text-xs text-muted-foreground text-center">
                        Set NEXT_PUBLIC_GEMINI_API_KEY to enable AI analysis
                      </p>
                    )}
                    
                    {aiResult && (
                      <motion.div
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        className="p-3 bg-green-50 dark:bg-green-950 border border-green-200 dark:border-green-800 rounded-lg"
                      >
                        <div className="flex items-center justify-between mb-2">
                          <span className="text-sm font-medium text-green-800 dark:text-green-200">
                            AI Analysis: {aiResult.foodName}
                          </span>
                          <span className="text-xs text-green-600 dark:text-green-400">
                            {Math.round(aiResult.confidence * 100)}% confident
                          </span>
                        </div>
                        <p className="text-xs text-green-700 dark:text-green-300">
                           {aiResult.calories} calories detected
                         </p>
                        {aiResult.suggestions && aiResult.suggestions.length > 0 && (
                          <p className="text-xs text-green-600 dark:text-green-400 mt-1">
                            💡 {aiResult.suggestions[0]}
                          </p>
                        )}
                      </motion.div>
                    )}
                  </div>

                  {/* Camera Component */}
                  {showCamera && (
                    <motion.div
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: 'auto' }}
                      exit={{ opacity: 0, height: 0 }}
                      transition={{ duration: 0.3 }}
                    >
                      <CameraCapture
                        onImageCapture={handleImageCapture}
                        onAnalysisComplete={handleAnalysisComplete}
                        onCancel={() => setShowCamera(false)}
                        isAnalyzing={isAnalyzing}
                      />
                    </motion.div>
                  )}

                  {/* Basic Information */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="md:col-span-2">
                      <Label htmlFor="name">Food Name *</Label>
                      <Input
                        id="name"
                        value={form.name}
                        onChange={(e) => setForm(prev => ({ ...prev, name: e.target.value }))}
                        placeholder="e.g., Grilled Chicken Breast"
                        className={cn(errors.name && "border-destructive")}
                      />
                      {errors.name && (
                        <p className="text-sm text-destructive mt-1">{errors.name}</p>
                      )}
                    </div>

                    <div>
                      <Label htmlFor="calories">Calories *</Label>
                      <Input
                        id="calories"
                        type="number"
                        value={form.calories}
                        onChange={(e) => setForm(prev => ({ ...prev, calories: e.target.value }))}
                        placeholder="0"
                        className={cn(errors.calories && "border-destructive")}
                      />
                      {errors.calories && (
                        <p className="text-sm text-destructive mt-1">{errors.calories}</p>
                      )}
                    </div>

                    <div>
                      <Label htmlFor="mealType">Meal Type *</Label>
                      <Select
                        value={form.mealType}
                        onValueChange={(value: MealType) => setForm(prev => ({ ...prev, mealType: value }))}
                      >
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {mealTypes.map((meal) => (
                            <SelectItem key={meal.value} value={meal.value}>
                              <span className="flex items-center gap-2">
                                <span>{meal.icon}</span>
                                {meal.label}
                              </span>
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>

                    <div>
                      <Label htmlFor="quantity">Quantity *</Label>
                      <Input
                        id="quantity"
                        type="number"
                        step="0.1"
                        value={form.quantity}
                        onChange={(e) => setForm(prev => ({ ...prev, quantity: e.target.value }))}
                        placeholder="1"
                        className={cn(errors.quantity && "border-destructive")}
                      />
                      {errors.quantity && (
                        <p className="text-sm text-destructive mt-1">{errors.quantity}</p>
                      )}
                    </div>

                    <div>
                      <Label htmlFor="unit">Unit</Label>
                      <Select
                        value={form.unit}
                        onValueChange={(value) => setForm(prev => ({ ...prev, unit: value }))}
                      >
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {units.map((unit) => (
                            <SelectItem key={unit} value={unit}>
                              {unit}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  </div>

                  {/* Nutritional Information Toggle */}
                  <div>
                    <Button
                      type="button"
                      variant="ghost"
                      onClick={() => setShowNutrition(!showNutrition)}
                      className="p-0 h-auto font-normal text-primary"
                    >
                      {showNutrition ? 'Hide' : 'Add'} Nutritional Information
                    </Button>
                  </div>

                  {/* Nutritional Information */}
                  {showNutrition && (
                    <motion.div
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: 'auto' }}
                      exit={{ opacity: 0, height: 0 }}
                      transition={{ duration: 0.3 }}
                      className="grid grid-cols-2 md:grid-cols-3 gap-4 p-4 bg-muted/50 rounded-lg"
                    >
                      <div>
                        <Label htmlFor="protein">Protein (g)</Label>
                        <Input
                          id="protein"
                          type="number"
                          step="0.1"
                          value={form.protein}
                          onChange={(e) => setForm(prev => ({ ...prev, protein: e.target.value }))}
                          placeholder="0"
                          className={cn(errors.protein && "border-destructive")}
                        />
                        {errors.protein && (
                          <p className="text-sm text-destructive mt-1">{errors.protein}</p>
                        )}
                      </div>

                      <div>
                        <Label htmlFor="carbs">Carbs (g)</Label>
                        <Input
                          id="carbs"
                          type="number"
                          step="0.1"
                          value={form.carbs}
                          onChange={(e) => setForm(prev => ({ ...prev, carbs: e.target.value }))}
                          placeholder="0"
                          className={cn(errors.carbs && "border-destructive")}
                        />
                        {errors.carbs && (
                          <p className="text-sm text-destructive mt-1">{errors.carbs}</p>
                        )}
                      </div>

                      <div>
                        <Label htmlFor="fat">Fat (g)</Label>
                        <Input
                          id="fat"
                          type="number"
                          step="0.1"
                          value={form.fat}
                          onChange={(e) => setForm(prev => ({ ...prev, fat: e.target.value }))}
                          placeholder="0"
                          className={cn(errors.fat && "border-destructive")}
                        />
                        {errors.fat && (
                          <p className="text-sm text-destructive mt-1">{errors.fat}</p>
                        )}
                      </div>

                      <div>
                        <Label htmlFor="fiber">Fiber (g)</Label>
                        <Input
                          id="fiber"
                          type="number"
                          step="0.1"
                          value={form.fiber}
                          onChange={(e) => setForm(prev => ({ ...prev, fiber: e.target.value }))}
                          placeholder="0"
                          className={cn(errors.fiber && "border-destructive")}
                        />
                        {errors.fiber && (
                          <p className="text-sm text-destructive mt-1">{errors.fiber}</p>
                        )}
                      </div>

                      <div>
                        <Label htmlFor="sugar">Sugar (g)</Label>
                        <Input
                          id="sugar"
                          type="number"
                          step="0.1"
                          value={form.sugar}
                          onChange={(e) => setForm(prev => ({ ...prev, sugar: e.target.value }))}
                          placeholder="0"
                          className={cn(errors.sugar && "border-destructive")}
                        />
                        {errors.sugar && (
                          <p className="text-sm text-destructive mt-1">{errors.sugar}</p>
                        )}
                      </div>

                      <div>
                        <Label htmlFor="sodium">Sodium (mg)</Label>
                        <Input
                          id="sodium"
                          type="number"
                          step="0.1"
                          value={form.sodium}
                          onChange={(e) => setForm(prev => ({ ...prev, sodium: e.target.value }))}
                          placeholder="0"
                          className={cn(errors.sodium && "border-destructive")}
                        />
                        {errors.sodium && (
                          <p className="text-sm text-destructive mt-1">{errors.sodium}</p>
                        )}
                      </div>
                    </motion.div>
                  )}

                  {/* Submit Button */}
                  <Button
                    type="submit"
                    disabled={isSubmitting}
                    className="w-full"
                  >
                    {isSubmitting ? 'Adding Food...' : 'Add Food Entry'}
                  </Button>
                </form>
              </CardContent>
            </Card>
          </div>

          {/* Sidebar */}
          <div className="space-y-6">
            {/* Quick Add */}
            <Card>
              <CardHeader>
                <CardTitle className="text-lg">Quick Add</CardTitle>
                <CardDescription>Common foods for quick logging</CardDescription>
              </CardHeader>
              <CardContent className="space-y-2">
                {quickAddFoods.map((food, index) => (
                  <motion.button
                    key={food.name}
                    initial={{ opacity: 0, x: 20 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: index * 0.1 }}
                    onClick={() => handleQuickAdd(food)}
                    className="w-full p-3 text-left rounded-lg border hover:bg-muted/50 transition-colors"
                  >
                    <div className="font-medium">{food.name}</div>
                    <div className="text-sm text-muted-foreground">
                      {food.calories} cal per {food.unit}
                    </div>
                  </motion.button>
                ))}
              </CardContent>
            </Card>

            {/* Recent Foods */}
            {recentFoods.length > 0 && (
              <Card>
                <CardHeader>
                  <CardTitle className="text-lg flex items-center gap-2">
                    <Clock className="h-4 w-4" />
                    Recent Foods
                  </CardTitle>
                  <CardDescription>Click to add again</CardDescription>
                </CardHeader>
                <CardContent className="space-y-2">
                  {recentFoods.slice(0, 5).map((food, index) => (
                    <motion.button
                      key={food.id}
                      initial={{ opacity: 0, x: 20 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ delay: index * 0.1 }}
                      onClick={() => handleRecentFoodSelect(food)}
                      className="w-full p-3 text-left rounded-lg border hover:bg-muted/50 transition-colors"
                    >
                      <div className="flex items-center justify-between">
                        <div>
                          <div className="font-medium">{food.name}</div>
                          <div className="text-sm text-muted-foreground">
                            {food.calories} cal • {food.quantity} {food.unit}
                          </div>
                        </div>
                        <Badge variant="outline" className="text-xs">
                          {food.mealType}
                        </Badge>
                      </div>
                    </motion.button>
                  ))}
                </CardContent>
              </Card>
            )}
          </div>
        </div>
      </motion.div>
    </div>
  );
}