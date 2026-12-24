/**
 * Host half of the reference lens.
 *
 * It contributes one log-derived Session projection. The browser half reads
 * that projection with useProjection(), then asks the existing
 * workspaceFiles Remote for the current text of a referenced path. No file is
 * read during the fold, so replay and fork remain deterministic.
 */
import {
  PROJECTION_KEY,
  STATE_VERSION,
  foldReferenceLensEvent,
  initialReferenceLensState,
  referenceLensSchema,
  viewReferenceLensState,
} from './extract.js'

/** Cordis plugin name. */
export const name = 'reference-lens'

/** The projection registry is the whole purpose of the Host half. */
export const inject = ['sessionProjections']

/**
 * Register the referenceLens projection on this plugin's fiber.
 * @param {import('@deepseek-ai/cordis').Context} ctx
 * @returns {Promise<void>}
 */
export async function apply(ctx) {
  await ctx.sessionProjections.register({
    key: PROJECTION_KEY,
    stateVersion: STATE_VERSION,
    stateSchema: referenceLensSchema,
    init: (header, _inheritedEventCount) => initialReferenceLensState(header),
    apply: (state, event) => foldReferenceLensEvent(state, event),
    wire: {
      viewSchema: referenceLensSchema,
      view: state => viewReferenceLensState(state),
      // A Session list row never renders citations; only an opened Session needs them.
      summary: false,
    },
  })
}
