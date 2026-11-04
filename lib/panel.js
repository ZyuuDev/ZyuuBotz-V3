import fetch from "node-fetch"
import crypto from "crypto"

const getApiKey = () => global.config?.APIKeys?.[global.config?.APIs?.panelStore]
const getBaseUrl = () => global.config?.APIs?.panelStore

async function request(path, options = {}) {
  const apiKey = getApiKey()
  if (!apiKey) {
    return { success: false, message: "API Key Panel Store belum diisi pada config.js" }
  }

  const cleanPath = path.startsWith("/") ? path : `/${path}`
  const url = typeof global.API === "function" ? global.API("panelStore", cleanPath) : `${getBaseUrl()}${cleanPath}`
  const headers = {
    "X-API-Key": apiKey,
    "Content-Type": "application/json",
    ...(options.headers || {}),
  }

  const config = {
    method: options.method || "GET",
    headers,
  }

  if (options.body) {
    config.body = typeof options.body === "string" ? options.body : JSON.stringify(options.body)
  }

  try {
    const res = await fetch(url, config)
    const json = await res.json().catch(() => null)
    if (!json) {
      return { success: false, message: `Gagal membaca respon server (${res.status})` }
    }
    return json
  } catch (error) {
    console.error("Panel Store API Error:", error.message || error)
    return { success: false, message: error.message || "Gagal menghubungi Panel Store API" }
  }
}

export async function getProfile() {
  return await request("/profile")
}

export async function getPackages(nodeId = null) {
  const query = nodeId ? `?nodeId=${encodeURIComponent(nodeId)}` : ""
  return await request(`/packages${query}`)
}

export async function getEggs(nodeId = null, packageId = null) {
  const params = new URLSearchParams()
  if (nodeId) params.append("nodeId", nodeId)
  if (packageId) params.append("packageId", packageId)
  const query = params.toString() ? `?${params.toString()}` : ""
  return await request(`/eggs${query}`)
}

export async function createServer({ packageId, serverName, clientEmail, clientName, selectedNodeId, selectedEggId, durationMonths = 1, idempotencyKey = null }) {
  const headers = {
    "Idempotency-Key": idempotencyKey || crypto.randomUUID(),
  }
  const body = {
    packageId,
    serverName,
    clientEmail,
    clientName,
    selectedNodeId,
    selectedEggId,
    durationMonths: Number(durationMonths) || 1,
  }
  return await request("/servers", {
    method: "POST",
    headers,
    body,
  })
}

export async function listServers() {
  return await request("/servers")
}

export async function renewServer(serverId, durationMonths = 1) {
  if (!serverId) {
    return { success: false, message: "Server ID wajib diisi" }
  }
  return await request(`/servers/${encodeURIComponent(serverId)}/renew`, {
    method: "POST",
    body: {
      durationMonths: Number(durationMonths) || 1,
    },
  })
}

export async function setPowerAction(serverId, action) {
  if (!serverId) {
    return { success: false, message: "Server ID wajib diisi" }
  }
  const validActions = ["start", "stop", "restart", "kill"]
  if (!validActions.includes(action)) {
    return { success: false, message: `Aksi daya tidak valid. Gunakan: ${validActions.join(", ")}` }
  }
  return await request(`/servers/${encodeURIComponent(serverId)}/power`, {
    method: "POST",
    body: { action },
  })
}

export default {
  getProfile,
  getPackages,
  getEggs,
  createServer,
  listServers,
  renewServer,
  setPowerAction,
}
