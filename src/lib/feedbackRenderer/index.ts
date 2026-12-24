import { DefaultContext, Framebuffer2D, Regl, Texture2D } from "regl";
import type { FrameInfo } from "../CanvasRenderer";
import { getTextMaskCanvas, getTextMaskVersion } from "../textMask";

import feedbackUvFrag from "./feedback_uv.frag"
import outputFrag from "./output.frag"
import copyFrag from "./copy.frag"

interface MouseMoveListener{
    (x: number, y: number): void
}

interface PressListener{
    (pressed: boolean): void
}

type FramebufferPass = { source: Framebuffer2D, target: Framebuffer2D };
type SamplePass = { source: Framebuffer2D };

const fullscreenVertShader = `
precision highp float;
attribute vec2 position;
varying vec2 uv;
void main () {
    uv = position;
    gl_Position = vec4(2.0 * position - 1.0, 0, 1);
}`

//http://stack.gl/packages/#hughsk/glsl-noise

const fullscreenVertPositions = [
    -2, 0,
    0, -2,
    2, 2]

const expectedFramePeriod = 1000 / 60;

/** mousemove/lag limit, in uv units per expected frame */
const MOUSE_LAG_LIMIT = expectedFramePeriod * 2;

export const FeedbackRenderer: (regl: Regl) => {onFrame: (frame: FrameInfo) => void, onPress: PressListener, onMove: MouseMoveListener} = (regl: Regl) => {
    // pointer state lives in plain numbers: no allocation per event or per frame
    let targetX = -1, targetY = -1
    let lagX = -1, lagY = -1
    let firstMouse = true

    let lastMousePress = 0;

    let lastTime = 0;
    let framePeriod = expectedFramePeriod;
    let aspect = 1;
    let pressed = false;

    let sizeX = 0, sizeY = 0;

    // ping-pong pair: the feedback pass reads one framebuffer and writes the other,
    // then the roles swap. This replaces the old render-then-copy-to-a-texture pass.
    // The colour attachment must be a nearest-filtered float texture: the blur in
    // the shader does its own taps, and linear filtering of float textures is not
    // available on most devices (it silently samples black without the extension).
    const makeFramebuffer = (width: number, height: number) => regl.framebuffer({
        color: regl.texture({
            type: "float",
            min: "nearest",
            mag: "nearest",
            wrap: "clamp",
            width,
            height,
        }),
        depthStencil: false,
    })
    const framebuffers = [makeFramebuffer(1, 1), makeFramebuffer(1, 1)]
    let sourceIndex = 0

    // uniform values are cached arrays mutated in place so a draw allocates nothing
    const mousePos = [-1, -1]
    const mouseVel = [0, 0]
    const aspectVec = [1, 1]
    const res = [0, 0]
    const cssRes = [1, 1]

    const timestamp = (Date.now() / 1000) % 1000;

    const fullscreenQuad = regl({
      attributes: {
        position: fullscreenVertPositions,
      },
      vert: fullscreenVertShader,
      uniforms: {
        aspect: () => aspectVec,
        mousePos: () => mousePos,
        mouseVel: () => mouseVel,
        pressed: () => pressed,
        res: () => res,
        hyperdrive: () => lastTime - lastMousePress,
        speed: framePeriod / expectedFramePeriod * 0.8,
        t: ({ time }) => time + timestamp,
      },
      count: 3,
    });

    // The passes take their framebuffers as props, so swapping in a new pair on a
    // resize doesn't recompile any shaders. They are always drawn inside
    // `fullscreenQuad`, which supplies the vertex stage and the shared uniforms.
    const maskTexture = regl.texture({
      width: 1,
      height: 1,
      data: new Uint8Array([0, 0, 0, 255]),
      mag: "linear",
      min: "linear",
      wrap: "clamp",
    });
    let maskVersion = -1;

    const processFeedback = regl<{ texture: Framebuffer2D, textMask: Texture2D, maskStrength: number, cssRes: number[] }, Record<string, never>, FramebufferPass>({
      frag: feedbackUvFrag,

      uniforms: {
        texture: (_ctx: DefaultContext, props: FramebufferPass | SamplePass) => props.source,
        textMask: maskTexture,
        maskStrength: 0.9,
        cssRes: cssRes,
      },

      framebuffer: (_ctx: DefaultContext, props: FramebufferPass) => props.target,
    });

    const processOutput = regl<{ texture: Framebuffer2D }, Record<string, never>, SamplePass>({
      frag: outputFrag,

      uniforms: {
        texture: (_ctx: DefaultContext, props: FramebufferPass | SamplePass) => props.source,
      },
    });

    const copyField = regl<{ texture: Framebuffer2D }, Record<string, never>, FramebufferPass>({
      frag: copyFrag,

      uniforms: {
        texture: (_ctx: DefaultContext, props: FramebufferPass | SamplePass) => props.source,
      },

      framebuffer: (_ctx: DefaultContext, props: FramebufferPass) => props.target,
    });

    // props objects are reused so a frame allocates nothing
    const feedbackProps: FramebufferPass = { source: framebuffers[0], target: framebuffers[1] }
    const outputProps: SamplePass = { source: framebuffers[0] }
    const copyProps: FramebufferPass = { source: framebuffers[0], target: framebuffers[1] }

    /**
     * Move the field into framebuffers of a new size. The accumulated state is
     * copied across (scaled by the GPU) rather than cleared, so resizing the
     * window or stepping the resolution ladder doesn't restart the animation.
     */
    function resize(width: number, height: number) {
        const next = [makeFramebuffer(width, height), makeFramebuffer(width, height)]

        if (sizeX === 0 || sizeY === 0) {
            // first frame: start from zeroed alpha so the field ramps in
            regl.clear({ framebuffer: next[0], color: [0, 0, 0, 0] })
            regl.clear({ framebuffer: next[1], color: [0, 0, 0, 0] })
        } else {
            fullscreenQuad(() => {
                for (let i = 0; i < 2; i++) {
                    copyProps.source = framebuffers[i]
                    copyProps.target = next[i]
                    copyField(copyProps)
                }
            })
        }

        for (const fb of framebuffers) fb.destroy()
        framebuffers[0] = next[0]
        framebuffers[1] = next[1]

        sizeX = width
        sizeY = height
        aspect = width / height
        aspectVec[0] = aspect
        res[0] = width
        res[1] = height
    }

    return {
      onMove: (x, y) => {
        targetX = x;
        targetY = y;
        if (firstMouse) {
          lagX = x;
          lagY = y;
          firstMouse = false;
        }
      },

      onPress: (pressedState) => {
        pressed = pressedState;
        lastMousePress = lastTime;
      },

      onFrame: ({ viewportHeight, viewportWidth, time, cssWidth, cssHeight }) => {
        cssRes[0] = cssWidth;
        cssRes[1] = cssHeight;
        framePeriod = lastTime === 0 ? expectedFramePeriod : time - lastTime;
        lastTime = time;

        //limit mouse speed, divided by aspect on x to match the shader's aspect scaling
        let diffX = targetX - lagX;
        let diffY = targetY - lagY;
        const dist = Math.hypot(diffX, diffY);
        if (dist > MOUSE_LAG_LIMIT) {
          const k = MOUSE_LAG_LIMIT / dist;
          diffX *= k;
          diffY *= k;
        }
        lagX += diffX / aspect;
        lagY += diffY;

        mousePos[0] = targetX;
        mousePos[1] = targetY;
        mouseVel[0] = lagX - targetX;
        mouseVel[1] = lagY - targetY;

        // resize on any change of viewport size, in either direction
        if (sizeX !== viewportWidth || sizeY !== viewportHeight) {
          resize(viewportWidth, viewportHeight);
        }

        const version = getTextMaskVersion();
        if (version !== maskVersion) {
          const mask = getTextMaskCanvas();
          if (mask) {
            maskTexture({
              width: mask.width,
              height: mask.height,
              data: mask,
              mag: "linear",
              min: "linear",
              wrap: "clamp",
            });
          }
          maskVersion = version;
        }

        fullscreenQuad(() => {
          feedbackProps.source = framebuffers[sourceIndex];
          feedbackProps.target = framebuffers[1 - sourceIndex];
          processFeedback(feedbackProps);

          sourceIndex = 1 - sourceIndex;

          outputProps.source = framebuffers[sourceIndex];
          processOutput(outputProps);
        });
      },
    };
}
