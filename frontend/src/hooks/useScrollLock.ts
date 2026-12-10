
import { useEffect, useRef } from "react";

interface SavedState {
  scrollY: number;
  overflow: string;
  position: string;
  top: string;
  left: string;
  right: string;
  width: string;
  paddingRight: string;
}

let lockCount = 0;
const saved: SavedState = {
  scrollY: 0,
  overflow: "",
  position: "",
  top: "",
  left: "",
  right: "",
  width: "",
  paddingRight: "",
};

function lockBody() {
  if (lockCount === 0) {
    const body = document.body;
    saved.scrollY = window.scrollY || window.pageYOffset || 0;
    saved.overflow = body.style.overflow;
    saved.position = body.style.position;
    saved.top = body.style.top;
    saved.left = body.style.left;
    saved.right = body.style.right;
    saved.width = body.style.width;
    saved.paddingRight = body.style.paddingRight;

    const scrollbarWidth = window.innerWidth - document.documentElement.clientWidth;
    body.style.position = "fixed";
    body.style.top = `-${saved.scrollY}px`;
    body.style.left = "0";
    body.style.right = "0";
    body.style.width = "100%";
    body.style.overflow = "hidden";
    if (scrollbarWidth > 0) {
      body.style.paddingRight = `${scrollbarWidth}px`;
    }
  }
  lockCount += 1;
}

function unlockBody() {
  lockCount = Math.max(0, lockCount - 1);
  if (lockCount === 0) {
    const body = document.body;
    body.style.position = saved.position;
    body.style.top = saved.top;
    body.style.left = saved.left;
    body.style.right = saved.right;
    body.style.width = saved.width;
    body.style.overflow = saved.overflow;
    body.style.paddingRight = saved.paddingRight;
    window.scrollTo(0, saved.scrollY);
  }
}

export function useScrollLock(locked: boolean) {
  const wasLocked = useRef(false);

  useEffect(() => {
    if (locked) {
      lockBody();
      wasLocked.current = true;
    } else if (wasLocked.current) {
      unlockBody();
      wasLocked.current = false;
    }

    return () => {
      if (wasLocked.current) {
        unlockBody();
        wasLocked.current = false;
      }
    };
  }, [locked]);
}