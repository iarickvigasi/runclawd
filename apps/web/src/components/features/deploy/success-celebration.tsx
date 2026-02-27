'use client';

import { useEffect, useState } from 'react';

export function SuccessCelebration() {
  const [showConfetti, setShowConfetti] = useState(false);
  const [showCheck, setShowCheck] = useState(false);

  useEffect(() => {
    // Trigger animations after mount
    const checkTimer = setTimeout(() => setShowCheck(true), 100);
    const confettiTimer = setTimeout(() => setShowConfetti(true), 400);

    return () => {
      clearTimeout(checkTimer);
      clearTimeout(confettiTimer);
    };
  }, []);

  return (
    <div className="relative">
      {/* Confetti animation (CSS-based) */}
      {showConfetti && (
        <div className="absolute inset-0 pointer-events-none overflow-hidden">
          {[...Array(20)].map((_, i) => (
            <div
              key={i}
              className="confetti-piece"
              style={{
                '--delay': `${i * 0.1}s`,
                '--x': `${Math.random() * 100}%`,
                '--rotation': `${Math.random() * 360}deg`,
                '--color': ['#f97316', '#22c55e', '#3b82f6', '#eab308', '#ec4899'][
                  Math.floor(Math.random() * 5)
                ],
              } as React.CSSProperties}
            />
          ))}
        </div>
      )}

      {/* Animated checkmark */}
      <div
        className={`mx-auto w-24 h-24 rounded-full bg-emerald-500/20 flex items-center justify-center transition-all duration-500 ${
          showCheck ? 'scale-100 opacity-100' : 'scale-50 opacity-0'
        }`}
      >
        <svg
          className={`w-12 h-12 text-emerald-400 transition-all duration-700 delay-200 ${
            showCheck ? 'opacity-100' : 'opacity-0'
          }`}
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="3"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path
            d="M20 6L9 17l-5-5"
            className={showCheck ? 'animate-draw-check' : ''}
            style={{
              strokeDasharray: 30,
              strokeDashoffset: showCheck ? 0 : 30,
              transition: 'stroke-dashoffset 0.5s ease-out 0.3s',
            }}
          />
        </svg>
      </div>

      <style jsx>{`
        .confetti-piece {
          position: absolute;
          width: 10px;
          height: 10px;
          background: var(--color);
          left: var(--x);
          top: 50%;
          opacity: 0;
          animation: confetti-fall 2s ease-out var(--delay) forwards;
        }

        @keyframes confetti-fall {
          0% {
            transform: translateY(0) rotate(0deg);
            opacity: 1;
          }
          100% {
            transform: translateY(-200px) rotate(var(--rotation));
            opacity: 0;
          }
        }

        @keyframes draw-check {
          to {
            stroke-dashoffset: 0;
          }
        }

        .animate-draw-check {
          animation: draw-check 0.5s ease-out 0.3s forwards;
        }
      `}</style>
    </div>
  );
}
