import React, { useEffect, useRef, useState } from 'react';
import { io, Socket } from 'socket.io-client';
import { GameEngine } from './game/engine';
import { auth, signIn } from './firebase';
import { onAuthStateChanged } from 'firebase/auth';
import { TrendingUp, Shield, Home, Briefcase, Terminal, Settings, Hammer, Heart, Droplets, Utensils } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { PlayerVitals, ResourceType } from './types';
import {
  GENESIS_MICRO_DIM,
  GENESIS_REFERENCE_USD,
  MICRO_DIM_PER_DIM,
} from '../packages/simulation-core/src/index';

interface ReadOnlyEconomyReference {
  referenceOnly: true;
  authoritativePersistence: false;
  unit: 'uDIM';
  microDimPerDim: number;
  genesisMicroDim: number;
  genesisReferenceUsd: number;
}

interface ClientSessionView {
  uid: string;
  displayName: string;
  vitals: PlayerVitals;
}

const DEFAULT_ECONOMY_REFERENCE: ReadOnlyEconomyReference = {
  referenceOnly: true,
  authoritativePersistence: false,
  unit: 'uDIM',
  microDimPerDim: MICRO_DIM_PER_DIM,
  genesisMicroDim: GENESIS_MICRO_DIM,
  genesisReferenceUsd: GENESIS_REFERENCE_USD,
};

function Joystick({ onMove }: { onMove: (v: { x: number; y: number }) => void }) {
  const [isDragging, setIsDragging] = useState(false);
  const [position, setPosition] = useState({ x: 0, y: 0 });
  const joystickRef = useRef<HTMLDivElement>(null);

  const handleStart = () => setIsDragging(true);
  const handleEnd = () => {
    setIsDragging(false);
    setPosition({ x: 0, y: 0 });
    onMove({ x: 0, y: 0 });
  };

  const handleMove = (e: any) => {
    if (!isDragging || !joystickRef.current) return;
    const rect = joystickRef.current.getBoundingClientRect();
    const centerX = rect.left + rect.width / 2;
    const centerY = rect.top + rect.height / 2;
    const clientX = e.touches ? e.touches[0].clientX : e.clientX;
    const clientY = e.touches ? e.touches[0].clientY : e.clientY;

    const dx = clientX - centerX;
    const dy = clientY - centerY;
    const distance = Math.min(Math.sqrt(dx * dx + dy * dy), 40);
    const angle = Math.atan2(dy, dx);

    const x = Math.cos(angle) * distance;
    const y = Math.sin(angle) * distance;

    setPosition({ x, y });
    onMove({ x: x / 40, y: y / 40 });
  };

  useEffect(() => {
    if (isDragging) {
      window.addEventListener('mousemove', handleMove);
      window.addEventListener('mouseup', handleEnd);
      window.addEventListener('touchmove', handleMove);
      window.addEventListener('touchend', handleEnd);
    }
    return () => {
      window.removeEventListener('mousemove', handleMove);
      window.removeEventListener('mouseup', handleEnd);
      window.removeEventListener('touchmove', handleMove);
      window.removeEventListener('touchend', handleEnd);
    };
  }, [isDragging]);

  return (
    <div
      ref={joystickRef}
      className="w-24 h-24 bg-white/10 backdrop-blur-md rounded-full border border-white/20 flex items-center justify-center touch-none"
      onMouseDown={handleStart}
      onTouchStart={handleStart}
    >
      <motion.div
        animate={{ x: position.x, y: position.y }}
        className="w-10 h-10 bg-white rounded-full shadow-lg"
      />
    </div>
  );
}

export default function App() {
  const containerRef = useRef<HTMLDivElement>(null);
  const engineRef = useRef<GameEngine | null>(null);
  const socketRef = useRef<Socket | null>(null);
  const [user, setUser] = useState<ClientSessionView | null>(null);
  const [economyRef, setEconomyRef] = useState<ReadOnlyEconomyReference>(DEFAULT_ECONOMY_REFERENCE);
  const [sessionStatus, setSessionStatus] = useState<string>('Connecting...');
  const [selectedSlot, setSelectedSlot] = useState(0);
  const [showTrade, setShowTrade] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [showDefense, setShowDefense] = useState(false);
  const [showBase, setShowBase] = useState(false);
  const [showAssets, setShowAssets] = useState(false);
  const [showConsole, setShowConsole] = useState(false);
  const [terminalOutput, setTerminalOutput] = useState<string[]>(['System initialized...']);

  // M1.1: Zero client-side Firestore currency/inventory/vitals writes.
  // Identity comes solely from Firebase Auth; authoritative persistence arrives in M2/M3.
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (u) => {
      if (u) {
        setUser({
          uid: u.uid,
          displayName: u.displayName || 'Citizen',
          vitals: {
            health: 100,
            hunger: 100,
            thirst: 100,
            maxHealth: 100,
            maxHunger: 100,
            maxThirst: 100,
          },
        });
      } else {
        setUser(null);
        setSessionStatus('Signed out');
      }
    });
    return () => unsubscribe();
  }, []);

  useEffect(() => {
    if (!user) return;

    const decayInterval = setInterval(() => {
      setUser((prev) => {
        if (!prev) return prev;

        const newHunger = Math.max(0, prev.vitals.hunger - 0.1);
        const newThirst = Math.max(0, prev.vitals.thirst - 0.2);
        let newHealth = prev.vitals.health;

        if (newHunger === 0 || newThirst === 0) {
          newHealth = Math.max(0, newHealth - 1);
        } else if (newHunger > 80 && newThirst > 80) {
          newHealth = Math.min(prev.vitals.maxHealth, newHealth + 0.5);
        }

        return {
          ...prev,
          vitals: {
            ...prev.vitals,
            hunger: newHunger,
            thirst: newThirst,
            health: newHealth,
          },
        };
      });
    }, 5000);

    return () => clearInterval(decayInterval);
  }, [user?.uid]);

  useEffect(() => {
    if (!user?.uid || !containerRef.current || engineRef.current) return;
    let cancelled = false;

    const initSession = async () => {
      setTerminalOutput((prev) => [...prev, 'Initializing engine...']);
      const idToken = await auth.currentUser?.getIdToken().catch(() => undefined);
      if (cancelled || !containerRef.current) return;

      const socket = io({
        auth: { token: idToken },
      });
      socketRef.current = socket;

      engineRef.current = new GameEngine(
        containerRef.current,
        (pos: any, rot: any) => {
          socketRef.current?.emit('move', { position: pos, rotation: rot });
        },
        (type: ResourceType, amount: number) => {
          // M1.1: Never mutate authoritative inventory client-side.
          setTerminalOutput((prevLog) => [
            ...prevLog,
            `Preview interaction (${amount} ${type}): authoritative inventory persistence disabled in M1.1.`,
          ]);
        }
      );

      engineRef.current.generateWorld();
      setTerminalOutput((prev) => [...prev, 'World generated.']);

      socket.on('connect', () => {
        setSessionStatus('Authenticated');
        socket.emit('join', { name: user.displayName });
        setTerminalOutput((prev) => [...prev, 'Authenticated connection established.']);
      });

      socket.on('connect_error', (err) => {
        setSessionStatus('Auth Error');
        setTerminalOutput((prev) => [...prev, `Connection error: ${err.message}`]);
      });

      socket.on('init', (data) => {
        if (data?.economyReference) {
          setEconomyRef(data.economyReference);
        }
        setSessionStatus('Active Session');
        setTerminalOutput((prev) => [...prev, 'World session synchronized (read-only economy reference).']);
      });

      socket.on('sessionEvicted', (data) => {
        setSessionStatus('Session Evicted');
        setTerminalOutput((prev) => [
          ...prev,
          `Session evicted: ${data?.reason ?? 'Signed in from another session.'}`,
        ]);
      });

      socket.on('authExpired', async () => {
        setSessionStatus('Reauthenticating...');
        setTerminalOutput((prev) => [...prev, 'Session token expired; refreshing credentials...']);
        const freshToken = await auth.currentUser?.getIdToken(true).catch(() => undefined);
        if (freshToken) {
          socket.emit('reauthenticate', { token: freshToken });
        } else {
          setSessionStatus('Session Expired');
        }
      });

      socket.on('reauthenticateResult', (res) => {
        if (res?.ok) {
          setSessionStatus('Active Session');
          setTerminalOutput((prev) => [...prev, 'Session reauthenticated.']);
        } else {
          setSessionStatus('Session Expired');
          setTerminalOutput((prev) => [
            ...prev,
            `Reauthentication failed: ${res?.reason ?? 'invalid token'}`,
          ]);
        }
      });

      socket.on('playerJoined', (player) => {
        setTerminalOutput((prev) => [...prev, `Player ${player.name} joined.`]);
      });

      socket.on('playerMoved', (data) => {
        engineRef.current?.updateOtherPlayer(data.id, data);
      });

      socket.on('moveRejected', (data) => {
        if (data?.position) {
          engineRef.current?.reconcilePosition(data.position);
        }
        setTerminalOutput((prev) => [...prev, `Move reconciled: ${data?.reason ?? 'invalid'}`]);
      });

      socket.on('tradeRejected', (data) => {
        setTerminalOutput((prev) => [...prev, `Trade not settled: ${data?.reason ?? 'disabled'}`]);
      });

      socket.on('worldModifyRejected', (data) => {
        setTerminalOutput((prev) => [...prev, `World mutation blocked: ${data?.reason ?? 'disabled'}`]);
      });

      socket.on('inventoryModifyRejected', (data) => {
        setTerminalOutput((prev) => [...prev, `Inventory mutation blocked: ${data?.reason ?? 'disabled'}`]);
      });

      socket.on('balanceModifyRejected', (data) => {
        setTerminalOutput((prev) => [...prev, `Balance mutation blocked: ${data?.reason ?? 'disabled'}`]);
      });

      socket.on('rateLimited', (data) => {
        setTerminalOutput((prev) => [...prev, `Rate limited: ${data?.reason ?? 'too many requests'}`]);
      });

      socket.on('playerLeft', (id) => {
        engineRef.current?.removeOtherPlayer(id);
      });
    };

    void initSession();

    return () => {
      cancelled = true;
      socketRef.current?.disconnect();
      socketRef.current = null;
      engineRef.current?.dispose();
      engineRef.current = null;
    };
  }, [user?.uid]);

  if (!user) {
    return (
      <div className="h-screen w-screen flex flex-col items-center justify-center bg-zinc-950 text-white font-sans">
        <motion.h1
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="text-6xl font-bold tracking-tighter mb-8"
        >
          TERRATRADE
        </motion.h1>
        <p className="text-zinc-400 mb-12 max-w-md text-center">
          The Earth-scale persistent world where survival meets the stock market.
        </p>
        <button
          onClick={signIn}
          className="px-8 py-4 bg-white text-black rounded-full font-semibold hover:bg-zinc-200 transition-colors"
        >
          Connect with Google
        </button>
      </div>
    );
  }

  const genesisDimDisplay = (economyRef.genesisMicroDim / economyRef.microDimPerDim).toFixed(2);

  return (
    <div className="h-screen w-screen overflow-hidden bg-black text-white relative touch-none">
      <div ref={containerRef} className="absolute inset-0 z-0" />

      {/* HUD */}
      <div className="absolute top-4 left-4 flex flex-col gap-3 pointer-events-none z-10">
        <div className="bg-black/60 backdrop-blur-md border border-white/10 p-3 rounded-2xl pointer-events-auto">
          <div className="text-[10px] text-zinc-400 uppercase tracking-widest mb-2">Vitals (Preview)</div>
          <div className="space-y-2">
            <VitalBar icon={<Heart size={12} className="text-red-500" />} value={user.vitals.health} max={user.vitals.maxHealth} color="bg-red-500" />
            <VitalBar icon={<Utensils size={12} className="text-orange-500" />} value={user.vitals.hunger} max={user.vitals.maxHunger} color="bg-orange-500" />
            <VitalBar icon={<Droplets size={12} className="text-blue-500" />} value={user.vitals.thirst} max={user.vitals.maxThirst} color="bg-blue-500" />
          </div>
        </div>

        <div className="bg-black/60 backdrop-blur-md border border-amber-400/20 p-3 rounded-2xl pointer-events-auto max-w-[230px]">
          <div className="text-[10px] text-amber-400 uppercase tracking-widest mb-0.5">
            Economy Reference (Read-Only)
          </div>
          <div className="text-base font-mono font-bold text-emerald-400">
            {genesisDimDisplay} DIM
          </div>
          <div className="text-[10px] text-zinc-400 font-mono">
            {economyRef.genesisMicroDim.toLocaleString()} µDIM (ref ${economyRef.genesisReferenceUsd.toFixed(2)})
          </div>
          <div className="text-[9px] text-zinc-500 mt-1">
            Non-authoritative M1.1 reference; client balance writes disabled.
          </div>
        </div>

        <div className="bg-black/60 backdrop-blur-md border border-white/10 p-3 rounded-2xl flex items-center gap-3 pointer-events-auto">
          <div className="flex flex-col">
            <div className="text-[10px] text-zinc-400 uppercase tracking-widest mb-0.5">Session</div>
            <div className="flex items-center gap-2">
              <div className="w-1.5 h-1.5 bg-emerald-500 rounded-full animate-pulse" />
              <span className="text-xs font-medium">{sessionStatus}</span>
            </div>
          </div>
        </div>
      </div>

      {/* Sidebar Menu */}
      <div className="absolute right-4 top-1/2 -translate-y-1/2 flex flex-col gap-2 z-10">
        <MenuButton icon={<TrendingUp size={18} />} label="Market" onClick={() => setShowTrade(!showTrade)} />
        <MenuButton icon={<Shield size={18} />} label="Defense" onClick={() => setShowDefense(!showDefense)} />
        <MenuButton icon={<Home size={18} />} label="Base" onClick={() => setShowBase(!showBase)} />
        <MenuButton icon={<Briefcase size={18} />} label="Assets" onClick={() => setShowAssets(!showAssets)} />
        <MenuButton icon={<Terminal size={18} />} label="Console" onClick={() => setShowConsole(!showConsole)} />
        <MenuButton icon={<Settings size={18} />} label="Settings" onClick={() => setShowSettings(!showSettings)} />
      </div>

      {/* Mobile Controls */}
      <div className="absolute bottom-20 right-6 flex items-center gap-6 pointer-events-auto z-10">
        <button
          onClick={() => {
            const pos = engineRef.current?.playerMesh.position;
            if (pos) engineRef.current?.addBuilding({ x: pos.x, y: pos.y, z: pos.z - 2 });
            setTerminalOutput((prev) => [...prev, 'Local preview block placed (not persisted in M1.1).']);
          }}
          className="w-14 h-14 bg-white/10 backdrop-blur-md border border-white/20 rounded-full flex items-center justify-center hover:bg-white hover:text-black transition-all active:scale-90"
        >
          <Hammer size={20} />
        </button>
        <Joystick onMove={(v) => engineRef.current?.handleJoystick(v)} />
      </div>

      {/* Minecraft-style Hotbar */}
      <div className="absolute bottom-0 left-1/2 -translate-x-1/2 flex items-center gap-1 p-1 bg-black/40 backdrop-blur-md border-t-2 border-x-2 border-white/20 rounded-t-lg z-20">
        {[...Array(9)].map((_, i) => (
          <div
            key={i}
            onClick={() => setSelectedSlot(i)}
            className={`w-10 h-10 border-2 flex items-center justify-center transition-all cursor-pointer relative
              ${i === selectedSlot ? 'border-white bg-white/20' : 'border-white/10 bg-black/20 hover:bg-white/10'}`}
          >
            {i === 0 && <Hammer size={16} className={i === selectedSlot ? 'text-white' : 'text-white/40'} />}
            {i === 1 && <Shield size={16} className={i === selectedSlot ? 'text-white' : 'text-white/40'} />}
            {i === 2 && <TrendingUp size={16} className={i === selectedSlot ? 'text-white' : 'text-white/40'} />}
            <span className="absolute bottom-0.5 right-1 text-[7px] font-mono text-white/40">{i + 1}</span>
          </div>
        ))}
      </div>

      {/* Terminal */}
      <AnimatePresence>
        {showConsole && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 20 }}
            className="absolute bottom-6 left-6 w-80 h-48 bg-black/80 backdrop-blur-xl border border-white/10 rounded-2xl p-4 overflow-hidden flex flex-col z-10"
          >
            <div className="flex items-center justify-between mb-2">
              <div className="flex items-center gap-2 opacity-50">
                <Terminal size={12} />
                <span className="text-[10px] uppercase tracking-widest font-bold">Session Log</span>
              </div>
              <div className="text-[10px] text-zinc-500 font-mono">M1.1-sec</div>
            </div>
            <div className="flex-1 overflow-y-auto font-mono text-[11px] text-zinc-400 space-y-1 mb-2">
              {terminalOutput.map((line, i) => (
                <div key={i}>{`> ${line}`}</div>
              ))}
            </div>
            <input
              type="text"
              placeholder="Enter command..."
              className="bg-zinc-900 border border-white/5 rounded-lg px-3 py-2 text-xs font-mono focus:outline-none focus:border-white/40 focus:ring-1 focus:ring-white/20"
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  const cmd = e.currentTarget.value;
                  setTerminalOutput((prev) => [...prev, cmd]);
                  if (cmd === '/build') {
                    const pos = engineRef.current?.playerMesh.position;
                    if (pos) engineRef.current?.addBuilding({ x: pos.x, y: pos.y, z: pos.z - 2 });
                  }
                  e.currentTarget.value = '';
                }
              }}
            />
          </motion.div>
        )}
      </AnimatePresence>

      {/* Modals */}
      <AnimatePresence>
        {showSettings && (
          <Modal title="System Settings" onClose={() => setShowSettings(false)}>
            <div className="space-y-6">
              <div className="p-4 bg-amber-500/10 border border-amber-500/20 rounded-xl">
                <div className="text-[10px] uppercase tracking-widest text-amber-400 font-bold mb-1">
                  Simulated Economy Mode (M1.1)
                </div>
                <p className="text-xs text-zinc-300 leading-relaxed">
                  External brokerage credentials and real-money financial settlement are disabled. Client-side currency and inventory writes are removed pending authoritative server ledger integration.
                </p>
              </div>
              <button
                onClick={() => setShowSettings(false)}
                className="w-full py-4 bg-white text-black font-bold rounded-xl hover:bg-zinc-200 transition-colors"
              >
                Close Settings
              </button>
            </div>
          </Modal>
        )}
        {showDefense && (
          <Modal title="Defense Systems" onClose={() => setShowDefense(false)}>
            <div className="space-y-4">
              <div className="p-4 bg-zinc-900 rounded-xl border border-white/5">
                <div className="flex justify-between items-center mb-2">
                  <div className="font-bold">Shield Generator</div>
                  <div className="text-xs text-emerald-400">Preview</div>
                </div>
                <div className="w-full bg-zinc-800 h-1.5 rounded-full overflow-hidden">
                  <div className="bg-emerald-500 h-full w-[85%]" />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <button disabled className="py-3 bg-zinc-800 text-zinc-500 font-bold rounded-xl border border-white/5 cursor-not-allowed">
                  Repair (Disabled)
                </button>
                <button disabled className="py-3 bg-zinc-800 text-zinc-500 font-bold rounded-xl border border-white/5 cursor-not-allowed">
                  Upgrade (Disabled)
                </button>
              </div>
            </div>
          </Modal>
        )}
        {showBase && (
          <Modal title="Base Management" onClose={() => setShowBase(false)}>
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="p-4 bg-zinc-900 rounded-xl border border-white/5">
                  <div className="text-[10px] uppercase tracking-widest text-zinc-500 mb-1">Power</div>
                  <div className="text-xl font-mono">1.2 GW</div>
                </div>
                <div className="p-4 bg-zinc-900 rounded-xl border border-white/5">
                  <div className="text-[10px] uppercase tracking-widest text-zinc-500 mb-1">Integrity</div>
                  <div className="text-xl font-mono">98%</div>
                </div>
              </div>
              <button disabled className="w-full py-4 bg-zinc-800 text-zinc-500 font-bold rounded-xl border border-white/5 cursor-not-allowed">
                Structural Scan (Preview Only)
              </button>
            </div>
          </Modal>
        )}
        {showAssets && (
          <Modal title="Asset Inventory (Read-Only)" onClose={() => setShowAssets(false)}>
            <div className="space-y-3">
              <div className="p-3 bg-amber-500/10 border border-amber-500/20 rounded-xl text-xs text-amber-300">
                Authoritative inventory storage is not enabled in M1.1. Direct client inventory initialization and writes are blocked.
              </div>
              <div className="text-center py-6 text-zinc-500 italic text-sm">
                No authoritative assets persisted in M1.1.
              </div>
            </div>
          </Modal>
        )}
        {showTrade && (
          <Modal title="Global Exchange (Preview)" onClose={() => setShowTrade(false)}>
            <div className="space-y-4">
              <div className="p-3 bg-amber-500/10 border border-amber-500/20 rounded-xl text-xs text-amber-300">
                Preview UI only — authoritative DIM exchange settlement is not enabled in M1.1. Requests are not settled.
              </div>
              <div className="p-4 bg-zinc-900 rounded-xl border border-white/5 flex justify-between items-center">
                <div>
                  <div className="font-bold">AAPL</div>
                  <div className="text-xs text-zinc-500">Static Reference Preview</div>
                </div>
                <div className="text-right">
                  <div className="text-emerald-400 font-mono">$182.41</div>
                  <div className="text-[10px] text-zinc-500">Simulated UI</div>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <button
                  disabled
                  className="py-3 bg-zinc-800 text-zinc-500 font-bold rounded-xl cursor-not-allowed"
                >
                  Buy (Disabled)
                </button>
                <button
                  disabled
                  className="py-3 bg-zinc-800 text-zinc-500 font-bold rounded-xl cursor-not-allowed"
                >
                  Sell (Disabled)
                </button>
              </div>
            </div>
          </Modal>
        )}
      </AnimatePresence>
    </div>
  );
}

function VitalBar({ icon, value, max, color }: { icon: any; value: number; max: number; color: string }) {
  const percentage = (value / max) * 100;
  return (
    <div className="flex items-center gap-2 w-32">
      {icon}
      <div className="flex-1 h-1.5 bg-white/10 rounded-full overflow-hidden">
        <motion.div
          initial={{ width: 0 }}
          animate={{ width: `${percentage}%` }}
          className={`h-full ${color}`}
        />
      </div>
    </div>
  );
}

function MenuButton({ icon, label, onClick }: { icon: any; label: string; onClick?: any }) {
  return (
    <button
      onClick={onClick}
      className="group relative w-12 h-12 bg-black/60 backdrop-blur-md border border-white/10 rounded-xl flex items-center justify-center hover:bg-white hover:text-black transition-all duration-300"
    >
      {icon}
      <span className="absolute right-16 px-3 py-1 bg-black text-white text-xs rounded-lg opacity-0 group-hover:opacity-100 transition-opacity whitespace-nowrap pointer-events-none border border-white/10">
        {label}
      </span>
    </button>
  );
}

function Modal({ title, children, onClose }: { title: string; children: any; onClose: any }) {
  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.95 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: 0.95 }}
      className="absolute inset-0 flex items-center justify-center z-50 p-6"
    >
      <div className="absolute inset-0 bg-black/40 backdrop-blur-sm" onClick={onClose} />
      <div className="relative w-full max-w-md bg-zinc-950 border border-white/10 rounded-3xl p-8 shadow-2xl">
        <div className="flex justify-between items-center mb-8">
          <h2 className="text-2xl font-bold tracking-tight">{title}</h2>
          <button onClick={onClose} className="text-zinc-500 hover:text-white">
            ✕
          </button>
        </div>
        {children}
      </div>
    </motion.div>
  );
}
