"use client";

import { useEffect } from "react";

export function HomepageV1Motion() {
  useEffect(() => {
    const root = document.querySelector<HTMLElement>(".rl-v1");
    if (!root) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const capture = /[?&]capture=1/.test(location.search);
    if (capture) root.classList.add("static-all");
    root.classList.add("js");

    const bar = root.querySelector<HTMLElement>(".scroll-progress span");
    const header = root.querySelector<HTMLElement>(".site-header");
    let ticking = false;
    function onScroll() {
      if (ticking) return;
      ticking = true;
      requestAnimationFrame(() => {
        const doc = document.documentElement;
        const max = doc.scrollHeight - window.innerHeight;
        const p = max > 0 ? window.scrollY / max : 0;
        if (bar) bar.style.transform = "scaleX(" + p.toFixed(4) + ")";
        if (header) header.classList.toggle("scrolled", window.scrollY > 12);
        ticking = false;
      });
    }
    window.addEventListener("scroll", onScroll, { passive: true });
    onScroll();

    const observers: IntersectionObserver[] = [];
    const reveals = Array.from(root.querySelectorAll<HTMLElement>(".reveal"));
    if ("IntersectionObserver" in window && !reduce && !capture) {
      const io = new IntersectionObserver(
        (entries) => {
          entries.forEach((e) => {
            if (e.isIntersecting) {
              e.target.classList.add("in");
              io.unobserve(e.target);
            }
          });
        },
        { threshold: 0.12, rootMargin: "0px 0px -6% 0px" },
      );
      reveals.forEach((el) => io.observe(el));
      observers.push(io);
    } else {
      reveals.forEach((el) => el.classList.add("in"));
    }

    const caps = Array.from(root.querySelectorAll<HTMLElement>(".cap"));
    if ("IntersectionObserver" in window) {
      const dio = new IntersectionObserver(
        (entries) => {
          entries.forEach((e) => {
            const el = e.target;
            if (e.isIntersecting) {
              if (!el.classList.contains("playing")) {
                el.classList.remove("playing");
                void (el as HTMLElement).offsetWidth;
                el.classList.add("playing");
              }
            } else {
              el.classList.remove("playing");
            }
          });
        },
        { threshold: 0.3 },
      );
      caps.forEach((el) => dio.observe(el));
      observers.push(dio);
    } else {
      caps.forEach((el) => el.classList.add("playing"));
    }

    const steps = root.querySelector<HTMLElement>(".steps");
    if (steps && "IntersectionObserver" in window) {
      const sio = new IntersectionObserver(
        (entries, o) => {
          entries.forEach((e) => {
            if (e.isIntersecting) {
              steps.classList.add("in");
              o.disconnect();
            }
          });
        },
        { threshold: 0.3 },
      );
      sio.observe(steps);
      observers.push(sio);
    } else if (steps) {
      steps.classList.add("in");
    }

    // Demo lightbox: image-only modal opened by "Încearcă demo"
    const box = root.querySelector<HTMLElement>("#demo-lightbox");
    const openers = Array.from(root.querySelectorAll<HTMLElement>("[data-demo-open]"));
    const closeBtn = box?.querySelector<HTMLElement>(".demo-lightbox-close") ?? null;
    let lastFocus: HTMLElement | null = null;
    let closeTimer = 0;
    const openDemo = () => {
      if (!box) return;
      window.clearTimeout(closeTimer);
      lastFocus = document.activeElement as HTMLElement | null;
      box.hidden = false;
      void box.offsetWidth;
      box.classList.add("is-open");
      const sbw = window.innerWidth - document.documentElement.clientWidth;
      document.documentElement.classList.add("demo-locked");
      if (sbw > 0) document.body.style.paddingRight = sbw + "px";
      closeBtn?.focus();
    };
    const closeDemo = () => {
      if (!box || !box.classList.contains("is-open")) return;
      box.classList.remove("is-open");
      document.documentElement.classList.remove("demo-locked");
      document.body.style.paddingRight = "";
      if (reduce) box.hidden = true;
      else closeTimer = window.setTimeout(() => { box.hidden = true; }, 280);
      lastFocus?.focus?.();
    };
    const onOpenClick = (e: Event) => {
      e.preventDefault();
      openDemo();
    };
    const onBoxClick = (e: Event) => {
      const target = e.target as HTMLElement | null;
      if (target?.closest("[data-demo-close]")) closeDemo();
    };
    const onKey = (e: KeyboardEvent) => {
      if (!box || box.hidden) return;
      if (e.key === "Escape") {
        e.preventDefault();
        closeDemo();
      }
      if (e.key === "Tab") {
        e.preventDefault();
        closeBtn?.focus();
      }
    };
    openers.forEach((b) => b.addEventListener("click", onOpenClick));
    box?.addEventListener("click", onBoxClick);
    document.addEventListener("keydown", onKey);

    return () => {
      window.removeEventListener("scroll", onScroll);
      observers.forEach((o) => o.disconnect());
      openers.forEach((b) => b.removeEventListener("click", onOpenClick));
      box?.removeEventListener("click", onBoxClick);
      document.removeEventListener("keydown", onKey);
      window.clearTimeout(closeTimer);
      document.documentElement.classList.remove("demo-locked");
      document.body.style.paddingRight = "";
    };
  }, []);

  return null;
}
