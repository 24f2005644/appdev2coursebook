# Tic-Tac-Toe case study

!!! objectives "What you'll learn"
    By the end of this page, you should be able to:

    - Decide what a UI must display and which component is responsible for it.
    - Trace the input lifecycle: capture → validate → process → update state → re-render.
    - Classify game data into UI, application and system state.

!!! question "Start with a problem"
    A tic-tac-toe game written with DOM code decides the winner by reading the text inside nine `<div>`s, and tracks whose turn it is in a CSS class. Adding "undo" means rewriting half of it.

    This case study rebuilds the game with state as the single source of truth.

---

## Why tic-tac-toe

It's small enough to understand completely, yet it has everything this week covered: something to display, user input to validate, and state at different levels. Two players, X and O, take turns marking a 3×3 grid. Three in a row, column or diagonal wins; a full board with no line is a draw.

## Step 1: decide the state

Start with the smallest set of data from which everything on screen can be worked out:

```javascript
cells: [null, null, null, null, null, null, null, null, null],   // index 0-8, row by row
currentPlayer: "X",
```

Everything else is *derived*:

| On screen | Comes from |
|---|---|
| Each cell's X, O or blank | `cells[i]` |
| "X to play" | `currentPlayer` |
| "O wins!" or "Draw" | Calculated from `cells` |
| Highlighted winning cells | The winning line, calculated from `cells` |
| The Play again button | Shown when the game is over, calculated from `cells` |

Notice what isn't stored: the winner and "game over". Both can always be calculated from the board, so storing them separately would only create a chance for them to disagree with it. In Vue they become `computed` properties.

## Step 2: write UI = f(state)

Here is the whole game in Vue 2. Save it as `tictactoe.html` and open it in a browser.

```html
<div id="app">
  <p class="status">{{ status }}</p>

  <div class="board">
    <button v-for="(cell, i) in cells" :key="i"
            class="cell" :class="{ win: winLine.includes(i) }"
            @click="play(i)">
      {{ cell }}
    </button>
  </div>

  <button v-if="gameOver" @click="reset">Play again</button>
  <button v-if="history.length" @click="undo">Undo</button>
</div>

<script src="https://cdn.jsdelivr.net/npm/vue@2.7.16/dist/vue.js"></script>
<script>
const LINES = [
  [0, 1, 2], [3, 4, 5], [6, 7, 8],      // rows
  [0, 3, 6], [1, 4, 7], [2, 5, 8],      // columns
  [0, 4, 8], [2, 4, 6],                 // diagonals
];

new Vue({
  el: "#app",
  data: {
    cells: Array(9).fill(null),
    currentPlayer: "X",
    history: [],                        // earlier boards, for undo
  },
  computed: {
    winLine() {
      return LINES.find(([a, b, c]) =>
        this.cells[a] && this.cells[a] === this.cells[b] && this.cells[a] === this.cells[c]
      ) || [];
    },
    winner() {
      return this.winLine.length ? this.cells[this.winLine[0]] : null;
    },
    gameOver() {
      return Boolean(this.winner) || this.cells.every(c => c !== null);
    },
    status() {
      if (this.winner) return `${this.winner} wins!`;
      if (this.gameOver) return "Draw";
      return `${this.currentPlayer} to play`;
    },
  },
  methods: {
    play(i) {
      if (this.cells[i] || this.gameOver) return;            // validate
      this.history.push(this.cells.slice());                 // remember the board
      this.$set(this.cells, i, this.currentPlayer);          // update state
      this.currentPlayer = this.currentPlayer === "X" ? "O" : "X";
    },
    undo() {
      this.cells = this.history.pop();
      this.currentPlayer = this.currentPlayer === "X" ? "O" : "X";
    },
    reset() {
      this.cells = Array(9).fill(null);
      this.currentPlayer = "X";
      this.history = [];
    },
  },
});
</script>

<style>
  .board { display: grid; grid-template-columns: repeat(3, 60px); gap: 4px; }
  .cell { height: 60px; font-size: 28px; }
  .cell.win { background: #c8f7c5; }
</style>
```

There is no `getElementById` and no `innerText` anywhere. The template says what the page looks like for any board, and the methods only change data.

And "undo", the feature that meant rewriting half the DOM version, is four lines: keep a copy of each board in `history`, and put the last one back. It's that easy because the board is plain data, not text scattered across nine elements.

!!! mistake "Common mistake: `this.cells[i] = 'X'` in Vue 2"
    Vue 2 can't detect a change made by assigning to an array index, so the board wouldn't update. Use `this.$set(this.cells, i, value)` or `this.cells.splice(i, 1, value)`, or replace the whole array. (Vue 3 detects index assignment, so plain `this.cells[i] = value` works there.)

## Step 3: follow one click

```mermaid
flowchart TD
    A([User clicks cell 4]) --> B["① Capture<br/><small>@click calls play(4)</small>"]
    B --> C{"② Validate<br/>cell empty and<br/>game not over?"}
    C -- no --> R([Ignore the click])
    C -- yes --> D["③ Process<br/><small>save the board for undo<br/>mark the cell, switch player</small>"]
    D --> E["④ Update state<br/><small>cells and currentPlayer change</small>"]
    E --> F(["⑤ Re-render<br/>Vue recalculates winner and status,<br/>then patches the changed cells"])
```

| Step | In the code |
|---|---|
| **Capture** | `@click="play(i)"` passes the cell's index |
| **Validate** | `if (this.cells[i] \|\| this.gameOver) return;` rejects filled cells and moves after the end |
| **Process** | The game rules: save history, mark the cell, switch turns |
| **Update state** | Changing `cells` and `currentPlayer` |
| **Re-render** | Automatic: Vue reruns the computed properties and updates only what changed |

In an online version, validation would also run on the server, because a player could send a fake move directly.

## Step 4: classify the state

| Level | In this game | Where it would live |
|---|---|---|
| **System** | Every past game, player accounts, a leaderboard (only in an online version) | The backend database |
| **Application** | `cells`, `currentPlayer`, `history` | The game component's `data`, or Vuex if several components need it |
| **UI** | Which cell is hovered, whether a "reset?" confirmation is open, a win animation playing | Local to a component, or just CSS (`:hover`) |

The board is application state, not UI state: the board, the status line and the buttons all depend on it; an online game would send it to the server; and saving it lets you rebuild the game exactly. Hover effects go the other way. Putting them in shared state would only tie visual details to the game logic.

## How it all fits

| Idea from this week | In tic-tac-toe |
|---|---|
| The frontend presents | The rules (`LINES`, `winner`) are separate from the template |
| `UI = f(state)` | The board, status and buttons are all derived from `cells` and `currentPlayer` |
| Declarative | The template describes the board; no manual DOM updates |
| State levels | Board = application; hover = UI; past games = system |
| Client vs server | Local game: client-maintained. Online game: the server holds the real board and checks every move |

## Summary

!!! takeaways "Remember"
    - The board's look is derived entirely from state (a 9-cell array plus whose turn it is), which is `UI = f(state)` in miniature.
    - Validate input before acting: is the cell empty, and is the game still running?
    - Game logic (detecting a win) should be separate from rendering.
    - This is exactly the pattern Vue automates: you write the state update, and Vue re-renders.

??? abstract "Recap card"
    | Level | Data | Lifetime |
    |---|---|---|
    | **System** | Past games, players, leaderboard | Permanent, in the database |
    | **Application** | `cells`, `currentPlayer`, `history` | One game |
    | **Derived (computed)** | `winner`, `gameOver`, `status`, `winLine` | Recalculated whenever the board changes |
    | **UI** | Hover, open dialogs, animations | Moments |

## Check yourself

Try to answer before opening each answer.

!!! quiz "Question 1"
    Which piece of tic-tac-toe data is *derived* and shouldn't be stored separately: the board, the current player, or the winner?

    ??? success "Show answer"
        The **winner**. It can always be calculated from the board, so in Vue it would be a `computed` property. Storing it separately risks it getting out of sync.

!!! quiz "Question 2"
    A player clicks an already-filled cell. Which step of the input lifecycle should stop this?

    ??? success "Show answer"
        **Validate**. Reject the move before any processing or state change.

!!! quiz "Question 3"
    Why does `undo` also flip `currentPlayer`, and could `currentPlayer` itself be computed instead of stored?

    ??? success "Show answer"
        Undoing a move gives the turn back to the player who made it. And yes: X always starts, so `currentPlayer` can be computed by counting marks: `cells.filter(Boolean).length % 2 === 0 ? "X" : "O"`. Then undo only needs to restore the board, and the turn can never disagree with it.
