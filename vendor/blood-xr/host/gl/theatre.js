// Vital Error extension. Painted batches share one program and material. Each vertex
// carries an RGB8 pigment in U and a finish plus baked accessibility in V.
export const theatreVertex = `
#if SHADE == WARD
out highp vec3 v_place;
out highp vec3 v_part;
out mediump vec4 v_paint;
flat out highp vec2 v_finish;
#endif`

export const paintVertex = `
#if SHADE == WARD
  highp uint pigment = uint(a_uv.x);
  vec3 base = vec3(uvec3(pigment >> 16, pigment >> 8, pigment) & 255u) / 255.0;
  v_paint = vec4(base * base, fract(a_uv.y) * 1.01);
  v_finish = vec2(floor(a_uv.y), i_scale.w);
  v_place = world;
  // Finger bones are one unit wide until they are placed, so measure rubber at its real size.
  v_part = v_finish.x == 5.0 && i_scale.x < 0.2 ? local * i_scale.xyz : local;
#endif`

export const theatreFragment = `
#if SHADE == WARD
in highp vec3 v_place;
in highp vec3 v_part;
in mediump vec4 v_paint;
flat in highp vec2 v_finish;

highp float grain(highp vec3 p) {
  highp vec3 q = fract(p * 0.1031);
  q += dot(q, q.zyx + 31.32);
  return fract((q.x + q.y) * q.z);
}

// A billboard inside the customs porthole. The eye direction gives the
// background a little parallax when the player leans around the thick ribs.
vec3 orbit(highp vec3 pos, highp vec3 view) {
  highp vec2 p = pos.xy - vec2(0.0,1.354) - view.xy*0.12;
  highp vec2 grid = p * 34.0;
  highp float hash = grain(vec3(floor(grid),101.0));
  highp vec2 jitter = vec2(fract(hash*31.3),fract(hash*119.4));
  float point = (1.0-smoothstep(0.018,0.093,length(fract(grid)-jitter)))*step(0.81,hash);
  float haze = sin(p.y*5.2-1.5*p.x+sin(p.x*5.0+p.y*7.0));
  vec3 bg = mix(vec3(0.0015,0.005,0.029),vec3(0.081,0.026,0.21),haze*0.35+0.45);
  bg += vec3(0.81,0.94,1.0) * point;
  highp vec2 d = p-vec2(0.12,0.146);
  d = mat2(0.926,-0.378,0.378,0.926)*d;
  highp float rad = length(d);
  highp float belt = length(d*vec2(1.0,5.85));
  float ring = smoothstep(0.48,0.49,belt)*(1.0-smoothstep(0.785,0.79,belt));
  ring *= 0.49+0.23*cos(belt*101.0)+0.19*cos(belt*62.0);
  if (rad<0.404) {
    vec3 n = vec3(d,sqrt(max(0.0,0.404*0.404-rad*rad)))/0.404;
    float cloud = 0.49 + 0.23*sin(d.y*74.0+2.0*n.z) + 0.19*cos(d.y*128.0+sin(d.x*9.6));
    vec3 soil = mix(vec3(0.15,0.06,0.57),vec3(0.42,0.78,1.16),cloud);
    bg = soil*(0.038+0.96*max(0.0,dot(n,vec3(0.661,0.712,0.213))));
    bg += pow(1.0-n.z,2.3)*vec3(0.16,0.52,0.83);
    if(d.y>0.0)ring=0.0;
  } else {
    bg += vec3(0.032,0.072,0.11)*exp(-32.0*(rad-0.404));
  }
  return bg + ring*vec3(0.82,0.57,0.49);
}

// The six light panels in the ceiling, mirrored where they really hang.
float ceilingIn(highp vec3 at, vec3 ray, float soft) {
  if(ray.y<0.06)return 0.0;
  // Small round things would sparkle, so their mirror goes dull with distance.
  soft += min(0.5,length(fwidth(ray))*1.6);
  highp vec2 hit = at.xz + ray.xz*((2.93-at.y)/ray.y);
  highp float x = abs(abs(hit.x)-1.59);
  highp float z = min(min(abs(hit.y+1.42),abs(hit.y-0.13)),abs(hit.y-1.52));
  return (1.0-smoothstep(0.22-soft,0.23+soft,x))*(1.0-smoothstep(0.56-soft,0.57+soft,z));
}

vec3 theatre(vec3 n, vec3 v) {
  int f = int(v_finish.x);
  vec3 base = v_paint.rgb;
  highp vec3 d = e_lamp.xyz - v_place;
  highp float sq = dot(d,d);
  highp vec3 light = d * inversesqrt(sq + 0.001);
  highp vec2 beam = d.xz - vec2(-0.096,-0.069);
  highp float radius = dot(beam,beam);
  float spot = (0.12/(1.0+2.8*radius) + 0.88*(1.0 - smoothstep(0.012,0.29,radius))) /
      (1.0+radius*5.6+sq*0.46);
  spot *= smoothstep(0.0,0.32,d.y);
  vec3 l = normalize(e_sun.xyz + light * (0.82 * spot));
  float nl = dot(n,l), nv = max(0.0, dot(v,n));
  vec3 reflected = reflect(-v, n);
  float ao = v_paint.a;
  // A collar of indirect shadow where walls and floor meet.
  ao *= 0.58 + 0.42 * smoothstep(0.0,0.32,v_place.y);
  vec3 skyfill = mix(e_below.rgb,e_above.rgb,0.5 + 0.5*n.y);
  vec3 bulbs = e_lamp_color.rgb * spot;
  float shine = 0.024, gloss = 37.0;
  // Low red service lights and cold fluorescent wall strips.
  float spill = max(0.0,dot(n,normalize(vec3(0.81,0.32,-0.36))));
  vec3 bounce = vec3(0.18,0.003,0.008)*spill / (1.0+pow(abs(v_place.x-0.73),2.0)*1.6);
  bounce += vec3(0.004,0.075,0.085)*max(-n.x,0.0);
  float wet = 0.0;
  if(f == 15) return orbit(v_place,v);
  if(f == 3) return base * (1.7 + 0.55*e_sun_color.g);
  if(f == 8) return base * (0.34 + e_sun_color.g*3.5);
  if(f == 1) { shine = 0.18; gloss = 72.0; }
  if(f == 2 || f == 9) { shine = 0.55; gloss = 154.0; }
  if(f == 4) {
    // Surgical twill. The folds are in the mesh. This adds the small creases a cloth keeps
    // from being packed, and a weave up close.
    highp vec3 q = v_part*vec3(41.0,57.0,47.0);
    highp vec3 bend = cos(q + 2.1*sin(q.zxy*0.73+1.3));
    highp vec3 fine = cos(q.zxy*3.1 + 1.7*bend.yzx);
    n = normalize(n + 0.115*bend + 0.060*fine);
    reflected = reflect(-v,n);
    float detail = 1.0 - smoothstep(0.00030,0.0012,length(fwidth(v_part)));
    highp vec2 w = vec2(v_part.x+v_part.y*0.7,v_part.z-v_part.y*0.6)*2650.0;
    base *= 0.94 + 0.10*detail*sin(w.x+w.y)*sin(w.x-0.5*w.y);
    // Fibres catch light along the edge of every fold.
    base *= 1.0 + 0.85*pow(1.0-nv,3.0);
    ao = ao*ao*1.12;
    shine = 0.010;
  }
  if(f == 5) {
    // Stretched rubber: smooth, a little translucent at the edges, faintly wrinkled.
    shine = 0.20; gloss = 58.0;
    highp vec3 q = v_part*vec3(190.0,170.0,120.0);
    n = normalize(n + 0.022*cos(q+1.9*sin(q.yzx*0.61)));
    reflected = reflect(-v,n);
    base *= 1.0+0.34*pow(1.0-nv,2.0);
    ao = ao*ao*1.08;
  }
  if(f == 11) {
    // Soft mottling, pinprick pores and blue vessels below translucent skin.
    highp vec3 p = v_part * vec3(33.0,49.0,28.0);
    highp vec3 ripple = sin(p.yzx*0.9+sin(p*2.1));
    highp float flush = dot(ripple,cos(p.zxy+1.9*ripple.yzx));
    highp vec3 q = p*1.84 + ripple*1.24 + 0.23*sin(p.zxy*5.5);
    float vein = abs(dot(sin(q),cos(q.zxy)));
    float capillary = 1.0-smoothstep(0.0,0.128,vein);
    capillary *= smoothstep(0.19,0.95,0.42+0.58*flush);
    float fine = 1.0-smoothstep(0.00068,0.0024,length(fwidth(v_part)));
    float pore = grain(floor(v_part*1150.0));
    base *= vec3(0.93,0.80,0.77) + vec3(0.049,0.080,0.091)*flush;
    base *= 1.0+fine*(pore-0.5)*0.14;
    base = mix(base,base*vec3(0.36,0.42,0.79),0.56*capillary);
    base += vec3(0.026,0.004,0.002) * (1.0-nv);
    ao *= 0.80 + 0.20*smoothstep(0.002,0.044,v_part.y);
    shine = 0.037 + 0.016*pore;
    gloss = 27.0;
  }
  if(f == 12) {
    // Bundled muscle striations and connective bands on the split edges.
    highp vec3 p = v_part;
    highp float w = p.z*301.0 + p.x*109.0 + sin(p.x*71.0+p.z*22.0)*1.8 + p.y*190.0;
    float fibers = sin(w)+0.67*sin(w*2.1+1.7)+0.46*cos(w*4.3);
    float cord = 1.0-smoothstep(0.018,0.17,abs(sin(w*0.29+2.0*cos(p.x*46.0))));
    base *= 0.72+0.095*fibers;
    base = mix(base,vec3(0.64,0.19,0.106),0.22*cord);
    ao *= 0.33+0.67*smoothstep(-0.039,0.026,p.y);
    n = normalize(n + vec3(0.03,0.0,0.10)*fibers);
    reflected = reflect(-v,n);
    shine = 0.28;gloss = 112.0;
  }
  if(f == 13) {
    highp vec2 q = vec2((abs(v_part.x)-0.369)*11.01,v_part.z*4.04);
    float wall = max(abs(q.x),abs(q.y));
    ao *= 0.21 + 0.79*(1.0-smoothstep(0.62,1.05,wall));
    highp float scratch = grain(floor(vec3(v_part.z*1700.0,v_part.x*30.0,1.83)));
    base *= 0.90+0.2*scratch;
    shine=0.4;gloss=127.0;
  }
  if(f == 6) {
    // Ceramic wall and floor tiles. The grout and edge bevel are analytic.
    highp vec2 p = abs(n.y)>0.55 ? v_place.xz : abs(n.z) > 0.55 ? v_place.xy : v_place.zy;
    p *= abs(n.y)>0.55 ? 2.8 : 4.12;
    highp vec2 cell = fract(p);
    vec2 b = min(cell,1.0-cell);
    float rim = min(b.x,b.y);
    float var = grain(vec3(floor(p),0.9));
    base *= (0.90 + var * 0.17) * (0.38 + 0.62*smoothstep(0.001,0.014,rim));
    base += 0.026 * (1.0-smoothstep(0.011,0.025,rim));
    // No tile was ever laid quite flat, so each one mirrors the lights a little differently.
    highp vec2 id = floor(p);
    vec2 lean = vec2(grain(vec3(id,3.7)),grain(vec3(id,9.1)))-0.5;
    vec2 bevel = (step(b.yx,b)*sign(cell-0.5)).yx*(1.0-smoothstep(0.006,0.028,rim))*0.22;
    vec2 t = lean*0.020+bevel;
    n = normalize(n + (abs(n.y)>0.55 ? vec3(t.x,0.0,t.y) : abs(n.z)>0.55 ? vec3(t.x,t.y,0.0) : vec3(0.0,t.y,t.x)));
    reflected = reflect(-v,n);
    // Years of mopping, always the same way.
    float smear = grain(vec3(floor(v_place.xz*vec2(3.0,0.7)),2.0));
    base *= 0.90 + 0.12*smear;
    shine = abs(n.y)>0.55 ? 0.34 : 0.20;
    gloss = 64.0;
  }
  if(f == 7) {
    shine = 0.21;
    gloss = 102.0;
    highp vec3 q = v_part * 77.0;
    float a = dot(sin(q + 1.9 * sin(q.yzx * 0.64)), cos(q.zxy));
    base *= 0.72 + 0.145*a;
    base = mix(base, vec3(0.35,0.001,0.006), 0.33*(1.0-smoothstep(0.02,0.08,abs(a))));
  }
  if(f == 9 || f == 5 || f == 10) {
    // A film, thin where it was wiped and dark where it gathers. It starts at the business
    // end and works its way up.
    float stain = clamp(v_finish.y,0.0,1.0);
    if(stain > 0.004) {
      highp vec3 q = v_part * (f==5 ? 61.0 : 52.0);
      highp vec3 k = q + 1.7*sin(q.zxy*1.31+0.4);
      float broad = dot(sin(k),cos(k.yzx*0.87));
      float small = dot(sin(q*3.7+k.yzx),cos(q.zxy*4.3));
      float near = f==5 ? 1.35-smoothstep(0.075,0.215,v_part.z)*1.9 : 1.15-smoothstep(0.0,0.15,v_part.z)*1.45;
      float film = near + broad*0.46 + small*0.20 - 2.05 + stain*3.3;
      wet = smoothstep(-0.05,0.62,film);
      float deep = smoothstep(0.35,1.5,film);
      // Flecks beyond the edge of it.
      float fleck = smoothstep(1.55,1.72,small+stain*0.55)*step(0.05,stain);
      wet = max(wet,fleck*0.92);
      base = mix(base, mix(base*vec3(0.55,0.05,0.06)+vec3(0.13,0.002,0.004), vec3(0.105,0.0012,0.0032), deep), wet);
      n = normalize(n + 0.035*wet*sin(k.yzx*0.9));
      reflected = reflect(-v,n);
      shine = mix(shine,0.62,wet);
      gloss = mix(gloss,190.0,wet);
    }
  }
  vec3 illum = e_sun_color.rgb*(0.015 + 0.26*max(nl,0.0)) + skyfill*0.42 + bounce;
  // Each row of panels washes down the wall beside it.
  for(int k=0;k<2;k++){
    vec2 to = vec2((k==0?-1.59:1.59)-v_place.x,2.93-v_place.y);
    float reach = dot(to,to);
    illum += e_sun_color.rgb*0.95*max(0.0,0.12+dot(n.xy,to)*inversesqrt(reach+0.02))/(0.75+reach*1.25);
  }
  illum += bulbs * (0.027 + 0.76 * max(0.0,dot(n,light)));
  // A strip runs behind the observation window and each medicine rack.
  // Their broad pools of light fill the recesses between the ceiling lamps.
  float farWard = smoothstep(0.6,1.45,-v_place.z);
  float ceiling = max(0.0,n.y*0.61+n.z*0.63+0.24);
  float lightBar = 1.0/(1.0+3.8*abs(v_place.y-1.89));
  illum += farWard*ceiling*(e_sun_color.rgb*0.72 + 1.38*e_horizon.rgb)*lightBar;
  illum += vec3(0.03,0.15,0.145)*max(0.0,-n.y)*farWard*e_sun_color.g;
  vec3 c = base * ao * illum;
  // A little contact falloff below the field and under the edge of a pan.
  if(f == 7 && spot > 0.28) {
    c *= 0.24 + 0.76*smoothstep(-0.06,0.015,0.724-d.y);
    c.r += 0.045*pow(1.0-max(nl,0.0),2.0);
  }
  if(f == 2 || f == 9 || f == 13) {
    c *= 0.42;
    float band = 0.28+0.27*cos(13.4*reflected.y+4.0*reflected.x);
    c += vec3(0.22,0.31,0.36)*band*e_sun_color.rgb*ao;
    float bounceField = 1.0 - smoothstep(0.25,0.48,abs(v_place.x));
    c += spot*vec3(0.059,0.001,0.006)*bounceField*max(reflected.x*sign(-v_place.x),0.0);
    float strip2 = (1.0-smoothstep(0.015,0.042,abs(abs(reflected.z)-0.65)))*(1.0-smoothstep(0.55,1.15,length(v_place.xz-e_lamp.xz)));
    c += (strip2*0.41 + 0.08*pow(abs(reflected.x),8.0))*e_sun_color.rgb*ao;
  }
  float nh = clamp(dot(n,normalize(l+v)),0.0,1.0);
  float rim = pow(clamp(1.0-nv,0.0,1.0),3.5);
  float top = smoothstep(0.82,0.98,reflected.y);
  float strip = (1.0-smoothstep(0.02,0.12,abs(reflected.y-0.31))) * smoothstep(0.65,0.99,abs(reflected.x));
  vec3 spec = (e_sun_color.rgb+bulbs)*(pow(nh,gloss)*1.66 + 0.042*pow(nh,20.0));
  spec += sky(reflected.y,0.15) * (0.11 + 0.26*rim);
  spec += (top*0.11 + strip*1.43) * e_sun_color.rgb;
  // Near the table the room is a studio. Further out only what is really there shows up.
  float studio = 1.0-smoothstep(0.55,1.15,length(v_place.xz-e_lamp.xz));
  strip *= studio; top *= 0.3+0.7*studio;
  float panels = studio*(1.0 - smoothstep(0.023,f==5?0.21:0.048,abs(abs(reflected.x)-0.315))) * smoothstep(0.72,0.87,reflected.y);
  spec += panels*(e_sun_color.rgb + bulbs*0.66);
  if(f==11)spec*=0.56;
  if(f==5)spec*=0.34;
  if(f==12)spec*=0.29+0.47*smoothstep(0.0,0.032,v_part.y);
  if(f==4)spec*=0.74;
  if(shine > 0.10) c += e_sun_color.rgb*ceilingIn(v_place,reflected,mix(0.20,0.03,smoothstep(40.0,150.0,gloss)))*shine*(0.62+2.6*rim)*(1.0-0.75*studio)*ao;
  // Anything polished or wet shows the lamp itself.
  if(shine > 0.17 && spot > 0.02 && reflected.y > 0.12) {
    float soft = mix(0.16,0.018,smoothstep(50.0,150.0,gloss));
    c += e_lamp_color.rgb*bulbsIn(v_place,reflected,soft,1.0)*shine*(0.10+0.5*rim)*ao*smoothstep(0.0,0.25,spot);
  }
  c += (shine + rim*0.04) * spec * ao;
  c += rim*vec3(0.014,0.088,0.105)*e_sun_color.g;
  return c;
}
#endif`

