import { BareImage } from "src/lib/StaticImage";
import me from "@public/images/profile-transparent.png"
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

const offset_rotation = 20;
const hide_distance = 100;
const CLICK_AMPLITUDE_DEG = 10;
const CLICK_PERIOD_MS = 5000 / 12;
const CLICK_FREQ = (Math.PI * 2) / CLICK_PERIOD_MS;
const HOVER_FREQ = 0.003;
/** gentle upward swim speed in CSS px per second when clicked */
const SWIM_SPEED = 720;

interface AnimatedMeProps {
    /** Slide the little guy off screen (used while a page is open) */
    hidden?: boolean
}

export const AnimatedMe = ({ hidden = false }: AnimatedMeProps) => {
    const imageRef = useRef<HTMLDivElement>(null)
    const [mounted, setMounted] = useState(false);

    // animation state lives in refs so the single rAF loop always reads current values
    const hiddenRef = useRef(hidden);
    // If the site is opened directly on a content page, start already hidden
    // instead of animating a visible headshot off screen.
    const hide_progress = useRef(hidden ? 1 : 0);
    const frameRef = useRef<number | null>(null);
    const runningRef = useRef(false);

    const mouse_over = useRef(false);
    const clicked = useRef(false);

    const cur_rotation = useRef(offset_rotation);
    const offset = useRef(0);
    const lastTime = useRef(0);

    function calc_transform() {
        const now = Date.now();
        const freq = clicked.current ? CLICK_FREQ : HOVER_FREQ;
        const amp = clicked.current ? CLICK_AMPLITUDE_DEG : 15;
        const aim_rotation = offset_rotation + (mouse_over.current || clicked.current ? Math.sin(now * freq) * amp : 0);

        cur_rotation.current += (aim_rotation - cur_rotation.current) * 0.1;

        const hide = hide_progress.current;
        const hide_ease = hide;

        return `translate(${offset.current / 2 - hide_ease * -hide_distance/2}px, ${offset.current + 48 + hide_ease * hide_distance}px) rotate(${cur_rotation.current - 45}deg)`;
    }

    function needsAnimation() {
        const aim = hiddenRef.current ? 1 : 0;
        if (Math.abs(aim - hide_progress.current) > 0.001) return true;
        // once fully hidden there is nothing left to animate
        if (hiddenRef.current) return false;
        if (clicked.current || mouse_over.current) return true;
        return Math.abs(cur_rotation.current - offset_rotation) > 0.1;
    }

    function onFrame() {
        const now = performance.now();
        const dt = lastTime.current === 0 ? 1 / 60 : Math.min(0.05, (now - lastTime.current) / 1000);
        lastTime.current = now;

        const aim_hidden = hiddenRef.current ? 1 : 0;
        hide_progress.current += (aim_hidden - hide_progress.current) * 0.05;
        if (Math.abs(aim_hidden - hide_progress.current) < 0.0005) {
            hide_progress.current = aim_hidden;
        }

        if (clicked.current && !hiddenRef.current) {
            offset.current -= SWIM_SPEED * dt;
        }

        if (imageRef.current) {
            imageRef.current.style.transform = calc_transform();
            imageRef.current.style.opacity = `${1 - hide_progress.current}`;
        }

        if (needsAnimation()) {
            frameRef.current = requestAnimationFrame(onFrame);
        } else {
            frameRef.current = null;
            runningRef.current = false;
            lastTime.current = 0;
        }
    }

    function ensureRunning() {
        if (runningRef.current || frameRef.current != null) return;
        if (!needsAnimation()) return;
        runningRef.current = true;
        lastTime.current = 0;
        frameRef.current = requestAnimationFrame(onFrame);
    }

    function onClick() {
        clicked.current = true;
        ensureRunning();
        return false
    }

    useEffect(() => {
        setMounted(true);
    }, [])

    useEffect(() => {
        hiddenRef.current = hidden;
        ensureRunning();
    }, [hidden, mounted])

    useEffect(() => {
        return () => {
            if (frameRef.current != null)
                cancelAnimationFrame(frameRef.current);
            frameRef.current = null;
            runningRef.current = false;
        }
    }, [])

    const headshot = (
        <div
            ref={imageRef}
            className="headshot"
            onClick={onClick}
            onMouseEnter={() => { mouse_over.current = true; ensureRunning(); }}
            onMouseLeave={() => { mouse_over.current = false; ensureRunning(); }}
            style={{
                cursor: "pointer",
                transformOrigin: "50% 50%",
                transform: calc_transform(),
                opacity: 1 - hide_progress.current,
                pointerEvents: hidden ? "none" : "auto",
                overflow: 'hidden',
                borderRadius: '0 0 64px 64px',
                clipPath: 'inset(0 0 0 0 round 0 0 64px 64px)',
                width: 200,
            }}>

            <BareImage src={me} />
        </div>
    )

    // Portal into the stage outside the scrollable app shell so the headshot
    // isn't clipped by the shell or the viewport edge while sliding in and out.
    if (!mounted) return null;
    const stage = document.querySelector(".stage");
    return createPortal(headshot, stage || document.body);
}
