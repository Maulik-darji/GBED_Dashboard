// AI Poster's saved posts, shared by everyone through the server (api/poster/).
import { api } from './api'

export const loadPosts = () => api('/poster/posts')
export const postAction = (action, body) => api('/poster/posts', { method: 'POST', body: { ...body, action } })
