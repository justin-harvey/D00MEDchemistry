# DOOM Chemistry Escape Room

A browser-based educational game that combines the classic DOOM aesthetic with chemistry puzzles. Navigate through a laboratory facility, solve chemistry challenges to unlock doors, and escape!

## 🎮 Latest Improvements

**Version 2.0 - Major Updates:**
- ⚡ **Performance Optimized** - Smooth 60 FPS movement and rendering
- 🏗️ **Authentic DOOM Proportions** - Proper wall heights and floor visibility  
- 🔍 **Realistic Wall Occlusion** - Objects properly hidden behind walls
- 🎮 **Number Key Quiz System** - Press 1-4 for instant answer selection
- 🧪 **Enhanced Chemistry Content** - Professional lab environment
- ✨ **Delightful Animations** - Engaging visual effects and celebrations

## 🔥 The Foundry (Boss Level)

Behind the blast gate stands **Ferrum Rex, the Iron Colossus**: a hulking iron monster in a shell of hematite (iron ore).

Play it on its own with **The Foundry** button, or reach it as Floor 3 of the four-floor **Full Facility**.

1. The normal NaOH sprayer does nothing to him, because iron oxide is a basic oxide.
2. Solve a chemistry station to load the sprayer with HCl, then zap him to dissolve the shell (Fe₂O₃ + 6HCl → 2FeCl₃ + 3H₂O).
3. Keep zapping the bare iron until it oxidises again (4Fe + 3O₂ → 2Fe₂O₃), then find the next station. Three shells and he is scrap.

Watch for his ground slam (back away), slag boulders (leave the glowing ring) and, from phase two, his charge (sidestep it so he hits a wall and stuns himself). If he beats you, you restart at the Foundry gate and keep your progress from earlier floors.

All of his text, questions, difficulty numbers and the level map are at the top of `boss.js`.

## 💎 The Geode (Boss Level 2)

Deep in a crystal cave sleeps **Mohstrosity, the Gem Titan**: a stone giant with a shell of solid mineral. Play it with **The Geode** button, or reach it as Floor 4 of the **Full Facility**.

The fight runs on the **Mohs hardness scale**: a mineral can only be scratched by a harder one.

1. Solve a station to make three crystals grow in the cave.
2. Walk into the one that is **harder than his shell** to load its grit. A softer one just clinks, and you can swap at any time.
3. Shatter the shell, then blast the bare stone until he grows a tougher one: calcite (3), quartz (7), then corundum (9).

Watch for crystal spikes (step off the glowing lines), rings of shards (slip through the gaps) and, from phase two, his leap (run out of the glowing ring).

His text, questions, minerals, difficulty numbers and map are at the top of `boss-geode.js`. Code shared by both bosses is in `boss.js`.

## Features

- **Authentic DOOM-style 3D Engine** with proper raycasting and floor rendering
- **6 Different Chemistry Puzzle Types:**
  - Periodic Table challenges
  - Chemical equation balancing
  - Molecular structure identification
  - Stoichiometry problems
  - pH calculations
  - Gas law calculations
- **Escape room mechanics** with locked doors and keys
- **Progressive difficulty** - puzzles unlock as you progress
- **Real-time 3D movement** with optimized performance
- **Educational feedback** with detailed explanations
- **Scoring system** and time tracking
- **Interactive minimap** for navigation
- **Wall occlusion system** for realistic visibility

## How to Play

### Controls
- **W, A, S, D** - Move around (optimized for smooth navigation)
- **Mouse** - Look around (click to enable mouse lock)
- **E** - Interact with puzzle stations
- **1, 2, 3, 4** - Select quiz answers instantly (NEW!)
- **ESC** - Toggle instructions

### Objective
1. Navigate through the laboratory facility
2. Find and interact with glowing puzzle stations (cyan squares)
3. Solve chemistry puzzles to unlock doors (red = locked, green = unlocked)
4. Collect health items (red squares) and keys (yellow squares)
5. Progress through all 5 puzzle rooms to complete the escape

### Puzzle Types

1. **Periodic Table Challenge** - Test your knowledge of atomic numbers and element properties
2. **Equation Balancing** - Balance chemical equations by selecting the correct coefficients
3. **Molecular Structure** - Identify molecular geometries and shapes
4. **Stoichiometry** - Calculate molar relationships in chemical reactions
5. **pH Calculations** - Determine pH values from hydrogen ion concentrations

## Running the Game

### Method 1: Python Server (Recommended)
1. Make sure you have Python 3 installed
2. Open a terminal/command prompt in the game directory
3. Run: `python server.py`
4. The game will automatically open in your browser at `http://localhost:8000`

### Method 2: Direct File Opening
1. Simply open `index.html` in a modern web browser
2. Note: Some features may be limited due to browser security restrictions

## Educational Value

This game teaches:
- **Periodic Table** knowledge and atomic structure
- **Chemical equation balancing** skills
- **Molecular geometry** concepts
- **Stoichiometric calculations** 
- **Acid-base chemistry** and pH
- **Problem-solving** under time pressure
- **Spatial navigation** and puzzle-solving strategies

## Technical Details

- Built with HTML5 Canvas and JavaScript
- Uses simplified raycasting for 3D rendering
- Responsive design works on desktop and tablets
- No external dependencies - runs entirely in the browser
- Educational content based on standard chemistry curriculum

## Browser Requirements

- Modern web browser with HTML5 Canvas support
- JavaScript enabled
- Mouse and keyboard for optimal experience
- Recommended: Chrome, Firefox, Safari, or Edge

## Development

The game is built with vanilla JavaScript and can be easily modified:
- `index.html` - Main game structure and UI
- `game.js` - Core game engine and logic
- `server.py` - Development server (optional)

To add new puzzles, modify the `chemistryPuzzles` array in `game.js`.

## License

This educational game is created for learning purposes. The original DOOM source code is licensed under GPL. This chemistry educational version is provided for educational use.

## Credits

- Inspired by id Software's DOOM engine
- Educational chemistry content designed for classroom use
- Built as a rapid prototype for educational gaming