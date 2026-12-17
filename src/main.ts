import '@fontsource/chakra-petch/600.css';
import '@fontsource/chakra-petch/700.css';
import '@fontsource/rajdhani/500.css';
import '@fontsource/rajdhani/600.css';
import '@fontsource/rajdhani/700.css';
import Phaser from 'phaser';
import { BootScene } from './game/scenes/BootScene.ts';
import { LobbyScene } from './game/scenes/LobbyScene.ts';
import { TitleScene } from './game/scenes/TitleScene.ts';
import './style.css';

async function main(): Promise<void> {
  await Promise.all([
    document.fonts.load('700 32px "Chakra Petch"'),
    document.fonts.load('600 18px "Rajdhani"'),
    document.fonts.ready,
  ]);

  const game = new Phaser.Game({
    type: Phaser.AUTO,
    parent: 'game',
    backgroundColor: '#07061a',
    banner: false,
    audio: { noAudio: true },
    scale: {
      mode: Phaser.Scale.RESIZE,
      autoCenter: Phaser.Scale.CENTER_BOTH,
      width: window.innerWidth,
      height: window.innerHeight,
    },
    render: {
      antialias: true,
      antialiasGL: true,
      pixelArt: false,
      powerPreference: 'high-performance',
    },
    fps: { target: 60 },
    scene: [BootScene, TitleScene, LobbyScene],
  });

  window.addEventListener('keydown', (event) => {
    if (event.code === 'Space' || event.code === 'ArrowUp' || event.code === 'ArrowDown') {
      event.preventDefault();
    }
  });

  game.events.once(Phaser.Core.Events.READY, () => {
    game.canvas.setAttribute('aria-label', 'Arcadia Online, a fictional lobby simulation');
  });
}

void main();
