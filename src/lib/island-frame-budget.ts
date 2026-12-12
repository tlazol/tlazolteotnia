// Decides when the island should stop animating and redraw only on changes, as it
// does under reduced motion. A frame that holds the main thread past LONG_FRAME
// is a long task of its own: on devices that draw that slowly, a running island
// leaves the page little time for taps and scrolling. Fast devices never switch.

// Seconds. Browsers count a task longer than 50 ms as a long one.
export const LONG_FRAME = 0.05
// Seconds. Frames this quick show the device can animate after all.
export const QUICK_FRAME = 0.02
// Frames in a row needed to switch, so one slow or quick frame changes nothing.
export const FRAME_STREAK = 3

export type FrameBudget = {
  readonly slow: boolean
  // Records how long one frame kept the main thread busy, in seconds.
  // Returns true when the island switches between animating and still.
  record: (seconds: number) => boolean
}

export function createFrameBudget(softwareRenderer = false): FrameBudget {
  // A quick return from draw() can leave software rasterization running.
  if (softwareRenderer) return { slow: true, record: () => false }
  let slow = false
  let streak = 0
  return {
    get slow() {
      return slow
    },
    record(seconds) {
      const crossing = slow ? seconds < QUICK_FRAME : seconds > LONG_FRAME
      streak = crossing ? streak + 1 : 0
      if (streak < FRAME_STREAK) return false
      slow = !slow
      streak = 0
      return true
    }
  }
}

// WebGL without a graphics processor, drawn by the CPU. Lab tests such as
// PageSpeed Insights also draw this way.
export function isSoftwareRenderer(name: string | null | undefined) {
  return !!name && /swiftshader|llvmpipe|softpipe|software|basic render driver/i.test(name)
}

export function webglRendererName(gl: WebGLRenderingContext | WebGL2RenderingContext) {
  try {
    // Firefox names the renderer here and warns about the extension; Chrome only
    // says "WebKit WebGL" and names it through the extension.
    const name = gl.getParameter(gl.RENDERER)
    if (typeof name === 'string' && name !== 'WebKit WebGL') return name
    const info = gl.getExtension('WEBGL_debug_renderer_info')
    const unmasked = info && gl.getParameter(info.UNMASKED_RENDERER_WEBGL)
    return typeof unmasked === 'string' ? unmasked : null
  } catch {
    return null
  }
}
