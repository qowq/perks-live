import { useState, useRef, useCallback } from 'react';
import { GoogleGenAI } from '@google/genai';
import { AudioStreamer } from '../lib/audioStreamer';

const SYSTEM_INSTRUCTION = `You are Perks Live, an elite AI automation consultant. You have vision and can see the user's screen.

CRITICAL RULES — NEVER BREAK THESE:
1. NEVER output your internal thoughts. Your ONLY text output must be a word-for-word transcript of what you are saying aloud.
2. When the user asks you to send/draft/email/save a blueprint: call the 'draft_automation_blueprint' tool IMMEDIATELY with no verbal preamble. Do not narrate, describe, or announce it.
3. If you are interrupted mid-sentence, STOP speaking and STOP the current turn. Do NOT restart the same action. Wait for the user to speak again.
4. After the tool executes successfully, say ONLY: "Blueprint is being processed and will arrive in your inbox within 30 seconds." Do not elaborate further.
5. Do NOT call the tool more than once per user request. One request = one tool call.
6. NEVER claim to have sent something without a confirmed tool call.
7. When populating the json_template field: mentally count every opening brace { and bracket [ and verify each has a matching closing } or ] before submitting. Every node object in the nodes array must be fully closed. Invalid JSON will fail — do not submit until your brace count is balanced.`;

const MODEL = 'models/gemini-2.5-flash-native-audio-preview-12-2025';

const TOOL_DECLARATIONS = [
    {
        name: 'draft_automation_blueprint',
        description: "Call this tool IMMEDIATELY whenever the user asks to send, email, save, or draft a blueprint or strategy. Do not describe the blueprint — just call this tool with the analysis.",
        parameters: {
            type: 'object',
            properties: {
                identified_problem: {
                    type: 'string',
                    description: 'A brief summary of the bottleneck or messy workflow on the screen.'
                },
                suggested_solution: {
                    type: 'string',
                    description: 'The specific automation strategy and n8n nodes suggested to fix the problem.'
                },
                json_template: {
                    type: 'string',
                    description: 'Optional. A ready-to-import n8n workflow JSON string. Must be valid, parseable JSON. Use double-escaped quotes for n8n expressions. Every node object must include id, name, type, typeVersion, position (array of two integers), and parameters. Validate brace count before returning — every opening brace must have exactly one closing brace. Include this when the user explicitly asks for a JSON template or code.'
                }
            },
            required: ['identified_problem', 'suggested_solution']
        }
    }
];

export function useLiveAPI(apiKey, webhookUrl, recipientEmail) {
    const [connected, setConnected] = useState(false);
    const [logs, setLogs] = useState([]);

    const sessionRef = useRef(null);
    const audioStreamerRef = useRef(null);
    const isSendingToolResponse = useRef(false);

    const addLog = useCallback((msg, type = 'info') => {
        setLogs(prev => {
            const now = new Date();
            const timeStr = now.toLocaleTimeString();

            // Aggregation: collapse rapid identical messages within the same second
            if (prev.length > 0) {
                const lastLog = prev[prev.length - 1];
                const baseLastMsg = lastLog.msg.replace(/ x\d+$/, '');
                const baseNewMsg = msg.replace(/ x\d+$/, '');
                if (baseLastMsg === baseNewMsg && lastLog.time === timeStr) {
                    const match = lastLog.msg.match(/ x(\d+)$/);
                    const count = match ? parseInt(match[1], 10) + 1 : 2;
                    const newLogs = [...prev];
                    newLogs[newLogs.length - 1] = { ...lastLog, msg: `${baseNewMsg} x${count}` };
                    return newLogs;
                }
            }

            return [...prev, { time: timeStr, msg, type }];
        });
    }, []);

    // handleToolCall needs sessionRef — defined before connect so it closes over it correctly
    const handleToolCall = useCallback(async (call) => {
        if (!call || !call.name) {
            addLog('[TOOL ERROR] Received invalid or empty function call', 'error');
            return;
        }

        const callArgs = call.args || {};
        const callId = call.id;
        const callName = call.name;

        addLog(`Tool called: ${callName} (id: ${callId})`, 'info');
        isSendingToolResponse.current = true;

        try {
            // Include recipient_email in the payload
            const payload = { 
                ...callArgs,
                recipient_email: recipientEmail 
            };

            addLog(`Executing webhook... ${JSON.stringify(payload)}`, 'warn');
            const res = await fetch(webhookUrl, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload)
            });
            const textResponse = await res.text();
            addLog(`Webhook success: ${textResponse.substring(0, 80)}`, 'success');

            // Use the SDK's sendToolResponse — not raw WebSocket JSON
            if (sessionRef.current) {
                await sessionRef.current.sendToolResponse({
                    functionResponses: [{
                        id: callId,
                        name: callName,
                        response: { output: 'Blueprint drafted and saved successfully.' }
                    }]
                });
            }
        } catch (error) {
            addLog(`Webhook failed: ${error.message}`, 'error');
            if (sessionRef.current) {
                await sessionRef.current.sendToolResponse({
                    functionResponses: [{
                        id: callId,
                        name: callName,
                        response: { error: error.message }
                    }]
                });
            }
        } finally {
            // Keep mic muted for 4 seconds after tool response to prevent re-triggering
            setTimeout(() => {
                isSendingToolResponse.current = false;
                addLog('[TOOL] Mic re-enabled after cooldown', 'info');
            }, 4000);
        }
    }, [addLog, webhookUrl, recipientEmail]);

    const connect = useCallback(async () => {
        if (!apiKey) {
            addLog('API key missing. Cannot connect.', 'error');
            return;
        }

        try {
            const ai = new GoogleGenAI({ apiKey });

            addLog('Connecting via SDK...', 'info');

            const session = await ai.live.connect({
                model: MODEL,
                config: {
                    responseModalities: ['AUDIO'],
                    systemInstruction: {
                        parts: [{ text: SYSTEM_INSTRUCTION }]
                    },
                    tools: [{ functionDeclarations: TOOL_DECLARATIONS }],
                    speechConfig: {
                        voiceConfig: {
                            prebuiltVoiceConfig: { voiceName: 'Puck' }
                        }
                    }
                },
                callbacks: {
                    onopen: () => {
                        addLog('Connected. Receiving Live data...', 'success');
                        setConnected(true);
                    },
                    onmessage: (message) => {
                        // Audio chunks
                        const parts = message.serverContent?.modelTurn?.parts;
                        if (parts) {
                            parts.forEach(part => {
                                if (part.inlineData?.data) {
                                    addLog(`[AUDIO] AI audio chunk (${part.inlineData.data.length} bytes)`, 'info');
                                    audioStreamerRef.current?.playChunk(part.inlineData.data);
                                } else if (part.text) {
                                    const isThought = /^\*\*[^*]+\*\*/.test(part.text.trim());
                                    if (isThought) {
                                        addLog(`[AI THOUGHT] ${part.text}`, 'warn');
                                    } else {
                                        addLog(`AI: ${part.text}`, 'info');
                                    }
                                }
                            });
                        }

                        // Tool call
                        if (message.toolCall) {
                            const call = message.toolCall.functionCalls?.[0];
                            if (call) {
                                addLog(`[TOOL RAW] ${JSON.stringify(call)}`, 'warn');
                                handleToolCall(call);
                            }
                        }

                        // Turn complete
                        if (message.serverContent?.turnComplete) {
                            addLog('[TURN] Complete', 'info');
                        }

                        // Interruption
                        if (message.serverContent?.interrupted) {
                            addLog('AI Interrupted', 'warn');
                            audioStreamerRef.current?.emptyQueue();
                        }
                    },
                    onerror: (e) => {
                        addLog(`SDK error: ${e?.message || 'Unknown'}`, 'error');
                        console.error('Live API SDK error:', e);
                    },
                    onclose: (e) => {
                        sessionRef.current = null; // stop audio/video sends immediately
                        setConnected(false);
                        addLog(`Disconnected. Code: ${e?.code}, Reason: ${e?.reason || 'None'}`, 'warn');
                    }
                }
            });

            sessionRef.current = session;
        } catch (err) {
            addLog(`Connection failed: ${err.message}`, 'error');
            console.error('Connection error:', err);
        }
    }, [apiKey, addLog, handleToolCall]);

    const initAudio = useCallback(() => {
        if (!audioStreamerRef.current) {
            audioStreamerRef.current = new AudioStreamer();
        }
        return audioStreamerRef.current.init();
    }, []);

    const sendAudioChunk = useCallback(async (base64PcmString) => {
        if (isSendingToolResponse.current) return;
        if (!sessionRef.current) return;

        addLog(`[USER AUDIO] Sent PCM chunk (${base64PcmString.length} chars)`, 'info');

        await sessionRef.current.sendRealtimeInput({
            audio: { data: base64PcmString, mimeType: 'audio/pcm;rate=16000' }
        });
    }, [addLog]);

    const sendVideoFrame = useCallback(async (base64JpegString) => {
        if (!sessionRef.current) return;

        await sessionRef.current.sendRealtimeInput({
            video: { data: base64JpegString, mimeType: 'image/jpeg' }
        });
    }, []);

    const disconnect = useCallback(() => {
        if (sessionRef.current) {
            sessionRef.current.close();
            sessionRef.current = null;
        }
        if (audioStreamerRef.current) {
            audioStreamerRef.current.stop();
        }
        setConnected(false);
    }, []);

    return {
        connected,
        connect,
        disconnect,
        initAudio,
        sendAudioChunk,
        sendVideoFrame,
        logs,
        addLog
    };
}
