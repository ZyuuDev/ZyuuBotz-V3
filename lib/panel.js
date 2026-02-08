import fetch from "node-fetch"

class Panel {
  constructor() {
    this.PANEL_API_URL = process.env.PANEL_API_URL
    this.PANEL_API_KEY = process.env.PANEL_API_KEY
    this.DEFAULT_NODE_ID = process.env.DEFAULT_NODE_ID
    this.NEST_ID = process.env.NEST_ID
    this.EGG_ID = process.env.EGG_ID

    this.validateConfig()
  }

  validateConfig() {
    const required = ["PANEL_API_URL", "PANEL_API_KEY", "DEFAULT_NODE_ID", "NEST_ID", "EGG_ID"]
    const missing = required.filter((key) => !this[key])

    if (missing.length > 0) {
      throw new Error(`Missing required environment variables: ${missing.join(", ")}`)
    }
  }

  async fetchData(endpoint, data = null, method = "GET") {
    try {
      const options = {
        method: method,
        headers: {
          Authorization: `Bearer ${this.PANEL_API_KEY}`,
          Accept: "Application/vnd.pterodactyl.v1+json",
          "Content-Type": "application/json",
        },
      }

      if (method !== "GET" && data) {
        options.body = JSON.stringify(data)
      }

      const response = await fetch(`${this.PANEL_API_URL}/api/${endpoint}`, options)

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}))
        throw new Error(`API Error (${response.status}): ${errorData.errors?.[0]?.detail || response.statusText}`)
      }

      if (response.status === 204) {
        return { success: true }
      }

      return await response.json()
    } catch (error) {
      console.error(`[Panel API] ${method} ${endpoint} failed:`, error.message)
      throw error
    }
  }

  async createServer(body) {
    if (!body) throw new Error("No body provided")
    return await this.fetchData("application/servers", body, "POST")
  }

  async getServerDetails(id) {
    if (!id) throw new Error("No id provided")
    return await this.fetchData(`application/servers/${id}`, null, "GET")
  }

  async updateServer(id, body) {
    if (!id) throw new Error("No id provided")
    if (!body) throw new Error("No body provided")
    return await this.fetchData(`application/servers/${id}/details`, body, "PATCH")
  }

  async deleteServer(id, force = false) {
    if (!id) throw new Error("No id provided")
    const endpoint = `application/servers/${id}${force ? "?force=true" : ""}`
    return await this.fetchData(endpoint, null, "DELETE")
  }

  async createUser(body) {
    if (!body) throw new Error("No body provided")
    return await this.fetchData("application/users", body, "POST")
  }

  async updateUser(id, body) {
    if (!id) throw new Error("No id provided")
    if (!body) throw new Error("No body provided")
    return await this.fetchData(`application/users/${id}`, body, "PATCH")
  }

  async getUserDetails(id) {
    if (!id) throw new Error("No id provided")
    return await this.fetchData(`application/users/${id}`, null, "GET")
  }

  async deleteUser(id) {
    if (!id) throw new Error("No id provided")
    return await this.fetchData(`application/users/${id}`, null, "DELETE")
  }

  async getAvailableAllocations() {
    const nodeId = parseInt(this.DEFAULT_NODE_ID)

    if (isNaN(nodeId)) {
      throw new Error("Invalid DEFAULT_NODE_ID configuration")
    }

    const data = await this.fetchData(`application/nodes/${nodeId}/allocations`, null, "GET")

    const allocations = data?.data || []
    const availableAllocation = allocations.find((v) => !v.attributes.assigned)

    if (availableAllocation) {
      return availableAllocation.attributes.id
    }

    return null
  }

  async getEggDetails() {
    const nestId = parseInt(this.NEST_ID)
    const eggId = parseInt(this.EGG_ID)

    if (isNaN(nestId) || isNaN(eggId)) {
      throw new Error("Invalid NEST_ID or EGG_ID configuration")
    }

    const data = await this.fetchData(`application/nests/${nestId}/eggs/${eggId}?include=variables`, null, "GET")

    if (!data?.attributes) {
      throw new Error("Egg not found or invalid response format")
    }

    const egg = data.attributes
    const environment = {}

    if (egg.relationships?.variables?.data) {
      egg.relationships.variables.data.forEach((variable) => {
        const attr = variable.attributes
        if (attr.env_variable && attr.default_value !== undefined) {
          environment[attr.env_variable] = attr.default_value
        }
      })
    }

    return {
      id: egg.id,
      name: egg.name,
      docker_image: egg.docker_image,
      startup: egg.startup,
      environment,
    }
  }
}

export default Panel
