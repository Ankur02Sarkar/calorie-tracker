'use client';

import { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { 
  Bell, 
  Moon, 
  Sun, 
  Monitor, 
  User, 
  Database, 
  Download, 
  Upload,
  Trash2,
  Save,
  AlertTriangle
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Separator } from '@/components/ui/separator';
import { Badge } from '@/components/ui/badge';
import { useTheme } from 'next-themes';
import { settingsStorage, storageUtils } from '@/lib/storage';
import type { UserSettings } from '@/lib/types';

const containerVariants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: {
      staggerChildren: 0.1
    }
  }
};

const itemVariants = {
  hidden: { opacity: 0, y: 20 },
  visible: { opacity: 1, y: 0 }
};

export default function SettingsPage() {
  const { theme, setTheme } = useTheme();
  const [settings, setSettings] = useState<UserSettings | null>(null);
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);

  useEffect(() => {
    const currentSettings = settingsStorage.get();
    setSettings(currentSettings);
    setIsLoading(false);
  }, []);

  const handleSettingChange = (key: keyof UserSettings, value: any) => {
    if (!settings) return;
    
    const updatedSettings = { ...settings, [key]: value };
    setSettings(updatedSettings);
    setHasUnsavedChanges(true);
  };

  const handleNotificationChange = (key: string, value: any) => {
    if (!settings) return;
    
    const updatedNotifications = { ...settings.notifications, [key]: value };
    handleSettingChange('notifications', updatedNotifications);
  };

  const handleAISettingChange = (key: string, value: any) => {
    if (!settings) return;
    
    const updatedAISettings = { ...settings.aiSettings, [key]: value };
    handleSettingChange('aiSettings', updatedAISettings);
  };

  const saveSettings = () => {
    if (!settings) return;
    
    const success = settingsStorage.set(settings);
    if (success) {
      setHasUnsavedChanges(false);
    }
  };

  const resetSettings = () => {
    const success = settingsStorage.reset();
    if (success) {
      const defaultSettings = settingsStorage.get();
      setSettings(defaultSettings);
      setHasUnsavedChanges(false);
    }
  };

  const exportData = () => {
    const allData = {
      settings: settingsStorage.get(),
      // Add other data exports here when needed
    };
    
    const dataStr = JSON.stringify(allData, null, 2);
    const dataBlob = new Blob([dataStr], { type: 'application/json' });
    const url = URL.createObjectURL(dataBlob);
    
    const link = document.createElement('a');
    link.href = url;
    link.download = `calorie-tracker-data-${new Date().toISOString().split('T')[0]}.json`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const clearAllData = () => {
    const success = storageUtils.clearAllData();
    if (success) {
      setShowDeleteConfirm(false);
      // Reload settings after clearing
      const defaultSettings = settingsStorage.get();
      setSettings(defaultSettings);
      setHasUnsavedChanges(false);
    }
  };

  if (isLoading || !settings) {
    return (
      <div className="container mx-auto p-6 max-w-4xl">
        <div className="animate-pulse space-y-6">
          <div className="h-8 bg-muted rounded w-1/3"></div>
          <div className="space-y-4">
            <div className="h-32 bg-muted rounded"></div>
            <div className="h-32 bg-muted rounded"></div>
            <div className="h-32 bg-muted rounded"></div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <motion.div
      className="container mx-auto p-6 max-w-4xl space-y-6"
      variants={containerVariants}
      initial="hidden"
      animate="visible"
    >
      {/* Header */}
      <motion.div variants={itemVariants} className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Settings</h1>
          <p className="text-muted-foreground mt-2">
            Customize your calorie tracking experience
          </p>
        </div>
        {hasUnsavedChanges && (
          <Badge variant="secondary" className="animate-pulse">
            Unsaved Changes
          </Badge>
        )}
      </motion.div>

      {/* Save/Reset Actions */}
      {hasUnsavedChanges && (
        <motion.div variants={itemVariants} className="flex gap-2">
          <Button onClick={saveSettings} className="flex items-center gap-2">
            <Save className="h-4 w-4" />
            Save Changes
          </Button>
          <Button 
            variant="outline" 
            onClick={() => {
              const currentSettings = settingsStorage.get();
              setSettings(currentSettings);
              setHasUnsavedChanges(false);
            }}
          >
            Cancel
          </Button>
        </motion.div>
      )}

      {/* General Settings */}
      <motion.div variants={itemVariants}>
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <User className="h-5 w-5" />
              General Settings
            </CardTitle>
            <CardDescription>
              Basic preferences and default values
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="space-y-2">
                <Label htmlFor="defaultCalorieGoal">Default Daily Calorie Goal</Label>
                <Input
                  id="defaultCalorieGoal"
                  type="number"
                  value={settings.defaultCalorieGoal}
                  onChange={(e) => handleSettingChange('defaultCalorieGoal', parseInt(e.target.value) || 2000)}
                  min="1000"
                  max="5000"
                  step="50"
                />
              </div>
              
              <div className="space-y-2">
                <Label htmlFor="units">Measurement Units</Label>
                <Select
                  value={settings.units}
                  onValueChange={(value) => handleSettingChange('units', value)}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="metric">Metric (kg, cm)</SelectItem>
                    <SelectItem value="imperial">Imperial (lbs, ft)</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            <Separator />

            <div className="space-y-2">
              <Label>Theme Preference</Label>
              <div className="flex gap-2">
                <Button
                  variant={theme === 'light' ? 'default' : 'outline'}
                  size="sm"
                  onClick={() => setTheme('light')}
                  className="flex items-center gap-2"
                >
                  <Sun className="h-4 w-4" />
                  Light
                </Button>
                <Button
                  variant={theme === 'dark' ? 'default' : 'outline'}
                  size="sm"
                  onClick={() => setTheme('dark')}
                  className="flex items-center gap-2"
                >
                  <Moon className="h-4 w-4" />
                  Dark
                </Button>
                <Button
                  variant={theme === 'system' ? 'default' : 'outline'}
                  size="sm"
                  onClick={() => setTheme('system')}
                  className="flex items-center gap-2"
                >
                  <Monitor className="h-4 w-4" />
                  System
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>
      </motion.div>

      {/* Notification Settings */}
      <motion.div variants={itemVariants}>
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Bell className="h-5 w-5" />
              Notifications
            </CardTitle>
            <CardDescription>
              Configure meal reminders and alerts
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            <div className="flex items-center justify-between">
              <div className="space-y-0.5">
                <Label>Enable Notifications</Label>
                <p className="text-sm text-muted-foreground">
                  Receive meal reminders and progress updates
                </p>
              </div>
              <Switch
                checked={settings.notifications.enabled}
                onCheckedChange={(checked: boolean) => handleNotificationChange('enabled', checked)}
              />
            </div>

            {settings.notifications.enabled && (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                className="space-y-4"
              >
                <Separator />
                
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="breakfast">Breakfast Reminder</Label>
                    <Input
                      id="breakfast"
                      type="time"
                      value={settings.notifications.breakfast}
                      onChange={(e) => handleNotificationChange('breakfast', e.target.value)}
                    />
                  </div>
                  
                  <div className="space-y-2">
                    <Label htmlFor="lunch">Lunch Reminder</Label>
                    <Input
                      id="lunch"
                      type="time"
                      value={settings.notifications.lunch}
                      onChange={(e) => handleNotificationChange('lunch', e.target.value)}
                    />
                  </div>
                  
                  <div className="space-y-2">
                    <Label htmlFor="dinner">Dinner Reminder</Label>
                    <Input
                      id="dinner"
                      type="time"
                      value={settings.notifications.dinner}
                      onChange={(e) => handleNotificationChange('dinner', e.target.value)}
                    />
                  </div>
                </div>
              </motion.div>
            )}
          </CardContent>
        </Card>
      </motion.div>

      {/* AI Settings */}
      <motion.div variants={itemVariants}>
        <Card>
          <CardHeader>
            <CardTitle>AI Analysis Settings</CardTitle>
            <CardDescription>
              Configure AI-powered food recognition and analysis
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            <div className="flex items-center justify-between">
              <div className="space-y-0.5">
                <Label>Enable AI Analysis</Label>
                <p className="text-sm text-muted-foreground">
                  Use AI to analyze food photos and estimate nutrition
                </p>
              </div>
              <Switch
                    checked={settings.aiSettings.enabled}
                    onCheckedChange={(checked: boolean) => handleAISettingChange('enabled', checked)}
                  />
            </div>

            {settings.aiSettings.enabled && (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                className="space-y-4"
              >
                <Separator />
                
                <div className="flex items-center justify-between">
                  <div className="space-y-0.5">
                    <Label>Auto-Analyze Photos</Label>
                    <p className="text-sm text-muted-foreground">
                      Automatically analyze photos when captured
                    </p>
                  </div>
                  <Switch
                    checked={settings.aiSettings.autoAnalyze}
                    onCheckedChange={(checked: boolean) => handleAISettingChange('autoAnalyze', checked)}
                  />
                </div>
                
                <div className="space-y-2">
                  <Label htmlFor="confidenceThreshold">Confidence Threshold</Label>
                  <div className="flex items-center gap-4">
                    <Input
                      id="confidenceThreshold"
                      type="range"
                      min="0.1"
                      max="1"
                      step="0.1"
                      value={settings.aiSettings.confidenceThreshold}
                      onChange={(e) => handleAISettingChange('confidenceThreshold', parseFloat(e.target.value))}
                      className="flex-1"
                    />
                    <span className="text-sm font-medium w-12">
                      {Math.round(settings.aiSettings.confidenceThreshold * 100)}%
                    </span>
                  </div>
                  <p className="text-xs text-muted-foreground">
                    Minimum confidence level required for AI suggestions
                  </p>
                </div>
              </motion.div>
            )}
          </CardContent>
        </Card>
      </motion.div>

      {/* Data Management */}
      <motion.div variants={itemVariants}>
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Database className="h-5 w-5" />
              Data Management
            </CardTitle>
            <CardDescription>
              Export, import, or reset your data
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex flex-wrap gap-2">
              <Button
                variant="outline"
                onClick={exportData}
                className="flex items-center gap-2"
              >
                <Download className="h-4 w-4" />
                Export Data
              </Button>
              
              <Button
                variant="outline"
                onClick={resetSettings}
                className="flex items-center gap-2"
              >
                Reset Settings
              </Button>
            </div>
            
            <Separator />
            
            <div className="space-y-2">
              <div className="flex items-center gap-2 text-destructive">
                <AlertTriangle className="h-4 w-4" />
                <span className="font-medium">Danger Zone</span>
              </div>
              
              {!showDeleteConfirm ? (
                <Button
                  variant="destructive"
                  onClick={() => setShowDeleteConfirm(true)}
                  className="flex items-center gap-2"
                >
                  <Trash2 className="h-4 w-4" />
                  Clear All Data
                </Button>
              ) : (
                <div className="space-y-2">
                  <p className="text-sm text-muted-foreground">
                    This will permanently delete all your data. This action cannot be undone.
                  </p>
                  <div className="flex gap-2">
                    <Button
                      variant="destructive"
                      onClick={clearAllData}
                      className="flex items-center gap-2"
                    >
                      <Trash2 className="h-4 w-4" />
                      Yes, Delete Everything
                    </Button>
                    <Button
                      variant="outline"
                      onClick={() => setShowDeleteConfirm(false)}
                    >
                      Cancel
                    </Button>
                  </div>
                </div>
              )}
            </div>
          </CardContent>
        </Card>
      </motion.div>
    </motion.div>
  );
}