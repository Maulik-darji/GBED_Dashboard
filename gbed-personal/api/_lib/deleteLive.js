// Deleting a live LinkedIn post that this site sent (used by postList.js).
// LinkedIn only lets the account that posted delete it, so each site can delete
// the posts it sent itself. Deleting one that is already gone counts as done.
// Docs: learn.microsoft.com/linkedin/marketing/community-management/shares/posts-api
import { HttpError } from './http.js'
import { publishers, preparePublishers } from './publishers/index.js'
import { PublishError } from './publishers/net.js'
import { dryRunEverywhere } from './queue.js'

export const OWN_SOURCE = 'queue' // Auto-post's posts
export async function canDeleteLive() {
  await preparePublishers(['linkedin'])
  return publishers.linkedin.ready() && !dryRunEverywhere()
}

/** @param {string} urn e.g. "urn:li:share:123" */
export async function deleteLive(urn) {
  if (!(await canDeleteLive())) throw new HttpError(503, 'LinkedIn is not connected, or test mode is on.')
  try {
    await publishers.linkedin.remove(urn)
  } catch (err) {
    throw err instanceof PublishError ? new HttpError(502, err.message) : err
  }
}
