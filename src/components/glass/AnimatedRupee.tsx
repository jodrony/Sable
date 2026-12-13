import { useEffect, useRef, useState } from 'react';
import { animate } from 'motion/react';
import { useMotionBehavior } from '../../context/AppearanceContext';
import { formatINR } from '../../lib/format';

interface AnimatedRupeeProps {
  value: number;
  className?: string;
  accentSymbol?: boolean;
}

export function AnimatedRupee({
  value,
  className = '',
  accentSymbol = false,
}: AnimatedRupeeProps) {
  const { isFluid } = useMotionBehavior();
  const [displayed, setDisplayed] = useState(value);
  const prevRef = useRef(value);

  useEffect(() => {
    const from = prevRef.current;
    prevRef.current = value;
    if (from === value) return;

    if (!isFluid) {
      setDisplayed(value);
      return;
    }

    const controls = animate(from, value, {
      duration: 0.3,
      ease: [0.16, 1, 0.3, 1],
      onUpdate: (latest) => {
        setDisplayed(Math.round(latest));
      },
      onComplete: () => {
        setDisplayed(value);
      },
    });

    return () => controls.stop();
  }, [value, isFluid]);

  const formatted = formatINR(displayed);
  if (accentSymbol && formatted.startsWith('₹')) {
    return (
      <span className={`tabular-nums ${className}`}>
        <span style={{ color: 'var(--accent)' }}>₹</span>
        {formatted.slice(1)}
      </span>
    );
  }

  return <span className={`tabular-nums ${className}`}>{formatted}</span>;
}
