/* 寒気の立体。「地面まで下ろした気温」が境目より低い空気の、上の面を描く（WebGL・部品は使わない） */
'use strict';
class Dome {
  constructor(c) {
    this.c = c; const g = this.g = c.getContext('webgl', { antialias: true, preserveDrawingBuffer: true, alpha: false }); if (!g) return;
    this.yaw = -.45; this.pit = .75; this.zoom = 1; this.ex = 110;
    const sh = (t, s) => { const o = g.createShader(t); g.shaderSource(o, s); g.compileShader(o); if (!g.getShaderParameter(o, g.COMPILE_STATUS)) throw new Error(g.getShaderInfoLog(o)); return o };
    const pr = (v, f) => { const p = g.createProgram(); g.attachShader(p, sh(g.VERTEX_SHADER, v)); g.attachShader(p, sh(g.FRAGMENT_SHADER, f)); g.linkProgram(p); return p };
    this.pg = pr('attribute vec3 a;attribute vec2 t;uniform mat4 m;varying vec2 v;void main(){v=t;gl_Position=m*vec4(a,1.);}',
      'precision mediump float;varying vec2 v;uniform sampler2D s;uniform float has;void main(){float c=texture2D(s,v).r;vec3 g=mix(vec3(.80,.84,.86),mix(vec3(.30,.35,.39),vec3(1.),c),has);gl_FragColor=vec4(g,1.);}');
    this.pl = pr('attribute vec3 a;uniform mat4 m;void main(){gl_Position=m*vec4(a,1.);}', 'precision mediump float;uniform vec4 c;void main(){gl_FragColor=c;}');
    this.pd = pr('attribute vec3 a;attribute vec3 n;attribute float h;uniform mat4 m;varying vec3 vn;varying float vh;void main(){vn=n;vh=h;gl_Position=m*vec4(a,1.);}',
      'precision mediump float;varying vec3 vn;varying float vh;void main(){if(vh<.05)discard;float l=.55+.45*max(0.,dot(normalize(vn),normalize(vec3(-.5,.35,.8))));vec3 c=mix(vec3(.55,.75,.97),vec3(.12,.36,.68),clamp(vh/4.,0.,1.));float e=smoothstep(.465,.5,abs(fract(vh)-.5));gl_FragColor=vec4(mix(c*l+.1,vec3(.05,.17,.36),e*.6),.86);}');
    this.b = {}; for (const k of ['gp', 'gt', 'co', 'dv', 'di', 'ln']) this.b[k] = g.createBuffer(); this.tx = g.createTexture();
    let q = null; drag(c, e => { if (e.type === 'down') q = e; else if (e.type === 'move' && q) { this.yaw += (e.x - q.x) * .008; this.pit = clamp(this.pit + (e.y - q.y) * .006, .08, 1.5); q = e; this.draw() } });
    c.addEventListener('wheel', e => { e.preventDefault(); this.zoom = clamp(this.zoom * Math.exp(-e.deltaY * .001), .6, 3); this.draw() }, { passive: false });
  }
  /* 緯度・経度・高さkm → 空間の座標（1 = 1000 km。高さは ex 倍） */
  P(la, lo, h) { const [n, s, w, e] = this.box, k = Math.cos((n + s) / 2 * Math.PI / 180); return [(lo - (w + e) / 2) * k * .1112, (la - (n + s) / 2) * .1112, h * this.ex / 1000] }
  set(o, ti, mid, img, line) {
    const g = this.g; if (!g) return; this.box = o.box; this.line = line;
    const { nx, ny } = o, np = nx * ny, nl = o.lv.length, H = new Float32Array(np), [n, s, w, e] = o.box;
    for (let i = 0; i < np; i++) {
      const gz = o.sfc('gz', ti, i) / 1000; let z0 = gz, v0 = o.sfc('t2', ti, i) + gz * 10, h = 0;
      if (v0 < mid) for (let l = 0; l < nl; l++) {
        const z = o.lev('z', ti, l, i) / 1000; if (z <= gz + .03) continue;
        const v = o.lev('t', ti, l, i) + z * 10; if (v >= mid) { h = z0 + (z - z0) * (mid - v0) / (v - v0); break } z0 = z; v0 = v; h = z;
      }
      H[i] = h;
    }
    this.H = H;
    const V = new Float32Array(np * 7);
    for (let y = 0; y < ny; y++) for (let x = 0; x < nx; x++) {
      const i = y * nx + x, p = this.P(n - y * o.res, w + x * o.res, H[i]);
      const dx = H[y * nx + Math.min(x + 1, nx - 1)] - H[y * nx + Math.max(x - 1, 0)], dy = H[Math.max(y - 1, 0) * nx + x] - H[Math.min(y + 1, ny - 1) * nx + x];
      V.set([...p, -dx * 1.8, -dy * 1.8, 1, H[i]], i * 7);
    }
    const I = new Uint16Array((nx - 1) * (ny - 1) * 6); let q = 0;
    for (let y = 0; y < ny - 1; y++) for (let x = 0; x < nx - 1; x++) { const i = y * nx + x; I.set([i, i + nx, i + 1, i + 1, i + nx, i + nx + 1], q); q += 6 } this.nI = q;
    const up = (b, d, t = g.ARRAY_BUFFER) => { g.bindBuffer(t, b); g.bufferData(t, d, g.DYNAMIC_DRAW) };
    up(this.b.dv, V); up(this.b.di, I, g.ELEMENT_ARRAY_BUFFER);
    up(this.b.gp, new Float32Array([this.P(n, w, 0), this.P(n, e, 0), this.P(s, w, 0), this.P(s, e, 0)].flat())); up(this.b.gt, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]));
    if (this.cbox !== o.box) {
      this.cbox = o.box; const L = [];
      for (const l of window.COAST) {
        let x = 0, y = 0, pv = null;
        for (let i = 0; i < l.length; i += 2) { x += l[i]; y += l[i + 1]; const a = y / 100, b = x / 100, p = a <= n && a >= s && b >= w && b <= e ? this.P(a, b, .05) : null; if (p && pv) L.push(...pv, ...p); pv = p }
      }
      this.nC = L.length / 3; up(this.b.co, new Float32Array(L));
    }
    const [a, b, c2, d] = line, A = this.P(a, b, .06), B = this.P(c2, d, .06), A2 = this.P(a, b, 8), B2 = this.P(c2, d, 8);
    up(this.b.ln, new Float32Array([...A, ...B, ...B, ...B2, ...B2, ...A2, ...A2, ...A]));
    this.has = !!img; g.bindTexture(g.TEXTURE_2D, this.tx);
    if (img) g.texImage2D(g.TEXTURE_2D, 0, g.RGBA, g.RGBA, g.UNSIGNED_BYTE, img); else g.texImage2D(g.TEXTURE_2D, 0, g.RGBA, 1, 1, 0, g.RGBA, g.UNSIGNED_BYTE, new Uint8Array([200, 200, 200, 255]));
    for (const [k, v] of [[g.TEXTURE_WRAP_S, g.CLAMP_TO_EDGE], [g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE], [g.TEXTURE_MIN_FILTER, g.LINEAR], [g.TEXTURE_MAG_FILTER, g.LINEAR]]) g.texParameteri(g.TEXTURE_2D, k, v);
    this.draw();
  }
  /* 北が奥、z が上。列ごとに並べた 4×4 */
  mat() {
    const W = this.c.width / this.c.height, f = 1 / Math.tan(.35), d = (W < 1.1 ? 3.9 : 2.75) / this.zoom, cy = Math.cos(this.yaw), sy = Math.sin(this.yaw), sp = Math.sin(this.pit), cp = Math.cos(this.pit);
    const R = [cy, -sy, 0, sy * sp, cy * sp, cp, -sy * cp, -cy * cp, sp];      /* 右・上・手前 の3行 */
    const n = .1, F = 14, A = (F + n) / (n - F), B = 2 * F * n / (n - F), m = new Float32Array(16);
    for (let j = 0; j < 3; j++) { m[j * 4] = R[j] * f / W; m[j * 4 + 1] = R[3 + j] * f; m[j * 4 + 2] = R[6 + j] * A; m[j * 4 + 3] = -R[6 + j] }
    m[13] = -.05 * f; m[14] = -d * A + B; m[15] = d; return m;
  }
  proj(p) { const m = this.mat(), o = [0, 1, 3].map(i => m[i] * p[0] + m[4 + i] * p[1] + m[8 + i] * p[2] + m[12 + i]); return [(o[0] / o[2] + 1) / 2 * this.c.clientWidth, (1 - o[1] / o[2]) / 2 * this.c.clientHeight] }
  draw() {
    const g = this.g; if (!g || !this.box) return; const d = Math.min(devicePixelRatio || 1, 2), w = Math.round(this.c.clientWidth * d), h = Math.round(this.c.clientHeight * d); if (!w) return;
    if (this.c.width !== w || this.c.height !== h) { this.c.width = w; this.c.height = h }
    g.viewport(0, 0, w, h); g.clearColor(.933, .945, .953, 1); g.clear(g.COLOR_BUFFER_BIT | g.DEPTH_BUFFER_BIT); g.enable(g.DEPTH_TEST); const m = this.mat();
    const at = (p, n, b, sz, st, of) => { const l = g.getAttribLocation(p, n); g.bindBuffer(g.ARRAY_BUFFER, b); g.enableVertexAttribArray(l); g.vertexAttribPointer(l, sz, g.FLOAT, false, st, of) };
    const use = p => { for (let i = 0; i < 4; i++) g.disableVertexAttribArray(i); g.useProgram(p); g.uniformMatrix4fv(g.getUniformLocation(p, 'm'), false, m) };
    g.disable(g.BLEND);
    use(this.pg); at(this.pg, 'a', this.b.gp, 3, 0, 0); at(this.pg, 't', this.b.gt, 2, 0, 0); g.uniform1f(g.getUniformLocation(this.pg, 'has'), this.has ? 1 : 0); g.bindTexture(g.TEXTURE_2D, this.tx); g.drawArrays(g.TRIANGLE_STRIP, 0, 4);
    use(this.pl); at(this.pl, 'a', this.b.co, 3, 0, 0); g.uniform4f(g.getUniformLocation(this.pl, 'c'), .98, .80, .25, 1); g.drawArrays(g.LINES, 0, this.nC);
    at(this.pl, 'a', this.b.ln, 3, 0, 0); g.uniform4f(g.getUniformLocation(this.pl, 'c'), .08, .09, .11, 1); g.drawArrays(g.LINES, 0, 8);
    g.enable(g.BLEND); g.blendFunc(g.SRC_ALPHA, g.ONE_MINUS_SRC_ALPHA);
    use(this.pd); at(this.pd, 'a', this.b.dv, 3, 28, 0); at(this.pd, 'n', this.b.dv, 3, 28, 12); at(this.pd, 'h', this.b.dv, 1, 28, 24);
    g.bindBuffer(g.ELEMENT_ARRAY_BUFFER, this.b.di); g.drawElements(g.TRIANGLES, this.nI, g.UNSIGNED_SHORT, 0);
    if (this.on) this.on();
  }
}
