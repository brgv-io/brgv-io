// Made-up arguments and answers for every function on the menu: one that fits and some that do not. Nothing here is
// a real world, round or picture.
import { emptyRecord } from '@brgv/world'

export const PICTURE = `${'0a'.repeat(32)}.png`
export const ROUND = '2f1d7c1e-6c1f-4c50-9a55-0d3a1b7e9c11'
export const EARLIER = '8b9c2a34-1d2e-4f56-8a7b-9c0d1e2f3a4b'
export const WHEN = '2026-12-11T09:30:00.000Z'
export const BYTES = { type: 'image/png', data: 'iVBORw0KGgo=' }
export const RECORD = { ...emptyRecord('dunes'), terrain: [{ element: 'dunes', version: 1, settings: { blobs: { count: 3 } } }] }
export const BRIEF = { name: 'Dunes', description: 'A field of dunes at dusk.\nThe home world.', references: [PICTURE], revision: 3, savedAt: WHEN }
export const WORLD = { id: 'dunes', brief: BRIEF, step: 'terrain', madeAt: WHEN, changedAt: WHEN, archived: false }
export const SUMMARY = { id: ROUND, world: 'dunes', name: 'Dunes · Blobs', step: 'terrain', savedBy: 'Claude Code', savedAt: WHEN, from: EARLIER, uses: [{ element: 'dunes', version: 1 }], still: null, check: null }
export const VERSION = { world: 'dunes', number: 1, round: ROUND, madeAt: WHEN, shipping: 'not shipped', pullRequest: null }
const LINK = 'https://github.com/brgv-io/brgv-io/pull/12'
export const ELEMENT = { id: 'test-block', name: 'Test block', says: 'A block to try the pipeline with.', registeredBy: 'Claude Code', registeredAt: WHEN, build: 0, changedAt: WHEN }
export const MADE = { id: 'test-block', name: 'Test block', says: 'A block to try the pipeline with.', build: 4, approvedBy: 'Bhargav', approvedAt: WHEN }
const SAVED = { id: 'tall-and-white', name: 'Tall and white', values: { height: 3, colour: 'tile-white' }, look: { family: 'soft', values: {} }, savedBy: 'Bhargav', savedAt: WHEN }
export const CONTROLS = {
  height: { title: 'Height', says: 'How high the block is, in steps.', value: 1, min: 1, max: 5, step: 1 },
  colour: { title: 'Colour', says: 'The colour of the block.', options: ['tile-black', 'tile-white'] },
}
export const PLAN_DRAFT = {
  said: 'A path with trees on either side.',
  floor: { x: 10, y: 6 },
  elements: [
    { id: 'path', name: 'Path', says: 'A flat path to walk on, 2 tiles wide.', size: { x: 10, y: 2, steps: 1 } },
    { id: 'tree', name: 'Tree', says: 'One tree on one tile.', size: { x: 1, y: 1, steps: 5 } },
  ],
  places: [{ element: 'path', x: 0, y: 2 }, { element: 'tree', x: 0, y: 1 }, { element: 'tree', x: 8, y: 4 }],
  assumed: ['The floor is 10 by 6 tiles.', 'The path is straight, 2 tiles wide, down the middle.'],
}
export const PLAN = { ...PLAN_DRAFT, world: 'dunes', number: 2, registeredBy: 'Claude Code', registeredAt: WHEN, approvedAt: null }
export const CODE = 'export function draw(scene) {\n  const object = new scene.three.Group()\n  return { object, dispose() {} }\n}\n'

/** For each function: arguments that fit, arguments that do not, and an answer that fits. */
export const SAMPLES = {
  worlds_list: {
    args: {},
    bad: [{ archived: true }],
    answer: { ok: true, worlds: [{ id: 'dunes', name: 'Dunes', line: 'A field of dunes at dusk.', still: PICTURE, step: 'terrain', changedAt: WHEN }, { id: 'salt-flats', name: 'Salt flats', line: '', still: null, step: 'terrain', changedAt: WHEN }] },
  },
  worlds_show: { args: { world: 'dunes' }, bad: [{}, { world: 'Dunes' }], answer: { ok: true, world: WORLD } },
  worlds_create: { args: { name: 'Salt flats', description: '' }, bad: [{ name: '', description: '' }, { name: 'Salt flats' }, { name: 'Salt flats', description: '', id: 'salt' }], answer: { ok: true, world: { ...WORLD, id: 'salt-flats' } } },
  worlds_brief: { args: { world: 'dunes', from: 3, name: 'Dunes', description: 'At dusk.' }, bad: [{ world: 'dunes', name: 'Dunes', description: '' }, { world: 'dunes', from: 0, name: 'Dunes', description: '' }], answer: { ok: true, brief: { ...BRIEF, revision: 4 } } },
  worlds_archive: { args: { world: 'dunes' }, bad: [{ world: 7 }], answer: { ok: true, world: { ...WORLD, archived: true } } },
  references_add: { args: { world: 'dunes', picture: BYTES }, bad: [{ world: 'dunes', picture: PICTURE }, { world: 'dunes', picture: { type: 'image/gif', data: 'R0lGODlh' } }], answer: { ok: true, picture: PICTURE, brief: BRIEF } },
  references_remove: { args: { world: 'dunes', picture: PICTURE }, bad: [{ world: 'dunes', picture: 'dunes.png' }], answer: { ok: true, brief: { ...BRIEF, references: [], revision: 4 } } },
  rounds_list: { args: { world: 'dunes' }, bad: [{}], answer: { ok: true, rounds: [SUMMARY, { ...SUMMARY, id: EARLIER, savedBy: 'Bhargav', from: null, still: PICTURE, check: { fps: 58, triangles: 131072, device: 'iPhone' } }] } },
  rounds_show: { args: { world: 'dunes', round: ROUND }, bad: [{ world: 'dunes', round: 'latest' }], answer: { ok: true, round: { ...SUMMARY, record: RECORD } } },
  rounds_save: {
    args: { world: 'dunes', id: ROUND, name: 'Dunes · Blobs', step: 'terrain', from: EARLIER, record: RECORD },
    bad: [{ world: 'dunes', name: 'Dunes · Blobs', step: 'terrain', from: null, record: RECORD }, { world: 'dunes', id: ROUND, name: 'Dunes · Blobs', step: 'camera', from: null, record: RECORD }, { world: 'dunes', id: ROUND, name: 'Dunes · Blobs', step: 'terrain', from: null, record: { ...RECORD, format: 2 } }],
    answer: { ok: true, round: SUMMARY },
  },
  rounds_rename: { args: { world: 'dunes', round: ROUND, name: 'Taller crests' }, bad: [{ world: 'dunes', round: ROUND, name: '  ' }], answer: { ok: true, round: { ...SUMMARY, name: 'Taller crests' } } },
  versions_make: { args: { world: 'dunes', round: ROUND, number: 1 }, bad: [{ world: 'dunes', round: ROUND }, { world: 'dunes', round: ROUND, number: 0 }], answer: { ok: true, version: VERSION } },
  versions_list: { args: { world: 'dunes' }, bad: [{ world: '' }], answer: { ok: true, versions: [VERSION, { ...VERSION, number: 2, shipping: 'shipping', pullRequest: LINK }] } },
  versions_shipping: { args: { world: 'dunes', number: 1, shipping: 'shipping', pullRequest: LINK }, bad: [{ world: 'dunes', number: 1, shipping: 'shipping', pullRequest: 'https://example.com/pull/12' }, { world: 'dunes', number: 1, shipping: 'sent', pullRequest: LINK }], answer: { ok: true, version: { ...VERSION, shipping: 'shipping', pullRequest: LINK } } },
  library_list: {
    args: {},
    bad: [{ element: 'dunes' }],
    answer: { ok: true, elements: [{ id: 'dunes', name: 'Dunes', version: 1, pruned: true }, { id: 'dunes', name: 'Dunes', version: 2, pruned: false, says: 'A made-up field of dunes.', places: ['terrain'], needs: [], gives: ['shape'], stages: [{ value: 'blobs', title: 'Blobs', says: 'Lay the blobs out.', controls: ['blobs.count'] }], settings: { type: 'object' }, defaults: { blobs: { count: 3 } } }] },
  },
  elements_register: { args: { name: 'Test block', says: 'A block to try the pipeline with.' }, bad: [{ name: 'Test block' }, { name: '', says: 'A block.' }, { name: 'Test block', says: 'One line.\nAnother.' }, { id: 'test-block', name: 'Test block', says: 'A block.' }], answer: { ok: true, element: ELEMENT } },
  elements_list: { args: {}, bad: [{ archived: true }], answer: { ok: true, elements: [ELEMENT, { ...ELEMENT, id: 'step', name: 'Step', registeredBy: 'Kino', build: 4 }] } },
  elements_push: {
    args: { element: 'test-block', code: CODE, controls: CONTROLS },
    bad: [{ element: 'test-block', code: CODE }, { element: 'Test block', code: CODE, controls: {} }, { element: 'test-block', code: '', controls: {} }, { element: 'test-block', code: CODE, controls: { Height: CONTROLS.height } }, { element: 'test-block', code: CODE, controls: { height: { title: 'Height' } } }],
    answer: { ok: true, element: { ...ELEMENT, build: 1 } },
  },
  elements_show: { args: { element: 'test-block' }, bad: [{}, { element: 'Test block' }], answer: { ok: true, element: { ...ELEMENT, build: 1 }, code: CODE, controls: CONTROLS } },
  elements_still: {
    args: { element: 'test-block', values: { height: 3 }, look: { family: 'storybook', values: { grain: 0.2 } } },
    bad: [{}, { element: 'test-block', look: {} }, { element: 'test-block', look: { family: 'Soft' } }, { element: 'test-block', look: { family: 'soft', grain: 1 } }, { element: 'test-block', look: { family: 'storybook', values: { grain: 'all' } } }, { element: 'Test block' }, { element: 'test-block', values: { Height: 3 } }, { element: 'test-block', values: { height: true } }, { element: 'test-block', view: 'top' }],
    answer: { ok: true, element: { ...ELEMENT, build: 1 }, values: { height: 3, colour: 'tile-black' }, look: { family: 'storybook', values: { grain: 0.2, edge: 0.5 } }, picture: BYTES, numbers: { triangles: 12, buildMs: 0.4, frameMs: 0.31 }, said: ['warning: THREE.Material: a made-up warning.'] },
  },
  elements_save: {
    args: { element: 'test-block', name: 'Tall and white', values: { height: 3, colour: 'tile-white' }, look: { family: 'soft' } },
    bad: [{ element: 'test-block' }, { element: 'test-block', name: '' }, { element: 'test-block', name: 'Two\nlines' }, { element: 'Test block', name: 'Tall' }, { element: 'test-block', name: 'Tall', values: { Height: 3 } }, { element: 'test-block', name: 'Tall', look: { family: 'Soft' } }, { element: 'test-block', name: 'Tall', id: 'tall' }],
    answer: { ok: true, saved: SAVED },
  },
  elements_saved: { args: { element: 'tile' }, bad: [{}, { element: 'Tile' }, { element: 'tile', archived: true }], answer: { ok: true, saved: [SAVED, { ...SAVED, id: 'plain', name: 'Plain', values: {}, look: { family: 'storybook', values: { grain: 0.6, edge: 0.5 } } }] } },
  elements_unsave: { args: { element: 'test-block', saved: 'tall-and-white' }, bad: [{ element: 'test-block' }, { element: 'test-block', saved: 'Tall and white' }], answer: { ok: true, saved: [] } },
  elements_approve: { args: { element: 'test-block', build: 4 }, bad: [{ element: 'test-block' }, { element: 'test-block', build: 0 }, { element: 'test-block', build: 'latest' }], answer: { ok: true, made: MADE } },
  elements_made: { args: {}, bad: [{ element: 'test-block' }], answer: { ok: true, made: [MADE] } },
  elements_approved: { args: { element: 'test-block' }, bad: [{}, { element: 'test-block', build: 4 }], answer: { ok: true, made: MADE, code: 'export function draw() {}', controls: {} } },
  plans_register: {
    args: { world: 'dunes', ...PLAN_DRAFT },
    bad: [PLAN_DRAFT, { world: 'dunes', ...PLAN_DRAFT, floor: { x: 0, y: 6 } }, { world: 'dunes', ...PLAN_DRAFT, floor: { x: 10.5, y: 6 } }, { world: 'dunes', ...PLAN_DRAFT, said: ' ' }, { world: 'dunes', ...PLAN_DRAFT, places: [{ element: 'tree', x: -1, y: 0 }] }, { world: 'dunes', ...PLAN_DRAFT, assumed: ['One line.\nAnother.'] }, { world: 'dunes', ...PLAN_DRAFT, number: 2 }],
    answer: { ok: true, plan: PLAN },
  },
  plans_show: { args: { world: 'dunes' }, bad: [{}, { world: 'dunes', number: 1 }], answer: { ok: true, plan: null } },
  plans_approve: { args: { world: 'dunes', plan: 2 }, bad: [{ world: 'dunes' }, { world: 'dunes', plan: 0 }, { world: 'dunes', plan: 'latest' }], answer: { ok: true, plan: { ...PLAN, approvedAt: WHEN } } },
  world_still: {
    args: { source: { kind: 'round', world: 'dunes', round: ROUND }, view: { kind: 'top' } },
    bad: [{ source: { kind: 'record' }, view: { kind: 'top' } }, { source: { kind: 'record', record: RECORD }, view: { kind: 'element', at: 0 } }, { source: { kind: 'draft' }, view: { kind: 'top' } }, { source: { kind: 'round', world: 'dunes', round: ROUND } }],
    answer: { ok: true, picture: BYTES, numbers: { triangles: 131072, buildMs: 41.5, frameMs: 6.2 } },
  },
  pictures_show: { args: { name: PICTURE }, bad: [{ name: '../secrets.png' }, {}], answer: { ok: true, picture: BYTES } },
  status_show: { args: {}, bad: [{ deep: true }], answer: { ok: true, since: WHEN, backup: { at: WHEN, ok: true, says: 'Copied the database and 212 pictures to both places.' }, restore: null } },
}
