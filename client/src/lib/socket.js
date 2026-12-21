import { io } from 'socket.io-client'

const url = (import.meta.env.VITE_API_URL || '').replace(/\/$/, '') || undefined

export const socket = io(url, { transports: ['websocket', 'polling'] })