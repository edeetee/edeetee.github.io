precision highp float;

#pragma glslify: snoise3 = require(glsl-noise/simplex/3d)
#pragma glslify: rotate = require(glsl-rotate)
#pragma glslify: blur = require('glsl-fast-gaussian-blur')


uniform sampler2D texture;
uniform vec2 mousePos;
uniform vec2 mouseVel;
uniform float t;
uniform vec2 aspect;
varying vec2 uv;
uniform bool pressed;
uniform float speed;
uniform vec2 res;
uniform float hyperdrive;
uniform sampler2D textMask;
uniform float maskStrength;

#define PI 3.1415926538

vec2 snoise32(vec3 pos){
    return vec2(snoise3(pos), snoise3(pos+vec3(99.40139)));
}

float hash21(vec2 p) {
    vec3 p3 = fract(vec3(p.xyx) * 0.1031);
    p3 += dot(p3, p3.yzx + 33.33);
    return fract((p3.x + p3.y) * p3.z);
}

void main () {
    vec2 mouseDist = (uv-mousePos)*aspect;
    float mouseLength = length(mouseDist)*1.0;
    float mouseStrength = pow(max(1.0-mouseLength*1.0, 0.0), 4.0);

    vec2 aspectUv = uv*aspect;

    float rotation = pressed ? PI+PI*hyperdrive : PI;
    vec2 rotatedMouseDist = rotate(mouseDist, rotation);

    vec2 mouseForceDir = normalize(rotatedMouseDist)* (pressed ? 5.0 : 3.0);
    vec2 mouseUvOffset = (mouseForceDir+mouseVel*130.0)*mouseStrength*0.3;

    vec2 centerness = rotate(uv-0.5, PI*hyperdrive*0.25);
    vec2 hyperdriveOffset = pow(max(1.0-length(centerness), 0.0), 0.5)*normalize(-centerness)*max(3.0, hyperdrive)*0.8;

    vec2 textureOffset = vec2(0.0, 0.0);
    textureOffset += mouseUvOffset;
    textureOffset += snoise32(vec3(aspectUv*1.1232, t*0.2));

    if(pressed)
        textureOffset += hyperdriveOffset;

    vec2 textureUV = uv+textureOffset*0.001*speed;

    vec4 textureColor;
    if((textureUV.x < 0.0 || 1.0 < textureUV.x) && (textureUV.y < 0.0 || 1.0 < textureUV.y))
        textureColor = vec4(textureUV, 0, 1);
    else
        textureColor = blur(texture, textureUV, res, normalize(textureOffset)*max(0.3, min(1.0, length(textureOffset))));

    vec2 outUv = textureColor.xy;
    outUv += pow(snoise32(vec3(uv*res*0.31232+vec2(1234.1232), t*8.323)), vec2(4.0))
        *0.08
        *speed;
        // *(1.0+1.0*pow(snoise3(vec3(aspectUv*0.8312, t*0.2581232)), 2.0) + pow(mouseStrength, 100.0)*1.5);

    //alpha starts at 0
    outUv = mix(uv, outUv, (1.0-0.03*speed)*textureColor.a);

    // Text mask is drawn top-down in screen space, so flip v to match the
    // WebGL uv (which has y up). Pull the fluid back to rest under text:
    // zero displacement means zero output brightness there, while the fluid
    // outside the mask keeps moving normally.
    float textMaskValue = texture2D(textMask, vec2(uv.x, 1.0 - uv.y)).r;
    // Break the mask up with animated random speckle so occasional fluid
    // features leak through the darkened text area instead of it being
    // uniformly masked.
    // One random sample per buffer pixel (same pixel space as the rest of the
    // shader), re-randomised every rendered frame.
    vec2 pixel = floor(uv * res);
    // Keep the seed small: t includes a large time offset, and feeding huge
    // coordinates into a hash loses float precision and collapses the noise.
    float noiseFrame = mod(floor(t * 60.0), 512.0);
    float randomPixel = hash21(pixel + vec2(noiseFrame * 1.37, noiseFrame * 0.71));
    // Binary random masking: maskStrength is the probability of a pixel
    // being masked (0 = 0%, 0.5 = 50%, 1 = 100%).
    float maskProbability = clamp(maskStrength, 0.0, 1.0);
    float masked = step(1.0 - maskProbability, randomPixel);
    float textMaskAmount = textMaskValue * masked;
    outUv = mix(outUv, uv, textMaskAmount);

    gl_FragColor = vec4(outUv, 0, 1);
}
