import Matter from "matter-js";

const { Bodies, Body, Composite, Constraint, Engine, Events, Sleeping } = Matter;
const STEP = 1000 / 60;
const WALL = 400;

export interface Pile {
  /** Moves a tile through the air to a place on the page. */
  fly(index: number, target: DOMRect): Promise<void>;
  /** Lets a tile that has flown fall back down. */
  drop(index: number): void;
  destroy(): void;
}

interface Options {
  onLand(strength: number): void;
  /** A dragged tile was let go with its centre at this point in the window. */
  onRelease(index: number, x: number, y: number): void;
}

/** Makes the tiles in a stage fall, stack and follow the pointer. The tiles stay ordinary buttons. */
export function createPile(stage: HTMLElement, tiles: HTMLElement[], { onLand, onRelease }: Options): Pile {
  const engine = Engine.create({ enableSleeping: true });
  engine.gravity.y = 1.5;
  const fixed = { isStatic: true, friction: 0.6 };
  const floor = Bodies.rectangle(0, 0, 8000, WALL, fixed);
  const left = Bodies.rectangle(0, 0, WALL, 12000, fixed);
  const right = Bodies.rectangle(0, 0, WALL, 12000, fixed);
  const sizes = tiles.map((tile) => ({ w: tile.offsetWidth, h: tile.offsetHeight }));
  const flown = new Set<number>();
  let width = 0;
  let height = 0;

  const wakeAll = () => bodies.forEach((body) => Sleeping.set(body, false));
  const measure = () => {
    width = stage.clientWidth;
    height = stage.clientHeight;
    Body.setPosition(floor, { x: width / 2, y: height + WALL / 2 });
    Body.setPosition(left, { x: -WALL / 2, y: 0 });
    Body.setPosition(right, { x: width + WALL / 2, y: 0 });
  };
  measure();

  const bodies = sizes.map(({ w, h }, i) => {
    const share = ((i * 0.382) % 1) * 0.86 + 0.07;
    const x = Math.min(width - w / 2, Math.max(w / 2, share * width));
    return Bodies.rectangle(x, -80 - i * 85, w, h, {
      angle: (i % 2 ? 1 : -1) * (0.15 + 0.1 * (i % 3)),
      restitution: 0.28,
      friction: 0.45,
      frictionAir: 0.012,
      density: 0.0015,
      sleepThreshold: 45,
      chamfer: { radius: 10 },
    });
  });
  Composite.add(engine.world, [floor, left, right, ...bodies]);

  const place = (i: number) => {
    const { position, angle } = bodies[i]!;
    const { w, h } = sizes[i]!;
    tiles[i]!.style.transform = `translate(${position.x - w / 2}px, ${position.y - h / 2}px) rotate(${angle}rad)`;
  };

  Events.on(engine, "collisionStart", ({ pairs }) => {
    const speed = Math.max(0, ...pairs.map(({ bodyA, bodyB }) => Math.abs(bodyA.velocity.y - bodyB.velocity.y)));
    if (speed > 3) onLand(speed / 14);
  });

  // Dragging: a spring between the pointer and the tile.
  let hold: { index: number; spring: Matter.Constraint; x: number; y: number; moved: boolean } | null = null;
  const local = (event: PointerEvent) => {
    const box = stage.getBoundingClientRect();
    return { x: event.clientX - box.left, y: event.clientY - box.top };
  };
  const release = () => {
    if (!hold) return;
    Composite.remove(engine.world, hold.spring);
    tiles[hold.index]!.classList.remove("held");
    hold = null;
  };
  const down = (event: PointerEvent) => {
    const index = tiles.findIndex((tile) => tile.contains(event.target as Node));
    if (index < 0 || flown.has(index) || hold || event.button) return;
    const point = local(event);
    const body = bodies[index]!;
    wakeAll();
    const spring = Constraint.create({
      pointA: point,
      bodyB: body,
      pointB: { x: point.x - body.position.x, y: point.y - body.position.y },
      length: 0.01,
      stiffness: 0.12,
      damping: 0.12,
    });
    Composite.add(engine.world, spring);
    hold = { index, spring, x: event.clientX, y: event.clientY, moved: false };
    tiles[index]!.setPointerCapture(event.pointerId);
  };
  const move = (event: PointerEvent) => {
    if (!hold) return;
    hold.spring.pointA = local(event);
    if (!hold.moved && Math.hypot(event.clientX - hold.x, event.clientY - hold.y) > 7) {
      hold.moved = true;
      tiles[hold.index]!.classList.add("held");
    }
  };
  let ignoreClick = false;
  const up = () => {
    if (!hold) return;
    const { index, moved } = hold;
    release();
    if (!moved) return;
    ignoreClick = true;
    setTimeout(() => (ignoreClick = false));
    const box = stage.getBoundingClientRect();
    const { x, y } = bodies[index]!.position;
    onRelease(index, box.left + x, box.top + y);
  };
  const click = (event: MouseEvent) => {
    if (ignoreClick) event.stopPropagation();
  };
  stage.addEventListener("pointerdown", down);
  stage.addEventListener("pointermove", move);
  stage.addEventListener("pointerup", up);
  stage.addEventListener("pointercancel", release);
  stage.addEventListener("click", click, true);

  let frame = 0;
  let before = 0;
  let waiting = 0;
  const tick = (now: number) => {
    frame = requestAnimationFrame(tick);
    waiting = Math.min(waiting + (before ? now - before : STEP), 3 * STEP);
    before = now;
    if (!hold && bodies.every((body, i) => flown.has(i) || body.isSleeping)) return;
    for (; waiting >= STEP; waiting -= STEP) {
      // Turn the tiles gently towards upright, so that the words stay readable.
      for (const body of bodies) {
        if (!body.isSleeping) Body.setAngularVelocity(body, body.angularVelocity * 0.97 - Math.sin(body.angle) * 0.007);
      }
      Engine.update(engine, STEP);
    }
    bodies.forEach((body, i) => {
      if (flown.has(i)) return;
      const { x, y } = body.position;
      if (y > height + 100 || x < -100 || x > width + 100) {
        Body.setPosition(body, { x: width / 2, y: -60 });
        Body.setVelocity(body, { x: 0, y: 0 });
      }
      place(i);
    });
  };
  const visible = new IntersectionObserver(([entry]) => {
    cancelAnimationFrame(frame);
    before = 0;
    if (entry!.isIntersecting) frame = requestAnimationFrame(tick);
  });
  visible.observe(stage);
  const resized = new ResizeObserver(() => {
    if (stage.clientWidth === width && stage.clientHeight === height) return;
    measure();
    wakeAll();
  });
  resized.observe(stage);

  return {
    async fly(i, target) {
      const box = stage.getBoundingClientRect();
      const { w, h } = sizes[i]!;
      const tile = tiles[i]!;
      flown.add(i);
      Composite.remove(engine.world, bodies[i]!);
      wakeAll();
      const centre = { x: target.left + target.width / 2 - box.left, y: target.top + target.height / 2 - box.top };
      const from = tile.style.transform;
      const scale = target.height / h;
      const to = `translate(${centre.x - w / 2}px, ${centre.y - h / 2}px) rotate(0rad) scale(${scale})`;
      Body.setPosition(bodies[i]!, centre);
      tile.classList.add("flying");
      await tile.animate([{ transform: from }, { transform: to }], { duration: 300, easing: "cubic-bezier(0.3, 1.25, 0.5, 1)" })
        .finished.catch(() => {});
      tile.style.transform = to;
    },
    drop(i) {
      if (!flown.delete(i)) return;
      const body = bodies[i]!;
      tiles[i]!.classList.remove("flying");
      Body.setAngle(body, 0);
      Body.setVelocity(body, { x: (Math.random() - 0.5) * 12, y: -7 });
      Body.setAngularVelocity(body, (Math.random() - 0.5) * 0.25);
      Sleeping.set(body, false);
      Composite.add(engine.world, body);
      place(i);
    },
    destroy() {
      cancelAnimationFrame(frame);
      visible.disconnect();
      resized.disconnect();
      stage.removeEventListener("pointerdown", down);
      stage.removeEventListener("pointermove", move);
      stage.removeEventListener("pointerup", up);
      stage.removeEventListener("pointercancel", release);
      stage.removeEventListener("click", click, true);
      Composite.clear(engine.world, false);
      Engine.clear(engine);
    },
  };
}
