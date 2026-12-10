import { useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, ArrowRight } from 'lucide-react';
import type { HomepageSlide, PageRoute } from '../types';
import { SafeImage } from './SafeImage';
import { useLanguage } from '../i18n/LanguageContext';

interface HeroSliderProps {
  slides: HomepageSlide[];
  onNavigate: (route: PageRoute) => void;
}

export function HeroSlider({ slides, onNavigate }: HeroSliderProps) {
  const { lang, t } = useLanguage();
  const activeSlides = slides.filter((s) => s.is_active !== false);
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const touchStartX = useRef<number | null>(null);

  useEffect(() => {
    if (paused || activeSlides.length <= 1) return;
    const timer = window.setInterval(() => {
      setIndex((prev) => (prev + 1) % activeSlides.length);
    }, 5500);
    return () => window.clearInterval(timer);
  }, [paused, activeSlides.length]);

  if (activeSlides.length === 0) return null;

  const activeIdx = index % activeSlides.length;
  const current = activeSlides[activeIdx];
  const bnSlide = lang === 'bn' ? t.slides[activeIdx % t.slides.length] : null;

  const displayTitle = bnSlide ? bnSlide.title : current.title;
  const displayDescription = bnSlide ? bnSlide.description : current.description;
  const displayCta = bnSlide ? bnSlide.cta : current.cta_label;

  const handlePrev = () => {
    setIndex((prev) => (prev - 1 + activeSlides.length) % activeSlides.length);
  };

  const handleNext = () => {
    setIndex((prev) => (prev + 1) % activeSlides.length);
  };

  const mapCtaToRoute = (target: string): PageRoute => {
    if (target === 'custom') return 'custom';
    if (target === 'how-it-works') return 'how-it-works';
    if (target === 'shop') return 'shop';
    return 'shop';
  };

  return (
    <section
      className="relative w-full overflow-hidden bg-[#F7DDE5]"
      aria-label="Featured Baby Memory Stories"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onTouchStart={(e) => {
        touchStartX.current = e.touches[0]?.clientX ?? null;
      }}
      onTouchEnd={(e) => {
        if (touchStartX.current === null) return;
        const endX = e.changedTouches[0]?.clientX ?? touchStartX.current;
        const delta = endX - touchStartX.current;
        if (Math.abs(delta) > 45) {
          if (delta > 0) handlePrev();
          else handleNext();
        }
        touchStartX.current = null;
      }}
    >
      <div className="relative h-[520px] sm:h-[580px] lg:h-[640px] w-full">
        {activeSlides.map((slide, i) => {
          const isActive = i === activeIdx;
          return (
            <div
              key={slide.id}
              className={`absolute inset-0 transition-opacity duration-700 ease-out ${
                isActive ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'
              }`}
              aria-hidden={!isActive}
            >
              <SafeImage
                src={slide.image_url}
                alt={displayTitle}
                className="w-full h-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-r from-[#3C3035]/88 via-[#3C3035]/58 to-[#3C3035]/20" />
            </div>
          );
        })}

        <div className="relative z-10 max-w-7xl mx-auto h-full px-6 sm:px-10 lg:px-12 flex items-center">
          <div className="max-w-2xl text-white">
            <p className="text-xs sm:text-sm tracking-wide text-[#F7DDE5] mb-3 font-semibold drop-shadow-sm">
              {t.heroKicker}
            </p>
            <h1
              className="font-display text-4xl sm:text-5xl lg:text-6xl font-semibold leading-[1.15] text-white mb-5 drop-shadow-sm"
              style={{ textWrap: 'balance' }}
            >
              {displayTitle}
            </h1>
            <p className="text-base sm:text-lg text-white/95 leading-relaxed max-w-xl mb-8 drop-shadow-sm">
              {displayDescription}
            </p>
            <div className="flex flex-wrap items-center gap-4">
              <button
                type="button"
                onClick={() => onNavigate(mapCtaToRoute(current.cta_target))}
                className="inline-flex items-center gap-2.5 bg-[#E8A6B7] hover:bg-[#C97891] text-[#3C3035] hover:text-white font-semibold text-sm px-7 py-3.5 rounded-full transition-colors duration-200 cursor-pointer whitespace-nowrap shrink-0"
              >
                <span>{displayCta}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => onNavigate('fabric-guide')}
                className="inline-flex items-center gap-2 border border-white/50 bg-white/10 hover:bg-white/20 backdrop-blur-sm text-white font-medium text-sm px-6 py-3.5 rounded-full transition-colors duration-200 cursor-pointer whitespace-nowrap shrink-0"
              >
                {t.heroSecondaryCta}
              </button>
            </div>
          </div>
        </div>

        <div className="hidden sm:flex items-center gap-2 absolute bottom-8 right-10 z-20">
          <button
            type="button"
            onClick={handlePrev}
            aria-label="Previous slide"
            className="w-11 h-11 rounded-full bg-white/90 hover:bg-white text-[#3C3035] flex items-center justify-center shadow-sm transition-transform duration-150 active:scale-95 cursor-pointer"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>
          <button
            type="button"
            onClick={handleNext}
            aria-label="Next slide"
            className="w-11 h-11 rounded-full bg-white/90 hover:bg-white text-[#3C3035] flex items-center justify-center shadow-sm transition-transform duration-150 active:scale-95 cursor-pointer"
          >
            <ChevronRight className="w-5 h-5" />
          </button>
        </div>

        <div className="absolute bottom-8 left-6 sm:left-10 lg:left-12 z-20 flex items-center gap-2.5">
          {activeSlides.map((slide, i) => {
            const active = i === activeIdx;
            return (
              <button
                key={slide.id}
                type="button"
                onClick={() => setIndex(i)}
                aria-label={`Go to slide ${i + 1}`}
                className={`h-2.5 rounded-full transition-all duration-200 cursor-pointer ${
                  active ? 'w-8 bg-[#E8A6B7]' : 'w-2.5 bg-white/55 hover:bg-white/85'
                }`}
              />
            );
          })}
        </div>
      </div>
    </section>
  );
}
