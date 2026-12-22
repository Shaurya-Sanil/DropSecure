import React, { useRef, useState } from 'react';
import { Camera, ImagePlus, RotateCcw, Check } from 'lucide-react';

interface CameraCaptureProps {
  onPhotoSelected: (file: File) => void;
  selectedFile: File | null;
}

export const CameraCapture: React.FC<CameraCaptureProps> = ({ onPhotoSelected, selectedFile }) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      onPhotoSelected(file);
      setPreviewUrl(URL.createObjectURL(file));
    }
  };

  const handleRetake = () => {
    setPreviewUrl(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
      fileInputRef.current.click();
    }
  };

  // Laptop demos have no rear camera: draw a sample parcel photo instead
  const handleUseSamplePhoto = async () => {
    const canvas = document.createElement('canvas');
    canvas.width = 640;
    canvas.height = 480;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.fillStyle = '#2a2f2c';
    ctx.fillRect(0, 0, 640, 480);
    ctx.fillStyle = '#b07a3e';
    ctx.fillRect(140, 120, 360, 260);
    ctx.fillStyle = '#9c6a33';
    ctx.fillRect(140, 120, 360, 26);
    ctx.fillStyle = '#f4f1ea';
    ctx.fillRect(200, 180, 240, 140);
    ctx.fillStyle = '#141414';
    for (let i = 220; i < 420; i += 8) ctx.fillRect(i, 200, Math.random() > 0.4 ? 4 : 2, 50);
    ctx.font = 'bold 15px monospace';
    ctx.fillText('SAMPLE PARCEL PHOTO', 222, 282);
    ctx.font = '12px sans-serif';
    ctx.fillText('DropSecure demo capture', 222, 304);
    canvas.toBlob((blob) => {
      if (blob) {
        const sampleFile = new File([blob], `demo-parcel-${Date.now()}.jpg`, { type: 'image/jpeg' });
        onPhotoSelected(sampleFile);
        setPreviewUrl(URL.createObjectURL(sampleFile));
      }
    }, 'image/jpeg');
  };

  return (
    <div className="w-full">
      <input
        type="file"
        ref={fileInputRef}
        accept="image/*"
        capture="environment"
        onChange={handleFileChange}
        className="hidden"
      />

      {!selectedFile || !previewUrl ? (
        <div className="grid sm:grid-cols-[minmax(0,1fr)_auto] gap-2">
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="press h-24 rounded-md border border-dashed border-border-strong bg-canvas-base hover:bg-canvas-raised hover:border-fg-subtle flex items-center justify-center gap-3 text-fg"
          >
            <Camera className="h-6 w-6 text-accent" strokeWidth={1.75} aria-hidden="true" />
            <span className="text-left">
              <span className="block text-base font-semibold">Take photo</span>
              <span className="block text-xs text-fg-subtle">Label side up, whole parcel in frame</span>
            </span>
          </button>
          <button
            type="button"
            onClick={handleUseSamplePhoto}
            className="press h-11 sm:h-24 px-4 rounded-md border border-border-muted bg-canvas-base hover:bg-canvas-raised text-sm text-fg-muted hover:text-fg inline-flex items-center justify-center gap-2"
          >
            <ImagePlus className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
            Use sample photo
          </button>
        </div>
      ) : (
        <div className="flex items-center gap-4 rounded-md border border-border-muted bg-canvas-base p-2.5">
          <img src={previewUrl} alt="Parcel photo to be attached" className="h-16 w-20 sm:h-20 sm:w-28 shrink-0 rounded object-cover" />
          <div className="min-w-0 flex-1">
            <p className="flex items-center gap-1.5 text-sm font-medium text-status-success">
              <Check className="h-4 w-4" strokeWidth={2.25} aria-hidden="true" />
              Photo attached
            </p>
            <p className="text-xs text-fg-subtle mt-0.5 tabular-nums">{(selectedFile.size / 1024).toFixed(0)} KB<span className="hidden sm:inline"> · uploads on confirm</span></p>
          </div>
          <button
            type="button"
            onClick={handleRetake}
            className="press h-10 px-3 shrink-0 rounded text-sm text-fg-muted hover:text-fg hover:bg-canvas-raised inline-flex items-center gap-1.5"
          >
            <RotateCcw className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
            Retake
          </button>
        </div>
      )}
    </div>
  );
};
