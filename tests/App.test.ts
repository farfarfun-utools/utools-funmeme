// @vitest-environment jsdom
import { mount } from '@vue/test-utils'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import App from '../src/App.vue'

describe('FunMeme App UI', () => {
  beforeEach(() => {
    const store = new Map<string, string>()
    Object.defineProperty(window, 'localStorage', {
      configurable: true,
      value: {
        getItem: (k: string) => store.get(k) ?? null,
        setItem: (k: string, v: string) => {
          store.set(k, String(v))
        },
        removeItem: (k: string) => {
          store.delete(k)
        },
        clear: () => {
          store.clear()
        },
      },
    })
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null)
    delete document.documentElement.dataset.theme
    window.funmeme = undefined
    window.utools = undefined
  })

  it('mounts cleanly and switches across all 5 workspace views', async () => {
    const wrapper = mount(App)
    expect(wrapper.find('.discover-view').exists()).toBe(true)

    await wrapper.find('[data-testid="nav-maker"]').trigger('click')
    expect(wrapper.find('.maker-layout').exists()).toBe(true)

    await wrapper.find('[data-testid="nav-textmeme"]').trigger('click')
    expect(wrapper.find('.textmeme-layout').exists()).toBe(true)

    await wrapper.find('[data-testid="nav-emoji"]').trigger('click')
    expect(wrapper.find('.emoji-view').exists()).toBe(true)
    await wrapper.find('[data-testid="tab-kaomoji"]').trigger('click')
    expect(wrapper.find('.kaomoji-grid').exists()).toBe(true)

    await wrapper.find('[data-testid="nav-vault"]').trigger('click')
    expect(wrapper.find('.vault-view').exists()).toBe(true)
    await wrapper.find('[data-testid="vault-tab-settings"]').trigger('click')
    expect(wrapper.find('.settings-panel').exists()).toBe(true)

    wrapper.unmount()
  })

  it('cycles theme mode and toggles zh-CN/EN locale', async () => {
    const wrapper = mount(App)
    const themeBtn = wrapper.find('[data-testid="theme-btn"]')
    await themeBtn.trigger('click') // light
    expect(document.documentElement.dataset.theme).toBe('light')
    await themeBtn.trigger('click') // dark
    expect(document.documentElement.dataset.theme).toBe('dark')

    const localeBtn = wrapper.find('[data-testid="locale-btn"]')
    expect(localeBtn.text()).toBe('EN')
    await localeBtn.trigger('click')
    expect(localeBtn.text()).toBe('中')
    expect(wrapper.text()).toContain('Picks / Search')

    wrapper.unmount()
  })

  it('opens the chosen starter, retains both drafts and reloads an editable template', async () => {
    const wrapper = mount(App)
    expect(wrapper.find('[data-testid="discover-fetch-btn"]').exists()).toBe(false)
    await wrapper.find('.meme-actions button:nth-child(2)').trigger('click')
    const top = () => wrapper.get<HTMLInputElement>('[data-testid="maker-top-input"]')
    expect(top().element.value).toBe('正在努力摸鱼')
    expect(wrapper.get('.badge-list .active').text()).toBe('摸鱼')
    await top().setValue('保留草稿')
    await wrapper.get('.ctrl-header input').setValue(true)
    await wrapper.get('.tpl-item').trigger('click')
    await wrapper.get('.presets button').trigger('click')
    await wrapper.get('[data-testid="nav-textmeme"]').trigger('click')
    await wrapper.get('[data-testid="textmeme-input"]').setValue('另一份草稿')
    await wrapper.get('[data-testid="nav-maker"]').trigger('click')
    expect(top().element.value).toBe('保留草稿')
    await wrapper.get('[data-testid="nav-textmeme"]').trigger('click')
    expect(wrapper.get<HTMLTextAreaElement>('[data-testid="textmeme-input"]').element.value).toBe('另一份草稿')
    await wrapper.get('[data-testid="nav-maker"]').trigger('click')
    wrapper.unmount()
    const reopened = mount(App)
    await reopened.get('.preset-item button').trigger('click')
    expect(reopened.get<HTMLInputElement>('[data-testid="maker-top-input"]').element.value).toBe('保留草稿')
    reopened.unmount()
  })

  it('does not overwrite unreadable storage or acknowledge failed writes', async () => {
    window.localStorage.setItem('funmeme_studio_v1', '{bad')
    const wrapper = mount(App)
    await wrapper.get('[data-testid="theme-btn"]').trigger('click')
    expect(window.localStorage.getItem('funmeme_studio_v1')).toBe('{bad')
    expect(wrapper.get('[role=alert]').text()).toContain('暂停写入')
    wrapper.unmount()
  })

  it('filters offline discover memes and clears search with clear button without external network calls', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch')
    const wrapper = mount(App)
    const input = wrapper.find('[data-testid="discover-search-input"]')
    await input.setValue('猫猫')
    expect(wrapper.findAll('.meme-card').length).toBeGreaterThanOrEqual(1)
    expect(wrapper.find('[data-testid="discover-search-clear"]').exists()).toBe(true)

    await wrapper.find('[data-testid="discover-search-clear"]').trigger('click')
    expect((input.element as HTMLInputElement).value).toBe('')
    expect(wrapper.findAll('.meme-card').length).toBe(12)
    expect(fetchSpy).not.toHaveBeenCalled()

    fetchSpy.mockRestore()
    wrapper.unmount()
  })
})
