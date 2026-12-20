precision highp float;

uniform sampler2D texture;

varying vec2 uv;

// Straight copy of the feedback field, used to carry the accumulated state into
// framebuffers of a new size so a window resize doesn't restart the animation.
void main () {
    gl_FragColor = texture2D(texture, uv);
}
