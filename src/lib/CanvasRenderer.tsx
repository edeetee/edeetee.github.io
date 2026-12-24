import React, { useEffect, useRef } from "react";
import REGL, { Regl } from "regl";
import { constrain } from "./constrain";

/** resolution multipliers, in ascending order: the ladder picks one of these */
const RESOLUTION_LEVELS = [1 / 5, 1 / 4, 0.3, 3 / 8, 1 / 2];
const DEFAULT_LEVEL = RESOLUTION_LEVELS.length - 1;
/** coarse pointers (phones/tablets) start one rung down */
const COARSE_LEVEL = DEFAULT_LEVEL - 1;

/** the effect is a soft accumulation field: 30fps looks the same and costs half as much */
const TARGET_FPS = 30;
const FRAME_INTERVAL = 1000 / TARGET_FPS;
/** a rendered frame taking longer than this means we're dropping below the target */
const SLOW_FRAME = FRAME_INTERVAL * 1.4;
/** keep-up threshold for climbing the ladder again */
const FAST_FRAME = FRAME_INTERVAL * 1.1;
/** how many rendered frames per ladder evaluation */
const SAMPLE_FRAMES = 30;
/** with prefers-reduced-motion, render this many frames to settle, then hold the still image */
const SETTLE_FRAMES = 90;

export interface MouseMoveListener {
    (x: number, y: number): void;
}

export interface PressListener {
    (pressed: boolean): void;
}

/** what a renderer gets per frame: the clock and the current drawing buffer size */
export type FrameInfo = {
    time: number;
    viewportWidth: number;
    viewportHeight: number;
};

export type BuildRenderer = (regl: Regl) => {
    onFrame: (frame: FrameInfo) => void;
    onMove?: (x: number, y: number) => void;
    onPress?: (pressed: boolean) => void;
};

const noop = () => undefined;

type CanvasRendererProps = { buildRenderer: BuildRenderer } & React.DetailedHTMLProps<
    React.CanvasHTMLAttributes<HTMLCanvasElement>,
    HTMLCanvasElement
>;

/**
 * Wires a WebGL canvas to a renderer, with an adaptive resolution ladder and a
 * single rAF loop that stops when the canvas can't be seen.
 * Returns a cleanup function.
 */
function makeRendererOnCanvas(
    canvas: HTMLCanvasElement,
    buildRenderer: BuildRenderer,
): () => void {
    // alpha:false lets the compositor skip blending the canvas with the page
    const context = canvas.getContext("webgl", { alpha: false, antialias: false, depth: false, stencil: false });

    if (!context) {
        return noop;
    }

    const glContext: WebGLRenderingContext = context;

    let regl: Regl;
    try {
        regl = REGL({
            gl: glContext,
            extensions: [
                "OES_texture_float",
                "WEBGL_color_buffer_float",
            ],
            optionalExtensions: ["EXT_color_buffer_float", "OES_texture_float_linear"],
            onDone(err) {
                if (err != null) console.log(err);
            },
        });
    } catch (e) {
        // no float render targets (or no WebGL): stay hidden, the page is black underneath
        console.error(e);
        return noop;
    }

    const renderer = buildRenderer(regl);

    // ---- resolution ladder -------------------------------------------------
    let level = window.matchMedia("(pointer: coarse)").matches ? COARSE_LEVEL : DEFAULT_LEVEL;
    // after a downgrade we never climb back past the level that failed
    let ceiling = level;
    let frameCount = 0;
    let sampleTotal = 0;

    // Setting canvas.width/height clears the drawing buffer immediately, so doing it
    // from a resize timer paints one black frame. Instead the size is applied inside
    // the frame callback, right before the redraw that fills it again.
    let pendingResize = false;

    function requestSize() {
        pendingResize = true;
    }

    function applySize() {
        pendingResize = false;
        const scale = RESOLUTION_LEVELS[level];
        // measure the canvas itself so it matches its CSS size
        const cssWidth = canvas.clientWidth || window.innerWidth;
        const cssHeight = canvas.clientHeight || window.innerHeight;

        // On phones the canvas box deliberately overhangs 100dvh (so Safari paints
        // it behind the floating controls). Keep the WebGL buffer at the 100lvh
        // aspect instead, and let CSS stretch the rendered pixels into the extra
        // height — a taller WebGL buffer glitches on Safari.
        let renderHeight = cssHeight;
        if (window.matchMedia("(pointer: coarse)").matches) {
            const probe = document.createElement("div");
            probe.style.cssText = "position:fixed;top:0;left:0;width:0;height:100lvh;visibility:hidden;pointer-events:none;";
            document.body.appendChild(probe);
            const lvh = probe.getBoundingClientRect().height;
            probe.remove();
            if (lvh > 0) renderHeight = Math.min(cssHeight, lvh);
        }

        const width = Math.max(1, Math.round(cssWidth * scale));
        const height = Math.max(1, Math.round(renderHeight * scale));
        if (canvas.width !== width || canvas.height !== height) {
            canvas.width = width;
            canvas.height = height;
            glContext.viewport(0, 0, width, height);
        }
    }

    /** a rendered frame's duration, averaged over a window of frames */
    function recordFrameDuration(dt: number) {
        frameCount++;
        sampleTotal += dt;
        if (frameCount < SAMPLE_FRAMES) return;

        const average = sampleTotal / SAMPLE_FRAMES;
        frameCount = 0;
        sampleTotal = 0;

        if (average > SLOW_FRAME && level > 0) {
            level--;
            ceiling = level;
            requestSize();
        } else if (average < FAST_FRAME && level < ceiling) {
            level++;
            requestSize();
        }
    }

    // ---- pointer: one passive listener, read once per rendered frame -------
    let pointerX = 0.5;
    let pointerY = 0.5;

    function onPointerMove(ev: PointerEvent) {
        pointerX = constrain(ev.clientX / window.innerWidth, 0, 1);
        pointerY = constrain(1 - ev.clientY / window.innerHeight, 0, 1);
    }

    function onPress(pressed: boolean) {
        if (renderer.onPress) renderer.onPress(pressed);
    }

    const press = () => onPress(true);
    const release = () => onPress(false);

    // ---- pause when the canvas can't be seen -------------------------------
    const reducedMotionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
    let reducedMotion = reducedMotionQuery.matches;
    let settledFrames = 0;

    let pageVisible = !document.hidden;
    let onScreen = true;
    let contentOpen = document.querySelector('[data-page-open]')?.getAttribute('data-page-open') === 'true';

    let frameHandle: { cancel: () => void } | null = null;
    let lastRenderTime = 0;
    let accumulator = 0;
    let frameCallback: ((ctx: { time: number }) => void) | null = null;

    function startFrame() {
        if (frameHandle || !frameCallback) return;
        if (!pageVisible || !onScreen || contentOpen) return;
        if (reducedMotion && settledFrames >= SETTLE_FRAMES && !pendingResize) return;
        frameHandle = regl.frame(frameCallback);
    }

    function stopFrame() {
        if (frameHandle) {
            frameHandle.cancel();
            frameHandle = null;
        }
        lastRenderTime = 0;
        accumulator = 0;
    }

    const onVisibilityChange = () => {
        pageVisible = !document.hidden;
        if (pageVisible) startFrame();
        else stopFrame();
    };
    const onReducedMotionChange = () => {
        reducedMotion = reducedMotionQuery.matches;
        settledFrames = 0;
        startFrame();
    };

    const intersectionObserver = typeof IntersectionObserver === "undefined" ? null : new IntersectionObserver((entries) => {
        for (const entry of entries) {
            onScreen = entry.isIntersecting;
        }
        if (onScreen) startFrame();
        else stopFrame();
    });
    intersectionObserver?.observe(canvas);

    const appRoot = document.querySelector<HTMLElement>('[data-page-open]');
    const pageOpenObserver = appRoot && typeof MutationObserver !== 'undefined'
        ? new MutationObserver(() => {
            const next = appRoot.getAttribute('data-page-open') === 'true';
            if (next === contentOpen) return;
            contentOpen = next;
            if (contentOpen) stopFrame();
            else startFrame();
        })
        : null;
    pageOpenObserver?.observe(appRoot as HTMLElement, { attributes: true, attributeFilter: ['data-page-open'] });

    // older Safari only has the deprecated addListener/removeListener pair
    const listenReducedMotion = (fn: () => void) => {
        if (reducedMotionQuery.addEventListener) reducedMotionQuery.addEventListener("change", fn);
        else reducedMotionQuery.addListener(fn);
    };
    const unlistenReducedMotion = (fn: () => void) => {
        if (reducedMotionQuery.removeEventListener) reducedMotionQuery.removeEventListener("change", fn);
        else reducedMotionQuery.removeListener(fn);
    };

    // No debounce: while dragging, a deferred resize leaves the canvas at its old
    // bitmap size and the browser stretches it, which is the visible "half resized"
    // look. It is applied on the next frame instead (see pendingResize).
    const onResize = () => {
        requestSize();
        startFrame();
    };

    window.addEventListener("pointermove", onPointerMove, { passive: true });
    window.addEventListener("pointerdown", press, { passive: true });
    window.addEventListener("pointerup", release, { passive: true });
    window.addEventListener("pointercancel", release, { passive: true });
    window.addEventListener("resize", onResize, { passive: true });
    document.addEventListener("visibilitychange", onVisibilityChange);
    listenReducedMotion(onReducedMotionChange);

    applySize();

    let revealed = false;

    // the renderer only needs the size and the clock, and both are read after any
    // pending resize has been applied
    const frameInfo: FrameInfo = { time: 0, viewportWidth: canvas.width, viewportHeight: canvas.height };

    frameCallback = (ctx) => {
        const now = performance.now();
        const dt = lastRenderTime === 0 ? FRAME_INTERVAL : now - lastRenderTime;

        if (!pageVisible || !onScreen || contentOpen) {
            // don't accumulate the time we spent paused
            lastRenderTime = 0;
            accumulator = 0;
            return;
        }

        if (reducedMotion) {
            // render a few frames so the field settles, then hold the still image
            if (settledFrames >= SETTLE_FRAMES && !pendingResize) {
                lastRenderTime = 0;
                accumulator = 0;
                return;
            }
        } else {
            accumulator += dt;
            // a pending resize jumps the 30fps queue: the canvas is stale until it is
            // applied, and the browser stretches it while the window moves
            if (accumulator < FRAME_INTERVAL && !pendingResize) return;
            accumulator = pendingResize ? 0 : accumulator - FRAME_INTERVAL;
        }

        // resizing clears the canvas, so it has to happen in the same frame as the
        // draw below, never between two presented frames
        if (pendingResize) {
            applySize();
            settledFrames = 0;
        }
        if (reducedMotion) settledFrames++;

        if (lastRenderTime !== 0) recordFrameDuration(dt);
        lastRenderTime = now;

        // the size comes from the canvas itself: regl's ctx was polled before we
        // resized it, so its viewport fields are one frame stale here
        frameInfo.time = ctx.time;
        frameInfo.viewportWidth = canvas.width;
        frameInfo.viewportHeight = canvas.height;

        if (renderer.onMove) renderer.onMove(pointerX, pointerY);
        renderer.onFrame(frameInfo);

        // reveal only once there is something drawn: showing the canvas before its
        // first frame presents an empty black buffer, and the 30fps gate can skip
        // that frame
        if (!revealed) {
            revealed = true;
            canvas.style.setProperty("visibility", "visible");
        }
    };

    startFrame();

    return () => {
        stopFrame();
        pageOpenObserver?.disconnect();
        intersectionObserver?.disconnect();
        window.removeEventListener("pointermove", onPointerMove);
        window.removeEventListener("pointerdown", press);
        window.removeEventListener("pointerup", release);
        window.removeEventListener("pointercancel", release);
        window.removeEventListener("resize", onResize);
        document.removeEventListener("visibilitychange", onVisibilityChange);
        unlistenReducedMotion(onReducedMotionChange);
        regl.destroy();
    };
}

export const CanvasRenderer = ({ buildRenderer, ...props }: CanvasRendererProps) => {
    const canvasRef = useRef<HTMLCanvasElement>(null);

    const { style, ...otherProps } = props;

    useEffect(() => {
        const canvas = canvasRef.current;
        if (!canvas) return;

        // a broken WebGL setup must never take the page down with it
        try {
            return makeRendererOnCanvas(canvas, buildRenderer);
        } catch (e) {
            console.error(e);
            return;
        }
    }, [buildRenderer]);

    return (
        <>
            <canvas
                ref={canvasRef}
                className="bg"
                style={{
                    imageRendering: "pixelated",
                    ...style,
                    display: "block",
                    visibility: "hidden",
                }}
                {...otherProps}
            >
            </canvas>
        </>
    );
};
