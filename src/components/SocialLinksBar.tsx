import { ExternalLink, Globe, Instagram, Youtube } from 'lucide-react';
import type { Model } from '../lib/types';
import { buildSocialLinks, type SocialPlatform } from '../lib/socialLinks';

function TikTokGlyph({ className = 'w-4 h-4' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="currentColor"
      className={className}
      aria-hidden="true"
    >
      <path d="M16.6 5.82c-.9-.64-1.49-1.66-1.6-2.82h-3.13v12.4c0 1.4-1.14 2.54-2.55 2.54a2.55 2.55 0 0 1-2.55-2.55c0-1.4 1.14-2.54 2.55-2.54.27 0 .53.04.77.12V9.77a5.69 5.69 0 0 0-.77-.06A5.68 5.68 0 0 0 3.64 15.4a5.68 5.68 0 0 0 5.68 5.68A5.68 5.68 0 0 0 15 15.4V8.86a8.63 8.63 0 0 0 5.05 1.62V7.35a5.54 5.54 0 0 1-3.45-1.53Z" />
    </svg>
  );
}

export function SocialIcon({ id, className = 'w-3.5 h-3.5' }: { id: SocialPlatform; className?: string }) {
  if (id === 'instagram') return <Instagram className={className} />;
  if (id === 'tiktok') return <TikTokGlyph className={className} />;
  if (id === 'youtube') return <Youtube className={className} />;
  if (id === 'website') return <Globe className={className} />;
  return <ExternalLink className={className} />;
}

interface Props {
  model: Partial<Model>;
  variant?: 'icons' | 'chips' | 'list';
  showFollowers?: boolean;
  className?: string;
}

export default function SocialLinksBar({
  model,
  variant = 'icons',
  showFollowers = true,
  className = '',
}: Props) {
  const links = buildSocialLinks(model);
  if (links.length === 0) return null;

  if (variant === 'icons') {
    return (
      <div className={`flex items-center gap-1.5 flex-wrap ${className}`}>
        {links.map((link) => {
          const title = [
            link.label,
            link.handle,
            showFollowers && link.followers ? `${link.followers} follower` : null,
          ]
            .filter(Boolean)
            .join(' · ');
          return (
            <a
              key={link.id}
              href={link.url}
              target="_blank"
              rel="noopener noreferrer"
              title={title}
              aria-label={title}
              onClick={(e) => e.stopPropagation()}
              className="w-8 h-8 rounded-lg border border-[#E5E5E5] bg-white flex items-center justify-center text-[#6B6B6B] hover:bg-[#F8F8F7] hover:text-[#111111] hover:border-[#B0B0B0] transition-colors"
            >
              <SocialIcon id={link.id} className="w-3.5 h-3.5" />
            </a>
          );
        })}
      </div>
    );
  }

  if (variant === 'chips') {
    return (
      <div className={`flex items-center gap-1.5 flex-wrap ${className}`}>
        {links.map((link) => (
          <a
            key={link.id}
            href={link.url}
            target="_blank"
            rel="noopener noreferrer"
            onClick={(e) => e.stopPropagation()}
            title={link.handle ? `${link.label} ${link.handle}` : link.label}
            className="inline-flex items-center gap-1 px-2 py-1 rounded-md border border-[#E5E5E5] bg-white text-[10.5px] font-medium text-[#111111] hover:border-[#111111] hover:bg-[#F8F8F7] transition-colors"
          >
            <SocialIcon id={link.id} className="w-3 h-3 text-[#6B6B6B] shrink-0" />
            <span className="whitespace-normal break-words">
              {link.handle ?? link.label.replace('Portfolio ', '')}
            </span>
            {showFollowers && link.followers && (
              <span className="text-[10px] font-semibold text-[#8A8A8A] tabular-nums">
                {link.followers}
              </span>
            )}
          </a>
        ))}
      </div>
    );
  }

  return (
    <div className={`space-y-1.5 ${className}`}>
      {links.map((link) => (
        <a
          key={link.id}
          href={link.url}
          target="_blank"
          rel="noopener noreferrer"
          className="flex items-center gap-3 px-3.5 py-2.5 rounded-lg border border-[#E5E5E5] bg-white hover:bg-[#FAFAF9] hover:border-[#B0B0B0] transition-colors group"
        >
          <span className="w-8 h-8 rounded-lg bg-[#F8F8F7] border border-[#E5E5E5] flex items-center justify-center text-[#111111] shrink-0">
            <SocialIcon id={link.id} className="w-4 h-4" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-[12.5px] font-semibold text-[#111111] whitespace-normal break-words leading-snug">
              {link.label}
            </p>
            <p className="text-[11px] text-[#8A8A8A] break-all">
              {link.handle ?? link.url}
            </p>
          </div>
          {showFollowers && link.followers && (
            <span className="px-2 py-0.5 rounded bg-[#F8F8F7] border border-[#E5E5E5] text-[10.5px] font-semibold text-[#111111] tabular-nums shrink-0">
              {link.followers} follower
            </span>
          )}
          <ExternalLink className="w-3.5 h-3.5 text-[#B0B0B0] group-hover:text-[#111111] shrink-0" />
        </a>
      ))}
    </div>
  );
}
