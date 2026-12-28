import { useEffect, useRef } from 'react';
import { gsap } from 'gsap';
import { useCustomCursor } from '../hooks/useCustomCursor';
import { useMagneticCursor } from '../hooks/useMagneticCursor';
import './cursor/cursor.css';

/** The small centre is exact even when the outer ring is catching up. */
export default function CustomCursor() {
  const { isTouchDevice, cursorVisible, variant } = useCustomCursor();
  const { isNearMagnetic } = useMagneticCursor(!isTouchDevice);
  const centre = useRef<HTMLSpanElement>(null);
  const ring = useRef<HTMLSpanElement>(null);
  const visible = !isTouchDevice && cursorVisible && variant !== 'native';

  useEffect(() => {
    const point = centre.current, circle = ring.current;
    if (!circle || !point || isTouchDevice) return;
    const x = gsap.quickTo(circle, 'x', { duration: 0.25, ease: 'power3.out' });
    const y = gsap.quickTo(circle, 'y', { duration: 0.25, ease: 'power3.out' });
    let first = true;
    const move = (event: MouseEvent) => {
      const { clientX, clientY } = event;
      point.style.transform = `translate3d(${clientX}px, ${clientY}px, 0)`;
      x(clientX, first ? clientX : undefined);
      y(clientY, first ? clientY : undefined);
      first = false;
    };
    const leave = () => { first = true; };
    const press = () => {
      gsap.fromTo(circle, { scale: 0.64 }, { scale: 1, duration: 0.46, ease: 'back.out(2.6)', overwrite: 'auto' });
    };
    document.addEventListener('mousemove', move, { passive: true });
    document.addEventListener('mousedown', press);
    document.documentElement.addEventListener('mouseleave', leave);
    return () => {
      document.removeEventListener('mousemove', move);
      document.removeEventListener('mousedown', press);
      document.documentElement.removeEventListener('mouseleave', leave);
      gsap.killTweensOf(circle);
    };
  }, [isTouchDevice]);

  useEffect(() => {
    document.body.toggleAttribute('data-pointer', visible);
    return () => document.body.removeAttribute('data-pointer');
  }, [visible]);

  if (isTouchDevice) return null;
  return <div className="hael-cursor" aria-hidden="true" data-visible={visible || undefined}
    data-near={isNearMagnetic || undefined} data-hover={variant === 'pointer' || undefined}>
    <span ref={ring} className="cursor-ring" />
    <span ref={centre} className="cursor-point" />
  </div>;
}
