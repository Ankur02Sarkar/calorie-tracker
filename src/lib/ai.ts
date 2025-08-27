"use client";

import { GoogleGenerativeAI } from '@google/generative-ai';
import {
  AIRequest,
  AIResponse,
  AIAnalysisResult,
  FoodEntry,
  NutritionalInfo,
  MealType,
} from './types';

// Initialize Gemini AI
const getGeminiAI = () => {
  const apiKey = process.env.NEXT_PUBLIC_GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('NEXT_PUBLIC_GEMINI_API_KEY is not configured');
  }
  return new GoogleGenerativeAI(apiKey);
};

// AI Analysis Service
export class AIFoodAnalyzer {
  private genAI: GoogleGenerativeAI | null = null;
  private model: any = null;
  private isInitialized = false;

  constructor() {
    this.initialize();
  }

  private async initialize() {
    try {
      this.genAI = getGeminiAI();
      this.model = this.genAI.getGenerativeModel({ model: 'gemini-1.5-flash' });
      this.isInitialized = true;
    } catch (error) {
      console.error('Failed to initialize AI:', error);
      this.isInitialized = false;
    }
  }

  private createFoodAnalysisPrompt(
    request: AIRequest
  ): string {
    const { foodDescription, mealType, context } = request;
    
    const basePrompt = `
You are a nutrition expert AI assistant. Analyze the food item and provide detailed nutritional information.

Food Description: ${foodDescription || 'Unknown food item'}
Meal Type: ${mealType}
Time of Day: ${context?.timeOfDay || 'Unknown'}

Please provide a JSON response with the following structure:
{
  "foodName": "string - standardized food name",
  "calories": number,
  "confidence": number (0-1),
  "nutritionalInfo": {
    "protein": number (grams),
    "carbs": number (grams),
    "fat": number (grams),
    "fiber": number (grams),
    "sugar": number (grams),
    "sodium": number (mg)
  },
  "suggestions": ["string array of helpful suggestions"],
  "warnings": ["string array of any dietary warnings"]
}

Guidelines:
- Estimate for a typical serving size
- Be conservative with calorie estimates
- Provide confidence based on description clarity
- Include helpful suggestions for portion control or healthier alternatives
- Add warnings for high sodium, sugar, or calorie content
- If the food description is unclear, ask for clarification in suggestions

Respond only with valid JSON, no additional text.`;

    return basePrompt;
  }

  private createImageAnalysisPrompt(
    request: AIRequest
  ): string {
    const { mealType, context } = request;
    
    return `
Analyze this food image and provide detailed nutritional information.

Meal Type: ${mealType}
Time of Day: ${context?.timeOfDay || 'Unknown'}

Please identify all visible food items and provide a JSON response with the following structure:
{
  "foodName": "string - describe all identified food items",
  "calories": number (total estimated calories),
  "confidence": number (0-1, based on image clarity and food recognition),
  "nutritionalInfo": {
    "protein": number (grams),
    "carbs": number (grams),
    "fat": number (grams),
    "fiber": number (grams),
    "sugar": number (grams),
    "sodium": number (mg)
  },
  "suggestions": ["string array of helpful suggestions"],
  "warnings": ["string array of any dietary warnings"]
}

Guidelines:
- Estimate portion sizes based on visual cues (plates, utensils, etc.)
- Identify cooking methods that might affect calories (fried, grilled, etc.)
- Be conservative with estimates if unsure
- Provide confidence based on image quality and food visibility
- Include suggestions for portion control or identification accuracy
- Add warnings for high-calorie preparations or ingredients

Respond only with valid JSON, no additional text.`;
  }

  async analyzeFood(request: AIRequest): Promise<AIResponse> {
    if (!this.isInitialized || !this.model) {
      return {
        success: false,
        error: 'AI service not initialized. Please check your API key configuration.',
      };
    }

    try {
      let prompt: string;
      let parts: any[];

      if (request.imageBase64) {
        // Image analysis
        prompt = this.createImageAnalysisPrompt(request);
        parts = [
          {
            text: prompt,
          },
          {
            inlineData: {
              mimeType: 'image/jpeg',
              data: request.imageBase64,
            },
          },
        ];
      } else {
        // Text analysis
        prompt = this.createFoodAnalysisPrompt(request);
        parts = [{ text: prompt }];
      }

      const result = await this.model.generateContent(parts);
      const response = await result.response;
      const text = response.text();

      // Parse JSON response
      try {
        const analysisResult: AIAnalysisResult = JSON.parse(text);
        
        // Validate the response structure
        if (!this.validateAnalysisResult(analysisResult)) {
          throw new Error('Invalid response structure from AI');
        }

        return {
          success: true,
          data: analysisResult,
        };
      } catch (parseError) {
        console.error('Failed to parse AI response:', parseError);
        return {
          success: false,
          error: 'Failed to parse AI response. Please try again.',
        };
      }
    } catch (error: any) {
      console.error('AI analysis error:', error);
      
      // Check for rate limiting
      if (error.message?.includes('quota') || error.message?.includes('rate')) {
        return {
          success: false,
          error: 'AI service rate limit reached. Please try again later.',
          rateLimited: true,
        };
      }

      return {
        success: false,
        error: 'AI analysis failed. Please try again or enter food details manually.',
      };
    }
  }

  private validateAnalysisResult(result: any): result is AIAnalysisResult {
    return (
      typeof result === 'object' &&
      typeof result.foodName === 'string' &&
      typeof result.calories === 'number' &&
      typeof result.confidence === 'number' &&
      result.confidence >= 0 &&
      result.confidence <= 1 &&
      typeof result.nutritionalInfo === 'object' &&
      typeof result.nutritionalInfo.protein === 'number' &&
      typeof result.nutritionalInfo.carbs === 'number' &&
      typeof result.nutritionalInfo.fat === 'number' &&
      Array.isArray(result.suggestions) &&
      Array.isArray(result.warnings)
    );
  }

  // Batch analysis for multiple foods
  async analyzeFoods(requests: AIRequest[]): Promise<AIResponse[]> {
    const results: AIResponse[] = [];
    
    // Process requests sequentially to avoid rate limiting
    for (const request of requests) {
      const result = await this.analyzeFood(request);
      results.push(result);
      
      // Add delay between requests
      if (requests.length > 1) {
        await new Promise(resolve => setTimeout(resolve, 1000));
      }
    }
    
    return results;
  }

  // Get food suggestions based on meal type and time
  async getFoodSuggestions(
    mealType: MealType,
    previousMeals: FoodEntry[] = []
  ): Promise<string[]> {
    if (!this.isInitialized || !this.model) {
      return this.getFallbackSuggestions(mealType);
    }

    try {
      const prompt = `
Provide 5 healthy food suggestions for ${mealType}.

Previous meals today:
${previousMeals.map(meal => `- ${meal.name} (${meal.calories} cal)`).join('\n')}

Please suggest foods that:
- Are appropriate for ${mealType}
- Complement the previous meals nutritionally
- Are commonly available
- Include calorie estimates

Respond with a JSON array of strings: ["food suggestion 1", "food suggestion 2", ...]
Each suggestion should include the food name and estimated calories.

Respond only with valid JSON array, no additional text.`;

      const result = await this.model.generateContent([{ text: prompt }]);
      const response = await result.response;
      const text = response.text();

      const suggestions = JSON.parse(text);
      if (Array.isArray(suggestions)) {
        return suggestions;
      }
    } catch (error) {
      console.error('Failed to get AI food suggestions:', error);
    }

    return this.getFallbackSuggestions(mealType);
  }

  private getFallbackSuggestions(mealType: MealType): string[] {
    const suggestions = {
      breakfast: [
        'Oatmeal with berries (300 cal)',
        'Greek yogurt with granola (250 cal)',
        'Scrambled eggs with toast (350 cal)',
        'Smoothie bowl (280 cal)',
        'Avocado toast (320 cal)',
      ],
      lunch: [
        'Grilled chicken salad (400 cal)',
        'Quinoa bowl with vegetables (450 cal)',
        'Turkey sandwich (380 cal)',
        'Soup and salad combo (350 cal)',
        'Stir-fry with brown rice (420 cal)',
      ],
      dinner: [
        'Grilled salmon with vegetables (500 cal)',
        'Chicken breast with sweet potato (480 cal)',
        'Vegetable pasta (450 cal)',
        'Lean beef with quinoa (520 cal)',
        'Tofu stir-fry (400 cal)',
      ],
      snack: [
        'Apple with almond butter (200 cal)',
        'Greek yogurt (150 cal)',
        'Mixed nuts (180 cal)',
        'Hummus with vegetables (120 cal)',
        'Protein bar (200 cal)',
      ],
    };

    return suggestions[mealType] || [];
  }
}

// Singleton instance
export const aiAnalyzer = new AIFoodAnalyzer();

// Utility functions
export const aiUtils = {
  // Convert image file to base64
  async imageToBase64(file: File): Promise<string> {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => {
        const result = reader.result as string;
        // Remove data URL prefix
        const base64 = result.split(',')[1];
        resolve(base64);
      };
      reader.onerror = reject;
      reader.readAsDataURL(file);
    });
  },

  // Validate image file
  validateImageFile(file: File): { valid: boolean; error?: string } {
    const maxSize = 10 * 1024 * 1024; // 10MB
    const allowedTypes = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'];

    if (!allowedTypes.includes(file.type)) {
      return {
        valid: false,
        error: 'Please upload a JPEG, PNG, or WebP image.',
      };
    }

    if (file.size > maxSize) {
      return {
        valid: false,
        error: 'Image size must be less than 10MB.',
      };
    }

    return { valid: true };
  },

  // Create AI request from form data
  createAIRequest(
    data: {
      foodDescription?: string;
      imageFile?: File;
      mealType: MealType;
      previousMeals?: FoodEntry[];
    }
  ): AIRequest {
    const now = new Date();
    const timeOfDay = now.toLocaleTimeString('en-US', {
      hour: '2-digit',
      minute: '2-digit',
    });

    return {
      foodDescription: data.foodDescription,
      mealType: data.mealType,
      context: {
        timeOfDay,
        previousMeals: data.previousMeals || [],
      },
    };
  },

  // Convert AI result to food entry
  aiResultToFoodEntry(
    result: AIAnalysisResult,
    mealType: MealType,
    imageUrl?: string
  ): Omit<FoodEntry, 'id' | 'timestamp' | 'date'> {
    const now = new Date();
    
    return {
      name: result.foodName,
      calories: Math.round(result.calories),
      quantity: 1,
      unit: 'serving',
      mealType,
      aiAnalyzed: true,
      confidence: result.confidence,
      nutritionalInfo: result.nutritionalInfo,
      imageUrl,
    };
  },

  // Get confidence level description
  getConfidenceDescription(confidence: number): string {
    if (confidence >= 0.9) return 'Very High';
    if (confidence >= 0.7) return 'High';
    if (confidence >= 0.5) return 'Medium';
    if (confidence >= 0.3) return 'Low';
    return 'Very Low';
  },

  // Get confidence color for UI
  getConfidenceColor(confidence: number): string {
    if (confidence >= 0.7) return 'text-green-600';
    if (confidence >= 0.5) return 'text-yellow-600';
    return 'text-red-600';
  },
};

// Cache for AI responses to avoid repeated API calls
export const aiCache = {
  get(key: string): AIAnalysisResult | null {
    if (typeof window === 'undefined') return null;
    
    try {
      const cached = localStorage.getItem(`ai-cache-${key}`);
      if (!cached) return null;
      
      const { data, timestamp } = JSON.parse(cached);
      const now = Date.now();
      const maxAge = 24 * 60 * 60 * 1000; // 24 hours
      
      if (now - timestamp > maxAge) {
        localStorage.removeItem(`ai-cache-${key}`);
        return null;
      }
      
      return data;
    } catch (error) {
      console.error('Error reading from AI cache:', error);
      return null;
    }
  },

  set(key: string, data: AIAnalysisResult): void {
    if (typeof window === 'undefined') return;
    
    try {
      const cacheData = {
        data,
        timestamp: Date.now(),
      };
      localStorage.setItem(`ai-cache-${key}`, JSON.stringify(cacheData));
    } catch (error) {
      console.error('Error writing to AI cache:', error);
    }
  },

  generateKey(request: AIRequest): string {
    const keyData = {
      description: request.foodDescription,
      mealType: request.mealType,
      // Don't include image data in key for privacy
    };
    return btoa(JSON.stringify(keyData)).replace(/[^a-zA-Z0-9]/g, '');
  },
};