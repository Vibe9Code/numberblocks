# Numberblocks Play Lab

A number-learning playground for young kids. Open `index.html` in a browser (works great on phones and tablets, add it to the home screen for full-screen play). No build step.

## Games

| Game | What you do |
| --- | --- |
| **Build Lab** | Drag blocks from the tray and stack them to make new numbers (up to 10). Tap a block to hear its number, drop it back on the tray to put it away. Collect all the numbers 2–10. |
| **Number Rush** | Build the target number before the timer runs out. 5 numbers per round. Easy (2–10), Normal (11–99), Hard (100–200). |
| **Count Me!** | Count the blocks or the things on screen. |
| **Add It Up** | Join two blocks: what do they make? |
| **Big or Small?** | Tap the bigger or smaller number. |
| **Number Train** | Find the missing number in the train (counting up, down, and in 2s, 5s, 10s). |
| **Bubble Pop** | Pop the bubbles with the right number before time is up. |

Every game gives up to 3 stars. Getting 2 stars on a level unlocks the next level. Stars add up on the counter at the top. Numbers are spoken aloud (the speaker button turns sound and voice off), and the moon button switches to Galaxy dark mode.

## Files

- `index.html`: page layout for every screen
- `styles.css`: all styling, including Galaxy mode
- `js/core.js`: block drawing, sounds, voice, saved progress, effects
- `js/stack.js`: Build Lab and Number Rush
- `js/quiz.js`: Count Me, Add It Up, Big or Small, Number Train
- `js/bubbles.js`: Bubble Pop
- `js/main.js`: title screen, level picker, results
