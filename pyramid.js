import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

export function makePyramid(root, box, dark, u) {
  // Edge attributes animate the full LED lattice in one draw call.
  const rail = [],
    indices = []
  const span = 2.02,
    step = span * Math.sqrt(0.75)
  function edge(x, y, dx, dy, orientation) {
    const bar = new T.BoxGeometry(span - 0.065, 0.055, 0.06)
    bar.rotateZ(Math.atan2(dy, dx))
    bar.translate(x + dx * 0.5, y + dy * 0.5, -7.5)
    for (let i = 0; i < bar.attributes.position.count; i++)
      indices.push(x + dx * 0.5, y + dy * 0.5, orientation)
    rail.push(bar)
  }
  for (let row = 0; row <= 5; row++) {
    const width = [6, 7, 8, 7.5, 7, 6.5][row]
    for (let col = -15; col <= 15; col++) {
      const x = (col + (row % 2) * 0.5) * span,
        y = 1.26 + row * step
      if (Math.abs(x / span) > width) continue
      if (x / span + 1 <= width) edge(x, y, span, 0, 0)
      if (row === 5) continue
      edge(x, y, span / 2, step, 1)
      edge(x, y, -span / 2, step, 2)
    }
  }
  const geo = mergeGeometries(rail)
  geo.setAttribute('unit', new T.Float32BufferAttribute(indices, 3))
  rail.forEach((g) => g.dispose())
  const curtain = new T.Mesh(
    geo,
    new T.ShaderMaterial({
      uniforms: u,
      vertexShader: `
      attribute vec3 unit;varying vec3 id;varying vec2 coord;
      void main(){coord=uv;id=unit;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}
    `,
      fragmentShader: `
      varying vec3 id;varying vec2 coord;
      uniform float t,bass,high,kick,cue,flash,beat,energy;
      uniform vec3 c1,c2;
      void main(){
        float side=sign(id.x),x=abs(id.x),y=id.y,k=id.z;
        float dir=side<0.?2.:1.;
        float index=floor(x/1.01+.1);
        float seed=fract(sin(index*18.07+y*7.2)*2295.);
        float mode=mod(cue,6.);
        float on=0.;
        if(mode<.5){
          float stepper=floor(beat/2.);
          float line=mod(index+stepper,5.);
          on=float(abs(k-dir)<.1)*float(line<2.||line>3.5)*float(y<8.5&&x<13.)*step(.05,seed);
        }else if(mode<1.5){
          on=smoothstep(.56,.94,sin(x*.62-t*2.-y*.52));
        }else if(mode<2.5){
          on=step(.6,fract(y*.21-t*.51))*float(k<.1||seed<.32);
        }else if(mode<3.5){
          float dist=length(vec2(x,y-4.));
          on=smoothstep(.6,.92,cos(dist*1.5-beat*1.5));
        }else if(mode<4.5){
          on=step(.54+.18*(1.-bass),fract(seed+floor(beat)*.381))*step(y,bass*8.+2.);
        }else{
          on=float(k==mod(floor(beat*.5),3.))*(.55+.45*sin(x*.8+t*2.));
        }
        float rim=1.-smoothstep(.06,.5,abs(coord.y-.5));
        vec3 tint=mix(c1,c2,.18+.8*seed);
        vec3 idle=c1*(.082+y*.002)*(.55+rim*.45);
        gl_FragColor=vec4(idle+tint*(on*(1.5+1.8*energy+kick*1.5)+flash*.48)*(.35+.65*rim),1.);
      }
    `,
    }),
  )
  root.add(curtain)
  const V = (...p) => new T.Vector3(...p)
  const bright = new T.MeshBasicMaterial({ color: 0xffffff })
  const frame = new T.MeshStandardMaterial({ color: 0x191a28, metalness: 0.68, roughness: 0.34 })
  const face = new T.MeshStandardMaterial({
    color: 0x080915,
    roughness: 0.58,
    metalness: 0.45,
    side: T.DoubleSide,
  })
  function triangle(a, b, c, mat) {
    const geometry = new T.BufferGeometry().setFromPoints([a, b, c])
    geometry.computeVertexNormals()
    root.add(new T.Mesh(geometry, mat))
  }
  function rod(a, b, w, d, mat, parent = root) {
    const v = b.clone().sub(a)
    const obj = box(w, v.length(), d, mat, 0, 0, 0, parent)
    obj.position.copy(a).lerp(b, 0.5)
    obj.quaternion.setFromUnitVectors(V(0, 1, 0), v.normalize())
    return obj
  }
  const emitter = new T.MeshBasicMaterial({ color: 0xffffff })
  const fixtures = []
  const apex = V(0, 9.55, -2.1),
    base = V(0, 1.05, 1.15),
    mid = V(0, 4.38, -0.42)
  const top = V(0, 9.55, -5.7)
  const ledPanels = []
  for (const side of [-1, 1]) {
    const a = V(5.24 * side, 1.05, 0.2),
      b = V(5.24 * side, 1.05, -5.7),
      p = V(2.32 * side, 4.38, -0.86)
    triangle(a, apex, top, face)
    triangle(a, top, b, face)
    triangle(a, p, base, face)
    triangle(mid, p, base, face)
    rod(a, apex, 0.55, 0.7, frame)
    rod(a.clone().add(V(side * 0.24, 0, 0.38)), apex.clone().add(V(0, 0.23, 0.42)), 0.045, 0.05, bright)
    rod(a, b, 0.18, 0.18, frame)
    rod(p, mid, 0.15, 0.16, frame)
    for (let i = 0; i < 8; i++) {
      const pt = a.clone().lerp(apex, (i + 0.28) / 8.45)
      pt.z += 0.46
      const bulb = new T.Mesh(new T.SphereGeometry(0.061, 10, 8), emitter)
      bulb.position.copy(pt)
      root.add(bulb)
      fixtures.push({ pt, side, i })
    }
    for (let row = 0; row < 20; row++) {
      const f = row / 20
      const start = base.clone().lerp(mid, f),
        end = a.clone().lerp(p, f)
      start.z += 0.035
      end.z += 0.04
      const led = new T.MeshBasicMaterial()
      rod(start, end, 0.062, 0.035, led)
      ledPanels.push({ led, f })
    }
  }
  triangle(
    apex,
    V(-5.24, 1.05, 0.2),
    V(5.24, 1.05, 0.2),
    new T.MeshBasicMaterial({ color: 0x010107, side: T.DoubleSide }),
  )
  // Booth in front of the backdrop.
  box(4.2, 0.38, 1.35, frame, 0, 4.19, -0.46)
  const rubber = new T.MeshStandardMaterial({ color: 0x0c0e19, metalness: 0.12, roughness: 0.5 })
  const visor = new T.MeshStandardMaterial({ color: 0x323545, roughness: 0.24, metalness: 0.61 })
  const edgeLight = new T.MeshBasicMaterial({ color: 0xe8eaff })
  const performers = [-1, 1].map((side) => {
    const person = new T.Group()
    person.position.set(side * 0.72, 4.18, -0.5)
    person.scale.setScalar(1.13)
    root.add(person)
    const torso = new T.Mesh(new T.CapsuleGeometry(0.255, 0.41, 5, 12), rubber)
    torso.scale.set(1.17, 1, 0.7)
    torso.position.y = 0.23
    person.add(torso)
    const head = new T.Group()
    head.position.set(0, 0.78, 0.065)
    person.add(head)
    const hood = new T.Mesh(new T.SphereGeometry(0.213, 20, 16), visor)
    hood.scale.set(0.93, 1.16, 1)
    head.add(hood)
    const mask = new T.Mesh(new T.SphereGeometry(0.19, 16, 12), rubber)
    mask.position.set(0, -0.02, 0.088)
    mask.scale.set(0.93, 0.77, 0.72)
    head.add(mask)
    box(0.26, 0.021, 0.028, edgeLight, 0, -0.01, 0.221, head)
    for (const d of [-1, 1]) {
      rod(V(0.245 * d, 0.46, 0), V(0.388 * d, 0.16, 0.11), 0.14, 0.16, rubber, person)
      rod(V(0.388 * d, 0.16, 0.11), V(0.29 * d, 0.26, 0.46), 0.123, 0.12, rubber, person)
    }
    return { person, head, side }
  })
  for (let i = -16; i <= 16; i++) box(0.062, 0.044, 0.092, i % 3 ? frame : edgeLight, i * 0.114, 4.41, 0.12)
  return {
    fixtures,
    update({ t, ph, amp, kick, main, accent, art }) {
      bright.color.copy(accent).multiplyScalar(0.08 + kick * 0.36)
      emitter.color.copy(accent).multiplyScalar(3.75)
      edgeLight.color.copy(accent).multiplyScalar(0.9)
      for (const { led, f } of ledPanels) {
        const strip = Math.cos(f * 17 - ph * 1.3)
        const pulse = art === 0 ? 0.005 : art === 2 ? 0.36 : 0.105
        led.color.copy(main).multiplyScalar(pulse * (0.6 + strip * 0.4 + kick * 0.26))
      }
      for (const { person, head, side } of performers) {
        person.rotation.z = side * 0.048 * Math.sin(ph * 1.55 + side)
        person.rotation.x = 0.06 + 0.048 * amp * Math.cos(ph * Math.PI * 2)
        head.rotation.x = 0.16 + 0.17 * amp * Math.cos(ph * Math.PI * 2 + side * 0.2)
        head.rotation.y = -0.18 * side + 0.34 * Math.sin(t * 0.74 + side)
      }
    },
  }
}
