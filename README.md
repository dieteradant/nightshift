# Nightshift

**[Play Nightshift in your browser](https://dieteradant.github.io/nightshift/)**

Nightshift is an open-world driving game set in New York City. Start a courier shift in Times Square, jump the hills in Central Park, or cross the Brooklyn Bridge and explore on foot. Play solo or share a keyboard in local split-screen.

![Nightshift gameplay on Broadway with the first courier pickup, street traffic and light from the billboards](docs/broadway.png)

## Quick start

Use Node.js 22.12 or newer and npm. The original graphics and radio tracks are included. No external footage, API keys or asset downloads are needed to play.

```sh
git clone https://github.com/dieteradant/nightshift.git
cd nightshift
npm ci
npm run dev
```

Open the local URL printed by Vite. Hold **W** to reach your first pickup. Try **F** to get out, **Tab** to explore the map, **M** for sound and **2** for split-screen.

To play offline, run `npm run offline` and open the resulting `Nightshift.html`. See [development and tests](#develop) for the other build options.

## License and credits

The original Nightshift code, generated artwork and music are licensed under the [GNU General Public License, version 3 only](LICENSE) (GPL-3.0-only). Copyright © 2026 dieteradant. The game comes without warranty.

- The [street and shoreline data](#map-data-and-scale) come from NYC Open Data and NYC Department of City Planning. The elevation grid is based on [USGS 3DEP](https://www.usgs.gov/3d-elevation-program/about-3dep-products-services). This is a fictionalized, rescaled map for gameplay.
- Barlow and Barlow Condensed by the Barlow Project Authors are supplied by Fontsource under the SIL Open Font License 1.1. Third-party dependencies and source datasets retain their respective terms.
- The [texture generator](scripts/art.mjs) and [music scores](scripts/compose.mjs) are included. The optional local photography pack is separate and excluded from this repository and license.

## Play

For uninterrupted play during development, open the embedded copy or use `npm run build` and `npm run preview`. The development server can reload the page when source files change. Opening the game again restores your last autosave if one is available.

Start on Broadway just north of West 47th Street. Hold W to collect the first package, follow the chevrons to each checkpoint, and finish at the flag. Each run pays a base fee plus a decreasing speed bonus. Checkpoints refill nitro. Hitting a pedestrian starts a police pursuit. Several hits in quick succession count as one alert and extend the chase. Hard collisions with traffic can also alert police. Keep moving to clear the stars. Getting caught costs up to $200 and resets the current run. After three deliveries, continue in free drive or restart. You can save a shift and continue it later.

| Input | Action |
| --- | --- |
| F or E | Exit, enter or take the highlighted car |
| WASD or arrows | Walk in any direction while on foot |
| Shift on foot | Sprint, or tap to dodge during a fight |
| W or ↑ | Accelerate |
| S or ↓ | Brake, then reverse |
| A / D or ← / → | Steer |
| Space | Handbrake while driving, spray water from a stopped fire engine, guard or recover your wallet, sprint and grab or return a bag during a street call, punch on foot in free play and during fights |
| B or Keep button | Keep a recovered bag or car and gain a wanted star |
| Shift | Nitro while accelerating, or low gear with a trailer |
| Z / X on foot | Back the local crew or the challenger when a clash is nearby |
| Z on foot at a salvage yard | Recycle a parked street car or collect a part |
| Z or Hitch | Connect, park or deliver a trailer in free drive |
| L or the siren button | Toggle lights and siren on emergency vehicles |
| H or the health bar | Find supplies, vehicle power-ups or an amnesty star during a chase. Set or cancel a route. |
| X or the equipped power-up | Use the power-up for your current mode of travel |
| V or Reels & jumps in the pause menu | Visit stunt jumps, scout hidden film reels and race your best time |
| P or Street phones in the pause menu | Visit a crew phone and check personal bests |
| K or Saved shifts in the pause menu | Save or load a shift |
| R or wrench button | Motor Works, private garage and salvage |
| T or Taxi in the pause menu | Drive a cab for fares or hail one as a passenger |
| J or clipboard button | Crew jobs, turf races, street bouts, boost runs, rescue calls and garage |
| G or the local crew badge | Choose district races, street bouts, City Lights or a pit |
| Y or Horn | Ask moving traffic ahead to make room, warn pedestrians and deter drivers trying to take back their car. During a getaway, use **Y** or **Report** to call a patrol. |
| Q or the crew action button | Recruit or dismiss a partner on foot. Call driver backup during a chase. |
| F on a local train | Pick up or hand over a parcel, or exit at an open platform |
| X on a local train | Request or cancel the next stop |
| I or River ferries in the pause menu | Board a ferry, take the helm or return to the last pier |
| U or Night bus in the pause menu | Ride or drive a downtown bus |
| Tab or minimap | City map and Central Park landmarks. Click the map to drop a pin. |
| C | Visit the reservoir or return to your departure point |
| 2 | Local two-player matches |
| Esc | Pause, resume, or access restart |
| M | Toggle game sound. It starts muted and remembers your choice. |
| O or Settings in the pause menu | Volume, weather, graphics, camera shake and rumble |
| N or the station display | Open or close the in-car FM tuner |
| [ and ] | Tune to the previous or next unlocked station without pausing |

The map shows Broadway in gray where you can drive. The amber section marks the pedestrian plazas. The first run turns at West 48th Street and follows Seventh Avenue past the red steps.

Press F while driving to stop and get out. Press F again during braking to cancel. Walk up to a car and press F when the mint corners appear. You can take moving traffic, taxis and police cruisers. Cars you leave behind stay parked and appear in amber on your map while you walk. Changing cars keeps your delivery progress and any active police pursuit.

Touch devices have on-screen controls. Tap Exit car or the entry button above the directional controls to switch vehicles. Hold Run while walking to sprint. P is the handbrake. N₂O is nitro.

### Waypoints

Open the map with **Tab** and click any street to drop a pin. The pink route follows real streets across Manhattan and uses the Brooklyn Bridge to change boroughs. Your delivery waits while the pin is active. Choose the pin again or press **Remove pin** to clear it. Pins are saved with your shift and are unavailable during jobs.

### Controllers

Connect a standard gamepad and press any button. The left stick steers in proportion and moves through menus.

| Button | Action |
| --- | --- |
| RT / LT | Accelerate / brake and reverse |
| Left stick | Steer or walk |
| A | Nitro or sprint, select in menus |
| X | Handbrake or punch |
| Y | Enter or exit |
| B | Horn, close menus |
| LB / RB | Power-up / crew |
| L3 / R3 | Siren / hitch |
| D-pad | Dispatch, supplies and radio stations |
| View / Menu | Map / pause |

In split-screen one controller drives as player two. With two controllers each player gets one. Layouts match Xbox names. Controllers that the browser does not report with a standard layout are ignored.

### Weather and close calls

Showers pass through during a shift and leave the streets wet. Rain changes how the city looks and sounds, not how cars handle. Choose **Clear** or **Rain** in Settings to keep one kind of weather.

Outside jobs, pass close to moving traffic at speed without touching it to score a close call and refill some nitro. Calls in quick succession are worth up to five times as much.

Settings are stored in the browser on this device. Camera shake and rumble start off if your system asks for reduced motion. **Sharp** graphics always uses full resolution with moonlight shadows and glowing lights. **Fast** turns those effects off and lowers the resolution. **Auto** starts sharp and steps down only when the frame rate drops.

## Local two-player matches

Press **2** or choose **Two players** from the pause menu. Pick one of six districts and a mode. The solo shift stays paused until you choose **Return to shift**. Both players share moving traffic, lights and pedestrians, with a separate camera and radar for each driver. The other player appears as a colored dot on your radar. When they leave the area the dot stays on the edge in their direction. Match results stay in memory until you close or reload the page. Local play leaves your solo progress, vehicle damage and wanted level untouched.

- **Gate race** awards a full nitro tank at each gate. First to cross the final flag wins.
- **Hot cargo** starts with a parcel at the first gate. Bump the carrier to steal it. Pull apart before the next bump. Each transfer gives the new carrier 1.5 seconds of protection. Bank 20 seconds of possession to win.
- **Car relay** is a three-car race. Start on foot, enter a Vela, then drive through the gates in order. At each swap ring your car brakes automatically and you get out. Sprint to a marked car or take one from traffic. Each car you deliver stays parked with a check mark and cannot score twice. A Kestrel and a Solstice are available for the second and third legs. First to the flag wins.
- **Free roam** with **Patrols** or **Off** has no time limit. Walk, sprint, take a passing car or trade cars by parking and switching seats. To share a ride, stop and have the other player approach until **Ride** appears. Their entry key puts them in the passenger seat. If the driver gets out, the passenger takes the wheel. Either player can request a stop while moving. Exit the shared car before using Reset. This mode covers the outdoor streets and parks. Solo missions, building interiors and transit menus stay in the solo shift.

Under **Free roam**, choose how the police respond.

- **Patrols** is the default. Taking an occupied car, hitting a pedestrian or crashing hard into traffic can start a pursuit. The two starting cars are free. Each player keeps their own stars, even after swapping seats. See both patrols on your radar and watch the search timer under your name. If one player gets arrested, they return on foot and the other player keeps going. Pause to check each player’s escapes and arrests.
- **Off** lets you explore without police.
- **2★**, **4★** and **6★** start a co-op getaway. Clear both wanted levels within 90 seconds. One arrest ends the run. Four stars brings air support and six can bring roadblocks. Take separate cars or share one. For a first run in Times Square, have P1 press **F** during the countdown. At GO, P2 can sprint right to the **Ride** prompt and press **Enter**. Keep moving until both searches end. Best times are tracked by district and star level until you reload.

Gate race and Hot cargo last up to 90 seconds. Car relay lasts up to 150 seconds. At timeout the player with more gates or possession time wins. Equal scores draw. Press **Esc** or tap the clock to pause.

| Control | Mint · P1 | Amber · P2 |
| --- | --- | --- |
| Drive or walk | WASD | Arrow keys |
| Nitro or sprint | Left Shift | Right Shift |
| Enter, ride or exit | F | Enter |
| Handbrake | Space | / |
| Horn or emergency siren | H | L |
| Reset | R | Backspace |

Tap **Horn** on either touch view to signal traffic. In a working emergency vehicle, this control toggles the siren. Only the driver can signal when sharing a car.

Reset costs 1.5 seconds. In a gate race you return to your last gate. In Hot cargo you return to the start and release any parcel you hold. Car relay resets to your last exchange or the start. In Free roam, Reset returns you to the start. Reset is disabled while wanted and throughout a co-op getaway. In the two street modes, use the action button or your entry key to enter or exit a nearby vehicle. When both players try for the same car at the same time, the closer player gets it. An exact tie leaves it available. Touchscreens provide controls under each view. Turn the device upright to stack the two views.

## Stunt jumps

Press **V → Stunt jumps → Visit** in free drive. On touch, open **Pause → Reels & jumps → Stunt jumps**. Try **Sixth Sense** first. Hold **W + Shift** or **↑ + N₂O** from the start. Use a car with more than 30% condition. Approach straight at 45 mph or faster with nitro engaged. The metal plate stays flush for ordinary traffic.

There are nine jumps in Manhattan and Brooklyn. Double chevrons point along the run on the map. Watch for moving traffic, land between the painted rails before the checkered line and keep the car clear of collisions for a quarter second. The meter tracks distance from the lip. The mint dashed line marks your best landing. At **Plaza Drop** on Cadman Plaza East, try accelerating to 45 mph before adding nitro. The gold zone is only 46–52 m.

Bronze pays 40% of the listed prize, silver 70% and gold 100%. A higher medal pays the difference. Your first gold at each jump also earns one trust with its sponsor, up to six. You can improve distance records on replays. Use **K** to save mid-jump or **C** to return from a scouting trip.

## Lost reels

Press **V** or choose **Lost reels** from the pause menu. Pick a district and choose **Scout** to visit the start of a clue on foot. For a first find, scout **Eighth Avenue**, then hold **W + Shift** to run north. Gold reels spin above the ground and appear on the radar when you get close. Walk into the reel to collect it. Each pays $150, or $750 for the sixth reel in a set. You can earn $6,000 from the 24 reels.

Some clues lead indoors. Press **F** at the entrance, then walk to the reel. For the waterfront clues, press **F** to launch the boat and hold **W** to head straight away from the pier. Press **C** to return from a scouting trip. You can also find reels while exploring freely.

Each complete set unlocks a timed solo event in the album.

| Set | Trial | Objective | First win |
| --- | --- | --- | --- |
| Midtown | Neon Loop | Drive a lap around Sixth and Seventh | $1,800 |
| Uptown | Park Dash | Sprint down Columbus and back on the same sidewalk | $1,600 |
| Downtown | Market Run | Take the bends in the Lower East Side and cross the line at 35 mph or more | $2,400 |
| Waterfront | Wake Line | Weave between East River buoys under the Brooklyn Bridge | $2,500 |

Choose **Start trial** to set your first time. Choose **Race ghost** on later attempts to race the purple replay of your fastest finish. The ghost passes through traffic and the player. A negative split at a gate means you are ahead. Repeat wins pay half. Only a faster time replaces your ghost.

Press **J** to pause, restart or return to your shift. Press **K** to save mid-trial. The album and personal records follow the career in each save, including across shift restarts. Earlier saves start with an empty album.

## Street phones

Look for handset icons on the map or press **P** and choose **Visit**. Arriving through the directory leaves your car where you parked it. Walk up to the phone and press **F** or tap **Answer phone** to see the offer. Use **E** if you want to get into a nearby car instead. Sound is optional. Press **M** to hear nearby calls.

| Crew | First job | Follow-up |
| --- | --- | --- |
| Flywheel | Split Seconds · sprint north on Columbus | Pit Window · stop at both pits on Ninth for two seconds each |
| Night Wire | Table for Two · deliver film to Broadway Diner | Off the Air · stand still to tune three relays on East Broadway |
| Breakwater | Closing Bell · bring tickets from Wall Street to Exchange Lounge | Front Street Express · pass two cameras at 35 mph or more, then stop in the bay |

Each crew’s first win opens its second phone. Both jobs earn cash, points and crew trust, and can upset a rival crew. Replays pay half and can improve your best time. **J** opens job options, **K** saves mid-job and **Return to shift** brings you back to the phone. If you used the directory, **C** takes you back to your route.

### Crossed Lines

Win both street jobs for one crew, then press **P → Crossed Lines → Visit**. Earlier wins count. Press **F** at the phone to answer. A second crew calls after the pickup. The game pauses while you compare the offers.

| Phone | Z · Keep the original deal | X · Take the rival offer |
| --- | --- | --- |
| Photo Finish · Sixth Avenue | Take the photo west on 53rd to the judges at Seventh · $2,200 | Pass both cameras at 50 mph or more, then stop at 57th · $3,100 |
| The Last Pressing · Chinatown | Take the subway to High St and find the counter at Brooklyn Vinyl · $2,400 | Ride to Wall St and find the DJ at Exchange Lounge · $3,200 |
| Midnight Manifest · South Street Seaport | Take the boat southeast to Brooklyn Heights · $2,600 | Round the buoy beyond Brooklyn Bridge and dock in DUMBO · $3,600 |

Tap an offer or use **Z** or **X**. Your choice lasts for the rest of that attempt. On a first win, staying loyal earns up to two trust points. Switching crews earns up to one. The crew that loses the delivery loses a point of trust or builds a grudge. Each ending has its own best time. Repeating an ending pays half and earns up to one trust point. **J → Retry job** puts you back at the start with both routes available. **K** saves before or after your choice.

## Street calls

Go to **Tab → Explore NYC → Street calls**. Start with Eighth Avenue, where the thief runs straight north. Times Square, Wall Street, Orchard Street, Broadway in SoHo and Water Street in DUMBO have their own routes. When walking in free roam you can also approach an orange bag on the radar to trigger a nearby call. Automatic calls take 80 seconds to reset.

- Follow the orange marker. Hold **Space** and move with WASD or the arrows to sprint and recover the bag when close. On touch, hold **Grab** and use the direction buttons. A call selected from the map waits for your first movement input.
- Watch for a car braking near the end of the block. The thief can take a car if one is available. You can grab the bag before they get in or catch up on foot and press **F** to take the getaway car. The marked vehicle stays in live traffic and follows the lights. You can also use **Space** beside it to recover the bag without taking the car.
- Follow the mint marker back to the owner on foot and hold **Space** or **Give** to collect $350–$700. Alternatively, press **B** or tap **Keep** to take $300 more and gain a wanted star. You have 50 seconds after recovering the bag to decide.
- A missed interception, leaving the area, driving too close to the people at speed or switching to another activity can end the call. Use **C** to return from a map trip after the police leave. Press **K** to save mid-chase. The save includes the runner, the owner, the getaway vehicle and your shift totals.

### Pickpockets

While walking in solo free roam with at least $50, watch for a gold ring around someone in the crowd. An approaching pickpocket targets 10% of your cash, rounded up to the nearest dollar and capped at $125. The amount appears before the thief reaches you. You have at least three minutes between automatic attempts.

- Hold **Space** or **Guard** as they approach. You can also sprint away or get into a car. A crew partner on foot close by will warn you and stop the theft.
- If the wallet changes hands, chase the orange marker. Hold **Space** or **Grab** and move toward the thief to sprint and recover it. The thief can take a car. Get close on foot and hold **Space** to retrieve the wallet or press **F** to take the car as well.
- Press **Y** or tap **Report** during a getaway. If the police complete a stop while you stay nearby, they return your money. Recovering the wallet restores the amount taken without adding a reward or increasing the score multiplier.
- Leaving the chase after the theft costs you the stolen cash. Your saved shift keeps the thief, the cash at stake, the getaway car and any police response.

Try **Tab → Explore NYC → Street calls · Pickpockets → Eighth Avenue · Wallet**. With an empty wallet you can practice without risking cash. Tap **Shift** or **Run** to start, then wait for the thief to take the wallet. Hold **W + Space** or **↑ + Grab** to catch up. The other five locations include Times Square, Wall Street, Orchard Street, SoHo and DUMBO.

### Car thefts

Open **Tab → Explore NYC → Street calls · Car thefts**. Choose Wall Street, Orchard Street, Broadway, Canal Street or Front Street in Brooklyn. You can also walk to the orange car icons on the radar in free roam. Map calls wait for your first movement.

- Run toward the thief along the sidewalk. Hold **Space** or **Grab** near them before they drive away to earn half the listed fee. You can also sound the horn from a nearby car. Taking the owner's car yourself alerts police.
- Once the thief sets off, use traffic lights and queues to catch up. Get close on foot and press **F** or tap **Recover car**. You have 50 seconds to return it.
- Stop inside the mint ring for one second to get paid. The full reward ranges from $650 to $1,000. Damage reduces it. Return the car facing down its lane so the owner can drive away.
- Press **B** or tap **Keep car** to keep it without a payout. Keeping it past the deadline also adds a wanted star. Getting out early abandons the recovery.

When you take a civilian car in free roam, the driver steps out on a clear side. Other traffic briefly yields. Some drivers turn back and reclaim the car after about three seconds if you stay put. Drive away or press **Y** to honk. The horn also warns nearby pedestrians ahead of you. Tap **Horn** on touch devices. Press **M** to hear it. Ordinary parked cars have no occupant.

### Protect your car

Choose **Tab → Explore NYC → Street calls · Your car → Wall St · Protect your car**. Hold **Shift** or **Run** briefly to start. Stay put to watch the thief approach the practice car, wait for a gap and steer out from the curb. The getaway follows live traffic, including red lights and turns.

- Hold **Space** or **Grab** near the thief to stop them. You can also get back in the car with **F** before they leave.
- Once the thief drives away, get close on foot and press **F** or tap **Recover car**. Press **Y** or tap **Report** for police help. If a patrol finishes the stop, the car stays parked there for you. Recovering your own car pays no fee.
- In solo free roam, a passerby can target an unregistered street car shortly after you get out and walk away. The car needs room to merge on a mapped street. Registered cars, special vehicles and active job vehicles are protected.

### Roadside confrontations

In solo free roam, a civilian driver may switch on their hazards, step out and walk over after a fender bender. Look for an amber exclamation point. The car stays in the lane, and nearby traffic yields. Some drivers stay behind the wheel, including anyone partway through a turn. Serious crashes can still alert police or disable a car.

For a quick example in a fresh shift, choose **Tab → Explore NYC → William St · Rush hour**. Press **W** right away and release it at the bump. The queue follows the live lights, so it may already be moving later in a shift.

- Press **Y** or tap **Horn** to calm the driver. You can also wait or back away. The driver walks back, gets in and resumes the turn they had planned.
- Press **F** or tap **Exit car** to step outside. Use the usual street bout controls, sprint away, or get into a car. The driver can hurt you, and a defeated driver leaves their vehicle behind. No cash, trust or crew grudges change hands.
- Press **K** to save. A resumed shift keeps the driver, car damage and traffic route. A 45-second cooldown prevents back-to-back confrontations.

### Reporting a getaway

During a wallet, bag or car theft, a cruiser that sees the getaway can join the chase on its own. If nobody sees it, press **Y** or tap **Report** once the thief drives away. If nobody can reach the thief right away, the report stays open for up to 12 seconds while traffic moves. A reachable patrol follows the street network. Watch for the flashing blue shield on the radar. Officers wait at red lights and can lose the thief in traffic.

Try **Canal Street** for a report or **Broadway** to see a nearby patrol react. If officers catch up on a clear stretch, you have 12 seconds to get close on foot. Press **F** to recover the car or hold **Space** for the bag, then return it for the usual reward. For a stolen bag or another driver’s car, reporting the theft and staying nearby until police finish the stop earns $100 instead. A wanted level ends police assistance.

### Passenger rescues

Open **Tab → Explore NYC → Street calls · Passenger rescues**. You can also walk to a mint cross on the radar in free roam. Map calls wait for your first input. Calls you encounter on the street start immediately.

| Street | Time to free the passenger | Pay |
|---|---|---|
| Eighth Ave | 9 seconds | $425 |
| Reade St | 8 seconds | $575 |
| Orchard St | 7 seconds | $750 |

For your first rescue, hold **W + Space** on Eighth Avenue. On touch, hold **↑** and **Pull**. You sprint up the sidewalk, stop at the door and pull the passenger free in 1.1 seconds. Releasing early resets the pull. Keep moving to carry the passenger to the medic in the mint circle. You have 14 seconds for the carry. The separate countdown beside the car shows when the engine will burst. Get outside the dashed circle before it reaches zero.

Press **F** or tap **Leave call** to abandon a rescue. **K** saves your progress during a pull or carry. Unattended wrecks can still flare up after a call ends.

## Health and street supplies

You start each shift with 100 health, no armor and three lives. Hard crashes and sprinting into the path of a moving car can injure you. Armor absorbs damage first. Switching or repairing your car leaves your health and armor unchanged.

Press **H** or tap your health display. Select a supply to replace your current route, or select it again to cancel. Walk onto the marker to collect it. On Broadway, use **F** to exit and walk left to find your first blue shield. Watch for passing taxis.

| Marker | Effect |
| --- | --- |
| Blue shield | Adds up to 50 armor |
| Red heart | Restores up to 40 health |
| Mint cross | Restores full health at a clinic |
| Gold star | Grants one extra life, up to five lives |

There are 23 of each marker. Stars can be collected once per shift. Other supplies return after 90 seconds of play. Full health, armor or lives leave the corresponding supplies in place.

At zero health, you lose a life, drop your active delivery, fare or getaway and reappear on foot at a clinic. Press **F** to take the courtesy car if the curb is clear. Losing your last life ends the shift. Start again with your cash, garage and crew standings, or load a saved shift. Crew contracts use their own driver health. Boost runs use your regular shift’s health and lives. An injury that ends a job leaves your regular shift intact.

## Power-ups on foot

Open **H → On foot** or tap your health bar and choose a marker. From the starting car on Broadway, choose **Quickstep**, exit with **F** and hold **W + Shift** for about four seconds. On touch, hold **↑** and **Run**. Use **X** or tap **Quickstep** when you want the speed boost. Near a crew clash, choose a side or step away before using **X**.

| Pickup | Duration | Effect on foot |
| --- | --- | --- |
| Quickstep | 18 seconds | Walk and sprint 65% faster. |
| Force field | 12 seconds | Protect health and armor from injuries. Police can still arrest you. |
| Ghost | 6 seconds | Turn translucent and disappear from police view, including the helicopter. Use the time to get away. Wanted stars still count down normally. |

You can carry one item on foot and a separate vehicle power-up. To swap a stored item, select a new route and walk onto that marker. Each type has 23 locations. A marker returns after 90 seconds of play. Active effects work outdoors on foot and their timers keep counting down in cars and buildings. Saving preserves both slots and their remaining time. An arrest or lost life clears both.

## Vehicle power-ups

From a fresh start, hold **W** up Broadway. Drive through the purple double chevron just past the first package. At 15 mph or more, press **X** or tap **Jump kit** to launch. The car keeps its momentum. Wait for the wheels to settle before the next jump. Clear a traffic car and land cleanly to add 250 base points to your jump score. The bonus applies once per jump, including jumps from hills.

Open **H → Vehicles** or tap the health bar to find a marker. A chosen route temporarily replaces courier directions. Drive through the marker with the wheels down. There are 23 locations for each power-up. Markers refill after 90 seconds of play. You can also stop at a Motor Works bay and use **R** to buy one with an empty slot.

| Power-up | Effect | Shop price |
| --- | --- | --- |
| Jump kit | Three launches. You need room overhead. | $200 |
| Crash guard | Protects you and your vehicle from collision damage for 18 seconds. You can still hit obstacles, lose speed and alert police. | $250 |
| Overdrive | Keeps nitro full for 15 seconds. Hold **W + Shift** or accelerate with **N₂O**. The engine needs more than 30% condition. | $150 |

You carry one power-up at a time, even when changing cars. To swap a stored item, select a different marker in **H** and drive over it. Active timers continue when you leave your car. Arrest or losing a life clears the slot. Separate Dispatch jobs leave the power-up in the underlying shift. Saving keeps charges, cooldowns and active timers.

## Police pursuits and getaway runs

Look for **blue shields** on the radar. These are Interceptors on routine patrol. They share lanes with civilians, stop at red lights and turn at intersections. In solo play, an amber **★** on the car button warns that a cruiser can see the theft or that you are taking a police car on patrol. Parked cars and vehicles you recover for a street call are exempt from that warning. Crew vehicles can still trigger their own chases.

A nearby cruiser can leave its lane to respond to an alert. When all pursuit slots are busy, a passing patrol can still call in your location and pause your escape timer. Buildings and bridge levels affect visibility. In local Free roam with police enabled, taking any occupied traffic car still raises the driver's wanted level.

Older saves keep the cars that were already on the grid. New downtown traffic can include patrols as soon as you travel. Start a new shift to see them across the grid as well.

### Changing cars during a search

When the police last saw you driving, get out of view, stop and press **F**. While **Searching** is showing, look for a working civilian car of a different model. If more than two seconds remain until your next star expires, the solo action button shows **Switch · −1★**. Press **F** again and stay in the new car, unseen, for two seconds. A successful switch removes one star. Police must identify another car before you can earn that bonus again. A new sighting or incident cancels the countdown.

In split screen, a player can switch to a different parked car or join a partner in a different car. The countdown applies to that player only.

### Getaway runs

In a working car, press **Tab** or tap the minimap, open **Explore NYC**, and look for **Getaway runs**. Pick a starting point to start the chase. Escape to collect the reward, then press **C** to return to your original route.

| Start | Heat | Reward | First move |
| --- | --- | --- | --- |
| Eighth Avenue | ★ | $350 | You start beside your car. Sprint north with **W + Shift** or get back in with **F**. |
| West Street | ★★★ | $900 | Follow the waterfront bends north and look for clear stretches to boost. |
| Brooklyn Bridge | ★★★★★ | $1,600 | Drive toward Brooklyn. Watch for the helicopter and traffic on the bridge. |
| Sixth Avenue | ★★★★★★ | $2,200 | Move left toward the mint arrows, check for oncoming traffic and accelerate through the gap. |

At six stars in free roam or a getaway, a fresh sighting can bring out one or two Atlas vans on a wide stretch of road ahead. Watch the distance under the stars. A mint dot on the radar and arrows on the street mark the gap. Traffic can still use that lane. You can also take a side street. Once you pass or eight seconds elapse, the vans join the chase.

Press **F** on foot beside an Atlas van or an Interceptor cruiser to take it. Use **L** or tap **Siren** to toggle its lights and siren. Approaching drivers can yield at intersections. Motor Works only offers pursuit resprays for civilian cars.

Patrols lose sight of you around buildings and underneath raised crossings. When **Searching** appears, the dashed amber ring on your radar shows the last sighting. Cruisers converge on that point and check nearby streets. Spotting you again or reporting a new incident updates the search. An oncoming cruiser will try to pass, but you can still collide.

The meter under the stars counts down to the next star disappearing. It pauses when patrols see you or the helicopter has you in its light. The helicopter joins the chase at four stars. It sweeps a wider area when ground patrols lose you. Moving under a bridge breaks its lock. With sound enabled (**M**), sirens and rotor noise pan with the nearest cruiser and the helicopter.

Officers leave their cruisers to chase you on foot and run back if you take another car. A red meter shows how long you have before arrest. Getting caught costs up to $200, ends an active taxi fare or getaway and resets a delivery if you were on your courier route. Saving mid-chase preserves the patrols, officers, helicopter and remaining timers.

### Amnesty stars and precincts

During a solo chase, press **H** or tap your health bar and choose **Amnesty star**. Walk or drive through the blue star at street level to lose one wanted star, even while the police can see you. This leaves your equipped power-up in place. Each blue star returns 90 seconds after collection.

Try **Tab → Explore NYC → Getaway runs → 1★ · Eighth Ave · On foot**. Set the amnesty route right away, then hold **W + Shift** or **↑ + Run**. Reach the star before the police catch you to earn $350.

After an arrest in solo free roam, you step out at one of 23 precincts. The release card shows your wanted level and fine. If you were driving, look for your car in the striped bay. Press **F** or tap **Collect car** to get back in for free. The car keeps its damage, paint and remaining boost. If you leave without it, find it under **Tab → Explore NYC → Impound · Collect a car**.

If you were on foot, your parked car stays where you left it. A burning vehicle stays at the scene, as does a car when every bay is occupied. Split-screen matches and separate Dispatch missions keep their own rules.

### Pursuit respray

1. While driving a working civilian car in free play or a getaway, press **R** or tap the wrench. Pick **Show route** to find Motor Works. This option also works while you are being chased.
2. When **Searching** appears, stop by the gold wrench and open **R** again. Choose a different paint color and buy a **$250 respray**. A preview shows the new finish. The price covers paint only.
3. Stay in the car and out of sight until the mint ring runs down over three seconds. Success clears all remaining stars and pays any active getaway reward. If you get out, are spotted, or gain fresh heat, you keep the paint and the chase continues. The normal countdown still runs. Saving mid-respray keeps the new finish and remaining time.

## Hail a taxi

1. Open **T → Ride** in free play and choose **SoHo**, **Financial District**, **Lower East Side** or **DUMBO** to jump to a curb near an approaching yellow cab. Your current vehicle stays parked. You can also press **T** while standing on a sidewalk facing an incoming cab on your side of a mapped street.
2. Choose a destination and stay by the curb. The driver stops to pick you up, follows the marked route through live traffic and lets you out automatically. Destinations depend on the cab’s lane and the streets it can reach. Your first ride each shift is free. Later fares are shown in advance and charged once on boarding.
3. Walk away or press **F** to cancel for free before boarding. During a ride press **F** or tap **Stop early** for the next suitable curb. While stopped, **F** lets you out immediately if there is room. Open **T** or tap the gold objective for ride options.

## Taxi fares

Press **T → Drive** in free play and choose **Times Square**, **Wall Street** or **DUMBO**. Your current vehicle stays parked. If you're already in one of the three yellow cab models, T offers nearby fares instead. On a touchscreen use **Pause → Taxi → Drive** or **Local fares**.

Follow the yellow arrows and stop inside the circle for a second while the passenger boards. Stop again at the destination. The fare is guaranteed for a completed ride. Arrive before the timer runs down and avoid collisions to keep the full tip. Lose the police before picking up or dropping off a passenger. An arrest, a disabled cab or getting out ends duty without paying for the unfinished ride.

The next pickup appears automatically. Press **T** or tap the yellow objective to check your shift total or end duty. Then **C** returns you from a stand excursion. The courier timer pauses during taxi work. Autosaves and manual saves include the current rider, meter and shift totals.

## Saving a shift

Nightshift autosaves every 12 seconds of active play, when you pause, on important events such as pickups and purchases, and when you leave the page. Open the game again in the same browser and choose **Continue**. The simulation stays paused until you continue. If the browser exits unexpectedly, the last few seconds may be lost.

Press **K** or choose **Saved shifts** from the pause menu to keep up to three manual saves. Each slot shows a map, location, time, objective and cash balance. Loading replaces your current autosave, including garage cars, crew trust, upgrades, records and cash. Save your current shift to a different slot first if you want to keep both. Restarting a shift keeps career progress and manual slots.

A save includes your health, armor, lives, collected stars, supply timers, the vehicle you are driving, parked cars, occupied impound bays, amnesty star timers, damage, resprays, service directions, active police pursuits, nearby traffic, subway and boat journeys, and your current room. Saving during a Dispatch job also keeps the courier shift you left behind. Once a job finishes, the autosave resumes the underlying shift with the result settled.

Saves use local browser storage. The offline file and local server have separate saves. Clearing site data removes those saves. If another tab changes the autosave, use a manual slot to preserve your current game. Loading a manual slot makes that shift the active autosave again.

## Dispatch

Press **J** or tap the clipboard to pause your courier shift. For a first job, choose **Flywheel → Seventh Heaven → Start job**. Hold **W + Shift** straight ahead for about four seconds and land the jump on West 57th Street. Press **Esc** during a job to pause, retry or return to your shift.

Each crew offers three jobs. Flywheel runs jumps and a street circuit. Night Wire handles a taxi recovery, a subway handoff and a police escape. Breakwater runs two boat courses and a race against a pace car on the Brooklyn Bridge.

The second and third jobs require a win on the previous job and two or four trust points respectively. A first win earns two trust points. A replay earns one point and half pay. Each win also costs the rival crew shown in the briefing one point, down to zero. Switch crews or replay an earlier job to rebuild trust.

Open **Dispatch → Garage** to spend earnings from deliveries and jobs on longer nitro, stronger handbraking or faster acceleration. The upgrades apply to every car you drive. Cash, trust, best times and upgrades save automatically in this browser under `nightshift.career.1` and survive restarting a shift. **Session only** means the browser could not access local storage. Each manual save has its own copy of this career progress.

## Overtime

Choose **J → Overtime** or tap **Dispatch → Overtime**. Each stage supplies a car and three jump charges. Accelerate to start the clock. Drive through the finish flag after reaching the target. You can keep scoring before you cross.

| Stage | Target | Time | First win |
|---|---:|---:|---:|
| Bright Lights · Sixth Avenue | 1,500 | 42 s | $1,200 |
| East River Rush · South Street | 2,600 | 38 s | $2,100 |
| Double Take · DUMBO | 3,500 | 48 s | $3,200 |

- Collect chips in any order. Press **Z** or tap the score to guide yourself to another chip. Green chips give 100 points. Gold chips give 250 at 45 mph or faster. Blue chips add five seconds and refill nitro.
- Pass close to another car at 35 mph or faster for 150 points. Keep clear until your rear bumper passes it. A drift scores when the tires grip again. Press **X** or tap **Jump kit** at 15 mph or faster and land cleanly to score.
- Score again within four seconds to build a multiplier up to ×5. Hard impacts break the chain. Running out of time loses the stage.
- Finish to save your best score and unlock the next stage. Replays pay half the base amount. Every 100 points over target earns another $25, up to the original base amount. Return to your saved shift from the results screen.

## Freight

### Free drive

Choose **J → Freight → Find a truck** for a ride to an available Mastodon. You can also walk up to the amber truck icons or use **Tab → Explore NYC → Freight stops**. Each stop starts with one cab and one trailer. They stay where you leave them throughout the shift.

1. Press **F** to enter a cab. Hold **S** to reverse straight toward the gold pin. Stop and press **Z** or tap **Hitch** when it turns green.
2. Follow the route for an untimed delivery or drive anywhere. Hold **Shift** or **Low** for tight turns and parking. A coupled truck stays grounded and cannot activate a jump kit or overdrive.
3. At the destination, line up the trailer in the striped bay from either direction. Stop and press **Z** or tap **Deliver** when the bay turns green. The same trailer is ready for its next leg.
4. Use **Z** elsewhere to unhitch without payment. Getting out or traveling by map also leaves the trailer where you stopped. Any Mastodon can pick it up again. Saving with **K** keeps trailer locations, hitch angle and delivery progress.

| Pickup | Destination | Pay |
|---|---|---|
| Ninth & 44th | Ninth & 51st | $450 |
| Ninth & 51st | Sixth & 55th | $675 |
| Sixth & 55th | Ninth & 44th | $850 |

### Roadside recovery

Choose **J → Freight → Roadside tow** to take the Osprey. The truck starts lined up in front of a stranded car. Press **Z** or tap **Hook**, then follow the chevrons to Motor Works. Use **Shift** or **Low** for tight turns. Stop with the **car** inside the gold circle. When the ring turns mint, press **Z** or tap **Deliver**. Clear any police pursuit before collecting payment.

| Pickup | Suggested shop | Pay |
|---|---|---|
| William Street | Wall Street | $475 |
| Reade Street | Reade Street, west of Broadway | $525 |
| Ludlow Street | Grand Street | $625 |

Any Motor Works bay can accept a delivery. The calls repeat in order, without a timer. Use **J → Freight** to start the next one or return to an unfinished pickup. Leaving the truck or traveling by map releases the car where you left it. **K** saves the truck and car together while hooked.

You can also use the truck to move an ordinary parked passenger car, including one you own. Face the same way, reverse until the hook turns mint, stop and use **Z**. At the shop, release the car, enter it with **F** and use **R** for repairs. Personal tows keep the car’s finish, damage and fuel and earn no payout. Burning vehicles, trailers and reserved mission cars cannot be picked up.

### Timed jobs

Open **J → Freight** or tap the clipboard and pick a load. Your regular shift waits while you work.

| Load | Route | Limit | First delivery |
|---|---|---|---|
| Stage lights | North on Sixth Avenue | 65 s | $650 |
| Market crates | Rivington, Orchard and Delancey | 95 s | $1,000 |
| Cold storage | Water, Wall, Pearl and Pine | 100 s | $1,350 |

1. Hold **S** or **↓** to reverse. The clock starts on reverse input. The cab stays straight during pickup and stops when the hitch locks.
2. Drive with **WASD** or the arrows. Let the cab travel well into the intersection before turning. The trailer cuts inside your path. Check cross traffic and leave space to stop.
3. Hold **Shift** or **Low** for low gear. When backing up, steer in small increments and pull forward to straighten the trailer. The loaded truck stays grounded.
4. Line the trailer up with the arrow in the striped bay. Brake with **Space** or **P** on touch. Stop with the bay green for a moment to unload.

Avoid hard impacts and pedestrian collisions to earn a $250 bonus. Repeat deliveries pay half the base fee. Dispatch records each route’s fastest time. Use **K** to save mid-run or **J** to retry or return to your shift.

## In-car radio

Press **M** or tap the speaker to hear music and street sounds. Press **N** in a working car to pause the drive and open the tuner. On touch, tap the station below the cash balance. You can also use **J → Radio → FM tuner**. Choose a station and listen while you browse. The tuner remembers a separate preset for each vehicle model.

| FM | Station | Music |
| --- | --- | --- |
| 88.3 | Afterglow | Electric soul with warm keys and a swung rhythm |
| 93.5 | Turnstile | Breakbeats and syncopated bass |
| 96.4 | Night Radio | Your studio mix, unlocked by winning Soundcheck |
| 101.7 | Grid FM | Deep house with a four-on-the-floor kick |

Use the **[** and **]** keys to switch stations on the move. Each station has its own running playlist. Changing cars or stations joins the current song in progress. Step outside to hear the music through the doors of the last car you parked. Walk away and it fades out. Police heat and a running siren lower the music inside the car.

**Music → Muted** in the tuner keeps the engine, horns and other sounds audible. Selecting a station turns music back on. Volume and presets carry over to new shifts. A new browser session starts with game sound off.

## Night Radio

Open **J → Radio** or tap the clipboard and choose **Radio**. Earn 800 points to start the story. Winning **Flywheel → Seventh Heaven** once gets you there. Earlier saves start with one point for each dollar still in your account.

Paid activities award points equal to the payout times the multiplier above your cash balance. Each payout raises the next multiplier by one, up to ×5. Failing a contract, getting arrested or losing a life resets the multiplier to ×1. Spending money leaves your score alone. In free play, land a jump of at least two meters or regain grip after a sustained drift to score without changing the multiplier.

| Episode | Points | First win | Route |
| --- | ---: | ---: | --- |
| Soundcheck | 800 | $1,500 | Press **F** to take the Vela. Head north on Sixth and turn left on West 57th. Brake at Eighth. |
| Deep Cut | 7,500 | $2,500 | Enter Orchard Records and walk into the gold ring by the counter. Exit with **F**, enter Delancey St station and ride to **High St · Brooklyn**. Deliver the disc at Brooklyn Vinyl. |
| On the Air | 23,000 | $5,000 | Steer through the river gates. Press **F** near the Seaport pier. Sprint through the street checkpoints and reach the DJ booth inside Exchange Lounge. |

Win each episode to unlock the next one once you have the points. Each win adds an instrument to an original 32-second loop. Enable sound with **M** and select **96.4 Night Radio** in the tuner to hear your mix. **J → Radio → Mute music** leaves vehicle and street sounds on. Replays pay half. Scores, instruments, best times and the music setting carry over to new shifts. A manual save restores the career as it was when you saved.

## Crew territory

Press **G**, tap the colored crew badge or choose **J → Turf**. Start in Times Square, Hell’s Kitchen or the Upper West Side. Earning two trust with a crew lets you race for them on the Lower East Side, in Seaport and in DUMBO. The course preview runs from the white dot to the checkered flag.

Pick a district and one of the two challenging crews. Hold **W** or the up arrow to start in the crew’s car. Follow the colored gates in order and beat the other driver to the finish. The crew badge shows your lead or deficit. Traffic, police and crash damage still matter. Leaving the car forfeits the race. Press **K** to save mid-race or **J** for the race menu. Your original shift waits for you.

Winning changes the district’s map color, pit crew and local crew cars. Your first win in each district earns full pay and two trust. Subsequent wins earn half pay and one trust. The displaced crew loses one trust, down to zero. Bringing all six districts under one crew earns a one-time $3,000 bonus for that crew. Control, bonuses and best times carry over when restarting a shift.

**Visit pit stop** takes you to the local crew in your current car or on foot. You can also drive to their emblem on the map. With two trust, stay stopped in the bay for 1.2 seconds to refill nitro and repair 25 points of damage. At four trust the repair increases to 50 points. On foot at four trust, press **F** or tap **Borrow crew car** in a clear bay for a striped loaner. Taking a new loaner returns the previous one. Each pit takes 90 seconds to reset after service or a loan. Lose police heat before stopping.

## City Lights

Open **G → City Lights** or tap your district badge. Each chapter requires one win in each of two districts. A street phone job, district race or street bout counts, including wins already in your career. A check stays earned if another crew takes over. Select a district on a chapter card to open its bout, or use **P** to visit the local phone. Clear the three chapters in order.

| Chapter | Required districts | First win | Bonus for new shifts |
| --- | --- | --- | --- |
| Live Wire | Upper West Side and Hell’s Kitchen | $2,000 | 50 armor |
| Switchboard | Times Square and Lower East Side | $3,200 | Four starting lives |
| Daybreak | Seaport and DUMBO | $6,000 | A jump kit with three charges |

- **Live Wire** starts on Columbus Avenue. Keep the battery alive for five gates in 58 seconds. It drains below 40 mph, recharges at speed and refills at every gate.
- **Switchboard** gives you 45 seconds. Drive through six numbered switches in any order for five extra seconds each. Tap a number to set your guide, or press **X** to cycle. The top row follows 51st Street and the bottom row follows 49th. Finish at Sixth and 47th.
- **Daybreak** gives you 38 seconds to cross Brooklyn Bridge. Match the speed shown as you cross each line. Green means you’re on pace. Hold **W + Shift** for the fastest targets and brake for the slower ones. Each line replenishes nitro. A second miss ends the run.

Accelerate to start. Leaving the car ends your attempt. Press **J** to pause or retry and **K** to save. Each first win earns two trust with the chapter crew. Replays pay half and earn one trust. Cash, points and records carry back to your current shift. The starting bonuses stack on future shifts.

## Rival crews and street bouts

Press **G → Street bouts** or tap the local crew badge. Choose a district, then **Enter bout**. Try **Times Square** for a short two-round match. **DUMBO** finishes with two rivals in the ring at once. The crew that owns a district hosts its bout.

- **WASD** or the arrow buttons move around the ring. Moving or punching starts the clock. Hold **Space** or **Punch** to target the closest opponent within reach. The third hit in a quick combination deals extra damage.
- A red arc warns of an incoming swing. Tap **Shift** or **Dodge** to evade in the direction you are moving. Stand still to dodge backwards. When a rival guards, release Punch and wait for the **gold counter** opening. Attacking early hits the guard.
- The mint bar shows stamina. Rest between attacks to refill it. Clearing a round restores up to 16 health and all stamina. The clock continues across rounds.
- Press **J** to pause or abandon a match and **K** to save. Your original shift waits with its own car, health, deliveries and inventory. First wins pay $350–$1,100 and add one trust with the host. Replays pay half. Both clear a grudge with the host.

### Street fights in free play

Choose **Tab → Explore NYC → Street views · On foot → Broadway · W 42nd St** for a busy corner. Face a nearby pedestrian and look for the small amber arc. Press **Space** or tap **Punch** once. A swing into empty space has no effect on the crowd. You need a clear path to the pedestrian.

Nearby walkers scatter. Some pedestrians run away, while others turn to fight. If that happens, use the same punches, counters and dodges as in a bout. You can also sprint away or get in a car. Your health and armor are at stake. These encounters give no cash, points or crew trust.

A witnessed assault, a second incident within eight seconds or a knockdown alerts police. A knockdown also calls for an ambulance when a unit and a clear approach are available. Saving keeps the confrontation, bystanders and emergency response in progress.

Street calls and crew clashes keep their own controls. Holding the handbrake as you leave a car or holding **Space** at the end of a street call won't start a fight. Release and press again to swing.

### Rivalries in free play

Crew jobs, district takeovers and boost sales cost the opposing crew one trust. Once they reach zero trust, further losses make them **Wary**, then **Hostile**, then **Hunting**. These attitudes persist between shifts. Press **J → Crew jobs** to check them.

Hostile crews can confront you on foot in their districts. At Hunting, two rivals can appear together. Fight back with the bout controls, sprint away, enter a building or take a car. Street encounters use your actual armor and health. Winning reduces the grudge by one level and pays no cash. Earn trust with the crew or win a street bout in one of their districts to settle the rivalry.

### Crew clashes

In solo free drive, look for a two-color diamond in any of the six crew districts. You can also use **Tab → Explore NYC → Crew clashes → Times Square · Clash**. The crew holding the district faces a challenger. Watch from the car or get out and approach on foot. Driving too close scatters both fighters.

Press **Z** for the local crew or **X** for the challenger, or tap a crew name. The bars show their remaining health. Walk into reach, hold **Space** to punch and tap **Shift** to dodge. Land a hit and help your ally win to gain one trust (up to six) and clear any feud with that crew. The other crew loses one trust or gains a grudge at zero trust. Watching, leaving, losing or letting the ally do all the work has no effect on trust.

### Crew partners

Win **Flywheel → Seventh Heaven** once, then open **G → Hell’s Kitchen → Visit Flywheel pit stop**. Get out with **F** and press **Q** or tap **Recruit Jules**. Any crew with at least two trust can send a partner while you are on foot in a district it controls. Finish any chase or street encounter first.

Your partner follows on foot and helps against rivals in street encounters. Press **F** to enter a car and wait for the **aboard** message before driving off. If you leave your partner about 36 m behind, they sign off. They also sign off on fast travel or when you enter a building. Partners stay out of ranked bouts and jobs.

Stop somewhere safe for 1.5 seconds to get help. All three partners share a one-minute cooldown.

| Crew | Partner | Help |
| --- | --- | --- |
| Flywheel | Jules | Repairs up to 30 points of vehicle damage while aboard. Wrecks still need towing. |
| Night Wire | Mika | Restores up to 25 health. |
| Breakwater | Sol | Adds up to 20 armor. |

Press **Q** on foot outside a fight to dismiss your partner. Wait 15 seconds to recruit again, or 60 seconds if a rival knocked them out. Saving mid-shift keeps your partner, their health, seat and cooldowns.

### Rival drivers and backup

Win **Seventh Heaven** and **Neon Circuit** for Flywheel, then drive through Times Square while Night Wire still owns it. From a new career, these two wins earn four Flywheel trust and make Night Wire hostile. The crew badge shows the local owner's attitude.

- In free driving, a Hostile crew can send one driver after you. At Hunting, two can approach from different streets. You need to be moving in their district for about a second and a half before they join the chase. Police attention, active fares, rescue calls and jobs prevent new tails.
- Outrun the cars for three seconds. If they box you in at low speed for 2.5 seconds, they take up to $125 per car and break your score streak. The same drivers will not come straight back.
- Stop and press **F** near the pursuers in their district. If they can get out and reach you, the encounter continues on foot. Their cars stay on the street. You can fight, run or take a car. Winning the street fight eases the rivalry.
- With **four trust**, press **Q** or tap **Call backup** while driving during a chase. The most trusted eligible crew sends a driver. A crew won't intervene against its own cars. The driver needs a clear approach and can miss the chase.
- The mint marker shows which car followed your helper. One rival, boost recovery driver or police cruiser can be diverted for up to eight seconds. Other drivers, officers on foot and the helicopter keep pursuing you. Calls have a 90-second cooldown. If the driver cannot reach the chase in 12 seconds, you can retry after 10 more seconds.
- Saving preserves the active drivers, pursuit target and timers. A truce or a change of district ownership ends a suspended rivalry.

## Emergency fleet

Choose **Tab → Explore NYC → Emergency fleet · Free drive** to borrow an ambulance on Canal Street, a cruiser on West Street or a fire engine on Division Street. The siren starts on. Hold **W** to drive along the center of the road and watch for amber indicators on either side. Use **L** or tap **Siren** to switch it off and on. There is no timer. Press **C** to return on foot beside your original car. The fleet shares one loaner with Rescue dispatch.

On wide, straight blocks, moving drivers ahead and oncoming drivers steer toward their own curbs, ease off the gas and signal before merging back. A short honk with **Y** or **Horn** asks only nearby drivers going your way to make room. Sound can stay muted. Traffic needs room to steer out and back before a junction. Watch for narrow roads, parked vehicles and stationary queues. The sidewalk and red light rules still apply to traffic. Saving a shift keeps a maneuver in progress.

## Rescue calls

Open **J → Rescue**, or tap the clipboard and choose **Rescue**. Dispatch provides an ambulance near the patient in Midtown, Seaport, the Lower East Side or Brooklyn. Follow the blue chevrons and stop inside the ring for 1.5 seconds to load the patient. Stop again at the clinic to earn $360–$720. Hard impacts with the patient aboard cost 10% each, up to 50%. The clock runs during both stops. Open Dispatch to check progress or cancel.

Lights and siren come on when you take a call. Press **L** or tap **Siren** to toggle them. Press **M** to enable game audio. On open stretches, moving cars can pull aside for you. Cross traffic approaching an intersection will wait for a moving ambulance with its lights on. Drivers already in the intersection finish their turns. Watch for queues, pedestrians and vehicles in your lane.

Getting out, losing the ambulance, an arrest or running out of time ends the call. Press **C** after a call to return to your original vehicle. The active call and number of successful rescues are saved with the shift.

In regular street play, collisions with pedestrians can also bring ambulances. A medic approaches on foot and returns with a stretcher. There can be two crews responding at once. These incidents pay nothing and police pursuits continue.

### Fire engines

Open **J → Rescue → Fire engine** to take Ladder 8 to Orchard Street, Wall Street, SoHo or DUMBO. Each call pays $420–$860 for clearing two or three vehicle fires in order. Follow the orange route, stop inside the ring and hold **Space** or **Spray**. The hose aims automatically. Each fire takes two seconds of water. You can release the button and resume spraying, including after loading a save.

Press **L** or tap **Siren** to toggle the lights and siren. A vehicle already in the intersection keeps moving. Entering a call pauses the courier timer. Press **J** to check progress or cancel. Leaving the engine, losing it in a crash, getting arrested or running out of time ends the call without payment. After a call press **C** to return to the original car.

A hard impact that disables your car or a parked vehicle can ignite the engine. In free roam, a severe collision can also disable a traffic car. The driver tries to escape, and following traffic queues behind the wreck. Press **F** to get out, or **R** for towing when available. Staying in a burning car for ten seconds costs 25 points of armor or health. An unattended engine fire bursts after 15 seconds, or 6 seconds following an extreme impact. The dashed circle shows the danger area. Armor absorbs the impact first. A fire engine can respond to a crash, even if an ambulance is already helping a pedestrian. Take the truck on foot with **F** to handle a nearby fire yourself. Putting out a fire in free play earns no money. The disabled vehicle still needs repairs. You can hook a cooled passenger car with the Osprey. Unclaimed traffic wrecks clear after 45 seconds once you leave the area.

### Traffic patrol

Open **J → Rescue → Patrol**, or use the clipboard on touch. Start with **Seaport** to practice a stop. A mapped call provides a police vehicle and leaves your car where you started. If you already have a working cruiser or Atlas, you keep driving it. With no heat, **J** in either vehicle opens patrol options directly.

| Call | Start | Follow with siren off | Time | Base pay |
| --- | --- | --- | --- | --- |
| Seaport | Water Street | None | 48 s | $420 |
| Lower East Side | Bowery | 1 intersection | 65 s | $700 |
| Brooklyn | Jay Street | 2 intersections | 85 s | $1,000 |
| Local patrol | Your current location | None | 45 s | $500 |

- For an amber marker, follow with your siren off. Stay within 40 m and face the marked car as it clears each intersection. Missed crossings can be made up later. Wait behind the driver at red lights and watch their turn signals.
- When the marker turns blue, press **L** or tap **Siren** if your lights are off. Follow in the dashed area, about 5–20 m behind the driver, for two seconds. The driver finishes any turn before braking.
- Stop 5–14 m behind the marked car with your siren on for 1.25 seconds. You earn an extra $150 if you avoid hard impacts. Open **J** to check progress or cancel. Leaving the vehicle, gaining heat, losing the driver, disabling either vehicle or running out of time ends the call.
- **Local patrol** selects a nearby driver already in traffic. If unavailable, drive a cruiser or Atlas along a busy street and check again. After a mapped call, press **C** to return to your original location. A saved shift keeps the same driver, turn, timer, progress, bonus eligibility and completed stop count.

## Boost runs

Open **J → Boost runs**, choose a buyer and press **F** beside the marked car. On touch, use the clipboard and tap **Boost car**. The timer starts when you take the vehicle. You can also find striped crew cars in regular traffic. Look for their emblems on the minimap while on foot. Taking one in free play without police heat offers a local sale if a buyer is reachable.

| Run | Buyer | Target | Pickup | Time | Base offer |
| --- | --- | --- | --- | --- | --- |
| Gold Rush | Flywheel | Night Wire | Eighth Avenue | 55 s | $700 |
| After Hours | Night Wire | Breakwater | Sixth Avenue | 55 s | $750 |
| High Tide | Breakwater | Flywheel | Water Street | 85 s | $1,100 |

Outrun the rival drivers for three seconds. If they keep you pinned for 2.5 seconds, they can reclaim the car. Four or more trust points with the owner reduce the pursuit to one driver. Follow the route and stop inside the buyer’s ring for one second. A sale puts you back on foot. On Water Street follow the bends and watch for the final turn near the drop.

Each point of trust with the buyer adds 10% to the price. Damage reduces the payout. Selling during a police chase costs another 25% and the chase continues on foot. A sale raises the buyer’s trust by one and lowers the owner’s by one, within the usual zero to six range. Sales, trust, and cash persist across shifts. Saves keep your remaining time, pursuit and drop location.

Press **J** or tap the pursuit readout to resume, save or cancel. Exiting the car, getting caught, running out of time or losing the engine ends the run without payment. After a scheduled run you can use **C** to return to your original location once any police heat clears.

## Damage and Motor Works

The wrench by the speedometer shows your car’s condition. Hard impacts dent the body and crack the glass. The engine starts smoking at 45%. At 30% or below, nitro cuts out and the car slows to a maximum of 45 mph on level ground. At zero, the engine stops. Press **F** to leave the car or **R** to request a tow once you stop. During a chase, only the pursuit respray and directions are available. Clear the chase before requesting a tow or repairs.

Press **R** or tap the wrench in a car and choose **Show route** to find one of 20 striped service bays. Follow the chevrons to the gold wrench, stop and open **R** again. The service route replaces the guide while the courier timer keeps running. Downtown routes follow connected streets. On disconnected waterfront roads the arrow points directly to a bay. To visit a shop immediately, choose **Tab → Explore NYC → Motor Works → Wall St · Service**.

- Full service costs $2 per missing condition point and refills nitro. Completing a courier delivery restores up to 40 points.
- Towing costs up to $75, capped at your current balance. If you have under 45% condition and cannot afford full service, the shop offers a free repair to 45%.
- Preview six paint colors or return to the factory appearance. Changing the finish costs $125. Damage and paint stay with each car when you park it and take another. Register the car in your private garage to keep its finish and condition across shifts. The purchase price comes out of your saved cash balance.
- Crew jobs use separate vehicles and disable service stops. Disabling the engine ends the job. Retry from the results screen.

## Private garage

1. Drive a street car, your Relay courier car or an unlocked custom build to any striped service bay. For a shortcut, use **J → Garage → Go to Motor Works**. Clear police heat and finish any active calls first.
2. Stop by the wrench. Press **R → Private garage**, choose an empty space and select **Store**. You step out onto the garage floor. Your first space is free. The next two cost $750 and $1,500. All 20 workshops share the same three spaces.
3. Walk up to a car with **WASD** or the touch arrows, then press **F** or tap **Drive**. To leave on foot, walk through the marked exit. To visit again on foot, choose **J → Garage → Visit garage** or use **R → Private garage → Walk inside** near a bay.
4. Use **R** or **Manage garage** inside. Select a car and choose **Start new shifts with…** to make it your starter. A star marks your choice. If its engine is disabled, you start in a standard Relay until you retrieve and repair it.

Registered cars retain their paint, damage and nitro across shifts. A mint ring on the map marks a registered car parked outside. **Recall** moves that car to the current workshop if the curb is clear and the car is no longer burning. Cars return to storage when you start a new shift, except for your selected starter. Manual saves include the garage and the exact positions of parked cars.

Emergency vehicles, loaners and courtesy cars cannot be stored. To recycle a registered street car, drive it to Motor Works, choose **Private garage → Free this space → Remove from garage**, then use Salvage. A registered custom build stays in the private garage system until you release it.

## Street cars and salvage

Cars vary in launch speed, top speed, grip, braking and steering. Press **R** while driving to check the model, its unboosted speed and its grip relative to the Relay courier car. The regular garage upgrades still apply.

1. Get out with **F**. In free play with no police heat, press **R** or tap **Salvage**. Select one of the eight street models. Select it again to stop searching.
2. Follow the gold marker on the radar. It follows the nearest matching car in the local traffic or parked nearby. Crew cars are reserved for boost runs. If there is no match nearby, try a busier street.
3. Press **F** beside the car to take it. The guide switches to the nearest Motor Works bay. Stop by the gold wrench and open **R → Salvage**. You can also bring a regular street car without starting a search.
4. Choose **Recycle** to give up the car for parts. Damage reduces its value. Each new model earns an extra $200. The game saves the payout and collection together. You step out before the press starts. Courier cars, loaners, custom builds and emergency vehicles cannot be sold.

Walk into any clear service bay and press **R** to pick up an unlocked build for free. You can also use **Tab → Explore NYC → Motor Works** to travel to a shop. Each build has one car per shift. Collecting it again moves the parked car and keeps its damage, finish and nitro. The collection and unlocks carry over to new shifts.

| Different models recycled | Unlock | Specialty |
| --- | --- | --- |
| 1 | Kestrel | Sharp steering and high grip for tight turns |
| 4 | Undertow | Rear slides under power |
| 8 | Solstice | Quickest acceleration and 120 mph before nitro |

### Drive-in salvage yards

Open **Tab → Explore NYC → Salvage yards · Car presses**. The four yards are on W 35 St in Hudson Yards, West St in the West Village, Grand St on the Lower East Side and Plymouth St in DUMBO. Each yard offers one damaged trade-in per shift when you visit through the map without an eligible car and the pad is clear. In a fresh game, try Hudson Yards for a $346 Vela and a Jump kit.

1. Drive a street car through the gate and stop on **DROP**. Press **F** to step out. If a trade-in is already on the pad, you can start at step 2.
2. Check the price, then press **Z** or tap **Recycle** beside the car. Registered cars, crew vehicles and loaners are protected. The press pays when it closes and counts toward the same model unlocks as Motor Works.
3. Follow the conveyor to **PICKUP**. Press **Z** or tap **Collect** on foot. Each yard holds one part until you collect it, even across a save and reload. If your power-up slot or the relevant stat is full, you can sell the part for $80.

| Street model | Part |
| --- | --- |
| Crosstown | Body armor (+50) |
| Regent, Skip | Crash guard |
| Pico, Metro | Overdrive |
| Vela | Jump kit (3 jumps) |
| Sterling | First aid (+40) |
| Empire | Extra life (up to 5) |

## Central Park

Follow Broadway north from Times Square to Columbus Circle. The map extends through Central Park from 59th to 110th Street. You can also press C to explore from the reservoir. Tab opens the landmark menu for the reservoir, Tavern on the Green, the 79th Street underpass and Harlem Hill. On touch screens, tap the minimap. A landmark visit pauses the courier timer and saves your departure point. Press C again or select Return to route to resume. Shortcuts are unavailable during a pursuit.

At the reservoir or Harlem Hill, hold W and Shift straight ahead for about three seconds. Fast cars lift off the crest. The car follows its momentum until the tires touch down, so aim before the jump. The profile above the speedometer shows the terrain ahead. The white dot marks your height and lifts away from the line during jumps. The meter shows approximate elevation above sea level on land and clearance above the ground in the air. Approach a bridge along a winding drive to go over it, or follow a cross-park road to drive underneath. The mint outline marks your position under a span.

Look for joggers, cyclists and horse-drawn carriages on the upper drives. The southern carriage route goes past Tavern on the Green, and joggers also circle Sheep Meadow. Drive towards them and watch the runners sidestep, cyclists steer away and carriages slow and pull over. They resume their routes after you pass. A car in an underpass leaves the visitors above undisturbed. These animated visitors use original artwork and have no impact or pursuit penalties of their own. The existing pedestrian and traffic rules still apply.

The open graphics pack uses five generated woodland textures beneath the paths, trees, water and night lighting. The optional local pack uses [New York State aerial photography](https://orthos.its.ny.gov/arcgis/rest/services/wms/Latest/MapServer) for this layer. The [Conservancy map](https://assets.centralparknyc.org/media/documents/CPCWeb_Downloadablemaps_202407_General.pdf) guides the layout. [Tavern on the Green](https://www.tavernonthegreen.com/location/tavern-on-the-green/) sits near West 67th Street. The park keeps its long, narrow shape with fewer cross streets along the perimeter. The scenery, bridge spans and hill heights are approximations, with exaggerated slopes for jumping. Driving on park paths and lawns is part of the game.

The WebGL 2 camera tilts as you enter the park. The terrain mesh and the suspension sample a shared height field. Gravity slows the car on a climb, and the 3D car tilts and banks with the ground. The lakes have continuous barriers. The car can leave the road, but it stops at solid scenery including tree trunks, boulders, lampposts, the museum and the restaurant courtyard. Ground cover and details in the aerial photograph remain decorative. The 2D fallback retains the same driving physics with a flat overhead view.

## How the city works

Broadway crosses the street grid diagonally and splits into the plazas alongside Seventh Avenue between West 47th and West 42nd, following [NYC’s plaza map](https://www.nyc.gov/assets/cecm/downloads/plaza-maps/mn-times-square.pdf). Traffic directions, building dimensions and the surrounding blocks are approximations.

The included graphics pack contains 14 rooftop views, seven street textures, vehicle and paving sheets and seven walking poses for each of 20 pedestrians. The renderer adds shadows, headlight beams, brake lights and patrol lights. The game advances poses with distance traveled as they follow the sidewalks, cross with the signals and circulate around Times Square. Two short animation loops animate spectators on the red steps, the performance circle and the southern plaza. You can drive onto sidewalks and across the plazas. Pedestrians in your path sprint aside and then rejoin their usual routes. A hit triggers a short flash, a visible tumble and a brief pause before the pedestrian returns to walking. Only individual walkers can react. People in the plaza loops are scenery. The car keeps moving. The ground floors of the 3D buildings and the map edges remain solid. Some background people and parked vehicles remain static. Outer blocks reuse textures.

WebGL 2 renders the buildings as depth-tested, stepped meshes with lit façades, projecting ledges and rooftop equipment. The renderer maps 20 wall textures onto towers and storefronts. Heights and footprints are estimates. The scene is drawn into a high dynamic range buffer, so windows, signs and lamps bloom before one exposure curve and color grade finish the frame. A shadow map gives the towers moonlight shadows, and walls pick up the color of the street in front of them. Browsers that draw without a graphics card skip these effects. The projection is centered on the car so the roofs move against the ground without hiding the driver. Canvas 2D handles the street imagery, gameplay, traffic, moving pedestrians, and lighting. If WebGL 2 is unavailable the city remains playable in 2D.

Sixteen 3D displays around Times Square cycle through seven animated designs. Each sequence uses seven frames with interpolation and staggered transitions. The same frames light the glass below each screen, reflect across passing cars and produce a textured reflection on the pavement. Headlights and brake lights shine onto the street through a grain pattern fixed to the asphalt. Traffic and patrol cars also show when they brake. The reflections are simulated. The displays and their light pause with the game. See scripts/billboards.mjs for extraction and src/billboards.js for playback and lighting.

## Develop

[GitHub Pages](https://dieteradant.github.io/nightshift/) updates automatically from `main` via the [Pages workflow](.github/workflows/pages.yml). It builds the game with relative asset paths and excludes local aerial textures. Pull requests run the tests and the build through the [Test workflow](.github/workflows/test.yml).

```sh
npm test
npm run build
npm run preview
```

Use `npx playwright install chromium` to prepare the browser checks. Run `npm run offline` followed by `npm run smoke` to exercise the packaged game on desktop and mobile. Run `npm run art` to regenerate the graphics in `public/art` with Playwright and Canvas. The generator runs offline and reads only layout constants from the game.

### Optional local photography

The original prototype used the Times Square night flyover from the macOS Aerial collection. If you have permission to use this footage, you can prepare a local texture pack with FFmpeg, curl and `npm run aerial`. Restart Vite after preparing the pack. With all 32 images present in `public/aerial`, the game uses that pack instead of `public/art`. Move the local directory outside `public` to switch back.

**Build releases from a clean checkout.** Vite copies all of `public` into `dist`, including any local images, and the offline packager embeds the selected textures in the HTML. Keep local extracts, screenshots of them and builds containing them private unless you have distribution rights.

The aerial script uses the local macOS wallpaper cache when available. Otherwise it reads the matching Apple URL from the local Aerial catalog and caches the movie under .cache. On a machine without that catalog, supply your own copy of this specific movie with `npm run aerial -- /path/to/N013_C004.mov`.

The last stage of `npm run aerial` prepares five tiles from the NYS imagery service. Run `node scripts/park.mjs` to rebuild only those tiles. It uses curl on first download and caches the exports in .cache/park. Play requires no connection. See src/park.js for the road and shoreline data, src/terrain.js for hills and bridge levels, src/relief.js for the 3D projection and meshes, src/park-objects.js for solid scenery, src/park-render.js for landscaping and structures, src/park-life.js for visitor routes and reactions, and src/park-life-render.js for their animation.

### Build and test commands

- `npm test` exercises the driving simulation, including a complete automated playthrough with normal controls.
- `npm run build` creates the site in dist.
- `npm run offline` builds the site and packages Nightshift.html.
- `node scripts/tuner-smoke.mjs` checks audio output, the offline tuner, music settings and reloading on desktop and touch. `node scripts/broadcast-play.mjs` plays through a live song change in the preview build.
- The nine stereo masters in `public/radio` are original compositions. Run `node scripts/compose.mjs` to regenerate them with FFmpeg and libmp3lame, then `npm run offline` to update the packaged game.
- `node scripts/radio-play.mjs` completes all three episodes with normal controls from a fresh career, earning points through crew jobs.
- `node scripts/radio-smoke.mjs` checks the first unlock, desktop and touch menus, music toggle and mid-episode reload in the offline build.
- `node scripts/roadside-smoke.mjs` checks the William Street collision, on-foot confrontation and touch horn in the offline build.
- `node scripts/theft-drive.mjs` tests all five auto thefts on foot and behind the wheel, including mid-chase reloads.
- `node scripts/pocket-smoke.mjs` checks wallet recovery and guarding on desktop and touch, including a mobile reload during the chase.
- `node scripts/theft-smoke.mjs` checks the map, car recovery, keeping a car and the horn on desktop and touch.
- `node scripts/encounter-drive.mjs` sprints after all six runners using normal movement and interaction inputs.
- `node scripts/encounter-smoke.mjs` checks both payout choices, reloading and simultaneous touch controls.
- `node scripts/lockup-smoke.mjs` checks paint, storage, expansion, a garage floor reload, driving out and the next shift’s starter with desktop and touch controls.
- `node scripts/press-smoke.mjs` checks the drive-in yards, crane, conveyor, payout and pickup on desktop and touch, including a reload during the lift.
- `node scripts/salvage-smoke.mjs` checks the press, search, collection, custom pickup and reload on desktop and touch.
- `node scripts/clash-drive.mjs` watches and joins both sides of all six clashes, including save and resume.
- `node scripts/clash-smoke.mjs` checks keyboard and touch choices and reputation changes in the offline game.
- `node scripts/bout-play.mjs` plays all six bouts using the normal game controls and checks total prize money.
- `node scripts/scuffle-smoke.mjs` checks a Broadway street fight, crowd reaction, pursuit and ambulance dispatch offline with keyboard and touch, including a mobile reload during the fight.
- `node scripts/bout-smoke.mjs` checks the offline bout board, round transition, reload, reward and shift return on desktop and touch.
- `node scripts/crew-drive-smoke.mjs` calls backup during a Times Square chase, reloads mid-diversion and verifies the escape on desktop and touch.
- `node scripts/rivalry-smoke.mjs` checks a hostile crew encounter across an offline save and reload.
- `node scripts/lights-play.mjs` earns the six district wins through phone jobs and drives all three chapters from a fresh career. `node scripts/lights-smoke.mjs` checks the offline board, switch selection, retry, reload, finish and perks on desktop and touch.
- `node scripts/partner-play.mjs` earns trust from a fresh career, recruits Jules and checks driving, reloading and walking. `node scripts/partner-smoke.mjs` runs the offline controls on desktop and touch.
- `node scripts/turf-drive.mjs` drives all six district courses against their defending drivers using normal steering and throttle.
- `node scripts/turf-smoke.mjs` checks the offline race board, reload, district takeover and pit rewards in Chromium.
- `node scripts/ferry-drive.mjs` pilots all six routes through harbor traffic with movement inputs and reloads. `node scripts/ferry-smoke.mjs` checks boarding, taking the helm, leaving, and resuming on desktop and touch.
- `node scripts/curb-drive.mjs` follows each street bus through four stops, traffic signals and a mid-turn reload. `node scripts/curb-smoke.mjs` checks waiting, boarding, requesting a stop, saving and reboarding on desktop and touch.
- `node scripts/shuttle-drive.mjs` checks all three bus loops in live traffic. `node scripts/shuttle-smoke.mjs` checks the offline bus controls on desktop and touch.
- `node scripts/endings-play.mjs` plays all six Crossed Lines endings and reloads at the offers and during each delivery. `node scripts/endings-smoke.mjs` checks the offline directory and choices on desktop and touch.
- `node scripts/overtime-drive.mjs` drives all three stages in traffic and resumes each from a save. `node scripts/overtime-smoke.mjs` checks the offline stage menu, scoring, retries and unlocks on desktop and touch.
- `node scripts/phone-play.mjs` plays the six starting phone jobs with normal controls. `node scripts/phone-smoke.mjs` checks the offline directory and phone controls on desktop and touch.
- `node scripts/extraction-drive.mjs` checks all three on-foot rescues across saves. `node scripts/extraction-smoke.mjs` plays through the Eighth Avenue call on desktop and touch in the offline build.
- `node scripts/fire-drive.mjs` drives all four fire calls using normal controls in live traffic.
- `node scripts/fire-smoke.mjs` checks the offline fire dispatch board, siren, saved calls, spraying and payouts on desktop and touch.
- `node scripts/patrol-drive.mjs` completes all three mapped patrols and a local stop in live traffic with mid-call reloads.
- `node scripts/patrol-smoke.mjs` checks the patrol board, siren, cancellation and reload on desktop and touch, plus a desktop payout.
- `node scripts/medic-drive.mjs` drives all four ambulance routes in live traffic.
- `node scripts/fleet-smoke.mjs` checks the fleet menu, ambulance controls and both local horns on keyboard and touch. `node --test test/make-way.test.js` covers the three starts, clearance, merging, red lights and mid-steer reloads.
- `node scripts/medic-smoke.mjs` checks the offline rescue board, lights, save, cancellation and payout with desktop and touch controls.
- `node scripts/boost-drive.mjs` drives all three boost runs in live traffic and verifies each handoff.
- `node scripts/boost-smoke.mjs` checks the offline boost board, pickup, pursuit, save and sale flows in Chromium.
- `node scripts/foot-power-smoke.mjs` checks the Broadway pickup, activation and reload on desktop and touch. It also checks Force field on Seventh Avenue and Ghost during the Eighth Avenue getaway on desktop.
- `node scripts/power-smoke.mjs` checks the power-up finder, Broadway jump, saved charges, Motor Works purchase and guard activation on desktop and touch.
- `node scripts/recovery-smoke.mjs` checks the street supplies panel, armor collection, and the end-of-shift screen in the offline build.
- `node scripts/search-drive.mjs` drives three Seventh Avenue chases, including two mid-respray reloads and a collision before the shop.
- `node scripts/search-smoke.mjs` checks the radar, paint selection, fee, countdown and escape on desktop and touch.
- `node scripts/roadblock-drive.mjs` drives the Sixth Avenue getaway through live traffic and a saved shift reload. `node scripts/roadblock-smoke.mjs` checks the warning, map selection and reload on desktop and touch.
- `node scripts/precinct-smoke.mjs` checks the arrest receipt, impound map and vehicle collection on desktop and touch. It also completes the one-star Eighth Avenue getaway on desktop.
- `node scripts/pursuit-smoke.mjs` checks the offline getaway menu, air patrol, foot pursuit and arrest on desktop and touch.
- `node scripts/cab-drive.mjs` checks twelve passenger routes for continuous travel, red lights, turns, saves and drop-offs. `node scripts/cab-smoke.mjs` checks desktop and touch controls in the offline build.
- `node scripts/taxi-smoke.mjs` checks the offline taxi controls on desktop and touch after `npm run offline`.
- `node scripts/crosswalk-drive.mjs` checks pedestrian phases, turning queues and vehicle overlaps in three downtown neighborhoods.
- `node scripts/metro-drive.mjs` drives all six directions and resumes under braking at each of the 38 stops.
- `node scripts/metro-smoke.mjs` tests the train controls and platform change on desktop and touch, plus a takeover and handover after reloading on desktop.
- `node scripts/rail-drive.mjs` rides all three local lines in both directions, reloads every parcel and verifies all 38 handoffs.
- `node scripts/rail-smoke.mjs` checks the stop selector, a delivery, an intermediate exit and an express transfer on desktop and touch. The desktop run also resumes from a save.
- `node scripts/tow-drive.mjs` drives all three roadside calls through downtown traffic with mid-tow reloads. `node scripts/tow-smoke.mjs` checks keyboard and touch controls in the offline build.
- `node scripts/yard-drive.mjs` checks the untimed Ninth Avenue delivery with live signals, traffic, reloads and payment. `node scripts/yard-smoke.mjs` checks the free-drive hitch and cab controls on desktop and touch.
- `node scripts/freight-drive.mjs` drives all three truck routes with a mid-trip reload. `node scripts/freight-smoke.mjs` checks the offline desktop and touch controls.
- `node scripts/jump-drive.mjs` drives all nine jumps and reloads during takeoff, flight and landing. `node scripts/jump-smoke.mjs` tests keyboard and touch launches, awards and saved records offline.
- `node scripts/beat-drive.mjs` drives a Fifth Avenue escape, switches cars and reloads during the countdown. `node scripts/beat-smoke.mjs` checks the Pearl Street theft warning, pursuit and unseen switch on keyboard and touch.
- `node scripts/response-smoke.mjs` checks keyboard and touch reporting on Canal Street, a patrol stop, a saved shift and recovering the car.
- `node scripts/broadway-drive.mjs` checks both Times Square approaches, the curves into the cross streets, shared queues, red lights and bumper clearance over 95 seconds with two save reloads. After `npm run offline`, `node scripts/broadway-smoke.mjs` visits both plaza corners on desktop and touch screens.
- `node scripts/midtown-drive.mjs` checks turning paths, traffic lights, bumper clearance and save recovery near four grid intersections. After `npm run offline`, `node scripts/midtown-smoke.mjs` opens both street views on desktop and touch screens.
- `node scripts/bypass-drive.mjs` checks passing, clearance and saved shifts on four streets. `node scripts/bypass-sweep.mjs` samples building clearance across downtown. After `npm run offline`, `node scripts/bypass-smoke.mjs` checks the Sullivan Street start and horn on desktop and touch screens.
- `node scripts/traffic-drive.mjs` checks red lights, turn choices, queue movement and per-frame steering, travel and clearance during shared greens in the Financial District, SoHo, the Lower East Side and Tribeca.
- `node scripts/duo-getaway-drive.mjs` drives a shared escape and a six-star pursuit. `node scripts/duo-police-smoke.mjs` checks police options, arrests, rematches and save isolation on keyboard and touch.
- `node scripts/duo-cargo.mjs` plays through a Hot Cargo win and rematch with WebGL disabled.
- `node scripts/reel-drive.mjs` collects all 24 reels in one shift and completes all four trials with a mid-run save and restore.
- `node scripts/reel-smoke.mjs` checks the offline album, scouting, collection, ghost replay, trial payout and retry with keyboard and touch.
- `node scripts/duo-relay-drive.mjs` finishes all six relay routes from both starting spots using the normal controls. `node scripts/duo-street-smoke.mjs` checks keyboard, touch and save isolation for both street modes. `node scripts/duo-ride.mjs` checks a shared ride and driver handover with the Canvas fallback.
- `node scripts/duo-drive.mjs` drives all six courses from both starting spots in live traffic.
- `node scripts/duo-smoke.mjs` checks keyboard and simultaneous touch controls, match changes and solo save isolation in the offline build.
- `npm run smoke` tests the packaged file offline with Playwright Chromium on desktop and a touch viewport. Install the test browser with `npx playwright install chromium` if needed.
- `node scripts/shift-smoke.mjs` checks autosave, reload, three manual slots and resuming a crew job on desktop and touch.
- `node scripts/service-smoke.mjs` checks the service route, workshop, finish preview and payment on desktop and touch in the offline build.
- `node scripts/dispatch-smoke.mjs` checks job selection, payouts, repeat play, a garage purchase, saved progress, touch controls and the return to courier mode in the offline build.

Driving physics and traffic live in src/game.js. Building footprints in src/lots.js drive both the 3D meshes and collisions. The street layout in src/broadway.js is shared by src/navigation.js, src/roads.js, src/footpaths.js and src/buildings.js. See src/city.js for the aerial blocks, scripts/facades.mjs for the source corners, src/facades.js for building materials, scripts/pedestrians.mjs for the walker tracks and crowd extraction, src/crowds.js for plaza paths and playback, src/walkers.js for pedestrian movement and contact reactions, src/vehicle-lights.js for lamp reflections, src/vehicles.js for vehicle crops, src/render.js for the camera and maps, src/audio.js for synthesized sound, and src/main.js for the display loop and controls.

## Exploring the city

The north edge follows Central Park North at 110th Street. Travel south from Midtown through the Village, SoHo, Chinatown and the Financial District to the Battery. The Brooklyn Bridge leads to a section of Brooklyn with DUMBO, Brooklyn Heights and downtown streets. Open **Tab → Explore NYC** or tap the radar to jump to neighborhoods, piers, subway entrances and interior doors. Press **C** to return from a map excursion. The original courier jobs remain in Midtown.

- **Brooklyn Bridge** has two approaches. Choose **Brooklyn Bridge · Manhattan ramp** or **Brooklyn Bridge · Brooklyn ramp** on the map and drive forward. The elevation display follows the climb. Use the lanes on either side of the stone towers.
- To drive underneath, select **Pearl St · Under Brooklyn Bridge** in Manhattan or **Water St · Under Brooklyn Bridge** in Brooklyn. Both start facing the crossing. The deck fades around you as you pass below. Cars, pedestrians and boats stay on their own levels.
- **Blue subway markers** lead to walkable platforms. Approach on foot, press **F** and choose a destination. Ride the train, then press **F** or walk through the south exit. The 17 stops form a simplified express network with direct trips. The route letters, entrances and travel times are for gameplay.
- **Mint door markers** lead to 17 interiors including diners, record stores, galleries, lounges and hotel lobbies. Press **F** to enter or leave. When a car and a door are both in reach, **E** prefers the car.
- **Amber piers** have motorboats. Press **F** on foot to board. Steer with **A/D**, use **W/S** for forward and reverse, hold **Shift** to speed up and press **Space** to slow down. Approach any of the 12 piers and press **F** to dock. The HUD names the closest pier. Boats pass beneath the Brooklyn Bridge.
- The touch action button changes with what is nearby. City shortcuts, boats and indoor visits are unavailable during a police chase.

### Local trains and Night Mail

From **Tab → Explore NYC → Subway entrances**, choose **Times Square**, press **F** and choose **West → South Ferry** in the train list. You start in car 2. You can ride for free or carry a parcel between two passengers before the next station. To skip the intermediate stops, choose a station from the Express group instead. Timed crew missions retain the direct express trips.

- Press **F** beside the first gold ring. Hold **D** to follow the chevrons through the connecting doors to car 3. Press **F** when **Hand over** lights up. On touch, use the arrows and tap **Pick up** and **Hand over**.
- The mint dot shows your position. The gold dot marks the sender or recipient. Walk along the center aisle to change cars. After the first delivery, move up or down toward the marked seat. Hold **Shift** or **Run** to sprint.
- Deliveries pay $95 each, plus $35 with at least five seconds left. Every third consecutive delivery adds $180. Skipping a leg or running out of time clears the streak. Each stop starts a fresh opportunity.
- Press **Tab** or tap **Night Mail** to choose a later exit. Select it again to cancel. Transfer badges identify connecting lines. On larger screens the map highlights the trip and selected exit.
- Press **X** or tap **Get off next** to request the next platform. Repeat to stay aboard. When the doors open, **F** lets you off immediately. At the end of the line you step off automatically. Transfer using the train list or press **F** on the platform to return to the street.
- **K** saves your position in the train, parcel, delivery streak, selected stop and earnings. Your car stays parked where you left it.

The three fictional local services operate in both directions. Each intermediate stop lasts four seconds.

| Line | Stations in order | Time between stops |
| --- | --- | --- |
| West | Columbus Circle → Times Square → Penn Station → West 4 St → Spring St → Canal St → World Trade Center → South Ferry | 19s |
| East | Grand Central → Union Square → City Hall → Wall St → Borough Hall → High St → York St | 17s |
| Crosstown | Times Square → Flatiron → Union Square → Delancey St → York St → High St → Borough Hall | 15s |

### Driving the subway

In solo play, choose **Tab → Explore NYC → Subway entrances → Times Square**. Press **F** to enter the station, then pick **Drive · Crosstown → Borough Hall** in the train list. The first stop is Flatiron. All three local lines run in both directions. The curves, times and distances are fictional.

- **W / ↑** accelerates. Release to coast. The timer starts when you first accelerate out of each station.
- **S / ↓** or **Space** applies the brake. When the marker reaches the green band, hold the brake until the speed reaches zero. The bright center gives the best accuracy. With sound enabled, two rising notes mark the start of the band. If you overshoot by more than 6 m, keep holding the brake to reverse back to the sign.
- **F** opens the doors when stopped within 6 m of the sign. Press **F** again to leave, or wait four seconds for the doors to close. Use **Tab** to pick an exit farther down the line. On touch, tap the next station in the upper left to open the route.
- **X** or **Hand over** lets another driver finish this leg and drops you at the next station. You keep previous fares. An automated stop pays nothing.
- While riding a Night Mail local, walk to the far right of car 3 before picking up a parcel on that leg. Press **Z** or tap **Drive train** to take over in motion. **K** saves driving progress, speed, braking and earnings.

Each stop pays $120. Arrive on time for $45 extra and stop within 2 m without overshooting the 6 m zone for another $65. Completing at least three stops and reaching the terminal pays an additional $300. A perfect full West line pays $1,910. The full East and Crosstown lines each pay up to $1,680.

### River ferries

Press **I** or choose **Pause → River ferries**. At a pier, the lines that stop there appear first. Boarding from elsewhere takes you to the first stop and leaves your car parked. These six fictional lines serve all 12 piers. The ferry slips are offset from the motorboat launches.

| Line | Route | Full loop |
| --- | --- | --- |
| F1 East River | South Street Seaport → DUMBO → Brooklyn Heights | $910 |
| F2 Bridge loop | South Street Seaport → East River Park → DUMBO | $1,330 |
| F3 The Battery | Battery Marina → South Street Seaport → Brooklyn Heights | $1,245 |
| F4 Hudson local | Pier 84 → Chelsea Piers → Hudson River Park → North Cove and back | $2,365 |
| F5 Upper West | West 79th Basin → Pier 84 and back | $1,400 |
| F6 East express | East 90th Landing → East 34th Landing → East River Park and back | $2,805 |

- **Ride** for free. Press **F** to request the next stop or cancel a request. At the pier, press **F** to get off immediately. **I → Take the helm** takes over the current vessel. If you take over during a crossing, fares start at the next pier.
- **Pilot** a loop. Use **W/S** to accelerate or reverse, **A/D** to steer and **Shift** to boost. Follow the chevrons through each floating buoy ring. Hold **Space** or the touch brake to stop in the small ring at the destination for 1.5 seconds. Follow the next set of buoys after the fare arrives.
- The menu totals include a $350 loop bonus. **I → Return to pier** ends duty at the last stop and keeps completed fares. You can also stop near a pier and press **F** to leave. Once ashore, press **C** to return to your original location.
- Passenger rides leave floating reels in place. Pilots can collect them. In free play, approaching ferries yield to your boat. If a hull blocks your path, reverse and steer around it. Saves keep stop requests, boat positions, partial boarding and earnings.

### Night bus

In solo free drive, buses run in nearby downtown traffic. Look for a colored route number on the roof or radar. The four matching squares on the radar mark the stops. The N1 runs around Wall Street, the N2 around SoHo and the N3 around the Lower East Side. These are fictional local routes. As with other traffic, buses run while you are nearby.

Press **U** or select **Night bus** from the pause menu. The menu shows the current or next stop for nearby buses. Visiting a service parks your current car.

- **At stop** takes you to the sidewalk. You can also walk to any stop on the route. Stand beside the colored curb sign and press **F** or tap **Wait**. Your character boards when the doors open. Press again or walk away to cancel. A short bar under the sign counts down the remaining time at the curb. Red lights and blocked lanes can delay the bus.
- Once aboard, press **F** or tap **Request stop** to get off at the next stop. When the doors are open, the same control steps off immediately. A bus you caught at the curb keeps running. You can board it again or take the wheel from the **U** menu. Press **E** beside a vehicle to prioritize taking it over waiting at the stop.

- **Ride** starts you aboard a dedicated bus that follows the downtown traffic lanes. Press **F** or tap **Request stop** to get off at the next stop. Press again to cancel. When the doors are open, **F** gets you off immediately. The bus stays parked and you can get back in as the driver.
- **Drive** starts a paid circuit. You can also choose **U → Take the wheel** while riding, including if a parked car blocks your lane. Stop in each colored ring for 1.5 seconds. Each passenger delivered pays $25 and a full circuit pays an extra $250. Police attention or leaving the bus ends duty. Choose **U → End duty** to keep driving without a route.
- Saves preserve your wait, the local bus and its next turn, stop requests and paid circuit progress. Starting a dedicated ride or drive replaces the street service for that line.

### Midtown and Central Park West traffic

Open **Tab → Explore NYC → Street views · On foot**. On a touchscreen, tap the radar to open the map. Press **C** to return to your car.

- **Seventh Ave · W 48th St** puts you on the southeast corner. Early in a fresh shift, watch the two drivers arriving from opposite directions on Seventh Avenue. One takes a tight right and the other makes a wider left onto 48th. Each joins a separate eastbound lane.
- **Central Park West · W 79th St** puts you at the park end of a short cross street. Watch eastbound drivers wait at the light, then turn north or south along the park.

Regular drivers signal and slow before a turn. Left turns start in the inside lane and yield to oncoming traffic. Right turns start at the curb. A blocked exit or a player in the way can hold a car behind the line. Cars already in the intersection finish their turn after the lights change. Both players share the moving traffic in split-screen, and saved shifts keep each driver's lane and position in a turn.

These turns run at nearby grid intersections. Columbus Circle, the freight bays and certain mission routes keep their own traffic paths.

### Broadway and the Times Square plazas

Choose **Tab → Explore NYC → Street views · On foot** to watch the turn arrows and signals at either end of Times Square.

- **Broadway · W 42nd St** faces the south end of the plaza. Watch a northbound driver turn right into the eastbound curb lane. The next avenue light is at Sixth Avenue.
- **Broadway · W 47th St** faces the north end. Southbound cars turn right onto 47th, then queue for the light at Eighth Avenue. A fresh shift starts with a red light on this approach.

Broadway drivers signal before the crosswalk. A car already in the turning lane, a stopped player or a blocked curb can delay the merge. Crossing traffic waits for the turning car to clear its path, even if the light has just changed. Once on the cross street, Broadway cars share the curb lane and the same stop lines as other traffic. Both players can affect the queue. Press **K** to save during a turn. In older saves, cars on the old paths move onto the new lanes when loaded.

The Broadway approaches still follow fixed routes around the pedestrian plazas. South of Columbus Circle, the overlapping blocks of Eighth Avenue and Broadway share signal timing.

### Curb parking

In solo free drive, look for a right turn signal midway down a wide street. The driver slows down, steers to the curb and switches off the headlights. Where the sidewalk is clear, the driver opens the curbside door and takes a short walk. Watch for the same jacket on the way back. If you block the path, the driver waits until you move. Other traffic can pass while the car is parked. A left signal means the driver wants to pull out. They wait for a gap, merge into the lane and follow the next traffic light.

Choose **Tab → Explore NYC → Street views · On foot → E Broadway · Curb parking**. Stand still for about 16 seconds and watch the blue Vela park, its driver walk up the block and back, and the car rejoin traffic. You can also try **Broadway** in SoHo or **Gold St** in Brooklyn. To take a parked car, step close and press **F** or tap **Enter car**. If you take the car while the driver is out, they stay behind and the scheduled departure is canceled. Saving mid-walk preserves the driver's position and direction.

Parking uses mapped blocks with enough curb space to keep the travel lane, crosswalks and intersections clear. Narrow streets, the Times Square grid and the bridge use their existing traffic paths.

### Downtown traffic

Choose **Tab → Explore NYC → Sullivan St · SoHo** in a car. Stay still in the lane and press **M** to enable sound. The first driver behind you honks and flashes their headlights twice. Watch the indicator as the driver waits for oncoming traffic to clear, passes you and merges back before the intersection.

On long mapped blocks, regular cars can pass a stopped player or an unattended car. Drivers prefer extra pavement on the right. When they need the opposing lane, they wait for a gap and approaching drivers give them room to finish. Pull out during a pass and the driver checks your new position as they go. On short blocks, bridges and near crossings, drivers stay in line. Both players can trigger a pass in split-screen, and saved shifts preserve passes in progress.

Choose **Tab → Explore NYC → Chambers St · West Broadway** to watch the five-way intersection from the curb. Northbound drivers signal left for the shallow fork onto Hudson Street and yield to oncoming traffic. Cars continuing up West Broadway keep their indicators off.

Choose **Tab → Explore NYC → Financial District** to watch the signals at Wall Street and Hanover Street. Drivers brake before the white line, leave space for the car ahead, and flash amber indicators before turning. Watch for a queue splitting between Hanover and Wall. The next driver can enter on the same green as soon as the lead car’s rear clears the path to the other exit. Opposing drivers can share a green on straight roads, bends and right turns when there’s room for both cars. Left turns yield to oncoming traffic. At junctions with five or more approaches, a driver who waits through nearly an entire green without a safe left turn can choose another exit. Lights turn amber for 1.3 seconds before red. Drivers slow down if they have room to stop. A short all-red interval lets traffic finish a turn. Drivers can wait on green when the intersection or the departure lane is blocked.

Choose **Tab → Explore NYC → Park Pl · Church St** to watch from the curb. A driver turning right onto Church Street can move alongside oncoming traffic on Park Place. Drivers check the space swept by the front, middle and rear of both cars. At tighter corners, such as Lafayette Street turning onto Worth Street, they wait for the other car to clear.

At painted crossings with clear sidewalks on both sides, watch the small signal opposite the traffic light. A white figure lets pedestrians start across. Amber numbers count down the last two seconds, then the orange hand returns. The signal can stay orange through a cycle if a vehicle blocks the path or the crowd skips that crossing.

Cars and scheduled buses wait before turning across the group, even on green. At staggered intersections, drivers check the far crosswalk before entering a short connector. Pedestrians look for approaching vehicles before stepping off the curb. Press **Y** or tap **Horn** to warn them. People already crossing sprint toward the far sidewalk. Slow down to give them room. A pedestrian hit can still trigger a pursuit.

Before entering a junction, drivers check the full bend for stopped vehicles, including either end of a car sticking into their lane. A breakdown in the middle of a left turn can hold a queue behind the line even with a clear exit lane.

Drivers following the same curve can share a green when there is room for the whole queue beyond the intersection. Conflicting turns and tight staggered crossings still wait for clearance.

Drivers brake as a bend tightens and accelerate as it opens up. Watch the change in speed on the turn from Peter Minuit Place onto South Street. On short links such as Peter Minuit Place and Park Row, they check the next bend before entering the connector. When a single frame carries a car through the short straight between curves, it keeps that progress as it enters the next bend.

Follow 3 Place around the bend onto Little West Street. Drivers measure the gap along the bend to the next car, including a parked vehicle beyond the corner. At intersections, cross traffic and left turns yield to approaching police cruisers, ambulances and fire engines with their sirens on. Cars already inside the crossing finish their turns. Both players share these signals and traffic queues in local play.

At the five-way intersection of Spring Street and Lafayette Street, Cleveland Place gets a separate green. Drivers who find a parked car blocking their turn wait behind the line and look for another exit.

Traffic outside the central grid uses the mapped street connections and smooth curves between lanes. Signal phases and turn choices are simulated. The game does not model every real-world one-way or turn restriction.

### Manhattan hills

Open **Tab → Explore NYC** and choose **West 61st St · Uphill** or **East 92nd St · Downhill**. Drive forward to follow the slope. The white dot marks your position on the terrain profile. The readouts show approximate height in meters and the signed grade along your heading. The camera, suspension and street lighting use the same terrain. Coasting downhill preserves more speed than climbing.

For a jump, select **West 57th St · Jump** while in a car and hold **W + Shift** straight ahead for about four seconds. The suspension checks how quickly the climb levels off in your direction of travel. Sharp crests can launch you at normal top speed, and nitro helps on broader hills. The car carries its momentum until the tires touch down. The AIR display measures clearance above the pavement.

The Manhattan surface uses the [USGS 3DEP Bare Earth DEM Dynamic Service](https://www.usgs.gov/3d-elevation-program/about-3dep-products-services). The game rotates the surveyed heights into its street grid, smooths small bumps and uses nine game units per vertical meter. The compressed horizontal map exaggerates some gradients. Central Park retains its modeled hills over the survey and level water at each lake. The ground tapers to the existing Brooklyn Bridge approaches. Brooklyn retains its original terrain.

The elevation grid in `src/elevation.json` works offline. To rebuild after changing the coastline, run `python3 scripts/elevation.py` with NumPy, Pillow, SciPy and Shapely installed. It caches the source GeoTIFF at `.cache/manhattan-3dep.tif`. Pass an existing GeoTIFF from that export as the first argument to reuse it. The grid records the input SHA-256 because the service updates over time.

### Map data and scale

The expanded area uses [NYC Open Data street centerlines](https://data.cityofnewyork.us/City-Government/NYC-Street-Centerline-CSCL-/inkn-q76z/about_data) and [Department of City Planning borough boundaries](https://data.nyc.gov/City-Government/Borough-Boundaries/gthc-hcne). The game rotates the survey to match the existing avenues, varies scale near Midtown and Central Park, simplifies shorelines and connects the two boroughs with a hand-built bridge. Distances are approximate. Building lots, heights, street furniture, interiors, transit service, boat landings and traffic are generated or hand-placed. The Lower East Side uses three to six stories. The buildings mix façade textures with modeled setbacks, rooftop equipment, tanks and gravel roofs.

Outside the central grid, streets share a continuous asphalt surface with rounded curbs. The street compiler merges overlapping carriageways, then checks both sides of each approach to place crosswalks, lights and sidewalk activity. The shipped geometry in `src/districts.json` and `src/streets.json` works offline. To regenerate it, install Shapely 2.x in a Python environment, then run these commands from the project root. Later survey releases can change streets and lot boundaries.

```sh
curl -fsSLG 'https://data.cityofnewyork.us/resource/inkn-q76z.geojson' \
  --data-urlencode '$select=the_geom,full_street_name,rw_type,boroughcode,streetwidth,trafdir' \
  --data-urlencode '$limit=50000' \
  --data-urlencode "\$where=boroughcode='1' or (boroughcode='3' and within_box(the_geom,40.715,-74.025,40.68,-73.97))" -o streets.geojson
curl -fsSLG 'https://data.cityofnewyork.us/resource/gthc-hcne.geojson' \
  --data-urlencode "\$where=borocode in('1','3')" -o shoreline.geojson
python3 scripts/districts.py streets.geojson shoreline.geojson
python3 scripts/streets.py
```
