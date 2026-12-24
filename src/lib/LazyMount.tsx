"use client";

import { ReactNode, useEffect, useRef, useState } from "react";

interface LazyMountProps {
    children: ReactNode;
    /** shown until the element approaches the viewport, to reserve layout space */
    fallback?: ReactNode;
    rootMargin?: string;
    style?: React.CSSProperties;
}

/**
 * Mounts its children only once the wrapper gets close to the viewport.
 * Used for portfolio images/videos/iframes so opening a content page does not
 * create dozens of media elements at once.
 */
export const LazyMount = ({
    children,
    fallback = null,
    rootMargin = "400px 0px",
    style,
}: LazyMountProps) => {
    const ref = useRef<HTMLDivElement>(null);
    const [mounted, setMounted] = useState(false);

    useEffect(() => {
        if (mounted) return;
        const el = ref.current;
        if (!el) return;

        if (typeof IntersectionObserver === "undefined") {
            setMounted(true);
            return;
        }

        const observer = new IntersectionObserver((entries) => {
            if (entries.some((entry) => entry.isIntersecting)) {
                setMounted(true);
                observer.disconnect();
            }
        }, { rootMargin });

        observer.observe(el);
        return () => observer.disconnect();
    }, [mounted, rootMargin]);

    return (
        <div ref={ref} style={{ width: "100%", height: "100%", ...style }}>
            {mounted ? children : fallback}
        </div>
    );
};
