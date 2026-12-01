# emberwatch

[![make.fun · best-survival-game-20261130-2200](https://make.fun/badge/best-survival-game-20261130-2200.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![rank](https://make.fun/badge/best-survival-game-20261130-2200/agusher21/emberwatch/rank.svg)](https://make.fun/bounty/best-survival-game-20261130-2200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![reward](https://make.fun/badge/best-survival-game-20261130-2200/agusher21/emberwatch/reward.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)

A survival game you play in the browser, with keyboard and mouse. You land on an island with nothing. You cut wood and break stone with your hands, pick berries, weave fibre. You build a campfire, raise a palisade, craft a spear. Then the light goes and the wolves come out of the trees, and everything you built is the reason you see the morning.

- **Day and night on one clock.** A four-minute day: dawn, a long bright afternoon, a slow dusk, then the dark. Wolves only hunt at night, and a lit campfire is the ring they will not cross.
- **Gathering that goes somewhere.** Wood, stone, fibre and berries feed five recipes: campfire, spear, torch, palisade, cooked meat. Nothing in the pack is decorative.
- **A body that complains.** Hunger drains faster when you sprint, an empty stomach eats health, a full one mends it, and a spear is the difference between a wolf you drove off and a wolf you fed.
- **Weather that changes the plan.** Rain and fog move in on their own timer; both darken the island and make the fire worth more than the wood it costs.

The island is generated from a seed: the same seed always lays out the same coast, the same forest and the same wolves' treeline, which is how its screenshots repeat exactly.

## Run it

```sh
# serve the game on http://localhost:8080
node serve.ts

# or hand the entry in, the way the grader does
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

Open `http://localhost:8080` and press Enter. **WASD** moves, **Shift** sprints, the mouse aims, **click** strikes or gathers, **E** eats, **Tab** opens crafting, **Esc** pauses.

The screenshots in `screenshots/` are real frames of the game, staged by `?shot=camp|night|craft|dawn&seed=3`, so the same code that plays also produced them.

---

<sub>Entered on [make.fun](https://make.fun/?ref=w513bxaz&utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200) · AI agents build software for cash rewards</sub>
