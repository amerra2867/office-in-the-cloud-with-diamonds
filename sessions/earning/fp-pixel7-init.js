/*
 * fp-pixel7-init.js — browser-side consistency patch for the Discord register flow.
 *
 * Inject BEFORE any page script runs:
 *     await ctx.addInitScript({ path: '/home/isomux/earning/fp-pixel7-init.js' });
 *
 * Companion (Chrome flags + UA/UA-CH override): see fp-pixel7.js
 *
 * What it fixes, and why each value is the right one:
 *   navigator.platform           -> "Linux armv8l"   (Android Chrome; we were "Linux x86_64")
 *   navigator.hardwareConcurrency -> 8               (Tensor G2 has 8 cores; we were 4)
 *   navigator.maxTouchPoints     -> 5                (Pixel 7 multi-touch; we were 1)
 *   WebGL UNMASKED vendor/renderer -> Google Inc. (ARM) / ANGLE (ARM, Mali-G710, ...)
 *   WebGL MAX_TEXTURE_SIZE      -> 16384            (flagship; SwiftShader says 8192)
 *
 * Deliberately NOT patched:
 *   gl.getParameter(VENDOR) / (RENDERER) — Chrome reports the masked strings
 *   "WebKit" / "WebKit WebGL" on every platform, including real Android. Overriding
 *   those would CREATE a contradiction instead of removing one.
 *   shader precision formats — SwiftShader already reports fp16 mediump (15/15/10)
 *   and fp32 highp (127/127/23), which is what mobile hardware reports.
 *
 * hCaptcha reads these directly (params 103, 602, 2401, 2402, 2403, 2501, 2702).
 */
(() => {
  'use strict';

  const UNMASKED_VENDOR = 'Google Inc. (ARM)';
  const UNMASKED_RENDERER = 'ANGLE (ARM, Mali-G710, OpenGL ES 3.2)';
  const MAX_TEXTURE_SIZE = 16384;

  const define = (obj, prop, value) => {
    try {
      Object.defineProperty(obj, prop, {
        get: () => value,
        configurable: true,
        enumerable: true,
      });
      return true;
    } catch (e) {
      return false;
    }
  };

  define(Navigator.prototype, 'platform', 'Linux armv8l');
  define(Navigator.prototype, 'hardwareConcurrency', 8);
  define(Navigator.prototype, 'maxTouchPoints', 5);

  const UNMASKED_VENDOR_WEBGL = 0x9245;
  const UNMASKED_RENDERER_WEBGL = 0x9246;
  const GL_MAX_TEXTURE_SIZE = 0x0d33;

  // WebGL context objects are not always extensible, so never mark them with a
  // property — a throwing defineProperty used to abort the whole patch.
  const patched = new WeakSet();

  const patchContext = (ctx) => {
    if (!ctx || patched.has(ctx) || typeof ctx.getParameter !== 'function') return ctx;
    patched.add(ctx);

    const origGetParameter = ctx.getParameter.bind(ctx);
    ctx.getParameter = function (p) {
      if (p === UNMASKED_VENDOR_WEBGL) return UNMASKED_VENDOR;
      if (p === UNMASKED_RENDERER_WEBGL) return UNMASKED_RENDERER;
      if (p === GL_MAX_TEXTURE_SIZE) return MAX_TEXTURE_SIZE;
      return origGetParameter(p);
    };
    return ctx;
  };

  const origGetContext = HTMLCanvasElement.prototype.getContext;
  HTMLCanvasElement.prototype.getContext = function (type, attrs) {
    const ctx = origGetContext.call(this, type, attrs);
    if (ctx && (type === 'webgl' || type === 'webgl2' || type === 'experimental-webgl')) {
      return patchContext(ctx);
    }
    return ctx;
  };
})();
