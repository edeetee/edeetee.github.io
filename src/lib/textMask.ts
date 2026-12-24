/**
 * Builds a low-resolution grayscale mask of where visible text sits on screen.
 * The mask is uploaded to the fluid shader, which damps the feedback field
 * under text so the background is dark there without a full-screen overlay.
 */

const MASK_WIDTH = 192;
const PADDING = 0; // CSS px of extra darkness around each line box
const CORNER_RADIUS = 30; // CSS px

function roundedRectPath(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
    const radius = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + radius, y);
    ctx.arcTo(x + w, y, x + w, y + h, radius);
    ctx.arcTo(x + w, y + h, x, y + h, radius);
    ctx.arcTo(x, y + h, x, y, radius);
    ctx.arcTo(x, y, x + w, y, radius);
    ctx.closePath();
}

type CachedRect = {
    x: number;
    y: number;
    width: number;
    height: number;
};

let maskCanvas: HTMLCanvasElement | null = null;
let maskVersion = 0;
let cachedRects: CachedRect[] = [];
let cachedAppRoot: HTMLElement | null = null;

function ensureMaskCanvas(width: number, height: number): HTMLCanvasElement | null {
    if (typeof document === 'undefined') return null;
    if (!maskCanvas) maskCanvas = document.createElement('canvas');
    if (maskCanvas.width !== width || maskCanvas.height !== height) {
        maskCanvas.width = width;
        maskCanvas.height = height;
    }
    return maskCanvas;
}

export function getTextMaskCanvas(): HTMLCanvasElement | null {
    return maskCanvas;
}

export function getTextMaskVersion(): number {
    return maskVersion;
}

/**
 * Collect text line boxes in appRoot-local content coordinates. These stay
 * valid while scrolling, so scroll updates only redraw the cached boxes.
 */
export function rebuildTextMask(appRoot: HTMLElement) {
    const appRootRect = appRoot.getBoundingClientRect();
    const scrollTop = appRoot.scrollTop;
    const rects: CachedRect[] = [];

    if (typeof document !== 'undefined') {
        const walker = document.createTreeWalker(appRoot, NodeFilter.SHOW_TEXT);
        let node: Node | null;
        while ((node = walker.nextNode())) {
            const text = node.nodeValue;
            if (!text || !text.trim()) continue;

            const parent = node.parentElement;
            if (!parent) continue;
            if (parent.closest('.print-only')) continue;

            const style = window.getComputedStyle(parent);
            if (style.display === 'none' || style.visibility === 'hidden') continue;

            const range = document.createRange();
            range.selectNodeContents(node);
            const list = range.getClientRects();
            for (let i = 0; i < list.length; i++) {
                const r = list[i];
                if (r.width < 1 || r.height < 1) continue;
                rects.push({
                    x: r.left - appRootRect.left - PADDING,
                    y: r.top - appRootRect.top + scrollTop - PADDING,
                    width: r.width + PADDING * 2,
                    height: r.height + PADDING * 2,
                });
            }
        }
    }

    cachedRects = rects;
    cachedAppRoot = appRoot;
    drawTextMask();
}

/** Redraw the cached text boxes into the mask canvas (cheap; used on scroll). */
export function drawTextMask() {
    const appRoot = cachedAppRoot;
    if (!appRoot) return;

    const canvas = document.querySelector<HTMLCanvasElement>('.bg');
    if (!canvas) return;

    const canvasRect = canvas.getBoundingClientRect();
    if (canvasRect.width <= 0 || canvasRect.height <= 0) return;

    const appRootRect = appRoot.getBoundingClientRect();
    const width = MASK_WIDTH;
    const height = Math.max(1, Math.round(width * canvasRect.height / canvasRect.width));
    const mask = ensureMaskCanvas(width, height);
    if (!mask) return;

    const ctx = mask.getContext('2d');
    if (!ctx) return;

    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, width, height);

    // Only draw where text is not clipped by the app shell / viewport.
    const visibleLeft = Math.max(canvasRect.left, appRootRect.left, 0);
    const visibleRight = Math.min(canvasRect.right, appRootRect.right, window.innerWidth || canvasRect.right);
    const visibleTop = Math.max(canvasRect.top, appRootRect.top, 0);
    const visibleBottom = Math.min(canvasRect.bottom, appRootRect.bottom, window.innerHeight || canvasRect.bottom);
    if (visibleRight <= visibleLeft || visibleBottom <= visibleTop) {
        maskVersion++;
        return;
    }

    const scaleX = width / canvasRect.width;
    const scaleY = height / canvasRect.height;
    const scrollTop = appRoot.scrollTop;

    ctx.fillStyle = '#fff';
    for (const r of cachedRects) {
        // Convert appRoot-local content coordinates to current screen space.
        const screenX = appRootRect.left + r.x;
        const screenY = appRootRect.top + r.y - scrollTop;

        const x0 = Math.max(screenX, visibleLeft);
        const y0 = Math.max(screenY, visibleTop);
        const x1 = Math.min(screenX + r.width, visibleRight);
        const y1 = Math.min(screenY + r.height, visibleBottom);
        if (x1 <= x0 || y1 <= y0) continue;

        roundedRectPath(
            ctx,
            (x0 - canvasRect.left) * scaleX,
            (y0 - canvasRect.top) * scaleY,
            (x1 - x0) * scaleX,
            (y1 - y0) * scaleY,
            CORNER_RADIUS * (scaleX + scaleY) / 2,
        );
        ctx.fill();
    }

    maskVersion++;
}
