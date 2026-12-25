import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

// One mesh per crowd pose. The GPU animates each instance.
export function makeCrowd(scene, u, small) {
  let seed = 54791
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  const V = (...p) => new T.Vector3(...p),
    Y = V(0, 1, 0)
  const body = new T.ShaderMaterial({
    uniforms: u,
    vertexShader: `
    uniform float beat,energy,t,crowd;
    varying vec3 n,point,eye;
    varying float variation;
    void main(){
      vec3 origin=instanceMatrix[3].xyz;
      float p=fract(origin.x*.28+origin.z*.37);
      float lift=smoothstep(.65,2.2,position.y);
      vec3 v=position;
      v.x+=lift*(.025+.21*p)*sin(t*1.6+p*62.);
      float pulse=fract(beat*.5+.11*p-.012*origin.z);
      float j=max(0.,1.-pow(abs(pulse-.35)*3.85,2.));
      v.y+=energy*(.02+.082*p)*(.5-.5*cos(6.283*(beat+p*.27)));
      v.y+=crowd*(.085+.20*p)*j;
      v.x+=crowd*lift*.157*sin(beat*3.142+p*26.);
      v.z+=lift*.06*cos(t*1.4+p*24.);
      n=normalize(mat3(instanceMatrix)*normal);
      point=(instanceMatrix*vec4(v,1.)).xyz;
      eye=cameraPosition-point;variation=p;
      gl_Position=projectionMatrix*viewMatrix*vec4(point,1.);
    }`,
    fragmentShader: `
    varying vec3 n,point,eye;varying float variation;
    uniform vec3 c1,c2;uniform float kick,energy;
    void main(){
      vec3 N=normalize(n);
      float fres=pow(1.-abs(dot(N,normalize(eye))),3.0);
      float light=max(0.,dot(N,normalize(vec3(0.,6.,-4.)-point))+.2);
      float range=1.-smoothstep(3.,24.,point.z);
      float rim=(.22+.78*variation)*(.4+.6*energy+.4*kick);
      vec3 edge=mix(c1,c2,.13)*(.035+range*.24)*rim*light*(.35+fres*2.7);
      vec3 haze=c1*(.003+range*range*.019)*(.15+.85*smoothstep(.6,2.,point.y));
      gl_FragColor=vec4(edge+haze+vec3(.00055,.00047,.001),1.);
    }`,
  })
  const phones = body.clone()
  phones.uniforms = u
  phones.fragmentShader = `
    varying float variation;uniform vec3 c1,c2;varying vec3 point;
    void main(){
      float line=sin((point.x+point.y*1.45)*120.)*cos(point.y*111.);
      vec3 col=mix(c1,c2,.42+line*.38);
      gl_FragColor=vec4(col*(.51+variation*.62)*(.2+.8*smoothstep(1.,6.,length(cameraPosition-point))),1.);
    }`
  const poses = Array.from({ length: 8 }, () => [])
  const rows = small ? 35 : 48,
    cols = small ? 45 : 60
  for (let row = 0; row < rows; row++)
    for (let col = 0; col < cols; col++) {
      const x = (col - (cols - 1) * 0.5) * 0.62 + (rnd() - 0.5) * 0.37
      const z = 3.8 + row * 0.68 + (rnd() - 0.5) * 0.42
      const d = Math.abs(x)
      if (z < 18 && d > 14) continue
      const k = rnd()
      let pose =
        k < 0.62
          ? 0
          : k < 0.78
            ? 1
            : k < 0.83
              ? 2
              : k < 0.88
                ? 3
                : k < 0.91
                  ? 4
                  : k < 0.96
                    ? 5
                    : k < 0.98
                      ? 6
                      : 7
      if (z > 15 && z < 21 && pose > 5) pose = 1
      if (z > 15 && z < 21 && d < 0.95 && pose >= 2) pose = 3
      if (z < 15 && rnd() > 0.955) pose = 6
      poses[pose].push({
        x,
        z,
        scale: 0.89 + rnd() * 0.23,
        yaw: Math.atan2(x, z + 2) * 0.85 + (rnd() - 0.5) * 0.64,
        tilt: (rnd() - 0.5) * 0.13,
      })
    }
  const dummy = new T.Object3D()
  for (const [pose, instances] of poses.entries()) {
    const shapes = []
    const oval = (x, y, z, w, h, d) => {
      const g = new T.SphereGeometry(1, 8, 6)
      g.scale(w, h, d)
      g.translate(x, y, z)
      shapes.push(g)
    }
    function rod(a, b, top, bottom = top) {
      const dir = b.clone().sub(a)
      const geo = new T.CylinderGeometry(top, bottom, dir.length(), 6, 1, true)
      geo.applyQuaternion(new T.Quaternion().setFromUnitVectors(Y, dir.normalize()))
      geo.translate(...a.lerp(b, 0.5).toArray())
      shapes.push(geo)
    }
    oval(0, 0.85, 0, 0.263, 0.586, 0.171)
    oval(0, 1.34, 0, 0.31, 0.157, 0.157)
    oval(0, 1.5, 0, 0.09, 0.188, 0.092)
    oval(0, 1.664, -0.025, 0.141, 0.181, 0.16)
    oval(0, 1.73, 0.015, 0.149, 0.136, 0.145)
    if (pose === 1 || pose === 5) oval(0, 1.52, 0.067, 0.165, 0.25, 0.13)
    if (pose === 4) oval(0, 1.877, 0.08, 0.095, 0.098, 0.09)
    for (const side of [-1, 1]) {
      oval(0.14 * side, 1.644, -0.032, 0.022, 0.047, 0.04)
      const raised = pose >= 2 && (pose === 6 || pose === 7 || side === (pose % 2 ? 1 : -1))
      const elbow = V(side * (raised ? 0.394 : 0.277), raised ? 1.81 : 1.02, -0.08)
      rod(V(side * 0.215, 1.38, 0), elbow.clone(), 0.075, 0.104)
      if (!raised) continue
      const phone = pose >= 6
      const x = side * (phone ? 0.108 : pose === 3 ? 0.25 : pose === 2 ? 0.57 : 0.42)
      const y = phone ? 2.13 : pose === 5 ? 2.28 : pose === 3 ? 2.15 : 2.196
      const z = phone ? -0.28 : -0.11
      rod(elbow.clone(), V(x, y, z), 0.044, 0.074)
      oval(elbow.x, elbow.y, elbow.z, 0.076, 0.079, 0.083)
      oval(x, y + 0.043, z, 0.067, 0.098, 0.044)
      if (!phone) {
        for (let finger = -1.5; finger <= 1.5; finger++) {
          const open = pose === 2 || pose === 5 || (pose === 4 && Math.abs(finger) === 1.5)
          const len = open ? 0.194 - 0.021 * Math.abs(finger) : 0.11
          rod(
            V(x + 0.021 * finger, y + 0.058, z),
            V(x + finger * (open ? 0.054 : 0.028), y + len, z - 0.02),
            0.009,
            0.014,
          )
        }
        rod(V(x, y + 0.01, z), V(x - side * (pose === 3 ? 0.059 : 0.113), y + 0.098, z), 0.018, 0.024)
      }
    }
    if (pose >= 6) shapes.push(new T.BoxGeometry(0.184, 0.091, 0.024).translate(0, 2.19, -0.279))
    const geometry = mergeGeometries(shapes)
    shapes.forEach((g) => g.dispose())
    const crowd = new T.InstancedMesh(geometry, body, instances.length)
    const displays =
      pose >= 6
        ? new T.InstancedMesh(
            new T.PlaneGeometry(0.147, 0.072).translate(0, 2.19, -0.242),
            phones,
            instances.length,
          )
        : null
    instances.forEach(({ x, z, scale, yaw, tilt }, i) => {
      dummy.position.set(x, 0, z)
      dummy.rotation.set(0, yaw, tilt)
      dummy.scale.setScalar(scale)
      dummy.updateMatrix()
      crowd.setMatrixAt(i, dummy.matrix)
      displays?.setMatrixAt(i, dummy.matrix)
    })
    scene.add(crowd)
    if (displays) scene.add(displays)
  }
}
