import {
  computeAspectCrop,
  computeCropToNumericAspect,
  hexToRgbNormalized,
} from "../utils/cropMath";
import { COMPOSITE_FRAG } from "./shaders/composite.frag";
import { BLUR_FRAG, FULLSCREEN_VERT, PREGRADE_FRAG } from "./shaders/pregrade.frag";
import type {
  BlendBorderMode,
  BlendMergeStyle,
  ColorMode,
  GroutMode,
  InteractionMode,
  StudioParams,
  TelemetryStats,
  TileShape,
} from "./types";

const SHAPE_TO_INT: Record<TileShape, number> = {
  square: 0,
  circle: 1,
  hex: 2,
  triangle: 3,
  diamond: 4,
  voronoi: 5,
  cross: 6,
  pill: 7,
};

const GROUT_TO_INT: Record<GroutMode, number> = {
  solid: 0,
  blurred: 1,
  transparent: 2,
};

const COLOR_MODE_TO_INT: Record<ColorMode, number> = {
  full: 0,
  grayscale: 1,
  duotone: 2,
  matrix: 3,
  amber: 4,
  thermal: 5,
};

const INTERACT_TO_INT: Record<InteractionMode, number> = {
  off: 0,
  push: 1,
  attract: 2,
};

const MERGE_STYLE_TO_INT: Record<BlendMergeStyle, number> = {
  halftone: 0,
  split: 1,
  blend: 2,
};

const BORDER_MODE_TO_INT: Record<BlendBorderMode, number> = {
  straight: 0,
  "random-steps": 1,
  "organic-noise": 2,
  wave: 3,
  radial: 4,
  luminance: 5,
};

function compileShader(gl: WebGL2RenderingContext, type: number, source: string): WebGLShader {
  const shader = gl.createShader(type);
  if (!shader) {
    throw new Error("Failed to allocate WebGL2 shader.");
  }
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    const info = gl.getShaderInfoLog(shader) ?? "Unknown shader compile error";
    gl.deleteShader(shader);
    throw new Error(`Shader compilation failed: ${info}`);
  }
  return shader;
}

function createProgram(
  gl: WebGL2RenderingContext,
  vertSrc: string,
  fragSrc: string,
): WebGLProgram {
  const vs = compileShader(gl, gl.VERTEX_SHADER, vertSrc);
  const fs = compileShader(gl, gl.FRAGMENT_SHADER, fragSrc);
  const program = gl.createProgram();
  if (!program) {
    throw new Error("Failed to create WebGL2 program.");
  }
  gl.attachShader(program, vs);
  gl.attachShader(program, fs);
  gl.linkProgram(program);
  gl.deleteShader(vs);
  gl.deleteShader(fs);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    const info = gl.getProgramInfoLog(program) ?? "Unknown program link error";
    gl.deleteProgram(program);
    throw new Error(`Program link failed: ${info}`);
  }
  return program;
}

interface FboTarget {
  fbo: WebGLFramebuffer;
  tex: WebGLTexture;
  width: number;
  height: number;
  mipmapped: boolean;
}

function createFboTarget(
  gl: WebGL2RenderingContext,
  width: number,
  height: number,
  mipmapped: boolean,
): FboTarget {
  const tex = gl.createTexture();
  const fbo = gl.createFramebuffer();
  if (!tex || !fbo) {
    throw new Error("Failed to allocate WebGL2 framebuffer resources.");
  }
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, width, height, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
  gl.texParameteri(
    gl.TEXTURE_2D,
    gl.TEXTURE_MIN_FILTER,
    mipmapped ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR,
  );
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);

  gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);

  return { fbo, tex, width, height, mipmapped };
}

function resizeFboTarget(gl: WebGL2RenderingContext, target: FboTarget, width: number, height: number) {
  if (target.width === width && target.height === height) return;
  target.width = width;
  target.height = height;
  gl.bindTexture(gl.TEXTURE_2D, target.tex);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, width, height, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
}

function initPlaceholderTexture(gl: WebGL2RenderingContext, tex: WebGLTexture) {
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.texImage2D(
    gl.TEXTURE_2D,
    0,
    gl.RGBA,
    1,
    1,
    0,
    gl.RGBA,
    gl.UNSIGNED_BYTE,
    new Uint8Array([18, 18, 18, 255]),
  );
}

export class MosaicRenderer {
  private canvas: HTMLCanvasElement;
  private gl: WebGL2RenderingContext;
  private vao: WebGLVertexArrayObject;

  private pregradeProgram: WebGLProgram;
  private blurProgram: WebGLProgram;
  private compositeProgram: WebGLProgram;

  private sourceTex: WebGLTexture;
  private sourceTexB: WebGLTexture;
  private gradedTarget: FboTarget;
  private blurTargetA: FboTarget;
  private blurTargetB: FboTarget;

  private sourceElement: TexImageSource | null = null;
  private sourceWidth = 1080;
  private sourceHeight = 1350;
  private isLiveVideo = false;
  private mirrorX = false;

  private secondaryElement: TexImageSource | null = null;
  private secondaryWidth = 1080;
  private secondaryHeight = 1350;

  private params: StudioParams;
  private compareRaw = false;
  private pointerUv: [number, number] = [0.5, 0.5];
  private pointerActive = false;

  private rafId: number | null = null;
  private needsRender = true;
  private frameTimestamps: number[] = [];
  private onTelemetry?: (stats: TelemetryStats) => void;
  private lastTelemetryEmit = 0;
  private destroyed = false;

  constructor(
    canvas: HTMLCanvasElement,
    initialParams: StudioParams,
    onTelemetry?: (stats: TelemetryStats) => void,
  ) {
    this.canvas = canvas;
    this.params = initialParams;
    this.onTelemetry = onTelemetry;

    const gl = canvas.getContext("webgl2", {
      alpha: true,
      premultipliedAlpha: false,
      antialias: false,
      depth: false,
      stencil: false,
      powerPreference: "high-performance",
    });

    if (!gl) {
      throw new Error("WebGL2 is not available in this browser.");
    }
    this.gl = gl;

    const vao = gl.createVertexArray();
    const sourceTex = gl.createTexture();
    const sourceTexB = gl.createTexture();
    if (!vao || !sourceTex || !sourceTexB) {
      throw new Error("Failed to initialize WebGL2 state.");
    }
    this.vao = vao;
    this.sourceTex = sourceTex;
    this.sourceTexB = sourceTexB;

    initPlaceholderTexture(gl, sourceTex);
    initPlaceholderTexture(gl, sourceTexB);

    this.pregradeProgram = createProgram(gl, FULLSCREEN_VERT, PREGRADE_FRAG);
    this.blurProgram = createProgram(gl, FULLSCREEN_VERT, BLUR_FRAG);
    this.compositeProgram = createProgram(gl, FULLSCREEN_VERT, COMPOSITE_FRAG);

    this.gradedTarget = createFboTarget(gl, 64, 64, true);
    this.blurTargetA = createFboTarget(gl, 32, 32, false);
    this.blurTargetB = createFboTarget(gl, 32, 32, false);

    this.startLoop();
  }

  public setSource(
    source: TexImageSource,
    width: number,
    height: number,
    options?: { isLiveVideo?: boolean; mirrorX?: boolean },
  ) {
    this.sourceElement = source;
    this.sourceWidth = Math.max(2, width);
    this.sourceHeight = Math.max(2, height);
    this.isLiveVideo = Boolean(options?.isLiveVideo);
    this.mirrorX = Boolean(options?.mirrorX);

    if (!this.isLiveVideo) {
      this.uploadTexture(this.sourceTex, this.sourceElement);
    }
    this.requestRender();
  }

  public setSecondarySource(source: TexImageSource | null, width: number, height: number) {
    this.secondaryElement = source;
    this.secondaryWidth = Math.max(2, width);
    this.secondaryHeight = Math.max(2, height);
    if (source) {
      this.uploadTexture(this.sourceTexB, source);
    }
    this.requestRender();
  }

  public setParams(params: StudioParams) {
    this.params = params;
    this.requestRender();
  }

  public setCompareRaw(compare: boolean) {
    if (this.compareRaw === compare) return;
    this.compareRaw = compare;
    this.requestRender();
  }

  public setPointer(uvX: number, uvY: number, active: boolean) {
    this.pointerUv = [uvX, 1 - uvY];
    this.pointerActive = active;
    if (this.params.interaction.mode !== "off") {
      this.requestRender();
    }
  }

  public requestRender() {
    this.needsRender = true;
  }

  private uploadTexture(tex: WebGLTexture, element: TexImageSource) {
    const gl = this.gl;
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, 0);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, element);
  }

  private startLoop() {
    const tick = (now: number) => {
      if (this.destroyed) return;
      if (this.isLiveVideo && this.sourceElement instanceof HTMLVideoElement) {
        if (this.sourceElement.readyState >= 2) {
          if (
            this.sourceElement.videoWidth > 0 &&
            this.sourceElement.videoHeight > 0
          ) {
            this.sourceWidth = this.sourceElement.videoWidth;
            this.sourceHeight = this.sourceElement.videoHeight;
          }
          this.uploadTexture(this.sourceTex, this.sourceElement);
          this.needsRender = true;
        }
      }

      if (this.needsRender) {
        this.needsRender = false;
        const previewMaxEdge = window.innerWidth < 768 ? 1280 : 1680;
        const stats = this.executePipeline(previewMaxEdge, true);
        this.recordTelemetry(now, stats);
      }

      this.rafId = requestAnimationFrame(tick);
    };
    this.rafId = requestAnimationFrame(tick);
  }

  private recordTelemetry(
    now: number,
    dims: { width: number; height: number; tilesEstimate: number },
  ) {
    this.frameTimestamps.push(now);
    while (this.frameTimestamps.length > 0 && now - this.frameTimestamps[0] > 1000) {
      this.frameTimestamps.shift();
    }
    if (this.onTelemetry && now - this.lastTelemetryEmit > 180) {
      this.lastTelemetryEmit = now;
      this.onTelemetry({
        fps: this.isLiveVideo ? Math.min(60, this.frameTimestamps.length) : 60,
        tilesEstimate: dims.tilesEstimate,
        outputWidth: dims.width,
        outputHeight: dims.height,
      });
    }
  }

  private executePipeline(
    maxEdge: number,
    previewChecker: boolean,
  ): { width: number; height: number; tilesEstimate: number } {
    const gl = this.gl;
    const { aspectRatio, mosaic, grout, color, interaction, blend } = this.params;
    const crop = computeAspectCrop(this.sourceWidth, this.sourceHeight, aspectRatio, maxEdge);
    const outW = crop.outputWidth;
    const outH = crop.outputHeight;
    const outAspect = outW / Math.max(1, outH);
    const cropB = computeCropToNumericAspect(
      this.secondaryWidth,
      this.secondaryHeight,
      outAspect,
    );

    const shortEdge = Math.min(outW, outH);
    const tileSizePx = Math.max(4, (mosaic.tileSize / 1000) * shortEdge);
    const mosaicAngleRad = (mosaic.angle * Math.PI) / 180;
    const blendActive = blend.enabled && this.secondaryElement !== null;

    if (this.canvas.width !== outW || this.canvas.height !== outH) {
      this.canvas.width = outW;
      this.canvas.height = outH;
    }

    resizeFboTarget(gl, this.gradedTarget, outW, outH);
    const blurW = Math.max(16, Math.round(outW * 0.35));
    const blurH = Math.max(16, Math.round(outH * 0.35));
    resizeFboTarget(gl, this.blurTargetA, blurW, blurH);
    resizeFboTarget(gl, this.blurTargetB, blurW, blurH);

    gl.bindVertexArray(this.vao);

    // PASS 1: Aspect crop + V2 Dual-Image Halftone/Borderline Merge + Coupled Tone/Posterize
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.gradedTarget.fbo);
    gl.viewport(0, 0, outW, outH);
    gl.useProgram(this.pregradeProgram);

    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.sourceTex);
    gl.uniform1i(gl.getUniformLocation(this.pregradeProgram, "u_sourceTex"), 0);

    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, this.sourceTexB);
    gl.uniform1i(gl.getUniformLocation(this.pregradeProgram, "u_sourceTexB"), 1);

    gl.uniform2f(gl.getUniformLocation(this.pregradeProgram, "u_cropOffset"), crop.offsetX, crop.offsetY);
    gl.uniform2f(gl.getUniformLocation(this.pregradeProgram, "u_cropScale"), crop.scaleX, crop.scaleY);
    gl.uniform2f(gl.getUniformLocation(this.pregradeProgram, "u_cropOffsetB"), cropB.offsetX, cropB.offsetY);
    gl.uniform2f(gl.getUniformLocation(this.pregradeProgram, "u_cropScaleB"), cropB.scaleX, cropB.scaleY);
    gl.uniform1i(gl.getUniformLocation(this.pregradeProgram, "u_mirrorX"), this.mirrorX ? 1 : 0);

    gl.uniform2f(gl.getUniformLocation(this.pregradeProgram, "u_resolution"), outW, outH);
    gl.uniform1f(gl.getUniformLocation(this.pregradeProgram, "u_tileSizePx"), tileSizePx);
    gl.uniform1f(gl.getUniformLocation(this.pregradeProgram, "u_mosaicAngleRad"), mosaicAngleRad);

    gl.uniform1i(gl.getUniformLocation(this.pregradeProgram, "u_blendEnabled"), blendActive ? 1 : 0);
    gl.uniform1i(
      gl.getUniformLocation(this.pregradeProgram, "u_mergeStyle"),
      MERGE_STYLE_TO_INT[blend.mergeStyle],
    );
    gl.uniform1i(
      gl.getUniformLocation(this.pregradeProgram, "u_borderMode"),
      BORDER_MODE_TO_INT[blend.borderMode],
    );
    gl.uniform1f(gl.getUniformLocation(this.pregradeProgram, "u_blendPosition"), blend.position);
    gl.uniform1f(gl.getUniformLocation(this.pregradeProgram, "u_blendFeather"), blend.feather);
    gl.uniform1f(
      gl.getUniformLocation(this.pregradeProgram, "u_blendAngleRad"),
      (blend.angle * Math.PI) / 180,
    );
    gl.uniform1f(gl.getUniformLocation(this.pregradeProgram, "u_blendRandomness"), blend.randomness);
    gl.uniform1f(gl.getUniformLocation(this.pregradeProgram, "u_blendSeed"), blend.seed);

    gl.uniform1f(gl.getUniformLocation(this.pregradeProgram, "u_brightness"), color.brightness);
    gl.uniform1f(gl.getUniformLocation(this.pregradeProgram, "u_contrast"), color.contrast);
    gl.uniform1f(gl.getUniformLocation(this.pregradeProgram, "u_saturation"), color.saturation);
    gl.uniform1f(gl.getUniformLocation(this.pregradeProgram, "u_warmth"), color.warmth);
    gl.uniform1f(gl.getUniformLocation(this.pregradeProgram, "u_hueShift"), color.hueShift);
    gl.uniform1f(gl.getUniformLocation(this.pregradeProgram, "u_colorLevels"), color.colorLevels);
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    gl.bindTexture(gl.TEXTURE_2D, this.gradedTarget.tex);
    gl.generateMipmap(gl.TEXTURE_2D);

    // PASS 2: Separable Gaussian blur pyramid
    gl.useProgram(this.blurProgram);
    gl.uniform1i(gl.getUniformLocation(this.blurProgram, "u_inputTex"), 0);
    const blurRadiusScale = 1.0 + grout.blurStrength * 2.2 + mosaic.softness * 1.4;

    gl.bindFramebuffer(gl.FRAMEBUFFER, this.blurTargetA.fbo);
    gl.viewport(0, 0, blurW, blurH);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.gradedTarget.tex);
    gl.uniform2f(gl.getUniformLocation(this.blurProgram, "u_direction"), blurRadiusScale, 0);
    gl.uniform2f(gl.getUniformLocation(this.blurProgram, "u_texelSize"), 1 / blurW, 1 / blurH);
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    gl.bindFramebuffer(gl.FRAMEBUFFER, this.blurTargetB.fbo);
    gl.bindTexture(gl.TEXTURE_2D, this.blurTargetA.tex);
    gl.uniform2f(gl.getUniformLocation(this.blurProgram, "u_direction"), 0, blurRadiusScale);
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    gl.bindFramebuffer(gl.FRAMEBUFFER, this.blurTargetA.fbo);
    gl.bindTexture(gl.TEXTURE_2D, this.blurTargetB.tex);
    gl.uniform2f(gl.getUniformLocation(this.blurProgram, "u_direction"), blurRadiusScale * 1.35, 0);
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    gl.bindFramebuffer(gl.FRAMEBUFFER, this.blurTargetB.fbo);
    gl.bindTexture(gl.TEXTURE_2D, this.blurTargetA.tex);
    gl.uniform2f(gl.getUniformLocation(this.blurProgram, "u_direction"), 0, blurRadiusScale * 1.35);
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    // PASS 3: Shape SDF + Neighbor Color-Similarity Bridging + Grout + Output Color FX
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, outW, outH);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.useProgram(this.compositeProgram);

    const tilesEstimate = Math.max(
      1,
      Math.round((outW / tileSizePx) * (outH / tileSizePx)),
    );

    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.gradedTarget.tex);
    gl.uniform1i(gl.getUniformLocation(this.compositeProgram, "u_gradedTex"), 0);

    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, this.blurTargetB.tex);
    gl.uniform1i(gl.getUniformLocation(this.compositeProgram, "u_blurTex"), 1);

    gl.activeTexture(gl.TEXTURE2);
    gl.bindTexture(gl.TEXTURE_2D, this.sourceTex);
    gl.uniform1i(gl.getUniformLocation(this.compositeProgram, "u_rawSourceTex"), 2);

    gl.activeTexture(gl.TEXTURE3);
    gl.bindTexture(gl.TEXTURE_2D, this.sourceTexB);
    gl.uniform1i(gl.getUniformLocation(this.compositeProgram, "u_rawSourceTexB"), 3);

    gl.uniform2f(gl.getUniformLocation(this.compositeProgram, "u_resolution"), outW, outH);
    gl.uniform2f(gl.getUniformLocation(this.compositeProgram, "u_cropOffset"), crop.offsetX, crop.offsetY);
    gl.uniform2f(gl.getUniformLocation(this.compositeProgram, "u_cropScale"), crop.scaleX, crop.scaleY);
    gl.uniform2f(gl.getUniformLocation(this.compositeProgram, "u_cropOffsetB"), cropB.offsetX, cropB.offsetY);
    gl.uniform2f(gl.getUniformLocation(this.compositeProgram, "u_cropScaleB"), cropB.scaleX, cropB.scaleY);
    gl.uniform1i(gl.getUniformLocation(this.compositeProgram, "u_mirrorX"), this.mirrorX ? 1 : 0);
    gl.uniform1i(gl.getUniformLocation(this.compositeProgram, "u_blendEnabled"), blendActive ? 1 : 0);

    gl.uniform1i(gl.getUniformLocation(this.compositeProgram, "u_shape"), SHAPE_TO_INT[mosaic.shape]);
    gl.uniform1f(gl.getUniformLocation(this.compositeProgram, "u_tileSizePx"), tileSizePx);
    gl.uniform1f(gl.getUniformLocation(this.compositeProgram, "u_gap"), mosaic.gap);
    gl.uniform1f(
      gl.getUniformLocation(this.compositeProgram, "u_connectThreshold"),
      mosaic.connectThreshold,
    );
    gl.uniform1f(gl.getUniformLocation(this.compositeProgram, "u_softness"), mosaic.softness);
    gl.uniform1f(
      gl.getUniformLocation(this.compositeProgram, "u_cornerRounding"),
      mosaic.cornerRounding,
    );
    gl.uniform1f(
      gl.getUniformLocation(this.compositeProgram, "u_halftoneScale"),
      mosaic.halftoneScale,
    );
    gl.uniform1f(gl.getUniformLocation(this.compositeProgram, "u_angleRad"), mosaicAngleRad);
    gl.uniform1f(gl.getUniformLocation(this.compositeProgram, "u_jitter"), mosaic.jitter);

    const groutRgb = hexToRgbNormalized(grout.color);
    gl.uniform1i(gl.getUniformLocation(this.compositeProgram, "u_groutMode"), GROUT_TO_INT[grout.mode]);
    gl.uniform3f(
      gl.getUniformLocation(this.compositeProgram, "u_groutColor"),
      groutRgb[0],
      groutRgb[1],
      groutRgb[2],
    );
    gl.uniform1i(
      gl.getUniformLocation(this.compositeProgram, "u_previewChecker"),
      previewChecker ? 1 : 0,
    );

    const shadowRgb = hexToRgbNormalized(color.duotoneShadow);
    const highlightRgb = hexToRgbNormalized(color.duotoneHighlight);
    gl.uniform1f(gl.getUniformLocation(this.compositeProgram, "u_colorLevels"), color.colorLevels);
    gl.uniform1i(
      gl.getUniformLocation(this.compositeProgram, "u_colorMode"),
      COLOR_MODE_TO_INT[color.colorMode],
    );
    gl.uniform3f(
      gl.getUniformLocation(this.compositeProgram, "u_duotoneShadow"),
      shadowRgb[0],
      shadowRgb[1],
      shadowRgb[2],
    );
    gl.uniform3f(
      gl.getUniformLocation(this.compositeProgram, "u_duotoneHighlight"),
      highlightRgb[0],
      highlightRgb[1],
      highlightRgb[2],
    );
    gl.uniform1i(gl.getUniformLocation(this.compositeProgram, "u_invert"), color.invert ? 1 : 0);
    gl.uniform1f(gl.getUniformLocation(this.compositeProgram, "u_tileGlow"), color.tileGlow);
    gl.uniform1f(gl.getUniformLocation(this.compositeProgram, "u_vignette"), color.vignette);
    gl.uniform1f(gl.getUniformLocation(this.compositeProgram, "u_mix"), color.mix);
    gl.uniform1i(
      gl.getUniformLocation(this.compositeProgram, "u_compareRaw"),
      this.compareRaw ? 1 : 0,
    );

    gl.uniform1i(
      gl.getUniformLocation(this.compositeProgram, "u_interactMode"),
      INTERACT_TO_INT[interaction.mode],
    );
    gl.uniform2f(
      gl.getUniformLocation(this.compositeProgram, "u_pointerUv"),
      this.pointerUv[0],
      this.pointerUv[1],
    );
    gl.uniform1i(
      gl.getUniformLocation(this.compositeProgram, "u_pointerActive"),
      this.pointerActive ? 1 : 0,
    );
    gl.uniform1f(
      gl.getUniformLocation(this.compositeProgram, "u_interactStrength"),
      interaction.strength,
    );
    gl.uniform1f(
      gl.getUniformLocation(this.compositeProgram, "u_interactRadius"),
      interaction.radius,
    );

    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.bindVertexArray(null);

    return { width: outW, height: outH, tilesEstimate };
  }

  public async exportHighResBlob(
    format: "image/png" | "image/jpeg",
    maxEdge = 4096,
  ): Promise<{ blob: Blob; width: number; height: number }> {
    const prevCompare = this.compareRaw;
    this.compareRaw = false;

    const { width, height } = this.executePipeline(maxEdge, false);

    const exportCanvas = document.createElement("canvas");
    exportCanvas.width = width;
    exportCanvas.height = height;
    const ctx2d = exportCanvas.getContext("2d");
    if (!ctx2d) {
      throw new Error("Could not create 2D export canvas.");
    }
    if (format === "image/jpeg" && this.params.grout.mode === "transparent") {
      ctx2d.fillStyle = "#080808";
      ctx2d.fillRect(0, 0, width, height);
    }
    ctx2d.drawImage(this.canvas, 0, 0);

    this.compareRaw = prevCompare;
    const previewMaxEdge = window.innerWidth < 768 ? 1280 : 1680;
    this.executePipeline(previewMaxEdge, true);

    const blob = await new Promise<Blob>((resolve, reject) => {
      exportCanvas.toBlob(
        (b) => (b ? resolve(b) : reject(new Error("Export encoding failed."))),
        format,
        format === "image/jpeg" ? 0.94 : undefined,
      );
    });

    return { blob, width, height };
  }

  public destroy() {
    this.destroyed = true;
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
    }
    const gl = this.gl;
    gl.deleteProgram(this.pregradeProgram);
    gl.deleteProgram(this.blurProgram);
    gl.deleteProgram(this.compositeProgram);
    gl.deleteTexture(this.sourceTex);
    gl.deleteTexture(this.sourceTexB);
    gl.deleteTexture(this.gradedTarget.tex);
    gl.deleteFramebuffer(this.gradedTarget.fbo);
    gl.deleteTexture(this.blurTargetA.tex);
    gl.deleteFramebuffer(this.blurTargetA.fbo);
    gl.deleteTexture(this.blurTargetB.tex);
    gl.deleteFramebuffer(this.blurTargetB.fbo);
    gl.deleteVertexArray(this.vao);
  }
}
