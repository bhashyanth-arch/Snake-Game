import { useState, useEffect, useRef, useCallback } from 'react';
import { Play, Pause, SkipForward, SkipBack, Volume2, VolumeX, Terminal, RefreshCw } from 'lucide-react';
import { motion } from 'motion/react';

const TRACKS = [
  {
    id: 'TRK-01',
    name: 'SYS.NEURAL_NET_V1',
    src: 'https://upload.wikimedia.org/wikipedia/commons/4/4b/Cyberpunk_Music.ogg',
  },
  {
    id: 'TRK-02',
    name: 'CORRUPT_SECTOR_0x9',
    src: 'https://upload.wikimedia.org/wikipedia/commons/0/07/Glitch_music_example.ogg',
  },
  {
    id: 'TRK-03',
    name: 'DATABANK_ECHOES',
    src: 'https://upload.wikimedia.org/wikipedia/commons/c/c8/Example.ogg',
  }
];

const GRID_SIZE = 20;
const TILE_SIZE = 20;
const GAME_SPEED = 90;

type Point = { x: number; y: number };

export default function App() {
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTrack, setCurrentTrack] = useState(0);
  const [isMuted, setIsMuted] = useState(false);
  
  const [score, setScore] = useState(0);
  const [highScore, setHighScore] = useState(0);
  const [gameState, setGameState] = useState<'IDLE' | 'PLAYING' | 'GAMEOVER'>('IDLE');
  
  const audioRef = useRef<HTMLAudioElement | null>(null);
  
  const snakeRef = useRef<Point[]>([{ x: 10, y: 10 }]);
  const foodRef = useRef<Point>({ x: 5, y: 5 });
  const dirRef = useRef<Point>({ x: 1, y: 0 });
  const nextDirRef = useRef<Point>({ x: 1, y: 0 });
  const lastUpdateRef = useRef<number>(0);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const requestRef = useRef<number>();

  useEffect(() => {
    audioRef.current = new Audio(TRACKS[currentTrack].src);
    audioRef.current.loop = true;
    
    if (isPlaying) {
      audioRef.current.play().catch(console.error);
    }
    
    return () => {
      audioRef.current?.pause();
      audioRef.current = null;
    };
  }, [currentTrack]);

  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.muted = isMuted;
    }
  }, [isMuted]);

  const togglePlay = () => {
    if (!audioRef.current) return;
    if (isPlaying) {
      audioRef.current.pause();
    } else {
      audioRef.current.play().catch(console.error);
    }
    setIsPlaying(!isPlaying);
  };

  const skipTrack = (direction: 1 | -1) => {
    let next = currentTrack + direction;
    if (next >= TRACKS.length) next = 0;
    if (next < 0) next = TRACKS.length - 1;
    setCurrentTrack(next);
    if (audioRef.current) audioRef.current.pause();
  };

  const spawnFood = (snake: Point[]) => {
    let newFood: Point;
    while (true) {
      newFood = {
        x: Math.floor(Math.random() * GRID_SIZE),
        y: Math.floor(Math.random() * GRID_SIZE)
      };
      if (!snake.some(segment => segment.x === newFood.x && segment.y === newFood.y)) {
        break;
      }
    }
    foodRef.current = newFood;
  };

  const startGame = () => {
    snakeRef.current = [{ x: 10, y: 10 }];
    dirRef.current = { x: 1, y: 0 };
    nextDirRef.current = { x: 1, y: 0 };
    setScore(0);
    spawnFood(snakeRef.current);
    setGameState('PLAYING');
    lastUpdateRef.current = performance.now();
    requestRef.current = requestAnimationFrame(gameLoop);
  };

  const checkCollision = (head: Point) => {
    if (head.x < 0 || head.x >= GRID_SIZE || head.y < 0 || head.y >= GRID_SIZE) return true;
    for (let i = 1; i < snakeRef.current.length; i++) {
        if (head.x === snakeRef.current[i].x && head.y === snakeRef.current[i].y) return true;
    }
    return false;
  };

  const draw = (ctx: CanvasRenderingContext2D) => {
    ctx.clearRect(0, 0, GRID_SIZE * TILE_SIZE, GRID_SIZE * TILE_SIZE);
    
    ctx.strokeStyle = 'rgba(0, 255, 255, 0.1)';
    for (let i = 0; i <= GRID_SIZE; i++) {
      ctx.beginPath();
      ctx.moveTo(i * TILE_SIZE, 0);
      ctx.lineTo(i * TILE_SIZE, GRID_SIZE * TILE_SIZE);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, i * TILE_SIZE);
      ctx.lineTo(GRID_SIZE * TILE_SIZE, i * TILE_SIZE);
      ctx.stroke();
    }

    const snake = snakeRef.current;
    snake.forEach((segment, i) => {
      ctx.fillStyle = i === 0 ? '#00FFFF' : '#FF00FF';
      if (i === 0) {
        ctx.shadowBlur = 10;
        ctx.shadowColor = '#00FFFF';
      } else {
        ctx.shadowBlur = 0;
      }
      ctx.fillRect(segment.x * TILE_SIZE + 1, segment.y * TILE_SIZE + 1, TILE_SIZE - 2, TILE_SIZE - 2);
    });

    ctx.fillStyle = '#FF00FF';
    ctx.shadowBlur = 15;
    ctx.shadowColor = '#FF00FF';
    ctx.beginPath();
    ctx.arc(
      foodRef.current.x * TILE_SIZE + TILE_SIZE / 2,
      foodRef.current.y * TILE_SIZE + TILE_SIZE / 2,
      TILE_SIZE / 2 - 2,
      0,
      Math.PI * 2
    );
    ctx.fill();
    ctx.shadowBlur = 0;
  };

  const update = () => {
    dirRef.current = { ...nextDirRef.current };
    const head = { ...snakeRef.current[0] };
    
    head.x += dirRef.current.x;
    head.y += dirRef.current.y;

    if (checkCollision(head)) {
      setGameState('GAMEOVER');
      setHighScore(prev => Math.max(prev, score));
      return;
    }

    snakeRef.current.unshift(head);

    if (head.x === foodRef.current.x && head.y === foodRef.current.y) {
      setScore(s => s + 10);
      spawnFood(snakeRef.current);
    } else {
      snakeRef.current.pop();
    }
  };

  const gameLoop = useCallback((time: number) => {
    if (gameState !== 'PLAYING') return;

    if (time - lastUpdateRef.current >= GAME_SPEED) {
      update();
      lastUpdateRef.current = time;
    }

    if (canvasRef.current) {
      const ctx = canvasRef.current.getContext('2d');
      if (ctx) draw(ctx);
    }

    if (gameState === 'PLAYING') {
      requestRef.current = requestAnimationFrame(gameLoop);
    }
  }, [gameState, score]);

  useEffect(() => {
    if (gameState === 'PLAYING') {
      requestRef.current = requestAnimationFrame(gameLoop);
    }
    return () => {
      if (requestRef.current) cancelAnimationFrame(requestRef.current);
    };
  }, [gameState, gameLoop]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key)) {
        e.preventDefault();
      }
      
      const dir = dirRef.current;
      switch (e.key) {
        case 'ArrowUp':
        case 'w':
          if (dir.y === 0) nextDirRef.current = { x: 0, y: -1 };
          break;
        case 'ArrowDown':
        case 's':
          if (dir.y === 0) nextDirRef.current = { x: 0, y: 1 };
          break;
        case 'ArrowLeft':
        case 'a':
          if (dir.x === 0) nextDirRef.current = { x: -1, y: 0 };
          break;
        case 'ArrowRight':
        case 'd':
          if (dir.x === 0) nextDirRef.current = { x: 1, y: 0 };
          break;
        case ' ':
          if (gameState !== 'PLAYING') startGame();
          break;
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [gameState]);

  useEffect(() => {
    if (canvasRef.current && gameState === 'IDLE') {
        const ctx = canvasRef.current.getContext('2d');
        if (ctx) draw(ctx);
    }
  }, [gameState]);


  return (
    <div id="os-root" className="min-h-screen flex flex-col p-4 md:p-8 relative screen-crackle bg-[#030303] text-[#00FFFF]">
      <div id="os-noise" className="static-noise"></div>
      <div id="os-scanlines" className="scanlines"></div>
      
      <header id="os-header" className="flex justify-between items-end border-b-[3px] border-[#00FFFF] pb-4 mb-8 relative z-10 w-full max-w-6xl mx-auto screen-tear">
        <div id="header-title-container" className="flex items-center gap-4">
          <Terminal id="header-icon" className="text-[#FF00FF]" size={42} />
          <h1 id="header-title" className="text-4xl md:text-6xl font-display uppercase tracking-[0.2em] text-[#fff] glitch-text" data-text="NODE://SNAKE_AUDIO">
            NODE://SNAKE_AUDIO
          </h1>
        </div>
        <div id="header-status-container" className="hidden md:block text-right">
          <p id="header-status-label" className="text-sm text-[#00FFFF] opacity-70 uppercase tracking-[0.1em]">SYS.STATUS</p>
          <p id="header-status-value" className="text-[#FF00FF] text-xl font-bold animate-pulse font-display tracking-widest">ACTIVE_</p>
        </div>
      </header>

      <main id="os-main" className="flex-1 flex flex-col lg:flex-row gap-8 w-full max-w-6xl mx-auto z-10 relative">
        
        <motion.section 
          id="game-section"
          className="flex-1 flex flex-col items-center justify-center p-4 border border-[#FF00FF] bg-[#000] shadow-[0_0_20px_#FF00FF] relative overflow-hidden"
          initial={{ opacity: 0, x: -30 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 0.6 }}
        >
          <div className="absolute inset-0 opacity-[0.03] pointer-events-none" style={{ backgroundImage: 'repeating-linear-gradient(45deg, #FF00FF, transparent 1px, transparent 10px)' }}></div>
            
          <div id="score-board" className="w-full max-w-[500px] flex justify-between items-end mb-4 px-2 font-display bg-black border border-[#00FFFF] p-2 relative z-10">
             <div id="current-score-display" className="text-2xl text-[#00FFFF]">DATA: {score.toString().padStart(4, '0')}</div>
             <div id="high-score-display" className="text-lg text-[#FF00FF]">PEAK: {highScore.toString().padStart(4, '0')}</div>
          </div>

          <div id="canvas-wrapper" className="relative p-2 bg-black border-[2px] border-[#00FFFF] shadow-[0_0_15px_#00FFFF] z-10">
            <canvas
              id="snake-canvas"
              ref={canvasRef}
              width={GRID_SIZE * TILE_SIZE}
              height={GRID_SIZE * TILE_SIZE}
              className="bg-black block"
              style={{ width: '100%', maxWidth: '500px', height: 'auto', aspectRatio: '1/1' }}
            />
            
            {gameState !== 'PLAYING' && (
              <div id="game-overlay" className="absolute inset-0 bg-[#000]/80 flex flex-col items-center justify-center text-center p-6 backdrop-blur-[2px] z-20">
                <h2 id="overlay-status" className="text-4xl font-display text-[#FF00FF] mb-6 tracking-widest glitch-text" data-text={gameState === 'GAMEOVER' ? 'FATAL ERROR' : 'SYS_READY'}>
                  {gameState === 'GAMEOVER' ? 'FATAL ERROR' : 'SYS_READY'}
                </h2>
                <button
                  id="action-button"
                  onClick={startGame}
                  className="px-8 py-3 border-2 border-[#00FFFF] text-[#00FFFF] hover:bg-[#00FFFF] hover:text-black transition-colors uppercase font-bold flex items-center gap-3 group tracking-widest font-mono cursor-pointer"
                >
                  <RefreshCw id="action-icon" size={18} className="group-hover:animate-spin" />
                  {gameState === 'GAMEOVER' ? 'REBOOT NODE' : 'EXECUTE SEQUENCE'}
                </button>
                <p id="overlay-instruction" className="mt-6 text-sm text-[#00FFFF] opacity-60 tracking-[0.2em] animate-pulse">[PRESS SPACE TO INITIALIZE]</p>
              </div>
            )}
          </div>
          
          <div id="controls-hint" className="mt-6 text-sm font-display tracking-widest text-[#FF00FF] uppercase border border-[#FF00FF] px-4 py-2 bg-black z-10">
             SYS.INPUT: [W/A/S/D] OR [ARROWS]
          </div>
        </motion.section>

        <motion.aside 
          id="audio-sidebar"
          className="w-full lg:w-96 flex flex-col gap-6 p-6 border border-[#00FFFF] bg-black shadow-[0_0_20px_#00FFFF] relative overflow-y-auto"
          initial={{ opacity: 0, x: 30 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 0.6, delay: 0.1 }}
        >
          <div className="absolute inset-0 bg-gradient-to-b from-[#FF00FF]/5 to-transparent pointer-events-none"></div>
            
          <h3 id="audio-module-title" className="text-3xl font-display text-[#00FFFF] uppercase mb-4 flex justify-between items-center border-b-2 border-[#FF00FF] pb-2 relative z-10">
            <span>AUDIO_NODE</span>
            <Volume2 size={20} className={isMuted ? 'text-[#FF00FF] opacity-50' : 'text-[#00FFFF]'} />
          </h3>

          <div id="now-playing-container" className="bg-[#030303] border border-[#ff00ff] p-4 text-[#00FFFF] relative group z-10">
              <div id="now-playing-label" className="text-xs opacity-70 mb-2 uppercase tracking-wide">ACTIVE_STREAM</div>
              <div id="now-playing-track-name" className="text-xl font-bold font-display tracking-widest truncate">{TRACKS[currentTrack].name}</div>
              
              <div className="absolute right-4 top-4 pointer-events-none opacity-50 flex gap-1 items-end h-6">
                  {[1,2,3,4,5,6].map(i => (
                    <div key={i} className="w-[3px] bg-[#00FFFF]" style={{
                      height: isPlaying ? `${Math.random() * 100}%` : '10%',
                      transition: 'height 0.15s ease'
                    }}></div>
                  ))}
              </div>
          </div>

          <div id="playback-controls" className="flex items-center justify-center gap-6 my-4 z-10">
            <button id="btn-skip-back" onClick={() => skipTrack(-1)} className="p-2 text-[#00FFFF] hover:text-[#FF00FF] transition-colors cursor-pointer">
              <SkipBack id="icon-skip-back" size={28} />
            </button>
            
            <button 
              id="btn-play-pause"
              onClick={togglePlay}
              className="w-16 h-16 rounded-none border-[2px] border-[#FF00FF] flex items-center justify-center text-[#FF00FF] hover:bg-[#FF00FF] hover:text-black transition-all cursor-pointer relative"
            >
              {isPlaying ? <Pause id="icon-pause" size={28} /> : <Play id="icon-play" size={28} className="translate-x-[2px]" />}
            </button>
            
            <button id="btn-skip-forward" onClick={() => skipTrack(1)} className="p-2 text-[#00FFFF] hover:text-[#FF00FF] transition-colors cursor-pointer">
              <SkipForward id="icon-skip-forward" size={28} />
            </button>
          </div>

          <div id="tracklist-container" className="space-y-3 z-10">
            <div id="tracklist-label" className="text-xs text-[#00FFFF] opacity-70 uppercase tracking-widest mb-3">MEMORY_BUFFER</div>
            {TRACKS.map((track, idx) => (
              <button
                key={track.id}
                id={`track-btn-${idx}`}
                onClick={() => {
                    setCurrentTrack(idx);
                    setIsPlaying(true);
                }}
                className={`block w-full text-left p-3 font-mono border transition-all cursor-pointer ${
                  idx === currentTrack
                    ? 'border-[#00FFFF] bg-[#00FFFF]/10 text-[#00FFFF]'
                    : 'border-[#333] text-[#aaa] hover:border-[#FF00FF] hover:text-[#FF00FF]'
                }`}
              >
                <div id={`track-name-${idx}`} className="text-lg font-display tracking-widest mb-1">{track.name}</div>
                <div id={`track-id-${idx}`} className="text-xs opacity-60">ID: {track.id} // SECURE</div>
              </button>
            ))}
          </div>

          <div id="audio-settings" className="mt-auto flex items-center justify-between border-t border-[#00FFFF] pt-4 z-10">
             <button 
                id="btn-mute-toggle"
                onClick={() => setIsMuted(!isMuted)} 
                className={`text-xs uppercase flex items-center gap-2 hover:text-white transition-colors cursor-pointer ${isMuted ? 'text-[#FF00FF]' : 'text-[#00FFFF]'}`}
             >
               {isMuted ? <VolumeX id="icon-volume-x" size={16} /> : <Volume2 id="icon-volume-2" size={16} />}
               <span id="mute-label">{isMuted ? 'OVERRIDE: MUTED' : 'OVERRIDE: NULL'}</span>
             </button>
          </div>
        </motion.aside>
      </main>
      
      <footer id="os-footer" className="mt-8 pb-4 text-center text-xs text-[#FF00FF] uppercase tracking-[0.3em] font-display z-10 w-full max-w-6xl mx-auto border-t border-[#333] pt-6">
        &copy; 2026 CYBER_CORE_SYSTEMS // UNAUTHORIZED SECTOR
      </footer>
    </div>
  );
}

