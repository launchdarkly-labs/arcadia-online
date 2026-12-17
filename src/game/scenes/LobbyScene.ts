import Phaser from 'phaser';
import { setBridge } from '../bridge.ts';
import { Pilot } from '../crowd.ts';
import { ISO, POD_SPOTS, cellCenter, project, queueSlot } from '../iso.ts';
import { ServerPod } from '../pods.ts';
import { expectedPing, planRoute, queueLength, queueSeconds } from '../routing.ts';
import { DISPLAY, INK, PANEL, REGIONS, UI, WORLD, type Mode, type RegionId } from '../theme.ts';
import { MatchToggle, QueueCard, ServerPanel, Toast } from '../widgets.ts';

const POPULATION = 18;

export class LobbyScene extends Phaser.Scene {
  private sim?: LobbyController;

  constructor() {
    super('lobby');
  }

  create(): void {
    document.getElementById('boot')?.classList.add('hide');
    this.cameras.main.setBackgroundColor('#07061a');
    this.sim = new LobbyController(this);
    const onResize = () => this.sim?.layout();
    this.scale.on('resize', onResize);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.scale.off('resize', onResize);
      this.sim?.destroy();
      this.sim = undefined;
      setBridge(undefined);
    });
    this.cameras.main.fadeIn(260, 7, 6, 26);
  }

  update(_time: number, delta: number): void {
    this.sim?.update(delta / 1000);
  }
}

class LobbyController {
  private readonly scene: Phaser.Scene;
  private readonly pilots: Pilot[] = [];
  private readonly queue: Pilot[] = [];
  private readonly slots: Array<Pilot | null> = Array.from({ length: 8 }, () => null);
  private readonly pods = new Map<RegionId, ServerPod>();
  private readonly world: Phaser.GameObjects.Container;
  private readonly panel: ServerPanel;
  private readonly toggle: MatchToggle;
  private readonly card: QueueCard;
  private readonly toast: Toast;
  private readonly wordmark: Phaser.GameObjects.Text;
  private readonly countText: Phaser.GameObjects.Text;
  private readonly hint: Phaser.GameObjects.Text;
  private readonly vignette: Phaser.GameObjects.Image;
  private mode: Mode = 'classic';
  private selected: RegionId = 'us';
  private queueShown = 16;
  private auto = 1.2;
  private syncAcc = 0;
  private matching = false;
  private alive = true;
  private leaving = false;
  private refillHold = 0;

  constructor(scene: Phaser.Scene) {
    this.scene = scene;
    const reduced = scene.registry.get('reduced') === true;
    this.world = scene.add.container(0, 0);
    this.drawFloor();
    this.addBeams();

    // Floor decal. Containers draw children in insertion order (child depth is ignored),
    // so it is added before pods and players to stay beneath anyone walking over it.
    const word = scene.add
      .text(520, 392, 'ARCADIA ONLINE', {
        fontFamily: DISPLAY,
        fontSize: '28px',
        fontStyle: '700',
        color: '#ff2bd6',
        resolution: 2,
      })
      .setOrigin(0.5)
      .setScale(1, 0.45)
      .setAlpha(0.82);
    this.world.add(word);


    for (const spot of POD_SPOTS) {
      const pod = new ServerPod(scene, spot, (id) => this.select(id));
      this.world.add(pod.root);
      this.pods.set(spot.id, pod);
    }
    this.pods.get('us')?.setSelected(true);

    const badgeLayer = scene.add.container(0, 0);
    for (let i = 0; i < POPULATION; i += 1) {
      const pilot = new Pilot(scene, i % 6, homeFor(i), reduced);
      this.world.add(pilot.root);
      badgeLayer.add(pilot.badge);
      this.pilots.push(pilot);
    }
    this.world.add(badgeLayer);
    badgeLayer.setDepth(4000);

    const pool = scene.add.image(390, 340, 'mote').setBlendMode(Phaser.BlendModes.ADD).setTint(0x3ee0ff).setScale(4.2).setAlpha(0.18);
    this.world.add(pool);
    pool.setDepth(2);

    if (!reduced) {
      const dust = scene.add.particles(0, 0, 'mote', {
        x: { min: 40, max: WORLD.w - 40 },
        y: { min: 30, max: WORLD.h - 30 },
        lifespan: { min: 2800, max: 5200 },
        frequency: 150,
        quantity: 1,
        speedY: { min: -14, max: -4 },
        speedX: { min: -6, max: 6 },
        scale: { start: 0.22, end: 0 },
        alpha: { start: 0.65, end: 0 },
        blendMode: Phaser.BlendModes.ADD,
        tint: [0xff4ad8, 0x3ee0ff, 0xf0b429],
      });
      this.world.add(dust);
      dust.setDepth(6);
    }

    this.panel = new ServerPanel(scene, {
      onSelect: (id) => this.select(id),
      onFind: () => this.find(),
    });
    this.toggle = new MatchToggle(scene, (on) => this.applyMode(on));
    this.card = new QueueCard(scene);
    this.toast = new Toast(scene);

    this.wordmark = scene.add
      .text(0, 0, 'ARCADIA ONLINE', {
        fontFamily: DISPLAY,
        fontSize: '26px',
        fontStyle: '700',
        color: INK.text,
        resolution: 2,
      })
      .setOrigin(0, 0.5)
      .setInteractive({ useHandCursor: true });
    this.wordmark.on('pointerdown', () => this.leave());
    this.countText = scene.add
      .text(0, 0, '', {
        fontFamily: UI,
        fontSize: '16px',
        fontStyle: '600',
        color: INK.muted,
        resolution: 2,
      })
      .setOrigin(0, 0.5);
    this.hint = scene.add
      .text(0, 0, 'F match   ·   M update   ·   1–3 region   ·   click the title to leave', {
        fontFamily: UI,
        fontSize: '14px',
        fontStyle: '600',
        color: '#66708e',
        resolution: 2,
      })
      .setOrigin(0, 0.5);

    this.vignette = scene.add.image(0, 0, 'vignette').setOrigin(0).setAlpha(0.85).setDepth(4);
    this.panel.root.setDepth(10);
    this.panel.tab.setDepth(10);
    this.toggle.root.setDepth(12);
    this.card.root.setDepth(12);
    this.toast.root.setDepth(20);
    this.wordmark.setDepth(12);
    this.countText.setDepth(12);
    this.hint.setDepth(12);

    const comp = scene.add.container(0, 0).setDepth(12);
    const pill = scene.add.graphics();
    pill.fillStyle(0x1a1030, 0.85);
    pill.fillRoundedRect(0, 0, 132, 26, 13);
    pill.lineStyle(1, 0xff2bd6, 0.6);
    pill.strokeRoundedRect(0, 0, 132, 26, 13);
    const pillText = scene.add
      .text(66, 13, 'COMPETITIVE', {
        fontFamily: UI,
        fontSize: '13px',
        fontStyle: '700',
        color: '#ffc6ee',
        letterSpacing: 1,
        resolution: 2,
      })
      .setOrigin(0.5);
    comp.add([pill, pillText]);
    this.comp = comp;

    this.syncQueue();
    for (const pilot of this.queue) {
      if (pilot.slot === null) continue;
      const spot = queueSlot(pilot.slot);
      pilot.snap(spot.c, spot.r);
    }
    this.panel.setPingTarget(expectedPing(this.mode, this.selected));
    this.bindKeys();
    setBridge({
      enter: () => undefined,
      toggle: () => this.toggle.set(!this.toggle.on),
      find: () => this.find(),
      select: (id) => this.select(id),
      mode: () => this.mode,
    });
    this.layout();
  }

  private comp: Phaser.GameObjects.Container;

  update(dt: number): void {
    if (!this.alive) return;
    for (const pilot of this.pilots) pilot.update(dt);
    this.separateBadges();
    for (const pod of this.pods.values()) {
      pod.root.setDepth(pod.root.y - 4);
    }
    this.panel.update(dt);
    const target = queueLength(this.mode);
    const fill = target > 0 ? this.queue.length / target : 1;
    const goal = queueSeconds(this.mode) * Phaser.Math.Clamp(fill, 0.25, 1.25);
    this.queueShown += (goal - this.queueShown) * Math.min(1, dt * 2.4);
    this.panel.setQueue(this.queueShown, this.queue.length);
    this.panel.setPingTarget(expectedPing(this.mode, this.selected));
    this.card.render(
      this.queueShown,
      this.queue.length,
      this.panel.playerPing,
      this.panel.pingSamples,
      this.mode === 'updated',
    );
    const present = this.pilots.filter((pilot) => pilot.state !== 'enter').length;
    this.countText.setText(`${present} in lobby`);

    this.auto += dt;
    this.syncAcc += dt;
    const every = this.mode === 'classic' ? 5.4 : 2.15;
    if (this.auto >= every) {
      this.auto = 0;
      const waiting = this.queue.find((pilot) => pilot.state === 'queue');
      if (waiting) this.send(waiting, false);
    }
    this.refillHold = Math.max(0, this.refillHold - dt);
    if (this.syncAcc >= 0.5) {
      this.syncAcc = 0;
      // Refill one player at a time so the queue readout climbs back gradually.
      const short = this.queue.length < queueLength(this.mode);
      if (short && this.refillHold <= 0) {
        this.syncQueue(1);
        this.refillHold = 0.9;
      } else {
        this.syncQueue(0);
      }
    }
  }

  layout(): void {
    const w = this.scene.scale.width;
    const h = this.scene.scale.height;
    const narrow = w < 980;
    const top = narrow ? 92 : 64;
    const bottom = 46;
    this.vignette.setPosition(0, 0).setDisplaySize(w, h);
    this.wordmark.setPosition(22, narrow ? 24 : 32).setScale(narrow ? Math.min(1, (w - 40) / 320) : 1);
    this.comp.setPosition(narrow ? 22 : 250, narrow ? 48 : 19);
    this.countText.setPosition(narrow ? w - 120 : 400, narrow ? 24 : 32);
    this.toggle.root.setPosition(narrow ? 16 : w - 370, narrow ? 62 : 16);
    this.hint.setVisible(!narrow);
    this.hint.setPosition(22, h - 22);

    let panelScale = 1;
    let panelX = w - PANEL.w - 24;
    let panelY = top;
    let areaX = 12;
    let areaY = top + 6;
    let areaW = panelX - 24;
    let areaH = h - areaY - bottom;

    if (narrow) {
      panelScale = Math.min((w - 16) / PANEL.w, Math.max(160, h - top - bottom - 230) / PANEL.h);
      const panelW = PANEL.w * panelScale;
      const panelH = PANEL.h * panelScale;
      panelX = (w - panelW) / 2;
      panelY = h - bottom - panelH;
      areaX = 8;
      areaY = top + 4;
      areaW = w - 16;
      areaH = Math.max(160, panelY - areaY - 8);
    } else {
      panelScale = Math.min(1, (h - top - bottom) / PANEL.h);
      panelY = top + Math.max(0, (h - top - bottom - PANEL.h * panelScale) / 2);
    }

    this.panel.root.setScale(panelScale);
    this.panel.root.setPosition(panelX, panelY);
    this.panel.tab.setScale(narrow ? 0.9 : 1);
    this.panel.tab.setPosition(narrow ? (w - 190) / 2 : w - 230, narrow ? h - bottom - 56 : h / 2);

    const worldScale = Math.min(areaW / WORLD.w, areaH / WORLD.h);
    this.world.setScale(worldScale);
    this.world.setPosition(areaX + (areaW - WORLD.w * worldScale) / 2, areaY + (areaH - WORLD.h * worldScale) / 2);
    this.card.root.setScale(narrow ? 0.86 : 1);
    this.card.root.setPosition(this.world.x + 12, this.world.y + WORLD.h * worldScale - 96 * this.card.root.scaleY);
    this.toast.root.setPosition(
      narrow ? w / 2 : this.world.x + (WORLD.w * worldScale) / 2,
      narrow ? top + 18 : this.world.y + 12,
    );
  }

  destroy(): void {
    this.alive = false;
    for (const pilot of this.pilots) pilot.destroy();
  }

  private bindKeys(): void {
    const keyboard = this.scene.input.keyboard;
    const onKey = (event: KeyboardEvent) => {
      if (event.repeat) return;
      if (event.code === 'KeyF' || event.code === 'Enter') this.find();
      else if (event.code === 'KeyM') this.toggle.set(!this.toggle.on);
      else if (event.code === 'Digit1') this.select('us');
      else if (event.code === 'Digit2') this.select('eu');
      else if (event.code === 'Digit3') this.select('apac');
      else if (event.code === 'Escape') this.leave();
    };
    keyboard?.on('keydown', onKey);
    this.scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => keyboard?.off('keydown', onKey));
  }

  private select(id: RegionId): void {
    this.selected = id;
    this.panel.choose(id);
    for (const pod of this.pods.values()) pod.setSelected(pod.id === id);
    this.panel.setPingTarget(expectedPing(this.mode, id));
  }

  private applyMode(on: boolean): void {
    this.mode = on ? 'updated' : 'classic';
    this.panel.setMode(this.mode);
    for (const pod of this.pods.values()) pod.setAlert(on && pod.id === 'apac');
    if (!on) {
      const reroutes = this.pilots.filter((pilot) => pilot.state === 'route' && pilot.cross);
      for (const pilot of reroutes) this.send(pilot, false);
    }
    this.syncQueue();
    this.toast.show(
      this.scene,
      on ? 'Update live · shorter queue · some players routed far' : 'Update off · routes return to the selected region',
      on ? 'bad' : 'good',
    );
  }

  private find(): void {
    if (this.matching) return;
    const squad: Pilot[] = [];
    for (const pilot of [...this.queue]) {
      if (squad.length >= 4) break;
      if (pilot.state === 'queue' || pilot.state === 'wander') squad.push(pilot);
    }
    if (squad.length < 4) {
      for (const pilot of this.pilots) {
        if (squad.length >= 4) break;
        if (pilot.state === 'wander' && !squad.includes(pilot)) squad.push(pilot);
      }
    }
    if (squad.length === 0) return;
    this.matching = true;
    this.panel.setMatching(true);
    const plans = squad.map((pilot) => this.send(pilot, false));
    const crossed = plans.filter((plan) => plan.cross).length;
    const regionName = REGIONS[this.selected].name;
    const worst = Math.max(...plans.map((plan) => plan.ping));
    if (this.mode === 'updated' && crossed > 0) {
      this.toast.show(
        this.scene,
        `Fast queue · ${crossed} of ${plans.length} sent far · ${worst}ms`,
        'bad',
      );
    } else {
      // Update off: the squad goes where the visitor chose, even if that region is far away.
      this.toast.show(this.scene, `Matched on ${regionName} · ${worst}ms`, worst < 100 ? 'good' : 'info');
    }
    // A squad just left the queue: hold the refill briefly so the readout visibly drops.
    this.refillHold = 2.4;
    this.scene.time.delayedCall(900, () => {
      this.matching = false;
      if (this.alive) this.panel.setMatching(false);
    });
  }

  private send(pilot: Pilot, announce: boolean): { cross: boolean; ping: number; region: RegionId } {
    if (pilot.state === 'enter') return { cross: false, ping: pilot.ping, region: pilot.region };
    this.release(pilot);
    const plan = planRoute(this.mode, pilot.home, this.selected, Math.random());
    const spot = POD_SPOTS.find((item) => item.id === plan.region) ?? POD_SPOTS[0];
    if (!spot) return plan;
    const spread = (Math.random() - 0.5) * 0.85;
    pilot.showRoute(plan.region, plan.ping, plan.cross, spot.approachC + spread, spot.approachR + Math.random() * 0.45);
    pilot.onArrive = () => {
      this.pods.get(plan.region)?.burst();
      pilot.beginEnter(() => {
        if (this.alive) pilot.respawn();
      });
    };
    this.panel.pushPing(plan.ping);
    if (announce) {
      this.toast.show(
        this.scene,
        plan.cross ? `${REGIONS[plan.region].name} · ${plan.ping}ms` : `Matched · ${plan.ping}ms`,
        plan.cross ? 'bad' : 'good',
      );
    }
    return plan;
  }

  private enqueue(pilot: Pilot): void {
    if (pilot.state === 'route' || pilot.state === 'enter') return;
    const index = this.slots.findIndex((slot) => slot === null);
    if (index < 0) return;
    this.slots[index] = pilot;
    pilot.slot = index;
    const spot = queueSlot(index);
    pilot.onArrive = null;
    pilot.goTo(spot.c, spot.r, 'queue');
    if (!this.queue.includes(pilot)) this.queue.push(pilot);
  }

  private release(pilot: Pilot): void {
    if (pilot.slot !== null && this.slots[pilot.slot] === pilot) this.slots[pilot.slot] = null;
    pilot.slot = null;
    const index = this.queue.indexOf(pilot);
    if (index >= 0) this.queue.splice(index, 1);
  }

  private syncQueue(maxAdd = 8): void {
    const target = queueLength(this.mode);
    let guard = 0;
    while (this.queue.length > target && guard < 8) {
      const extra = [...this.queue].reverse().find((pilot) => pilot.state === 'queue' || pilot.state === 'wander');
      if (!extra) break;
      this.send(extra, false);
      guard += 1;
    }
    guard = 0;
    while (this.queue.length < target && guard < maxAdd) {
      const candidate = this.pilots.find((pilot) => pilot.state === 'wander');
      if (!candidate) break;
      this.enqueue(candidate);
      guard += 1;
    }
  }

  private separateBadges(): void {
    const active = this.pilots.filter((pilot) => pilot.showsBadge);
    for (const pilot of active) pilot.placeBadge(0, 0);
    for (let i = 0; i < active.length; i += 1) {
      for (let j = i + 1; j < active.length; j += 1) {
        const a = active[i];
        const b = active[j];
        if (!a || !b) continue;
        const dx = Math.abs(a.root.x + a.badgeShift - (b.root.x + b.badgeShift));
        const dy = Math.abs(a.root.y + a.badgeLift - (b.root.y + b.badgeLift));
        if (dx > 78 || dy > 30) continue;
        const upper = a.root.y + a.badgeLift <= b.root.y + b.badgeLift ? a : b;
        const lower = upper === a ? b : a;
        upper.placeBadge(Math.max(-78, upper.badgeLift - 32), Math.max(-40, upper.badgeShift - 18));
        lower.placeBadge(lower.badgeLift, Math.min(40, lower.badgeShift + 18));
      }
    }
  }

  private leave(): void {
    if (this.leaving) return;
    this.leaving = true;
    this.scene.cameras.main.fadeOut(220, 7, 6, 26);
    this.scene.time.delayedCall(220, () => {
      if (this.alive) this.scene.scene.start('title');
    });
  }

  private drawFloor(): void {
    const g = this.scene.add.graphics();
    for (let r = 0; r < ISO.rows; r += 1) {
      for (let c = 0; c < ISO.cols; c += 1) {
        const top = project(c, r);
        const edge = c === 0 || r === 0 || c === ISO.cols - 1 || r === ISO.rows - 1;
        const accent = (c + r) % 7 === 0;
        const alt = (c + r) % 2 === 0;
        const fill = edge ? 0x080c1c : accent ? 0x2a1038 : alt ? 0x10183a : 0x0c1430;
        const line = accent ? 0xff2bd6 : 0x3ee0ff;
        g.fillStyle(fill, 1);
        g.lineStyle(1, line, accent ? 0.55 : 0.28);
        g.beginPath();
        g.moveTo(top.x, top.y);
        g.lineTo(top.x + ISO.hw, top.y + ISO.hh);
        g.lineTo(top.x, top.y + ISO.hh * 2);
        g.lineTo(top.x - ISO.hw, top.y + ISO.hh);
        g.closePath();
        g.fillPath();
        g.strokePath();
      }
    }
    this.world.add(g);
    g.setDepth(0);
    const center = cellCenter(4.5, 4.2);
    const ring = this.scene.add.graphics();
    ring.lineStyle(2, 0xff2bd6, 0.35);
    ring.strokeEllipse(center.x, center.y, 180, 70);
    ring.lineStyle(1, 0x3ee0ff, 0.3);
    ring.strokeEllipse(center.x, center.y, 260, 100);
    this.world.add(ring);
    ring.setDepth(1);
  }

  private addBeams(): void {
    for (const spot of POD_SPOTS) {
      const at = cellCenter(spot.c, spot.r);
      const beam = this.scene.add
        .image(at.x, at.y - 10, 'beam')
        .setOrigin(0.5, 1)
        .setBlendMode(Phaser.BlendModes.ADD)
        .setTint(REGIONS[spot.id].color)
        .setAlpha(0.18)
        .setDisplaySize(90, 200);
      this.world.add(beam);
      beam.setDepth(1);
    }
  }
}

function homeFor(index: number): RegionId {
  const roll = (index * 0.37) % 1;
  if (roll < 0.6) return 'us';
  if (roll < 0.88) return 'eu';
  return 'apac';
}
