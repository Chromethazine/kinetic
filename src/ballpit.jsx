import { useEffect, useRef } from 'react'
import {
  ACESFilmicToneMapping,
  AmbientLight,
  Color,
  InstancedMesh,
  MathUtils,
  MeshPhysicalMaterial,
  Object3D,
  PerspectiveCamera,
  Plane,
  PMREMGenerator,
  PointLight,
  Raycaster,
  Scene,
  ShaderChunk,
  SphereGeometry,
  SRGBColorSpace,
  Vector2,
  Vector3,
  WebGLRenderer,
} from 'three'
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'

class ThreeRunner {
  canvas
  camera
  cameraMinAspect
  cameraMaxAspect
  cameraFov
  maxPixelRatio
  minPixelRatio
  scene
  renderer
  size = { width: 0, height: 0, wWidth: 0, wHeight: 0, ratio: 0, pixelRatio: 0 }
  render = this.renderScene
  onBeforeRender = () => {}
  onAfterRender = () => {}
  onAfterResize = () => {}

  #animationFrame
  #config
  #elapsed = 0
  #isIntersecting = false
  #isRendering = false
  #lastTime = 0
  #resizeObserver
  #resizeTimer
  #intersectionObserver

  constructor(config) {
    this.#config = { ...config }
    this.camera = new PerspectiveCamera()
    this.cameraFov = this.camera.fov
    this.scene = new Scene()
    this.canvas = this.#config.canvas ?? document.getElementById(this.#config.id)

    if (!this.canvas) {
      throw new Error('Three: Missing canvas or id parameter')
    }

    this.canvas.style.display = 'block'
    this.renderer = new WebGLRenderer({
      canvas: this.canvas,
      powerPreference: 'high-performance',
      ...(this.#config.rendererOptions ?? {}),
    })
    this.renderer.outputColorSpace = SRGBColorSpace

    this.resize = this.resize.bind(this)
    this.handleResize = this.handleResize.bind(this)
    this.handleIntersection = this.handleIntersection.bind(this)
    this.handleVisibility = this.handleVisibility.bind(this)

    this.resize()
    this.bindEvents()
  }

  bindEvents() {
    if (!(this.#config.size instanceof Object)) {
      window.addEventListener('resize', this.handleResize)
      if (this.#config.size === 'parent' && this.canvas.parentNode) {
        this.#resizeObserver = new ResizeObserver(this.handleResize)
        this.#resizeObserver.observe(this.canvas.parentNode)
      }
    }

    this.#intersectionObserver = new IntersectionObserver(this.handleIntersection, {
      root: null,
      rootMargin: '0px',
      threshold: 0,
    })
    this.#intersectionObserver.observe(this.canvas)
    document.addEventListener('visibilitychange', this.handleVisibility)
  }

  unbindEvents() {
    window.removeEventListener('resize', this.handleResize)
    this.#resizeObserver?.disconnect()
    this.#intersectionObserver?.disconnect()
    document.removeEventListener('visibilitychange', this.handleVisibility)
  }

  handleIntersection(entries) {
    this.#isIntersecting = entries[0].isIntersecting
    if (this.#isIntersecting) {
      this.start()
    } else {
      this.stop()
    }
  }

  handleVisibility() {
    if (!this.#isIntersecting) return
    if (document.hidden) {
      this.stop()
    } else {
      this.start()
    }
  }

  handleResize() {
    if (this.#resizeTimer) clearTimeout(this.#resizeTimer)
    this.#resizeTimer = setTimeout(this.resize, 100)
  }

  resize() {
    let width
    let height

    if (this.#config.size instanceof Object) {
      width = this.#config.size.width
      height = this.#config.size.height
    } else if (this.#config.size === 'parent' && this.canvas.parentNode) {
      width = this.canvas.parentNode.offsetWidth
      height = this.canvas.parentNode.offsetHeight
    } else {
      width = window.innerWidth
      height = window.innerHeight
    }

    this.size.width = Math.max(1, width)
    this.size.height = Math.max(1, height)
    this.size.ratio = this.size.width / this.size.height
    this.updateCamera()
    this.updateRendererSize()
    this.onAfterResize(this.size)
  }

  updateCamera() {
    this.camera.aspect = this.size.width / this.size.height
    if (this.camera.isPerspectiveCamera && this.cameraFov) {
      if (this.cameraMinAspect && this.camera.aspect < this.cameraMinAspect) {
        this.adjustFov(this.cameraMinAspect)
      } else if (this.cameraMaxAspect && this.camera.aspect > this.cameraMaxAspect) {
        this.adjustFov(this.cameraMaxAspect)
      } else {
        this.camera.fov = this.cameraFov
      }
    }
    this.camera.updateProjectionMatrix()
    this.updateWorldSize()
  }

  adjustFov(aspect) {
    const tan = Math.tan(MathUtils.degToRad(this.cameraFov / 2)) / (this.camera.aspect / aspect)
    this.camera.fov = 2 * MathUtils.radToDeg(Math.atan(tan))
  }

  updateWorldSize() {
    if (this.camera.isPerspectiveCamera) {
      const fov = (this.camera.fov * Math.PI) / 180
      this.size.wHeight = 2 * Math.tan(fov / 2) * this.camera.position.length()
      this.size.wWidth = this.size.wHeight * this.camera.aspect
    }
  }

  updateRendererSize() {
    this.renderer.setSize(this.size.width, this.size.height)

    let pixelRatio = window.devicePixelRatio
    if (this.maxPixelRatio && pixelRatio > this.maxPixelRatio) {
      pixelRatio = this.maxPixelRatio
    } else if (this.minPixelRatio && pixelRatio < this.minPixelRatio) {
      pixelRatio = this.minPixelRatio
    }
    this.renderer.setPixelRatio(pixelRatio)
    this.size.pixelRatio = pixelRatio
  }

  start() {
    if (this.#isRendering) return

    const animate = () => {
      this.#animationFrame = requestAnimationFrame(animate)
      const now = performance.now()
      const delta = Math.min((now - this.#lastTime) / 1000, 0.1)
      this.#lastTime = now
      this.#elapsed += delta
      this.onBeforeRender({ delta, elapsed: this.#elapsed })
      this.render()
      this.onAfterRender({ delta, elapsed: this.#elapsed })
    }

    this.#isRendering = true
    this.#lastTime = performance.now()
    animate()
  }

  stop() {
    if (!this.#isRendering) return
    cancelAnimationFrame(this.#animationFrame)
    this.#isRendering = false
  }

  renderScene() {
    this.renderer.render(this.scene, this.camera)
  }

  clear() {
    this.scene.traverse((object) => {
      if (object.isMesh && typeof object.material === 'object' && object.material !== null) {
        Object.keys(object.material).forEach((key) => {
          const value = object.material[key]
          if (value !== null && typeof value === 'object' && typeof value.dispose === 'function') {
            value.dispose()
          }
        })
        object.material.dispose()
        object.geometry.dispose()
      }
    })
    this.scene.clear()
  }

  dispose() {
    this.unbindEvents()
    this.stop()
    this.clear()
    this.renderer.dispose()
  }
}

const interactions = new Map()
const pointerPosition = new Vector2()
let interactionEventsBound = false

function createInteraction(config) {
  const interaction = {
    position: new Vector2(),
    nPosition: new Vector2(),
    hover: false,
    touching: false,
    onEnter() {},
    onMove() {},
    onClick() {},
    onLeave() {},
    ...config,
  }

  if (!interactions.has(config.domElement)) {
    interactions.set(config.domElement, interaction)
    if (!interactionEventsBound) {
      document.body.addEventListener('pointermove', handlePointerMove)
      document.body.addEventListener('pointerleave', handlePointerLeave)
      document.body.addEventListener('click', handleClick)
      document.body.addEventListener('touchstart', handleTouchStart, { passive: false })
      document.body.addEventListener('touchmove', handleTouchMove, { passive: false })
      document.body.addEventListener('touchend', handleTouchEnd, { passive: false })
      document.body.addEventListener('touchcancel', handleTouchEnd, { passive: false })
      interactionEventsBound = true
    }
  }

  interaction.dispose = () => {
    interactions.delete(config.domElement)
    if (interactions.size === 0) {
      document.body.removeEventListener('pointermove', handlePointerMove)
      document.body.removeEventListener('pointerleave', handlePointerLeave)
      document.body.removeEventListener('click', handleClick)
      document.body.removeEventListener('touchstart', handleTouchStart)
      document.body.removeEventListener('touchmove', handleTouchMove)
      document.body.removeEventListener('touchend', handleTouchEnd)
      document.body.removeEventListener('touchcancel', handleTouchEnd)
      interactionEventsBound = false
    }
  }

  return interaction
}

function handlePointerMove(event) {
  pointerPosition.x = event.clientX
  pointerPosition.y = event.clientY
  processInteraction()
}

function processInteraction() {
  for (const [element, interaction] of interactions) {
    const rect = element.getBoundingClientRect()
    if (isInside(rect)) {
      updateInteractionPosition(interaction, rect)
      if (!interaction.hover) {
        interaction.hover = true
        interaction.onEnter(interaction)
      }
      interaction.onMove(interaction)
    } else if (interaction.hover && !interaction.touching) {
      interaction.hover = false
      interaction.onLeave(interaction)
    }
  }
}

function handleClick(event) {
  pointerPosition.x = event.clientX
  pointerPosition.y = event.clientY
  for (const [element, interaction] of interactions) {
    const rect = element.getBoundingClientRect()
    updateInteractionPosition(interaction, rect)
    if (isInside(rect)) interaction.onClick(interaction)
  }
}

function handlePointerLeave() {
  for (const interaction of interactions.values()) {
    if (interaction.hover) {
      interaction.hover = false
      interaction.onLeave(interaction)
    }
  }
}

function handleTouchStart(event) {
  if (event.touches.length === 0) return
  event.preventDefault()
  pointerPosition.x = event.touches[0].clientX
  pointerPosition.y = event.touches[0].clientY

  for (const [element, interaction] of interactions) {
    const rect = element.getBoundingClientRect()
    if (isInside(rect)) {
      interaction.touching = true
      updateInteractionPosition(interaction, rect)
      if (!interaction.hover) {
        interaction.hover = true
        interaction.onEnter(interaction)
      }
      interaction.onMove(interaction)
    }
  }
}

function handleTouchMove(event) {
  if (event.touches.length === 0) return
  event.preventDefault()
  pointerPosition.x = event.touches[0].clientX
  pointerPosition.y = event.touches[0].clientY

  for (const [element, interaction] of interactions) {
    const rect = element.getBoundingClientRect()
    updateInteractionPosition(interaction, rect)

    if (isInside(rect)) {
      if (!interaction.hover) {
        interaction.hover = true
        interaction.touching = true
        interaction.onEnter(interaction)
      }
      interaction.onMove(interaction)
    } else if (interaction.hover && interaction.touching) {
      interaction.onMove(interaction)
    }
  }
}

function handleTouchEnd() {
  for (const interaction of interactions.values()) {
    if (interaction.touching) {
      interaction.touching = false
      if (interaction.hover) {
        interaction.hover = false
        interaction.onLeave(interaction)
      }
    }
  }
}

function updateInteractionPosition(interaction, rect) {
  const { position, nPosition } = interaction
  position.x = pointerPosition.x - rect.left
  position.y = pointerPosition.y - rect.top
  nPosition.x = (position.x / rect.width) * 2 - 1
  nPosition.y = (-position.y / rect.height) * 2 + 1
}

function isInside(rect) {
  const { x, y } = pointerPosition
  return x >= rect.left && x <= rect.left + rect.width && y >= rect.top && y <= rect.top + rect.height
}

const { randFloat, randFloatSpread } = MathUtils
const sphere0Position = new Vector3()
const spherePosition = new Vector3()
const otherPosition = new Vector3()
const zeroVelocity = new Vector3()
const sphereVelocity = new Vector3()
const otherVelocity = new Vector3()
const deltaVector = new Vector3()
const collisionOffset = new Vector3()
const sphereImpulse = new Vector3()
const otherImpulse = new Vector3()

class Physics {
  constructor(config) {
    this.config = config
    this.positionData = new Float32Array(3 * config.count).fill(0)
    this.velocityData = new Float32Array(3 * config.count).fill(0)
    this.sizeData = new Float32Array(config.count).fill(1)
    this.center = new Vector3()
    this.resetPositions()
    this.setSizes()
  }

  resetPositions() {
    const { config, positionData } = this
    this.center.toArray(positionData, 0)
    for (let index = 1; index < config.count; index += 1) {
      const base = 3 * index
      positionData[base] = randFloatSpread(2 * config.maxX)
      positionData[base + 1] = randFloatSpread(2 * config.maxY)
      positionData[base + 2] = randFloatSpread(2 * config.maxZ)
    }
  }

  setSizes() {
    const { config, sizeData } = this
    sizeData[0] = config.size0
    for (let index = 1; index < config.count; index += 1) {
      sizeData[index] = randFloat(config.minSize, config.maxSize)
    }
  }

  update(frame) {
    const { config, center, positionData, sizeData, velocityData } = this
    let startIndex = 0

    if (config.controlSphere0) {
      startIndex = 1
      sphere0Position.fromArray(positionData, 0)
      sphere0Position.lerp(center, 0.1).toArray(positionData, 0)
      zeroVelocity.set(0, 0, 0).toArray(velocityData, 0)
    }

    for (let index = startIndex; index < config.count; index += 1) {
      const base = 3 * index
      spherePosition.fromArray(positionData, base)
      sphereVelocity.fromArray(velocityData, base)
      sphereVelocity.y -= frame.delta * config.gravity * sizeData[index]
      sphereVelocity.multiplyScalar(config.friction)
      sphereVelocity.clampLength(0, config.maxVelocity)
      spherePosition.add(sphereVelocity)
      spherePosition.toArray(positionData, base)
      sphereVelocity.toArray(velocityData, base)
    }

    for (let index = startIndex; index < config.count; index += 1) {
      const base = 3 * index
      spherePosition.fromArray(positionData, base)
      sphereVelocity.fromArray(velocityData, base)
      const radius = sizeData[index]

      for (let otherIndex = index + 1; otherIndex < config.count; otherIndex += 1) {
        const otherBase = 3 * otherIndex
        otherPosition.fromArray(positionData, otherBase)
        otherVelocity.fromArray(velocityData, otherBase)
        const otherRadius = sizeData[otherIndex]
        deltaVector.copy(otherPosition).sub(spherePosition)
        const distance = deltaVector.length()
        const sumRadius = radius + otherRadius

        if (distance < sumRadius) {
          const overlap = sumRadius - distance
          collisionOffset.copy(deltaVector).normalize().multiplyScalar(0.5 * overlap)
          sphereImpulse.copy(collisionOffset).multiplyScalar(Math.max(sphereVelocity.length(), 1))
          otherImpulse.copy(collisionOffset).multiplyScalar(Math.max(otherVelocity.length(), 1))
          spherePosition.sub(collisionOffset)
          sphereVelocity.sub(sphereImpulse)
          spherePosition.toArray(positionData, base)
          sphereVelocity.toArray(velocityData, base)
          otherPosition.add(collisionOffset)
          otherVelocity.add(otherImpulse)
          otherPosition.toArray(positionData, otherBase)
          otherVelocity.toArray(velocityData, otherBase)
        }
      }

      if (config.controlSphere0) {
        deltaVector.copy(sphere0Position).sub(spherePosition)
        const distance = deltaVector.length()
        const sumRadius0 = radius + sizeData[0]
        if (distance < sumRadius0) {
          const overlap = sumRadius0 - distance
          collisionOffset.copy(deltaVector.normalize()).multiplyScalar(overlap)
          sphereImpulse.copy(collisionOffset).multiplyScalar(Math.max(sphereVelocity.length(), 2))
          spherePosition.sub(collisionOffset)
          sphereVelocity.sub(sphereImpulse)
        }
      }

      if (Math.abs(spherePosition.x) + radius > config.maxX) {
        spherePosition.x = Math.sign(spherePosition.x) * (config.maxX - radius)
        sphereVelocity.x = -sphereVelocity.x * config.wallBounce
      }

      if (config.gravity === 0) {
        if (Math.abs(spherePosition.y) + radius > config.maxY) {
          spherePosition.y = Math.sign(spherePosition.y) * (config.maxY - radius)
          sphereVelocity.y = -sphereVelocity.y * config.wallBounce
        }
      } else if (spherePosition.y - radius < -config.maxY) {
        spherePosition.y = -config.maxY + radius
        sphereVelocity.y = -sphereVelocity.y * config.wallBounce
      }

      const maxBoundary = Math.max(config.maxZ, config.maxSize)
      if (Math.abs(spherePosition.z) + radius > maxBoundary) {
        spherePosition.z = Math.sign(spherePosition.z) * (config.maxZ - radius)
        sphereVelocity.z = -sphereVelocity.z * config.wallBounce
      }

      spherePosition.toArray(positionData, base)
      sphereVelocity.toArray(velocityData, base)
    }
  }
}

class BallMaterial extends MeshPhysicalMaterial {
  constructor(params) {
    super(params)
    this.uniforms = {
      thicknessDistortion: { value: 0.1 },
      thicknessAmbient: { value: 0 },
      thicknessAttenuation: { value: 0.1 },
      thicknessPower: { value: 2 },
      thicknessScale: { value: 10 },
    }
    this.defines.USE_UV = ''
    this.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, this.uniforms)
      shader.fragmentShader =
        `
        uniform float thicknessPower;
        uniform float thicknessScale;
        uniform float thicknessDistortion;
        uniform float thicknessAmbient;
        uniform float thicknessAttenuation;
      ` + shader.fragmentShader
      shader.fragmentShader = shader.fragmentShader.replace(
        'void main() {',
        `
        void RE_Direct_Scattering(const in IncidentLight directLight, const in vec2 uv, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, inout ReflectedLight reflectedLight) {
          vec3 scatteringHalf = normalize(directLight.direction + (geometryNormal * thicknessDistortion));
          float scatteringDot = pow(saturate(dot(geometryViewDir, -scatteringHalf)), thicknessPower) * thicknessScale;
          #ifdef USE_COLOR
            vec3 scatteringIllu = (scatteringDot + thicknessAmbient) * vColor.rgb;
          #else
            vec3 scatteringIllu = (scatteringDot + thicknessAmbient) * diffuse;
          #endif
          reflectedLight.directDiffuse += scatteringIllu * thicknessAttenuation * directLight.color;
        }

        void main() {
      `,
      )
      const lights = ShaderChunk.lights_fragment_begin.replaceAll(
        'RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );',
        `
          RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
          RE_Direct_Scattering(directLight, vUv, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, reflectedLight);
        `,
      )
      shader.fragmentShader = shader.fragmentShader.replace('#include <lights_fragment_begin>', lights)
    }
  }
}

const defaultConfig = {
  count: 200,
  colors: [0, 0, 0],
  ambientColor: 0xffffff,
  ambientIntensity: 1,
  lightIntensity: 200,
  materialParams: {
    metalness: 0.5,
    roughness: 0.5,
    clearcoat: 1,
    clearcoatRoughness: 0.15,
  },
  minSize: 0.5,
  maxSize: 1,
  size0: 1,
  gravity: 0.5,
  friction: 0.9975,
  wallBounce: 0.95,
  maxVelocity: 0.15,
  maxX: 5,
  maxY: 5,
  maxZ: 2,
  controlSphere0: false,
  followCursor: true,
}

const transformDummy = new Object3D()

class BallpitMesh extends InstancedMesh {
  constructor(renderer, config = {}) {
    const mergedConfig = { ...defaultConfig, ...config }
    const environment = new RoomEnvironment()
    const envMap = new PMREMGenerator(renderer, 0.04).fromScene(environment).texture
    const geometry = new SphereGeometry()
    const material = new BallMaterial({ envMap, ...mergedConfig.materialParams })
    material.envMapRotation.x = -Math.PI / 2
    super(geometry, material, mergedConfig.count)
    this.config = mergedConfig
    this.physics = new Physics(mergedConfig)
    this.createLights()
    this.setColors(mergedConfig.colors)
  }

  createLights() {
    this.ambientLight = new AmbientLight(this.config.ambientColor, this.config.ambientIntensity)
    this.add(this.ambientLight)
    this.light = new PointLight(this.config.colors[0], this.config.lightIntensity)
    this.add(this.light)
  }

  setColors(colors) {
    if (!Array.isArray(colors) || colors.length <= 1) return

    const gradientColors = colors.map((gradientColor) => new Color(gradientColor))
    const color = new Color()

    for (let index = 0; index < this.count; index += 1) {
      const scaled = Math.max(0, Math.min(1, index / this.count)) * (colors.length - 1)
      const colorIndex = Math.floor(scaled)
      const start = gradientColors[colorIndex]

      if (colorIndex >= colors.length - 1) {
        color.copy(start)
      } else {
        const alpha = scaled - colorIndex
        const end = gradientColors[colorIndex + 1]
        color.r = start.r + alpha * (end.r - start.r)
        color.g = start.g + alpha * (end.g - start.g)
        color.b = start.b + alpha * (end.b - start.b)
      }

      this.setColorAt(index, color)
      if (index === 0) this.light.color.copy(color)
    }

    this.instanceColor.needsUpdate = true
  }

  update(frame) {
    this.physics.update(frame)
    for (let index = 0; index < this.count; index += 1) {
      transformDummy.position.fromArray(this.physics.positionData, 3 * index)
      if (index === 0 && this.config.followCursor === false) {
        transformDummy.scale.setScalar(0)
      } else {
        transformDummy.scale.setScalar(this.physics.sizeData[index])
      }
      transformDummy.updateMatrix()
      this.setMatrixAt(index, transformDummy.matrix)
      if (index === 0) this.light.position.copy(transformDummy.position)
    }
    this.instanceMatrix.needsUpdate = true
  }
}

function createBallpit(canvas, config = {}) {
  const runner = new ThreeRunner({
    canvas,
    size: 'parent',
    rendererOptions: { antialias: true, alpha: true },
  })
  let spheres
  let paused = false

  runner.renderer.toneMapping = ACESFilmicToneMapping
  runner.camera.position.set(0, 0, 20)
  runner.camera.lookAt(0, 0, 0)
  runner.cameraMaxAspect = 1.5
  runner.resize()
  const initialConfig = {
    ...config,
    maxX: runner.size.wWidth / 2,
    maxY: runner.size.wHeight / 2,
  }
  initialize(initialConfig)

  const raycaster = new Raycaster()
  const plane = new Plane(new Vector3(0, 0, 1), 0)
  const point = new Vector3()

  canvas.style.touchAction = 'none'
  canvas.style.userSelect = 'none'
  canvas.style.webkitUserSelect = 'none'

  const interaction = createInteraction({
    domElement: canvas,
    onMove() {
      raycaster.setFromCamera(interaction.nPosition, runner.camera)
      runner.camera.getWorldDirection(plane.normal)
      raycaster.ray.intersectPlane(plane, point)
      spheres.physics.center.copy(point)
      spheres.config.controlSphere0 = true
    },
    onLeave() {
      spheres.config.controlSphere0 = false
    },
  })

  function initialize(nextConfig) {
    if (spheres) {
      runner.clear()
      runner.scene.remove(spheres)
    }
    spheres = new BallpitMesh(runner.renderer, nextConfig)
    runner.scene.add(spheres)
  }

  runner.onBeforeRender = (frame) => {
    if (!paused) spheres.update(frame)
  }

  runner.onAfterResize = (size) => {
    spheres.config.maxX = size.wWidth / 2
    spheres.config.maxY = size.wHeight / 2
  }
  runner.onAfterResize(runner.size)

  return {
    three: runner,
    get spheres() {
      return spheres
    },
    setCount(nextCount) {
      initialize({ ...spheres.config, count: nextCount })
    },
    togglePause() {
      paused = !paused
    },
    dispose() {
      interaction.dispose()
      runner.dispose()
    },
  }
}

export default function Ballpit({ className = '', followCursor = true, ...props }) {
  const canvasRef = useRef(null)
  const spheresInstanceRef = useRef(null)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return undefined

    spheresInstanceRef.current = createBallpit(canvas, { followCursor, ...props })

    return () => {
      spheresInstanceRef.current?.dispose()
      spheresInstanceRef.current = null
    }
    // The React Bits component initializes Three once and owns its own imperative lifecycle.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  return <canvas className={className} ref={canvasRef} style={{ width: '100%', height: '100%' }} />
}
