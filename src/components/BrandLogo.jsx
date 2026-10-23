import React from 'react';
import { Image } from '@/components/ui/image';
import { cn } from '@/lib/utils';
import { LOGO_URL, ORG_NAME } from '@/lib/brand';

// Brand logo mark (gradient lime-to-cream square from the organization logo).
export default function BrandLogo({ className, alt }) {
  return (
    <Image
      src={LOGO_URL}
      alt={alt || `${ORG_NAME} logo`}
      className={cn('shrink-0 rounded-lg', className)}
    />
  );
}