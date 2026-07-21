import {
  generateWAMessageFromContent,
  prepareWAMessageMedia
} from '@whiskeysockets/baileys'
import crypto from 'crypto'

class BaseBuilder {
  constructor() {
    this._title = ''
    this._subtitle = ''
    this._body = ''
    this._footer = ''
    this._contextInfo = {}
    this._extraPayload = {}
  }
  setTitle(v) { this._title = v; return this }
  setSubtitle(v) { this._subtitle = v; return this }
  setBody(v) { this._body = v; return this }
  setFooter(v) { this._footer = v; return this }
  setContextInfo(v) { this._contextInfo = v; return this }
  setExtraPayload(v) { this._extraPayload = v; return this }

  static async resize(buffer, w, h) {
    const sharp = (await import('sharp')).default
    return sharp(buffer).resize(w, h, { fit: 'cover' }).jpeg().toBuffer()
  }

  static async fetchBuffer(url, options = {}, config = {}) {
    try {
      const res = await fetch(url, options)
      if (!res.ok) throw new Error(`HTTP ${res.status}`)
      return Buffer.from(await res.arrayBuffer())
    } catch (e) {
      if (config.silent) return Buffer.alloc(0)
      throw e
    }
  }
}

// ==================== BUTTON (Native Flow) ====================

class Button extends BaseBuilder {
  constructor(client) {
    super()
    if (!client) throw new Error('Socket is required')
    this._client = client
    this._buttons = []
    this._data = undefined
    this._params = {}
    this._currentSelectionIndex = -1
    this._currentSectionIndex = -1
  }

  setImage(path, options = {}) {
    Buffer.isBuffer(path) ? (this._data = { image: path, ...options }) : (this._data = { image: { url: path }, ...options })
    return this
  }

  setVideo(path, options = {}) {
    Buffer.isBuffer(path) ? (this._data = { video: path, ...options }) : (this._data = { video: { url: path }, ...options })
    return this
  }

  setDocument(path, options = {}) {
    Buffer.isBuffer(path) ? (this._data = { document: path, ...options }) : (this._data = { document: { url: path }, ...options })
    return this
  }

  setMedia(obj) {
    if (typeof obj !== 'object' || obj === null || Array.isArray(obj)) throw new TypeError('Media must be a plain object')
    this._data = obj
    return this
  }

  setParams(obj) { this._params = obj; return this }
  clearButtons() { this._buttons = []; return this }

  addButton(name, params) {
    this._buttons.push({ name, buttonParamsJson: typeof params === 'string' ? params : JSON.stringify(params) })
    return this
  }

  addReply(display_text = '', id = '', options = {}) {
    this._buttons.push({ name: 'quick_reply', buttonParamsJson: JSON.stringify({ display_text, id, ...options }) })
    return this
  }

  addUrl(display_text = '', url = '', webview_interaction = false, options = {}) {
    this._buttons.push({ name: 'cta_url', buttonParamsJson: JSON.stringify({ display_text, url, webview_interaction, ...options }) })
    return this
  }

  addCopy(display_text = '', copy_code = '', options = {}) {
    this._buttons.push({ name: 'cta_copy', buttonParamsJson: JSON.stringify({ display_text, copy_code, ...options }) })
    return this
  }

  addCall(display_text = '', id = '', options = {}) {
    this._buttons.push({ name: 'cta_call', buttonParamsJson: JSON.stringify({ display_text, id, ...options }) })
    return this
  }

  addLocation(options = {}) {
    this._buttons.push({ name: 'send_location', buttonParamsJson: JSON.stringify(options) })
    return this
  }

  addAddress(display_text = '', id = '', options = {}) {
    this._buttons.push({ name: 'address_message', buttonParamsJson: JSON.stringify({ display_text, id, ...options }) })
    return this
  }

  addReminder(display_text = '', id = '', options = {}) {
    this._buttons.push({ name: 'cta_reminder', buttonParamsJson: JSON.stringify({ display_text, id, ...options }) })
    return this
  }

  addCancelReminder(display_text = '', id = '', options = {}) {
    this._buttons.push({ name: 'cta_cancel_reminder', buttonParamsJson: JSON.stringify({ display_text, id, ...options }) })
    return this
  }

  addSelection(title, options = {}) {
    this._buttons.push({ ...options, name: 'single_select', buttonParamsJson: JSON.stringify({ title, sections: [] }) })
    this._currentSelectionIndex = this._buttons.length - 1
    this._currentSectionIndex = -1
    return this
  }

  makeSection(title = '', highlight_label = '') {
    if (this._currentSelectionIndex === -1) throw new Error('Create a selection first')
    const p = JSON.parse(this._buttons[this._currentSelectionIndex].buttonParamsJson)
    p.sections.push({ title, highlight_label, rows: [] })
    this._currentSectionIndex = p.sections.length - 1
    this._buttons[this._currentSelectionIndex].buttonParamsJson = JSON.stringify(p)
    return this
  }

  makeRow(header = '', title = '', description = '', id = '') {
    if (this._currentSelectionIndex === -1 || this._currentSectionIndex === -1) throw new Error('Create a selection and section first')
    const p = JSON.parse(this._buttons[this._currentSelectionIndex].buttonParamsJson)
    p.sections[this._currentSectionIndex].rows.push({ header, title, description, id })
    this._buttons[this._currentSelectionIndex].buttonParamsJson = JSON.stringify(p)
    return this
  }

  async toCard() {
    return {
      body: { text: this._body },
      footer: { text: this._footer },
      header: {
        title: this._title,
        subtitle: this._subtitle,
        hasMediaAttachment: !!this._data,
        ...(this._data
          ? await prepareWAMessageMedia(this._data, { upload: this._client.waUploadToServer }).catch(e => {
              if (String(e).includes('Invalid media type')) return this._data
              throw e
            })
          : {})
      },
      nativeFlowMessage: {
        messageParamsJson: JSON.stringify(this._params),
        buttons: this._buttons
      }
    }
  }

  async build(jid, options = {}) {
    const message = await this.toCard()
    return generateWAMessageFromContent(jid, {
      ...this._extraPayload,
      interactiveMessage: { ...message, contextInfo: this._contextInfo }
    }, { userJid: this._client.user?.id, ...options })
  }

  async send(jid, options = {}) {
    const msg = await this.build(jid, options)
    await this._client.relayMessage(msg.key.remoteJid, msg.message, {
      messageId: msg.key.id,
      additionalNodes: [{
        tag: 'biz', attrs: {},
        content: [{ tag: 'interactive', attrs: { type: 'native_flow', v: '1' }, content: [{ tag: 'native_flow', attrs: { v: '9', name: 'mixed' } }] }]
      }],
      ...options
    })
    return msg
  }
}

// ==================== BUTTON V2 ====================

class ButtonV2 extends BaseBuilder {
  constructor(client) {
    super()
    if (!client) throw new Error('Socket is required')
    this._client = client
    this._image = undefined
    this._data = undefined
    this._buttons = []
  }

  addButton(displayText = '', buttonId = crypto.randomUUID()) {
    this._buttons.push({ buttonId, buttonText: { displayText }, type: 1 })
    return this
  }

  addRawButton(obj) {
    if (typeof obj !== 'object' || obj === null || Array.isArray(obj)) throw new TypeError('Buttons must be a plain object')
    this._buttons.push(obj)
    return this
  }

  setThumbnail(path) { this._image = path; return this }

  setMedia(obj) {
    if (typeof obj !== 'object' || obj === null || Array.isArray(obj)) throw new TypeError('Media must be a plain object')
    this._data = obj
    return this
  }

  async build(jid, options = {}) {
    let _thumbnail = this._image
      ? await BaseBuilder.resize(
          Buffer.isBuffer(this._image) ? this._image : await BaseBuilder.fetchBuffer(this._image, {}, { silent: true }),
          300, 300
        )
      : null

    return generateWAMessageFromContent(jid, {
      ...this._extraPayload,
      buttonsMessage: {
        contentText: this._body,
        footerText: this._footer,
        ...(this._data ? this._data : {
          headerType: 6,
          locationMessage: {
            degreesLatitude: 0,
            degreesLongitude: 0,
            name: this._title,
            address: this._subtitle,
            jpegThumbnail: _thumbnail
          }
        }),
        viewOnce: true,
        contextInfo: this._contextInfo,
        buttons: [...this._buttons]
      }
    }, { userJid: this._client.user?.id, ...options })
  }

  async send(jid, options = {}) {
    if (this._buttons.length < 1) throw new Error('ButtonV2 requires at least one button')
    const msg = await this.build(jid, options)
    await this._client.relayMessage(msg.key.remoteJid, msg.message, {
      messageId: msg.key.id,
      additionalNodes: [{
        tag: 'biz', attrs: {},
        content: [{ tag: 'interactive', attrs: { type: 'native_flow', v: '1' }, content: [{ tag: 'native_flow', attrs: { v: '9', name: 'mixed' } }] }]
      }],
      ...options
    })
    return msg
  }
}

// ==================== CAROUSEL ====================

class Carousel extends BaseBuilder {
  constructor(client) {
    super()
    if (!client) throw new Error('Socket is required')
    this._client = client
    this._cards = []
  }

  addCard(card) {
    const cards = Array.isArray(card) ? card : [card]
    for (const [i, c] of cards.entries()) {
      if (!c?.header?.hasMediaAttachment) throw new Error(`Card [${this._cards.length + i}] must include an image or video in header`)
    }
    this._cards.push(...cards)
    return this
  }

  build(jid, options = {}) {
    return generateWAMessageFromContent(jid, {
      ...this._extraPayload,
      interactiveMessage: {
        header: { hasMediaAttachment: false },
        body: { text: this._body },
        footer: { text: this._footer },
        contextInfo: this._contextInfo,
        carouselMessage: { cards: this._cards }
      }
    }, { userJid: this._client.user?.id, ...options })
  }

  async send(jid, options = {}) {
    const msg = this.build(jid, options)
    await this._client.relayMessage(msg.key.remoteJid, msg.message, {
      messageId: msg.key.id,
      additionalNodes: [{
        tag: 'biz', attrs: {},
        content: [{ tag: 'interactive', attrs: { type: 'native_flow', v: '1' }, content: [{ tag: 'native_flow', attrs: { v: '9', name: 'mixed' } }] }]
      }],
      ...options
    })
    return msg
  }
}

// ==================== AI RICH ====================

class AIRich extends BaseBuilder {
  constructor(client) {
    super()
    if (!client) throw new Error('Socket is required')
    this._client = client
    this._submessages = []
    this._sections = []
    this._richResponseSources = []
  }

  static newLayout(name, data) {
    return {
      view_model: {
        [Array.isArray(data) ? 'primitives' : 'primitive']: data,
        __typename: `GenAI${name}LayoutViewModel`
      }
    }
  }

  addTip(text) {
    this._submessages.push({ messageType: 2, messageText: text })
    this._sections.push(AIRich.newLayout('Single', { text, __typename: 'GenAIMetadataTextPrimitive' }))
    return this
  }

  addText(text) {
    this._submessages.push({ messageType: 2, messageText: text })
    this._sections.push(AIRich.newLayout('Single', { text, __typename: 'GenAIMarkdownTextUXPrimitive' }))
    return this
  }

  addImage(imageUrl) {
    const urls = Array.isArray(imageUrl) ? imageUrl : [imageUrl]
    const imageUrls = urls.map(url => ({ imagePreviewUrl: url, imageHighResUrl: url, sourceUrl: 'https://sibayu.web.id' }))
    this._submessages.push({ messageType: 1, gridImageMetadata: { gridImageUrl: { imagePreviewUrl: urls[0] }, imageUrls } })
    urls.forEach(url => {
      this._sections.push(AIRich.newLayout('Single', { media: { url, mime_type: 'image/png' }, imagine_type: 'IMAGE', status: { status: 'READY' }, __typename: 'GenAIImaginePrimitive' }))
    })
    return this
  }

  addVideo(videoUrl) {
    const urls = Array.isArray(videoUrl) ? videoUrl : [videoUrl]
    this._submessages.push({ messageType: 2, messageText: '[ VIDEO ]' })
    urls.forEach(url => {
      const [u, duration = 0] = url.split('|')
      this._sections.push(AIRich.newLayout('Single', { media: { url: u, mime_type: 'video/mp4', duration: Number(duration) }, imagine_type: 'ANIMATE', status: { status: 'READY' }, __typename: 'GenAIImaginePrimitive' }))
    })
    return this
  }

  addSuggest(suggestion) {
    const suggest = (Array.isArray(suggestion) ? suggestion : [suggestion])
      .map(text => ({ prompt_text: text, prompt_type: 'SUGGESTED_PROMPT', __typename: 'GenAIFollowUpSuggestionPillPrimitive' }))
    this._sections.push(AIRich.newLayout('ActionRow', suggest))
    return this
  }

  addSource(sources = []) {
    if (sources.every(item => typeof item === 'string')) sources = [sources]
    const source = sources.map(([profile_url, url, text]) => ({
      source_type: 'THIRD_PARTY',
      source_display_name: text ?? '',
      source_subtitle: 'AI',
      source_url: url ?? '',
      favicon: { url: profile_url ?? '', mime_type: 'image/jpeg', width: 16, height: 16 }
    }))
    this._sections.push(AIRich.newLayout('Single', { sources: source, __typename: 'GenAISearchResultPrimitive' }))
    return this
  }

  addProduct(data = {}) {
    const items = Array.isArray(data) ? data : [data]
    this._submessages.push({ messageType: 2, messageText: '[ PRODUCT ]' })
    const product = items.map(item => ({
      title: item.title,
      brand: item.brand,
      price: item.price,
      sale_price: item.sale_price,
      product_url: item.product_url ?? item.url,
      image: { url: item.image_url ?? item.image },
      additional_images: [{ url: item.icon_url ?? item.icon }],
      __typename: 'GenAIProductItemCardPrimitive'
    }))
    this._sections.push(AIRich.newLayout(Array.isArray(data) ? 'HScroll' : 'Single', Array.isArray(data) ? product : product[0]))
    return this
  }

  addPost(data = {}) {
    const posts = Array.isArray(data) ? data : [data]
    this._submessages.push({ messageType: 2, messageText: '[ POST ]' })
    const primitives = posts.map(p => ({
      title: p.title ?? '',
      subtitle: p.subtitle ?? '',
      username: p.username ?? '',
      profile_picture_url: p.profile_picture_url ?? p.profile_url ?? '',
      is_verified: !!(p.is_verified || p.verified),
      thumbnail_url: p.thumbnail_url ?? p.thumbnail ?? '',
      post_caption: p.post_caption ?? p.caption ?? '',
      likes_count: p.likes_count ?? p.like ?? 0,
      comments_count: p.comments_count ?? p.comment ?? 0,
      shares_count: p.shares_count ?? p.share ?? 0,
      post_url: p.post_url ?? p.url ?? '',
      source_app: p.source_app || p.source || 'INSTAGRAM',
      is_carousel: posts.length > 1,
      orientation: p.orientation ?? 'LANDSCAPE',
      post_type: p.post_type ?? 'VIDEO',
      __typename: 'GenAIPostPrimitive'
    }))
    this._sections.push(AIRich.newLayout('HScroll', primitives))
    return this
  }

  addReels(reelsItems = {}) {
    const items = Array.isArray(reelsItems) ? reelsItems : [reelsItems]
    this._submessages.push({
      messageType: 9,
      contentItemsMetadata: {
        contentType: 1,
        itemsMetadata: items.map(item => ({
          reelItem: {
            title: item.username ?? '',
            profileIconUrl: item.profileIconUrl ?? item.profile_url ?? '',
            thumbnailUrl: item.thumbnailUrl ?? item.thumbnail ?? '',
            videoUrl: item.videoUrl ?? item.url ?? ''
          }
        }))
      }
    })
    items.forEach((item, idx) => {
      this._richResponseSources.push({
        provider: 'NIXEL',
        thumbnailCDNURL: item.thumbnailUrl ?? item.thumbnail ?? '',
        sourceProviderURL: item.videoUrl ?? item.url ?? '',
        sourceQuery: '',
        faviconCDNURL: item.profileIconUrl ?? item.profile_url ?? '',
        citationNumber: idx + 1,
        sourceTitle: item.username ?? ''
      })
    })
    this._sections.push(AIRich.newLayout('HScroll', items.map(item => ({
      reels_url: item.videoUrl ?? item.url ?? '',
      thumbnail_url: item.thumbnailUrl ?? item.thumbnail ?? '',
      creator: item.username ?? item.title ?? '',
      avatar_url: item.profileIconUrl ?? item.profile_url ?? '',
      reels_title: item.reels_title ?? item.title ?? '',
      likes_count: item.likes_count ?? item.like ?? 0,
      shares_count: item.shares_count ?? item.share ?? 0,
      view_count: item.view_count ?? item.view ?? 0,
      reel_source: item.reel_source ?? item.source ?? 'IG',
      is_verified: !!(item.is_verified || item.verified),
      __typename: 'GenAIReelPrimitive'
    }))))
    return this
  }

  build(options = {}) {
    const sections = this._footer
      ? [...this._sections, AIRich.newLayout('Single', { text: this._footer, __typename: 'GenAIMetadataTextPrimitive' })]
      : [...this._sections]

    return {
      messageContextInfo: {
        deviceListMetadata: {},
        deviceListMetadataVersion: 2,
        botMetadata: {
          messageDisclaimerText: this._title,
          richResponseSourcesMetadata: { sources: this._richResponseSources }
        }
      },
      ...this._extraPayload,
      botForwardedMessage: {
        message: {
          richResponseMessage: {
            messageType: 1,
            submessages: this._submessages,
            unifiedResponse: {
              data: Buffer.from(JSON.stringify({ response_id: crypto.randomUUID(), sections })).toString('base64')
            },
            contextInfo: {
              forwardingScore: 1,
              isForwarded: true,
              forwardedAiBotMessageInfo: { botJid: '0@bot' },
              forwardOrigin: 4,
              ...this._contextInfo
            }
          }
        }
      }
    }
  }

  async send(jid, options = {}) {
    const msg = this.build(options)
    return await this._client.relayMessage(jid, msg, { ...options })
  }
}

// ==================== HELPER: makeCard untuk Carousel ====================

/**
 * @param {object} conn - koneksi baileys
 * @param {string|Buffer} image - URL atau Buffer gambar
 * @param {string} body - teks isi card
 * @param {Array} buttons - array { text, id }
 */
export const makeCard = async (conn, image, body, buttons = []) => {
  const media = await prepareWAMessageMedia(
    { image: Buffer.isBuffer(image) ? image : { url: image } },
    { upload: conn.waUploadToServer }
  )
  return {
    header: { hasMediaAttachment: true, imageMessage: media.imageMessage },
    body: { text: body },
    nativeFlowMessage: {
      buttons: buttons.map(b => ({
        name: 'quick_reply',
        buttonParamsJson: JSON.stringify({ display_text: b.text, id: b.id })
      }))
    }
  }
}

export { Button, ButtonV2, Carousel, AIRich, BaseBuilder }
export default { Button, ButtonV2, Carousel, AIRich, BaseBuilder, makeCard }
