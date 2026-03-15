import React, { useEffect, useRef, useState } from 'react';
import { Square, Zap, Brain, CheckCircle, Sparkles } from 'lucide-react';
import { useLiveAPI } from '../hooks/useLiveAPI';
import { useMediaCapture } from '../hooks/useMediaCapture';
import { WebGLShader } from './ui/web-gl-shader';
import { LiquidMetalButton } from './ui/liquid-metal-button';
import { SplineScene } from './ui/spline-scene';
import { Spotlight } from './ui/spotlight';
import { GlowingEffect } from './ui/glowing-effect';
import { Card } from './ui/card';
import { cn } from '@/lib/utils';

// ─── Voice Visualizer (Adapted for Tailwind) ─────────────────────────────────
function VoiceVisualizer({ isActive, isThinking, isSpeaking }) {
  const rngs = [0.9,0.4,0.7,1.0,0.5,0.3,0.8,0.6,0.9,0.2,0.7,0.5,1.0,0.3,0.8,0.6,0.4,0.9,0.7,0.5,0.3,0.8,1.0,0.4,0.6,0.9,0.2,0.7,0.5,0.8,0.3,0.6,1.0,0.4,0.7,0.9,0.5,0.3,0.8,0.6];
  const mode = !isActive ? 'idle' : isSpeaking ? 'speaking' : isThinking ? 'thinking' : 'listening';
  const barColor = { idle: 'rgba(255,255,255,0.1)', listening: '#00d4ff', speaking: '#00ff88', thinking: '#ffb340' }[mode];
  const duration = { idle: 0, listening: 0.8, speaking: 0.35, thinking: 1.2 }[mode];

  return (
    <div className="flex items-center gap-[2px] h-[44px]">
      {rngs.map((rng, i) => (
        <div key={i} className="w-[3px] rounded-[2px]" style={{
          background: barColor,
          height: mode === 'idle' ? '3px' : '4px',
          '--h': `${4 + (mode === 'speaking' ? 36 : mode === 'listening' ? 26 : 16) * rng}px`,
          animation: mode !== 'idle' ? `barWave ${duration}s ease-in-out ${i * 0.04}s infinite alternate` : 'none',
          transition: 'background 0.5s ease, height 0.3s ease',
          boxShadow: mode !== 'idle' ? `0 0 4px ${barColor}66` : 'none',
        }} />
      ))}
    </div>
  );
}

// ─── Activity Feed ────────────────────────────────────────────────────────────
function ActivityFeed({ logs }) {
  const scrollRef = useRef(null);
  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [logs]);

  const important = logs.filter(l =>
    l.msg.includes('[USER TRANSCRIPT]') || l.msg.includes('[USER ...]') ||
    l.msg.includes('Tool called') || l.msg.includes('Webhook success') ||
    l.msg.includes('Connected') || l.msg.includes('Setup complete') ||
    l.msg.includes('Disconnected') || l.msg.includes('[TURN]') ||
    l.msg.includes('[INTERRUPTED]') || l.msg.startsWith('AI:')
  );

  const getStyle = (msg) => {
    if (msg.includes('Webhook success') || msg.includes('Setup complete')) return { color: '#00ff88', bg: 'rgba(0,255,136,0.05)', border: 'rgba(0,255,136,0.12)', icon: '✓' };
    if (msg.includes('Disconnected')) return { color: '#ff3366', bg: 'rgba(255,51,102,0.04)', border: 'transparent', icon: '✗' };
    if (msg.includes('Tool called')) return { color: '#00d4ff', bg: 'rgba(0,212,255,0.07)', border: 'rgba(0,212,255,0.18)', icon: '⚡' };
    if (msg.includes('[USER TRANSCRIPT]') || msg.includes('[USER ...]')) return { color: 'rgba(255,255,255,0.85)', bg: 'rgba(255,255,255,0.03)', border: 'rgba(255,255,255,0.07)', icon: '🎤' };
    if (msg.includes('[INTERRUPTED]')) return { color: '#ffb340', bg: 'rgba(255,179,64,0.05)', border: 'transparent', icon: '⊘' };
    if (msg.includes('[TURN]')) return { color: 'rgba(255,255,255,0.3)', bg: 'transparent', border: 'transparent', icon: '◎' };
    if (msg.startsWith('AI:')) return { color: '#00d4ff', bg: 'transparent', border: 'transparent', icon: '◈' };
    return { color: 'rgba(255,255,255,0.45)', bg: 'transparent', border: 'transparent', icon: '·' };
  };

  const clean = (msg) => msg
    .replace('[USER TRANSCRIPT] ', '"')
    .replace(/\[USER \.\.\.\] /, '')
    .replace('AI: ', '')
    + (msg.includes('[USER TRANSCRIPT]') ? '"' : '');

  return (
    <div ref={scrollRef} className="flex-1 overflow-y-auto p-[10px_14px] flex flex-col gap-[3px]">
      {important.length === 0
        ? <span className="font-mono text-[11px] text-white/20 p-4 text-center">Awaiting session...</span>
        : important.map((log, i) => {
          const s = getStyle(log.msg);
          return (
            <div key={i} className="grid grid-cols-[18px_52px_1fr] gap-2 items-start p-[5px_8px] rounded-[5px] animate-feedIn" style={{
              background: s.bg, border: `1px solid ${s.border}`,
              fontFamily: "'JetBrains Mono',monospace", fontSize: '10px', lineHeight: 1.5,
            }}>
              <span style={{ color: s.color, fontSize: '11px' }}>{s.icon}</span>
              <span className="text-white/20 text-[9px] pt-[1px]">{log.time}</span>
              <span style={{ color: s.color }} className="break-words">{clean(log.msg)}</span>
            </div>
          );
        })
      }
    </div>
  );
}

// ─── AI Reasoning Feed ────────────────────────────────────────────────────────
function ReasoningFeed({ logs }) {
  const scrollRef = useRef(null);
  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [logs]);
  const thoughts = logs.filter(l => l.msg.includes('[AI THOUGHT]'));
  return (
    <div ref={scrollRef} className="flex-1 overflow-y-auto p-[10px_14px] flex flex-col gap-1">
      {thoughts.length === 0
        ? <span className="font-mono text-[11px] text-white/20 p-4 text-center">AI reasoning will appear here...</span>
        : thoughts.map((log, i) => (
          <div key={i} className="flex gap-[9px] items-start p-[8px_10px] rounded-[5px] bg-amber-500/5 border border-amber-500/10 animate-feedIn">
            <Brain size={10} className="text-amber-500 shrink-0 mt-[3px]" />
            <span className="font-mono text-[9.5px] text-amber-500/70 leading-[1.7] break-words">
              {log.msg.replace('[AI THOUGHT] ', '').replace(/\*\*/g, '')}
            </span>
          </div>
        ))
      }
    </div>
  );
}

// ─── Panel Header ─────────────────────────────────────────────────────────────
function PanelHeader({ dotColor, label }) {
  return (
    <div className="h-[44px] shrink-0 flex items-center gap-[10px] px-[18px] border-b border-white/5">
      <span className="w-[6px] h-[6px] rounded-full" style={{ background: dotColor, boxShadow: `0 0 6px ${dotColor}` }} />
      <span className="font-mono text-[10px] tracking-[0.2em] text-white/30 uppercase">
        {label}
      </span>
    </div>
  );
}

// ─── Blueprint Slide Panel ────────────────────────────────────────────────────
function BlueprintPanel({ blueprint, onClose }) {
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    if (blueprint) setTimeout(() => setVisible(true), 30);
    else setVisible(false);
  }, [blueprint]);
  if (!blueprint) return null;
  return (
    <div
      onClick={onClose}
      className={cn(
        "fixed inset-0 z-[200] bg-black/60 backdrop-blur-md flex justify-end transition-opacity duration-350",
        visible ? "opacity-100" : "opacity-0"
      )}
    >
      <div
        onClick={e => e.stopPropagation()}
        className={cn(
          "w-[500px] h-screen bg-gradient-to-b from-[#07070f] to-[#050509] border-l border-cyan-500/20 flex flex-col overflow-y-auto shadow-[-20px_0_60px_rgba(0,0,0,0.5)] transition-transform duration-450 ease-[cubic-bezier(0.16,1,0.3,1)]",
          visible ? "translate-x-0" : "translate-x-full"
        )}
      >
        <div className="h-[2px] bg-gradient-to-r from-transparent via-cyan-400 to-green-400" />
        <div className="p-[28px_32px] border-b border-white/5 flex justify-between items-center">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-full bg-green-500/10 border border-green-500/30 flex items-center justify-center">
              <CheckCircle size={14} className="text-green-500" />
            </div>
            <div>
              <div className="font-mono text-[11px] tracking-[0.2em] text-green-500 uppercase">BLUEPRINT GENERATED</div>
              <div className="font-mono text-[9px] text-white/20 mt-[2px] tracking-[0.1em]">Strategy dispatched to your inbox</div>
            </div>
          </div>
          <button onClick={onClose} className="bg-white/5 border border-white/10 text-white/50 w-8 h-8 rounded-md flex items-center justify-center text-sm hover:bg-white/10 transition-all">✕</button>
        </div>
        <div className="p-[28px_32px] border-b border-white/5">
          <div className="font-mono text-[9px] tracking-[0.25em] text-cyan-500/50 mb-[14px] uppercase italic">⬡ Problem Identified</div>
          <p className="font-mono text-[12.5px] text-white/80 leading-[1.8]">{blueprint.problem}</p>
        </div>
        <div className="p-[28px_32px] border-b border-white/5">
          <div className="font-mono text-[9px] tracking-[0.25em] text-green-500/50 mb-[14px] uppercase italic">⬡ Suggested Strategy</div>
          <p className="font-mono text-[12.5px] text-white/80 leading-[1.8]">{blueprint.solution}</p>
        </div>
        <div className="mt-auto p-[24px_32px] flex items-center gap-[10px] border-t border-white/5">
          <div className="w-[8px] h-[8px] rounded-full bg-green-500 animate-pulse shadow-[0_0_8px_#00ff88]" />
          <span className="font-mono text-[11px] text-white/30 tracking-[0.05em]">Blueprint dispatched — check your inbox</span>
        </div>
      </div>
    </div>
  );
}

// ─── Dashboard ────────────────────────────────────────────────────────────────
export default function Dashboard() {
  const apiKey = import.meta.env.VITE_GEMINI_API_KEY || '';
  const webhookUrl = import.meta.env.VITE_N8N_WEBHOOK_URL || '';
  const [recipientEmail, setRecipientEmail] = useState('');
  const { connected, connect, disconnect, sendAudioChunk, sendVideoFrame, initAudio, logs } = useLiveAPI(apiKey, webhookUrl, recipientEmail);
  const { isAudioConnected, isScreenShared, screenStream, startAudio, startScreenShare, stopAll } = useMediaCapture(sendAudioChunk, sendVideoFrame);
  const videoRef = useRef(null);
  const [blueprint, setBlueprint] = useState(null);
  const [aiSpeaking, setAiSpeaking] = useState(false);
  const lastProcessedBlueprintRef = useRef(null);

  // Fix: Reliable Screen Share stream binding
  useEffect(() => {
    if (isScreenShared && screenStream && videoRef.current) {
        if (videoRef.current.srcObject !== screenStream) {
            videoRef.current.srcObject = screenStream;
        }
    }
  }, [isScreenShared, screenStream]);

  // Detect blueprint (Fix: persistence logic)
  useEffect(() => {
    const webhookLog = [...logs].reverse().find(l => l.msg.startsWith('Executing webhook'));
    const successLog = [...logs].reverse().find(l => l.msg.includes('Webhook success'));
    const blueprintId = successLog ? `${successLog.time}-${successLog.msg}` : null;

    if (webhookLog && successLog && blueprintId !== lastProcessedBlueprintRef.current) {
      try {
        const data = JSON.parse(webhookLog.msg.replace('Executing webhook... ', ''));
        if (data.identified_problem) {
          setBlueprint({ problem: data.identified_problem, solution: data.suggested_solution });
          lastProcessedBlueprintRef.current = blueprintId;
        }
      } catch (e) {}
    }
  }, [logs]);

  // Detect AI speaking
  useEffect(() => {
    const recent = logs.slice(-6);
    setAiSpeaking(recent.some(l => l.msg.includes('[AUDIO] AI audio chunk')) && !recent.some(l => l.msg.includes('[TURN]')));
  }, [logs]);

  useEffect(() => () => { stopAll(); disconnect(); }, []);

  const handleStart = async () => {
    if (!apiKey) { alert('Missing VITE_GEMINI_API_KEY'); return; }
    
    // Basic email validation
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!recipientEmail || !emailRegex.test(recipientEmail)) {
      alert('Please enter a valid recipient email before initializing the strategy architect.');
      return;
    }

    const audioCtx = initAudio();
    await startAudio(audioCtx);
    const stream = await startScreenShare();
    if (!stream) return;
    connect();
  };

  const isThinking = logs.slice(-5).some(l => l.msg.includes('[AI THOUGHT]'));
  const statusText = !connected ? 'STANDBY' : aiSpeaking ? 'SPEAKING' : isThinking ? 'ANALYZING' : isAudioConnected ? 'LISTENING' : 'STANDBY';

  return (
    <div className="relative min-h-screen bg-[#050507] text-white selection:bg-cyan-500/30 selection:text-cyan-200 overflow-hidden font-syne">
      <style>{`
        @keyframes feedIn { from{opacity:0;transform:translateX(-5px)} to{opacity:1;transform:translateX(0)} }
        @keyframes pulseDot { 0%,100%{opacity:1;transform:scale(1)} 50%{opacity:0.5;transform:scale(1.6)} }
        @keyframes barWave { from{height:3px} to{height:var(--h,20px)} }
        ::-webkit-scrollbar { width: 4px; }
        ::-webkit-scrollbar-track { background: transparent; }
        ::-webkit-scrollbar-thumb { background: rgba(255,255,255,0.05); border-radius: 10px; }
      `}</style>

      {/* Background Shader & Effects */}
      <WebGLShader />
      <div className="fixed inset-0 z-10 pointer-events-none bg-gradient-to-b from-black/20 via-transparent to-black/60 shadow-[inset_0_0_100px_rgba(0,0,0,0.5)]" />
      <div className="fixed inset-0 z-10 pointer-events-none bg-[url('https://grainy-gradients.vercel.app/noise.svg')] opacity-[0.03] contrast-150" />

      {/* Main Grid Layout */}
      <div className="relative z-20 grid grid-rows-[64px_1fr] grid-cols-1 lg:grid-cols-[1fr_400px] h-screen w-full gap-[1px] bg-white/5">
        
        {/* Header */}
        <header className="col-span-full bg-black/80 backdrop-blur-xl border-b border-white/10 flex items-center justify-between px-8 relative overflow-hidden">
          <Spotlight className="-top-40 left-0 md:left-60 md:-top-20" fill="white" />
          
          <div className="flex items-center gap-6">
            <h1 className="text-2xl font-extrabold tracking-tighter bg-clip-text text-transparent bg-gradient-to-r from-white to-white/40">
              PERKS <span className="text-cyan-400">LIVE</span>
            </h1>
            <div className="hidden sm:block w-[1px] h-6 bg-white/10" />
            <span className="hidden sm:inline-block font-mono text-[10px] tracking-[0.2em] text-white/30 uppercase opacity-70">
              The SME Strategy Architect v2.0
            </span>
          </div>

          <div className={cn(
            "flex items-center gap-3 px-4 py-2 rounded-full border transition-all duration-500",
            connected ? "bg-cyan-500/5 border-cyan-500/30 text-cyan-400" : "bg-white/5 border-white/10 text-white/30"
          )}>
            <span className={cn(
              "w-2 h-2 rounded-full",
              connected ? "bg-cyan-400 animate-pulse shadow-[0_0_8px_#22d3ee]" : "bg-white/20"
            )} />
            <span className="font-mono text-[11px] tracking-widest">{statusText}</span>
          </div>
        </header>

        {/* Main Interface Area */}
        <main className="bg-black/40 flex flex-col relative overflow-hidden">
          
          {/* Feed Area (Above Video when screen sharing) */}
          <div className="flex-1 relative flex flex-col">
            {isScreenShared ? (
              <div className="absolute inset-0 z-30 group">
                <video ref={videoRef} className="w-full h-full object-cover opacity-90 transition-opacity" autoPlay playsInline muted />
                <div className="absolute inset-0 pointer-events-none bg-gradient-to-t from-black/80 via-transparent to-black/20" />
                
                {/* HUD Overlay */}
                <div className="absolute top-6 left-6 flex items-center gap-4 bg-black/60 backdrop-blur-md p-3 rounded-lg border border-red-500/20">
                  <span className="w-2 h-2 rounded-full bg-red-500 animate-[blink_1s_ease_infinite]" />
                  <span className="font-mono text-[10px] tracking-tighter text-red-500">LIVE SCREEN INGESTION @ 1FPS</span>
                </div>
              </div>
            ) : (
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-8 p-12">
                <Card className="w-full max-w-2xl h-[450px] bg-black/40 border-white/5 relative overflow-hidden p-0 group">
                  <GlowingEffect spread={60} glow={true} disabled={false} proximity={64} inactiveZone={0.01} borderWidth={1} />
                  <SplineScene 
                    scene="https://prod.spline.design/kZDDjO5HuC9GJUM2/scene.splinecode"
                    className="w-full h-full scale-110"
                  />
                  <div className="absolute bottom-12 inset-x-0 flex flex-col items-center gap-2 pointer-events-none">
                    <span className="font-mono text-[10px] tracking-[0.3em] text-white/20 uppercase">Core Interface Initialized</span>
                    <h2 className="text-xl font-bold text-white/40">Ready for Strategy Session</h2>
                  </div>
                </Card>
              </div>
            )}
          </div>

          {/* Controller Bar */}
          <footer className="h-[120px] bg-black/90 backdrop-blur-2xl border-t border-white/10 px-8 flex items-center justify-between gap-12 relative z-40">
            <div className="flex items-center gap-8 min-w-0">
              <VoiceVisualizer isActive={connected && isAudioConnected} isThinking={isThinking} isSpeaking={aiSpeaking} />
              <div className="hidden sm:flex flex-col">
                <span className="font-mono text-[9px] text-white/20 tracking-widest uppercase">Input Method</span>
                <span className="text-[12px] font-bold text-white/60">Multimodal Neural Stream</span>
              </div>
            </div>

            <div className="flex items-center gap-4">
              {!connected ? (
                <div className="flex items-center gap-3 animate-feedIn">
                  <div className="relative group">
                    <input 
                      type="email" 
                      placeholder="Enter recipient email..." 
                      value={recipientEmail}
                      onChange={(e) => setRecipientEmail(e.target.value)}
                      required
                      className={cn(
                        "bg-black/40 border rounded-lg px-4 py-2.5 font-mono text-[11px] text-white/80 placeholder:text-white/20 outline-none transition-all w-[240px] shadow-inner",
                        recipientEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(recipientEmail) 
                          ? "border-red-500/50 focus:border-red-500" 
                          : "border-white/10 focus:border-cyan-500/50 focus:bg-black/60"
                      )}
                    />
                    <div className="absolute inset-0 rounded-lg bg-cyan-400/5 opacity-0 group-focus-within:opacity-100 pointer-events-none transition-opacity" />
                  </div>
                  <LiquidMetalButton onClick={handleStart} label="INITIALIZE STRATEGY" />
                </div>
              ) : (
                <div className="flex items-center gap-4">
                  <div className="p-4 rounded-full bg-red-500/5 border border-red-500/20 group hover:bg-red-500/10 transition-colors cursor-pointer" onClick={() => { stopAll(); disconnect(); }}>
                    <Square size={20} className="text-red-500 transition-transform group-hover:scale-90" fill="currentColor" />
                  </div>
                  <div className="flex flex-col items-end pr-2">
                    <span className="font-mono text-[9px] text-red-500/60 uppercase tracking-tighter">Emergency Stop</span>
                    <span className="text-[11px] font-bold text-white/40 uppercase tracking-widest">Terminate Session</span>
                  </div>
                </div>
              )}
            </div>
          </footer>
        </main>

        {/* Sidebar */}
        <aside className="bg-black/95 flex flex-col border-l border-white/10 h-full overflow-hidden">
          
          {/* Activity Feed Section */}
          <section className="flex-[1.5] flex flex-col min-h-0 relative overflow-hidden">
            <PanelHeader dotColor="#22d3ee" label="Neural Activity Stream" />
            <ActivityFeed logs={logs} />
            <div className="absolute bottom-0 inset-x-0 h-12 bg-gradient-to-t from-black to-transparent pointer-events-none" />
          </section>

          {/* AI Reasoning Section */}
          <section className="flex-1 flex flex-col min-h-0 border-t border-white/10 relative overflow-hidden">
            <PanelHeader dotColor="#fbbf24" label="Architecture Decision Logs" />
            <ReasoningFeed logs={logs} />
            <div className="absolute top-0 inset-x-0 h-12 bg-gradient-to-b from-black to-transparent pointer-events-none" />
          </section>
        </aside>

      </div>

      <BlueprintPanel blueprint={blueprint} onClose={() => setBlueprint(null)} />
    </div>
  );
}
