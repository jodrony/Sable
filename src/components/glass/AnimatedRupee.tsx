import { useEffect, useRef, useState } from 'react';
import { animate } from 'motion/react';
import { formatINR } from '../../lib/format';

interface AnimatedRupeeProps {
  value: number;
  className?: string;
}

export function AnimatedRupee({ value, className = '' }: AnimatedRupeeProps) {
  const [displayed, setDisplayed] = useState(value);
  const prevRef = useRef(value);

  useEffect(() => {
    const from = prevRef.current;
    prevRef.current = value;
    if (from === value) return;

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
  }, [value]);

  return <span className={`tabular-nums ${className}`}>{formatINR(displayed)}</span>;
}
