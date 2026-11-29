import * as THREE from 'three';

export function mountOrbit(host) {
  let renderer;
  try { renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true }); }
  catch { host.classList.add('orbit-fallback'); return; }
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.75));
  renderer.domElement.setAttribute('aria-hidden', 'true');
  host.append(renderer.domElement);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(32, 1, .1, 100);
  camera.position.set(0, 0, 11);
  const rig = new THREE.Group();
  scene.add(rig);
  const globe = new THREE.Group();
  rig.add(globe);
  const sphere = new THREE.Mesh(new THREE.SphereGeometry(1.15, 72, 48), new THREE.ShaderMaterial({
    uniforms: { time: { value: 0 } },
    vertexShader: `varying vec3 n; varying vec3 p; void main(){p=position;n=normalize(normalMatrix*normal);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader: `uniform float time; varying vec3 n; varying vec3 p;
      void main(){
        float rim=pow(1.-max(n.z,0.),2.8);
        float light=max(dot(n,normalize(vec3(-.65,.9,.45))),0.);
        float flow=sin(p.y*14.+sin(p.x*4.+p.z*3.)*2.+time*.3)*.5+.5;
        float grain=fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453);
        vec3 dark=vec3(.026,.084,.106);vec3 tint=vec3(.08,.53,.45);
        vec3 col=dark+tint*light*(.22+flow*.22)+rim*vec3(.04,.53,.39)+grain*.027;
        gl_FragColor=vec4(col,1.);
      }`
  }));
  globe.add(sphere);
  const gridMat = new THREE.LineBasicMaterial({ color: 0x70e9c0, transparent: true, opacity: .23 });
  const line = (fn, mat, parent, n = 100) => {
    const points = Array.from({ length: n + 1 }, (_, i) => fn(i / n * Math.PI * 2));
    const item = new THREE.Line(new THREE.BufferGeometry().setFromPoints(points), mat);
    parent.add(item);
  };
  for (let i = -4; i <= 4; i++) {
    const lat = i * Math.PI / 11;
    line(t => new THREE.Vector3(1.156*Math.cos(lat)*Math.cos(t), 1.156*Math.sin(lat), 1.156*Math.cos(lat)*Math.sin(t)), gridMat, globe);
  }
  for (let i = 0; i < 12; i++) {
    const lon = i * Math.PI / 12;
    line(t => new THREE.Vector3(1.156*Math.cos(lon)*Math.cos(t), 1.156*Math.sin(t), 1.156*Math.sin(lon)*Math.cos(t)), gridMat, globe);
  }
  const orbiters = [];
  [[0.4,-.31,1.65,0x9cf9cd],[1.07,.61,1.92,0xa999ff],[-.43,-.68,2.24,0x76aaf8]].forEach(([x,z,r,color],i) => {
    const group = new THREE.Group();
    group.rotation.set(x, 0, z); rig.add(group);
    line(t => new THREE.Vector3(r*Math.cos(t),0,r*Math.sin(t)), new THREE.LineBasicMaterial({color, transparent:true,opacity:.48}), group, 150);
    const dot = new THREE.Mesh(new THREE.SphereGeometry(.047,16,12),new THREE.MeshBasicMaterial({color}));
    group.add(dot);
    const glow = new THREE.Mesh(new THREE.SphereGeometry(.093,16,12),new THREE.MeshBasicMaterial({color,transparent:true,opacity:.19,depthWrite:false,blending:THREE.AdditiveBlending}));
    dot.add(glow);
    orbiters.push({dot,r,phase:[.8,3.65,5.45][i], speed:[.32,-.21,.16][i]});
  });
  let seed = 172;
  const random = () => ((seed = (Math.imul(1664525,seed)+1013904223)>>>0)/4294967296);
  const positions = Array.from({length: 750}, (_, i) => (random()-.5)*[12,8,6][i%3]);
  const stars = new THREE.BufferGeometry();
  stars.setAttribute('position', new THREE.Float32BufferAttribute(positions,3));
  scene.add(new THREE.Points(stars,new THREE.PointsMaterial({color:0x94c4dc,size:.018,transparent:true,opacity:.57})));
  let yaw = -.28, pitch = .33, drag = null;
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const render = (ms = 0) => {
    const t = motion.matches ? 0 : ms / 1000;
    rig.rotation.set(pitch,yaw,0);
    globe.rotation.set(.12,t*.18,-.17);
    sphere.material.uniforms.time.value = t;
    orbiters.forEach(({dot,r,phase,speed}) => dot.position.set(r*Math.cos(phase+t*speed),0,r*Math.sin(phase+t*speed)));
    renderer.render(scene,camera);
  };
  new ResizeObserver(() => {
    const {clientWidth:w,clientHeight:h} = host;
    if (!w || !h) return;
    camera.aspect = w/h;
    camera.position.z = camera.aspect < 1.25 ? 12 : 10.6;
    camera.updateProjectionMatrix(); renderer.setSize(w,h,false); render(performance.now());
  }).observe(host);
  renderer.setAnimationLoop(ms => { if (!document.hidden && !motion.matches) render(ms); });
  motion.addEventListener('change', () => render(performance.now()));
  host.addEventListener('pointerdown', e => { if (!e.isPrimary || e.button !== 0) return; drag = [e.clientX,e.clientY]; host.setPointerCapture(e.pointerId); });
  host.addEventListener('pointermove', e => {
    if (!e.isPrimary || !drag) return;
    yaw += (e.clientX-drag[0])*.009;
    pitch = Math.max(-1.2,Math.min(1.2,pitch+(e.clientY-drag[1])*.009));
    drag = [e.clientX,e.clientY]; render(performance.now());
  });
  host.addEventListener('lostpointercapture', () => { drag = null; });
}
