/* A stage for the tests: loom's own copy of three.js and a real scene, with no canvas and no GPU. It keeps what a
   drawing adds to the scene and where the camera was last put, which is all the drawing's tests read. */
import { createRequire } from 'node:module'
import { pathToFileURL } from 'node:url'

// three.js is loom's to depend on, so it is found from where loom is.
const three = createRequire(import.meta.resolve('@brgv/loom')).resolve('three/webgpu')
const THREE = await import(pathToFileURL(three).href)

/** A stage as loom opens one, with `looked` (where the camera was last put) and `names()` (what stands in the scene,
 * in the order it was added). */
export function openTestStage() {
  const scene = new THREE.Scene()
  let looked = null
  return {
    three: THREE,
    scene,
    backend: 'webgl',
    renderer: null,
    // It sees only 100 m, less than the made-up worlds reach, so the tests see the drawing make it see further.
    camera: new THREE.PerspectiveCamera(50, 1, 0.1, 100),
    get looked() { return looked },
    names: () => scene.children.map(child => child.name || child.type),
    look(from, at, up = { x: 0, y: 0, z: 1 }) { looked = { from, at, up } },
    onScreen: () => null,
    render() {},
    close() {},
  }
}
