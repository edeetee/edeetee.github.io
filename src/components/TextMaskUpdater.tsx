"use client";

import { useEffect } from "react";
import { drawTextMask, rebuildTextMask } from "@src/lib/textMask";

interface TextMaskUpdaterProps {
    /** re-scan when the current page / content changes */
    trigger?: unknown;
}

/**
 * Keeps the fluid text mask in sync with visible DOM text.
 * Rebuilds line boxes on layout/page changes; scroll only redraws cached boxes.
 */
export const TextMaskUpdater = ({ trigger }: TextMaskUpdaterProps) => {
    useEffect(() => {
        const appRoot = document.querySelector<HTMLElement>('[data-page-open]');
        if (!appRoot) return;

        let raf = 0;
        let mode: 'rebuild' | 'draw' = 'draw';

        const run = () => {
            raf = 0;
            if (mode === 'rebuild') rebuildTextMask(appRoot);
            else drawTextMask();
        };
        const scheduleRebuild = () => {
            if (raf) cancelAnimationFrame(raf);
            mode = 'rebuild';
            raf = requestAnimationFrame(run);
        };
        const scheduleDraw = () => {
            if (raf) return;
            mode = 'draw';
            raf = requestAnimationFrame(run);
        };

        scheduleRebuild();

        const resizeObserver = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(scheduleRebuild) : null;
        resizeObserver?.observe(appRoot);
        Array.from(appRoot.children).forEach((el) => resizeObserver?.observe(el));
        const canvas = document.querySelector('.bg');
        if (canvas) resizeObserver?.observe(canvas);

        const mutationObserver = typeof MutationObserver !== 'undefined'
            ? new MutationObserver(scheduleRebuild)
            : null;
        mutationObserver?.observe(appRoot, { childList: true, subtree: true, characterData: true });

        window.addEventListener('resize', scheduleRebuild);
        window.addEventListener('scroll', scheduleDraw, { passive: true });
        appRoot.addEventListener('scroll', scheduleDraw, { passive: true });
        appRoot.addEventListener('transitionend', scheduleRebuild, true);
        document.fonts?.ready.then(scheduleRebuild).catch(() => undefined);

        return () => {
            if (raf) cancelAnimationFrame(raf);
            resizeObserver?.disconnect();
            mutationObserver?.disconnect();
            window.removeEventListener('resize', scheduleRebuild);
            window.removeEventListener('scroll', scheduleDraw);
            appRoot.removeEventListener('scroll', scheduleDraw);
            appRoot.removeEventListener('transitionend', scheduleRebuild, true);
        };
    }, [trigger]);

    return null;
};
