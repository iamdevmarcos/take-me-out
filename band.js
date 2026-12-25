import * as T from 'three'
import { makeMusicians } from './musicians.js'

export function makeBand(root, box, dark, lip, u) {
  const musicians = makeMusicians(root, box, dark, lip)
  const wall = new T.ShaderMaterial({
    uniforms: u,
    vertexShader:
      'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `
      varying vec2 v;
      uniform vec3 c1,c2;
      uniform float t,beat,kick,bass,cue,flash,energy;
      void main(){
        vec2 cells=vec2(440.,177.);
        vec2 q=(floor(v*cells)+.5)/cells;
        vec2 p=(q-.5)*vec2(2.48,1.);
        float gap=step(.038,fract(q.x*12.))*step(.028,fract(q.y*4.));
        float x=p.x-.53*p.y;
        float stripe=abs(fract(x*1.4+.5-t*.045)-.5);
        float mask=1.-smoothstep(.23,.238,stripe);
        float line=1.-smoothstep(.012,.021,abs(stripe-.29));
        if(cue>.5&&cue<1.5){
          float r=length(p-vec2(0.,.04));
          mask=1.-smoothstep(.34,.35,r-kick*.046);
          line=1.-smoothstep(.012,.02,abs(r-.391-.06*bass));
        }else if(cue>1.5&&cue<2.5){
          float ray=fract(atan(p.y+.66,p.x)*6.+beat*.032);
          mask=step(.58,ray);
          line=step(.964,ray);
        }else if(cue>2.5){
          float z=fract((abs(p.x)+p.y*.71)*3.9-beat*.16);
          mask=step(.37,z);
          line=step(.964,z);
        }
        float dots=1.-smoothstep(.3,.53,length(fract(v*cells)-.5));
        float lamps=mix(dots,.65,smoothstep(.5,1.24,fwidth(v.x)*cells.x));
        float falloff=smoothstep(.04,.47,v.y)*(1.-.28*abs(p.x));
        vec3 light=c1*(.034+mask*(.34+kick*.25)+.057*bass)+c2*(line*.78+flash*.52);
        gl_FragColor=vec4(light*gap*lamps*(.24+falloff)+.001,1.);
      }
    `,
  })
  const screen = new T.Mesh(new T.PlaneGeometry(21, 8.45), wall)
  screen.position.set(0, 5.59, -7.96)
  root.add(screen)
  const grille = new T.MeshStandardMaterial({ color: 0x272326, roughness: 0.7 })
  const trim = new T.MeshStandardMaterial({ color: 0x8e8580, metalness: 0.6, roughness: 0.4 })
  for (const d of [-1, 1]) {
    for (const x of [5.96, 7.36]) {
      for (let j = 0; j < 2; j++) {
        const y = 1.57 + j * 1.14
        box(1.32, 1.1, 0.67, dark, d * x, y, -3.32)
        box(1.22, 0.96, 0.03, grille, d * x, y, -2.96)
        box(0.28, 0.055, 0.036, trim, d * x, y + 0.27, -2.93)
      }
      box(1.12, 0.37, 0.57, dark, x * d, 3.48, -3.34)
      box(0.96, 0.077, 0.022, trim, x * d, 3.42, -3.037)
    }
    for (const x of [1.36, 4.57, 6.81]) {
      const wedge = box(1.12, 0.45, 0.64, dark, d * x, 1.23, 1.31)
      wedge.rotation.x = -0.26
      box(0.94, 0.045, 0.48, grille, d * x, 1.445, 1.25).rotation.x = -0.26
    }
    for (const x of [8.99, 10.82, 12.66]) {
      box(0.25, 9, 0.26, dark, x * d, 5.47, -5.88)
      for (let y = 1.6; y < 10; y += 0.67) box(0.45, 0.05, 0.07, trim, d * x, y, -5.72)
    }
  }
  // The lamp banks share two draw calls, even on the close camera.
  const lights = []
  for (const d of [-1, 1]) {
    for (const x of [8.99, 10.82, 12.66]) {
      for (let j = 0; j < 7; j++)
        for (let k = 0; k < 4; k++) {
          lights.push([
            x * d + ((k % 2) - 0.5) * 0.329,
            1.86 + 1.22 * j + (Math.floor(k / 2) - 0.5) * 0.336,
            -5.32,
            j,
          ])
        }
    }
    for (const x of [2.83, 4.93, 6.94]) {
      for (let k = 0; k < 6; k++)
        lights.push([d * x + ((k % 3) - 1) * 0.272, 3.91 + Math.floor(k / 3) * 0.27, -5.1, 2])
    }
  }
  const lamps = new T.InstancedMesh(
    new T.SphereGeometry(0.119, 10, 7),
    new T.MeshBasicMaterial(),
    lights.length,
  )
  const housings = new T.InstancedMesh(new T.CylinderGeometry(0.163, 0.13, 0.37, 12), grille, lights.length)
  const m = new T.Matrix4(),
    col = new T.Color()
  lights.forEach(([x, y, z], i) => {
    lamps.setMatrixAt(i, m.makeTranslation(x, y, z))
    housings.setMatrixAt(i, m.makeRotationX(Math.PI / 2).setPosition(x, y, z - 0.213))
  })
  root.add(lamps, housings)
  return (state) => {
    const { ph, kick, main, accent, amp, soft } = state
    lights.forEach(([x, y, z, j], i) => {
      const sweep = 0.5 + 0.5 * Math.sin(j * 0.96 + Math.abs(x) * 1.48 - ph * 0.45)
      col
        .copy(accent)
        .lerp(main, 0.23)
        .multiplyScalar((0.14 + sweep ** 4 * 2.82 + kick * (soft ? 0.4 : 1.2)) * (0.48 + 0.57 * amp))
      lamps.setColorAt(i, col)
    })
    lamps.instanceColor.needsUpdate = true
    musicians(state)
  }
}
