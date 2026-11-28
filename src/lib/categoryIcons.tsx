import {
  Crown,
  Droplets,
  Flower2,
  Gem,
  Gift,
  Heart,
  Palette,
  Sparkles,
  Star,
  Tag,
} from 'lucide-react';

export function CategoryIcon({
  name,
  className = 'w-4 h-4',
}: {
  name?: string;
  className?: string;
}) {
  switch (name) {
    case 'Gem':
      return <Gem className={className} />;
    case 'Droplets':
      return <Droplets className={className} />;
    case 'Crown':
      return <Crown className={className} />;
    case 'Flower2':
      return <Flower2 className={className} />;
    case 'Gift':
      return <Gift className={className} />;
    case 'Star':
      return <Star className={className} />;
    case 'Tag':
      return <Tag className={className} />;
    case 'Palette':
      return <Palette className={className} />;
    case 'Heart':
      return <Heart className={className} />;
    case 'Sparkles':
    default:
      return <Sparkles className={className} />;
  }
}

export function getCategoryRoute(categoryId: string): string {
  if (['cosmetics', 'jewellery', 'perfumes'].includes(categoryId)) {
    return `/${categoryId}`;
  }
  return `/products?category=${encodeURIComponent(categoryId)}`;
}
