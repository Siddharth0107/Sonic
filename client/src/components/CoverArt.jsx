import React, { useEffect, useState } from 'react';
import { Music, Film, ListMusic } from 'lucide-react';
import { mediaUrl } from '../api/client';
import { getTrackGradient } from '../utils/format';

export default function CoverArt({
  src,
  id = '',
  title = '',
  type = 'audio', // 'audio' | 'video' | 'playlist'
  className = 'w-full h-full',
  iconSize = 20,
}) {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [src]);

  if (src && !failed) {
    return (
      <img
        src={mediaUrl(src)}
        alt={title || ''}
        onError={() => setFailed(true)}
        className={`${className} object-cover`}
      />
    );
  }

  const Icon = type === 'video' ? Film : type === 'playlist' ? ListMusic : Music;

  return (
    <div
      className={`${className} bg-gradient-to-br ${getTrackGradient(
        id || title
      )} flex items-center justify-center text-white/90 select-none`}
    >
      <Icon size={iconSize} strokeWidth={2} />
    </div>
  );
}

