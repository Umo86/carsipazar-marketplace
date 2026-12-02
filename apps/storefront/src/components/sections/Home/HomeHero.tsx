'use client';

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';

import type { HomeContent } from '@/data/home';
import imageLoader from '@/lib/image-loader';

/**
 * Full-bleed hero (16:7 desktop, 4:5 mobile). The poster is a normal `poster` attribute
 * (preloaded by the page), the video is only attached on screens 768px or wider and when the
 * visitor has not asked for reduced motion. It is muted, loops, plays inline and has a pause button.
 */
export function HomeHero({ hero, href }: { hero: HomeContent['hero']; href: string }) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [playing, setPlaying] = useState(false);
  const [canPlay, setCanPlay] = useState(false);
  const poster = imageLoader({ src: hero.poster.src, width: 1600 });

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    const wide = window.matchMedia('(min-width: 768px)').matches;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    setCanPlay(true);
    if (!wide) return;
    video.src = hero.videoSrc;
    if (reduce) return;
    video.play().catch(() => setPlaying(false));
  }, [hero.videoSrc]);

  const toggle = () => {
    const video = videoRef.current;
    if (!video) return;
    if (!video.src) video.src = hero.videoSrc;
    if (video.paused) void video.play().catch(() => undefined);
    else video.pause();
  };

  return (
    <section className="relative w-full bg-ink text-paper" aria-label="Featured">
      <div className="relative aspect-[4/5] w-full overflow-hidden md:aspect-[16/7]">
        <video
          ref={videoRef}
          className="absolute inset-0 h-full w-full object-cover"
          style={{ objectPosition: hero.poster.position }}
          poster={poster}
          muted
          loop
          playsInline
          preload="none"
          aria-hidden="true"
          tabIndex={-1}
          onPlay={() => setPlaying(true)}
          onPause={() => setPlaying(false)}
          data-testid="hero-video"
        />
        <div className="absolute inset-0 bg-ink/45" aria-hidden="true" />
        <div className="wrap absolute inset-x-0 bottom-0 pb-8 md:pb-14">
          <h1 className="display-md max-w-[16ch] text-paper" data-testid="home-h1">
            {hero.headline}
          </h1>
          <p className="mt-3 max-w-[44ch] text-[17px] leading-6 text-paper">{hero.line}</p>
          <Link href={href} className="btn btn-light mt-6" data-testid="hero-cta">
            {hero.cta.label}
          </Link>
        </div>
        {canPlay && (
          <button
            type="button"
            onClick={toggle}
            aria-label={playing ? 'Pause video' : 'Play video'}
            className="absolute bottom-6 right-4 flex h-11 w-11 items-center justify-center border border-paper bg-ink/60 text-paper hover:bg-ink md:bottom-10 md:right-6 lg:right-10"
            data-testid="hero-toggle"
          >
            {playing ? (
              <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
                <rect x="3" y="2" width="3.5" height="12" fill="currentColor" />
                <rect x="9.5" y="2" width="3.5" height="12" fill="currentColor" />
              </svg>
            ) : (
              <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
                <path d="M4 2 L13 8 L4 14 Z" fill="currentColor" />
              </svg>
            )}
          </button>
        )}
      </div>
    </section>
  );
}
