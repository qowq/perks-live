export class AudioStreamer {
  constructor() {
    this.context = null;
    this.nextTime = 0;
    this.resumePromise = null;
  }

  init() {
    if (!this.context) {
      this.context = new (window.AudioContext || window.webkitAudioContext)({
        sampleRate: 24000,
      });
    }
    if (this.context.state === 'suspended') {
      this.context.resume();
    }
    return this.context;
  }

  async playChunk(base64PcmString) {
    if (!this.context) this.init();

    // Ensure context is running before scheduling audio
    if (this.context.state === 'suspended') {
      await this.context.resume();
    }

    // Decode base64 to binary string
    const binaryString = atob(base64PcmString);
    const len = binaryString.length;
    const int16Count = Math.floor(len / 2);
    const float32Array = new Float32Array(int16Count);

    // Parse bytes as little-endian 16-bit PCM
    for (let i = 0; i < int16Count; i++) {
      const low = binaryString.charCodeAt(i * 2);
      const high = binaryString.charCodeAt(i * 2 + 1);
      // Convert to signed 16-bit integer
      let int16 = (high << 8) | low;
      if (int16 >= 0x8000) int16 -= 0x10000;
      // Normalize to -1.0 to 1.0
      float32Array[i] = int16 / 32768.0;
    }

    // Create an AudioBuffer and fill it
    const buffer = this.context.createBuffer(1, float32Array.length, 24000);
    buffer.getChannelData(0).set(float32Array);

    // Schedule playback
    const source = this.context.createBufferSource();
    source.buffer = buffer;
    source.connect(this.context.destination);

    const currentTime = this.context.currentTime;
    if (this.nextTime < currentTime) {
      this.nextTime = currentTime + 0.1; // Add 100ms buffer for jitter
    }

    source.start(this.nextTime);
    this.nextTime += buffer.duration;
  }

  emptyQueue() {
    // Soft flush: just reset the playback pointer to 'now'.
    // Already-scheduled tiny buffers will finish naturally within ms.
    // New audio will play immediately from the current time.
    // Do NOT close/recreate the context — that causes glitches and corrupts the pipeline.
    if (this.context && this.context.state !== 'closed') {
      this.nextTime = 0;
    }
  }

  stop() {
    if (this.context && this.context.state !== 'closed') {
      this.context.suspend();
      this.nextTime = 0;
    }
  }

  resume() {
    if (this.context && this.context.state === 'suspended') {
      this.context.resume();
    }
  }
}
