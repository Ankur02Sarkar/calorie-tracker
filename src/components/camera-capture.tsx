"use client";

import React, { useState, useRef, useCallback } from 'react';
import { Camera, Upload, X, RotateCcw, Check, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { aiUtils } from '@/lib/ai';
import { motion, AnimatePresence } from 'framer-motion';
import { analyzeFoodImage } from '@/lib/ai';
import type { AIAnalysisResult } from '@/lib/types';

interface CameraCaptureProps {
  onImageCapture: (file: File, imageUrl: string) => void;
  onAnalysisComplete?: (result: AIAnalysisResult) => void;
  onCancel: () => void;
  isAnalyzing?: boolean;
}

type CaptureMode = 'camera' | 'upload' | 'preview';

export function CameraCapture({
  onImageCapture,
  onAnalysisComplete,
  onCancel,
  isAnalyzing = false,
}: CameraCaptureProps) {
  const [mode, setMode] = useState<CaptureMode>('camera');
  const [stream, setStream] = useState<MediaStream | null>(null);
  const [capturedImage, setCapturedImage] = useState<string | null>(null);
  const [capturedFile, setCapturedFile] = useState<File | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Initialize camera
  const initializeCamera = useCallback(async () => {
    try {
      setIsLoading(true);
      setError(null);
      
      const mediaStream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: 'environment', // Use back camera on mobile
          width: { ideal: 1280 },
          height: { ideal: 720 },
        },
      });
      
      setStream(mediaStream);
      
      if (videoRef.current) {
        videoRef.current.srcObject = mediaStream;
      }
    } catch (err: any) {
      console.error('Camera initialization error:', err);
      setError(
        err.name === 'NotAllowedError'
          ? 'Camera permission denied. Please allow camera access and try again.'
          : 'Failed to access camera. Please try uploading an image instead.'
      );
    } finally {
      setIsLoading(false);
    }
  }, []);

  // Cleanup camera stream
  const cleanupCamera = useCallback(() => {
    if (stream) {
      stream.getTracks().forEach(track => track.stop());
      setStream(null);
    }
  }, [stream]);

  // Initialize camera on mount
  React.useEffect(() => {
    if (mode === 'camera') {
      initializeCamera();
    } else {
      cleanupCamera();
    }
    
    return cleanupCamera;
  }, [mode]); // Remove function dependencies to prevent infinite re-renders

  // Capture photo from camera
  const capturePhoto = useCallback(() => {
    if (!videoRef.current || !canvasRef.current) return;
    
    const video = videoRef.current;
    const canvas = canvasRef.current;
    const context = canvas.getContext('2d');
    
    if (!context) return;
    
    // Set canvas dimensions to match video
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    
    // Draw video frame to canvas
    context.drawImage(video, 0, 0, canvas.width, canvas.height);
    
    // Convert canvas to blob
    canvas.toBlob((blob) => {
      if (!blob) return;
      
      const file = new File([blob], `food-photo-${Date.now()}.jpg`, {
        type: 'image/jpeg',
      });
      
      const imageUrl = URL.createObjectURL(blob);
      
      setCapturedFile(file);
      setCapturedImage(imageUrl);
      setMode('preview');
      cleanupCamera();
    }, 'image/jpeg', 0.9);
  }, [cleanupCamera]);

  // Handle file upload
  const handleFileUpload = useCallback((event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    
    const validation = aiUtils.validateImageFile(file);
    if (!validation.valid) {
      setError(validation.error || 'Invalid file');
      return;
    }
    
    const imageUrl = URL.createObjectURL(file);
    setCapturedFile(file);
    setCapturedImage(imageUrl);
    setMode('preview');
    setError(null);
  }, []);

  // Confirm captured image
  const confirmImage = useCallback(async () => {
    if (capturedFile && capturedImage) {
      onImageCapture(capturedFile, capturedImage);
      
      // Analyze the image with AI if callback is provided
      if (onAnalysisComplete) {
        setIsLoading(true);
        try {
          const analysisResult = await analyzeFoodImage(capturedFile);
          if (analysisResult) {
            onAnalysisComplete(analysisResult);
          }
        } catch (error) {
          console.error('AI analysis failed:', error);
          setError('Failed to analyze image. Please try again.');
        } finally {
          setIsLoading(false);
        }
      }
    }
  }, [capturedFile, capturedImage, onImageCapture, onAnalysisComplete]);

  // Retake photo
  const retakePhoto = useCallback(() => {
    if (capturedImage) {
      URL.revokeObjectURL(capturedImage);
    }
    setCapturedImage(null);
    setCapturedFile(null);
    setMode('camera');
    setError(null);
  }, [capturedImage]);

  // Switch to upload mode
  const switchToUpload = useCallback(() => {
    cleanupCamera();
    setMode('upload');
    setError(null);
  }, [cleanupCamera]);

  // Switch to camera mode
  const switchToCamera = useCallback(() => {
    setMode('camera');
    setError(null);
  }, []);

  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.95 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: 0.95 }}
      className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
    >
      <Card className="w-full max-w-md mx-auto bg-background/95 backdrop-blur">
        <CardContent className="p-6">
          {/* Header */}
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-lg font-semibold">Capture Food Photo</h3>
            <Button
              variant="ghost"
              size="sm"
              onClick={onCancel}
              disabled={isAnalyzing}
            >
              <X className="h-4 w-4" />
            </Button>
          </div>

          {/* Mode Selector */}
          {mode !== 'preview' && (
            <div className="flex gap-2 mb-4">
              <Button
                variant={mode === 'camera' ? 'default' : 'outline'}
                size="sm"
                onClick={switchToCamera}
                disabled={isLoading || isAnalyzing}
                className="flex-1"
              >
                <Camera className="h-4 w-4 mr-2" />
                Camera
              </Button>
              <Button
                variant={mode === 'upload' ? 'default' : 'outline'}
                size="sm"
                onClick={switchToUpload}
                disabled={isLoading || isAnalyzing}
                className="flex-1"
              >
                <Upload className="h-4 w-4 mr-2" />
                Upload
              </Button>
            </div>
          )}

          {/* Error Display */}
          <AnimatePresence>
            {error && (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                exit={{ opacity: 0, height: 0 }}
                className="mb-4"
              >
                <div className="bg-destructive/10 border border-destructive/20 rounded-lg p-3">
                  <p className="text-sm text-destructive">{error}</p>
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Camera Mode */}
          {mode === 'camera' && (
            <div className="space-y-4">
              <div className="relative aspect-[4/3] bg-muted rounded-lg overflow-hidden">
                {isLoading ? (
                  <div className="absolute inset-0 flex items-center justify-center">
                    <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
                  </div>
                ) : (
                  <video
                    ref={videoRef}
                    autoPlay
                    playsInline
                    muted
                    className="w-full h-full object-cover"
                  />
                )}
                
                {/* Camera overlay */}
                <div className="absolute inset-0 pointer-events-none">
                  <div className="absolute inset-4 border-2 border-white/50 rounded-lg"></div>
                  <div className="absolute top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-1/2">
                    <div className="w-2 h-2 bg-white/70 rounded-full"></div>
                  </div>
                </div>
              </div>
              
              <div className="flex justify-center">
                <Button
                  onClick={capturePhoto}
                  disabled={isLoading || !stream || isAnalyzing}
                  size="lg"
                  className="rounded-full w-16 h-16 p-0"
                >
                  <Camera className="h-6 w-6" />
                </Button>
              </div>
              
              <p className="text-sm text-muted-foreground text-center">
                Position the food in the frame and tap to capture
              </p>
            </div>
          )}

          {/* Upload Mode */}
          {mode === 'upload' && (
            <div className="space-y-4">
              <div
                className="relative aspect-[4/3] bg-muted rounded-lg border-2 border-dashed border-muted-foreground/25 flex items-center justify-center cursor-pointer hover:bg-muted/50 transition-colors"
                onClick={() => fileInputRef.current?.click()}
              >
                <div className="text-center">
                  <Upload className="h-12 w-12 mx-auto mb-2 text-muted-foreground" />
                  <p className="text-sm font-medium">Upload Food Photo</p>
                  <p className="text-xs text-muted-foreground mt-1">
                    JPEG, PNG, or WebP (max 10MB)
                  </p>
                </div>
              </div>
              
              <input
                ref={fileInputRef}
                type="file"
                accept="image/jpeg,image/jpg,image/png,image/webp"
                onChange={handleFileUpload}
                className="hidden"
                disabled={isAnalyzing}
              />
            </div>
          )}

          {/* Preview Mode */}
          {mode === 'preview' && capturedImage && (
            <div className="space-y-4">
              <div className="relative aspect-[4/3] bg-muted rounded-lg overflow-hidden">
                <img
                  src={capturedImage}
                  alt="Captured food"
                  className="w-full h-full object-cover"
                />
                
                {isAnalyzing && (
                  <div className="absolute inset-0 bg-black/50 flex items-center justify-center">
                    <div className="text-center text-white">
                      <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-white mx-auto mb-2"></div>
                      <p className="text-sm">Analyzing food...</p>
                    </div>
                  </div>
                )}
              </div>
              
              <div className="flex gap-2">
                <Button
                  variant="outline"
                  onClick={retakePhoto}
                  disabled={isAnalyzing}
                  className="flex-1"
                >
                  <RotateCcw className="h-4 w-4 mr-2" />
                  Retake
                </Button>
                <Button
                  onClick={confirmImage}
                  disabled={isAnalyzing}
                  className="flex-1"
                >
                  <Check className="h-4 w-4 mr-2" />
                  {isAnalyzing ? 'Analyzing...' : 'Analyze'}
                </Button>
              </div>
              
              <div className="text-center">
                <Badge variant="secondary" className="text-xs">
                  AI will analyze this image for nutritional information
                </Badge>
              </div>
            </div>
          )}

          {/* Hidden canvas for photo capture */}
          <canvas ref={canvasRef} className="hidden" />
        </CardContent>
      </Card>
    </motion.div>
  );
}

export default CameraCapture;