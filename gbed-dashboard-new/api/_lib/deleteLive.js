// Deleting a live LinkedIn post that this site sent (used by postList.js).
// LinkedIn only lets the account that posted delete it, so each site can delete
// the posts it sent itself. Deleting one that is already gone counts as done.
// Docs: learn.microsoft.com/linkedin/marketing/community-management/shares/posts-api
import { HttpError } from './http.js'
import { deleteFromLinkedIn, dryRun, linkedinReady } from './linkedin.js'

export const OWN_SOURCE = 'poster' // AI Poster's posts
export const canDeleteLive = () => linkedinReady() && !dryRun()

/** @param {string} urn e.g. "urn:li:share:123" */
export async function deleteLive(urn) {
  if (!canDeleteLive()) throw new HttpError(503, 'LinkedIn is not connected, or test mode is on.')
  await deleteFromLinkedIn(urn)
}
