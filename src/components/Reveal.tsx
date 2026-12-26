import { stillMotion } from "@/lib/stillMotion";
import { useEffect, useRef, useState, type ReactNode } from "react";

/**
 * Apple-like scroll reveal: the block starts slightly lowered and transparent,
 * then rises and fades in smoothly when it scrolls into view.
 * Respects prefers-reduced-motion (renders instantly, no animation).
 */
interface RevealProps {
  children: ReactNode;
  /** Extra delay in ms - use small steps (60-120) for staggered lists. */
  delay?: number;
  /** How far (px) the block starts below its final position. */
  distance?: number;
  className?: string;
  /** false: seen from the start, only a small quick move on the way in (the menu, so a fast scroll never meets empty rows). */
  fade?: boolean;
}

const Reveal = ({ children, delay = 0, distance = 28, className, fade = true }: RevealProps) => {
  const ref = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (stillMotion()) {
      setVisible(true);
      return;
    }
    // Shown once its top passes 92% of the screen height. Checking the position
    // (not only an IntersectionObserver) also catches jumps that skip past the
    // block, so content is never left hidden above the screen.
    let frame = 0;
    const check = () => {
      frame = 0;
      if (el.getBoundingClientRect().top < window.innerHeight * (fade ? 0.92 : 1)) {
        setVisible(true);
        stop();
      }
    };
    const onScroll = () => {
      if (!frame) frame = window.requestAnimationFrame(check);
    };
    const stop = () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      if (frame) window.cancelAnimationFrame(frame);
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll, { passive: true });
    check();
    return stop;
  }, [fade]);

  const move = `${fade ? "0.7s" : "0.45s"} cubic-bezier(0.22, 1, 0.36, 1) ${delay}ms`;
  return (
    <div
      ref={ref}
      className={className}
      style={{
        opacity: visible || !fade ? 1 : 0,
        transform: visible ? "translateY(0)" : `translateY(${distance}px)`,
        transition: `opacity ${move}, transform ${move}`,
        willChange: visible || !fade ? undefined : "opacity, transform",
      }}
    >
      {children}
    </div>
  );
};

export default Reveal;
