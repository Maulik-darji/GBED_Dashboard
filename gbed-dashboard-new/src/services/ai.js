// The browser's side of AI writing. The key stays on the server (api/ai/).
import { api, apiStream } from './api'

export const writeWithAi = (body, onLog = () => {}) => apiStream('/ai/draft', { ...body, stream: true }, onLog)
export const aiProviders = () => api('/ai/providers')
export const planWithAi = (body) => api('/ai/plan', { method: 'POST', body })
