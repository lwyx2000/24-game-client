// 音效管理器
class SoundManager {
  constructor() {
    this.audioContext = null
    this.sounds = {}
    this.enabled = true

    // 尝试初始化音频上下文
    this.initAudioContext()
  }

  initAudioContext() {
    try {
      // @ts-expect-error - 浏览器兼容性处理
      this.audioContext = new (window.AudioContext || window.webkitAudioContext)()
    } catch {
      console.warn('AudioContext not supported, sound effects disabled')
      this.enabled = false
    }
  }

  // 播放正确答案音效
  playSuccessSound() {
    if (!this.enabled || !this.audioContext) return

    try {
      const oscillator = this.audioContext.createOscillator()
      const gainNode = this.audioContext.createGain()

      oscillator.connect(gainNode)
      gainNode.connect(this.audioContext.destination)

      oscillator.type = 'sine'
      oscillator.frequency.setValueAtTime(523.25, this.audioContext.currentTime) // C5
      oscillator.frequency.setValueAtTime(659.25, this.audioContext.currentTime + 0.1) // E5
      oscillator.frequency.setValueAtTime(783.99, this.audioContext.currentTime + 0.2) // G5

      gainNode.gain.setValueAtTime(0.3, this.audioContext.currentTime)
      gainNode.gain.exponentialRampToValueAtTime(0.01, this.audioContext.currentTime + 0.3)

      oscillator.start(this.audioContext.currentTime)
      oscillator.stop(this.audioContext.currentTime + 0.3)
    } catch (e) {
      console.warn('Failed to play success sound', e)
    }
  }

  // 播放错误答案音效
  playErrorSound() {
    if (!this.enabled || !this.audioContext) return

    try {
      const oscillator = this.audioContext.createOscillator()
      const gainNode = this.audioContext.createGain()

      oscillator.connect(gainNode)
      gainNode.connect(this.audioContext.destination)

      oscillator.type = 'square'
      oscillator.frequency.setValueAtTime(220, this.audioContext.currentTime) // A3
      oscillator.frequency.setValueAtTime(165, this.audioContext.currentTime + 0.1) // E3

      gainNode.gain.setValueAtTime(0.3, this.audioContext.currentTime)
      gainNode.gain.exponentialRampToValueAtTime(0.01, this.audioContext.currentTime + 0.3)

      oscillator.start(this.audioContext.currentTime)
      oscillator.stop(this.audioContext.currentTime + 0.3)
    } catch (e) {
      console.warn('Failed to play error sound', e)
    }
  }

  // 切换音效开关
  toggleSound(enabled) {
    this.enabled = enabled
  }
}

export default new SoundManager()
