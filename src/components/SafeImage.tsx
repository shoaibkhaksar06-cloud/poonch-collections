import { useState } from 'react';
import { Sparkles } from 'lucide-react';
import { isSafeImageUrl } from '../data/seedCatalog';

interface SafeImageProps {
  src?: string | null;
  alt: string;
  className?: string;
  priority?: boolean;
}

export function SafeImage({ src, alt, className = '', priority = false }: SafeImageProps) {
  const [failed, setFailed] = useState(false);
  const valid = isSafeImageUrl(src) && !failed;

  if (!valid) {
    return (
      <div
        className={`flex flex-col items-center justify-center bg-gradient-to-br from-[#F3EDE2] via-[#FAF7F2] to-[#EBE1CE] text-[#78716C] p-6 text-center select-none ${className}`}
        role="img"
        aria-label={alt}
      >
        <Sparkles className="w-6 h-6 text-[#C5A059] mb-2" strokeWidth={1.5} />
        <span className="font-serif text-sm tracking-wide text-[#0E0E0E]">
          POONCH COLLECTIONS
        </span>
        <span className="text-xs text-[#78716C] mt-1 line-clamp-1 max-w-[180px]">{alt}</span>
      </div>
    );
  }

  return (
    <img
      src={src!}
      alt={alt}
      referrerPolicy="no-referrer"
      loading={priority ? 'eager' : 'lazy'}
      onError={() => setFailed(true)}
      className={className}
    />
  );
}
