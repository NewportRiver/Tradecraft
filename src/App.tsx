import React, { useEffect, useRef, useState } from 'react';
import { io, Socket } from 'socket.io-client';
import { GameEngine } from './game/engine';
import { auth, signIn, db } from './firebase';
import { onAuthStateChanged } from 'firebase/auth';
import { doc, getDoc, setDoc } from 'firebase/firestore';
import { TrendingUp, Shield, Home, Briefcase, Terminal, Settings, Hammer } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';

function Joystick({ onMove }: { onMove: (v: { x: number, y: number }) => void }) {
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
  const [user, setUser] = useState<any>(null);
  const [gameData, setGameData] = useState<any>(null);
  const [selectedSlot, setSelectedSlot] = useState(0);
  const [showTrade, setShowTrade] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [showDefense, setShowDefense] = useState(false);
  const [showBase, setShowBase] = useState(false);
  const [showAssets, setShowAssets] = useState(false);
  const [showConsole, setShowConsole] = useState(false);
  const [terminalOutput, setTerminalOutput] = useState<string[]>(["System initialized..."]);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (u) => {
      if (u) {
        const userDoc = await getDoc(doc(db, 'users', u.uid));
        if (!userDoc.exists()) {
          const newUser = {
            uid: u.uid,
            displayName: u.displayName || 'Player',
            currency: 1000,
            inventory: [],
            basePosition: { x: 0, y: 0, z: 0 }
          };
          await setDoc(doc(db, 'users', u.uid), newUser);
          setUser(newUser);
        } else {
          setUser(userDoc.data());
        }
      } else {
        setUser(null);
      }
    });
    return () => unsubscribe();
  }, []);

  useEffect(() => {
    if (user && containerRef.current && !engineRef.current) {
      setTerminalOutput(prev => [...prev, "Initializing engine..."]);
      socketRef.current = io();
      
      engineRef.current = new GameEngine(containerRef.current, (pos: any, rot: any) => {
        socketRef.current?.emit('move', { position: pos, rotation: rot });
      });

      engineRef.current.generateWorld();
      setTerminalOutput(prev => [...prev, "World generated."]);

      socketRef.current.emit('join', { name: user.displayName });
      setTerminalOutput(prev => [...prev, "Connecting to server..."]);

      socketRef.current.on('init', (data) => {
        setGameData(data);
        setTerminalOutput(prev => [...prev, "Connection established."]);
      });

      socketRef.current.on('playerJoined', (player) => {
        setTerminalOutput(prev => [...prev, `Player ${player.name} joined.`]);
      });

      socketRef.current.on('playerMoved', (data) => {
        engineRef.current?.updateOtherPlayer(data.id, data);
      });

      socketRef.current.on('playerLeft', (id) => {
        engineRef.current?.removeOtherPlayer(id);
      });
    }
  }, [user]);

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

  return (
    <div className="h-screen w-screen overflow-hidden bg-black text-white relative touch-none">
      <div ref={containerRef} className="absolute inset-0 z-0" />

      {/* HUD */}
      <div className="absolute top-4 left-4 flex flex-col gap-3 pointer-events-none z-10">
        <div className="bg-black/60 backdrop-blur-md border border-white/10 p-3 rounded-2xl pointer-events-auto">
          <div className="text-[10px] text-zinc-400 uppercase tracking-widest mb-0.5">Balance</div>
          <div className="text-xl font-mono font-bold text-emerald-400">${user.currency.toLocaleString()}</div>
        </div>
        
        <div className="bg-black/60 backdrop-blur-md border border-white/10 p-3 rounded-2xl flex items-center gap-3 pointer-events-auto">
          <div className="flex flex-col">
            <div className="text-[10px] text-zinc-400 uppercase tracking-widest mb-0.5">Status</div>
            <div className="flex items-center gap-2">
              <div className="w-1.5 h-1.5 bg-emerald-500 rounded-full animate-pulse" />
              <span className="text-xs font-medium">Safe Zone</span>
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
            setTerminalOutput(prev => [...prev, "Mobile: Base block deployed."]);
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
            {i === 0 && <Hammer size={16} className={i === selectedSlot ? "text-white" : "text-white/40"} />}
            {i === 1 && <Shield size={16} className={i === selectedSlot ? "text-white" : "text-white/40"} />}
            {i === 2 && <TrendingUp size={16} className={i === selectedSlot ? "text-white" : "text-white/40"} />}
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
                <span className="text-[10px] uppercase tracking-widest font-bold">System Log</span>
              </div>
              <div className="text-[10px] text-zinc-500 font-mono">v1.0.4-alpha</div>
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
                  setTerminalOutput(prev => [...prev, cmd]);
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
              <div>
                <label className="text-[10px] uppercase tracking-widest text-zinc-500 font-bold mb-2 block">Alpaca API Credentials</label>
                <div className="space-y-3">
                  <input 
                    type="text" 
                    placeholder="API Key ID"
                    className="w-full bg-zinc-900 border border-white/5 rounded-xl px-4 py-3 text-sm focus:outline-none focus:border-white/20"
                  />
                  <input 
                    type="password" 
                    placeholder="Secret Key"
                    className="w-full bg-zinc-900 border border-white/5 rounded-xl px-4 py-3 text-sm focus:outline-none focus:border-white/20"
                  />
                </div>
              </div>
              <div className="p-4 bg-emerald-500/10 border border-emerald-500/20 rounded-xl">
                <p className="text-xs text-emerald-400 leading-relaxed">
                  Connecting your Alpaca account enables real-time stock trading within the persistent world. Ensure you are in a Safe Zone before trading.
                </p>
              </div>
              <button className="w-full py-4 bg-white text-black font-bold rounded-xl hover:bg-zinc-200 transition-colors">
                Save Configuration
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
                  <div className="text-xs text-emerald-400">Active</div>
                </div>
                <div className="w-full bg-zinc-800 h-1.5 rounded-full overflow-hidden">
                  <div className="bg-emerald-500 h-full w-[85%]" />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <button className="py-3 bg-zinc-800 text-white font-bold rounded-xl border border-white/5">Repair</button>
                <button className="py-3 bg-zinc-800 text-white font-bold rounded-xl border border-white/5">Upgrade</button>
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
              <button className="w-full py-4 bg-zinc-800 text-white font-bold rounded-xl border border-white/5">
                Structural Scan
              </button>
            </div>
          </Modal>
        )}
        {showAssets && (
          <Modal title="Asset Inventory" onClose={() => setShowAssets(false)}>
            <div className="space-y-3">
              {user.inventory.length === 0 ? (
                <div className="text-center py-8 text-zinc-500 italic text-sm">
                  No assets currently held in storage.
                </div>
              ) : (
                user.inventory.map((item: any, i: number) => (
                  <div key={i} className="p-4 bg-zinc-900 rounded-xl border border-white/5 flex justify-between">
                    <span>{item.name}</span>
                    <span className="font-mono text-emerald-400">{item.amount}</span>
                  </div>
                ))
              )}
            </div>
          </Modal>
        )}
        {showTrade && (
          <Modal title="Global Exchange" onClose={() => setShowTrade(false)}>
            <div className="space-y-4">
              <div className="p-4 bg-zinc-900 rounded-xl border border-white/5 flex justify-between items-center">
                <div>
                  <div className="font-bold">AAPL</div>
                  <div className="text-xs text-zinc-500">Apple Inc.</div>
                </div>
                <div className="text-right">
                  <div className="text-emerald-400 font-mono">$182.41</div>
                  <div className="text-[10px] text-emerald-500">+1.2%</div>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <button className="py-3 bg-emerald-500 text-black font-bold rounded-xl">Buy</button>
                <button className="py-3 bg-zinc-800 text-white font-bold rounded-xl">Sell</button>
              </div>
            </div>
          </Modal>
        )}
      </AnimatePresence>
    </div>
  );
}

function MenuButton({ icon, label, onClick }: { icon: any, label: string, onClick?: any }) {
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

function Modal({ title, children, onClose }: { title: string, children: any, onClose: any }) {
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
          <button onClick={onClose} className="text-zinc-500 hover:text-white">✕</button>
        </div>
        {children}
      </div>
    </motion.div>
  );
}
