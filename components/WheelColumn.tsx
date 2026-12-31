"use client";

import { useEffect, useRef, useState } from "react";

const ITEM = 44;

type WheelColumnProps = {
  min: number;
  max: number;
  value: number;
  onChange: (value: number) => void;
  disabled?: boolean;
  label: string;
  ariaLabel: string;
};

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value));
}

export function WheelColumn({ min, max, value, onChange, disabled = false, label, ariaLabel }: WheelColumnProps) {
  const scrollerRef = useRef<HTMLDivElement>(null);
  const settleRef = useRef<number | null>(null);
  const dragRef = useRef<{ pointerId: number; startY: number; startScroll: number } | null>(null);
  const userScrollRef = useRef(false);
  const ignoreScrollRef = useRef(false);
  const ignoreTimerRef = useRef<number | null>(null);
  const valueRef = useRef(value);
  const onChangeRef = useRef(onChange);
  const disabledRef = useRef(disabled);
  const [centered, setCentered] = useState(value);
  valueRef.current = value;
  onChangeRef.current = onChange;
  disabledRef.current = disabled;

  const values = Array.from({ length: max - min + 1 }, (_, index) => min + index);

  function clearIgnore() {
    if (ignoreTimerRef.current != null) {
      window.clearTimeout(ignoreTimerRef.current);
      ignoreTimerRef.current = null;
    }
    ignoreScrollRef.current = false;
  }

  function scrollToValue(next: number, smooth: boolean) {
    const scroller = scrollerRef.current;
    if (!scroller) return;
    const top = (next - min) * ITEM;
    if (Math.abs(scroller.scrollTop - top) < 1) {
      clearIgnore();
      return;
    }
    ignoreScrollRef.current = true;
    if (ignoreTimerRef.current != null) window.clearTimeout(ignoreTimerRef.current);
    scroller.scrollTo({ top, behavior: smooth ? "smooth" : "auto" });
    ignoreTimerRef.current = window.setTimeout(() => {
      ignoreTimerRef.current = null;
      ignoreScrollRef.current = false;
    }, smooth ? 240 : 40);
  }

  function indexFromScroll() {
    const scroller = scrollerRef.current;
    if (!scroller) return valueRef.current;
    return clamp(min + Math.round(scroller.scrollTop / ITEM), min, max);
  }

  function commitFromScroll() {
    userScrollRef.current = false;
    if (disabledRef.current) {
      setCentered(valueRef.current);
      scrollToValue(valueRef.current, false);
      return;
    }
    const next = indexFromScroll();
    setCentered(next);
    scrollToValue(next, true);
    if (next !== valueRef.current) onChangeRef.current(next);
  }

  useEffect(() => {
    setCentered(value);
    if (disabled) {
      userScrollRef.current = false;
      if (settleRef.current != null) {
        window.clearTimeout(settleRef.current);
        settleRef.current = null;
      }
      scrollToValue(value, false);
      return;
    }
    if (!userScrollRef.current) scrollToValue(value, false);
  }, [value, min, disabled]);

  useEffect(() => {
    return () => {
      if (settleRef.current != null) window.clearTimeout(settleRef.current);
      clearIgnore();
    };
  }, []);

  function scheduleSettle() {
    if (settleRef.current != null) window.clearTimeout(settleRef.current);
    settleRef.current = window.setTimeout(() => {
      settleRef.current = null;
      commitFromScroll();
    }, 90);
  }

  function onScroll() {
    if (ignoreScrollRef.current) return;
    if (disabledRef.current) {
      scrollToValue(valueRef.current, false);
      return;
    }
    userScrollRef.current = true;
    setCentered(indexFromScroll());
    scheduleSettle();
  }

  function beginUserScroll() {
    clearIgnore();
  }

  return (
    <div className={`wheel ${disabled ? "locked" : ""}`}>
      <div className="wheel-face">
        <div className="wheel-highlight" aria-hidden="true" />
        <div
          ref={scrollerRef}
          className="wheel-scroll"
          role="listbox"
          aria-label={ariaLabel}
          aria-disabled={disabled}
          tabIndex={disabled ? -1 : 0}
          onScroll={onScroll}
          onPointerDown={(event) => {
            if (disabled) return;
            beginUserScroll();
            if (event.pointerType !== "mouse") return;
            const scroller = scrollerRef.current;
            if (!scroller) return;
            userScrollRef.current = true;
            dragRef.current = { pointerId: event.pointerId, startY: event.clientY, startScroll: scroller.scrollTop };
            scroller.setPointerCapture(event.pointerId);
          }}
          onKeyDown={(event) => {
            if (disabled) return;
            const current = valueRef.current;
            let next = current;
            if (event.key === "ArrowUp" || event.key === "ArrowLeft") next = clamp(current - 1, min, max);
            else if (event.key === "ArrowDown" || event.key === "ArrowRight") next = clamp(current + 1, min, max);
            else if (event.key === "Home") next = min;
            else if (event.key === "End") next = max;
            else return;
            event.preventDefault();
            if (next === current) return;
            userScrollRef.current = false;
            valueRef.current = next;
            onChange(next);
          }}
          onPointerMove={(event) => {
            const drag = dragRef.current;
            const scroller = scrollerRef.current;
            if (!drag || !scroller || drag.pointerId !== event.pointerId) return;
            scroller.scrollTop = drag.startScroll - (event.clientY - drag.startY);
          }}
          onPointerUp={(event) => {
            const drag = dragRef.current;
            if (!drag || drag.pointerId !== event.pointerId) return;
            dragRef.current = null;
            commitFromScroll();
          }}
          onPointerCancel={() => {
            dragRef.current = null;
            commitFromScroll();
          }}
        >
          <div className="wheel-pad" aria-hidden="true" />
          {values.map((item) => (
            <div
              key={item}
              className={item === centered ? "wheel-item selected" : "wheel-item"}
              role="option"
              aria-selected={item === value}
            >
              {item}
            </div>
          ))}
          <div className="wheel-pad" aria-hidden="true" />
        </div>
      </div>
      <span className="wheel-unit">{label}</span>
    </div>
  );
}
