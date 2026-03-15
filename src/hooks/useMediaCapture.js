import { useState, useRef, useCallback } from 'react';

export function useMediaCapture(onAudioChunk, onVideoFrame, onSpeechRecognized) {
    const [isScreenShared, setIsScreenShared] = useState(false);
    const [screenStream, setScreenStream] = useState(null);
    const [isAudioConnected, setIsAudioConnected] = useState(false);

    const audioContextRef = useRef(null);
    const processorRef = useRef(null);
    const audioStreamRef = useRef(null);
    const recognitionRef = useRef(null);

    const videoStreamRef = useRef(null);
    const videoElementRef = useRef(document.createElement('video'));
    const canvasRef = useRef(document.createElement('canvas'));
    const intervalRef = useRef(null);

    const startAudio = useCallback(async (externalContext) => {
        try {
            // Must be strictly synchronous before any await
            const context = externalContext || new (window.AudioContext || window.webkitAudioContext)({ sampleRate: 16000 });
            audioContextRef.current = context;
            if (context.state === 'suspended') {
                context.resume();
            }

            const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
            audioStreamRef.current = stream;

            const source = context.createMediaStreamSource(stream);
            const processor = context.createScriptProcessor(2048, 1, 1);
            processorRef.current = processor;

            source.connect(processor);
            processor.connect(context.destination);

            processor.onaudioprocess = (e) => {
                const floatData = e.inputBuffer.getChannelData(0);

                // Pack into 16-bit PCM little-endian
                const dataView = new DataView(new ArrayBuffer(floatData.length * 2));
                for (let i = 0; i < floatData.length; i++) {
                    const s = Math.max(-1, Math.min(1, floatData[i]));
                    dataView.setInt16(i * 2, s < 0 ? s * 0x8000 : s * 0x7FFF, true);
                }

                // Fast path array buffer to base64
                let binary = '';
                const bytes = new Uint8Array(dataView.buffer);
                const len = bytes.byteLength;
                // Process in chunks to avoid call stack limits on huge arrays
                for (let i = 0; i < len; i += 8192) {
                    binary += String.fromCharCode.apply(null, bytes.subarray(i, i + 8192));
                }

                const base64Pcm = btoa(binary);

                if (onAudioChunk) {
                    onAudioChunk(base64Pcm);
                }
            };
            
            setIsAudioConnected(true);

            // Start Chrome speech recognition for live user transcripts
            if (onSpeechRecognized && ('webkitSpeechRecognition' in window || 'SpeechRecognition' in window)) {
                const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
                const recognition = new SR();
                recognition.continuous = true;
                recognition.interimResults = true;
                recognition.lang = 'en-US';

                recognition.onresult = (event) => {
                    let interim = '';
                    let final = '';
                    for (let i = event.resultIndex; i < event.results.length; i++) {
                        const transcript = event.results[i][0].transcript;
                        if (event.results[i].isFinal) {
                            final += transcript;
                        } else {
                            interim += transcript;
                        }
                    }
                    if (final) onSpeechRecognized(`[USER TRANSCRIPT] "${final.trim()}"`);
                    else if (interim) onSpeechRecognized(`[USER ...] ${interim.trim()}`);
                };

                recognition.onend = () => {
                    // Auto-restart if the stream is still active
                    if (recognitionRef.current && audioStreamRef.current) {
                        try { recognition.start(); } catch (_) {}
                    }
                };

                recognition.onerror = (e) => {
                    // 'no-speech' and 'aborted' are normal; only log unexpected errors
                    if (e.error !== 'no-speech' && e.error !== 'aborted') {
                        console.warn('SpeechRecognition error:', e.error);
                    }
                };

                recognitionRef.current = recognition;
                recognition.start();
            }
        } catch (error) {
            console.error('Error accessing microphone', error);
        }
    }, [onAudioChunk, onSpeechRecognized]);

    const stopAudio = useCallback(() => {
        if (recognitionRef.current) {
            recognitionRef.current.onend = null; // prevent auto-restart
            try { recognitionRef.current.stop(); } catch (_) {}
            recognitionRef.current = null;
        }
        if (processorRef.current && audioContextRef.current) {
            processorRef.current.disconnect();
            processorRef.current.onaudioprocess = null;
        }
        if (audioContextRef.current) {
            audioContextRef.current.close();
            audioContextRef.current = null;
        }
        if (audioStreamRef.current) {
            audioStreamRef.current.getTracks().forEach(track => track.stop());
            audioStreamRef.current = null;
        }
        setIsAudioConnected(false);
    }, []);

    const startScreenShare = useCallback(async () => {
        try {
            const stream = await navigator.mediaDevices.getDisplayMedia({ video: { cursor: "always" } });
            videoStreamRef.current = stream;

            const video = videoElementRef.current;
            video.srcObject = stream;
            video.play();

            // Extract 1 FPS
            intervalRef.current = setInterval(() => {
                if (video.videoWidth === 0 || video.videoHeight === 0) return;

                const canvas = canvasRef.current;
                canvas.width = video.videoWidth;
                canvas.height = video.videoHeight;

                const ctx = canvas.getContext('2d');
                ctx.drawImage(video, 0, 0, canvas.width, canvas.height);

                // Convert to bas64 JPEG
                const dataUrl = canvas.toDataURL('image/jpeg', 0.8);
                const base64Jpeg = dataUrl.split(',')[1];

                if (onVideoFrame) {
                    onVideoFrame(base64Jpeg);
                }
            }, 1000);

            stream.getVideoTracks()[0].onended = () => {
                stopScreenShare();
            };

            setIsScreenShared(true);
            setScreenStream(stream);
            return stream;
        } catch (error) {
            console.error('Error accessing screen', error);
            return null;
        }
    }, [onVideoFrame]);

    const stopScreenShare = useCallback(() => {
        if (intervalRef.current) {
            clearInterval(intervalRef.current);
            intervalRef.current = null;
        }
        if (videoStreamRef.current) {
            videoStreamRef.current.getTracks().forEach(track => track.stop());
            videoStreamRef.current = null;
        }
        setIsScreenShared(false);
        setScreenStream(null);
    }, []);

    const stopAll = useCallback(() => {
        stopAudio();
        stopScreenShare();
    }, [stopAudio, stopScreenShare]);

    return {
        isAudioConnected,
        isScreenShared,
        screenStream,
        startAudio,
        stopAudio,
        startScreenShare,
        stopScreenShare,
        stopAll
    };
}
