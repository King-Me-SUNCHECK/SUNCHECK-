import React from 'react';
import {
  BookOpen,
  Clock,
  Gamepad2,
  Link,
  MessageCircle,
  Music,
  Palette,
  Sliders,
  Sparkles,
  Star,
  Trophy,
  Zap,
} from 'lucide-react';
import { FeatureIconName } from '../types/social';

interface FeatureIconProps {
  name: FeatureIconName | string;
  className?: string;
}

export const FeatureIcon: React.FC<FeatureIconProps> = ({ name, className = 'w-4 h-4' }) => {
  switch (name) {
    case 'Trophy':
      return <Trophy className={className} />;
    case 'Clock':
      return <Clock className={className} />;
    case 'MessageCircle':
      return <MessageCircle className={className} />;
    case 'BookOpen':
      return <BookOpen className={className} />;
    case 'Link':
      return <Link className={className} />;
    case 'Gamepad2':
      return <Gamepad2 className={className} />;
    case 'Zap':
      return <Zap className={className} />;
    case 'Music':
      return <Music className={className} />;
    case 'Palette':
      return <Palette className={className} />;
    case 'Sliders':
      return <Sliders className={className} />;
    case 'Star':
      return <Star className={className} />;
    default:
      return <Sparkles className={className} />;
  }
};
