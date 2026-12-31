import {
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type ComponentPropsWithoutRef,
} from "react";
import { createPortal } from "react-dom";
import s from "./ToolButton.module.css";

type Props = ComponentPropsWithoutRef<"button"> & {
  "aria-label": string;
  hint?: string;
  shortcut?: string;
};
export function ToolButton({ hint, shortcut, onClick, ...props }: Props) {
  const [open, show] = useState(false);
  const button = useRef<HTMLButtonElement>(null),
    tip = useRef<HTMLDivElement>(null);
  const timer = useRef<number | undefined>(undefined),
    held = useRef(false);
  const id = useId();
  function hide() {
    clearTimeout(timer.current);
    show(false);
  }
  function delay(ms: number, press = false) {
    clearTimeout(timer.current);
    timer.current = window.setTimeout(() => {
      if (press) held.current = true;
      show(true);
    }, ms);
  }
  useEffect(() => () => clearTimeout(timer.current), []);
  useLayoutEffect(() => {
    if (!open) return;
    const box = button.current!.getBoundingClientRect(),
      node = tip.current!;
    const left = Math.max(
      8,
      Math.min(
        innerWidth - node.offsetWidth - 8,
        box.left + (box.width - node.offsetWidth) / 2,
      ),
    );
    node.style.left = left + "px";
    node.style.top =
      (box.top > node.offsetHeight + 16
        ? box.top - node.offsetHeight - 10
        : box.bottom + 10) + "px";
    function escape(e: KeyboardEvent) {
      if (e.key === "Escape") hide();
    }
    window.addEventListener("keydown", escape);
    window.addEventListener("resize", hide);
    window.addEventListener("scroll", hide, true);
    return () => {
      window.removeEventListener("keydown", escape);
      window.removeEventListener("resize", hide);
      window.removeEventListener("scroll", hide, true);
    };
  }, [open]);
  return (
    <>
      <button
        data-testid="tool-button"
        {...props}
        ref={button}
        aria-describedby={open ? id : undefined}
        data-help=""
        onPointerEnter={(e) => {
          if (e.pointerType === "mouse") delay(330);
        }}
        onPointerLeave={hide}
        onBlur={hide}
        onFocus={(e) => {
          if (e.currentTarget.matches(":focus-visible")) show(true);
        }}
        onPointerDown={(e) => {
          held.current = false;
          hide();
          if (e.pointerType !== "mouse") delay(480, true);
        }}
        onPointerUp={(e) => {
          if (e.pointerType !== "mouse") {
            clearTimeout(timer.current);
            if (held.current) timer.current = window.setTimeout(hide, 1250);
          }
        }}
        onPointerCancel={hide}
        onContextMenu={(e) => {
          if (held.current) e.preventDefault();
        }}
        onClick={(e) => {
          if (held.current && e.detail !== 0) {
            held.current = false;
            e.preventDefault();
            return;
          }
          hide();
          onClick?.(e);
        }}
      />
      {open &&
        createPortal(
          <div role="tooltip" id={id} ref={tip} className={s.tip}>
            <div>
              {props["aria-label"]}
              {shortcut && <kbd>{shortcut}</kbd>}
            </div>
            {hint && <span>{hint}</span>}
          </div>,
          document.body,
        )}
    </>
  );
}
