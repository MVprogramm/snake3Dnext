import { Suspense, useEffect, useMemo } from 'react'
import { Canvas, useThree } from '@react-three/fiber'
import { Line, useGLTF } from '@react-three/drei'
import { Box3, BufferGeometry, Float32BufferAttribute, Group, Vector3 } from 'three'
import SportSnakeModel from '../assets/sportSnake/SportSnakeModel'
import { createDemoFrames } from '../assets/controlsDemo/replay'
import { appleCONFIG } from '../config/appleConfig'
import WebGLBoundary from './WebGLBoundary'

function Replay({ time, onReady }: { time: number; onReady: () => void }) {
  const { camera, size } = useThree()
  const frames = useMemo(createDemoFrames, [])
  const frame = frames[Math.min(frames.length - 1, Math.round(time * 60))]
  const { scene } = useGLTF('/green-apple.glb')
  const apple = useMemo(() => {
    // Same asset, resting orientation and normalization as the gameplay apple.
    const model = scene.clone(true)
    model.rotation.set(0, -Math.PI / 2, 0)
    const bounds = new Box3().setFromObject(model)
    const centre = bounds.getCenter(new Vector3())
    model.position.set(-centre.x, -centre.y, -bounds.min.z)
    const root = new Group()
    root.add(model)
    root.traverse(object => { object.castShadow = true; object.receiveShadow = true })
    return root
  }, [scene])
  const grid = useMemo(() => {
    const points: number[] = []
    for (let x = -15; x <= 15; x++) points.push(x, -6.5, .012, x, 6.5, .012)
    for (let y = -6; y <= 6; y++) points.push(-15.4, y, .012, 15.4, y, .012)
    return new BufferGeometry().setAttribute('position', new Float32BufferAttribute(points, 3))
  }, [])

  useEffect(() => {
    camera.up.set(0, 0, 1)
    camera.lookAt(0, 0, 0)
    camera.zoom = size.width / 34
    camera.updateProjectionMatrix()
  }, [camera, size.width])
  useEffect(onReady, [onReady])

  return <>
    <color attach='background' args={['#062b35']} />
    <ambientLight intensity={1.2} />
    <directionalLight position={[-10, -8, 24]} intensity={3.5} castShadow
      shadow-mapSize={[1024, 1024]} shadow-camera-left={-18} shadow-camera-right={18}
      shadow-camera-top={12} shadow-camera-bottom={-12} shadow-normalBias={.03} />
    <mesh receiveShadow position={[0, 0, -.015]}>
      <planeGeometry args={[31, 13.6]} /><meshStandardMaterial color='#077a6b' roughness={.8} />
    </mesh>
    <lineSegments geometry={grid}><lineBasicMaterial color='#78f9e0' transparent opacity={.3} /></lineSegments>
    <Line points={[[-15.5, -6.8, .02], [15.5, -6.8, .02], [15.5, 6.8, .02], [-15.5, 6.8, .02], [-15.5, -6.8, .02]]} color='#37dfff' lineWidth={2} />
    <Line points={[[-8.5, -3, .03], [2, -3, .03], [2, 3, .03], [9, 3, .03]]} color='#c4fff2' transparent opacity={.25} dashed dashSize={.12} gapSize={.35} />
    {frame.poses.map((pose, index) => <group key={index}
      position={[pose.x, pose.y, pose.z]} rotation={[pose.pitch, 0, pose.yaw, 'ZXY']}
      scale={index > 0 ? .65 + .35 * (1 - index / (frame.poses.length + 1)) : 1}>
      <SportSnakeModel part={index === 0 ? 'head' : index === frame.poses.length - 1 ? 'tail' : 'body'}
        mouth={frame.mouth} poseTime={frame.motionTime} />
    </group>)}
    <group position={[9, 3, appleCONFIG.zLocation]} scale={appleCONFIG.scale} visible={frame.appleVisible}>
      <primitive object={apple} dispose={null} />
    </group>
  </>
}

export default function ControlsDemoScene(props: { time: number; onReady: () => void }) {
  return <WebGLBoundary><Canvas orthographic shadows dpr={[1, 2]} camera={{ position: [0, -18, 36], near: .1, far: 150 }}>
    <Suspense fallback={null}><Replay {...props} /></Suspense>
  </Canvas></WebGLBoundary>
}
