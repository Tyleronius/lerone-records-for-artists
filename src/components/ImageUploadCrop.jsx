import React, { useState, useRef } from "react";
import { base44 } from "@/api/base44Client";
import { Upload, Loader2, X, Check, ZoomIn, ZoomOut, RotateCw, Lock, Unlock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Slider } from "@/components/ui/slider";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { cn } from "@/lib/utils";

export default function ImageUploadCrop({ currentImage, onImageUploaded, className }) {
  const [isOpen, setIsOpen] = useState(false);
  const [selectedFile, setSelectedFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState(null);
  const [isUploading, setIsUploading] = useState(false);
  const [zoom, setZoom] = useState(1);
  const [position, setPosition] = useState({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);
  const [dragStart, setDragStart] = useState({ x: 0, y: 0 });
  const [imageSize, setImageSize] = useState({ width: 0, height: 0 });
  const [rotation, setRotation] = useState(0);
  const [brightness, setBrightness] = useState(100);
  const [contrast, setContrast] = useState(100);
  const [saturation, setSaturation] = useState(100);
  const [aspectRatioLock, setAspectRatioLock] = useState(true);
  const fileInputRef = useRef(null);
  const containerRef = useRef(null);

  const handleFileSelect = (e) => {
    const file = e.target.files?.[0];
    if (file && file.type.startsWith("image/")) {
      setSelectedFile(file);
      const reader = new FileReader();
      reader.onload = (e) => {
        const img = new Image();
        img.onload = () => {
          setImageSize({ width: img.width, height: img.height });
          setPreviewUrl(e.target.result);
          setIsOpen(true);
          
          // Calculate initial zoom to ensure the image covers the circular mask
          const maskRadius = 180;
          const maskDiameter = maskRadius * 2;
          
          const scaleX = maskDiameter / img.width;
          const scaleY = maskDiameter / img.height;
          const initialScale = Math.max(scaleX, scaleY);
          
          setZoom(initialScale);
          setPosition({ x: 0, y: 0 });
          setRotation(0);
          setBrightness(100);
          setContrast(100);
          setSaturation(100);
          setAspectRatioLock(true);
        };
        img.src = e.target.result;
      };
      reader.readAsDataURL(file);
    }
  };

  const handleMouseDown = (e) => {
    if (e.target.tagName === 'IMG') {
      setIsDragging(true);
      setDragStart({ x: e.clientX - position.x, y: e.clientY - position.y });
      e.preventDefault();
    }
  };

  const handleMouseMove = (e) => {
    if (isDragging) {
      setPosition({
        x: e.clientX - dragStart.x,
        y: e.clientY - dragStart.y
      });
    }
  };

  const handleMouseUp = () => {
    setIsDragging(false);
  };

  const handleWheel = (e) => {
    e.preventDefault();
    const delta = e.deltaY * -0.001;
    
    if (aspectRatioLock) {
      // When aspect ratio is locked, maintain uniform scaling
      const newZoom = Math.min(Math.max(0.1, zoom + delta), 5);
      setZoom(newZoom);
    } else {
      const newZoom = Math.min(Math.max(0.1, zoom + delta), 5);
      setZoom(newZoom);
    }
  };

  const handleRotate = () => {
    setRotation((prev) => (prev + 90) % 360);
  };

  const applyFiltersToCanvas = (ctx, width, height) => {
    if (brightness === 100 && contrast === 100 && saturation === 100) return;

    const imageData = ctx.getImageData(0, 0, width, height);
    const data = imageData.data;

    const brightnessMultiplier = brightness / 100;
    const contrastFactor = (contrast / 100) * 2;
    const saturationMultiplier = saturation / 100;

    for (let i = 0; i < data.length; i += 4) {
      let r = data[i];
      let g = data[i + 1];
      let b = data[i + 2];

      // Apply brightness
      r *= brightnessMultiplier;
      g *= brightnessMultiplier;
      b *= brightnessMultiplier;

      // Apply contrast
      r = ((r / 255 - 0.5) * contrastFactor + 0.5) * 255;
      g = ((g / 255 - 0.5) * contrastFactor + 0.5) * 255;
      b = ((b / 255 - 0.5) * contrastFactor + 0.5) * 255;

      // Apply saturation
      const gray = 0.2989 * r + 0.587 * g + 0.114 * b;
      r = gray + (r - gray) * saturationMultiplier;
      g = gray + (g - gray) * saturationMultiplier;
      b = gray + (b - gray) * saturationMultiplier;

      data[i] = Math.max(0, Math.min(255, r));
      data[i + 1] = Math.max(0, Math.min(255, g));
      data[i + 2] = Math.max(0, Math.min(255, b));
    }

    ctx.putImageData(imageData, 0, 0);
  };

  const cropAndUpload = async () => {
    if (!selectedFile || !previewUrl) return;

    setIsUploading(true);
    try {
      const img = new Image();
      img.src = previewUrl;
      await new Promise((resolve) => { img.onload = resolve; });

      const canvas = document.createElement("canvas");
      const size = 400;
      const maskRadius = 180;
      canvas.width = size;
      canvas.height = size;
      const ctx = canvas.getContext("2d");

      // Fill white background
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, size, size);

      // Save state and create circular clipping path
      ctx.save();
      ctx.beginPath();
      ctx.arc(size / 2, size / 2, maskRadius, 0, Math.PI * 2, true);
      ctx.closePath();
      ctx.clip();

      // Move to center for transformations
      ctx.translate(size / 2, size / 2);
      
      // Apply rotation
      ctx.rotate((rotation * Math.PI) / 180);
      
      // Apply position offset (in rotated coordinate space)
      ctx.translate(position.x, position.y);

      // Calculate scaled dimensions
      const scaledWidth = img.width * zoom;
      const scaledHeight = img.height * zoom;
      
      // Draw centered at origin (which is now at the transformed position)
      ctx.drawImage(img, -scaledWidth / 2, -scaledHeight / 2, scaledWidth, scaledHeight);
      
      ctx.restore();

      // Apply filters after drawing
      applyFiltersToCanvas(ctx, size, size);

      canvas.toBlob(async (blob) => {
        const file = new File([blob], "profile.jpg", { type: "image/jpeg" });
        const { file_url } = await base44.integrations.Core.UploadFile({ file });
        onImageUploaded(file_url);
        setIsOpen(false);
        setSelectedFile(null);
        setPreviewUrl(null);
        setIsUploading(false);
      }, "image/jpeg", 0.95);
    } catch (error) {
      console.error("Error uploading image:", error);
      setIsUploading(false);
    }
  };

  return (
    <>
      <div className={cn("relative group cursor-pointer", className)}>
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          onChange={handleFileSelect}
          className="hidden"
        />
        <div
          onClick={() => fileInputRef.current?.click()}
          className="relative w-full h-full rounded-full overflow-hidden bg-zinc-800 border-2 border-zinc-700 hover:border-amber-500 transition-all"
        >
          {currentImage ? (
            <img
              src={currentImage}
              alt="Profile"
              className="w-full h-full object-cover"
            />
          ) : (
            <div className="w-full h-full flex items-center justify-center">
              <Upload className="h-8 w-8 text-zinc-600" />
            </div>
          )}
          <div className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
            <Upload className="h-6 w-6 text-white" />
          </div>
        </div>
      </div>

      <Dialog open={isOpen} onOpenChange={setIsOpen}>
        <DialogContent className="bg-zinc-900 border-zinc-800 text-white max-w-2xl">
          <DialogHeader>
            <DialogTitle>Adjust Profile Picture</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div 
              ref={containerRef}
              className="relative bg-zinc-950 rounded-lg overflow-hidden"
              style={{ width: "400px", height: "400px", margin: "0 auto" }}
              onMouseDown={handleMouseDown}
              onMouseMove={handleMouseMove}
              onMouseUp={handleMouseUp}
              onMouseLeave={handleMouseUp}
              onWheel={handleWheel}
            >
              {previewUrl && (
                <img
                  src={previewUrl}
                  alt="Preview"
                  style={{
                    transform: `translate(-50%, -50%) translate(${position.x}px, ${position.y}px) scale(${zoom}) rotate(${rotation}deg)`,
                    position: 'absolute',
                    top: '50%',
                    left: '50%',
                    cursor: isDragging ? 'grabbing' : 'grab',
                    userSelect: 'none',
                    pointerEvents: 'auto',
                    filter: `brightness(${brightness}%) contrast(${contrast}%) saturate(${saturation}%)`
                  }}
                  className="select-none"
                  draggable={false}
                />
              )}
              {/* Circular overlay to show crop area */}
              <div className="absolute inset-0 pointer-events-none">
                <svg width="400" height="400" className="absolute inset-0">
                  <defs>
                    <mask id="circleMask">
                      <rect width="400" height="400" fill="white" />
                      <circle cx="200" cy="200" r="180" fill="black" />
                    </mask>
                  </defs>
                  <rect width="400" height="400" fill="black" opacity="0.6" mask="url(#circleMask)" />
                  <circle cx="200" cy="200" r="180" fill="none" stroke="white" strokeWidth="2" strokeDasharray="5,5" opacity="0.8" />
                </svg>
              </div>
            </div>
            
            <Tabs defaultValue="transform" className="w-full max-w-2xl mx-auto">
              <TabsList className="grid w-full grid-cols-2 bg-zinc-800">
                <TabsTrigger value="transform" className="data-[state=active]:bg-amber-500 data-[state=active]:text-black">
                  Transform
                </TabsTrigger>
                <TabsTrigger value="filters" className="data-[state=active]:bg-amber-500 data-[state=active]:text-black">
                  Filters
                </TabsTrigger>
              </TabsList>

              <TabsContent value="transform" className="space-y-4 mt-4">
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <Label className="text-zinc-400 text-sm">Zoom</Label>
                    <span className="text-xs text-zinc-500">{Math.round(zoom * 100)}%</span>
                  </div>
                  <div className="flex items-center gap-3">
                    <ZoomOut className="h-4 w-4 text-zinc-400" />
                    <Slider
                      value={[zoom]}
                      onValueChange={(v) => setZoom(v[0])}
                      min={0.1}
                      max={5}
                      step={0.05}
                      className="flex-1"
                    />
                    <ZoomIn className="h-4 w-4 text-zinc-400" />
                  </div>
                </div>

                <div className="flex items-center justify-between pt-2">
                  <div className="flex items-center gap-2">
                    <Label className="text-zinc-400 text-sm">Rotation</Label>
                    <span className="text-xs text-zinc-500">{rotation}°</span>
                  </div>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={handleRotate}
                    className="border-zinc-700 text-zinc-300 hover:text-white hover:bg-zinc-800"
                  >
                    <RotateCw className="h-4 w-4 mr-2" />
                    Rotate 90°
                  </Button>
                </div>

                <div className="flex items-center justify-between pt-2 border-t border-zinc-800">
                  <Label className="text-zinc-400 text-sm">Aspect Ratio Lock</Label>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setAspectRatioLock(!aspectRatioLock)}
                    className={cn(
                      "border-zinc-700 hover:bg-zinc-800",
                      aspectRatioLock ? "text-amber-500" : "text-zinc-500"
                    )}
                  >
                    {aspectRatioLock ? (
                      <>
                        <Lock className="h-4 w-4 mr-2" />
                        Locked
                      </>
                    ) : (
                      <>
                        <Unlock className="h-4 w-4 mr-2" />
                        Unlocked
                      </>
                    )}
                  </Button>
                </div>

                <p className="text-xs text-zinc-500 text-center pt-2">
                  Drag to reposition • Scroll to zoom • Aspect ratio {aspectRatioLock ? 'locked' : 'unlocked'}
                </p>
              </TabsContent>

              <TabsContent value="filters" className="space-y-4 mt-4">
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <Label className="text-zinc-400 text-sm">Brightness</Label>
                    <span className="text-xs text-zinc-500">{brightness}%</span>
                  </div>
                  <Slider
                    value={[brightness]}
                    onValueChange={(v) => setBrightness(v[0])}
                    min={0}
                    max={200}
                    step={1}
                    className="flex-1"
                  />
                </div>

                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <Label className="text-zinc-400 text-sm">Contrast</Label>
                    <span className="text-xs text-zinc-500">{contrast}%</span>
                  </div>
                  <Slider
                    value={[contrast]}
                    onValueChange={(v) => setContrast(v[0])}
                    min={0}
                    max={200}
                    step={1}
                    className="flex-1"
                  />
                </div>

                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <Label className="text-zinc-400 text-sm">Saturation</Label>
                    <span className="text-xs text-zinc-500">{saturation}%</span>
                  </div>
                  <Slider
                    value={[saturation]}
                    onValueChange={(v) => setSaturation(v[0])}
                    min={0}
                    max={200}
                    step={1}
                    className="flex-1"
                  />
                </div>

                <div className="flex justify-center pt-2">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      setBrightness(100);
                      setContrast(100);
                      setSaturation(100);
                    }}
                    className="border-zinc-700 text-zinc-400 hover:text-white hover:bg-zinc-800"
                  >
                    Reset Filters
                  </Button>
                </div>
              </TabsContent>
            </Tabs>
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => {
                setIsOpen(false);
                setSelectedFile(null);
                setPreviewUrl(null);
                setRotation(0);
                setBrightness(100);
                setContrast(100);
                setSaturation(100);
              }}
              disabled={isUploading}
              className="border-zinc-700 text-zinc-400 hover:text-white"
            >
              Cancel
            </Button>
            <Button
              onClick={cropAndUpload}
              disabled={isUploading}
              className="bg-amber-500 hover:bg-amber-600 text-black"
            >
              {isUploading ? (
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
              ) : (
                <Check className="h-4 w-4 mr-2" />
              )}
              Save Profile Picture
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}