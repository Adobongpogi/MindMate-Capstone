import React, { useEffect, useRef } from 'react';
import { Brain, Heart, Sprout, Flower2 } from 'lucide-react';
import MindMateLogo from './MindMateLogo';
import './loginWellness.css';

const PARTICLES = [
  { top: '12%', left: '22%', delay: '0s', dur: '5s' },
  { top: '35%', left: '68%', delay: '1.2s', dur: '6.5s' },
  { top: '55%', left: '12%', delay: '2s', dur: '5.5s' },
  { top: '72%', left: '78%', delay: '0.8s', dur: '7s' },
  { top: '48%', left: '45%', delay: '1.8s', dur: '6s' },
  { top: '22%', left: '82%', delay: '2.4s', dur: '5.8s' },
  { top: '65%', left: '32%', delay: '0.4s', dur: '6.2s' },
  { top: '8%', left: '52%', delay: '1.5s', dur: '5.2s' },
];

const LEAVES = [
  { left: '8%', delay: '0s', dur: '18s' },
  { left: '24%', delay: '4s', dur: '22s' },
  { left: '42%', delay: '8s', dur: '20s' },
  { left: '58%', delay: '2s', dur: '24s' },
  { left: '72%', delay: '6s', dur: '19s' },
  { left: '88%', delay: '10s', dur: '21s' },
];

const HEARTS = [
  { top: '40%', left: '18%', delay: '0s' },
  { top: '60%', left: '75%', delay: '3s' },
  { top: '30%', left: '62%', delay: '6s' },
];

const WELLNESS_PILLS = [
  { label: 'Mindfulness', Icon: Flower2, style: { top: '22%', left: '6%' }, delay: '0s' },
  { label: 'Support', Icon: Heart, style: { bottom: '28%', left: '8%' }, delay: '1s' },
  { label: 'Wellness', Icon: Brain, style: { top: '20%', right: '6%' }, delay: '0.5s' },
  { label: 'Growth', Icon: Sprout, style: { bottom: '26%', right: '8%' }, delay: '1.5s' },
];

function HillsSvg() {
  return (
    <svg
      className="mm-hills"
      viewBox="0 0 1440 320"
      preserveAspectRatio="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden
    >
      <defs>
        <linearGradient id="mm-hill-grad" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#86efac" stopOpacity="0.35" />
          <stop offset="100%" stopColor="#bbf7d0" stopOpacity="0.15" />
        </linearGradient>
      </defs>
      <path
        fill="url(#mm-hill-grad)"
        d="M0,192L48,181.3C96,171,192,149,288,154.7C384,160,480,192,576,197.3C672,203,768,181,864,165.3C960,149,1056,139,1152,149.3C1248,160,1344,192,1392,208L1440,224L1440,320L1392,320C1344,320,1248,320,1152,320C1056,320,960,320,864,320C768,320,672,320,576,320C480,320,384,320,288,320C192,320,96,320,48,320L0,320Z"
      />
      <path
        fill="#a7f3d0"
        fillOpacity="0.25"
        d="M0,256L60,245.3C120,235,240,213,360,218.7C480,224,600,256,720,261.3C840,267,960,245,1080,234.7C1200,224,1320,224,1380,224L1440,224L1440,320L0,320Z"
      />
    </svg>
  );
}

export default function LoginWellnessBackground() {
  const sceneRef = useRef(null);

  useEffect(() => {
    const scene = sceneRef.current;
    if (!scene) return;

    const onMove = (e) => {
      const x = (e.clientX / window.innerWidth - 0.5) * 2;
      const y = (e.clientY / window.innerHeight - 0.5) * 2;
      scene.style.setProperty('--mx', String(x));
      scene.style.setProperty('--my', String(y));
    };

    window.addEventListener('mousemove', onMove, { passive: true });
    return () => window.removeEventListener('mousemove', onMove);
  }, []);

  return (
    <div ref={sceneRef} className="mm-login-scene" aria-hidden>
      <div className="mm-login-gradient" />
      <div className="mm-login-sun" />
      <div className="mm-login-watermark flex items-center justify-center opacity-[0.14]">
        <MindMateLogo size={180} rounded="full" />
      </div>

      <div className="mm-blob mm-blob-1" />
      <div className="mm-blob mm-blob-2" />
      <div className="mm-blob mm-blob-3" />

      <div className="mm-cloud mm-cloud-1" />
      <div className="mm-cloud mm-cloud-2" />

      <HillsSvg />

      {PARTICLES.map((p, i) => (
        <span
          key={`p-${i}`}
          className="mm-particle"
          style={{
            top: p.top,
            left: p.left,
            animationDelay: p.delay,
            animationDuration: p.dur,
          }}
        />
      ))}

      {LEAVES.map((l, i) => (
        <span
          key={`l-${i}`}
          className="mm-leaf"
          style={{
            left: l.left,
            animationDelay: l.delay,
            animationDuration: l.dur,
          }}
        >
          
        </span>
      ))}

      {HEARTS.map((h, i) => (
        <span
          key={`h-${i}`}
          className="mm-heart-float"
          style={{
            top: h.top,
            left: h.left,
            animationDelay: h.delay,
          }}
        >
          
        </span>
      ))}

      {WELLNESS_PILLS.map(({ label, Icon, style, delay }) => (
        <div
          key={label}
          className="mm-wellness-pill"
          style={{ ...style, animationDelay: delay }}
        >
          <div className="mm-wellness-pill-icon">
            <Icon className="w-5 h-5" strokeWidth={2} />
          </div>
          <span>{label}</span>
        </div>
      ))}
    </div>
  );
}
