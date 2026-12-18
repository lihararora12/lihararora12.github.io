#version 300 es
precision highp float;
uniform highp sampler2D rays;
uniform sampler2D grain;
uniform float time;
in vec2 uv;
out vec4 color;

const float PI = 3.14159265;

// Periodic noise in azimuth and logarithmic radius stretches into gas filaments.
float turbulence(vec2 p) {
  return texture(grain, p).r - .5;
}

float gas(float radius, float azimuth) {
  float r = log(radius);
  float phase = azimuth / (2. * PI);
  // A faster inner stream and a more slowly rotating outer belt.
  float speed = pow(3. / radius, 1.5);
  float inner = phase - time*.105 + .19*r;
  float outer = phase - time*.035 + .38*r;
  float eddies = turbulence(vec2(outer*.03125, r*.09375)) +
                 .58*turbulence(vec2(inner*.0625, r*.21));
  float distortion = .024*eddies + .009*turbulence(vec2(outer*.25, r*.49));
  vec2 p = vec2(outer*.03125, .38*(r + distortion));
  vec2 s = vec2(inner*.0625, .68*(r + distortion*.35));
  float f = mix(turbulence(p)+.68*turbulence(2.*p), turbulence(s)+.68*turbulence(2.*s), smoothstep(.25, .68, speed));
  float knots = turbulence(vec2(inner*.125, .23*r + .01*eddies));
  float threads = turbulence(vec2(outer*.015625, r*.94 + distortion*.21));
  return exp(1.46*eddies + 1.16*f + .93*knots + .61*threads);
}

// Look up the inverse radius where a ray intersects the inclined disk.
// Each additional half-turn yields another, increasingly narrow image.
float emission(float b, float theta, vec2 dir, float turn) {
  float invR = texture(rays, vec2(b/4.5, (theta + turn*PI)/(3.*PI))).r;
  if (invR < .044 || invR > .51) return 0.;
  float r = 1./invR;
  float angle = atan(cos(theta), dir.x*sin(theta)) + PI*turn;
  float inner = smoothstep(1.92, 2.87, r);
  float light = inner * pow(3.1/r, 3.26) * (1. - smoothstep(8., 18., r));
  // Approaching side appears brighter.
  float boost = 1. - .52*dir.x * min(1., 2.8*invR);
  return light*gas(r,angle)*boost*boost;
}

// Distant vortices silhouetted against the dust.
vec4 vortex(vec2 p, float phase, vec4 sky) {
  float r = length(p);
  if (r > 4.5) return sky;
  float a = atan(p.y,p.x);
  float spirals = a + log(max(.01,r))*4.5 - phase;
  float dust = .52 + .42*sin(2.*spirals) + .64*turbulence(p*.012);
  dust *= 1. + .42*cos(4.*spirals+r*5.);
  float rim = (1.-.78*sin(a+phase*.32)) * exp(-15.*abs(r-1.));
  float haze = max(0.,dust)*exp(-max(r-1.,0.)*.91)*(1.-smoothstep(3.,4.5,r)) * smoothstep(.93,1.27,r);
  vec3 light = 1.-exp(-(.84*rim+1.35*haze)*vec3(.64,.41,1.45));
  float cover = max(1.-smoothstep(1.,1.5,r),light.b);
  return sky*(1.-cover) + vec4(light,cover);
}

void main() {
  // Canvas spans the right 60% of the 5:2 sky. Use downward-positive y.
  vec2 q = vec2((uv.x-.55)*.60, (.5-uv.y)*.40)/.092;
  float tilt = .235 + .036*sin(.25*time);
  vec2 p = mat2(cos(tilt),sin(tilt),-sin(tilt),cos(tilt))*q;
  float b = max(.0001,length(p));
  vec2 dir = p/b;
  float inclination = .107 + .017*sin(.27*time);
  float theta = atan(inclination, dir.y);
  float flux = emission(b,theta,dir,0.);
  if (b > .82 && b < 1.68) flux += .52*emission(b,theta,dir,1.) * (1. - smoothstep(1.15,1.68,b));
  if (abs(b-1.) < .11) flux += .42*emission(b,theta,dir,2.) * (1. - smoothstep(.04,.11,abs(b-1.)));
  float edge = abs(b-1.);
  float ring = (1. + .4*sin(3.*atan(p.y,p.x) - 1.3*time))*exp(-edge*117.) + .16*exp(-edge*28.);
  float haze = exp(-abs(b-1.22)*4.7) * .137 * (1.-.31*dir.x);
  float strip = .2*exp(-abs(p.y-.22)*6.) * exp(-.45*abs(p.x));
  float flare = exp(-length((p-vec2(-1.08,.22))*vec2(1.,2.2))*3.2);
  float power = 1.23*flux + haze + strip + 1.32*ring + .52*flare;
  vec3 rgb = 1.-exp(-power * vec3(1.94,.69,.265));
  rgb += vec3(.04,.01,.08)*haze + vec3(.07,.09,.11)*flare;
  float opacity = max(1.-smoothstep(1.035,1.73,b),min(1.,power*.85));
  float falloff = smoothstep(0.,.14,uv.x);
  color = vec4(rgb,max(opacity,rgb.r))*falloff;
  vec2 distant = q - vec2(-1.96+.15*sin(.23*time),-.84+.17*sin(.31*time));
  vec2 near = q - vec2(1.82+.15*sin(.35*time),.96+.24*sin(.21*time));
  color = vortex(distant/.099, time*.73, color);
  color = vortex(near/.145, -time*.63, color);
}
