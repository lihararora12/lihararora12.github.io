import fragment from './horizon.frag?raw';

const vertex = `#version 300 es
out vec2 uv;
void main() {
  uv = vec2(gl_VertexID == 1 ? 2.0 : 0.0, gl_VertexID == 2 ? 2.0 : 0.0);
  gl_Position = vec4(uv*2.0-1.0,0.0,1.0);
}`;

// Integrate Schwarzschild light paths once, not at every pixel on every frame.
// u = Schwarzschild radius / distance, b is in units of the shadow radius.
function trajectories(width: number, height: number) {
  const field = new Float32Array(width * height);
  const step = (3 * Math.PI) / height;
  for (let x = 0; x < width; x++) {
    const b = ((x + 0.5) * 4.5) / width;
    let velocity = 1 / (Math.sqrt(27) * 0.5 * b);
    let u = velocity * step * 0.5;
    for (let y = 0; y < height; y++) {
      field[y * width + x] = Math.min(1, u);
      if (u >= 1) continue; // Captured rays stay behind the horizon.
      if (u <= 0) break;
      velocity += step * (1.5 * u * u - u);
      u += step * velocity;
    }
  }
  return field;
}

export function createHorizon(canvas: HTMLCanvasElement) {
  const gl = canvas.getContext('webgl2', {
    depth: false,
    antialias: false,
    powerPreference: 'low-power',
  });
  if (!gl) return;
  const program = gl.createProgram();
  if (!program) return;
  for (const [type, source] of [
    [gl.VERTEX_SHADER, vertex],
    [gl.FRAGMENT_SHADER, fragment],
  ] as const) {
    const shader = gl.createShader(type);
    if (!shader) return;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
    gl.deleteShader(shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    console.warn('Unable to render the sky', gl.getProgramInfoLog(program));
    return;
  }
  gl.useProgram(program);
  gl.activeTexture(gl.TEXTURE0);
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
  gl.texImage2D(
    gl.TEXTURE_2D,
    0,
    gl.R16F,
    2048,
    512,
    0,
    gl.RED,
    gl.FLOAT,
    trajectories(2048, 512),
  );
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.uniform1i(gl.getUniformLocation(program, 'rays'), 0);
  gl.activeTexture(gl.TEXTURE1);
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
  let seed = 9876;
  const noise = Uint8Array.from({ length: 512 * 512 }, () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed >>> 24;
  });
  gl.texImage2D(
    gl.TEXTURE_2D,
    0,
    gl.R8,
    512,
    512,
    0,
    gl.RED,
    gl.UNSIGNED_BYTE,
    noise,
  );
  gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(
    gl.TEXTURE_2D,
    gl.TEXTURE_MIN_FILTER,
    gl.LINEAR_MIPMAP_LINEAR,
  );
  gl.uniform1i(gl.getUniformLocation(program, 'grain'), 1);
  const clock = gl.getUniformLocation(program, 'time');
  return (time: number) => {
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.uniform1f(clock, time);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };
}
