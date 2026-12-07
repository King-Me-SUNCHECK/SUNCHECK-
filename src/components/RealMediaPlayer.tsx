import React, { useState } from 'react';
import { Film, ImageOff, Maximize2 } from 'lucide-react';

interface RealMediaPlayerProps {
  mode: 'video' | 'clip';
  mediaUrl: string;
  mediaType: 'none' | 'image' | 'video';
  title?: string;
  autoPlay?: boolean;
  onExpandTheater?: () => void;
}

export const RealMediaPlayer: React.FC<RealMediaPlayerProps> = ({
  mode,
  mediaUrl,
  mediaType,
  title = 'Media',
  autoPlay = false,
  onExpandTheater,
}) => {
  const [mediaError, setMediaError] = useState(false);

  if (!mediaUrl || mediaType === 'none') {
    return null;
  }

  const aspectClass = mode === 'clip' ? 'aspect-[9/16]' : 'aspect-video';

  return (
    <div
      className={`relative w-full ${aspectClass} rounded-2xl overflow-hidden bg-black border border-slate-200/50 dark:border-slate-800`}
    >
      {mediaError ? (
        <div className="w-full h-full flex flex-col items-center justify-center p-6 text-center text-slate-400 bg-slate-950">
          <ImageOff className="w-8 h-8 mb-2 opacity-70" />
          <p className="text-xs">Unable to load media file</p>
        </div>
      ) : mediaType === 'video' ? (
        <video
          src={mediaUrl}
          controls
          playsInline
          autoPlay={autoPlay}
          loop={mode === 'clip'}
          preload="metadata"
          onError={() => setMediaError(true)}
          className="w-full h-full object-contain bg-black"
        />
      ) : (
        <img
          src={mediaUrl}
          alt={title}
          referrerPolicy="no-referrer"
          onError={() => setMediaError(true)}
          className="w-full h-full object-cover"
        />
      )}

      {onExpandTheater && mode === 'video' && (
        <button
          type="button"
          onClick={onExpandTheater}
          aria-label="Open theater view"
          className="absolute top-3 right-3 min-h-[36px] px-2.5 rounded-lg bg-black/65 hover:bg-[var(--suncheck-accent)] text-white text-xs font-medium flex items-center gap-1.5 backdrop-blur-sm transition-colors"
        >
          <Maximize2 className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">Theater</span>
        </button>
      )}

      {mediaType === 'image' && mode === 'clip' && (
        <span className="absolute top-3 left-3 bg-black/60 text-white text-[11px] font-medium px-2 py-0.5 rounded-md flex items-center gap-1 backdrop-blur-sm">
          <Film className="w-3 h-3" />
          Clip
        </span>
      )}
    </div>
  );
};
