"use client";

import React, { CSSProperties, ReactNode, useCallback, useEffect, useRef, useState } from "react";

interface FitHeadingProps {
    as?: "h1" | "h2" | "h3";
    children: ReactNode;
    className?: string;
    style?: CSSProperties;
    /** Base size used when there is enough room, in px */
    maxSize?: number;
    /** Never shrink below this, in px */
    minSize?: number;
}

/**
 * A single-line heading that shrinks its font size until it fits the width of
 * its parent. The heading never wraps.
 */
export const FitHeading: React.FC<FitHeadingProps> = ({ as: Tag = "h2", children, className, style, maxSize = 22.5, minSize = 10 }) => {
    const headingRef = useRef<HTMLHeadingElement>(null);
    const [fontSize, setFontSize] = useState<number | undefined>(undefined);

    const measure = useCallback(() => {
        const el = headingRef.current;
        if (!el) return;
        const parent = el.parentElement;
        if (!parent) return;

        const parentStyle = window.getComputedStyle(parent);
        const available =
            parent.clientWidth -
            parseFloat(parentStyle.paddingLeft || "0") -
            parseFloat(parentStyle.paddingRight || "0");
        if (available <= 0) return;

        // Measure the heading at the base size, unconstrained, then scale the
        // font down proportionally so the natural width fits the available width.
        const prevFontSize = el.style.fontSize;
        const prevWidth = el.style.width;
        const prevDisplay = el.style.display;
        el.style.width = "max-content";
        el.style.display = "inline-block";
        el.style.fontSize = `${maxSize}px`;
        const natural = el.getBoundingClientRect().width;
        el.style.fontSize = prevFontSize;
        el.style.width = prevWidth;
        el.style.display = prevDisplay;

        if (natural <= 0) return;
        const fitted = Math.max(minSize, Math.min(maxSize, (maxSize * available) / natural));
        setFontSize(Math.floor(fitted * 10) / 10);
    }, [maxSize, minSize]);

    useEffect(() => {
        measure();

        const el = headingRef.current;
        const parent = el?.parentElement;
        if (!parent) return;

        const observer = new ResizeObserver(measure);
        observer.observe(parent);
        if (document.fonts?.ready) {
            document.fonts.ready.then(measure).catch(() => undefined);
        }
        return () => observer.disconnect();
    }, [measure, children]);

    return (
        <Tag
            ref={headingRef}
            className={className}
            style={{
                ...style,
                fontSize: fontSize != null ? `${fontSize}px` : style?.fontSize,
                whiteSpace: "nowrap",
            }}
        >
            {children}
        </Tag>
    );
};
