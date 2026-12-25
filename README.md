# Numberblocks Play Lab

A number-learning playground for young kids. Open `index.html` in a browser (works great on phones and tablets, add it to the home screen for full-screen play). No build step.

## Games

| Game | What you do |
| --- | --- |
| **Build Lab** | Drag blocks from the tray and stack them to make new numbers (up to 10). Tap a block to hear its number, drop it back on the tray to put it away. Collect all the numbers 2–10. |
| **Number Rush** | Build the target number before the timer runs out. 5 numbers per round. Easy (2–10), Normal (11–99), Hard (100–200). |
| **Cube Pups 3D** | Real 3D cubes with the Cube Pups (Biscuit, Pepper and Mochi). Level 1: fill see-through shapes and build towers. Level 2: count the cubes (drag to turn the model). Level 3: find the cubes hiding behind and underneath. Free Build: add and take away cubes; making a cube (2×2×2) or a square gets a cheer. |
| **Friend Town** | Invite 3D cube friends onto a grass board and count them. Level 1: invite exactly the number asked for ("2 kittens and 4 chicks"), then press Ready. Level 2: count the friends, tapping each one to number it. Level 3: more come, some go home, fill a ten frame, and find how many are hiding in the house. My Town: every 10 friends build something new, from a house at 10 to a castle at 100, and a row of ten spots shows how many more are needed. Tap a building to see the 10 friends who built it. Friends also ask for things: "3 more chicks, please", "one kitten for each bunny", or "one carrot each, how many?". Five wishes give a bonus star, and so do 5, 10, 20… 100 friends. Line up puts everyone in tens. Every finished round of Levels 1–3 brings a new kind of friend. |
| **Number Bonds** | Singapore-style part-part-whole with Pip the piglet: "5 is 2 and ?". Level 3 is "make 10" with a ten frame. |
| **Count Me!** | Count the blocks or the things on screen. |
| **Add It Up** | Join two blocks: what do they make? |
| **Big or Small?** | Tap the bigger or smaller number. |
| **Number Train** | Find the missing number in the train (counting up, down, and in 2s, 5s, 10s). |
| **Bubble Pop** | Pop the bubbles with the right number before time is up. |

### Think & Solve

Thinking games like the questions in K2/K3 entrance assessments (number sense, logic, spatial sense, measuring). All questions are made fresh each time.

| Game | What you do |
| --- | --- |
| **Story Sums** | Short stories acted out by the friends. Level 1: someone brings more / some go away. Level 2: "how many more?" (the rows line up so you can match pairs). Level 3: equal groups on plates, and "10 in all, how many are under the blanket?". The wrong choices include the numbers from the story, so guessing a number you heard doesn't work. |
| **Pattern Detective** | Level 1: repeating patterns with a gap anywhere. Level 2: magic 3×3 grid (the first two pictures join to make the third). Level 3: friend puzzles (each row and column has every friend once) and turning arrows. |
| **Shape Spotter** | Level 1: count hidden triangles and squares in 14 starter line diagrams (2 to 6 shapes, including tilted inscribed triangles, houses, pentagons, and 2×2 grids). Level 2: 17 challenge diagrams (8 to 40 shapes, including crossing cevians, 3-median triangles, 3-row triangle grids, stars, Union Jack squares, and 4×4 + inner square grids). Asymmetric diagrams rotate 90°/180°/270° and flip for 100+ unique views drawn from a non-repeating deck, with step-by-step highlight reveal & size breakdown. Level 3: follow the tangled lines to the treasure. |
| **Weigh & Measure** | Level 1: seesaws (heavy side goes down), then two seesaws to find the heaviest or lightest. Level 2: how many leaves, cubes or paper clips long. Level 3: above, below, between, left and right. |

## Rewards

- **Stars are saved straight away** when a game ends, and add up at the top of the screen.
- **My Park:** every finished round with at least one star gives a present 🎁. Presents open into trees, rides, toys and number blocks. Drag things to arrange the park, tap them for a trick, drop them on the toybox 🧸 to put them away, or press **Count!** to count everything together. An animal friend moves in every 5 stars at first, then every 10 (24 to meet).
- **Today's quest:** three games picked each day (a number game, a Think & Solve game and the one with the fewest stars). Finishing all three gives 2 extra presents.
- **Trophies** 🏆 for getting 3 stars on every level of a game (in Build Lab, for making every number up to 10).
- **Treat jar** (off until a grown-up turns it on): today's stars fill the jar until it reaches a real treat you choose. Each game counts twice a day, so filling the jar means playing different games. A treat that was earned but not given yet waits for the next day.

**Grown-ups:** press and hold the **Grown-ups** button on the title screen for 2 seconds to turn on the treat jar, choose the treat and the number of stars, and set a PIN. The PIN is needed to mark a treat as given. It keeps small children out; it is not real security. Everything is saved only on that device.

If the Happy Spelling game is used on the same device and site, its PIN can be reused. The two games keep separate jars.

## Friends

Meet the friends on the title screen: Biscuit (golden pup, number tag 1), Pepper (grey pup, tag 2), Mochi (fluffy cream pup, tag 3) and Pip the piglet. Tap one to hear them say hello. A friend also cheers you on in each quiz and on the results screen.

Grown-ups can tap **Rename the friends** on the Cube Pups or Number Bonds level screen to give the pups and the piglet any names; names are saved only on that device.

Every game gives up to 3 stars. Getting 2 stars on a level unlocks the next level. Stars add up on the counter at the top. Numbers are spoken aloud (the speaker button turns sound and voice off), and the moon button switches to Galaxy dark mode.

## Files

- `index.html`: page layout for every screen
- `styles.css`: all styling, including Galaxy mode
- `js/core.js`: block drawing, sounds, voice, saved progress, effects
- `js/friends.js`: the Cube Pups and Pip the piglet (original SVG characters), their hello lines, and the title-screen friend row
- `js/rewards.js`: stars, treat jar, daily quest, presents, grown-ups panel and PIN
- `js/park.js`: My Park and the trophy shelf
- `js/cubes.js`: Cube Pups 3D (uses three.js, loaded only when the game opens)
- `js/stack.js`: Build Lab and Number Rush
- `js/quiz.js`: Count Me, Add It Up, Big or Small, Number Train, Number Bonds
- `js/think.js`: Think & Solve games (Story Sums, Pattern Detective, Shape Spotter, Weigh & Measure), using the quiz runner from quiz.js
- `js/bubbles.js`: Bubble Pop
- `js/town.js`: Friend Town (uses three.js too)
- `js/pals.js`: the cube friends and what they look like
- `js/main.js`: title screen, level picker, results
- `vendor/three.module.min.js`: [three.js](https://threejs.org) r160 (MIT licence), kept in the repo so the game does not depend on another website
