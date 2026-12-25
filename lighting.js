import * as T from 'three'

// The beams, low haze and backdrop share a filtered noise field.
function smokeTexture() {
  const size = 256,
    data = new Uint8Array(size * size)
  let seed = 42
  for (let i = 0; i < data.length; i++) data[i] = (seed = (seed * 16807) % 2147483647) % 256
  const tex = new T.DataTexture(data, size, size, T.RedFormat)
  tex.wrapS = tex.wrapT = T.RepeatWrapping
  tex.magFilter = T.LinearFilter
  tex.minFilter = T.LinearMipmapLinearFilter
  tex.generateMipmaps = true
  tex.needsUpdate = true
  return tex
}
const mist = `
  uniform sampler2D noiseMap;uniform float t;
  float foggy(vec2 uv){
    vec2 p=uv*.021;
    vec2 drift=vec2(.0021,-.0007)*t;
    float q=texture2D(noiseMap,p*.35+drift).r;
    q+=.62*texture2D(noiseMap,p*.72-drift+q*.002).r;
    q+=.37*texture2D(noiseMap,p*1.71+drift*2.).r;
    q+=.26*texture2D(noiseMap,p*4.1-drift).r;
    q+=.14*texture2D(noiseMap,p*10.1).r;
    return clamp(q-.63,.045,1.8);
  }
`
const fogMaterial = {
  transparent: true,
  depthWrite: false,
  blending: T.AdditiveBlending,
  side: T.DoubleSide,
  forceSinglePass: true,
}
const V = (...p) => new T.Vector3(...p)
export function makeLighting(s, u, box, dark, fixtures) {
  const noiseMap = { value: smokeTexture() }
  const cones = new T.CylinderGeometry(0.035, 1, 1, 24, 1, true)
  cones.translate(0, -0.5, 0)
  const bottom = V(0, -1, 0)
  const flareTex = new Uint8Array(128 * 128 * 4)
  for (let i = 0; i < 128 * 128; i++) {
    const d = Math.hypot((i % 128) - 63.5, Math.floor(i / 128) - 63.5) / 63.5
    const a = Math.min(1, Math.max(0, 0.015 / (d * d + 0.012) - 0.015))
    flareTex.set([255, 255, 255, Math.round(255 * a)], i * 4)
  }
  const flareMap = new T.DataTexture(flareTex, 128, 128)
  flareMap.magFilter = T.LinearFilter
  flareMap.needsUpdate = true
  const lensGeo = new T.SphereGeometry(0.063, 8, 6)
  function lamp(origin, parent = s) {
    const group = new T.Group()
    group.position.copy(origin)
    parent.add(group)
    const uniforms = { t: u.t, noiseMap, color: { value: new T.Color() }, power: { value: 1 } }
    const volume = new T.Mesh(
      cones,
      new T.ShaderMaterial({
        ...fogMaterial,
        uniforms,
        vertexShader: `
        varying vec3 n,w,p;
        varying float depth;
        void main(){
          depth=uv.y;
          n=normalize(normalMatrix*normal);
          p=(modelMatrix*vec4(position,1.)).xyz;
          vec4 mv=modelViewMatrix*vec4(position,1.);
          w=-mv.xyz;
          gl_Position=projectionMatrix*mv;
        }`,
        fragmentShader:
          mist +
          `
        varying vec3 n,w,p;varying float depth;
        uniform vec3 color;uniform float power;
        void main(){
          float e=abs(dot(normalize(n),normalize(w)));
          float q=foggy(p.xy+p.z*vec2(.5,.21));
          float beam=pow(e,3.)*pow(depth,1.68);
          float fade=smoothstep(1.25,5.5,length(w));
          gl_FragColor=vec4(color,power*beam*(.2+q*1.57)*fade);
        }`,
      }),
    )
    const bulb = new T.Mesh(lensGeo, new T.MeshBasicMaterial())
    const flare = new T.Sprite(
      new T.SpriteMaterial({
        map: flareMap,
        transparent: true,
        blending: T.AdditiveBlending,
        depthWrite: false,
      }),
    )
    group.add(volume, bulb, flare)
    const direction = V()
    return (x, y, z, width, color, power, size) => {
      power *= 1 - 0.37 * color.g
      direction.set(x, y, z).sub(origin)
      volume.scale.set(width, direction.length(), width)
      volume.quaternion.setFromUnitVectors(bottom, direction.normalize())
      uniforms.color.value.copy(color)
      uniforms.power.value = power
      bulb.material.color.copy(color).multiplyScalar(3 + power * 4)
      flare.material.color.copy(color).multiplyScalar(0.48 + power)
      flare.scale.setScalar(size)
    }
  }

  const top = Array.from({ length: 15 }, (_, i) => {
    const x = (i - 7) * 1.78
    box(0.36, 0.37, 0.32, dark, x, 11.7, -1.6)
    return lamp(V(x, 11.44, -1.42))
  })
  const front = [-1, 1].flatMap((d) =>
    [0, 1, 2].map((i) => ({ d, i, aim: lamp(V(d * (5.75 + i * 0.42), 1.18, 0.58)) })),
  )
  const center = new T.Group()
  s.add(center)
  const rims = fixtures.map(({ pt, side, i }) => ({ side, i, pt, aim: lamp(pt, center) }))
  for (const [width, height, y, z, power] of [
    [44, 17, 6, -6.9, 0.142],
    [40, 12, 5.4, -1, 0.018],
    [40, 5, 1.7, 1.35, 0.024],
    [43, 14, 5, 3.5, 0.006],
  ]) {
    const haze = new T.Mesh(
      new T.PlaneGeometry(width, height),
      new T.ShaderMaterial({
        ...fogMaterial,
        uniforms: { ...u, noiseMap, power: { value: power } },
        vertexShader: `
        varying vec2 v;varying vec3 world;
        void main(){v=uv;world=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}
      `,
        fragmentShader:
          mist +
          `
        varying vec2 v;varying vec3 world;
        uniform vec3 c1,c2;uniform float energy,power,kick;
        void main(){
          vec2 p=(v-.5)*2.;
          float fade=pow(max(0.,1.-dot(p,p)),1.65)*smoothstep(.75,7.,length(cameraPosition-world));
          float smoke=foggy(world.xy*.83+world.z*.37);
          gl_FragColor=vec4(mix(c1,c2,.055),power*fade*(.35+smoke)*(.62+energy*.5+kick*.22)*(1.-.38*c1.g));
        }
      `,
      }),
    )
    haze.position.set(0, y, z)
    s.add(haze)
  }
  const lasers = new T.Group()
  s.add(lasers)
  const lineMat = new T.MeshBasicMaterial({
    transparent: true,
    blending: T.AdditiveBlending,
    depthWrite: false,
  })
  const ray = new T.CylinderGeometry(0.009, 0.009, 38, 4).translate(0, 19, 0)
  for (const d of [-1, 1])
    for (let i = 0; i < 10; i++) {
      const mesh = new T.Mesh(ray, lineMat)
      mesh.position.set(d * 10, 1.3, -3)
      mesh.userData = { d, i }
      lasers.add(mesh)
    }
  const primary = new T.Color(),
    cool = new T.Color()
  return function update({ mode, art, t, main, accent, kick, energy, soft, ph }) {
    center.visible = mode === 'pyramid'
    primary.copy(main).lerp(accent, 0.18)
    cool.copy(main).lerp(accent, 0.68)
    const pan = Math.sin(t * 0.45)
    for (const [i, aim] of top.entries()) {
      const k = i - 7,
        odd = i % 2 === 0
      const shift =
        art === 0
          ? -k * 0.53 - 3.2 + pan * 1.4
          : art === 1
            ? k * 0.72 * pan
            : art === 2
              ? Math.cos(t * 0.65 + i * 0.68) * 6
              : odd
                ? 4
                : -4
      const centerWeight = 1 - Math.abs(k) * 0.09
      aim(
        k * 1.78 + shift,
        -1,
        (mode === 'band' ? -3.92 : 0.5) + Math.cos(i * 0.7 + t * 0.44) * 1.8,
        2.64 + centerWeight * 0.54,
        mode === 'band' && i % 3 === 1 ? cool : primary,
        (mode === 'band' ? 0.27 + energy * 0.22 + kick * 0.11 : 0.48 + energy * 0.24 + kick * 0.16) *
          centerWeight,
        2.8,
      )
    }
    for (const { aim, d, i } of front) {
      const h = art === 0 ? 4 + i * 2.4 : 6.5 + Math.sin(t * 0.67 + i) * 4.2
      aim(d * (20 - i * 2), h, 6.5, 1.52 + i * 0.3, i === 1 ? cool : primary, 0.19 + kick * 0.36, 3.6)
    }
    for (const { aim, side, i, pt } of rims) {
      const aimX = pt.x + side * (art === 0 ? -2.3 - 0.2 * side : Math.cos(t * 0.61 + i * 0.33) * 5)
      const lit = art === 0 ? i % 2 === 1 || i === 4 : (Math.floor(ph * 1.5) + i) % 4 < 2
      aim(
        aimX,
        pt.y + 4.3,
        3.1,
        lit ? 1.22 : 0.78,
        lit ? accent : primary,
        lit ? 0.54 + 0.16 * energy + 0.26 * kick : 0.092,
        lit ? 2.3 : 1.4,
      )
    }
    lasers.visible = mode === 'pyramid' && art >= 2 && energy > 0.7
    if (lasers.visible) {
      lineMat.color.copy(accent)
      lineMat.opacity = soft ? 0.1 : 0.22 + 0.14 * kick
      for (const l of lasers.children) {
        const { d, i } = l.userData
        l.rotation.x = 1.17 + 0.12 * Math.sin(t * 0.43 + i * 0.05)
        l.rotation.z = d * (0.09 * i + 0.11 * Math.sin(t * 0.71))
      }
    }
  }
}
